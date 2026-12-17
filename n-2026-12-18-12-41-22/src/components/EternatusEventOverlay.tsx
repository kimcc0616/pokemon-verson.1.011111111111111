import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';
import { ETERNATUS_ID, TC, getCanonicalSpeciesId } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

export interface EternatusEventData {
  zacian: Pokemon;
  zamazenta: Pokemon;
  eternatus: Pokemon;
}

interface EternatusEventOverlayProps {
  event: EternatusEventData;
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
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(244,63,94,0.55)] ${className}`}
    />
  );
};

const CALAMITY_PILLARS = [
  { left: '4%', w: '10px', delay: '0.02s', dur: '0.72s', tone: 'crimson' },
  { left: '9%', w: '16px', delay: '0.18s', dur: '0.68s', tone: 'violet' },
  { left: '15%', w: '24px', delay: '0.08s', dur: '0.76s', tone: 'crimson' },
  { left: '21%', w: '12px', delay: '0.28s', dur: '0.64s', tone: 'magenta' },
  { left: '27%', w: '28px', delay: '0.04s', dur: '0.8s', tone: 'crimson' },
  { left: '33%', w: '18px', delay: '0.22s', dur: '0.7s', tone: 'violet' },
  { left: '39%', w: '22px', delay: '0.12s', dur: '0.74s', tone: 'magenta' },
  { left: '45%', w: '32px', delay: '0.0s', dur: '0.82s', tone: 'crimson' },
  { left: '50%', w: '38px', delay: '0.14s', dur: '0.78s', tone: 'crimson' },
  { left: '55%', w: '26px', delay: '0.06s', dur: '0.72s', tone: 'violet' },
  { left: '61%', w: '20px', delay: '0.25s', dur: '0.69s', tone: 'magenta' },
  { left: '67%', w: '30px', delay: '0.1s', dur: '0.77s', tone: 'crimson' },
  { left: '73%', w: '14px', delay: '0.32s', dur: '0.66s', tone: 'violet' },
  { left: '79%', w: '24px', delay: '0.05s', dur: '0.75s', tone: 'crimson' },
  { left: '85%', w: '18px', delay: '0.2s', dur: '0.71s', tone: 'magenta' },
  { left: '91%', w: '14px', delay: '0.11s', dur: '0.68s', tone: 'crimson' },
  { left: '96%', w: '10px', delay: '0.27s', dur: '0.65s', tone: 'violet' },
] as const;

export const EternatusEventOverlay: React.FC<EternatusEventOverlayProps> = ({
  event,
  currentParty,
  ownerLabel,
  onComplete,
}) => {
  // Phase 0: Zacian & Zamazenta resonate as Darkest Day fissures crack the ground
  // Phase 1: Countless Calamity Pillar Beams erupt violently from the ground
  // Phase 2: Eternatus emerges from the abyssal crimson-violet pillar tempest
  // Phase 3: Interactive party recruitment ready
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  const alreadyHasEternatus = useMemo(
    () => currentParty.some((m) => getCanonicalSpeciesId(m.id) === ETERNATUS_ID),
    [currentParty]
  );

  const freeSlots = Math.max(0, 6 - currentParty.length);
  const needsReplacement = !alreadyHasEternatus && freeSlots === 0;

  const replaceableIndices = useMemo(() => {
    const indices: number[] = [];
    currentParty.forEach((m, idx) => {
      const cid = getCanonicalSpeciesId(m.id);
      if (cid !== 888 && cid !== 889 && cid !== ETERNATUS_ID) {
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
    battleSound.powerUp();

    const t1 = window.setTimeout(() => {
      setPhase(1);
      battleSound.playGimmickSfx('EMAX');
      battleSound.hit(2, true);
    }, 1050);

    let t2Sub = 0;
    const t2 = window.setTimeout(() => {
      setPhase(2);
      battleSound.playMegaSpeciesCry(ETERNATUS_ID);
      battleSound.shinySparkle();
      t2Sub = window.setTimeout(() => battleSound.uiMenu('GIMMICK', true), 280);
    }, 2900);

    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.powerUp();
    }, 4150);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t2Sub);
      window.clearTimeout(t3);
    };
  }, []);

  const buildFinalTeam = (): Pokemon[] => {
    if (alreadyHasEternatus) return [...currentParty];
    const nextTeam = [...currentParty];
    if (nextTeam.length < 6) {
      nextTeam.push(event.eternatus);
      return nextTeam;
    }
    if (selectedReplaceSlot !== null && selectedReplaceSlot >= 0 && selectedReplaceSlot < nextTeam.length) {
      nextTeam[selectedReplaceSlot] = event.eternatus;
    }
    return nextTeam;
  };

  const titleText =
    phase === 0
      ? '자시안과 자마젠타의 검과 방패가 블랙나이트에 공명한다!'
      : phase === 1
        ? '대지가 갈라지며 무수한 재앙의 기둥빔이 솟구친다!!'
        : '재앙의 빛기둥 속에서 초전설 「무한다이노」가 강림했다!';

  const subText =
    phase === 0
      ? '가라르의 두 영웅이 모여 잠들어 있던 무한의 재앙 코어가 깨어나고 있습니다.'
      : phase === 1
        ? '땅속 깊은 균열에서 시공간을 찢는 진홍빛 다이맥스 기둥이 연쇄 폭발합니다!'
        : alreadyHasEternatus
          ? '이미 무한다이노가 파티에 합류해 있습니다!'
          : needsReplacement
            ? '무한다이노 영입을 위해 교체할 파티 포켓몬 1마리를 선택하세요.'
            : '뽑기에서는 얻을 수 없는 초전설 무한다이노를 파티 빈 슬롯에 바로 영입할 수 있습니다!';

  const canConfirm = phase >= 3 && (!needsReplacement || selectedReplaceSlot !== null);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#090211]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="가라르 영웅 공명 무한다이노 영입 이벤트"
    >
      {/* Background Darkest Day apocalypse: Extinction · Shattered World · Dragon Energy */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`absolute left-[18%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-rose-600/32 scale-125'
              : phase >= 1
                ? 'bg-red-600/36 scale-115'
                : 'bg-sky-500/18 scale-90'
          }`}
        />
        <div
          className={`absolute right-[18%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-purple-600/34 scale-125'
              : phase >= 1
                ? 'bg-fuchsia-600/36 scale-115'
                : 'bg-rose-500/18 scale-90'
          }`}
        />
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-65">
          <defs>
            <radialGradient id="eternatusVortexSky" cx="50%" cy="34%" r="65%">
              <stop offset="0%" stopColor="rgba(225,29,72,0.34)" />
              <stop offset="48%" stopColor="rgba(126,34,206,0.22)" />
              <stop offset="100%" stopColor="rgba(9,2,17,0.96)" />
            </radialGradient>
            <linearGradient id="dragonStreamGrad" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(225,29,72,0.68)" />
              <stop offset="55%" stopColor="rgba(168,85,247,0.45)" />
              <stop offset="100%" stopColor="rgba(244,63,94,0)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#eternatusVortexSky)" />
          {/* Darkest Day Swirling Sky Vortex Rings */}
          <ellipse cx="600" cy="210" rx="520" ry="125" fill="none" stroke="rgba(244,63,94,0.36)" strokeWidth="3" strokeDasharray="24 14" />
          <ellipse cx="600" cy="210" rx="390" ry="88" fill="none" stroke="rgba(168,85,247,0.42)" strokeWidth="2.5" />
          <ellipse cx="600" cy="210" rx="250" ry="54" fill="none" stroke="rgba(251,113,133,0.48)" strokeWidth="2" strokeDasharray="12 10" />
          {/* Rising Draconic Energy Streams & Crystal Shards */}
          <path d="M120,720 Q165,490 210,270 Q180,490 165,720 Z" fill="url(#dragonStreamGrad)" />
          <path d="M295,720 Q340,515 315,310 Q365,515 335,720 Z" fill="url(#dragonStreamGrad)" />
          <path d="M870,720 Q845,515 885,310 Q895,515 910,720 Z" fill="url(#dragonStreamGrad)" />
          <path d="M1040,720 Q1005,490 985,270 Q1050,490 1085,720 Z" fill="url(#dragonStreamGrad)" />
          {/* Floating Dynamax Crystal Shards */}
          {[
            [185, 195, 16],
            [260, 415, 12],
            [950, 185, 18],
            [1025, 390, 14],
            [420, 115, 11],
            [795, 120, 12],
          ].map(([cx, cy, s], idx) => (
            <polygon
              key={idx}
              points={`${cx},${cy - s} ${cx + s * 0.65},${cy} ${cx},${cy + s * 1.1} ${cx - s * 0.65},${cy}`}
              fill={idx % 2 === 0 ? 'rgba(244,63,94,0.68)' : 'rgba(168,85,247,0.68)'}
              stroke="rgba(255,228,230,0.65)"
              strokeWidth="1.2"
            />
          ))}
          {/* Shattered Apocalypse Horizon & Glowing Cracks */}
          <path d="M0,620 L110,550 L215,595 L340,535 L470,612 L600,565 L735,618 L865,532 L985,595 L1105,548 L1200,622 L1200,720 L0,720 Z" fill="rgba(16,4,26,0.94)" />
          <polyline points="120,665 245,628 330,652 465,615 595,648 730,618 880,652 1030,624 1140,662" fill="none" stroke="rgba(244,63,94,0.65)" strokeWidth="2.5" />
        </svg>
        <div
          className="leg-rays absolute w-[1040px] h-[1040px] opacity-42"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 20deg, rgba(244,63,94,0.5) 25deg 42deg, transparent 46deg 105deg, rgba(168,85,247,0.48) 110deg 128deg, transparent 132deg 205deg, rgba(225,29,72,0.5) 210deg 228deg, transparent 232deg 300deg, rgba(192,132,252,0.45) 305deg 325deg, transparent 330deg 360deg)',
          }}
        />
        <div className="recruit-ring-rev absolute w-[500px] h-[500px] rounded-full border-2 border-dashed border-rose-400/40" />
        <div className="recruit-beam absolute left-1/2 bottom-0 w-48 h-[78vh] bg-gradient-to-t from-rose-600/45 via-purple-500/20 to-transparent blur-md" />
      </div>

      <div className="recruit-aura-pulse relative z-10 w-full max-w-[820px] my-auto rounded-2xl border-2 border-rose-400/85 bg-[#11051d]/96 p-5 sm:p-6 text-center shadow-[0_0_95px_rgba(225,29,72,0.45)] overflow-hidden">
        {phase === 1 && (
          <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30 opacity-70" />
        )}

        {/* Top Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-sky-500/25 via-rose-600/30 to-purple-500/25 border border-rose-300/65 text-rose-100 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-rose-300" />
          {ownerLabel
            ? `${ownerLabel} · 블랙나이트 재앙 공명`
            : '가라르 영웅 공명 · DARKEST DAY'}
        </div>

        <h2 className="text-lg sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_12px_rgba(244,63,94,0.45)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Hero Duo Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 max-w-[420px] mx-auto">
          {[event.zacian, event.zamazenta].map((mon) => (
            <div
              key={mon.id}
              className={`rounded-xl border-2 p-2.5 flex flex-col items-center transition-all duration-500 ${
                phase >= 1
                  ? 'border-rose-400/80 bg-rose-950/30 shadow-[0_0_24px_rgba(244,63,94,0.34)]'
                  : 'border-indigo-400/65 bg-slate-900/85'
              }`}
            >
              <EventMonSprite mon={mon} size={62} />
              <span className="text-xs font-black text-white mt-0.5">
                {mon.shiny ? '✨ ' : ''}
                {mon.nm}
              </span>
            </div>
          ))}
        </div>

        {/* Center Stage: Countless Calamity Pillars Erupting from Ground -> Eternatus Reveal */}
        {phase < 2 ? (
          <div className="relative mt-4 min-h-[228px] rounded-2xl border-2 border-rose-500/80 bg-[#14041d] overflow-hidden flex flex-col items-center justify-center p-5 shadow-[0_0_42px_rgba(225,29,72,0.36)]">
            {/* Ground Calamity Fissure + Shooting Pillars */}
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                phase >= 1 ? 'opacity-100' : 'opacity-35'
              }`}
              aria-hidden="true"
            >
              <div className="calamity-ground-fissure" />
              {phase >= 1 &&
                CALAMITY_PILLARS.map((pl, idx) => (
                  <span
                    key={idx}
                    className={`calamity-ground-pillar tone-${pl.tone}`}
                    style={{
                      left: pl.left,
                      width: pl.w,
                      animationDelay: pl.delay,
                      animationDuration: pl.dur,
                    }}
                  />
                ))}
            </div>

            <div className="relative z-10 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-950/90 border border-rose-300/75 text-xs font-black text-rose-200 mb-3 shadow-[0_0_16px_rgba(244,63,94,0.45)]">
                <Flame className="w-3.5 h-3.5 text-rose-300" />
                {phase === 1 ? '블랙나이트 · 재앙 기둥빔 폭주!' : '가라르 대지 균열 개시'}
              </div>
              <div className="text-sm sm:text-base font-black text-rose-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] animate-pulse">
                {phase === 1
                  ? '💥 땅에서 솟구치는 무수한 재앙의 빛기둥이 하늘을 뚫는다!!'
                  : '검과 방패의 공명이 땅속의 거대한 힘을 깨우고 있습니다...'}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative mt-4 min-h-[228px] rounded-2xl border-2 border-purple-400/85 bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.22),rgba(225,29,72,0.14),rgba(13,4,24,0.98))] overflow-hidden flex flex-col items-center justify-center p-5 shadow-[0_0_42px_rgba(168,85,247,0.38)]">
            <div className="calamity-ground-fissure opacity-60" aria-hidden="true" />
            <div className="relative z-10 flex flex-col items-center eternatus-reveal-emerge">
              <div className="inline-block px-3 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white text-[11px] font-black mb-1.5 shadow-[0_0_14px_rgba(244,63,94,0.5)]">
                무한 코어 초전설 · 무한다이맥스 가능
              </div>
              <EventMonSprite mon={event.eternatus} size={108} />
              <div className="text-xl font-black text-rose-100 mt-1 drop-shadow-[0_2px_10px_rgba(168,85,247,0.55)]">
                {event.eternatus.shiny ? '✨ ' : ''}
                {event.eternatus.nm}
              </div>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                {event.eternatus.tp.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: TC[t] }}
                  >
                    {t}
                  </span>
                ))}
                <span className="text-xs font-num font-black text-emerald-300 ml-1">
                  HP {event.eternatus.maxHp}
                </span>
              </div>
              <div className="text-[11px] font-bold text-purple-200 mt-1">
                전용기: <span className="text-rose-200 font-black">다이맥스포</span> → 무한다이맥스 시{' '}
                <span className="text-fuchsia-200 font-black">무한다이빔</span>
              </div>
              <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                {event.eternatus.mv.map((mv) => (
                  <span
                    key={mv.name}
                    className="px-2 py-0.5 rounded bg-slate-950/85 border border-rose-400/50 text-[10px] font-bold text-rose-100"
                  >
                    {mv.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Party Replacement Slot Picker (when party is full) */}
        {phase >= 3 && needsReplacement && (
          <div className="mt-4 rounded-xl border border-rose-400/45 bg-slate-950/75 p-3 text-left">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-rose-200">
                영입 교체 슬롯 선택 (1마리 선택)
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                자시안 · 자마젠타는 공명 유지를 위해 고정
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {currentParty.map((mon, idx) => {
                const cid = getCanonicalSpeciesId(mon.id);
                const isLockedMember = cid === 888 || cid === 889 || cid === ETERNATUS_ID;
                const isSelected = selectedReplaceSlot === idx;
                return (
                  <button
                    key={`${mon.id}-${idx}`}
                    type="button"
                    disabled={isLockedMember}
                    onClick={() => {
                      battleSound.click();
                      setSelectedReplaceSlot(idx);
                    }}
                    className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition-all ${
                      isLockedMember
                        ? 'border-slate-800 bg-slate-900/50 opacity-55 cursor-not-allowed'
                        : isSelected
                          ? 'border-rose-400 bg-rose-950/55 shadow-[0_0_14px_rgba(244,63,94,0.4)] cursor-pointer'
                          : 'border-slate-700 bg-slate-900/80 hover:border-rose-300/60 cursor-pointer'
                    }`}
                  >
                    <EventMonSprite mon={mon} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-white truncate">{mon.nm}</div>
                      <div className="text-[10px] font-bold text-slate-400">
                        {isLockedMember ? '영웅 고정' : isSelected ? '✓ 교체 대상' : `HP ${mon.maxHp}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Confirm / Skip Actions */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              battleSound.uiMenu('CONFIRM');
              onComplete(buildFinalTeam());
            }}
            className="flex-1 py-3 rounded-xl border-2 border-rose-300 bg-[linear-gradient(90deg,#e11d48,#9333ea,#4f46e5)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_24px_rgba(225,29,72,0.42)]"
          >
            {phase < 3
              ? '재앙의 기둥빔 해방 중...'
              : alreadyHasEternatus
                ? '✨ 블랙나이트 각성 확인!'
                : '🌌 무한다이노 파티에 영입하기!'}
          </button>
          {phase >= 3 && !alreadyHasEternatus && (
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                onComplete([...currentParty]);
              }}
              className="sm:w-auto px-4 py-3 rounded-xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
            >
              영입 없이 유지
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
