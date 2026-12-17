import {
  STAGE_BGM_THEMES,
  type BgmInstrument,
  type BgmTrackId,
  type DrumHit,
  type StageBgmTheme,
} from './bgmData';
import type { Move } from '../types/battle';
import { getBattleSpeed } from './battleSpeed';

export type UiMenuSoundKind =
  | 'FIGHT'
  | 'BAG'
  | 'SWITCH'
  | 'RUN'
  | 'BACK'
  | 'GIMMICK'
  | 'MOVE'
  | 'CONFIRM';

export type GimmickSfxKind =
  | 'MEGA'
  | 'TERA'
  | 'PRIMAL'
  | 'MRAY'
  | 'BOND'
  | 'ZYGARDE'
  | 'HERO'
  | 'FUSION'
  | 'PLATE'
  | 'EMAX';

interface YtPlayerLike {
  loadVideoById: (arg: string | { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  getPlayerState: () => number;
  destroy?: () => void;
}

interface YtNamespaceLike {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YtPlayerLike }) => void;
        onStateChange?: (ev: { data: number; target: YtPlayerLike }) => void;
        onError?: (ev: { data: number; target: YtPlayerLike }) => void;
      };
    }
  ) => YtPlayerLike;
  PlayerState?: {
    ENDED?: number;
    PLAYING?: number;
    PAUSED?: number;
    BUFFERING?: number;
    CUED?: number;
  };
}

const YOUTUBE_BGM_TRACKS: Partial<Record<BgmTrackId, string>> = {
  GREEN: 'O481w5sWwK0',
  RED: 'rWXlvw7lb_Q',
  KORRINA: '8LMf7DMQRAY',
  SAWYER: '3VcssUAYMFA',
  SAWYER_SCEPTILE: 'OE3mfb-QPds',
  SAWYER_MEGA_SCEPTILE: 'OE3mfb-QPds',
  CYNTHIA: 'eaARrLiG9pM',
  STEVEN: 'tNNw_8I9v80',
  KUKUI: '-dkK9r57BNk',
  N: 'O0ajBL15Knk',
  GIOVANNI: 'Q6Mt_uxnYRA',
  LYSANDRE: '1XCXaO6pRYc',
  LYSANDRE_ZYGARDE: '-jc6AYS_Usk',
  LYSANDRE_ZYGARDE_100: 'qeYX2RMujmk',
};

const YT_DEFAULT_VOLUME = 58;
const YT_DUCK_VOLUME = 22;

class BattleSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private _muted = false;

  // BGM lookahead scheduler state
  private currentStage: BgmTrackId | null = null;
  private currentTrackGain: GainNode | null = null;
  private bgmPlaying = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private nextNoteTime = 0;
  private fadeInSec = 0.06;
  private unlockBound = false;

  // YouTube IFrame BGM player state
  private ytPlayer: YtPlayerLike | null = null;
  private ytReady = false;
  private ytInitializing = false;
  private ytApiRequested = false;
  private ytDesiredActive = false;
  private ytDesiredVideoId: string | null = null;
  private ytLoadedVideoId: string | null = null;
  private ytBlockedVideos = new Set<string>();
  private ytFadeTimer: number | null = null;
  private ytDuckTimer: number | null = null;
  private ytCurrentVol = YT_DEFAULT_VOLUME;

  constructor() {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this.bindUnlock();
      const warm = () => {
        this.ensureYtPlayer();
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', warm, { once: true });
      } else {
        warm();
      }
    }
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val ? 0 : 1, this.ctx.currentTime, 0.02);
    }
    if (val) {
      this.stopSchedulerOnly();
      this.fadeOutAndDetachTrackGain(0.18);
      this.clearYtTimers();
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.mute();
          this.ytPlayer.pauseVideo();
        } catch {
          // ignore YT state errors
        }
      }
    } else if (this.currentStage) {
      const ytId = this.getActiveYoutubeIdForTrack(this.currentStage);
      if (ytId) {
        this.syncYtPlayback(ytId, false);
      } else if (!this.bgmPlaying) {
        this.startScheduler();
      }
    }
  }

  private getActiveYoutubeIdForTrack(track: BgmTrackId | null): string | null {
    if (!track) return null;
    const vid = YOUTUBE_BGM_TRACKS[track];
    if (!vid || this.ytBlockedVideos.has(vid)) return null;
    return vid;
  }

  private clearYtTimers(): void {
    if (typeof window === 'undefined') return;
    if (this.ytFadeTimer !== null) {
      window.clearInterval(this.ytFadeTimer);
      this.ytFadeTimer = null;
    }
    if (this.ytDuckTimer !== null) {
      window.clearTimeout(this.ytDuckTimer);
      this.ytDuckTimer = null;
    }
  }

  private setYtVolumeSafe(vol: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    this.ytCurrentVol = clamped;
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(clamped);
      } catch {
        // ignore
      }
    }
  }

  private ensureYtPlayer(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this.ytPlayer || this.ytInitializing) return;
    const win = window as unknown as {
      YT?: YtNamespaceLike;
      onYouTubeIframeAPIReady?: () => void;
    };

    const initPlayer = () => {
      if (this.ytPlayer || this.ytInitializing || !win.YT?.Player) return;
      this.ytInitializing = true;

      let host = document.getElementById('yt-bgm-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'yt-bgm-host';
        host.setAttribute('aria-hidden', 'true');
        host.style.position = 'fixed';
        host.style.left = '-9999px';
        host.style.top = '-9999px';
        host.style.width = '240px';
        host.style.height = '135px';
        host.style.opacity = '0.001';
        host.style.pointerEvents = 'none';
        host.style.zIndex = '-1';
        host.style.overflow = 'hidden';
        const inner = document.createElement('div');
        inner.id = 'yt-bgm-player-el';
        host.appendChild(inner);
        document.body.appendChild(host);
      }

      const targetEl = document.getElementById('yt-bgm-player-el') || host;
      const hasDesired = Boolean(this.ytDesiredActive && this.ytDesiredVideoId);
      const initialVid = this.ytDesiredVideoId || 'O481w5sWwK0';

      try {
        this.ytPlayer = new win.YT.Player(targetEl, {
          width: '240',
          height: '135',
          videoId: initialVid,
          playerVars: {
            autoplay: hasDesired ? 1 : 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              this.ytReady = true;
              this.ytInitializing = false;
              this.ytLoadedVideoId = initialVid;
              if (this._muted || !this.ytDesiredActive || !this.ytDesiredVideoId) {
                try {
                  ev.target.setVolume(0);
                  ev.target.pauseVideo();
                } catch {
                  // ignore
                }
                return;
              }
              this.syncYtPlayback(this.ytDesiredVideoId, this.ytLoadedVideoId !== this.ytDesiredVideoId);
            },
            onStateChange: (ev) => {
              // 0 === ENDED -> loop seamlessly if still active
              if (
                ev.data === 0 &&
                !this._muted &&
                this.ytDesiredActive &&
                this.ytDesiredVideoId &&
                this.getActiveYoutubeIdForTrack(this.currentStage) === this.ytDesiredVideoId
              ) {
                try {
                  ev.target.seekTo(0, true);
                  ev.target.playVideo();
                } catch {
                  // ignore
                }
              }
            },
            onError: () => {
              if (!this.ytDesiredActive) return;
              const failedVid = this.ytDesiredVideoId;
              if (failedVid) {
                this.ytBlockedVideos.add(failedVid);
              }
              this.ytDesiredActive = false;
              this.ytDesiredVideoId = null;
              this.clearYtTimers();
              if (this.ytPlayer && this.ytReady) {
                try {
                  this.ytPlayer.pauseVideo();
                } catch {
                  // ignore
                }
              }
              if (!this._muted && this.currentStage && !this.bgmPlaying) {
                const ctx = this.ensureCtx();
                if (ctx && ctx.state === 'running') {
                  this.startScheduler();
                }
              }
            },
          },
        });
      } catch {
        this.ytInitializing = false;
      }
    };

    if (win.YT?.Player) {
      initPlayer();
      return;
    }

    const prevCb = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      try {
        prevCb?.();
      } catch {
        // ignore
      }
      initPlayer();
    };

    if (!this.ytApiRequested) {
      this.ytApiRequested = true;
      const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
      }
    }
  }

  private syncYtPlayback(videoId: string, restart: boolean): void {
    this.clearYtTimers();
    this.ytDesiredActive = true;
    this.ytDesiredVideoId = videoId;
    this.ensureYtPlayer();

    if (!this.ytPlayer || !this.ytReady || this._muted) return;

    try {
      this.ytPlayer.unMute();
      this.setYtVolumeSafe(YT_DEFAULT_VOLUME);
      if (this.ytLoadedVideoId !== videoId) {
        this.ytLoadedVideoId = videoId;
        this.ytPlayer.loadVideoById({ videoId, startSeconds: 0 });
        this.ytPlayer.playVideo();
      } else if (restart) {
        this.ytPlayer.seekTo(0, true);
        this.ytPlayer.playVideo();
      } else if (this.ytPlayer.getPlayerState() !== 1) {
        this.ytPlayer.playVideo();
      }
    } catch {
      // ignore
    }
  }

  private stopYtBgm(fadeSec = 1.4): void {
    this.clearYtTimers();
    this.ytDesiredActive = false;
    this.ytDesiredVideoId = null;

    if (!this.ytPlayer || !this.ytReady) return;
    try {
      const state = this.ytPlayer.getPlayerState();
      if (state !== 1 && state !== 3) {
        this.ytPlayer.pauseVideo();
        return;
      }
    } catch {
      return;
    }

    if (fadeSec <= 0.12 || typeof window === 'undefined') {
      try {
        this.setYtVolumeSafe(0);
        this.ytPlayer.pauseVideo();
      } catch {
        // ignore
      }
      return;
    }

    const startVol = Math.max(8, this.ytCurrentVol);
    const totalMs = Math.max(150, Math.round(fadeSec * 1000));
    const startedAt = Date.now();
    this.ytFadeTimer = window.setInterval(() => {
      if (this.ytDesiredActive || !this.ytPlayer || !this.ytReady) {
        this.clearYtTimers();
        return;
      }
      const elapsed = Date.now() - startedAt;
      const p = Math.min(1, elapsed / totalMs);
      const ease = 0.5 * (1 + Math.cos(Math.PI * p));
      this.setYtVolumeSafe(startVol * ease);
      if (p >= 1) {
        this.clearYtTimers();
        try {
          this.ytPlayer.pauseVideo();
        } catch {
          // ignore
        }
      }
    }, 50);
  }

  private bindUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this._muted) return;
      const ctx = this.ensureCtx(true);
      const ytId = this.getActiveYoutubeIdForTrack(this.currentStage);
      if (ytId) {
        if (this.ytPlayer && this.ytReady) {
          try {
            const st = this.ytPlayer.getPlayerState();
            if (st !== 1 && st !== 3) {
              this.syncYtPlayback(ytId, false);
            }
          } catch {
            // ignore
          }
        }
      } else if (ctx && ctx.state === 'running' && this.currentStage && !this.bgmPlaying) {
        this.startScheduler();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureCtx(allowWhenMuted = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this._muted && !allowWhenMuted) return null;
    this.bindUnlock();

    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(4, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.005, this.ctx.currentTime);
      comp.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this._muted ? 0 : 1, this.ctx.currentTime);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.36, this.ctx.currentTime);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.95, this.ctx.currentTime);

      this.bgmGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Build reusable white-noise buffer for drums & swoosh UI SFX
      const sampleRate = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sampleRate, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sampleRate; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (!this._muted && this.currentStage && !this.bgmPlaying) {
            this.startScheduler();
          }
        })
        .catch(() => {});
    }

    return this.ctx;
  }

  private getSfxDest(): { ctx: AudioContext; dest: AudioNode } | null {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain) return null;
    return { ctx, dest: this.sfxGain };
  }

  // -------------------------------------------------------------------------
  // Main-series Boss & Victory BGM Engine
  // -------------------------------------------------------------------------

  private getBgmTrackDest(atTime?: number): AudioNode | null {
    if (!this.ctx || !this.bgmGain) return null;
    if (!this.currentTrackGain) {
      const g = this.ctx.createGain();
      const t = atTime ?? this.ctx.currentTime;
      const rampSec = Math.max(0.06, this.fadeInSec);
      this.fadeInSec = 0.06;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(1, t + rampSec);
      g.connect(this.bgmGain);
      this.currentTrackGain = g;
    }
    return this.currentTrackGain;
  }

  private fadeOutAndDetachTrackGain(fadeSec = 1.8): void {
    const oldGain = this.currentTrackGain;
    const oldStage = this.currentStage;
    let outStep = this.bgmStep;
    this.currentTrackGain = null;
    if (!oldGain || !this.ctx) return;

    const now = this.ctx.currentTime;
    const dur = Math.max(0.12, fadeSec);

    // Pre-schedule upcoming bars of the outgoing theme directly onto oldGain
    // so the track continues playing naturally while slowly dissolving into silence.
    if (oldStage && !this._muted && dur > 0.2) {
      const oldTheme = STAGE_BGM_THEMES[oldStage];
      if (oldTheme) {
        const stepSec = 60 / oldTheme.bpm / (oldTheme.stepsPerBeat ?? 4);
        let t = Math.max(now, this.nextNoteTime);
        const endT = now + dur + 0.08;
        let guard = 0;
        while (t < endT && guard < 600) {
          this.scheduleStep(oldTheme, outStep, t, stepSec, 1, oldGain);
          t += stepSec;
          outStep += 1;
          if (outStep >= oldTheme.totalSteps) {
            outStep = oldTheme.loopStartStep;
          }
          guard += 1;
        }
      }
    }

    try {
      oldGain.gain.cancelScheduledValues(now);
      const cur = Math.max(0.0001, oldGain.gain.value);
      if (dur > 0.45 && typeof oldGain.gain.setValueCurveAtTime === 'function') {
        const points = 24;
        const curve = new Float32Array(points);
        for (let i = 0; i < points; i++) {
          const p = i / (points - 1);
          // Smooth raised-cosine fade so audio slowly dissolves like mist
          const ease = 0.5 * (1 + Math.cos(Math.PI * p));
          curve[i] = Math.max(0.0001, cur * Math.pow(ease, 1.35));
        }
        oldGain.gain.setValueCurveAtTime(curve, now, dur);
      } else {
        oldGain.gain.setValueAtTime(cur, now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + dur);
      }
    } catch {
      // ignore AudioParam edge cases
    }

    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        try {
          oldGain.disconnect();
        } catch {
          // ignore
        }
      }, Math.ceil((dur + 0.25) * 1000));
    }
  }

  public playBgm(track: BgmTrackId): void {
    const prevStage = this.currentStage;
    const prevYtId = this.getActiveYoutubeIdForTrack(prevStage);
    const stageChanged = prevStage !== track;
    const wasPlayingOther = Boolean(prevStage && stageChanged && this.currentTrackGain);
    this.bindUnlock();

    if (stageChanged) {
      this.fadeOutAndDetachTrackGain(wasPlayingOther ? 0.35 : 0.12);
      this.fadeInSec = 0.05;
      this.bgmStep = 0;
    }

    this.currentStage = track;
    const ytId = this.getActiveYoutubeIdForTrack(track);
    const ytChanged = Boolean(ytId && ytId !== prevYtId);

    if (ytId) {
      this.stopSchedulerOnly();
      if (this._muted) {
        this.ytDesiredActive = true;
        this.ytDesiredVideoId = ytId;
        this.ensureYtPlayer();
        return;
      }
      this.syncYtPlayback(ytId, stageChanged && (ytChanged || this.ytLoadedVideoId !== ytId));
      return;
    }

    this.stopYtBgm(stageChanged ? 0.45 : 0.15);

    if (this._muted) return;

    const ctx = this.ensureCtx();
    if (!ctx) return;

    if (stageChanged || !this.bgmPlaying) {
      this.stopSchedulerOnly();
      if (ctx.state === 'running') {
        this.startScheduler();
      }
    }
  }

  public stopBgm(clearStage = false, fadeSec = 1.8): void {
    this.stopSchedulerOnly();
    this.fadeOutAndDetachTrackGain(fadeSec);
    this.stopYtBgm(fadeSec);
    if (clearStage) {
      this.currentStage = null;
      this.bgmStep = 0;
    }
  }

  private stopSchedulerOnly(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startScheduler(): void {
    if (this._muted || !this.currentStage) return;
    const ctx = this.ensureCtx();
    if (!ctx || ctx.state !== 'running') return;

    this.stopSchedulerOnly();
    this.bgmPlaying = true;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.getBgmTrackDest(this.nextNoteTime);

    const tick = () => {
      if (!this.bgmPlaying || this._muted || !this.currentStage || !this.ctx) {
        return;
      }
      if (this.ctx.state !== 'running') return;
      const theme = STAGE_BGM_THEMES[this.currentStage];
      const stepSec = 60 / theme.bpm / (theme.stepsPerBeat ?? 4);

      while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
        const stepTime = this.nextNoteTime;
        this.scheduleStep(theme, this.bgmStep, stepTime, stepSec, 1);
        this.nextNoteTime += stepSec;
        this.bgmStep += 1;

        if (this.bgmStep >= theme.totalSteps) {
          this.bgmStep = theme.loopStartStep;
        }
      }
    };

    tick();
    this.bgmTimer = window.setInterval(tick, 30);
  }

  private scheduleNoteEvent(
    inst: BgmInstrument,
    ev: { freq: number; freqs?: number[]; steps: number; vel?: number },
    time: number,
    dur: number,
    baseGain: number,
    destOverride?: AudioNode
  ): void {
    const freqs = ev.freqs && ev.freqs.length > 0 ? ev.freqs : [ev.freq];
    const polyScale = freqs.length > 1 ? 1 / Math.sqrt(freqs.length) : 1;
    const vol = baseGain * (ev.vel ?? 1) * polyScale;
    for (const f of freqs) {
      if (f > 0) {
        this.playBgmVoice(inst, f, time, dur, vol, destOverride);
      }
    }
  }

  private scheduleStep(
    theme: StageBgmTheme,
    step: number,
    time: number,
    stepSec: number,
    tailMul = 1,
    destOverride?: AudioNode
  ): void {
    if (!this.ctx || !this.bgmGain) return;

    const leadEv = theme.lead[step];
    if (leadEv) {
      this.scheduleNoteEvent(
        theme.leadInst,
        leadEv,
        time,
        leadEv.steps * stepSec * 0.94,
        theme.leadGain * tailMul,
        destOverride
      );
    }

    const harmEv = theme.harmony[step];
    if (harmEv) {
      this.scheduleNoteEvent(
        theme.harmonyInst,
        harmEv,
        time,
        harmEv.steps * stepSec * 0.92,
        theme.harmonyGain * tailMul,
        destOverride
      );
    }

    const arpEv = theme.arp[step];
    if (arpEv) {
      this.scheduleNoteEvent(
        theme.arpInst,
        arpEv,
        time,
        arpEv.steps * stepSec * 0.88,
        theme.arpGain * tailMul,
        destOverride
      );
    }

    const bassEv = theme.bass[step];
    if (bassEv) {
      this.scheduleNoteEvent(
        theme.bassInst,
        bassEv,
        time,
        bassEv.steps * stepSec * 0.9,
        theme.bassGain * tailMul,
        destOverride
      );
    }

    const drum = theme.drums[step];
    if (drum && drum !== '.') {
      this.playBgmDrum(drum, time, theme.drumGain * tailMul, destOverride);
    }
  }

  private playBgmVoice(
    inst: BgmInstrument,
    freq: number,
    time: number,
    dur: number,
    vol: number,
    destOverride?: AudioNode
  ): void {
    if (!this.ctx || !this.bgmGain || freq <= 0) return;
    const ctx = this.ctx;
    const dest = destOverride ?? this.getBgmTrackDest(time);
    if (!dest) return;

    if (inst === 'piano') {
      // Cynthia-style sharp grand piano / harpsichord attack
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 2, time);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.26, time);
      g2.gain.exponentialRampToValueAtTime(0.02, time + Math.min(dur, 0.14));

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), time);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(850, freq * 2),
        time + Math.max(0.08, dur)
      );

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, vol * 0.25), time + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.04);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.05);
      osc2.stop(time + dur + 0.05);
      return;
    }

    if (inst === 'saw_brass') {
      // Rich HGSS/USUM brassy dual-detuned sawtooth lead
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.0045, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, time);
      filter.frequency.exponentialRampToValueAtTime(3600, time + 0.035);
      filter.frequency.exponentialRampToValueAtTime(1900, time + dur);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.65, time + 0.015);
      gain.gain.setValueAtTime(vol * 0.55, time + Math.max(0.02, dur * 0.75));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.03);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.04);
      osc2.stop(time + dur + 0.04);
      return;
    }

    if (inst === 'synth_lead') {
      // Unova/Sinnoh Remastered crisp dual-detuned saw + square chorus overdrive lead
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const g3 = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc3.type = 'square';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.005, time);
      osc3.frequency.setValueAtTime(freq * 0.996, time);
      g3.gain.setValueAtTime(0.28, time);

      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.8, time);
      filter.frequency.setValueAtTime(Math.min(6400, freq * 7), time);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(1500, freq * 3.1),
        time + Math.max(0.06, dur * 0.8)
      );

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.68, time + 0.009);
      gain.gain.setValueAtTime(vol * 0.54, time + Math.max(0.02, dur * 0.78));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.035);

      osc1.connect(filter);
      osc2.connect(filter);
      osc3.connect(g3);
      g3.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc3.start(time);
      osc1.stop(time + dur + 0.045);
      osc2.stop(time + dur + 0.045);
      osc3.stop(time + dur + 0.045);
      return;
    }

    if (inst === 'bell') {
      // Unova N crystalline bell/chime synth
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, time);

      g2.gain.setValueAtTime(0.28, time);
      g2.gain.exponentialRampToValueAtTime(0.001, time + Math.min(dur, 0.12));

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.07);
      osc2.stop(time + dur + 0.07);
      return;
    }

    if (inst === 'organ') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(freq * 2, time);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.22, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2100, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.7, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.04);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.05);
      osc2.stop(time + dur + 0.05);
      return;
    }

    if (inst === 'bass_synth' || inst === 'bass_slap') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, time);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(inst === 'bass_slap' ? 0.52 : 0.35, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(inst === 'bass_slap' ? 1400 : 750, time);
      filter.frequency.exponentialRampToValueAtTime(240, time + Math.min(dur, 0.16));

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol * 0.3), time + dur * 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.03);
      osc2.stop(time + dur + 0.03);
      return;
    }

    if (inst === 'flute') {
      // Serene Mt. Silver snowy summit flute with gentle legato swell
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, time);

      g2.gain.setValueAtTime(0.16, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2600, freq * 3.5), time);

      const att = Math.min(0.055, dur * 0.25);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.92, time + att);
      gain.gain.setValueAtTime(vol * 0.85, time + Math.max(att + 0.01, dur * 0.78));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.12);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.14);
      osc2.stop(time + dur + 0.14);
      return;
    }

    if (inst === 'pad_strings') {
      // Warm calm wintry string ensemble pad
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 1.0035, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, time);

      const att = Math.min(0.12, dur * 0.3);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.72, time + att);
      gain.gain.setValueAtTime(vol * 0.65, time + Math.max(att + 0.01, dur * 0.75));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.18);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.2);
      osc2.stop(time + dur + 0.2);
      return;
    }

    if (inst === 'celesta') {
      // Delicate snow-crystal celesta / music-box shimmer
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);

      g2.gain.setValueAtTime(0.24, time);
      g2.gain.exponentialRampToValueAtTime(0.001, time + Math.min(dur + 0.08, 0.22));

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.85, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.22);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.24);
      osc2.stop(time + dur + 0.24);
      return;
    }

    if (inst === 'soft_bass') {
      // Warm gentle contrabass / cello sustain
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, time);
      g2.gain.setValueAtTime(0.25, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, time);

      const att = Math.min(0.03, dur * 0.2);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.88, time + att);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol * 0.45), time + dur * 0.82);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.1);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.12);
      osc2.stop(time + dur + 0.12);
      return;
    }

    // Default chiptune 'pulse' or 'square'
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);

    if (inst === 'pulse') {
      // Slight chorus octave harmonic for GBA/DS punch
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq * 1.003, time);
      subGain.gain.setValueAtTime(0.32, time);
      sub.connect(subGain);
      subGain.connect(filter);
      sub.start(time);
      sub.stop(time + dur + 0.03);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(inst === 'pulse' ? 4200 : 3000, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol * 0.65, time + 0.007);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, vol * 0.35), time + dur * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.025);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private playBgmDrum(hit: DrumHit, time: number, vol: number, destOverride?: AudioNode): void {
    if (!this.ctx || !this.bgmGain) return;
    const ctx = this.ctx;
    const dest = destOverride ?? this.getBgmTrackDest(time);
    if (!dest) return;

    if (hit === 'K' || hit === 'KS') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
      gain.gain.setValueAtTime(vol * 1.35, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.12);
    }

    if ((hit === 'S' || hit === 'KS') && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, time);
      filter.Q.setValueAtTime(0.9, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.95, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(time);
      src.stop(time + 0.12);

      // Snare body tone
      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, time);
      body.frequency.exponentialRampToValueAtTime(105, time + 0.05);
      bg.gain.setValueAtTime(vol * 0.5, time);
      bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      body.connect(bg);
      bg.connect(dest);
      body.start(time);
      body.stop(time + 0.07);
    }

    if ((hit === 'H' || hit === 'O' || hit === 'C') && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(hit === 'C' ? 4200 : 6500, time);
      const gain = ctx.createGain();
      const dur = hit === 'C' ? 0.38 : hit === 'O' ? 0.14 : 0.04;
      const amp = hit === 'C' ? vol * 0.8 : hit === 'O' ? vol * 0.45 : vol * 0.28;
      gain.gain.setValueAtTime(amp, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(time);
      src.stop(time + dur + 0.02);
    }

    if (hit === 'T') {
      // Orchestral timpani / taiko strike for legendary battle intros
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(118, time);
      osc.frequency.exponentialRampToValueAtTime(64, time + 0.22);
      sub.frequency.setValueAtTime(76, time);
      sub.frequency.exponentialRampToValueAtTime(48, time + 0.24);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 1.45, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
      osc.connect(gain);
      sub.connect(gain);
      gain.connect(dest);
      osc.start(time);
      sub.start(time);
      osc.stop(time + 0.3);
      sub.stop(time + 0.3);
    }
  }

  // -------------------------------------------------------------------------
  // Flashy & Layered UI / Battle Sound Effects
  // -------------------------------------------------------------------------

  private playTone(
    freqStart: number,
    freqEnd: number,
    delay: number,
    dur: number,
    type: OscillatorType,
    vol: number
  ): void {
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const spd = getBattleSpeed();
    const d = delay / spd;
    const dr = Math.max(0.018, dur / spd);
    const t = ctx.currentTime + d;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dr);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, dr * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dr);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + dr + 0.02);
  }

  private playNoiseSwoosh(
    freqStart: number,
    freqEnd: number,
    delay: number,
    dur: number,
    vol: number,
    filterType: BiquadFilterType = 'bandpass'
  ): void {
    const out = this.getSfxDest();
    if (!out || !this.noiseBuffer) return;
    const { ctx, dest } = out;
    const spd = getBattleSpeed();
    const d = delay / spd;
    const dr = Math.max(0.02, dur / spd);
    const t = ctx.currentTime + d;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freqEnd), t + dr);
    filter.Q.setValueAtTime(2.2, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + dr * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dr);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(t);
    src.stop(t + dr + 0.02);
  }

  private playCrackleBurst(
    delay: number,
    centerFreq: number,
    dur: number,
    vol: number,
    q = 4.5,
    filterType: BiquadFilterType = 'bandpass'
  ): void {
    const out = this.getSfxDest();
    if (!out || !this.noiseBuffer) return;
    const { ctx, dest } = out;
    const spd = getBattleSpeed();
    const d = delay / spd;
    const dr = Math.max(0.016, dur / spd);
    const t = ctx.currentTime + d;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(centerFreq, t);
    filter.Q.setValueAtTime(q, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, dr * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dr);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(t);
    src.stop(t + dr + 0.015);
  }

  /**
   * Flashy, layered UI button SFX for Battle Command panels (싸운다, 가방, 포켓몬, 도망간다, 기믹, 기술, 뒤로)
   */
  public uiMenu(kind: UiMenuSoundKind, armed = true): void {
    const out = this.getSfxDest();
    if (!out) return;

    switch (kind) {
      case 'FIGHT': {
        // Sharp metallic sword-unsheathe + heroic ascending triad shimmer
        this.playNoiseSwoosh(1800, 6200, 0, 0.09, 0.09, 'bandpass');
        this.playTone(587.33, 659.25, 0, 0.06, 'sawtooth', 0.065);
        this.playTone(880, 880, 0.025, 0.09, 'triangle', 0.09);
        this.playTone(1174.66, 1174.66, 0.05, 0.12, 'triangle', 0.085);
        this.playTone(1760, 1760, 0.075, 0.18, 'sine', 0.075);
        break;
      }

      case 'BAG': {
        // Cheerful RPG pouch unzip + sparkling crystal arpeggio
        this.playNoiseSwoosh(900, 3400, 0, 0.07, 0.065, 'bandpass');
        this.playTone(523.25, 523.25, 0, 0.08, 'triangle', 0.08);
        this.playTone(659.25, 659.25, 0.032, 0.09, 'triangle', 0.085);
        this.playTone(783.99, 783.99, 0.064, 0.11, 'sine', 0.09);
        this.playTone(1046.5, 1318.5, 0.095, 0.17, 'sine', 0.075);
        break;
      }

      case 'SWITCH': {
        // Futuristic Pokéball party-deck digital sweep + twin harmonic blips
        this.playNoiseSwoosh(1200, 4800, 0, 0.11, 0.07, 'bandpass');
        this.playTone(440, 987.77, 0, 0.09, 'sine', 0.09);
        this.playTone(739.99, 739.99, 0.04, 0.09, 'triangle', 0.08);
        this.playTone(1174.66, 1174.66, 0.075, 0.16, 'sine', 0.085);
        this.playTone(1479.98, 1479.98, 0.105, 0.18, 'sine', 0.06);
        break;
      }

      case 'RUN': {
        // Swift wind dash sweep + snappy retreat double-chirp
        this.playNoiseSwoosh(3600, 650, 0, 0.16, 0.1, 'bandpass');
        this.playTone(987.77, 659.25, 0, 0.075, 'triangle', 0.09);
        this.playTone(783.99, 440, 0.06, 0.11, 'triangle', 0.08);
        this.playTone(1567.98, 783.99, 0.02, 0.08, 'sine', 0.05);
        break;
      }

      case 'BACK': {
        // Clean reverse crystal shimmer
        this.playTone(1174.66, 987.77, 0, 0.06, 'triangle', 0.075);
        this.playTone(880, 659.25, 0.035, 0.09, 'sine', 0.07);
        break;
      }

      case 'GIMMICK': {
        if (armed) {
          // Radiant Mega/Tera crystal resonance burst
          this.playNoiseSwoosh(1400, 7000, 0, 0.16, 0.075, 'bandpass');
          this.playTone(196, 392, 0, 0.18, 'triangle', 0.08);
          [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, idx) => {
            this.playTone(f, f * 1.01, idx * 0.032, 0.22, 'sine', 0.07);
          });
        } else {
          // Crisp crystal disarm
          this.playTone(987.77, 659.25, 0, 0.08, 'sine', 0.07);
          this.playTone(659.25, 440, 0.04, 0.11, 'triangle', 0.065);
        }
        break;
      }

      case 'MOVE': {
        // Punchy command lock-in + sparkling impact fanfare
        this.playNoiseSwoosh(1600, 5600, 0, 0.08, 0.08, 'highpass');
        this.playTone(220, 110, 0, 0.08, 'triangle', 0.11);
        this.playTone(880, 880, 0.01, 0.07, 'triangle', 0.09);
        this.playTone(1108.73, 1108.73, 0.038, 0.1, 'triangle', 0.085);
        this.playTone(1760, 1760, 0.068, 0.18, 'sine', 0.08);
        break;
      }

      case 'CONFIRM': {
        // Satisfying sparkling confirm triad
        this.playTone(739.99, 739.99, 0, 0.07, 'triangle', 0.085);
        this.playTone(987.77, 987.77, 0.035, 0.1, 'sine', 0.085);
        this.playTone(1479.98, 1479.98, 0.07, 0.16, 'sine', 0.075);
        break;
      }
    }
  }

  public click(): void {
    // Upgraded general UI click: sparkling crystal double-chime
    this.playTone(783.99, 987.77, 0, 0.055, 'triangle', 0.075);
    this.playTone(1318.51, 1567.98, 0.025, 0.095, 'sine', 0.06);
  }

  private duckBgm(durationSec = 1.25): void {
    if (this._muted) return;
    const scaledDur = Math.max(0.25, durationSec / getBattleSpeed());
    if (this.ytDesiredActive && this.ytPlayer && this.ytReady) {
      if (this.ytDuckTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.ytDuckTimer);
        this.ytDuckTimer = null;
      }
      this.setYtVolumeSafe(YT_DUCK_VOLUME);
      if (typeof window !== 'undefined') {
        this.ytDuckTimer = window.setTimeout(() => {
          this.ytDuckTimer = null;
          if (this.ytDesiredActive && !this._muted && this.ytFadeTimer === null) {
            this.setYtVolumeSafe(YT_DEFAULT_VOLUME);
          }
        }, Math.round(scaledDur * 1000));
      }
    }
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain.gain.linearRampToValueAtTime(0.14, now + Math.min(0.08, scaledDur * 0.15));
    this.bgmGain.gain.setValueAtTime(0.14, now + Math.max(0.12, scaledDur - 0.25));
    this.bgmGain.gain.linearRampToValueAtTime(0.36, now + scaledDur);
  }

  /**
   * Epic multi-phase transformation soundscapes synced with playEvoFx (charge 0..0.56s -> burst 0.56s+)
   */
  public playGimmickSfx(kind: GimmickSfxKind, monId?: number): void {
    const out = this.getSfxDest();
    if (!out) return;
    this.duckBgm(1.55);

    switch (kind) {
      case 'MEGA': {
        const s = Math.max(0.5, getBattleSpeed());
        const scale = 4300 / 6400;
        const tAt = (sec: number) => (sec * scale) / s;
        this.duckBgm(4.45);
        // Phase 1 (0..0.37s): Rainbow swirling vortex gathering chimes
        this.playNoiseSwoosh(1200, 5200, tAt(0.02), tAt(0.56), 0.085, 'bandpass');
        [1046.5, 1318.51, 1567.98, 2093.0].forEach((f, idx) => {
          this.playTone(f, f * 1.02, tAt(0.04 + idx * 0.11), tAt(0.24), 'sine', 0.075);
        });
        // Phase 2 (0.67..5.18s, 4.5s rock growth): Continuous spacetime-suction warp growing from quiet to intense!
        this.playSpacetimeSuction(tAt(0.62), tAt(4.54));
        this.playTone(118, 44, tAt(0.67), tAt(0.6), 'triangle', 0.14);
        // Accelerating sharp purple rotating energy blade whooshes as blades multiply around the rock
        [0.72, 1.35, 1.94, 2.5, 3.02, 3.5, 3.94, 4.34, 4.7, 4.96].forEach((sec, idx) => {
          const boost = 0.038 + idx * 0.011;
          this.playNoiseSwoosh(
            850 + idx * 240,
            4600 + idx * 360,
            tAt(sec),
            tAt(Math.max(0.24, 0.44 - idx * 0.018)),
            boost,
            'bandpass'
          );
          this.playTone(165 + idx * 42, 275 + idx * 62, tAt(sec), tAt(0.32), 'sine', 0.025 + idx * 0.006);
        });
        // Rock crack tension + yellow light buildup (2.82..5.12s)
        [2.82, 3.36, 3.88, 4.36, 4.78, 5.02].forEach((sec, idx) => {
          this.playCrackleBurst(tAt(sec), 1350 + idx * 310, 0.09 + idx * 0.016, 0.15 + idx * 0.018, 2.2, 'bandpass');
        });
        this.playTone(190, 860, tAt(3.55), tAt(1.58), 'sine', 0.095);
        // Phase 3 (5.18s): Sudden full rock shatter blast + Mega Evolution reveal fanfare!
        this.playCrackleBurst(tAt(5.18), 3200, 0.25, 0.3, 2.0, 'bandpass');
        this.playTone(175, 34, tAt(5.18), tAt(0.42), 'triangle', 0.27);
        this.playNoiseSwoosh(4400, 650, tAt(5.18), tAt(0.44), 0.19, 'highpass');
        // Shimmering Mega DNA chimes & victorious Mega chord (5.21..6.15s)
        [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
          this.playTone(f, f, tAt(5.21 + idx * 0.018), tAt(0.72), idx < 2 ? 'sawtooth' : 'triangle', idx < 2 ? 0.06 : 0.08);
        });
        [1567.98, 1975.53, 2349.32, 2959.96].forEach((f, idx) => {
          this.playTone(f, f * 1.01, tAt(5.3 + idx * 0.06), tAt(0.38), 'sine', 0.065);
        });
        if (monId === 282 || monId === 10051) {
          [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((f, idx) => {
            this.playTone(f, f * 1.015, tAt(5.24 + idx * 0.07), tAt(0.38), 'sine', 0.075);
          });
          this.playNoiseSwoosh(3400, 8600, tAt(5.26), tAt(0.4), 0.09, 'highpass');
        }
        break;
      }

      case 'TERA': {
        // Phase 1 (0..0.42s): Crystal facets converge & encase the Pokemon
        this.playNoiseSwoosh(1600, 6200, 0.0, 0.4, 0.085, 'bandpass');
        const encaseChimes = [659.25, 830.61, 987.77, 1318.51];
        encaseChimes.forEach((f, idx) => {
          this.playTone(f, f * 1.005, idx * 0.085, 0.22, 'sine', 0.08);
        });
        // Phase 2 (0.42..0.85s): Glowing crystal fractures & cracking tension
        [0.43, 0.54, 0.65, 0.74].forEach((tAt, idx) => {
          this.playCrackleBurst(tAt, 3800 + idx * 700, 0.06, 0.14 + idx * 0.025, 2.8, 'highpass');
          this.playTone(1480 + idx * 240, 1760 + idx * 260, tAt, 0.12, 'triangle', 0.06);
        });
        // Phase 3 (0.85s): Diamond Crystal Shatter + Prismatic Terastalization Chord!
        this.playCrackleBurst(0.85, 5200, 0.22, 0.24, 3.0, 'highpass');
        this.playNoiseSwoosh(7200, 1400, 0.85, 0.42, 0.16, 'highpass');
        this.playTone(175, 44, 0.85, 0.38, 'sine', 0.2);
        [329.63, 493.88, 659.25, 830.61, 987.77, 1244.51, 1661.22].forEach((f, idx) => {
          this.playTone(f, f, 0.86 + idx * 0.018, 0.76, 'sine', 0.08);
        });
        [2489.02, 3322.44, 2959.96, 3951.07].forEach((f, idx) => {
          this.playTone(f, f, 0.94 + idx * 0.055, 0.28, 'sine', 0.055);
        });
        break;
      }

      case 'PRIMAL': {
        this.duckBgm(1.95);
        // Phase 1 (0..0.56s): Primordial tectonic/oceanic drone & orb pulse
        this.playTone(48, 124, 0.0, 0.56, 'sawtooth', 0.125);
        this.playNoiseSwoosh(200, 2200, 0.02, 0.54, 0.15, 'lowpass');
        [130.81, 196.0, 261.63, 392.0, 523.25].forEach((f, idx) => {
          this.playTone(f, f * 1.02, 0.05 + idx * 0.09, 0.28, 'sawtooth', 0.085);
        });
        // Phase 2 (0.56s): Ancient Cataclysmic Surge + Tectonic/Tsunami Roar
        this.playTone(115, 24, 0.56, 0.62, 'sine', 0.27);
        this.playNoiseSwoosh(2800, 220, 0.56, 0.58, 0.21, 'bandpass');
        this.playCrackleBurst(0.56, 1800, 0.14, 0.18, 2.2, 'bandpass');
        this.playCrackleBurst(0.72, 2600, 0.12, 0.14, 2.4, 'bandpass');
        [130.81, 196.0, 261.63, 329.63, 392.0, 523.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f, 0.56 + idx * 0.015, 0.82, idx < 3 ? 'sawtooth' : 'triangle', 0.08);
        });
        break;
      }

      case 'MRAY': {
        this.duckBgm(2.0);
        // Phase 1 (0..0.56s): Stratospheric emerald delta vortex + celestial meteor drone
        this.playNoiseSwoosh(420, 6200, 0.0, 0.56, 0.14, 'bandpass');
        this.playTone(146.83, 587.33, 0.02, 0.54, 'sawtooth', 0.09);
        [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, idx) => {
          this.playTone(f, f * 1.02, 0.04 + idx * 0.07, 0.24, 'triangle', 0.08);
        });
        // Phase 2 (0.56s): Sky-Rending Delta Stream Sonic Boom + Golden Meteor Burst
        this.playCrackleBurst(0.56, 4200, 0.18, 0.22, 2.5, 'highpass');
        this.playNoiseSwoosh(6800, 320, 0.56, 0.62, 0.22, 'bandpass');
        this.playTone(130, 26, 0.56, 0.6, 'sine', 0.27);
        [146.83, 220, 293.66, 440, 587.33, 880, 1174.66, 1760].forEach((f, idx) => {
          this.playTone(f, f, 0.57 + idx * 0.016, 0.84, idx < 2 ? 'sawtooth' : 'triangle', 0.082);
        });
        break;
      }

      case 'BOND': {
        // Phase 1 (0..0.56s): Twin sync heartbeat + rushing ninja water vortex
        this.playTone(95, 42, 0.02, 0.16, 'sine', 0.2);
        this.playTone(105, 45, 0.24, 0.16, 'sine', 0.22);
        this.playNoiseSwoosh(800, 5200, 0.08, 0.48, 0.11, 'bandpass');
        [329.63, 493.88, 659.25, 783.99, 987.77, 1318.51].forEach((f, idx) => {
          this.playTone(f, f, 0.1 + idx * 0.075, 0.2, 'triangle', 0.08);
        });
        // Phase 2 (0.56s): Shuriken slash chime + blazing bond crest
        this.playNoiseSwoosh(4800, 1200, 0.56, 0.28, 0.15, 'bandpass');
        this.playTone(150, 38, 0.56, 0.36, 'sine', 0.2);
        this.playTone(1760, 2637.02, 0.56, 0.22, 'sine', 0.08);
        [329.63, 493.88, 659.25, 830.61, 987.77, 1318.51].forEach((f, idx) => {
          this.playTone(f, f, 0.57 + idx * 0.016, 0.62, 'triangle', 0.08);
        });
        break;
      }

      case 'ZYGARDE': {
        // Phase 1 (0..0.56s): Rapid hexagonal cellular lock-in swarm
        this.playNoiseSwoosh(600, 4200, 0.0, 0.55, 0.1, 'bandpass');
        for (let i = 0; i < 10; i++) {
          const f = 330 * Math.pow(1.13, i);
          this.playTone(f, f * 1.04, i * 0.05, 0.09, 'square', 0.055);
        }
        // Phase 2 (0.56s): Titanic Complete Form Lock-in
        this.playTone(125, 32, 0.56, 0.5, 'sine', 0.24);
        this.playNoiseSwoosh(2600, 380, 0.56, 0.44, 0.16, 'bandpass');
        [220, 329.63, 440, 554.37, 659.25, 880].forEach((f, idx) => {
          this.playTone(f, f, 0.56 + idx * 0.016, 0.68, idx < 2 ? 'sawtooth' : 'triangle', 0.08);
        });
        break;
      }

      case 'HERO': {
        const isZacian = monId === 888 || monId === 10188;
        if (isZacian) {
          // Phase 1 (0..0.56s): Twin sword unsheathe swishes & steel blade shimmer
          this.playNoiseSwoosh(2400, 7800, 0.0, 0.24, 0.1, 'bandpass');
          this.playNoiseSwoosh(2600, 8200, 0.18, 0.24, 0.1, 'bandpass');
          this.playTone(1318.51, 2093.0, 0.02, 0.22, 'sine', 0.085);
          this.playTone(1567.98, 2637.02, 0.2, 0.22, 'sine', 0.085);
          // Phase 2 (0.56s): Twin crossed Excalibur sword clash + noble fanfare
          this.playCrackleBurst(0.56, 4600, 0.09, 0.18, 2.4, 'highpass');
          this.playCrackleBurst(0.65, 5200, 0.09, 0.16, 2.6, 'highpass');
          this.playNoiseSwoosh(1800, 8400, 0.56, 0.26, 0.15, 'bandpass');
          this.playTone(1760, 1760, 0.56, 0.42, 'sine', 0.095);
          this.playTone(2349.32, 2349.32, 0.65, 0.36, 'sine', 0.08);
          this.playTone(150, 38, 0.56, 0.4, 'sine', 0.21);
          [293.66, 440, 587.33, 880, 1174.66].forEach((f, idx) => {
            this.playTone(f, f, 0.58 + idx * 0.018, 0.66, idx < 2 ? 'sawtooth' : 'triangle', 0.075);
          });
        } else {
          // Phase 1 (0..0.56s): Twin armored iron shield plates locking in
          this.playCrackleBurst(0.06, 1750, 0.045, 0.15, 2.0, 'bandpass');
          this.playTone(165, 88, 0.06, 0.14, 'triangle', 0.13);
          this.playCrackleBurst(0.28, 1950, 0.045, 0.16, 2.0, 'bandpass');
          this.playTone(196, 98, 0.28, 0.15, 'triangle', 0.14);
          this.playNoiseSwoosh(320, 1800, 0.05, 0.46, 0.11, 'lowpass');
          // Phase 2 (0.56s): Heavy Aegis Bastion Shield-Block CLANG-THUNK + royal brass chord
          this.playCrackleBurst(0.56, 2200, 0.065, 0.24, 1.8, 'bandpass');
          [311.13, 466.16, 783.99].forEach((f) => {
            this.playTone(f, f * 0.985, 0.56, 0.24, 'triangle', 0.09);
          });
          this.playTone(125, 28, 0.56, 0.5, 'sine', 0.24);
          [196.0, 293.66, 392.0, 493.88, 783.99].forEach((f, idx) => {
            this.playTone(f, f, 0.58 + idx * 0.018, 0.72, idx < 2 ? 'sawtooth' : 'triangle', 0.08);
          });
        }
        break;
      }

      case 'FUSION': {
        // Phase 1 (0..0.56s): DNA Splicers twin ice+flame/lightning spiral resonance
        this.playNoiseSwoosh(650, 5600, 0.0, 0.54, 0.12, 'bandpass');
        this.playTone(110, 329.63, 0.02, 0.52, 'sawtooth', 0.085);
        const helixA = [329.63, 440, 554.37, 659.25, 880, 1108.73];
        const helixB = [246.94, 329.63, 415.3, 493.88, 659.25, 830.61];
        helixA.forEach((f, idx) => {
          this.playTone(f, f * 1.02, 0.04 + idx * 0.082, 0.2, 'triangle', 0.085);
          this.playTone(helixB[idx], helixB[idx] * 1.02, 0.06 + idx * 0.082, 0.2, 'sine', 0.075);
        });
        // Phase 2 (0.56s): Crystalline Absofusion Impact + Unova Dragon Chord
        this.playTone(135, 30, 0.56, 0.54, 'sine', 0.24);
        this.playNoiseSwoosh(4800, 320, 0.56, 0.5, 0.17, 'bandpass');
        this.playCrackleBurst(0.56, 5200, 0.18, 0.14, 3.2, 'highpass');
        [164.81, 246.94, 329.63, 415.3, 493.88, 659.25, 987.77].forEach((f, idx) => {
          this.playTone(f, f, 0.56 + idx * 0.015, 0.72, idx < 2 ? 'sawtooth' : 'triangle', 0.08);
        });
        break;
      }

      case 'PLATE': {
        // Celestial Plate Tablet Resonance -> Divine Multitype Shift Chord
        this.playNoiseSwoosh(900, 4800, 0.0, 0.52, 0.09, 'bandpass');
        [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
          this.playTone(f, f * 1.008, idx * 0.078, 0.28, 'sine', 0.08);
        });
        this.playTone(130, 38, 0.56, 0.42, 'sine', 0.2);
        [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, idx) => {
          this.playTone(f, f, 0.56 + idx * 0.018, 0.74, idx < 2 ? 'triangle' : 'sine', 0.08);
        });
        break;
      }

      case 'EMAX': {
        // Darkest Day Abyssal Hum -> Cascading Ground Calamity Pillars -> Eternamax Infinity Detonation
        this.playTone(68, 42, 0.0, 0.85, 'sawtooth', 0.14);
        this.playNoiseSwoosh(160, 1450, 0.0, 0.6, 0.18, 'lowpass');
        for (let i = 0; i < 6; i++) {
          const pt = 0.08 + i * 0.075;
          this.playNoiseSwoosh(320 + i * 240, 2600 + i * 320, pt, 0.18, 0.12, 'bandpass');
          this.playTone(140 + i * 28, 72, pt, 0.14, 'sawtooth', 0.09);
        }
        this.playTone(115, 24, 0.56, 0.66, 'sine', 0.3);
        this.playNoiseSwoosh(3400, 180, 0.56, 0.62, 0.24, 'lowpass');
        this.playCrackleBurst(0.56, 4600, 0.22, 0.24, 2.8, 'highpass');
        [110.0, 164.81, 220.0, 277.18, 329.63, 440.0].forEach((f, idx) => {
          this.playTone(f, f * 0.99, 0.58 + idx * 0.016, 0.72, idx < 2 ? 'sawtooth' : 'triangle', 0.085);
        });
        break;
      }
    }
  }

  /**
   * Tailored, multi-layered Web Audio sound effects for every signature move.
   */
  public signatureMove(moveName: string, crowned = false, variant?: string): void {
    const out = this.getSfxDest();
    if (!out) return;
    this.duckBgm(
      moveName === '사이코브레이크'
        ? 3.6
        : moveName === '신비의칼'
          ? 2.4
          : moveName === '성스러운검'
            ? 2.45
            : crowned
              ? 1.75
              : 1.45
    );

    switch (moveName) {
      case '크로스플레임': {
        // Roaring crimson truth-fire orb gathering -> blazing ember gusts -> inferno burst at 0.72s
        this.playTone(74, 48, 0.0, 0.92, 'sawtooth', 0.085);
        this.playNoiseSwoosh(260, 1650, 0.0, 0.68, 0.16, 'lowpass');
        this.playNoiseSwoosh(420, 2900, 0.18, 0.62, 0.15, 'bandpass');
        this.playNoiseSwoosh(2100, 280, 0.7, 0.65, 0.23, 'lowpass');
        this.playTone(135, 34, 0.72, 0.5, 'sine', 0.23);
        for (let i = 0; i < 18; i++) {
          const t = 0.04 + i * 0.062 + (i % 3) * 0.012;
          const f = 1400 + ((i * 577) % 3400);
          this.playCrackleBurst(t, f, 0.028 + (i % 2) * 0.018, 0.085 + (i > 9 ? 0.04 : 0), 3.6, 'highpass');
          if (i % 3 === 0) {
            this.playTone(620 + (i % 5) * 140, 280, t, 0.04, 'triangle', 0.045);
          }
        }
        break;
      }

      case '크로스썬더': {
        // Sizzling ideal-lightning plasma arcs -> thunderbolt slam at 0.72s
        this.playTone(145, 310, 0.0, 0.68, 'sawtooth', 0.07);
        this.playNoiseSwoosh(1800, 7800, 0.02, 0.66, 0.11, 'bandpass');
        for (let i = 0; i < 16; i++) {
          const t = 0.02 + i * 0.043;
          const arcFreq = 2200 + ((i * 733) % 4400);
          this.playCrackleBurst(t, arcFreq, 0.024, 0.11, 7.5, 'bandpass');
          this.playTone(
            520 + (i % 4) * 260,
            1380 - (i % 3) * 240,
            t,
            0.036,
            i % 2 === 0 ? 'sawtooth' : 'square',
            0.048
          );
        }
        this.playCrackleBurst(0.72, 4400, 0.14, 0.25, 2.2, 'highpass');
        this.playTone(980, 92, 0.72, 0.22, 'sawtooth', 0.14);
        this.playTone(125, 28, 0.72, 0.62, 'sine', 0.25);
        this.playNoiseSwoosh(1100, 140, 0.74, 0.68, 0.2, 'lowpass');
        break;
      }

      case '근원의파동': {
        if (crowned) {
          // Primal Kyogre (2.50s): 6 rings + unified circular water splash aura (0.02..0.28s) -> roaring beams (0.36..1.05s) -> colossal water explosion (1.05s+) -> extended lingering steam (1.42..2.46s)
          [293.66, 392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, idx) => {
            const t = 0.03 + idx * 0.045;
            this.playTone(f, f * 1.12, t, 0.14, 'sine', 0.085);
            this.playCrackleBurst(t, 1850 + idx * 320, 0.035, 0.06, 3.0, 'bandpass');
          });
          // Roaring hydro cylinder beams launching out of the huge circular water splash
          this.playNoiseSwoosh(200, 1650, 0.36, 0.68, 0.18, 'lowpass');
          this.playNoiseSwoosh(440, 3400, 0.38, 0.64, 0.17, 'bandpass');
          this.playTone(90, 200, 0.37, 0.66, 'sine', 0.15);
          // Colossal water explosion on impact at 1.05s
          this.playNoiseSwoosh(3800, 140, 1.05, 0.84, 0.28, 'lowpass');
          this.playNoiseSwoosh(5600, 780, 1.05, 0.68, 0.22, 'bandpass');
          this.playTone(126, 24, 1.05, 0.68, 'sine', 0.28);
          for (let i = 0; i < 12; i++) {
            this.playCrackleBurst(1.05 + i * 0.048, 2200 + (i % 4) * 850, 0.06, 0.095, 2.2, 'bandpass');
          }
          // Extended lingering steam hiss tail (1.42..2.46s)
          this.playNoiseSwoosh(2600, 1100, 1.42, 0.65, 0.11, 'highpass');
          this.playNoiseSwoosh(2200, 950, 1.86, 0.6, 0.08, 'highpass');
        } else {
          // Base Kyogre (1.80s): 5 rings + unified circular water splash aura -> roaring hydro-pillars -> colossal splash at 0.82s
          [293.66, 392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
            const t = 0.04 + idx * 0.068;
            this.playTone(f, f * 1.12, t, 0.14, 'sine', 0.085);
            this.playCrackleBurst(t, 1800 + idx * 320, 0.035, 0.06, 3.0, 'bandpass');
          });
          this.playNoiseSwoosh(180, 1450, 0.28, 0.54, 0.18, 'lowpass');
          this.playNoiseSwoosh(420, 3200, 0.34, 0.48, 0.17, 'bandpass');
          this.playTone(88, 176, 0.3, 0.5, 'sine', 0.15);
          this.playNoiseSwoosh(3200, 190, 0.8, 0.74, 0.25, 'lowpass');
          this.playNoiseSwoosh(4800, 820, 0.82, 0.6, 0.18, 'bandpass');
          this.playTone(118, 28, 0.82, 0.56, 'sine', 0.24);
          for (let i = 0; i < 10; i++) {
            this.playCrackleBurst(0.82 + i * 0.052, 2200 + (i % 4) * 850, 0.055, 0.085, 2.2, 'bandpass');
          }
        }
        break;
      }

      case 'DD래리어트': {
        // Rapid black-purple whirlwind spin (0..0.42s) -> heavy dashing headbutt slam (0.44..0.72s) -> deep dark-violet explosion (0.72s+)
        this.playNoiseSwoosh(320, 2400, 0.0, 0.42, 0.17, 'bandpass');
        this.playNoiseSwoosh(480, 3200, 0.16, 0.36, 0.16, 'bandpass');
        for (let i = 0; i < 8; i++) {
          const t = i * 0.055;
          this.playTone(150 + i * 28, 220 + i * 32, t, 0.055, 'sawtooth', 0.07);
        }
        // Dashing headbutt impact around 0.45s
        this.playTone(210, 58, 0.44, 0.22, 'triangle', 0.2);
        this.playCrackleBurst(0.45, 2200, 0.06, 0.16, 2.2, 'bandpass');
        // Dark-violet explosive detonation at 0.72s
        this.playTone(138, 28, 0.72, 0.56, 'sine', 0.25);
        this.playTone(290, 62, 0.72, 0.38, 'sawtooth', 0.13);
        this.playNoiseSwoosh(3400, 180, 0.72, 0.65, 0.24, 'lowpass');
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(0.73 + i * 0.048, 2800 - i * 220, 0.04, 0.09, 2.8, 'bandpass');
        }
        break;
      }

      case '볼트태클': {
        // Supercharged electric aura + supersonic dash + reckless tackle crash at 0.72s
        this.playNoiseSwoosh(1400, 6400, 0.0, 0.66, 0.12, 'bandpass');
        for (let i = 0; i < 13; i++) {
          const t = i * 0.052;
          this.playCrackleBurst(t, 2800 + (i % 4) * 900, 0.025, 0.095, 6.5, 'bandpass');
          this.playTone(340 + i * 48, 420 + i * 52, t, 0.045, 'sawtooth', 0.05);
        }
        this.playTone(150, 36, 0.72, 0.44, 'sine', 0.24);
        this.playNoiseSwoosh(3800, 300, 0.72, 0.44, 0.19, 'bandpass');
        break;
      }

      case '물수리검': {
        // Spinning razor water shuriken slice + crisp water splash chime (per hit)
        this.playNoiseSwoosh(2400, 6800, 0, 0.15, 0.12, 'bandpass');
        this.playTone(1560, 760, 0.01, 0.13, 'triangle', 0.09);
        this.playCrackleBurst(0.16, 3600, 0.08, 0.12, 2.8, 'bandpass');
        this.playTone(987.77, 1318.51, 0.16, 0.13, 'sine', 0.075);
        break;
      }

      case '공간절단': {
        // Eerie space-time distortion -> razor spatial blade rip -> dimensional glass shatter at 0.72s
        this.playTone(440, 165, 0.0, 0.48, 'sawtooth', 0.08);
        this.playTone(660, 247.5, 0.04, 0.46, 'sine', 0.08);
        this.playNoiseSwoosh(1400, 7800, 0.44, 0.26, 0.16, 'bandpass');
        this.playTone(2489.02, 880, 0.64, 0.22, 'sawtooth', 0.1);
        this.playCrackleBurst(0.72, 5800, 0.24, 0.18, 4.2, 'highpass');
        this.playTone(135, 32, 0.72, 0.48, 'sine', 0.22);
        break;
      }

      case '시간의포효': {
        // Heavy mechanical clockwork ticks slowing down -> time-warp dip -> draconic roar blast at 0.72s
        [0.04, 0.15, 0.28, 0.43].forEach((t, idx) => {
          const f = [1318.51, 987.77, 783.99, 587.33][idx];
          this.playCrackleBurst(t, 4200 - idx * 450, 0.02, 0.09, 5.5, 'bandpass');
          this.playTone(f, f * 0.96, t, 0.18, 'sine', 0.08);
        });
        this.playTone(92, 44, 0.52, 0.74, 'sawtooth', 0.13);
        this.playNoiseSwoosh(380, 3400, 0.56, 0.65, 0.19, 'bandpass');
        this.playTone(145, 30, 0.72, 0.58, 'sine', 0.24);
        break;
      }

      case '지오컨트롤': {
        // Radiant Yggdrasil fairy-aura prism arpeggio across 0..1.35s ending in a full-power stat surge chord
        this.playTone(196, 293.66, 0.0, 0.9, 'triangle', 0.09);
        this.playNoiseSwoosh(1400, 7600, 0.05, 0.85, 0.09, 'bandpass');
        [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, idx) => {
          this.playTone(f, f * 1.01, 0.04 + idx * 0.11, 0.3, 'sine', 0.08);
          this.playTone(f * 1.5, f * 1.5, 0.06 + idx * 0.11, 0.22, 'triangle', 0.04);
        });
        [392.0, 587.33, 783.99, 1174.66].forEach((f, idx) => {
          this.playTone(f, f, 0.95 + idx * 0.02, 0.5, 'sine', 0.075);
        });
        break;
      }

      case '데스윙': {
        // Dual ominous dark wingbeats -> crimson beam strike -> ascending life-drain siphon chimes (dr: 0.75)
        this.playNoiseSwoosh(2400, 340, 0.0, 0.24, 0.14, 'bandpass');
        this.playNoiseSwoosh(2800, 320, 0.24, 0.26, 0.15, 'bandpass');
        this.playTone(110, 58, 0.04, 0.65, 'sawtooth', 0.1);
        this.playTone(311.13, 622.25, 0.42, 0.42, 'sawtooth', 0.085);
        this.playNoiseSwoosh(900, 4200, 0.6, 0.46, 0.17, 'bandpass');
        this.playTone(130, 34, 0.72, 0.46, 'sine', 0.21);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f * 1.06, 0.78 + idx * 0.075, 0.2, 'sine', 0.065);
        });
        break;
      }

      case '치기치기': {
        for (let i = 0; i < 6; i++) {
          const t = i * 0.065;
          this.playCrackleBurst(t, 2100 + i * 240, 0.035, 0.11, 2.4, 'bandpass');
          this.playTone(320 + i * 55, 580 + i * 70, t, 0.06, 'triangle', 0.075);
        }
        this.playCrackleBurst(0.42, 3000, 0.08, 0.2, 2.2, 'bandpass');
        this.playTone(170, 34, 0.42, 0.34, 'sine', 0.24);
        this.playNoiseSwoosh(1800, 260, 0.42, 0.32, 0.16, 'lowpass');
        break;
      }

      case '사우전드애로우': {
        // Emerald hive hum -> 10 whistling sky-arrows raining down -> heavy ground-pinning tectonic slam at 0.72s
        this.playTone(220, 330, 0.0, 0.28, 'square', 0.055);
        for (let i = 0; i < 10; i++) {
          const t = 0.1 + i * 0.058;
          this.playTone(1720 - i * 42, 610, t, 0.075, 'triangle', 0.068);
          this.playNoiseSwoosh(4400, 1400, t, 0.068, 0.07, 'bandpass');
        }
        this.playTone(122, 30, 0.72, 0.48, 'sine', 0.23);
        this.playNoiseSwoosh(1600, 210, 0.72, 0.48, 0.19, 'lowpass');
        break;
      }

      case '코어퍼니셔': {
        // Hexagonal radar lock-on -> 3 Z-glyph laser-carving sweeps -> inward compression -> colossal final explosion at 0.94s
        [659.25, 880, 1174.66].forEach((f, idx) => {
          this.playTone(f, f, idx * 0.05, 0.08, 'square', 0.055);
        });
        [0.18, 0.36, 0.54].forEach((t, idx) => {
          this.playNoiseSwoosh(1400 + idx * 500, 6200, t, 0.16, 0.14, 'bandpass');
          this.playTone(330 + idx * 140, 880 + idx * 180, t, 0.15, 'sawtooth', 0.085);
        });
        // Vacuum implosion pull before detonation
        this.playTone(160, 560, 0.76, 0.18, 'sawtooth', 0.09);
        this.playNoiseSwoosh(380, 2400, 0.76, 0.18, 0.12, 'bandpass');
        // Massive final explosion boom + thunderous shockwave & fiery crackle (0.94s -> 1.72s)
        this.playTone(145, 24, 0.94, 0.82, 'sine', 0.3);
        this.playTone(118, 30, 0.94, 0.68, 'triangle', 0.2);
        this.playCrackleBurst(0.94, 420, 0.24, 0.28, 1.4, 'lowpass');
        this.playNoiseSwoosh(3200, 120, 0.94, 0.78, 0.26, 'lowpass');
        this.playCrackleBurst(1.06, 1800, 0.16, 0.2, 2.2, 'bandpass');
        this.playTone(96, 22, 1.18, 0.54, 'sine', 0.22);
        break;
      }

      case '거수참': {
        // 칼로 때리는 효과음: Crisp blade unsheathe -> twin razor sword-wind slashes -> heavy metallic blade cleave & Excalibur clang at 0.82s
        this.playNoiseSwoosh(2400, 7600, 0.0, 0.22, 0.11, 'bandpass');
        this.playTone(1760, 2637.02, 0.02, 0.2, 'sine', 0.08);
        // Twin sharp sword-wind swing sweeps
        this.playNoiseSwoosh(1500, 7200, 0.34, 0.16, 0.15, 'bandpass');
        this.playTone(1480, 520, 0.34, 0.14, 'sawtooth', 0.09);
        this.playNoiseSwoosh(1800, 7800, 0.52, 0.18, 0.16, 'bandpass');
        this.playTone(1860, 620, 0.52, 0.15, 'sawtooth', 0.095);
        // Heavy steel sword-strike cleave impact & metallic edge ring at 0.80s–0.82s
        this.playCrackleBurst(0.8, 4200, 0.085, 0.24, 2.2, 'highpass');
        this.playNoiseSwoosh(2200, 8600, 0.78, 0.22, 0.18, 'bandpass');
        this.playTone(1318.51, 1318.51, 0.82, 0.34, 'sine', 0.1);
        this.playTone(1975.53, 1975.53, 0.82, 0.28, 'triangle', 0.07);
        this.playTone(240, 44, 0.82, 0.42, 'sine', 0.24);
        if (crowned) {
          // Crowned Sword Excalibur twin-dimensional slash + royal blade clang
          [587.33, 880, 1174.66, 1760].forEach((f, idx) => {
            this.playTone(f, f * 1.01, 0.14 + idx * 0.055, 0.28, 'triangle', 0.065);
          });
          this.playCrackleBurst(0.66, 5200, 0.075, 0.16, 3.0, 'highpass');
          this.playCrackleBurst(0.84, 5800, 0.16, 0.2, 3.6, 'highpass');
          this.playTone(2959.96, 2959.96, 0.83, 0.32, 'sine', 0.065);
          this.playTone(115, 28, 0.82, 0.54, 'sine', 0.26);
        }
        break;
      }

      case '거수탄': {
        // 방패로 막는 효과음: Heavy iron shield lock-in -> fortress charge -> metallic shield-deflect CLANG-THUNK at 0.82s
        this.playCrackleBurst(0.02, 1700, 0.045, 0.16, 2.0, 'bandpass');
        this.playTone(160, 82, 0.02, 0.15, 'triangle', 0.14);
        this.playCrackleBurst(0.18, 1900, 0.045, 0.17, 2.0, 'bandpass');
        this.playTone(210, 96, 0.18, 0.16, 'triangle', 0.14);
        this.playNoiseSwoosh(280, 1850, 0.32, 0.44, 0.15, 'lowpass');
        // Unmistakable metallic shield-block / parry CLANG-THUNK at 0.80s–0.82s
        this.playCrackleBurst(0.8, 2200, 0.06, 0.28, 1.8, 'bandpass');
        [311.13, 466.16, 783.99, 1174.66].forEach((f, idx) => {
          this.playTone(f, f * 0.985, 0.82, 0.24 - idx * 0.03, 'triangle', 0.095 - idx * 0.015);
        });
        this.playTone(125, 28, 0.82, 0.54, 'sine', 0.26);
        this.playNoiseSwoosh(2400, 180, 0.82, 0.48, 0.2, 'lowpass');
        if (crowned) {
          // Crowned Shield Aegis triple shield-wall blocks + heavy fortress bastion resonance
          this.playCrackleBurst(0.46, 2000, 0.045, 0.17, 1.9, 'bandpass');
          this.playTone(311.13, 306, 0.46, 0.18, 'triangle', 0.08);
          this.playCrackleBurst(0.64, 2150, 0.045, 0.18, 1.9, 'bandpass');
          this.playTone(392.0, 386, 0.64, 0.18, 'triangle', 0.085);
          this.playCrackleBurst(0.83, 2500, 0.08, 0.26, 1.7, 'bandpass');
          this.playTone(105, 24, 0.82, 0.64, 'sine', 0.28);
        }
        break;
      }

      case '단애의칼': {
        if (crowned) {
          // Primal Groudon (2.45s):
          // 1) Progressive ground fractures (0..0.68s) + golden light surge
          this.playTone(62, 38, 0.0, 0.66, 'sawtooth', 0.14);
          this.playNoiseSwoosh(120, 740, 0.02, 0.64, 0.18, 'lowpass');
          for (let i = 0; i < 6; i++) {
            this.playCrackleBurst(0.05 + i * 0.10, 1450 + i * 240, 0.045, 0.1, 2.5, 'bandpass');
          }
          // 2) Giant 1.33x stone spires erupt alongside HUGE roaring flames (0.68..1.10s)
          this.playTone(155, 34, 0.68, 0.38, 'triangle', 0.25);
          this.playNoiseSwoosh(280, 2600, 0.68, 0.42, 0.22, 'bandpass');
          this.playCrackleBurst(0.68, 1850, 0.12, 0.22, 2.0, 'bandpass');
          this.playNoiseSwoosh(1800, 320, 0.72, 0.38, 0.18, 'lowpass');
          // 3) Giant spires slowly cracking under tectonic pressure (1.10..1.70s)
          for (let i = 0; i < 5; i++) {
            this.playCrackleBurst(1.12 + i * 0.12, 1650 + i * 320, 0.055, 0.12, 2.6, 'bandpass');
          }
          this.playTone(72, 148, 1.12, 0.58, 'sawtooth', 0.13);
          // 4) Spires shatter + COLOSSAL volcanic lava pillar detonation (1.72s+)
          this.playTone(108, 22, 1.72, 0.72, 'sine', 0.32);
          this.playNoiseSwoosh(2900, 130, 1.72, 0.74, 0.28, 'lowpass');
          for (let i = 0; i < 9; i++) {
            const t = 1.72 + i * 0.072;
            this.playCrackleBurst(t, 1200 + (i % 4) * 400, 0.065, 0.12, 2.3, 'bandpass');
            this.playTone(170 - (i % 3) * 22, 56, t, 0.11, 'triangle', 0.11);
          }
        } else {
          // Base Groudon (1.95s):
          // 1) Progressive ground fractures from Groudon -> Opponent (0..0.74s) + yellow light surge
          this.playTone(64, 40, 0.0, 0.72, 'sawtooth', 0.13);
          this.playNoiseSwoosh(130, 680, 0.02, 0.7, 0.16, 'lowpass');
          for (let i = 0; i < 6; i++) {
            this.playCrackleBurst(0.06 + i * 0.115, 1400 + i * 240, 0.04, 0.095, 2.6, 'bandpass');
          }
          // Yellow light burst right beneath defender (0.72..0.88s)
          this.playTone(220, 640, 0.7, 0.22, 'triangle', 0.12);
          // 2) Sharp reddish-brown rock spires smashing up beneath defender (0.88..1.90s)
          this.playTone(145, 28, 0.88, 0.54, 'sine', 0.28);
          this.playNoiseSwoosh(2400, 160, 0.88, 0.62, 0.24, 'lowpass');
          for (let i = 0; i < 7; i++) {
            const t = 0.88 + i * 0.068;
            this.playCrackleBurst(t, 1350 + (i % 4) * 360, 0.055, 0.11, 2.2, 'bandpass');
            this.playTone(165 - (i % 3) * 20, 58, t, 0.1, 'triangle', 0.11);
          }
        }
        break;
      }

      case '화룡점정': {
        // Ascending stratospheric cyclone (0..0.32s, Rayquaza vanishes into sky) -> supersonic meteor dive -> Delta nuclear blast at 0.82s
        this.playNoiseSwoosh(380, 5600, 0.0, 0.34, 0.14, 'bandpass');
        this.playTone(180, 880, 0.02, 0.32, 'sawtooth', 0.085);
        // Supersonic dragon dive scream (0.40..0.80s)
        this.playNoiseSwoosh(5800, 720, 0.42, 0.38, 0.18, 'bandpass');
        this.playTone(1180, 196, 0.44, 0.36, 'sawtooth', 0.11);
        // Delta Dragon nuclear impact detonation at 0.82s
        this.playTone(120, 26, 0.82, 0.62, 'sine', 0.27);
        this.playNoiseSwoosh(3600, 180, 0.82, 0.64, 0.24, 'lowpass');
        this.playCrackleBurst(0.82, 4200, 0.16, 0.2, 2.5, 'highpass');
        break;
      }

      case '미스트볼': {
        // Swirling misty feather wind-chime -> soft velvet mist-sphere pop at 0.72s + SpA-down shimmer
        this.playNoiseSwoosh(1800, 5800, 0.0, 0.56, 0.09, 'highpass');
        [783.99, 987.77, 1318.51, 1567.98].forEach((f, idx) => {
          this.playTone(f, f * 1.02, idx * 0.11, 0.28, 'sine', 0.075);
        });
        this.playTone(185, 56, 0.72, 0.36, 'sine', 0.17);
        this.playCrackleBurst(0.72, 4200, 0.18, 0.13, 3.0, 'bandpass');
        this.playTone(987.77, 659.25, 0.88, 0.22, 'sine', 0.06);
        break;
      }

      case '라스트퍼지': {
        // Focused diamond lens charge -> blinding pure-white prism laser at 0.72s + SpD-down shimmer
        this.playTone(587.33, 1860, 0.0, 0.58, 'sine', 0.09);
        this.playNoiseSwoosh(2200, 8000, 0.1, 0.52, 0.095, 'bandpass');
        this.playTone(1396.91, 1396.91, 0.62, 0.32, 'sawtooth', 0.1);
        this.playNoiseSwoosh(6400, 1200, 0.7, 0.44, 0.17, 'bandpass');
        this.playTone(150, 40, 0.72, 0.44, 'sine', 0.2);
        this.playTone(1174.66, 783.99, 0.88, 0.22, 'sine', 0.06);
        break;
      }

      case '카타스트로피': {
        // Ominous cursed Ruin bell toll -> abyssal void suction -> HP-halving cataclysmic collapse at 0.72s
        this.playTone(130.81, 65.41, 0.0, 0.65, 'sawtooth', 0.11);
        this.playTone(440, 415.3, 0.02, 0.42, 'sine', 0.09);
        this.playTone(392, 369.99, 0.24, 0.42, 'sine', 0.09);
        this.playNoiseSwoosh(2600, 260, 0.08, 0.6, 0.14, 'bandpass');
        this.playTone(115, 26, 0.72, 0.58, 'sine', 0.25);
        this.playNoiseSwoosh(1800, 200, 0.72, 0.54, 0.19, 'lowpass');
        break;
      }

      case '사이코브레이크': {
        const isMegaMewtwo = variant === 'MEGA_MEWTWO' || crowned;
        // Phase 1 (0.00..0.46s): Psychic levitation gravity lift & binaural Esper lock-on
        this.playTone(isMegaMewtwo ? 140 : 185, isMegaMewtwo ? 440 : 540, 0.0, 0.44, 'sine', 0.11);
        this.playTone(isMegaMewtwo ? 210 : 280, isMegaMewtwo ? 660 : 810, 0.03, 0.42, 'triangle', 0.075);
        this.playNoiseSwoosh(420, isMegaMewtwo ? 2800 : 3600, 0.04, 0.42, 0.12, 'bandpass');

        // Phase 2 (0.48..2.02s): Dedicated levitating continuous telekinetic barrage / dark psychic wave absorption
        if (isMegaMewtwo) {
          // Mega Mewtwo X/Y: deep oppressive sub-bass void + 16 rhythmic wave-absorption telekinetic pulses
          this.playTone(68, 46, 0.46, 1.58, 'sawtooth', 0.095);
          for (let i = 0; i < 16; i++) {
            const t = 0.48 + i * 0.095;
            const pitchDrop = 1 - i * 0.015;
            this.playNoiseSwoosh(2400 * pitchDrop, 650, t, 0.085, 0.11, 'bandpass');
            this.playTone(580 + (i % 4) * 95, 190 + (i % 3) * 35, t, 0.075, 'sine', 0.09);
            this.playCrackleBurst(t + 0.02, 2200 + (i % 5) * 380, 0.022, 0.075, 4.8, 'bandpass');
            this.playTone(135, 58, t + 0.02, 0.065, 'triangle', 0.085);
          }
        } else {
          // Base Mewtwo: 16 sharp piercing Esper barrage strikes hitting mid-air target
          this.playTone(220, 310, 0.46, 1.55, 'sine', 0.06);
          for (let i = 0; i < 16; i++) {
            const t = 0.48 + i * 0.095;
            const baseF = 880 + (i % 5) * 145;
            this.playTone(baseF, baseF * 0.42, t, 0.068, 'triangle', 0.085);
            this.playNoiseSwoosh(4200, 1100, t, 0.065, 0.105, 'bandpass');
            this.playCrackleBurst(t + 0.01, 3600 + (i % 4) * 520, 0.018, 0.08, 5.2, 'highpass');
            this.playTone(170, 72, t + 0.015, 0.055, 'sine', 0.075);
          }
        }

        // Phase 3 (2.02..2.38s): Dark purple compression implosion before clearing
        this.playNoiseSwoosh(isMegaMewtwo ? 3200 : 4200, 140, 2.02, 0.36, 0.15, 'lowpass');
        this.playTone(isMegaMewtwo ? 110 : 140, 38, 2.04, 0.36, 'sawtooth', 0.11);

        // Phase 4 (2.42..3.38s): Expanding Psychic Wave Explosion (사이코 파동 폭발)
        this.playTone(isMegaMewtwo ? 118 : 148, 24, 2.42, 0.78, 'sine', 0.30);
        this.playNoiseSwoosh(280, 7400, 2.42, 0.42, 0.22, 'bandpass');
        this.playNoiseSwoosh(4200, 180, 2.48, 0.68, 0.21, 'lowpass');
        [523.25, 659.25, 880, 1174.66].forEach((freq, idx) => {
          this.playTone(freq, freq * 1.42, 2.42 + idx * 0.055, 0.42, 'sine', 0.09);
        });
        for (let b = 0; b < 4; b++) {
          const bt = 2.44 + b * 0.14;
          const weight = b === 0 ? 1 : 0.76 - b * 0.12;
          this.playTone(isMegaMewtwo ? 220 + b * 60 : 310 + b * 75, 95, bt, 0.26, 'triangle', 0.14 * weight);
          this.playCrackleBurst(bt, isMegaMewtwo ? 2800 : 3800, 0.07, 0.12 * weight, 3.2, 'bandpass');
        }
        break;
      }

      case '기어소서':
      case '기어체인지': {
        // Interlocking metallic clockwork gear ratchets & spinning steel flywheel
        const isShift = moveName === '기어체인지';
        const count = isShift ? 9 : 6;
        for (let i = 0; i < count; i++) {
          const t = i * (isShift ? 0.068 : 0.082);
          this.playTone(620 + i * 105, 920 + i * 115, t, 0.055, 'square', 0.06);
          this.playCrackleBurst(t, 3600 + i * 360, 0.025, 0.085, 6.2, 'bandpass');
        }
        this.playNoiseSwoosh(1800, isShift ? 7400 : 6200, 0.12, 0.42, 0.1, 'bandpass');
        if (!isShift) {
          this.playCrackleBurst(0.7, 4600, 0.1, 0.16, 3.0, 'highpass');
          this.playTone(165, 42, 0.72, 0.36, 'sine', 0.19);
        }
        break;
      }

      case '드래곤에너지': {
        // Primal crimson dragon maw roar -> surging draconic laser eruption at 0.72s
        this.playTone(82, 196, 0.0, 0.58, 'sawtooth', 0.11);
        this.playNoiseSwoosh(240, 3400, 0.04, 0.6, 0.15, 'bandpass');
        this.playTone(440, 880, 0.34, 0.38, 'sawtooth', 0.09);
        this.playTone(115, 28, 0.72, 0.56, 'sine', 0.25);
        this.playNoiseSwoosh(2200, 220, 0.72, 0.54, 0.21, 'lowpass');
        break;
      }

      case '썬더프리즌': {
        // 6 metallic electric cage-bars snapping shut around enemy -> trapped high-voltage shock burst at 0.72s
        for (let i = 0; i < 6; i++) {
          const t = 0.06 + i * 0.082;
          this.playTone(760 + i * 85, 1020 + i * 70, t, 0.055, 'square', 0.058);
          this.playCrackleBurst(t, 3000 + i * 420, 0.032, 0.1, 7.0, 'bandpass');
        }
        this.playCrackleBurst(0.72, 4800, 0.18, 0.22, 3.0, 'highpass');
        this.playTone(135, 34, 0.72, 0.46, 'sine', 0.22);
        break;
      }

      case '마그마스톰': {
        // Swirling magma vortex howl + bubbling molten lava pops -> volcanic storm eruption at 0.72s
        this.playNoiseSwoosh(180, 1550, 0.0, 0.72, 0.18, 'bandpass');
        this.playTone(75, 130, 0.02, 0.66, 'sawtooth', 0.12);
        for (let i = 0; i < 11; i++) {
          const t = 0.08 + i * 0.056;
          this.playCrackleBurst(t, 1200 + (i % 4) * 520, 0.05, 0.11, 2.2, 'bandpass');
          this.playTone(190 + i * 32, 320 + i * 24, t, 0.06, 'triangle', 0.06);
        }
        this.playTone(115, 30, 0.72, 0.58, 'sine', 0.25);
        this.playNoiseSwoosh(2600, 220, 0.72, 0.62, 0.22, 'lowpass');
        break;
      }

      case '초승달의기도': {
        // Celestial lunar harp arpeggio + pure status-cleansing moonlight heal bell
        this.playNoiseSwoosh(1600, 6600, 0.04, 0.62, 0.085, 'highpass');
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
          this.playTone(f, f * 1.01, idx * 0.095, 0.38, 'sine', 0.085);
          this.playTone(f * 2, f * 2, 0.03 + idx * 0.095, 0.24, 'triangle', 0.038);
        });
        break;
      }

      case '묵사발': {
        // Slow colossal footsteps + heavy twin stone hands squeezing -> titanic crush slam at 0.72s
        this.playTone(95, 48, 0.0, 0.22, 'sine', 0.16);
        this.playTone(90, 44, 0.24, 0.22, 'sine', 0.18);
        this.playTone(72, 54, 0.36, 0.34, 'sawtooth', 0.12);
        this.playNoiseSwoosh(180, 980, 0.16, 0.5, 0.16, 'lowpass');
        this.playTone(135, 24, 0.72, 0.64, 'sine', 0.29);
        this.playTone(220, 46, 0.72, 0.44, 'triangle', 0.17);
        this.playCrackleBurst(0.72, 1600, 0.16, 0.19, 2.0, 'bandpass');
        this.playNoiseSwoosh(2200, 140, 0.72, 0.56, 0.23, 'lowpass');
        break;
      }

      case '얼어붙은 세계': {
        // Sweeping sub-zero arctic gale + shattering glacier spikes + speed-freezing snap at 0.72s
        this.playNoiseSwoosh(800, 5800, 0.0, 0.66, 0.15, 'bandpass');
        this.playTone(1760, 880, 0.04, 0.46, 'sine', 0.08);
        for (let i = 0; i < 6; i++) {
          const t = 0.12 + i * 0.088;
          this.playCrackleBurst(t, 4400 + i * 450, 0.04, 0.11, 3.8, 'highpass');
        }
        this.playCrackleBurst(0.72, 6200, 0.22, 0.19, 3.6, 'highpass');
        this.playTone(135, 32, 0.72, 0.52, 'sine', 0.23);
        break;
      }

      case '콜드플레어': {
        // Sub-zero frost crackle + blazing crimson truth-fire cyclone -> ice-flame burn burst at 0.72s
        this.playTone(82, 48, 0.0, 0.8, 'sawtooth', 0.1);
        this.playNoiseSwoosh(340, 4200, 0.0, 0.68, 0.16, 'bandpass');
        for (let i = 0; i < 12; i++) {
          const t = 0.06 + i * 0.054;
          this.playCrackleBurst(t, 1600 + (i % 4) * 950, 0.04, 0.11, 2.8, 'bandpass');
        }
        this.playNoiseSwoosh(3200, 260, 0.72, 0.62, 0.23, 'lowpass');
        this.playCrackleBurst(0.72, 5600, 0.2, 0.17, 3.4, 'highpass');
        this.playTone(130, 28, 0.72, 0.56, 'sine', 0.25);
        break;
      }

      case '프리즈볼트': {
        // Electrified sub-zero plasma charge -> shattering glacier thunderstrike at 0.72s
        this.playTone(145, 72, 0.0, 0.66, 'sawtooth', 0.1);
        this.playNoiseSwoosh(900, 6400, 0.0, 0.62, 0.15, 'bandpass');
        for (let i = 0; i < 10; i++) {
          const t = 0.05 + i * 0.06;
          this.playCrackleBurst(t, 3200 + (i % 3) * 1200, 0.032, 0.12, 6.2, 'bandpass');
          this.playTone(620 + (i % 3) * 240, 1080, t, 0.04, 'sawtooth', 0.055);
        }
        this.playCrackleBurst(0.72, 5800, 0.22, 0.21, 3.6, 'highpass');
        this.playNoiseSwoosh(2600, 180, 0.72, 0.56, 0.22, 'lowpass');
        this.playTone(125, 28, 0.72, 0.56, 'sine', 0.26);
        break;
      }

      case '암흑강타': {
        // Shadow martial breath focus -> single devastating critical dark blow at 0.72s
        this.playTone(165, 82, 0.0, 0.44, 'sawtooth', 0.11);
        this.playNoiseSwoosh(1400, 320, 0.06, 0.36, 0.14, 'bandpass');
        this.playNoiseSwoosh(420, 7200, 0.52, 0.22, 0.19, 'bandpass');
        this.playTone(640, 88, 0.7, 0.28, 'sawtooth', 0.15);
        this.playTone(125, 26, 0.72, 0.54, 'sine', 0.26);
        this.playCrackleBurst(0.72, 4000, 0.14, 0.21, 2.8, 'highpass');
        break;
      }

      case '수류연타': {
        // Crisp flowing water-stream punch swoosh + water-fist critical strike (plays per hit)
        this.playNoiseSwoosh(900, 5200, 0.0, 0.16, 0.14, 'bandpass');
        this.playTone(400, 960, 0.01, 0.12, 'triangle', 0.09);
        this.playTone(145, 40, 0.16, 0.22, 'sine', 0.2);
        this.playNoiseSwoosh(3200, 420, 0.16, 0.24, 0.16, 'lowpass');
        this.playCrackleBurst(0.16, 2800, 0.06, 0.11, 2.6, 'bandpass');
        break;
      }

      case 'V제너레이트': {
        // Victini blazing V-ignition -> roaring solar meteor spiral -> colossal V-brand supernova at 0.76s
        this.playTone(130, 520, 0.0, 0.36, 'sawtooth', 0.11);
        this.playNoiseSwoosh(380, 4200, 0.02, 0.68, 0.17, 'bandpass');
        for (let i = 0; i < 12; i++) {
          this.playCrackleBurst(0.06 + i * 0.055, 1800 + (i % 4) * 650, 0.035, 0.095, 3.0, 'highpass');
        }
        this.playTone(118, 28, 0.76, 0.62, 'sine', 0.28);
        this.playNoiseSwoosh(3200, 220, 0.76, 0.6, 0.24, 'lowpass');
        break;
      }

      case '심판의뭉치': {
        // Celestial creation wheel chime -> descending judgment meteors -> radiant supernova pillar at 0.76s
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
          this.playTone(f, f * 1.01, idx * 0.055, 0.28, 'sine', 0.085);
        });
        for (let i = 0; i < 8; i++) {
          this.playNoiseSwoosh(3600, 720, 0.22 + i * 0.06, 0.12, 0.095, 'bandpass');
          this.playTone(1480 - i * 85, 420, 0.22 + i * 0.06, 0.09, 'triangle', 0.06);
        }
        this.playTone(110, 28, 0.76, 0.64, 'sine', 0.27);
        this.playNoiseSwoosh(2400, 260, 0.76, 0.58, 0.22, 'lowpass');
        // Lingering starlight afterimage chimes
        [1567.98, 2093.0, 2637.02, 1975.53, 2349.32].forEach((f, idx) => {
          this.playTone(f, f * 1.01, 1.48 + idx * 0.11, 0.32, 'sine', 0.042);
        });
        break;
      }

      case '다크홀': {
        // Abyssal nightmare portal drone -> dragging shadow tendrils -> eerie sleep resonance
        this.playTone(110, 52, 0.0, 0.95, 'sawtooth', 0.12);
        this.playNoiseSwoosh(1800, 180, 0.05, 0.85, 0.15, 'bandpass');
        [440, 392, 349.23, 293.66].forEach((f, idx) => {
          this.playTone(f, f * 0.94, 0.28 + idx * 0.14, 0.34, 'sine', 0.08);
        });
        break;
      }

      case '시드플레어': {
        // Sparkling botanical seed charge -> supersonic petal rush -> blinding emerald-rose shock blast at 0.72s
        [659.25, 880, 1174.66, 1567.98].forEach((f, idx) => {
          this.playTone(f, f * 1.03, idx * 0.07, 0.22, 'sine', 0.08);
        });
        this.playNoiseSwoosh(900, 5800, 0.12, 0.56, 0.14, 'bandpass');
        this.playTone(135, 32, 0.72, 0.54, 'sine', 0.25);
        this.playNoiseSwoosh(4200, 340, 0.72, 0.52, 0.21, 'lowpass');
        break;
      }

      case '플라즈마피스트': {
        // Supersonic thunder-dash triple blitz -> twin crossed ionized plasma punches at 0.72s
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(0.04 + i * 0.08, 2800 + (i % 3) * 1100, 0.03, 0.12, 6.8, 'bandpass');
        }
        this.playNoiseSwoosh(1200, 7400, 0.14, 0.42, 0.16, 'bandpass');
        this.playTone(135, 32, 0.72, 0.5, 'sine', 0.25);
        this.playCrackleBurst(0.72, 4800, 0.18, 0.24, 2.8, 'highpass');
        break;
      }

      case '섀도스틸': {
        // Shadow sink glide -> sudden spectral uppercut ambush -> shimmering stat-steal siphon return
        this.playNoiseSwoosh(1400, 220, 0.0, 0.32, 0.13, 'lowpass');
        this.playNoiseSwoosh(320, 5200, 0.36, 0.26, 0.18, 'bandpass');
        this.playTone(145, 36, 0.68, 0.44, 'sine', 0.24);
        [587.33, 783.99, 1046.5, 1396.91].forEach((f, idx) => {
          this.playTone(f, f * 1.05, 0.8 + idx * 0.065, 0.18, 'sine', 0.07);
        });
        break;
      }

      case '고스트다이브': {
        // Vanish into shadow realm -> sudden dimensional ambush slash at ~0.68s
        this.playNoiseSwoosh(1100, 180, 0.0, 0.3, 0.14, 'lowpass');
        this.playTone(220, 88, 0.04, 0.28, 'sine', 0.1);
        this.playNoiseSwoosh(420, 6200, 0.62, 0.24, 0.2, 'bandpass');
        this.playTone(140, 34, 0.66, 0.46, 'sine', 0.25);
        this.playCrackleBurst(0.68, 3800, 0.1, 0.2, 2.4, 'bandpass');
        break;
      }

      case '코멧펀치': {
        // Starlight steel ignition -> supersonic meteor rush -> titanium star-shatter smash at 0.72s
        this.playTone(220, 660, 0.0, 0.42, 'triangle', 0.1);
        this.playNoiseSwoosh(800, 6400, 0.1, 0.52, 0.16, 'bandpass');
        this.playCrackleBurst(0.72, 3400, 0.12, 0.24, 2.0, 'bandpass');
        this.playTone(128, 28, 0.72, 0.52, 'sine', 0.26);
        break;
      }

      case '화염볼': {
        // Ball juggle bounce -> roaring flaming kick snap -> blazing comet impact at 0.72s
        this.playTone(340, 580, 0.04, 0.1, 'sine', 0.1);
        this.playTone(460, 220, 0.26, 0.12, 'triangle', 0.13);
        this.playNoiseSwoosh(380, 3600, 0.28, 0.42, 0.18, 'bandpass');
        this.playTone(125, 30, 0.72, 0.54, 'sine', 0.26);
        this.playNoiseSwoosh(2600, 220, 0.72, 0.54, 0.22, 'lowpass');
        break;
      }

      case '드래곤애로우': {
        // Twin supersonic Dreepy missile launch whistle + spectral dragon burst (per hit)
        this.playNoiseSwoosh(1800, 7200, 0.0, 0.16, 0.13, 'bandpass');
        this.playTone(880, 1560, 0.0, 0.14, 'sawtooth', 0.07);
        this.playTone(150, 42, 0.18, 0.22, 'sine', 0.2);
        this.playCrackleBurst(0.18, 3600, 0.07, 0.14, 2.8, 'bandpass');
        break;
      }

      case '테크노버스터': {
        // Cybernetic HUD lock-on beeps -> prismatic drive laser blast at 0.72s
        [1046.5, 1318.51, 1760].forEach((f, idx) => {
          this.playTone(f, f, idx * 0.08, 0.06, 'square', 0.065);
        });
        this.playNoiseSwoosh(1200, 8200, 0.24, 0.48, 0.16, 'bandpass');
        this.playTone(220, 880, 0.28, 0.42, 'sawtooth', 0.11);
        this.playTone(135, 32, 0.72, 0.5, 'sine', 0.24);
        break;
      }

      case '다이아스톰': {
        // Sparkling faceted diamond chimes -> roaring crystal tornado slice -> gem shatter burst at 0.72s
        [1174.66, 1479.98, 1760, 2349.32, 2959.96].forEach((f, idx) => {
          this.playTone(f, f * 1.01, idx * 0.065, 0.2, 'sine', 0.075);
        });
        this.playNoiseSwoosh(1600, 7400, 0.14, 0.56, 0.15, 'bandpass');
        this.playCrackleBurst(0.72, 5600, 0.22, 0.22, 3.8, 'highpass');
        this.playTone(130, 32, 0.72, 0.5, 'sine', 0.24);
        break;
      }

      case '신비의칼': {
        // Sacred Azure Horn-Saber unsheathe -> 6 rapid hydro crescent cleaves -> monumental sacred blade cleave at 1.12s
        this.playNoiseSwoosh(1800, 7800, 0.0, 0.32, 0.11, 'bandpass');
        this.playTone(1174.66, 2093, 0.04, 0.34, 'sine', 0.09);
        [0.44, 0.56, 0.68, 0.79, 0.90, 0.99].forEach((st, idx) => {
          this.playNoiseSwoosh(2000 + idx * 320, 8400, st, 0.12, 0.13, 'bandpass');
          this.playTone(1318.5 + idx * 110, 1975 + idx * 80, st, 0.08, 'triangle', 0.065);
        });
        this.playCrackleBurst(1.12, 5200, 0.22, 0.25, 2.4, 'highpass');
        this.playNoiseSwoosh(3600, 260, 1.12, 0.52, 0.21, 'lowpass');
        this.playTone(155, 32, 1.12, 0.54, 'sine', 0.25);
        break;
      }

      case '파멸의소원': {
        // Celestial wishing chimes -> orbital sky-seal hum -> heaven-splitting doom pillar at 0.76s
        [783.99, 987.77, 1318.51, 1567.98, 1975.53].forEach((f, idx) => {
          this.playTone(f, f * 1.01, idx * 0.075, 0.28, 'sine', 0.08);
        });
        this.playTone(180, 620, 0.32, 0.44, 'sawtooth', 0.1);
        this.playTone(115, 26, 0.76, 0.62, 'sine', 0.27);
        this.playNoiseSwoosh(3800, 260, 0.76, 0.58, 0.22, 'lowpass');
        break;
      }

      case '사이코부스트': {
        // Cosmic DNA helix oscillation -> reality-warping mega psy-beam -> hyperspace shockwave at 0.74s
        this.playTone(392, 1174.66, 0.0, 0.56, 'sine', 0.095);
        this.playTone(415, 1244.51, 0.04, 0.56, 'triangle', 0.07);
        this.playNoiseSwoosh(1100, 7600, 0.22, 0.5, 0.15, 'bandpass');
        this.playTone(125, 28, 0.74, 0.56, 'sine', 0.26);
        this.playCrackleBurst(0.74, 5200, 0.22, 0.2, 3.6, 'highpass');
        break;
      }

      case '드럼어택': {
        // Deep primal jungle drumbeat cadence -> subterranean root surge -> booming root eruption at 0.72s
        [0.04, 0.2, 0.36, 0.52].forEach((t, idx) => {
          this.playTone(165 - idx * 14, 52, t, 0.16, 'sine', 0.22);
          this.playCrackleBurst(t, 900 + idx * 180, 0.05, 0.12, 2.0, 'lowpass');
        });
        this.playTone(110, 28, 0.72, 0.54, 'sine', 0.26);
        this.playNoiseSwoosh(1400, 180, 0.72, 0.5, 0.2, 'lowpass');
        break;
      }

      case '노려맞히기': {
        // Sniper scope lock-on radar -> hypersonic piercing water-needle shot at 0.72s
        this.playTone(1480, 1480, 0.06, 0.06, 'sine', 0.08);
        this.playTone(1975.53, 1975.53, 0.22, 0.08, 'sine', 0.09);
        this.playNoiseSwoosh(6800, 900, 0.56, 0.22, 0.2, 'bandpass');
        this.playTone(1760, 240, 0.58, 0.2, 'sawtooth', 0.12);
        this.playTone(140, 34, 0.72, 0.44, 'sine', 0.24);
        break;
      }

      case '에어로블라스트': {
        // Deep abyssal tempest charge -> twin supersonic vortex cannon whistle -> thunderous sky-ocean burst at 0.72s
        this.playNoiseSwoosh(260, 4200, 0.0, 0.44, 0.16, 'bandpass');
        this.playTone(196, 784, 0.04, 0.4, 'triangle', 0.1);
        this.playNoiseSwoosh(1200, 7600, 0.34, 0.38, 0.22, 'bandpass');
        this.playTone(587.33, 1174.66, 0.38, 0.32, 'sawtooth', 0.09);
        this.playTone(135, 30, 0.72, 0.56, 'sine', 0.26);
        this.playNoiseSwoosh(3800, 240, 0.72, 0.52, 0.22, 'lowpass');
        break;
      }

      case '성스러운불꽃': {
        // Sacred rainbow phoenix chimes -> sweeping golden-crimson flame surge -> blazing solar supernova explosion
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f * 1.02, idx * 0.065, 0.26, 'sine', 0.085);
        });
        this.playNoiseSwoosh(420, 4800, 0.22, 0.48, 0.18, 'bandpass');
        this.playTone(140, 34, 0.72, 0.54, 'sine', 0.26);
        this.playNoiseSwoosh(3200, 200, 0.72, 0.56, 0.22, 'lowpass');
        this.playCrackleBurst(0.72, 4200, 0.18, 0.26, 2.2, 'highpass');
        // Phase 3 solar supernova impact around 2.48s
        this.playTone(124, 24, 2.46, 0.76, 'sine', 0.32);
        this.playNoiseSwoosh(4200, 160, 2.46, 0.72, 0.26, 'lowpass');
        this.playCrackleBurst(2.48, 4800, 0.24, 0.28, 2.4, 'highpass');
        [523.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f * 1.01, 2.48 + idx * 0.03, 0.46, 'triangle', 0.08);
        });
        break;
      }

      case '다이맥스포': {
        // Extended slow Dragon power gather (0..1.88s) -> sudden Dragon cannon blast (1.88s) -> crimson shock detonation at 2.12s
        this.playTone(74, 195, 0.0, 1.84, 'sawtooth', 0.11);
        this.playNoiseSwoosh(190, 3600, 0.06, 1.78, 0.16, 'bandpass');
        for (let i = 0; i < 4; i++) {
          this.playCrackleBurst(0.28 + i * 0.38, 1600 + i * 480, 0.06, 0.13, 2.5, 'bandpass');
        }
        this.playNoiseSwoosh(900, 8200, 1.88, 0.38, 0.23, 'bandpass');
        this.playTone(680, 190, 1.89, 0.36, 'sawtooth', 0.15);
        this.playTone(120, 26, 2.12, 0.68, 'sine', 0.3);
        this.playNoiseSwoosh(3800, 180, 2.12, 0.62, 0.24, 'lowpass');
        this.playCrackleBurst(2.12, 5000, 0.2, 0.26, 2.8, 'highpass');
        break;
      }

      case '무한다이빔': {
        // Phase 1: 4-direction dragon energy gather (0..0.92s) -> Phase 2: 5 rotating dragon waves converge (0.92..1.76s)
        // Phase 3: Colossal 2x Eternabeam hyper-laser roar (1.76s) -> Phase 4: Piercing ground dragon pillars + supernova at 2.02s
        this.playTone(58, 128, 0.0, 0.92, 'sawtooth', 0.12);
        this.playNoiseSwoosh(180, 2600, 0.0, 0.88, 0.16, 'lowpass');
        [293.66, 369.99, 440, 587.33, 739.99].forEach((freq, idx) => {
          this.playTone(freq * 0.85, freq * 1.18, 0.88 + idx * 0.14, 0.24, 'triangle', 0.09);
        });
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(0.22 + i * 0.23, 1850 + i * 420, 0.07, 0.15, 2.6, 'bandpass');
        }
        this.playNoiseSwoosh(920, 8600, 1.74, 0.56, 0.25, 'bandpass');
        this.playTone(760, 145, 1.76, 0.52, 'sawtooth', 0.18);
        this.playTone(108, 22, 2.02, 0.86, 'sine', 0.34);
        this.playNoiseSwoosh(4400, 150, 2.02, 0.78, 0.28, 'lowpass');
        this.playCrackleBurst(2.02, 5600, 0.28, 0.3, 3.0, 'highpass');
        [110.0, 146.83, 220.0, 293.66].forEach((f, idx) => {
          this.playTone(f, f * 0.94, 2.06 + idx * 0.04, 0.58, 'sawtooth', 0.085);
        });
        break;
      }

      case '성스러운검': {
        // Phase 1: Sacred sword unsheathe & dash (0..0.34s)
        this.playNoiseSwoosh(1800, 7600, 0.0, 0.24, 0.12, 'bandpass');
        this.playTone(1318.51, 1975.53, 0.02, 0.24, 'sine', 0.09);
        // Phase 2: Shimmering sacred horizontal cleave (0.35s)
        this.playNoiseSwoosh(680, 8800, 0.35, 0.26, 0.20, 'bandpass');
        this.playTone(1567.98, 520, 0.35, 0.24, 'sawtooth', 0.11);
        this.playTone(165, 42, 0.40, 0.26, 'sine', 0.18);
        // Phase 3: Vertical cleave forming the glowing cross (0.82s)
        this.playNoiseSwoosh(820, 9200, 0.82, 0.26, 0.21, 'bandpass');
        this.playTone(1760, 587.33, 0.82, 0.24, 'sawtooth', 0.12);
        this.playTone(1318.51, 1975.53, 0.94, 0.34, 'sine', 0.095);
        // Phase 4: Cross swells larger -> massive sacred explosion (1.42s+)
        this.playTone(260, 620, 1.18, 0.24, 'triangle', 0.11);
        this.playTone(116, 24, 1.46, 0.66, 'sine', 0.30);
        this.playNoiseSwoosh(4000, 180, 1.46, 0.62, 0.24, 'lowpass');
        this.playCrackleBurst(1.46, 5200, 0.22, 0.25, 2.8, 'highpass');
        [1046.5, 1318.51, 1975.53].forEach((f, i) => {
          this.playTone(f, f * 1.01, 1.48 + i * 0.025, 0.38, 'sine', 0.08);
        });
        break;
      }

      case '액셀브레이크': {
        // Koraidon Collision Course: Crimson apex engine roar -> spinning supersonic dive slam
        this.playTone(110, 340, 0.0, 0.42, 'sawtooth', 0.13);
        this.playNoiseSwoosh(320, 4600, 0.08, 0.44, 0.18, 'bandpass');
        this.playCrackleBurst(0.28, 3200, 0.12, 0.18, 2.4, 'bandpass');
        this.playTone(125, 24, 0.72, 0.62, 'sine', 0.30);
        this.playNoiseSwoosh(3800, 160, 0.72, 0.56, 0.24, 'lowpass');
        break;
      }

      case '이라이트닝': {
        // Miraidon Electro Drift: Futurist turbine whine -> neon-lightning railgun dash impact
        this.playTone(260, 1180, 0.0, 0.44, 'triangle', 0.12);
        this.playNoiseSwoosh(1400, 8800, 0.06, 0.44, 0.16, 'bandpass');
        this.playCrackleBurst(0.32, 5400, 0.14, 0.2, 3.6, 'highpass');
        this.playTone(118, 26, 0.72, 0.58, 'sine', 0.29);
        this.playNoiseSwoosh(4400, 220, 0.72, 0.52, 0.22, 'lowpass');
        break;
      }

      default: {
        this.playNoiseSwoosh(900, 4200, 0.0, 0.52, 0.12, 'bandpass');
        this.playTone(145, 36, 0.72, 0.42, 'sine', 0.2);
        break;
      }
    }
  }

  /**
   * Characteristic Web Audio sound effects for every non-signature move,
   * timed with runMoveFx (offensive peak ~0.42-0.46s, status setup ~0.0-0.65s).
   */
  public moveSfx(move: Move, isAsh = false): void {
    const out = this.getSfxDest();
    if (!out) return;

    switch (move.name) {
      // --- Electric (전기) ---
      case '10만볼트': {
        this.playNoiseSwoosh(1600, 6200, 0, 0.36, 0.085, 'bandpass');
        for (let i = 0; i < 8; i++) {
          const t = i * 0.045;
          this.playCrackleBurst(t, 2400 + (i % 3) * 1100, 0.022, 0.085, 6.5, 'bandpass');
          this.playTone(540 + (i % 3) * 210, 880, t, 0.032, 'sawtooth', 0.04);
        }
        this.playCrackleBurst(0.42, 4200, 0.1, 0.15, 3.0, 'highpass');
        this.playTone(760, 220, 0.42, 0.14, 'sawtooth', 0.075);
        break;
      }
      case '번개': {
        this.playNoiseSwoosh(700, 5600, 0, 0.38, 0.11, 'bandpass');
        for (let i = 0; i < 7; i++) {
          this.playCrackleBurst(0.05 + i * 0.048, 2800 + (i % 4) * 900, 0.024, 0.09, 7.0, 'bandpass');
        }
        this.playCrackleBurst(0.42, 4600, 0.12, 0.19, 2.2, 'highpass');
        this.playTone(135, 34, 0.43, 0.42, 'sine', 0.19);
        this.playNoiseSwoosh(950, 140, 0.44, 0.45, 0.15, 'lowpass');
        break;
      }
      case '와일드볼트': {
        this.playNoiseSwoosh(1100, 4800, 0, 0.38, 0.09, 'bandpass');
        for (let i = 0; i < 8; i++) {
          this.playCrackleBurst(i * 0.048, 2200 + (i % 3) * 950, 0.024, 0.08, 6.0, 'bandpass');
          this.playTone(320 + i * 35, 390 + i * 35, i * 0.048, 0.038, 'sawtooth', 0.04);
        }
        this.playTone(150, 40, 0.42, 0.24, 'sine', 0.17);
        break;
      }

      // --- Fire (불꽃) ---
      case '화염방사': {
        this.playNoiseSwoosh(280, 1650, 0, 0.52, 0.13, 'lowpass');
        this.playNoiseSwoosh(480, 2200, 0.08, 0.44, 0.11, 'bandpass');
        for (let i = 0; i < 9; i++) {
          this.playCrackleBurst(0.04 + i * 0.055, 1600 + (i % 4) * 700, 0.025, 0.06, 3.5, 'highpass');
        }
        break;
      }
      case '열풍': {
        this.playNoiseSwoosh(340, 2400, 0, 0.58, 0.14, 'bandpass');
        this.playNoiseSwoosh(1600, 420, 0.26, 0.42, 0.11, 'lowpass');
        this.playTone(180, 110, 0.05, 0.42, 'triangle', 0.06);
        break;
      }
      case '플레어드라이브': {
        this.playNoiseSwoosh(320, 2600, 0, 0.42, 0.14, 'bandpass');
        for (let i = 0; i < 8; i++) {
          this.playCrackleBurst(0.03 + i * 0.05, 1800 + (i % 3) * 850, 0.024, 0.075, 3.2, 'highpass');
        }
        this.playTone(145, 38, 0.42, 0.34, 'sine', 0.19);
        this.playNoiseSwoosh(1800, 260, 0.42, 0.38, 0.16, 'lowpass');
        break;
      }
      case '불대문자': {
        this.playTone(130, 320, 0, 0.32, 'sawtooth', 0.07);
        this.playNoiseSwoosh(240, 1800, 0, 0.42, 0.14, 'lowpass');
        this.playNoiseSwoosh(1900, 280, 0.4, 0.48, 0.18, 'lowpass');
        for (let i = 0; i < 10; i++) {
          this.playCrackleBurst(0.18 + i * 0.045, 1500 + (i % 4) * 750, 0.026, 0.08, 3.2, 'highpass');
        }
        this.playTone(125, 34, 0.42, 0.36, 'sine', 0.18);
        break;
      }
      case '오버히트': {
        this.playTone(220, 880, 0, 0.38, 'sawtooth', 0.075);
        this.playNoiseSwoosh(600, 4400, 0, 0.38, 0.12, 'bandpass');
        this.playTone(120, 30, 0.42, 0.42, 'sine', 0.21);
        this.playNoiseSwoosh(2800, 220, 0.42, 0.48, 0.19, 'lowpass');
        for (let i = 0; i < 8; i++) {
          this.playCrackleBurst(0.4 + i * 0.04, 2200 + (i % 3) * 800, 0.03, 0.075, 3.0, 'highpass');
        }
        break;
      }

      // --- Water (물) ---
      case '하이드로펌프': {
        this.playNoiseSwoosh(220, 2400, 0, 0.42, 0.15, 'bandpass');
        this.playTone(110, 240, 0.02, 0.36, 'triangle', 0.08);
        this.playNoiseSwoosh(2600, 380, 0.4, 0.44, 0.18, 'lowpass');
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(0.38 + i * 0.05, 2200 + (i % 3) * 700, 0.045, 0.07, 2.2, 'bandpass');
        }
        break;
      }
      case '파도타기': {
        this.playNoiseSwoosh(160, 1200, 0, 0.44, 0.15, 'lowpass');
        this.playNoiseSwoosh(2200, 260, 0.42, 0.46, 0.18, 'lowpass');
        [293.66, 392.0, 523.25].forEach((f, idx) => {
          this.playTone(f, f * 1.15, 0.06 + idx * 0.09, 0.14, 'sine', 0.06);
        });
        break;
      }
      case '열탕': {
        this.playNoiseSwoosh(650, 3600, 0, 0.42, 0.11, 'bandpass');
        for (let i = 0; i < 8; i++) {
          this.playTone(420 + (i % 4) * 140, 680 + (i % 3) * 120, i * 0.05, 0.05, 'sine', 0.06);
        }
        this.playNoiseSwoosh(2400, 600, 0.42, 0.34, 0.13, 'bandpass');
        break;
      }
      case '아쿠아제트': {
        this.playNoiseSwoosh(900, 5400, 0, 0.24, 0.12, 'bandpass');
        this.playTone(392, 1046.5, 0, 0.22, 'sine', 0.08);
        this.playCrackleBurst(0.4, 3200, 0.1, 0.11, 2.2, 'bandpass');
        break;
      }
      case '폭포오르기': {
        this.playNoiseSwoosh(180, 1900, 0, 0.42, 0.14, 'lowpass');
        this.playTone(196, 440, 0.04, 0.36, 'triangle', 0.08);
        this.playTone(140, 38, 0.42, 0.3, 'sine', 0.17);
        this.playNoiseSwoosh(2400, 420, 0.42, 0.35, 0.15, 'bandpass');
        break;
      }
      case '아쿠아브레이크': {
        this.playNoiseSwoosh(380, 2900, 0, 0.38, 0.12, 'bandpass');
        [329.63, 493.88, 659.25].forEach((f, idx) => {
          this.playTone(f, f * 1.1, idx * 0.08, 0.12, 'sine', 0.065);
        });
        this.playTone(145, 42, 0.42, 0.26, 'sine', 0.17);
        this.playCrackleBurst(0.42, 2600, 0.14, 0.12, 2.2, 'bandpass');
        break;
      }

      // --- Ice (얼음) ---
      case '냉동빔': {
        this.playTone(987.77, 1760, 0, 0.36, 'sine', 0.07);
        [1318.51, 1567.98, 2093.0, 2637.02].forEach((f, idx) => {
          this.playTone(f, f, 0.04 + idx * 0.075, 0.14, 'sine', 0.055);
        });
        this.playCrackleBurst(0.42, 5200, 0.14, 0.13, 3.8, 'highpass');
        break;
      }
      case '눈보라': {
        this.playNoiseSwoosh(1200, 5800, 0, 0.52, 0.14, 'bandpass');
        this.playNoiseSwoosh(3800, 900, 0.35, 0.44, 0.14, 'bandpass');
        for (let i = 0; i < 10; i++) {
          this.playCrackleBurst(0.05 + i * 0.055, 4200 + (i % 4) * 900, 0.03, 0.065, 4.5, 'highpass');
        }
        break;
      }
      case '얼음숨결':
      case '프리즈드라이': {
        this.playNoiseSwoosh(2400, 6800, 0, 0.38, 0.1, 'highpass');
        [1479.98, 1975.53, 2489.02].forEach((f, idx) => {
          this.playTone(f, f * 0.99, 0.04 + idx * 0.09, 0.16, 'sine', 0.06);
        });
        this.playCrackleBurst(0.42, 5600, 0.14, 0.12, 4.2, 'highpass');
        break;
      }
      case '고드름떨구기': {
        [1567.98, 1318.51, 1174.66].forEach((f, idx) => {
          this.playTone(f, f * 0.55, idx * 0.1, 0.12, 'triangle', 0.075);
        });
        this.playTone(150, 42, 0.42, 0.25, 'sine', 0.16);
        this.playCrackleBurst(0.42, 4800, 0.18, 0.14, 3.5, 'highpass');
        break;
      }
      case '얼음뭉치': {
        this.playNoiseSwoosh(2200, 6400, 0, 0.2, 0.09, 'highpass');
        this.playTone(1760, 1174.66, 0.04, 0.12, 'sine', 0.075);
        this.playCrackleBurst(0.42, 5200, 0.1, 0.12, 4.0, 'highpass');
        break;
      }
      case '냉동펀치': {
        this.playNoiseSwoosh(900, 4200, 0, 0.24, 0.09, 'bandpass');
        this.playTone(1760, 2349.32, 0.04, 0.14, 'sine', 0.06);
        this.playTone(155, 44, 0.42, 0.2, 'sine', 0.16);
        this.playCrackleBurst(0.42, 4600, 0.12, 0.12, 3.8, 'highpass');
        break;
      }

      // --- Grass (풀) ---
      case '에너지볼': {
        this.playTone(392, 783.99, 0, 0.34, 'sine', 0.08);
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          this.playTone(f, f * 1.02, 0.05 + idx * 0.08, 0.15, 'triangle', 0.05);
        });
        this.playNoiseSwoosh(1800, 620, 0.42, 0.26, 0.11, 'bandpass');
        break;
      }
      case '리프블레이드': {
        this.playNoiseSwoosh(1600, 6800, 0.04, 0.16, 0.11, 'bandpass');
        this.playTone(1480, 740, 0.06, 0.14, 'triangle', 0.08);
        this.playNoiseSwoosh(2000, 7400, 0.32, 0.16, 0.12, 'bandpass');
        this.playTone(1760, 880, 0.34, 0.14, 'triangle', 0.08);
        break;
      }
      case '파워휩': {
        this.playNoiseSwoosh(900, 5200, 0.02, 0.16, 0.14, 'bandpass');
        this.playTone(320, 110, 0.05, 0.15, 'sawtooth', 0.09);
        this.playNoiseSwoosh(1400, 6800, 0.24, 0.18, 0.16, 'bandpass');
        this.playTone(145, 34, 0.42, 0.32, 'sine', 0.21);
        this.playCrackleBurst(0.42, 1800, 0.08, 0.15, 2.2, 'bandpass');
        break;
      }
      case '기가드레인': {
        [392, 493.88, 587.33, 783.99, 987.77].forEach((f, idx) => {
          this.playTone(f, f * 1.05, idx * 0.085, 0.16, 'sine', 0.065);
        });
        this.playNoiseSwoosh(700, 3200, 0.1, 0.42, 0.075, 'bandpass');
        break;
      }
      case '솔라빔': {
        this.playTone(261.63, 783.99, 0, 0.36, 'triangle', 0.085);
        this.playNoiseSwoosh(900, 5400, 0.04, 0.36, 0.11, 'bandpass');
        this.playTone(880, 880, 0.38, 0.34, 'sawtooth', 0.09);
        this.playTone(1318.51, 1318.51, 0.38, 0.36, 'sine', 0.08);
        this.playTone(135, 36, 0.42, 0.32, 'sine', 0.18);
        break;
      }
      case '리프스톰': {
        this.playNoiseSwoosh(750, 4800, 0, 0.56, 0.13, 'bandpass');
        for (let i = 0; i < 8; i++) {
          this.playNoiseSwoosh(2200, 5400, i * 0.065, 0.09, 0.07, 'bandpass');
        }
        break;
      }

      // --- Dragon (드래곤) ---
      case '용의파동': {
        this.playTone(110, 220, 0, 0.36, 'sawtooth', 0.08);
        this.playNoiseSwoosh(380, 2800, 0.04, 0.4, 0.12, 'bandpass');
        this.playTone(145, 42, 0.42, 0.28, 'sine', 0.18);
        break;
      }
      case '역린': {
        this.playTone(98, 165, 0, 0.32, 'sawtooth', 0.1);
        this.playNoiseSwoosh(420, 3200, 0.02, 0.42, 0.13, 'bandpass');
        this.playTone(135, 34, 0.42, 0.34, 'sine', 0.2);
        break;
      }
      case '드래곤크루': {
        this.playNoiseSwoosh(1500, 6200, 0.04, 0.16, 0.11, 'bandpass');
        this.playTone(1174.66, 587.33, 0.05, 0.13, 'sawtooth', 0.07);
        this.playNoiseSwoosh(1800, 6800, 0.32, 0.16, 0.12, 'bandpass');
        this.playTone(1318.51, 659.25, 0.34, 0.14, 'sawtooth', 0.075);
        break;
      }
      case '용성군': {
        [1567.98, 1318.51, 1174.66, 987.77].forEach((f, idx) => {
          this.playTone(f, f * 0.38, idx * 0.085, 0.18, 'triangle', 0.08);
          this.playNoiseSwoosh(3600, 800, idx * 0.085, 0.14, 0.08, 'bandpass');
        });
        this.playTone(120, 30, 0.42, 0.42, 'sine', 0.22);
        this.playNoiseSwoosh(1600, 200, 0.42, 0.44, 0.18, 'lowpass');
        break;
      }

      // --- Fighting (격투) ---
      case '인파이트': {
        for (let i = 0; i < 4; i++) {
          const t = i * 0.095;
          this.playNoiseSwoosh(1200, 4200, t, 0.07, 0.09, 'bandpass');
          this.playTone(210 - i * 15, 70, t + 0.02, 0.07, 'sine', 0.13);
        }
        this.playTone(135, 34, 0.42, 0.28, 'sine', 0.2);
        break;
      }
      case '마하펀치': {
        this.playNoiseSwoosh(1600, 5600, 0, 0.2, 0.11, 'bandpass');
        this.playTone(520, 140, 0.1, 0.12, 'triangle', 0.11);
        this.playTone(165, 44, 0.42, 0.18, 'sine', 0.16);
        break;
      }
      case '기합구슬': {
        this.playTone(196, 440, 0, 0.34, 'triangle', 0.085);
        this.playNoiseSwoosh(500, 3400, 0.02, 0.38, 0.11, 'bandpass');
        this.playTone(130, 32, 0.42, 0.36, 'sine', 0.2);
        this.playNoiseSwoosh(2400, 300, 0.42, 0.34, 0.15, 'lowpass');
        break;
      }
      case '파동탄': {
        [659.25, 880, 1174.66].forEach((f, idx) => {
          this.playTone(f, f * 1.02, idx * 0.055, 0.12, 'sine', 0.07);
        });
        this.playNoiseSwoosh(1100, 4600, 0.12, 0.28, 0.09, 'bandpass');
        this.playTone(160, 45, 0.42, 0.22, 'sine', 0.15);
        break;
      }
      case '성스러운검': {
        this.playTone(1318.51, 1975.53, 0, 0.24, 'sine', 0.09);
        this.playNoiseSwoosh(900, 8200, 0.26, 0.26, 0.16, 'bandpass');
        this.playCrackleBurst(0.42, 4800, 0.14, 0.18, 4.0, 'bandpass');
        this.playTone(987.77, 360, 0.38, 0.22, 'sawtooth', 0.09);
        break;
      }
      case '바디프레스': {
        this.playTone(140, 220, 0, 0.22, 'triangle', 0.1);
        this.playNoiseSwoosh(400, 2200, 0.1, 0.28, 0.11, 'bandpass');
        this.playTone(125, 32, 0.42, 0.32, 'sine', 0.21);
        break;
      }

      // --- Steel (강철) ---
      case '아이언테일':
      case '아이언헤드': {
        this.playNoiseSwoosh(800, 3600, 0, 0.32, 0.1, 'bandpass');
        this.playTone(1174.66, 1174.66, 0.41, 0.28, 'sine', 0.085);
        this.playTone(1567.98, 1567.98, 0.41, 0.24, 'triangle', 0.06);
        this.playTone(140, 36, 0.42, 0.26, 'sine', 0.18);
        break;
      }
      case '러스터캐논': {
        this.playTone(783.99, 1567.98, 0, 0.34, 'sine', 0.075);
        this.playNoiseSwoosh(1800, 6600, 0.06, 0.34, 0.1, 'bandpass');
        this.playTone(1318.51, 1318.51, 0.38, 0.22, 'triangle', 0.075);
        break;
      }

      // --- Ground (땅) & Rock (바위) ---
      case '지진': {
        this.playTone(58, 34, 0, 0.68, 'sawtooth', 0.12);
        this.playTone(72, 30, 0.05, 0.65, 'sine', 0.2);
        this.playNoiseSwoosh(120, 480, 0, 0.65, 0.18, 'lowpass');
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(i * 0.1, 320 + (i % 3) * 140, 0.07, 0.1, 1.8, 'lowpass');
        }
        break;
      }
      case '대지의힘': {
        this.playTone(68, 44, 0, 0.44, 'sawtooth', 0.1);
        this.playNoiseSwoosh(160, 920, 0, 0.44, 0.15, 'lowpass');
        this.playTone(125, 32, 0.42, 0.36, 'sine', 0.2);
        this.playNoiseSwoosh(1600, 220, 0.42, 0.38, 0.16, 'lowpass');
        break;
      }
      case '스톤에지': {
        for (let i = 0; i < 4; i++) {
          this.playTone(190 - i * 16, 72, 0.05 + i * 0.08, 0.1, 'triangle', 0.1);
          this.playCrackleBurst(0.05 + i * 0.08, 1200 + i * 280, 0.04, 0.09, 2.5, 'bandpass');
        }
        this.playNoiseSwoosh(2400, 620, 0.42, 0.24, 0.14, 'bandpass');
        this.playTone(135, 36, 0.42, 0.26, 'sine', 0.18);
        break;
      }

      // --- Dark (악) & Ghost (고스트) ---
      case '악의파동': {
        this.playTone(146.83, 103.83, 0, 0.42, 'sawtooth', 0.085);
        this.playNoiseSwoosh(1800, 360, 0.04, 0.42, 0.11, 'bandpass');
        break;
      }
      case '깜짝베기':
      case '기습': {
        this.playNoiseSwoosh(2400, 7200, 0.08, 0.16, 0.11, 'bandpass');
        this.playTone(1318.51, 493.88, 0.12, 0.13, 'sawtooth', 0.075);
        break;
      }
      case '깨물어부수기': {
        this.playTone(240, 75, 0.12, 0.1, 'sawtooth', 0.12);
        this.playCrackleBurst(0.14, 1600, 0.05, 0.12, 2.5, 'bandpass');
        this.playTone(220, 62, 0.38, 0.14, 'sawtooth', 0.14);
        this.playCrackleBurst(0.4, 1400, 0.08, 0.15, 2.2, 'bandpass');
        break;
      }
      case '탁쳐서떨구기': {
        this.playNoiseSwoosh(1200, 4200, 0.05, 0.16, 0.11, 'bandpass');
        this.playTone(320, 110, 0.16, 0.09, 'triangle', 0.11);
        this.playTone(987.77, 783.99, 0.45, 0.1, 'sine', 0.06);
        this.playTone(659.25, 523.25, 0.54, 0.09, 'sine', 0.045);
        break;
      }
      case '섀도볼': {
        this.playTone(311.13, 622.25, 0, 0.36, 'sine', 0.075);
        this.playTone(325, 650, 0.02, 0.36, 'triangle', 0.045);
        this.playNoiseSwoosh(1400, 320, 0.36, 0.3, 0.12, 'bandpass');
        break;
      }
      case '병상첨병': {
        [440, 415.3, 392, 311.13].forEach((f, idx) => {
          this.playTone(f, f * 0.96, idx * 0.09, 0.16, 'sine', 0.07);
        });
        this.playNoiseSwoosh(2200, 520, 0.2, 0.35, 0.09, 'bandpass');
        break;
      }

      // --- Psychic (에스퍼) ---
      case '사이코키네시스': {
        this.playTone(587.33, 987.77, 0, 0.22, 'sine', 0.075);
        this.playTone(987.77, 523.25, 0.22, 0.22, 'sine', 0.075);
        this.playTone(612, 1020, 0.02, 0.22, 'triangle', 0.04);
        this.playCrackleBurst(0.42, 4200, 0.14, 0.1, 4.0, 'bandpass');
        break;
      }
      case '사념의박치기': {
        this.playTone(440, 880, 0, 0.28, 'sine', 0.07);
        this.playNoiseSwoosh(900, 3600, 0.12, 0.24, 0.09, 'bandpass');
        this.playTone(155, 42, 0.42, 0.22, 'sine', 0.17);
        break;
      }
      case '신통력': {
        [659.25, 987.77, 1318.51].forEach((f, idx) => {
          this.playTone(f, f * 1.03, idx * 0.08, 0.2, 'sine', 0.065);
        });
        this.playNoiseSwoosh(1400, 4800, 0.18, 0.26, 0.085, 'bandpass');
        break;
      }

      // --- Flying (비행) & Bug (벌레) ---
      case '에어슬래시': {
        this.playNoiseSwoosh(1400, 6200, 0.04, 0.22, 0.12, 'bandpass');
        this.playTone(1200, 540, 0.08, 0.16, 'sine', 0.06);
        this.playNoiseSwoosh(1800, 6800, 0.3, 0.2, 0.12, 'bandpass');
        break;
      }
      case '제비반환': {
        if (isAsh) {
          // Ash-Greninja: rapid vertical -> diagonal-right -> R-to-L horizontal slashes -> 4 water shurikens -> X-slash -> steam explosion
          [0.08, 0.185, 0.29].forEach((st, idx) => {
            this.playNoiseSwoosh(2400 + idx * 320, 8200, st, 0.1, 0.135, 'bandpass');
            this.playTone(760 + idx * 140, 1560 + idx * 160, st + 0.005, 0.085, 'triangle', 0.08);
          });
          [0.52, 0.69, 0.86, 1.03].forEach((t, idx) => {
            this.playNoiseSwoosh(2400, 7200, t, 0.14, 0.12, 'bandpass');
            this.playTone(1320 + idx * 90, 780, t + 0.01, 0.11, 'triangle', 0.07);
          });
          this.playNoiseSwoosh(2800, 8400, 1.26, 0.24, 0.16, 'bandpass');
          this.playTone(1680, 520, 1.28, 0.18, 'sawtooth', 0.095);
          this.playTone(145, 38, 1.76, 0.34, 'sine', 0.21);
          this.playNoiseSwoosh(3400, 620, 1.78, 0.42, 0.17, 'bandpass');
        } else {
          // Base Greninja: teleport -> 3x giant water wheel -> vertical cleave -> 0.5s pause -> teleport + diagonal/horiz/upward slashes + steam explosion
          this.playTone(1320, 2200, 0.02, 0.1, 'sine', 0.075);
          this.playNoiseSwoosh(800, 3400, 0.18, 0.44, 0.14, 'bandpass');
          this.playNoiseSwoosh(2400, 8000, 0.62, 0.2, 0.15, 'bandpass');
          this.playTone(160, 46, 0.64, 0.22, 'sine', 0.17);
          this.playTone(1240, 2080, 1.4, 0.1, 'sine', 0.075);
          this.playNoiseSwoosh(2400, 7800, 1.56, 0.18, 0.14, 'bandpass');
          this.playTone(165, 48, 1.58, 0.2, 'sine', 0.16);
          this.playNoiseSwoosh(2600, 7800, 2.02, 0.16, 0.13, 'bandpass');
          this.playNoiseSwoosh(2600, 8400, 2.48, 0.2, 0.15, 'bandpass');
          this.playTone(140, 36, 2.66, 0.36, 'sine', 0.21);
          this.playNoiseSwoosh(3400, 580, 2.68, 0.44, 0.17, 'bandpass');
        }
        break;
      }
      case '폭풍': {
        this.playNoiseSwoosh(420, 4200, 0, 0.56, 0.16, 'bandpass');
        this.playNoiseSwoosh(3200, 560, 0.34, 0.42, 0.14, 'bandpass');
        this.playTone(220, 480, 0.05, 0.42, 'sine', 0.06);
        break;
      }
      case '메가혼': {
        this.playTone(185, 290, 0, 0.36, 'sawtooth', 0.085);
        this.playNoiseSwoosh(700, 3400, 0.06, 0.34, 0.12, 'bandpass');
        this.playTone(135, 36, 0.42, 0.3, 'sine', 0.19);
        break;
      }

      // --- Poison (독) ---
      case '오물폭탄': {
        [210, 295, 240, 340].forEach((f, idx) => {
          this.playTone(f, f * 1.35, idx * 0.07, 0.08, 'sine', 0.07);
        });
        this.playNoiseSwoosh(1600, 420, 0.4, 0.3, 0.13, 'bandpass');
        this.playCrackleBurst(0.42, 1800, 0.16, 0.1, 2.2, 'bandpass');
        break;
      }

      // --- Fairy (페어리) ---
      case '매지컬샤인': {
        [783.99, 987.77, 1318.51, 1567.98, 1975.53].forEach((f, idx) => {
          this.playTone(f, f, idx * 0.065, 0.22, 'sine', 0.07);
        });
        this.playNoiseSwoosh(2400, 7400, 0.1, 0.35, 0.08, 'highpass');
        break;
      }
      case '문포스': {
        this.playTone(523.25, 1046.5, 0, 0.36, 'sine', 0.075);
        [783.99, 1174.66, 1567.98].forEach((f, idx) => {
          this.playTone(f, f, 0.06 + idx * 0.08, 0.22, 'triangle', 0.045);
        });
        this.playTone(155, 42, 0.42, 0.28, 'sine', 0.16);
        break;
      }
      case '치근거리기': {
        [659.25, 880, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f * 1.12, idx * 0.085, 0.09, 'triangle', 0.075);
        });
        this.playNoiseSwoosh(1200, 3800, 0.15, 0.24, 0.08, 'bandpass');
        this.playTone(170, 52, 0.42, 0.18, 'sine', 0.15);
        break;
      }

      // --- Normal (노말) ---
      case '전광석화':
      case '신속': {
        const fastDur = move.name === '신속' ? 0.18 : 0.26;
        this.playNoiseSwoosh(1400, 6400, 0, fastDur, 0.12, 'bandpass');
        this.playTone(880, 1760, 0.02, 0.12, 'triangle', 0.075);
        if (move.name === '신속') {
          this.playNoiseSwoosh(2400, 7600, 0.16, 0.16, 0.11, 'bandpass');
        }
        break;
      }
      case '풀베기': {
        if (isAsh) {
          // Ash-Greninja: kunai summon -> opening heavy slash -> 9-hit furious flurry -> steam explosion
          this.playTone(1567.98, 2093.0, 0.03, 0.12, 'sine', 0.075);
          this.playNoiseSwoosh(2400, 8200, 0.18, 0.2, 0.15, 'bandpass');
          this.playTone(165, 48, 0.2, 0.22, 'sine', 0.17);
          for (let i = 0; i < 8; i++) {
            const t = 0.4 + i * 0.105;
            this.playNoiseSwoosh(2600 + (i % 3) * 450, 8600, t, 0.1, 0.12, 'bandpass');
            this.playTone(1240 + (i % 4) * 140, 620, t, 0.08, 'sawtooth', 0.065);
          }
          this.playTone(145, 36, 1.36, 0.34, 'sine', 0.21);
          this.playNoiseSwoosh(3500, 640, 1.38, 0.42, 0.16, 'bandpass');
        } else {
          // Base Greninja: slash -> 0.4s -> slash -> 0.4s -> gather water -> slash -> steam vanish
          this.playTone(1567.98, 2093.0, 0.03, 0.12, 'sine', 0.07);
          this.playNoiseSwoosh(2200, 7400, 0.18, 0.16, 0.14, 'bandpass');
          this.playTone(170, 52, 0.2, 0.18, 'sine', 0.16);
          this.playNoiseSwoosh(2400, 7800, 0.74, 0.16, 0.14, 'bandpass');
          this.playTone(165, 48, 0.76, 0.18, 'sine', 0.16);
          this.playTone(440, 880, 1.32, 0.32, 'sine', 0.08);
          this.playNoiseSwoosh(2800, 8400, 1.66, 0.22, 0.16, 'bandpass');
          this.playTone(145, 38, 1.7, 0.28, 'sine', 0.19);
          this.playNoiseSwoosh(3400, 680, 1.82, 0.38, 0.15, 'bandpass');
        }
        break;
      }
      case '그림자분신': {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
          this.playTone(f, f * 1.04, idx * 0.055, 0.12, 'sine', 0.065);
        });
        this.playNoiseSwoosh(1600, 5400, 0.04, 0.34, 0.08, 'bandpass');
        break;
      }
      case '은혜갚기': {
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          this.playTone(f, f * 1.04, idx * 0.045, 0.14, 'sine', 0.065);
        });
        this.playNoiseSwoosh(900, 3200, 0.08, 0.24, 0.1, 'bandpass');
        this.playTone(175, 44, 0.36, 0.28, 'sine', 0.2);
        this.playTone(1046.5, 1318.51, 0.37, 0.22, 'triangle', 0.075);
        break;
      }
      case '누르기': {
        this.playNoiseSwoosh(320, 1800, 0, 0.26, 0.1, 'bandpass');
        this.playTone(135, 32, 0.42, 0.32, 'sine', 0.21);
        break;
      }
      case '치기치기': {
        this.playCrackleBurst(0.06, 2200, 0.05, 0.15, 2.2, 'bandpass');
        this.playTone(190, 52, 0.06, 0.16, 'triangle', 0.16);
        this.playCrackleBurst(0.28, 2800, 0.06, 0.17, 2.2, 'bandpass');
        this.playTone(165, 36, 0.28, 0.28, 'sine', 0.21);
        break;
      }
      case '속이다': {
        this.playCrackleBurst(0.08, 2800, 0.045, 0.14, 2.0, 'bandpass');
        this.playCrackleBurst(0.28, 3200, 0.055, 0.15, 2.0, 'bandpass');
        break;
      }
      case '하이퍼보이스': {
        this.playTone(261.63, 523.25, 0.04, 0.48, 'sawtooth', 0.075);
        this.playTone(392.0, 783.99, 0.06, 0.46, 'triangle', 0.07);
        this.playNoiseSwoosh(750, 4200, 0.04, 0.5, 0.11, 'bandpass');
        break;
      }

      // --- Status Moves (변화) ---
      case '전기자석파': {
        for (let i = 0; i < 4; i++) {
          this.playCrackleBurst(0.06 + i * 0.075, 3000 + i * 400, 0.028, 0.08, 6.5, 'bandpass');
          this.playTone(720 + i * 90, 960, 0.06 + i * 0.075, 0.045, 'sawtooth', 0.045);
        }
        break;
      }
      case '맹독': {
        [233.08, 277.18, 246.94, 311.13].forEach((f, idx) => {
          this.playTone(f, f * 1.25, 0.06 + idx * 0.085, 0.09, 'sine', 0.065);
        });
        break;
      }
      case '도깨비불': {
        this.playNoiseSwoosh(600, 2800, 0.05, 0.38, 0.085, 'bandpass');
        for (let i = 0; i < 5; i++) {
          this.playCrackleBurst(0.08 + i * 0.075, 1900 + i * 350, 0.03, 0.06, 3.8, 'highpass');
        }
        break;
      }
      case '수면가루': {
        this.playNoiseSwoosh(1400, 3200, 0.05, 0.38, 0.06, 'bandpass');
        [783.99, 659.25, 587.33].forEach((f, idx) => {
          this.playTone(f, f * 0.98, 0.08 + idx * 0.11, 0.2, 'sine', 0.055);
        });
        break;
      }
      case '씨뿌리기': {
        [440, 554.37, 659.25].forEach((f, idx) => {
          this.playTone(f, f * 1.15, 0.08 + idx * 0.09, 0.09, 'triangle', 0.065);
        });
        break;
      }
      case '이상한빛': {
        [587.33, 739.99, 622.25, 830.61].forEach((f, idx) => {
          this.playTone(f, f * 1.08, 0.06 + idx * 0.09, 0.14, 'sine', 0.06);
        });
        break;
      }
      case '저주': {
        this.playTone(130.81, 98.0, 0.05, 0.45, 'sawtooth', 0.075);
        this.playNoiseSwoosh(1600, 320, 0.08, 0.42, 0.09, 'bandpass');
        break;
      }
      case '칼춤': {
        this.playNoiseSwoosh(1800, 6200, 0.06, 0.16, 0.085, 'bandpass');
        this.playTone(1174.66, 1760, 0.08, 0.16, 'triangle', 0.075);
        this.playNoiseSwoosh(2000, 6800, 0.28, 0.18, 0.09, 'bandpass');
        this.playTone(1479.98, 2217.46, 0.3, 0.2, 'sine', 0.075);
        break;
      }
      case '나쁜음모': {
        [369.99, 523.25, 493.88, 698.46].forEach((f, idx) => {
          this.playTone(f, f * 1.04, 0.06 + idx * 0.09, 0.14, 'triangle', 0.065);
        });
        break;
      }
      case '명상': {
        [523.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(f, f, 0.06 + idx * 0.12, 0.42, 'sine', 0.07);
        });
        break;
      }
      case '용의춤': {
        this.playTone(110, 48, 0.05, 0.14, 'sine', 0.16);
        this.playTone(130, 52, 0.22, 0.14, 'sine', 0.16);
        [293.66, 440, 587.33].forEach((f, idx) => {
          this.playTone(f, f * 1.03, 0.14 + idx * 0.09, 0.24, 'triangle', 0.07);
        });
        break;
      }
      case '껍질깨기': {
        this.playCrackleBurst(0.12, 3200, 0.08, 0.14, 2.5, 'bandpass');
        this.playCrackleBurst(0.24, 4200, 0.09, 0.15, 2.5, 'highpass');
        this.playNoiseSwoosh(900, 5200, 0.28, 0.34, 0.095, 'bandpass');
        break;
      }
      case '록커트': {
        this.playNoiseSwoosh(1400, 5600, 0.06, 0.24, 0.09, 'bandpass');
        this.playTone(1567.98, 2349.32, 0.22, 0.22, 'sine', 0.07);
        break;
      }
      case '철벽': {
        this.playTone(220, 220, 0.08, 0.24, 'triangle', 0.11);
        this.playTone(880, 880, 0.08, 0.26, 'sine', 0.08);
        this.playTone(1318.51, 1318.51, 0.22, 0.28, 'sine', 0.07);
        break;
      }
      case '벌크업': {
        this.playTone(130, 260, 0.05, 0.38, 'sawtooth', 0.075);
        this.playTone(293.66, 440, 0.22, 0.26, 'triangle', 0.075);
        break;
      }
      case '금속음': {
        this.playTone(1864.66, 1396.91, 0.06, 0.32, 'sawtooth', 0.065);
        this.playTone(1975.53, 1479.98, 0.06, 0.32, 'square', 0.04);
        break;
      }
      case '빛의장막':
      case '리플렉터':
      case '오로라베일': {
        this.playNoiseSwoosh(2000, 6800, 0.04, 0.38, 0.07, 'highpass');
        [659.25, 987.77, 1318.51].forEach((f, idx) => {
          this.playTone(f, f, 0.06 + idx * 0.09, 0.28, 'sine', 0.065);
        });
        break;
      }
      case '스텔스록': {
        [164.81, 220, 261.63].forEach((f, idx) => {
          this.playTone(f, f * 0.72, 0.06 + idx * 0.1, 0.14, 'triangle', 0.09);
        });
        break;
      }
      case '도발': {
        this.playTone(698.46, 493.88, 0.06, 0.14, 'sawtooth', 0.065);
        this.playTone(880, 587.33, 0.2, 0.16, 'sawtooth', 0.065);
        break;
      }
      case '흑안개': {
        this.playNoiseSwoosh(2600, 540, 0.05, 0.45, 0.1, 'bandpass');
        break;
      }
      case '싸라기눈': {
        this.playNoiseSwoosh(1800, 5400, 0.05, 0.42, 0.09, 'highpass');
        for (let i = 0; i < 6; i++) {
          this.playCrackleBurst(0.1 + i * 0.07, 4600 + i * 350, 0.025, 0.06, 4.5, 'highpass');
        }
        break;
      }
      case 'HP회복':
      case '날개쉬기': {
        this.playNoiseSwoosh(1200, 3800, 0.04, 0.36, 0.06, 'bandpass');
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          this.playTone(f, f * 1.02, 0.08 + idx * 0.11, 0.24, 'sine', 0.065);
        });
        break;
      }

      // --- Smart Fallback by Type & Category ---
      default: {
        if (move.cat === '변화') {
          this.playNoiseSwoosh(1200, 4200, 0.05, 0.34, 0.075, 'bandpass');
          this.playTone(523.25, 783.99, 0.08, 0.24, 'sine', 0.065);
        } else if (move.cat === '물리') {
          this.playNoiseSwoosh(900, 3800, 0, 0.3, 0.1, 'bandpass');
          this.playTone(185, 58, 0.4, 0.2, 'sine', 0.16);
        } else {
          this.playNoiseSwoosh(1200, 5200, 0, 0.36, 0.095, 'bandpass');
          this.playTone(440, 880, 0.05, 0.28, 'triangle', 0.07);
        }
        break;
      }
    }
  }

  public hit(effectiveness: number, isSignature = false): void {
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSignature || effectiveness >= 2 ? 'sawtooth' : 'square';
    const startFreq = isSignature
      ? 380
      : effectiveness >= 2
        ? 320
        : effectiveness < 1
          ? 130
          : 210;
    const endFreq = isSignature ? 75 : effectiveness >= 2 ? 120 : 58;
    const spd = getBattleSpeed();
    const rampDur = (isSignature ? 0.24 : 0.14) / spd;
    const fadeDur = (isSignature ? 0.28 : 0.16) / spd;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + rampDur);
    gain.gain.setValueAtTime(isSignature ? 0.15 : effectiveness >= 2 ? 0.12 : 0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + fadeDur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + fadeDur + 0.02);

    if (isSignature) {
      this.playTone(135, 34, 0, 0.28, 'sine', 0.18);
      this.playNoiseSwoosh(3600, 420, 0, 0.24, 0.14, 'bandpass');
      this.playTone(880, 1760, 0.02, 0.16, 'triangle', 0.06);
    } else if (effectiveness >= 2) {
      this.playNoiseSwoosh(2600, 700, 0, 0.14, 0.08, 'bandpass');
    }
  }

  public powerUp(): void {
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, idx * 0.065, 0.18, 'sine', 0.075);
    });
  }

  public statStage(up: boolean, dramatic = false): void {
    if (up) {
      const notes = dramatic
        ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [440.0, 554.37, 659.25, 880.0];
      if (dramatic) {
        this.playNoiseSwoosh(1100, 5400, 0, 0.34, 0.075, 'bandpass');
      }
      notes.forEach((freq, idx) => {
        this.playTone(freq, freq * 1.02, idx * 0.055, 0.18, dramatic && idx % 2 === 0 ? 'triangle' : 'sine', 0.08);
      });
    } else {
      // Main-series stat drop descending sweep
      const notes = [587.33, 466.16, 369.99, 277.18];
      notes.forEach((freq, idx) => {
        this.playTone(freq, freq * 0.92, idx * 0.075, 0.16, 'triangle', 0.075);
      });
    }
  }

  public statusMove(
    kind:
      | 'PAR'
      | 'BRN'
      | 'PSN'
      | 'TOX'
      | 'SLP'
      | 'FRZ'
      | 'CF'
      | 'SEED'
      | 'SCREEN'
      | 'ROCK'
      | 'HAZE'
      | 'TAUNT'
      | 'FAIL'
  ): void {
    switch (kind) {
      case 'PAR': {
        this.playNoiseSwoosh(2400, 6200, 0, 0.24, 0.09, 'bandpass');
        [880, 1318.5, 987.77, 1567.98].forEach((f, idx) => {
          this.playTone(f, f * 0.95, idx * 0.055, 0.09, 'sawtooth', 0.06);
        });
        break;
      }
      case 'BRN': {
        this.playNoiseSwoosh(500, 2600, 0, 0.38, 0.11, 'bandpass');
        [329.63, 493.88, 659.25, 440].forEach((f, idx) => {
          this.playTone(f, f * 1.06, idx * 0.075, 0.18, 'triangle', 0.07);
        });
        break;
      }
      case 'PSN':
      case 'TOX': {
        this.playNoiseSwoosh(700, 1900, 0.04, 0.34, 0.095, 'bandpass');
        [246.94, 311.13, 277.18, 369.99, 233.08].forEach((f, idx) => {
          this.playTone(f, f * 1.18, idx * 0.068, 0.12, 'sine', 0.075);
        });
        break;
      }
      case 'SLP': {
        [783.99, 659.25, 587.33, 493.88].forEach((f, idx) => {
          this.playTone(f, f * 0.99, idx * 0.11, 0.28, 'sine', 0.075);
        });
        break;
      }
      case 'FRZ': {
        [1318.51, 1760, 2093, 2637.02].forEach((f, idx) => {
          this.playTone(f, f, idx * 0.05, 0.22, 'sine', 0.065);
        });
        break;
      }
      case 'CF': {
        [523.25, 698.46, 554.37, 739.99, 587.33].forEach((f, idx) => {
          this.playTone(f, f * 1.12, idx * 0.075, 0.14, 'sine', 0.07);
        });
        break;
      }
      case 'SEED': {
        this.playTone(392, 659.25, 0, 0.14, 'triangle', 0.08);
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          this.playTone(f, f, 0.14 + idx * 0.06, 0.14, 'sine', 0.07);
        });
        break;
      }
      case 'SCREEN': {
        this.playNoiseSwoosh(2600, 7400, 0, 0.36, 0.07, 'highpass');
        [659.25, 987.77, 1318.51, 1661.22].forEach((f, idx) => {
          this.playTone(f, f, idx * 0.055, 0.34, 'sine', 0.075);
        });
        break;
      }
      case 'ROCK': {
        [146.83, 196.0, 220.0].forEach((f, idx) => {
          this.playTone(f, f * 0.72, idx * 0.09, 0.16, 'triangle', 0.11);
        });
        this.playNoiseSwoosh(1400, 4800, 0.14, 0.26, 0.08, 'bandpass');
        break;
      }
      case 'HAZE': {
        this.playNoiseSwoosh(3200, 600, 0, 0.45, 0.11, 'bandpass');
        [880, 659.25, 523.25, 440].forEach((f, idx) => {
          this.playTone(f, f * 0.96, idx * 0.07, 0.22, 'sine', 0.06);
        });
        break;
      }
      case 'TAUNT': {
        this.playTone(587.33, 440, 0, 0.11, 'sawtooth', 0.075);
        this.playTone(698.46, 523.25, 0.11, 0.14, 'sawtooth', 0.075);
        break;
      }
      case 'FAIL': {
        this.playTone(220, 165, 0, 0.16, 'triangle', 0.075);
        break;
      }
    }
  }

  public heal(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(freq, freq, idx * 0.07, 0.17, 'sine', 0.07);
    });
  }

  public shinySparkle(): void {
    // Classic Pokémon shiny entry star twinkle chime
    const notes = [1174.66, 1479.98, 1760.0, 2349.32, 2959.96, 3520.0];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.03, idx * 0.055, 0.24, 'triangle', 0.09);
      this.playTone(freq * 1.5, freq * 1.5, idx * 0.055 + 0.02, 0.2, 'sine', 0.055);
    });
    this.playNoiseSwoosh(3200, 7800, 0.04, 0.34, 0.06, 'highpass');
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, idx * 0.11, 0.34, 'triangle', 0.1);
      this.playTone(freq * 1.5, freq * 1.5, idx * 0.11 + 0.02, 0.28, 'sine', 0.05);
    });
  }

  public berserkEyeFlash(): void {
    this.playTone(92, 48, 0, 0.55, 'sawtooth', 0.11);
    this.playTone(1480, 740, 0.02, 0.32, 'sine', 0.085);
    this.playNoiseSwoosh(1200, 4800, 0.02, 0.36, 0.09, 'bandpass');
  }

  public zygardeHeavyEntry(): void {
    // Colossal sub-bass descent + earth-shattering landing boom
    this.duckBgm(1.5);
    this.playTone(86, 28, 0.0, 0.72, 'sawtooth', 0.14);
    this.playTone(62, 24, 0.08, 0.82, 'sine', 0.25);
    this.playNoiseSwoosh(380, 68, 0.05, 0.75, 0.2, 'lowpass');
    // Heavy landing impact thud at 0.38s
    this.playTone(125, 22, 0.38, 0.62, 'sine', 0.28);
    this.playTone(98, 42, 0.38, 0.52, 'triangle', 0.19);
    this.playCrackleBurst(0.38, 220, 0.28, 0.22, 1.4, 'lowpass');
    this.playTone(110, 82.41, 0.42, 0.55, 'sawtooth', 0.095);
  }

  public zygardeHeavyCollapse(): void {
    // Titanic descending groan + multi-stage heavy crash thuds
    this.duckBgm(1.65);
    this.playTone(118, 32, 0.0, 0.85, 'sawtooth', 0.15);
    this.playTone(84, 24, 0.02, 0.9, 'triangle', 0.18);
    this.playNoiseSwoosh(520, 72, 0.08, 0.92, 0.19, 'lowpass');
    // Staggered heavy ground collapse impacts
    this.playTone(112, 26, 0.26, 0.42, 'sine', 0.26);
    this.playCrackleBurst(0.26, 180, 0.22, 0.22, 1.3, 'lowpass');
    this.playTone(96, 20, 0.54, 0.68, 'sine', 0.3);
    this.playTone(72, 24, 0.54, 0.6, 'triangle', 0.21);
    this.playNoiseSwoosh(440, 58, 0.54, 0.62, 0.22, 'lowpass');
  }

  public zygardeLowCry(): void {
    // Deep, gravelly, low-pitched monster cry
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const t = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    sub.type = 'triangle';

    // Low pitched growl contour: 92 -> 114 -> 76 -> 58 Hz
    osc1.frequency.setValueAtTime(92, t);
    osc1.frequency.linearRampToValueAtTime(114, t + 0.16);
    osc1.frequency.exponentialRampToValueAtTime(74, t + 0.52);
    osc1.frequency.exponentialRampToValueAtTime(56, t + 0.95);

    osc2.frequency.setValueAtTime(94.5, t);
    osc2.frequency.linearRampToValueAtTime(117, t + 0.16);
    osc2.frequency.exponentialRampToValueAtTime(76, t + 0.52);
    osc2.frequency.exponentialRampToValueAtTime(57.5, t + 0.95);

    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.95);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(3.2, t);
    filter.frequency.setValueAtTime(280, t);
    filter.frequency.linearRampToValueAtTime(760, t + 0.18);
    filter.frequency.exponentialRampToValueAtTime(190, t + 0.95);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.07);
    gain.gain.setValueAtTime(0.2, t + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.98);

    osc1.connect(filter);
    osc2.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(t);
    osc2.start(t);
    sub.start(t);
    osc1.stop(t + 1.0);
    osc2.stop(t + 1.0);
    sub.stop(t + 1.0);

    this.playNoiseSwoosh(320, 110, 0.05, 0.72, 0.11, 'lowpass');
  }

  public mewHighCry(soft = false): void {
    // High-pitched crystalline Mew cry ("Mew~!")
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const t = ctx.currentTime;
    const peak = soft ? 0.055 : 0.135;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    // High melodic arc: 1280 -> 2180 -> 1780 -> 2440 Hz
    osc1.frequency.setValueAtTime(1280, t);
    osc1.frequency.exponentialRampToValueAtTime(2180, t + 0.11);
    osc1.frequency.exponentialRampToValueAtTime(1780, t + 0.25);
    osc1.frequency.exponentialRampToValueAtTime(2440, t + 0.42);

    osc2.frequency.setValueAtTime(2560, t);
    osc2.frequency.exponentialRampToValueAtTime(4360, t + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(3560, t + 0.25);
    osc2.frequency.exponentialRampToValueAtTime(4880, t + 0.42);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(18, t);
    lfoGain.gain.setValueAtTime(24, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.Q.setValueAtTime(1.1, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.04);
    gain.gain.setValueAtTime(peak * 0.85, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(t);
    osc2.start(t);
    lfo.start(t);
    osc1.stop(t + 0.48);
    osc2.stop(t + 0.48);
    lfo.stop(t + 0.48);
  }

  public kukuiIntro(): void {
    // Alola Manalo Conference Royal Champion entrance fanfare + stadium spotlights
    this.duckBgm(2.2);
    this.playNoiseSwoosh(320, 2600, 0.02, 0.45, 0.14, 'bandpass');
    // Stadium impact drum + cymbal shimmer
    this.playTone(135, 34, 0.08, 0.42, 'sine', 0.24);
    this.playCrackleBurst(0.08, 3800, 0.14, 0.16, 2.5, 'highpass');
    // Heroic Alola brass motif (G4 - D5 - E5 - F#5 - G5 - B5)
    const motif: Array<[number, number, number]> = [
      [392.0, 0.14, 0.14],
      [587.33, 0.28, 0.14],
      [659.25, 0.42, 0.14],
      [739.99, 0.54, 0.14],
      [783.99, 0.68, 0.42],
      [987.77, 0.72, 0.44],
    ];
    motif.forEach(([freq, tAt, dur]) => {
      this.playTone(freq, freq * 1.004, tAt, dur, 'sawtooth', 0.068);
      this.playTone(freq * 0.5, freq * 0.5, tAt, dur, 'triangle', 0.08);
    });
    // Z-Ring crystal crest chime at 0.72s
    this.playTone(1567.98, 1567.98, 0.72, 0.36, 'sine', 0.085);
    this.playTone(2349.32, 2349.32, 0.8, 0.4, 'sine', 0.065);
  }

  public warningSiren(): void {
    // 3-second Kalos emergency alert siren: dual-tone urgent pulses + deep warning sub-pulse
    this.duckBgm(3.15);
    const cycles = 5;
    for (let i = 0; i < cycles; i++) {
      const base = i * 0.58;
      // High -> mid urgent Klaxon sweep
      this.playTone(980, 1280, base, 0.24, 'sawtooth', 0.085);
      this.playTone(490, 640, base, 0.24, 'triangle', 0.11);
      this.playTone(1280, 740, base + 0.25, 0.24, 'sawtooth', 0.075);
      this.playTone(640, 370, base + 0.25, 0.24, 'triangle', 0.095);
      // Sub-bass tension pulse
      this.playTone(92, 68, base, 0.32, 'sine', 0.16);
    }
  }

  public steelShutterLock(): void {
    // Multi-layered heavy steel blast doors sliding + systematic mechanical lock snaps
    this.duckBgm(1.85);
    // Outer blast door hydraulic slide + slam
    this.playNoiseSwoosh(420, 110, 0.0, 0.34, 0.18, 'bandpass');
    this.playTone(148, 42, 0.26, 0.32, 'sine', 0.28);
    this.playTone(220, 90, 0.26, 0.24, 'sawtooth', 0.12);
    // Top/bottom bulkhead clamp
    this.playNoiseSwoosh(640, 160, 0.38, 0.28, 0.14, 'bandpass');
    this.playTone(175, 52, 0.56, 0.28, 'sine', 0.26);
    // Systematic interlocking steel puzzle snaps (4 quick rhythmic clanks)
    const lockTimes = [0.72, 0.86, 1.0, 1.15];
    lockTimes.forEach((lt, idx) => {
      const pitch = 520 + idx * 140;
      this.playTone(pitch, pitch * 0.65, lt, 0.08, 'square', 0.075);
      this.playTone(pitch * 1.5, pitch * 2.0, lt, 0.07, 'triangle', 0.09);
      this.playCrackleBurst(lt, 2400 + idx * 400, 0.07, 0.1, 2.2, 'bandpass');
    });
    // Final heavy central vault lock seal + cyan resonance ring
    this.playTone(130, 36, 1.32, 0.45, 'sine', 0.3);
    this.playTone(880, 1320, 1.34, 0.38, 'sine', 0.11);
    this.playTone(1320, 1760, 1.4, 0.42, 'triangle', 0.08);
  }

  public swordClash(step = 0): void {
    // Crisp metallic blade-on-blade clash + high steel ring + spark crackle
    const baseFreq = 1980 + ((step * 173) % 520);
    this.playTone(baseFreq, baseFreq * 0.72, 0.0, 0.09, 'sawtooth', 0.095);
    this.playTone(baseFreq * 1.48, baseFreq * 1.38, 0.005, 0.14, 'triangle', 0.085);
    this.playTone(baseFreq * 2.12, baseFreq * 1.95, 0.008, 0.18, 'sine', 0.065);
    this.playCrackleBurst(0.0, 3600 + (step % 4) * 420, 0.045, 0.15, 2.4, 'bandpass');
    this.playTone(170, 58, 0.0, 0.08, 'sine', 0.14);
  }

  private playSpacetimeSuction(delaySec: number, durSec: number): void {
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const t0 = ctx.currentTime + delaySec;
    const tEnd = t0 + durSec;

    // 1) Vacuum noise warp sweeping & swirling inward (quiet -> intense)
    const nBuf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * durSec)), ctx.sampleRate);
    const nd = nBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nd.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      nd[i] = last * 2.8;
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.Q.setValueAtTime(4.8, t0);
    nFilter.Q.linearRampToValueAtTime(9.5, tEnd);
    nFilter.frequency.setValueAtTime(220, t0);
    nFilter.frequency.exponentialRampToValueAtTime(640, t0 + durSec * 0.45);
    nFilter.frequency.exponentialRampToValueAtTime(2350, tEnd);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.004, t0);
    nGain.gain.exponentialRampToValueAtTime(0.045, t0 + durSec * 0.45);
    nGain.gain.exponentialRampToValueAtTime(0.21, tEnd - 0.04);
    nGain.gain.linearRampToValueAtTime(0.0001, tEnd);

    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(dest);
    nSrc.start(t0);
    nSrc.stop(tEnd + 0.02);

    // 2) Deep spacetime gravitational pull drone with accelerating FM warp
    const drone = ctx.createOscillator();
    const droneHarm = ctx.createOscillator();
    const fmOsc = ctx.createOscillator();
    const fmGain = ctx.createGain();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();

    drone.type = 'sawtooth';
    droneHarm.type = 'sine';
    drone.frequency.setValueAtTime(54, t0);
    drone.frequency.exponentialRampToValueAtTime(92, t0 + durSec * 0.55);
    drone.frequency.exponentialRampToValueAtTime(196, tEnd);

    droneHarm.frequency.setValueAtTime(108, t0);
    droneHarm.frequency.exponentialRampToValueAtTime(276, t0 + durSec * 0.55);
    droneHarm.frequency.exponentialRampToValueAtTime(588, tEnd);

    fmOsc.type = 'sine';
    fmOsc.frequency.setValueAtTime(4.2, t0);
    fmOsc.frequency.exponentialRampToValueAtTime(19.5, tEnd);
    fmGain.gain.setValueAtTime(6, t0);
    fmGain.gain.exponentialRampToValueAtTime(48, tEnd);
    fmOsc.connect(fmGain);
    fmGain.connect(drone.frequency);
    fmGain.connect(droneHarm.frequency);

    dFilter.type = 'lowpass';
    dFilter.Q.setValueAtTime(4.2, t0);
    dFilter.frequency.setValueAtTime(210, t0);
    dFilter.frequency.exponentialRampToValueAtTime(1900, tEnd);

    dGain.gain.setValueAtTime(0.006, t0);
    dGain.gain.exponentialRampToValueAtTime(0.055, t0 + durSec * 0.5);
    dGain.gain.exponentialRampToValueAtTime(0.18, tEnd - 0.05);
    dGain.gain.linearRampToValueAtTime(0.0001, tEnd);

    drone.connect(dFilter);
    droneHarm.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(dest);

    drone.start(t0);
    droneHarm.start(t0);
    fmOsc.start(t0);
    drone.stop(tEnd + 0.02);
    droneHarm.stop(tEnd + 0.02);
    fmOsc.stop(tEnd + 0.02);
  }

  public playMegaSpeciesCry(monId: number): void {
    const out = this.getSfxDest();
    if (!out) return;
    const { ctx, dest } = out;
    const t = ctx.currentTime;

    const synthCry = (
      type1: OscillatorType,
      type2: OscillatorType,
      fStart: number,
      fMid: number,
      fEnd: number,
      dur: number,
      vibRate: number,
      vibDepth: number,
      filterHz: number,
      vol = 0.2,
      opts?: { harmRatio?: number; subVol?: number; formantHz?: number; formantQ?: number }
    ) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const hr = opts?.harmRatio ?? 1.505;
      o1.type = type1;
      o2.type = type2;
      o1.frequency.setValueAtTime(fStart * 0.88, t);
      o1.frequency.exponentialRampToValueAtTime(Math.max(30, fStart), t + 0.04);
      o1.frequency.exponentialRampToValueAtTime(Math.max(30, fMid), t + dur * 0.36);
      o1.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t + dur);

      o2.frequency.setValueAtTime(fStart * 0.88 * hr, t);
      o2.frequency.exponentialRampToValueAtTime(Math.max(35, fStart * hr), t + 0.04);
      o2.frequency.exponentialRampToValueAtTime(Math.max(35, fMid * hr * 0.99), t + dur * 0.36);
      o2.frequency.exponentialRampToValueAtTime(Math.max(35, fEnd * hr * 1.01), t + dur);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(vibRate, t);
      lfoGain.gain.setValueAtTime(vibDepth * 0.4, t);
      lfoGain.gain.linearRampToValueAtTime(vibDepth, t + dur * 0.3);
      lfo.connect(lfoGain);
      lfoGain.connect(o1.frequency);

      filter.type = 'lowpass';
      filter.Q.setValueAtTime(3.6, t);
      filter.frequency.setValueAtTime(filterHz * 0.7, t);
      filter.frequency.linearRampToValueAtTime(filterHz, t + dur * 0.22);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, filterHz * 0.42), t + dur);

      let postFilter: AudioNode = filter;
      if (opts?.formantHz) {
        const peak = ctx.createBiquadFilter();
        peak.type = 'peaking';
        peak.frequency.setValueAtTime(opts.formantHz, t);
        peak.Q.setValueAtTime(opts.formantQ ?? 2.6, t);
        peak.gain.setValueAtTime(7.5, t);
        filter.connect(peak);
        postFilter = peak;
      }

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.042);
      gain.gain.setValueAtTime(vol * 0.9, t + dur * 0.58);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      o1.connect(filter);
      o2.connect(filter);

      let subOsc: OscillatorNode | null = null;
      if (opts?.subVol && opts.subVol > 0) {
        subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(Math.max(28, fStart * 0.5), t);
        subOsc.frequency.exponentialRampToValueAtTime(Math.max(28, fMid * 0.5), t + dur * 0.36);
        subOsc.frequency.exponentialRampToValueAtTime(Math.max(28, fEnd * 0.5), t + dur);
        subGain.gain.setValueAtTime(opts.subVol, t);
        subOsc.connect(subGain);
        subGain.connect(filter);
      }

      postFilter.connect(gain);
      gain.connect(dest);

      o1.start(t);
      o2.start(t);
      lfo.start(t);
      subOsc?.start(t);
      o1.stop(t + dur + 0.04);
      o2.stop(t + dur + 0.04);
      lfo.stop(t + dur + 0.04);
      subOsc?.stop(t + dur + 0.04);
    };

    switch (monId) {
      case 10035:
      case 6: // Mega Charizard Y: Blazing winged flame-dragon roar + raspy sub-growl
        synthCry('sawtooth', 'square', 385, 610, 205, 0.78, 28, 22, 2900, 0.19, {
          harmRatio: 1.498,
          subVol: 0.45,
          formantHz: 1150,
          formantQ: 2.2,
        });
        this.playNoiseSwoosh(1900, 380, 0.03, 0.68, 0.15, 'bandpass');
        this.playCrackleBurst(0.04, 2400, 0.18, 0.12, 2.2, 'bandpass');
        break;
      case 10281:
      case 149: // Mega Dragonite: Warm booming sky-dragon horn + gentle celestial trill
        synthCry('sawtooth', 'triangle', 185, 348, 246, 0.84, 11, 10, 1750, 0.2, {
          harmRatio: 2.0,
          subVol: 0.5,
          formantHz: 720,
          formantQ: 1.8,
        });
        this.playTone(392, 587.33, 0.09, 0.36, 'sine', 0.085);
        break;
      case 10065:
      case 254: // Mega Sceptile: Razor leaf-cutter reptile screech + fast tail-snap
        synthCry('sawtooth', 'triangle', 760, 1290, 440, 0.6, 38, 30, 3900, 0.18, {
          harmRatio: 1.5,
          formantHz: 2100,
          formantQ: 3.0,
        });
        this.playNoiseSwoosh(3600, 1100, 0.02, 0.3, 0.11, 'highpass');
        this.playTone(1520, 920, 0.26, 0.18, 'triangle', 0.065);
        break;
      case 10050:
      case 257: // Mega Blaziken: Fierce martial flame-phoenix battle shriek
        synthCry('sawtooth', 'sawtooth', 610, 1060, 395, 0.68, 32, 26, 3600, 0.18, {
          harmRatio: 1.502,
          subVol: 0.25,
          formantHz: 1750,
          formantQ: 2.4,
        });
        this.playNoiseSwoosh(2900, 650, 0.04, 0.5, 0.13, 'bandpass');
        break;
      case 10088:
      case 428: // Mega Lopunny: Agile playful two-syllable octave bounce chirp
        synthCry('triangle', 'sine', 640, 1280, 940, 0.5, 18, 16, 4400, 0.17, {
          harmRatio: 2.0,
          formantHz: 2200,
          formantQ: 1.8,
        });
        this.playTone(1320, 1980, 0.09, 0.22, 'sine', 0.1);
        this.playTone(1760, 1480, 0.24, 0.18, 'sine', 0.07);
        break;
      case 10049:
      case 248: // Mega Tyranitar: Seismic deep armored kaiju roar + earth rumble
        synthCry('sawtooth', 'sawtooth', 98, 142, 56, 0.94, 18, 11, 660, 0.23, {
          harmRatio: 1.414,
          subVol: 0.65,
          formantHz: 340,
          formantQ: 2.0,
        });
        this.playNoiseSwoosh(440, 82, 0.05, 0.78, 0.16, 'lowpass');
        break;
      case 10076:
      case 376: // Mega Metagross: Supercomputer quad-core metallic clang + digital bass pulse
        synthCry('square', 'sawtooth', 248, 418, 152, 0.76, 44, 34, 2500, 0.18, {
          harmRatio: 1.414,
          subVol: 0.45,
          formantHz: 1380,
          formantQ: 3.4,
        });
        [880, 1108.73, 1318.51].forEach((f, idx) => {
          this.playTone(f, f * 1.18, 0.02 + idx * 0.055, 0.24, 'sine', 0.085);
        });
        this.playTone(1320, 620, 0.22, 0.36, 'triangle', 0.09);
        break;
      case 10038:
      case 94: // Mega Gengar: Mischievous eerie 3-bounce ghostly cackle vibrato
        synthCry('triangle', 'sawtooth', 460, 880, 295, 0.7, 36, 54, 2700, 0.18, {
          harmRatio: 1.587,
          formantHz: 1480,
          formantQ: 2.8,
        });
        [0.08, 0.22, 0.36].forEach((at, i) => {
          this.playTone(980 - i * 110, 640 - i * 90, at, 0.13, 'sine', 0.085);
        });
        break;
      case 10059:
      case 448: // Mega Lucario: Crisp focused aura wolf warrior howl-bark + steel ring
        synthCry('sawtooth', 'triangle', 440, 930, 590, 0.66, 20, 15, 3400, 0.19, {
          harmRatio: 1.5,
          subVol: 0.25,
          formantHz: 1580,
          formantQ: 2.5,
        });
        this.playTone(930, 1395, 0.04, 0.26, 'sine', 0.095);
        break;
      case 10058:
      case 445: // Mega Garchomp: Ferocious jet-scythe shark roar + blade slice
        synthCry('sawtooth', 'square', 270, 475, 138, 0.78, 32, 25, 2350, 0.2, {
          harmRatio: 1.498,
          subVol: 0.45,
          formantHz: 1080,
          formantQ: 2.6,
        });
        this.playNoiseSwoosh(2600, 480, 0.02, 0.6, 0.15, 'bandpass');
        break;
      case 10051:
      case 282: // Mega Gardevoir: Ethereal celestial soprano swell + harp chord
        synthCry('sine', 'triangle', 860, 1340, 1046, 0.82, 13, 18, 5000, 0.17, {
          harmRatio: 2.0,
          formantHz: 2400,
          formantQ: 1.6,
        });
        [1318.51, 1661.22, 1975.53, 2637.02].forEach((f, i) => {
          this.playTone(f, f * 1.008, 0.04 + i * 0.065, 0.46, 'sine', 0.075);
        });
        break;
      case 10043: // Mega Mewtwo X: Heavy telekinetic fighting shock roar
        synthCry('sawtooth', 'square', 330, 740, 275, 0.76, 26, 22, 3200, 0.2, {
          harmRatio: 1.5,
          subVol: 0.48,
          formantHz: 1240,
          formantQ: 2.4,
        });
        this.playTone(170, 78, 0.04, 0.48, 'sine', 0.17);
        break;
      case 10044:
      case 150: // Mega Mewtwo Y: Piercing cosmic telepathic mind-wave cry
        synthCry('sine', 'sawtooth', 910, 1680, 1140, 0.78, 30, 34, 5400, 0.18, {
          harmRatio: 1.5,
          formantHz: 2650,
          formantQ: 2.2,
        });
        this.playTone(1820, 2740, 0.06, 0.48, 'sine', 0.085);
        break;
      case 10062:
      case 380: // Mega Latias: Bright melodic soaring jet chime cry
        synthCry('sine', 'triangle', 960, 1560, 1200, 0.66, 15, 14, 4800, 0.17, {
          harmRatio: 1.5,
          formantHz: 2300,
          formantQ: 1.9,
        });
        this.playTone(1560, 2093, 0.1, 0.28, 'sine', 0.075);
        break;
      case 10063:
      case 381: // Mega Latios: Deeper heroic supersonic jet horn cry
        synthCry('triangle', 'sawtooth', 600, 1120, 730, 0.7, 14, 12, 3700, 0.18, {
          harmRatio: 1.5,
          subVol: 0.25,
          formantHz: 1620,
          formantQ: 2.1,
        });
        this.playNoiseSwoosh(1800, 4200, 0.02, 0.36, 0.08, 'bandpass');
        break;
      case 10079:
      case 384: // Mega Rayquaza: Ozone-splitting stratospheric sky-emperor roar!
        synthCry('sawtooth', 'square', 420, 890, 310, 0.88, 28, 24, 3800, 0.21, {
          harmRatio: 1.502,
          subVol: 0.5,
          formantHz: 1420,
          formantQ: 2.4,
        });
        this.playNoiseSwoosh(3400, 620, 0.03, 0.68, 0.15, 'bandpass');
        this.playTone(146.83, 73.42, 0.04, 0.52, 'sine', 0.15);
        break;
      case 10190:
      case 890: // Eternatus / Eternamax: Deep metallic cosmic dragon resonance roar
        synthCry('sawtooth', 'square', 240, 640, 165, 0.96, 36, 28, 3100, 0.22, {
          harmRatio: 1.498,
          subVol: 0.56,
          formantHz: 1120,
          formantQ: 2.8,
        });
        this.playNoiseSwoosh(2800, 360, 0.02, 0.72, 0.16, 'bandpass');
        this.playTone(110, 48, 0.03, 0.64, 'sine', 0.19);
        break;
      case 638: // Cobalion: Noble steel-ringing sacred blade cry
        synthCry('triangle', 'sawtooth', 520, 980, 610, 0.68, 18, 14, 3800, 0.19, {
          harmRatio: 1.5,
          subVol: 0.28,
          formantHz: 1750,
          formantQ: 2.2,
        });
        this.playTone(1318.51, 1760, 0.04, 0.34, 'sine', 0.09);
        break;
      case 639: // Terrakion: Heavy earth-shaking stone charge roar
        synthCry('sawtooth', 'square', 250, 480, 175, 0.72, 24, 18, 2500, 0.2, {
          subVol: 0.5,
          formantHz: 940,
          formantQ: 2.4,
        });
        this.playTone(130, 58, 0.03, 0.42, 'sine', 0.16);
        break;
      case 640: // Virizion: Graceful wind-cutting emerald blade trill
        synthCry('sine', 'triangle', 740, 1340, 880, 0.62, 14, 12, 4400, 0.17, {
          harmRatio: 1.5,
          formantHz: 2150,
          formantQ: 1.9,
        });
        this.playTone(1567.98, 2093, 0.05, 0.28, 'sine', 0.075);
        break;
      case 647: // Keldeo: Spirited azure colt sacred-horn starlight cry
        synthCry('triangle', 'sine', 820, 1520, 1080, 0.66, 16, 14, 4800, 0.18, {
          harmRatio: 1.5,
          subVol: 0.22,
          formantHz: 2350,
          formantQ: 2.0,
        });
        [1046.5, 1318.51, 1567.98].forEach((f, i) => {
          this.playTone(f, f * 1.015, 0.04 + i * 0.05, 0.3, 'sine', 0.08);
        });
        break;
      case 1007: // Koraidon: Primal crimson winged-king guttural thunderous cry
        synthCry('sawtooth', 'square', 275, 620, 195, 0.82, 26, 20, 2800, 0.21, {
          harmRatio: 1.498,
          subVol: 0.52,
          formantHz: 1120,
          formantQ: 2.4,
        });
        this.playNoiseSwoosh(1800, 380, 0.03, 0.54, 0.14, 'bandpass');
        this.playTone(135, 58, 0.02, 0.48, 'sine', 0.18);
        break;
      case 1008: // Miraidon: Cybernetic violet plasma-jet harmonic roar
        synthCry('sawtooth', 'triangle', 460, 1140, 640, 0.78, 22, 18, 4200, 0.20, {
          harmRatio: 1.5,
          subVol: 0.34,
          formantHz: 1980,
          formantQ: 2.5,
        });
        this.playNoiseSwoosh(1200, 5600, 0.02, 0.48, 0.11, 'bandpass');
        this.playTone(880, 1320, 0.06, 0.32, 'sine', 0.08);
        break;
      default:
        synthCry('sawtooth', 'triangle', 360, 640, 255, 0.68, 22, 16, 2700, 0.19, {
          subVol: 0.28,
        });
        break;
    }
  }

  public playWeatherTrioSynergySfx(
    phase: 'ENTRY' | 'METEOR_HIT' | 'COLOSSAL_DROP' | 'COLOSSAL_BOOM'
  ): void {
    const out = this.getSfxDest();
    if (!out) return;
    if (phase === 'ENTRY') {
      // Starlight shimmer + Rayquaza majestic sky cry + orbiting meteor hum
      [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((f, idx) => {
        this.playTone(f, f * 1.02, idx * 0.065, 0.28, 'sine', 0.075);
      });
      this.playNoiseSwoosh(1400, 5600, 0.0, 0.58, 0.11, 'bandpass');
      this.playMegaSpeciesCry(384);
    } else if (phase === 'METEOR_HIT') {
      this.playTone(170, 44, 0.0, 0.26, 'triangle', 0.22);
      this.playNoiseSwoosh(2600, 320, 0.0, 0.28, 0.15, 'bandpass');
      this.playCrackleBurst(0.0, 2400, 0.14, 0.18, 2.2, 'bandpass');
    } else if (phase === 'COLOSSAL_DROP') {
      // 1.3x heavier, slower atmospheric meteor roar + scorching air-splitting plasma + pressure cracks
      this.playNoiseSwoosh(4400, 240, 0.0, 0.94, 0.2, 'bandpass');
      this.playTone(220, 68, 0.0, 0.88, 'sawtooth', 0.15);
      this.playTone(96, 42, 0.04, 0.85, 'sine', 0.16);
      this.playCrackleBurst(0.72, 2200, 0.18, 0.22, 2.3, 'bandpass');
      this.playCrackleBurst(0.98, 3200, 0.18, 0.24, 2.4, 'bandpass');
    } else {
      // Cataclysmic 1.5x larger final giant meteor detonation!
      this.playTone(140, 22, 0.0, 0.96, 'sine', 0.32);
      this.playTone(210, 38, 0.0, 0.72, 'sawtooth', 0.18);
      this.playNoiseSwoosh(4000, 120, 0.0, 1.02, 0.26, 'bandpass');
      this.playCrackleBurst(0.0, 3800, 0.36, 0.32, 2.0, 'bandpass');
      [392, 587.33, 783.99, 1174.66].forEach((f, idx) => {
        this.playTone(f, f * 0.98, 0.05 + idx * 0.03, 0.64, 'sine', 0.08);
      });
    }
  }

  public playLunarNightmareEntry(kind: 'CRESSELIA' | 'DARKRAI'): void {
    const out = this.getSfxDest();
    if (!out) return;
    if (kind === 'CRESSELIA') {
      [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((f, idx) => {
        this.playTone(f, f * 1.03, idx * 0.055, 0.34, 'sine', 0.075);
      });
      this.playNoiseSwoosh(2200, 5800, 0.02, 0.42, 0.08, 'bandpass');
    } else {
      this.playTone(138.59, 65.41, 0.0, 0.46, 'sawtooth', 0.14);
      this.playTone(311.13, 233.08, 0.08, 0.36, 'triangle', 0.11);
      this.playNoiseSwoosh(1600, 180, 0.0, 0.48, 0.14, 'lowpass');
    }
  }

  public defeat(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 0.96, idx * 0.15, 0.32, 'triangle', 0.09);
    });
  }
}

export const battleSound = new BattleSoundEngine();
