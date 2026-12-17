import React, { useEffect, useState } from 'react';
import type { LegendaryGroup } from '../types/battle';
import { battleSound } from '../utils/sound';

interface LegendaryEncounterOverlayProps {
  group: LegendaryGroup;
  isHighTier: boolean;
  onComplete: () => void;
}

const PORTAL_MOTES = [
  { left: '12%', bottom: '12%', delay: '0s', mx: '-18px', size: 14 },
  { left: '22%', bottom: '20%', delay: '0.4s', mx: '24px', size: 11 },
  { left: '34%', bottom: '10%', delay: '0.8s', mx: '-14px', size: 16 },
  { left: '48%', bottom: '8%', delay: '0.2s', mx: '16px', size: 13 },
  { left: '62%', bottom: '14%', delay: '0.6s', mx: '-22px', size: 15 },
  { left: '74%', bottom: '18%', delay: '1.1s', mx: '20px', size: 12 },
  { left: '86%', bottom: '10%', delay: '0.5s', mx: '-16px', size: 15 },
  { left: '28%', bottom: '26%', delay: '1.3s', mx: '22px', size: 11 },
  { left: '70%', bottom: '24%', delay: '0.9s', mx: '-24px', size: 13 },
];

export const LegendaryEncounterOverlay: React.FC<LegendaryEncounterOverlayProps> = ({
  group,
  isHighTier,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'portal' | 'flash' | 'reveal'>('portal');

  useEffect(() => {
    setPhase('portal');
    battleSound.powerUp();
    const t1 = setTimeout(() => {
      setPhase('flash');
      battleSound.shinySparkle();
      battleSound.hit(1, true);
    }, 800);
    const t2 = setTimeout(() => {
      setPhase('reveal');
      battleSound.uiMenu('GIMMICK', true);
    }, 1150);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [group]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/94 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      {/* Multi-layered cosmic portal radial aura */}
      <div
        className={`pointer-events-none absolute w-[680px] h-[680px] rounded-full blur-3xl transition-all duration-700 ${
          isHighTier
            ? 'bg-[radial-gradient(circle,rgba(250,204,21,0.34),rgba(168,85,247,0.28),transparent_72%)]'
            : 'bg-[radial-gradient(circle,rgba(56,189,248,0.32),rgba(99,102,241,0.26),transparent_72%)]'
        } ${phase === 'reveal' ? 'scale-125 opacity-100' : 'scale-95 opacity-80'}`}
      />

      {/* Rotating cosmic light rays */}
      <div
        className="leg-rays absolute w-[1080px] h-[1080px] opacity-60 pointer-events-none"
        style={{
          background: isHighTier
            ? 'conic-gradient(from 0deg, transparent 0deg 16deg, rgba(250,204,21,0.52) 20deg 34deg, transparent 38deg 65deg, rgba(168,85,247,0.5) 70deg 86deg, transparent 90deg 130deg, rgba(56,189,248,0.5) 135deg 152deg, transparent 156deg 205deg, rgba(250,204,21,0.48) 210deg 228deg, transparent 232deg 285deg, rgba(236,72,153,0.48) 290deg 310deg, transparent 315deg 360deg)'
            : 'conic-gradient(from 0deg, transparent 0deg 20deg, rgba(56,189,248,0.5) 25deg 44deg, transparent 48deg 95deg, rgba(250,204,21,0.46) 100deg 120deg, transparent 125deg 195deg, rgba(56,189,248,0.5) 200deg 220deg, transparent 225deg 295deg, rgba(129,140,248,0.48) 300deg 320deg, transparent 325deg 360deg)',
        }}
      />

      {/* Counter-rotating outer prism ring */}
      <div
        className={`recruit-ring-rev pointer-events-none absolute w-[420px] h-[420px] rounded-full border-2 border-dashed ${
          isHighTier ? 'border-amber-300/45' : 'border-sky-300/45'
        }`}
      />
      <div
        className={`leg-rays pointer-events-none absolute w-[540px] h-[540px] rounded-full border ${
          isHighTier ? 'border-fuchsia-400/35' : 'border-indigo-400/35'
        }`}
      />

      {/* Ascending vertical prism beams */}
      <div
        className={`recruit-beam pointer-events-none absolute left-1/2 bottom-0 w-36 h-[78vh] blur-md ${
          isHighTier
            ? 'bg-gradient-to-t from-amber-400/45 via-fuchsia-400/20 to-transparent'
            : 'bg-gradient-to-t from-sky-400/45 via-indigo-400/20 to-transparent'
        }`}
      />

      {/* Floating cosmic motes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {PORTAL_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="recruit-mote absolute select-none"
            style={
              {
                left: m.left,
                bottom: m.bottom,
                animationDelay: m.delay,
                fontSize: `${m.size}px`,
                color: isHighTier
                  ? idx % 2 === 0
                    ? '#fde047'
                    : '#f0abfc'
                  : idx % 2 === 0
                    ? '#7dd3fc'
                    : '#fef08a',
                textShadow: '0 0 12px currentColor',
                '--mx': m.mx,
              } as React.CSSProperties
            }
          >
            ✦
          </span>
        ))}
      </div>

      {/* Expanding shockwave rings */}
      <div
        className={`leg-burst absolute w-52 h-52 rounded-full border-4 ${
          isHighTier ? 'border-amber-300' : 'border-sky-300'
        } pointer-events-none`}
      />
      <div
        className={`leg-burst absolute w-52 h-52 rounded-full border-4 ${
          isHighTier ? 'border-fuchsia-400' : 'border-yellow-300'
        } pointer-events-none`}
        style={{ animationDelay: '0.38s' }}
      />
      <div
        className={`leg-burst absolute w-52 h-52 rounded-full border-4 ${
          isHighTier ? 'border-cyan-300' : 'border-indigo-300'
        } pointer-events-none`}
        style={{ animationDelay: '0.76s' }}
      />

      {/* White flash burst */}
      <div
        className={`absolute inset-0 bg-white pointer-events-none transition-opacity duration-300 ${
          phase === 'flash' ? 'opacity-90' : 'opacity-0'
        }`}
      />

      {/* Center portal emblem & text */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl">
        <div
          className={`leg-pulse recruit-aura-pulse w-32 h-32 rounded-full flex items-center justify-center border-4 mb-6 ${
            isHighTier
              ? 'border-amber-200 bg-[radial-gradient(circle,#fef08a,#a855f7_55%,#1e1b4b)] shadow-[0_0_75px_rgba(250,204,21,0.75)]'
              : 'border-sky-200 bg-[radial-gradient(circle,#e0f2fe,#38bdf8_55%,#0f172a)] shadow-[0_0_70px_rgba(56,189,248,0.72)]'
          }`}
        >
          <span className="text-5xl drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]">
            {isHighTier ? '👑' : '✨'}
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-xs sm:text-sm font-black tracking-[0.18em] mb-3 ${
            isHighTier
              ? 'bg-amber-500/20 border-amber-300/75 text-amber-200 shadow-[0_0_20px_rgba(250,204,21,0.35)]'
              : 'bg-sky-500/20 border-sky-300/75 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.35)]'
          }`}
        >
          {isHighTier ? 'ULTRA LEGENDARY ENCOUNTER' : 'LEGENDARY ENCOUNTER'}
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)] transition-all duration-300">
          {phase === 'portal'
            ? '하늘과 시공이 일렁이며 찬란한 빛이 쏟아진다!'
            : '전설의 포켓몬이 눈부신 광채와 함께 나타났다!'}
        </h2>

        <p
          className={`mt-2.5 text-sm text-slate-200 font-semibold transition-opacity duration-300 ${
            phase === 'reveal' ? 'opacity-100' : 'opacity-75'
          }`}
        >
          {phase === 'reveal'
            ? '아래 버튼을 눌러 어떤 전설의 포켓몬이 나타났는지 확인하세요!'
            : '전설의 포켓몬이 시공 너머에서 모습을 드러내려 하고 있습니다...'}
        </p>

        <button
          type="button"
          onClick={() => {
            battleSound.uiMenu('CONFIRM');
            onComplete();
          }}
          disabled={phase !== 'reveal'}
          className={`mt-7 px-8 py-3.5 rounded-xl border-2 text-base font-black tracking-wide transition-all duration-300 cursor-pointer ${
            phase === 'reveal'
              ? isHighTier
                ? 'opacity-100 translate-y-0 border-amber-200 bg-[linear-gradient(90deg,#d97706,#9333ea,#ec4899)] text-white shadow-[0_0_36px_rgba(250,204,21,0.72)] hover:scale-105 hover:brightness-110 active:scale-95'
                : 'opacity-100 translate-y-0 border-sky-200 bg-[linear-gradient(90deg,#0284c7,#4f46e5,#06b6d4)] text-white shadow-[0_0_34px_rgba(56,189,248,0.68)] hover:scale-105 hover:brightness-110 active:scale-95'
              : 'opacity-0 translate-y-3 pointer-events-none border-transparent'
          }`}
        >
          ✨ 전설의 포켓몬 만나기
        </button>
      </div>
    </div>
  );
};
