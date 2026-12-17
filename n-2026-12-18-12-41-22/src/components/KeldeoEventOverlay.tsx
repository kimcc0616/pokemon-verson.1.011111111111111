import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { KELDEO_ID, MOVES, SWORDS_OF_JUSTICE_IDS, TC, getCanonicalSpeciesId } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

export interface KeldeoEventData {
  cobalion: Pokemon;
  terrakion: Pokemon;
  virizion: Pokemon;
  keldeo: Pokemon;
}

interface KeldeoEventOverlayProps {
  event: KeldeoEventData;
  currentParty: Pokemon[];
  ownerLabel?: string;
  onComplete: (finalTeam: Pokemon[]) => void;
}

const EventMonSprite: React.FC<{ mon: Pokemon; size?: number; className?: string }> = ({
  mon,
  size = 86,
  className = '',
}) => {
  const urls = useMemo(
    () => buildFrontAnimatedUrls(mon.id, mon.sd, Boolean(mon.shiny)),
    [mon.id, mon.sd, mon.shiny]
  );

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);

  if (step >= urls.length) {
    return (
      <div
        className={`flex items-center justify-center text-4xl ${className}`}
        style={{ width: size, height: size }}
      >
        {mon.em}
      </div>
    );
  }

  return (
    <img
      src={urls[step]}
      alt={mon.nm}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      style={{ width: size, height: size }}
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(56,189,248,0.65)] ${className}`}
    />
  );
};

const STARLIGHT_PARTICLES = [
  { left: '18%', top: '34%', tx: '-58px', ty: '-54px', delay: '0.0s', size: 15, color: '#fde047' },
  { left: '26%', top: '62%', tx: '-64px', ty: '36px', delay: '0.18s', size: 12, color: '#7dd3fc' },
  { left: '34%', top: '24%', tx: '-34px', ty: '-68px', delay: '0.32s', size: 14, color: '#ffffff' },
  { left: '42%', top: '72%', tx: '-26px', ty: '52px', delay: '0.1s', size: 11, color: '#38bdf8' },
  { left: '50%', top: '20%', tx: '0px', ty: '-76px', delay: '0.24s', size: 16, color: '#fde047' },
  { left: '58%', top: '74%', tx: '28px', ty: '52px', delay: '0.4s', size: 13, color: '#bae6fd' },
  { left: '66%', top: '26%', tx: '40px', ty: '-64px', delay: '0.14s', size: 14, color: '#fde047' },
  { left: '74%', top: '62%', tx: '64px', ty: '38px', delay: '0.28s', size: 12, color: '#ffffff' },
  { left: '82%', top: '36%', tx: '58px', ty: '-48px', delay: '0.08s', size: 15, color: '#38bdf8' },
  { left: '22%', top: '48%', tx: '-74px', ty: '-12px', delay: '0.46s', size: 13, color: '#fef08a' },
  { left: '78%', top: '48%', tx: '74px', ty: '-10px', delay: '0.52s', size: 13, color: '#7dd3fc' },
  { left: '38%', top: '42%', tx: '-46px', ty: '-36px', delay: '0.62s', size: 10, color: '#ffffff' },
  { left: '62%', top: '42%', tx: '46px', ty: '-36px', delay: '0.68s', size: 10, color: '#fde047' },
  { left: '46%', top: '58%', tx: '-20px', ty: '48px', delay: '0.35s', size: 12, color: '#38bdf8' },
  { left: '54%', top: '58%', tx: '20px', ty: '48px', delay: '0.2s', size: 12, color: '#fef08a' },
  { left: '30%', top: '54%', tx: '-54px', ty: '22px', delay: '0.55s', size: 11, color: '#bae6fd' },
  { left: '70%', top: '54%', tx: '54px', ty: '22px', delay: '0.48s', size: 11, color: '#ffffff' },
] as const;

export const KeldeoEventOverlay: React.FC<KeldeoEventOverlayProps> = ({
  event,
  currentParty,
  ownerLabel,
  onComplete,
}) => {
  // stageStep:
  // 0: Pitch-black screen + huge horizontal sword slash
  // 1: Black screen splits open horizontally to reveal modal
  // 2: Sky star descends, spins while growing huge, then bursts
  // 3: Starlight burst shockwave + starlight particles & 2D Keldeo emerges
  // 4: Interactive party recruitment controls ready
  const [stageStep, setStageStep] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [cutWaveActive, setCutWaveActive] = useState(false);
  const [starBursted, setStarBursted] = useState(false);

  const alreadyHasKeldeo = useMemo(
    () => currentParty.some((m) => getCanonicalSpeciesId(m.id) === KELDEO_ID),
    [currentParty]
  );

  const freeSlots = Math.max(0, 6 - currentParty.length);
  const needsReplacement = !alreadyHasKeldeo && freeSlots === 0;

  const replaceableIndices = useMemo(() => {
    const indices: number[] = [];
    currentParty.forEach((m, idx) => {
      const cid = getCanonicalSpeciesId(m.id);
      if (!(SWORDS_OF_JUSTICE_IDS as readonly number[]).includes(cid) && cid !== KELDEO_ID) {
        indices.push(idx);
      }
    });
    return indices;
  }, [currentParty]);

  const [selectedReplaceSlot, setSelectedReplaceSlot] = useState<number | null>(() =>
    needsReplacement ? (replaceableIndices[0] ?? null) : null
  );

  useEffect(() => {
    setSelectedReplaceSlot(needsReplacement ? (replaceableIndices[0] ?? null) : null);
  }, [needsReplacement, replaceableIndices]);

  useEffect(() => {
    battleSound.moveSfx({ ...MOVES.sacredsword, cp: MOVES.sacredsword.pp });
    battleSound.hit(2, true);

    const tCutWave = window.setTimeout(() => {
      setCutWaveActive(true);
      battleSound.powerUp();
    }, 440);

    const t1 = window.setTimeout(() => {
      setStageStep(1);
      battleSound.uiMenu('CONFIRM');
    }, 1280);

    const t2 = window.setTimeout(() => {
      setStageStep(2);
      battleSound.powerUp();
    }, 2880);

    const tBurst = window.setTimeout(() => {
      setStarBursted(true);
      battleSound.shinySparkle();
      battleSound.hit(1, true);
    }, 5620);

    let t3Sub = 0;
    const t3 = window.setTimeout(() => {
      setStageStep(3);
      battleSound.playMegaSpeciesCry(KELDEO_ID);
      t3Sub = window.setTimeout(() => battleSound.uiMenu('GIMMICK', true), 260);
    }, 5920);

    const t4 = window.setTimeout(() => {
      setStageStep(4);
      battleSound.powerUp();
    }, 6950);

    return () => {
      window.clearTimeout(tCutWave);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tBurst);
      window.clearTimeout(t3);
      window.clearTimeout(t3Sub);
      window.clearTimeout(t4);
    };
  }, []);

  const buildFinalTeam = (): Pokemon[] => {
    if (alreadyHasKeldeo) return [...currentParty];
    const nextTeam = [...currentParty];
    if (nextTeam.length < 6) {
      nextTeam.push(event.keldeo);
      return nextTeam;
    }
    if (
      selectedReplaceSlot !== null &&
      selectedReplaceSlot >= 0 &&
      selectedReplaceSlot < nextTeam.length
    ) {
      nextTeam[selectedReplaceSlot] = event.keldeo;
    }
    return nextTeam;
  };

  const titleText =
    stageStep < 2
      ? '성검사의 맹세가 칠흑의 장막을 가로로 베어 가른다!'
      : stageStep === 2
        ? '하늘에서 푸른 별빛이 회전하며 거대하게 내려온다!!'
        : '별빛이 터지며 환상의 포켓몬 「케르디오」가 강림했다!';

  const subText =
    stageStep < 2
      ? '코바르온 · 테라키온 · 비리디온의 성검이 공명하여 새로운 후계자를 부르고 있습니다.'
      : stageStep === 2
        ? '찬란한 별이 크게 부풀어 오르며 별빛 파티클을 흩뿌릴 준비를 합니다...'
        : alreadyHasKeldeo
          ? '이미 케르디오가 파티에 합류해 있습니다!'
          : needsReplacement
            ? '케르디오를 영입하려면 파티에서 교체할 포켓몬 1마리를 선택하세요.'
            : '별빛과 함께 강림한 환상의 포켓몬 케르디오를 파티에 바로 영입할 수 있습니다!';

  const canConfirm = stageStep >= 4 && (!needsReplacement || selectedReplaceSlot !== null);

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#030712]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="하나 성검사 공명 케르디오 영입 이벤트"
    >
      {/* Detailed Atmospheric Backdrop: Moonlit Sanctuary Lake & Four Sacred Swords */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`absolute left-[20%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            stageStep >= 3
              ? 'bg-cyan-500/30 scale-125'
              : stageStep >= 2
                ? 'bg-sky-500/24 scale-110'
                : 'bg-sky-900/18 scale-90'
          }`}
        />
        <div
          className={`absolute right-[20%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            stageStep >= 3
              ? 'bg-amber-400/24 scale-125'
              : stageStep >= 2
                ? 'bg-indigo-500/26 scale-110'
                : 'bg-emerald-900/18 scale-90'
          }`}
        />
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-55">
          <defs>
            <linearGradient id="keldeoSanctuarySky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#020817" />
              <stop offset="60%" stopColor="#081a38" />
              <stop offset="100%" stopColor="#0c284f" />
            </linearGradient>
            <linearGradient id="keldeoBladeBlue" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(56,189,248,0)" />
              <stop offset="50%" stopColor="rgba(56,189,248,0.45)" />
              <stop offset="100%" stopColor="rgba(224,242,254,0.85)" />
            </linearGradient>
            <linearGradient id="keldeoBladeEmerald" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(16,185,129,0)" />
              <stop offset="50%" stopColor="rgba(52,211,153,0.42)" />
              <stop offset="100%" stopColor="rgba(209,250,229,0.82)" />
            </linearGradient>
            <linearGradient id="keldeoBladeAmber" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(245,158,11,0)" />
              <stop offset="50%" stopColor="rgba(251,191,36,0.42)" />
              <stop offset="100%" stopColor="rgba(254,243,199,0.82)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#keldeoSanctuarySky)" />
          {/* Moonlit Sanctuary Crest */}
          <circle cx="600" cy="145" r="78" fill="rgba(186,230,253,0.12)" />
          <circle cx="600" cy="145" r="52" fill="rgba(224,242,254,0.22)" />
          {/* Four Standing Sacred Sword Beams */}
          <polygon points="150,590 162,155 174,590" fill="url(#keldeoBladeBlue)" opacity="0.65" />
          <polygon points="290,590 300,205 310,590" fill="url(#keldeoBladeAmber)" opacity="0.58" />
          <polygon points="890,590 900,205 910,590" fill="url(#keldeoBladeEmerald)" opacity="0.58" />
          <polygon points="1026,590 1038,155 1050,590" fill="url(#keldeoBladeBlue)" opacity="0.65" />
          {/* Distant Sanctuary Mountain Ridge */}
          <path d="M0,565 L140,470 L280,535 L460,445 L600,510 L760,440 L930,535 L1080,468 L1200,555 L1200,720 L0,720 Z" fill="rgba(6,22,48,0.86)" />
          {/* Calm Lake Horizon & Starlight Ripples */}
          <line x1="0" y1="590" x2="1200" y2="590" stroke="rgba(125,211,252,0.45)" strokeWidth="2" />
          <ellipse cx="600" cy="638" rx="460" ry="22" fill="none" stroke="rgba(56,189,248,0.32)" strokeWidth="1.5" />
          <ellipse cx="600" cy="664" rx="320" ry="14" fill="none" stroke="rgba(253,224,71,0.28)" strokeWidth="1.2" />
        </svg>
        <div
          className="leg-rays absolute w-[960px] h-[960px] opacity-35"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(56,189,248,0.42) 26deg 42deg, transparent 46deg 115deg, rgba(250,204,21,0.36) 120deg 136deg, transparent 140deg 225deg, rgba(52,211,153,0.38) 230deg 248deg, transparent 252deg 360deg)',
          }}
        />
        <div className="recruit-beam absolute left-1/2 bottom-0 w-44 h-[76vh] bg-gradient-to-t from-cyan-400/35 via-amber-200/15 to-transparent blur-md" />
      </div>

      {/* Main Recruitment Modal Content (revealed cleanly when the black screen splits horizontally) */}
      <div className="recruit-aura-pulse relative z-10 w-full max-w-[820px] my-auto rounded-2xl border-2 border-cyan-300/85 bg-[#081226]/96 p-5 sm:p-6 text-center shadow-[0_0_95px_rgba(34,211,238,0.42)] overflow-hidden">
        {starBursted && stageStep === 2 && (
          <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30 opacity-85" />
        )}

        {/* Top Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-sky-500/25 via-cyan-500/30 to-amber-400/25 border border-cyan-300/65 text-cyan-100 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          {ownerLabel
            ? `${ownerLabel} · 성검사의 맹세`
            : '하나 성검사 공명 · SWORDS OF JUSTICE'}
        </div>

        <h2 className="text-lg sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_12px_rgba(56,189,248,0.45)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Swords of Justice Trio Row */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 max-w-[540px] mx-auto">
          {[event.cobalion, event.terrakion, event.virizion].map((mon) => (
            <div
              key={mon.id}
              className={`rounded-xl border-2 p-2 flex flex-col items-center transition-all duration-500 ${
                stageStep >= 3
                  ? 'border-cyan-400/85 bg-cyan-950/35 shadow-[0_0_24px_rgba(34,211,238,0.32)]'
                  : 'border-sky-500/60 bg-slate-900/85'
              }`}
            >
              <EventMonSprite mon={mon} size={58} />
              <span className="text-xs font-black text-white mt-0.5">
                {mon.shiny ? '✨ ' : ''}
                {mon.nm}
              </span>
            </div>
          ))}
        </div>

        {/* Center Stage: Falling Spinning Growing Star -> Burst + Starlight Particles -> 2D Keldeo */}
        {stageStep < 3 ? (
          <div className="relative mt-4 min-h-[224px] rounded-2xl border-2 border-cyan-400/75 bg-gradient-to-b from-[#04091a] via-[#071834] to-[#0a2346] overflow-hidden flex flex-col items-center justify-center p-5 shadow-[0_0_40px_rgba(56,189,248,0.32)]">
            <div className="text-xs font-black text-cyan-200 tracking-wider mb-2 relative z-10">
              {stageStep < 2
                ? '성검의 파동이 하늘을 가르고 있습니다...'
                : starBursted
                  ? '별빛 폭발!!'
                  : '하늘에서 떨어지는 별이 회전하며 거대하게 부풀어 오른다!'}
            </div>

            <div className="relative w-40 h-40 flex items-center justify-center">
              {stageStep >= 2 && (
                <div className="keldeo-falling-star flex items-center justify-center">
                  <svg
                    viewBox="0 0 64 64"
                    className="w-16 h-16 drop-shadow-[0_0_24px_rgba(250,204,21,0.95)]"
                  >
                    <defs>
                      <radialGradient id="keldeoStarGrad" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="45%" stopColor="#fef08a" />
                        <stop offset="82%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#0284c7" />
                      </radialGradient>
                    </defs>
                    <polygon
                      points="32,2 39,22 60,22 43,35 49,56 32,43 15,56 21,35 4,22 25,22"
                      fill="url(#keldeoStarGrad)"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
              )}

              {starBursted && (
                <>
                  <div className="keldeo-star-burst-ring absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4 border-amber-200/90 shadow-[0_0_38px_rgba(250,204,21,0.95)]" />
                  <div className="keldeo-star-burst-ring absolute left-1/2 top-1/2 w-20 h-20 rounded-full border-4 border-cyan-300/90 shadow-[0_0_34px_rgba(34,211,238,0.95)]" />
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="relative mt-4 rounded-2xl border-2 border-cyan-300/85 bg-gradient-to-b from-[#07152e]/95 via-[#0a2142]/95 to-[#061326]/95 p-4 shadow-[0_0_46px_rgba(34,211,238,0.36)] overflow-hidden">
            {/* Twinkling & Radiating Starlight Particles */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {STARLIGHT_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className="keldeo-starlight-particle absolute select-none leading-none"
                  style={
                    {
                      left: p.left,
                      top: p.top,
                      fontSize: `${p.size}px`,
                      color: p.color,
                      animationDelay: p.delay,
                      textShadow: `0 0 10px ${p.color}`,
                      '--tx': p.tx,
                      '--ty': p.ty,
                    } as React.CSSProperties
                  }
                >
                  ✦
                </span>
              ))}
            </div>

            <div className="relative z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-cyan-500/25 border border-cyan-300/65 text-cyan-100 text-[11px] font-black mb-2">
              <Star className="w-3.5 h-3.5 text-amber-300" />
              별빛 파티클과 함께 강림 · 환상의 포켓몬
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <div className="keldeo-reveal-emerge p-3 rounded-2xl bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.36),rgba(15,23,42,0.85))] border-2 border-cyan-300/75 shadow-[0_0_32px_rgba(34,211,238,0.45)]">
                <EventMonSprite mon={event.keldeo} size={108} />
              </div>

              <div className="text-left max-w-[390px]">
                <div className="text-lg font-black text-white flex items-center gap-2 flex-wrap">
                  <span>
                    {event.keldeo.shiny ? '✨ ' : ''}
                    {event.keldeo.nm}
                  </span>
                  {event.keldeo.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-amber-200 font-bold mt-0.5">
                  특성 정의의마음 · 전용기 「신비의칼」 · 테라스탈 가능
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] text-slate-200 bg-slate-950/75 rounded-lg p-2 border border-cyan-500/40 font-num">
                  <span>
                    HP <strong className="text-emerald-300">{event.keldeo.maxHp}</strong>
                  </span>
                  <span>
                    공 <strong className="text-rose-300">{event.keldeo.st.atk}</strong>
                  </span>
                  <span>
                    방 <strong className="text-amber-300">{event.keldeo.st.def}</strong>
                  </span>
                  <span>
                    특공 <strong className="text-fuchsia-300">{event.keldeo.st.spa}</strong>
                  </span>
                  <span>
                    특방 <strong className="text-teal-300">{event.keldeo.st.spd}</strong>
                  </span>
                  <span>
                    스피드 <strong className="text-sky-300">{event.keldeo.st.spe}</strong>
                  </span>
                </div>
              </div>
            </div>

            {!alreadyHasKeldeo && freeSlots > 0 && (
              <div className="relative z-10 mt-3 rounded-xl border border-emerald-400/60 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-100 font-bold">
                파티 빈 슬롯({currentParty.length + 1}번)에 {event.keldeo.nm}를 바로 영입할 수 있습니다!
              </div>
            )}

            {needsReplacement && (
              <div className="relative z-10 mt-3 text-left">
                <div className="text-xs font-black text-cyan-200 mb-2 text-center">
                  교체해서 내보낼 파티 포켓몬 1마리를 선택하세요 (성검사 3마리 보호)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {currentParty.map((pm, idx) => {
                    const cid = getCanonicalSpeciesId(pm.id);
                    const locked =
                      (SWORDS_OF_JUSTICE_IDS as readonly number[]).includes(cid) ||
                      cid === KELDEO_ID;
                    const selected = selectedReplaceSlot === idx;
                    return (
                      <button
                        key={`${pm.id}-${idx}`}
                        type="button"
                        disabled={locked || stageStep < 4}
                        onClick={() => {
                          if (locked || stageStep < 4) return;
                          battleSound.click();
                          setSelectedReplaceSlot(idx);
                        }}
                        className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition-all ${
                          locked
                            ? 'border-cyan-500/45 bg-cyan-950/25 opacity-75 cursor-not-allowed'
                            : selected
                              ? 'border-emerald-400 bg-emerald-950/45 shadow-[0_0_16px_rgba(52,211,153,0.4)] cursor-pointer'
                              : 'border-slate-700 bg-slate-900/80 hover:border-cyan-400 cursor-pointer'
                        }`}
                      >
                        <EventMonSprite mon={pm} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-black text-white truncate">
                            {pm.shiny ? '✨ ' : ''}
                            {pm.nm}
                          </div>
                          <div className="text-[10px] font-bold text-slate-300">
                            {locked ? '성검사 보호' : selected ? '교체 선택됨' : '클릭해 교체'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Confirm / Keep Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {stageStep >= 4 ? (
            <>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => {
                  battleSound.powerUp();
                  onComplete(buildFinalTeam());
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-amber-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-sm shadow-[0_0_26px_rgba(34,211,238,0.45)] cursor-pointer transition-all"
              >
                {alreadyHasKeldeo
                  ? '성검사 공명 확인하고 계속하기'
                  : freeSlots > 0
                    ? `✨ ${event.keldeo.nm} 파티에 영입하기`
                    : selectedReplaceSlot !== null
                      ? `✨ ${currentParty[selectedReplaceSlot].nm} → ${event.keldeo.nm} 영입하기`
                      : '교체할 슬롯을 선택하세요'}
              </button>
              {!alreadyHasKeldeo && (
                <button
                  type="button"
                  onClick={() => {
                    battleSound.click();
                    onComplete([...currentParty]);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  기존 파티 유지하고 계속하기
                </button>
              )}
            </>
          ) : (
            <div className="text-xs text-cyan-200 font-bold animate-pulse">
              ✨ 별빛이 모여 케르디오가 모습을 드러내고 있습니다...
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Split Black Curtain + Giant Horizontal Sword Slash Overlay */}
      {stageStep <= 1 && (
        <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
          {/* Upper Black Half */}
          <div
            className={`absolute inset-x-0 top-0 h-1/2 bg-black ${
              stageStep === 1 ? 'keldeo-split-top border-b-2 border-cyan-300/80 shadow-[0_6px_30px_rgba(34,211,238,0.75)]' : ''
            }`}
          />
          {/* Lower Black Half */}
          <div
            className={`absolute inset-x-0 bottom-0 h-1/2 bg-black ${
              stageStep === 1 ? 'keldeo-split-bottom border-t-2 border-cyan-300/80 shadow-[0_-6px_30px_rgba(34,211,238,0.75)]' : ''
            }`}
          />

          {/* Giant Horizontal Sword Slash + Expanding Horizontal Energy Waves from the Cut Seam */}
          {stageStep === 0 && (
            <>
              <div
                className="keldeo-slash-line absolute left-0 right-0 top-1/2 h-[14px] bg-gradient-to-r from-cyan-400 via-white to-sky-300 shadow-[0_0_26px_rgba(255,255,255,1),0_0_52px_rgba(56,189,248,0.95)]"
              />
              <div
                className="keldeo-slash-line absolute left-0 right-0 top-1/2 h-[42px] bg-gradient-to-r from-transparent via-cyan-300/65 to-transparent blur-md"
              />
              <div
                className="keldeo-slash-glint absolute top-1/2 -translate-y-1/2 w-24 h-24 rounded-full bg-white/90 blur-lg"
              />
              {cutWaveActive && (
                <>
                  <div
                    className="keldeo-cut-wave-core absolute left-0 right-0 top-1/2 h-[22px] bg-gradient-to-r from-cyan-400/20 via-amber-200/90 to-cyan-400/20 blur-[2px] shadow-[0_0_38px_rgba(56,189,248,0.95)]"
                  />
                  <div
                    className="keldeo-cut-wave-up absolute left-0 right-0 top-1/2 h-[18px] bg-gradient-to-r from-sky-500/35 via-cyan-200 to-sky-500/35 shadow-[0_0_34px_rgba(34,211,238,0.9)]"
                  />
                  <div
                    className="keldeo-cut-wave-down absolute left-0 right-0 top-1/2 h-[18px] bg-gradient-to-r from-sky-500/35 via-cyan-200 to-sky-500/35 shadow-[0_0_34px_rgba(34,211,238,0.9)]"
                  />
                  <div
                    className="keldeo-cut-wave-up absolute left-0 right-0 top-1/2 h-[6px] bg-gradient-to-r from-transparent via-amber-200 to-transparent"
                    style={{ animationDelay: '0.14s' }}
                  />
                  <div
                    className="keldeo-cut-wave-down absolute left-0 right-0 top-1/2 h-[6px] bg-gradient-to-r from-transparent via-amber-200 to-transparent"
                    style={{ animationDelay: '0.14s' }}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
