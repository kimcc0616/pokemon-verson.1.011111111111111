import React, { useEffect, useMemo, useState } from 'react';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';
import { Sparkles } from 'lucide-react';
import { TC } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';

export interface ArceusCreationEventData {
  existingTrio: Pokemon[];
  addedThird: Pokemon;
  originTrio: Pokemon[];
  removedOthers: Pokemon[];
  arceus: Pokemon;
}

interface ArceusCreationOverlayProps {
  event: ArceusCreationEventData;
  ownerLabel?: string;
  onComplete: () => void;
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
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(255,255,255,0.45)] ${className}`}
    />
  );
};

const ARCEUS_SPARKLES = [
  { x: '8%', y: '18%', delay: '0s', size: 12 },
  { x: '88%', y: '16%', delay: '0.35s', size: 14 },
  { x: '14%', y: '80%', delay: '0.7s', size: 11 },
  { x: '86%', y: '78%', delay: '1.05s', size: 13 },
  { x: '50%', y: '-4%', delay: '0.2s', size: 15 },
  { x: '50%', y: '96%', delay: '0.85s', size: 12 },
  { x: '-2%', y: '50%', delay: '0.5s', size: 12 },
  { x: '96%', y: '48%', delay: '1.2s', size: 13 },
];

export const ArceusCreationOverlay: React.FC<ArceusCreationOverlayProps> = ({
  event,
  ownerLabel,
  onComplete,
}) => {
  // Phase 0: 3rd Creation Trio arrives
  // Phase 1: Other non-trio Pokemon vanish into light
  // Phase 2: Golden celestial star slowly descends toward the Creation Trio
  // Phase 3: Star flashes brightly, then Creation Trio awakens to Origin Form & Arceus arrives
  // Phase 4: Ready to continue
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [starShining, setStarShining] = useState(false);

  useEffect(() => {
    battleSound.powerUp();

    const t1 = window.setTimeout(() => {
      setPhase(1);
      battleSound.uiMenu('GIMMICK', true);
    }, 1450);

    const t2 = window.setTimeout(() => {
      setPhase(2);
      setStarShining(false);
    }, 2850);

    const tStarFlash = window.setTimeout(() => {
      setStarShining(true);
      battleSound.shinySparkle();
    }, 4550);

    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.playGimmickSfx('MEGA', 493);
      battleSound.shinySparkle();
    }, 5350);

    const t4 = window.setTimeout(() => {
      setPhase(4);
      battleSound.powerUp();
    }, 6850);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tStarFlash);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, []);

  const titleText =
    phase === 0
      ? `시공의 삼신이 공명한다! ${event.addedThird.nm} 자동 합류!`
      : phase === 1
        ? '나머지 포켓몬이 창세의 빛 속으로 사라진다...'
        : phase === 2
          ? starShining
            ? '창세의 별빛이 눈부시게 작열하며 오리진의 힘이 깨어난다!'
            : '하늘에서 창세의 별이 시공의 삼신 위로 천천히 내려온다...'
          : '시공의 삼신이 오리진폼으로 각성하고, 아르세우스가 강림했다!';

  const subText =
    phase === 0
      ? '디아루가 · 펄기아 · 기라티나의 기운이 하나가 되려 합니다.'
      : phase === 1
        ? '신화의 계약을 위해 삼신을 제외한 모든 포켓몬이 시공 너머로 물러납니다.'
        : phase === 2
          ? starShining
            ? '눈부신 빛과 함께 디아루가 · 펄기아 · 기라티나가 진정한 모습을 드러냅니다!'
            : '별의 광휘가 삼신의 몸을 감싸며 각성을 준비하고 있습니다.'
          : `시공의 삼신이 오리진폼으로 각성하고, 창조신 아르세우스 (HP ${event.arceus.maxHp})가 합류했습니다!`;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#03050c]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="창조신 아르세우스 강림 연출"
    >
      {/* Background divine aura: Realm of the Gods · Hall of Origin */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`w-[580px] h-[580px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 3 || starShining
              ? 'bg-amber-300/30 scale-125'
              : phase === 2
                ? 'bg-yellow-300/22 scale-110'
                : phase === 1
                  ? 'bg-cyan-400/20 scale-105'
                  : 'bg-indigo-500/22 scale-95'
          }`}
        />
        {/* Rotating Sacred Wheel of Creation & Hall of Origin Monolith Pillars */}
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-55">
          <defs>
            <radialGradient id="arceusSkyCore" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="rgba(250,204,21,0.28)" />
              <stop offset="45%" stopColor="rgba(56,189,248,0.12)" />
              <stop offset="100%" stopColor="rgba(3,5,12,0.92)" />
            </radialGradient>
            <linearGradient id="hallPillarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(254,240,138,0.48)" />
              <stop offset="45%" stopColor="rgba(148,163,184,0.25)" />
              <stop offset="100%" stopColor="rgba(15,23,42,0.05)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#arceusSkyCore)" />
          {/* Ancient Floating Hall of Origin Pillars */}
          {[90, 210, 955, 1075].map((px, idx) => (
            <g key={px}>
              <rect x={px} y={idx % 2 === 0 ? 70 : 120} width="34" height="580" fill="url(#hallPillarGrad)" />
              <rect x={px - 8} y={idx % 2 === 0 ? 64 : 114} width="50" height="14" rx="2" fill="rgba(253,224,71,0.42)" />
              <line x1={px + 17} y1={idx % 2 === 0 ? 85 : 135} x2={px + 17} y2="620" stroke="rgba(253,224,71,0.3)" strokeWidth="2" strokeDasharray="8 14" />
            </g>
          ))}
          {/* Sacred Wheel of Creation Concentric Rings */}
          <g transform="translate(600 350)">
            <circle r="315" fill="none" stroke="rgba(253,224,71,0.32)" strokeWidth="2" strokeDasharray="16 10" />
            <circle r="265" fill="none" stroke="rgba(224,242,254,0.24)" strokeWidth="1.5" />
            <circle r="210" fill="none" stroke="rgba(250,204,21,0.28)" strokeWidth="2.5" />
            {Array.from({ length: 12 }).map((_, i) => {
              const ang = (i / 12) * Math.PI * 2;
              return (
                <line
                  key={i}
                  x1={Math.cos(ang) * 210}
                  y1={Math.sin(ang) * 210}
                  x2={Math.cos(ang) * 315}
                  y2={Math.sin(ang) * 315}
                  stroke="rgba(253,224,71,0.34)"
                  strokeWidth="2"
                />
              );
            })}
          </g>
          {/* Floating Astral Creation Staircase Silhouette */}
          <polygon points="440,720 485,610 715,610 760,720" fill="rgba(250,204,21,0.09)" stroke="rgba(253,224,71,0.25)" strokeWidth="1.5" />
          <line x1="468" y1="646" x2="732" y2="646" stroke="rgba(253,224,71,0.25)" strokeWidth="1.5" />
          <line x1="454" y1="682" x2="746" y2="682" stroke="rgba(253,224,71,0.25)" strokeWidth="1.5" />
        </svg>
        <div
          className="leg-rays absolute w-[960px] h-[960px] opacity-52"
          style={{
            background:
              phase >= 3 || starShining
                ? 'conic-gradient(from 0deg, transparent 0deg 18deg, rgba(250,204,21,0.56) 22deg 34deg, transparent 38deg 65deg, rgba(255,255,255,0.52) 70deg 84deg, transparent 88deg 180deg, rgba(250,204,21,0.52) 184deg 196deg, transparent 200deg 360deg)'
                : 'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(56,189,248,0.48) 26deg 36deg, transparent 40deg 180deg, rgba(168,85,247,0.46) 186deg 198deg, transparent 202deg 360deg)',
          }}
        />
        <div className="recruit-ring-rev absolute w-[520px] h-[520px] rounded-full border-2 border-dashed border-amber-300/45" />
        <div className="recruit-beam absolute left-1/2 bottom-0 w-52 h-[82vh] bg-gradient-to-t from-amber-400/40 via-yellow-200/18 to-transparent blur-md" />
      </div>

      <div className="recruit-aura-pulse relative z-10 w-full max-w-[780px] rounded-2xl border-2 border-amber-200/85 bg-[#0d1324]/95 p-5 sm:p-6 text-center shadow-[0_0_100px_rgba(250,204,21,0.42)] overflow-hidden">
        {/* Flash overlay right before Origin transformation */}
        {phase === 2 && starShining && (
          <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30" />
        )}

        {/* Top Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-300/60 text-amber-200 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          {ownerLabel ? `${ownerLabel} · 창세의 공명 이벤트` : '창세의 공명 이벤트 · MYTHIC RESONANCE'}
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Creation Trio Row */}
        <div className="relative mt-5 grid grid-cols-3 gap-3 max-w-[560px] mx-auto pt-4">
          {phase >= 3
            ? event.originTrio.map((mon) => (
                <div
                  key={`origin-${mon.id}`}
                  className="relative rounded-xl border-2 border-amber-300 bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.24),rgba(15,23,42,0.88))] p-2.5 flex flex-col items-center shadow-[0_0_28px_rgba(250,204,21,0.38)] transition-all duration-700"
                >
                  <span className="px-2 py-[1px] rounded-full bg-amber-400 text-slate-950 text-[9px] font-black mb-1">
                    ✨ 오리진폼 각성!
                  </span>
                  <EventMonSprite mon={mon} size={74} />
                  <span className="text-xs font-black text-amber-200 mt-1">
                    {mon.shiny ? '✨ ' : ''}
                    {mon.nm}
                  </span>
                </div>
              ))
            : (
              <>
                {event.existingTrio.map((mon, idx) => (
                  <div
                    key={mon.id}
                    className={`relative rounded-xl border-2 p-2.5 flex flex-col items-center transition-all duration-500 ${
                      phase === 2 && starShining
                        ? 'border-amber-200 bg-amber-500/25 shadow-[0_0_36px_rgba(254,240,138,0.85)]'
                        : 'border-cyan-400/70 bg-cyan-950/35 shadow-[0_0_20px_rgba(34,211,238,0.22)]'
                    }`}
                  >
                    <span className="text-[10px] font-black text-cyan-200 mb-1">보유 삼신</span>
                    <EventMonSprite mon={mon} size={74} />
                    <span className="text-xs font-black text-white mt-1">
                      {mon.shiny ? '✨ ' : ''}
                      {mon.nm}
                    </span>

                    {phase === 2 && (
                      <div
                        className="arceus-star-drop pointer-events-none"
                        style={{ animationDelay: `${idx * 120}ms` }}
                        aria-hidden="true"
                      >
                        <div className={`arceus-star-core ${starShining ? 'shining' : ''}`}>✦</div>
                      </div>
                    )}
                  </div>
                ))}

                <div
                  className={`relative rounded-xl border-2 p-2.5 flex flex-col items-center transition-all duration-700 ${
                    phase === 2 && starShining
                      ? 'border-amber-200 bg-amber-500/25 shadow-[0_0_36px_rgba(254,240,138,0.85)]'
                      : phase >= 0
                        ? 'border-fuchsia-400 bg-fuchsia-950/40 scale-100 opacity-100 shadow-[0_0_28px_rgba(232,121,249,0.45)]'
                        : 'scale-50 opacity-0'
                  }`}
                >
                  <span className="px-2 py-[1px] rounded-full bg-fuchsia-500 text-white text-[9px] font-black mb-1">
                    자동 추가!
                  </span>
                  <EventMonSprite mon={event.addedThird} size={74} />
                  <span className="text-xs font-black text-white mt-1">
                    {event.addedThird.shiny ? '✨ ' : ''}
                    {event.addedThird.nm}
                  </span>

                  {phase === 2 && (
                    <div
                      className="arceus-star-drop pointer-events-none"
                      style={{ animationDelay: '240ms' }}
                      aria-hidden="true"
                    >
                      <div className={`arceus-star-core ${starShining ? 'shining' : ''}`}>✦</div>
                    </div>
                  )}
                </div>
              </>
            )}
        </div>

        {/* Vanishing Non-Trio Pokemon Section */}
        {event.removedOthers.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-700/70 bg-slate-950/60 px-3 py-2.5">
            <div className="text-[11px] font-bold text-slate-400 mb-2">
              {phase >= 1
                ? '파티에서 사라진 포켓몬'
                : '공명 직전 파티 대기 중인 나머지 포켓몬'}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {event.removedOthers.map((mon, idx) => (
                <div
                  key={`${mon.id}-${idx}`}
                  className={`flex flex-col items-center px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 transition-all duration-1000 ${
                    phase >= 1
                      ? 'opacity-15 scale-75 grayscale blur-[1px]'
                      : 'opacity-100 scale-100'
                  }`}
                >
                  <EventMonSprite mon={mon} size={42} />
                  <span className="text-[10px] font-bold text-slate-300 mt-0.5 line-through decoration-rose-400/70">
                    {mon.nm}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Arceus Descent Showcase (Static scale sprite + radiant surrounding light effects) */}
        <div
          className={`mt-5 rounded-2xl border-2 p-4 transition-all duration-700 ${
            phase >= 3
              ? 'border-amber-300 bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.22),rgba(15,23,42,0.9))] opacity-100 translate-y-0 shadow-[0_0_40px_rgba(250,204,21,0.45)]'
              : 'border-slate-800 bg-slate-900/40 opacity-35 translate-y-3'
          }`}
        >
          {phase >= 3 ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-5">
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                {/* Soft radiant backdrop */}
                <div className="arceus-halo-glow" aria-hidden="true" />
                {/* Rotating golden divine rays */}
                <div className="arceus-halo-rays" aria-hidden="true" />
                {/* Dual shimmering sacred rings */}
                <div className="arceus-sacred-ring" aria-hidden="true" />
                <div className="arceus-sacred-ring-inner" aria-hidden="true" />
                {/* Orbiting star sparkles around Arceus */}
                {ARCEUS_SPARKLES.map((sp, i) => (
                  <span
                    key={i}
                    className="arceus-light-sparkle pointer-events-none"
                    style={{
                      left: sp.x,
                      top: sp.y,
                      animationDelay: sp.delay,
                      fontSize: `${sp.size}px`,
                    }}
                    aria-hidden="true"
                  >
                    ✦
                  </span>
                ))}
                {/* Steady Arceus sprite (NO shrinking/growing scale pulse!) */}
                <div className="relative z-10 w-28 h-28 rounded-full border-2 border-amber-200/85 bg-amber-300/10 flex items-center justify-center shadow-[0_0_26px_rgba(250,204,21,0.55)]">
                  <EventMonSprite mon={event.arceus} size={96} />
                </div>
              </div>

              <div className="text-center sm:text-left">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                  창조신 강림 · 파티 합류
                </div>
                <div className="text-xl font-black text-white mt-1">
                  {event.arceus.shiny ? '✨ ' : ''}
                  {event.arceus.nm}
                </div>
                <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-1">
                  {event.arceus.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-xs font-num font-black text-emerald-300 ml-1">
                    HP {event.arceus.maxHp} (+150 강화!)
                  </span>
                </div>
                <div className="flex flex-wrap justify-center sm:justify-start gap-1 mt-1.5">
                  {event.arceus.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-2 py-0.5 rounded bg-slate-900/90 border border-amber-400/40 text-[10px] font-bold text-amber-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-5 text-sm font-black text-amber-200/70 animate-pulse">
              ✨ 창세의 별빛이 모이고 있습니다...
            </div>
          )}
        </div>

        {/* Continue Button */}
        <div className="mt-5">
          <button
            type="button"
            disabled={phase < 4}
            onClick={() => {
              battleSound.uiMenu('CONFIRM');
              onComplete();
            }}
            className="w-full py-3 rounded-xl border-2 border-amber-300 bg-[linear-gradient(90deg,#d97706,#f59e0b)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_20px_rgba(250,204,21,0.35)]"
          >
            {phase >= 4
              ? '✨ 오리진폼 삼신 · 아르세우스 파티로 계속하기!'
              : '창조신 강림 연출 진행 중...'}
          </button>
        </div>
      </div>
    </div>
  );
};
