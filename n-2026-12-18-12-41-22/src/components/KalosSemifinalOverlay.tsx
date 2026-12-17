import React, { useEffect, useState } from 'react';
import { AlertTriangle, Lock, ShieldCheck, Sparkles, Swords } from 'lucide-react';
import { battleSound } from '../utils/sound';
import { TrainerSprite } from './TrainerSprite';

interface KalosSemifinalOverlayProps {
  onStartBattle: () => void;
}

type OverlayPhase = 'warning' | 'puzzle' | 'reveal';

interface SteelBlock {
  idx: number;
  row: number;
  col: number;
  enterDir: 'left' | 'right' | 'top' | 'bottom';
  delay: number;
}

// Systematic concentric/wave-ordered 4x6 armored steel puzzle plates:
// Outer perimeter corners lock first, snapping inward symmetrically row-by-row to seal the center core.
const STEEL_PUZZLE_BLOCKS: SteelBlock[] = Array.from({ length: 24 }, (_, idx) => {
  const row = Math.floor(idx / 6);
  const col = idx % 6;
  const distFromCenterX = Math.abs(col - 2.5);
  const distFromCenterY = Math.abs(row - 1.5);
  const waveRing = Math.round((3.5 - distFromCenterX) * 2 + (2 - distFromCenterY) * 2);
  const enterDir: SteelBlock['enterDir'] =
    col < 2 ? 'left' : col > 3 ? 'right' : row < 2 ? 'top' : 'bottom';
  return {
    idx,
    row,
    col,
    enterDir,
    delay: 260 + waveRing * 95,
  };
});

export const KalosSemifinalOverlay: React.FC<KalosSemifinalOverlayProps> = ({
  onStartBattle,
}) => {
  const [phase, setPhase] = useState<OverlayPhase>('warning');
  const [warningSec, setWarningSec] = useState<number>(3);
  const [outerDoorClosed, setOuterDoorClosed] = useState(false);
  const [innerBulkheadClosed, setInnerBulkheadClosed] = useState(false);
  const [puzzleLocked, setPuzzleLocked] = useState(false);
  const [vaultSealed, setVaultSealed] = useState(false);

  useEffect(() => {
    battleSound.warningSiren();

    const s2 = window.setTimeout(() => setWarningSec(2), 1000);
    const s1 = window.setTimeout(() => setWarningSec(1), 2000);

    // 3.0s Warning Phase -> Multi-layer Steel Blast Door & Systematic Puzzle Lock Phase
    const tPuzzle = window.setTimeout(() => {
      setPhase('puzzle');
      battleSound.steelShutterLock();
    }, 3000);

    const tOuter = window.setTimeout(() => setOuterDoorClosed(true), 3050);
    const tInner = window.setTimeout(() => setInnerBulkheadClosed(true), 3360);
    const tBlocks = window.setTimeout(() => setPuzzleLocked(true), 3520);
    const tSeal = window.setTimeout(() => setVaultSealed(true), 4320);
    const tReveal = window.setTimeout(() => setPhase('reveal'), 4750);

    return () => {
      window.clearTimeout(s2);
      window.clearTimeout(s1);
      window.clearTimeout(tPuzzle);
      window.clearTimeout(tOuter);
      window.clearTimeout(tInner);
      window.clearTimeout(tBlocks);
      window.clearTimeout(tSeal);
      window.clearTimeout(tReveal);
    };
  }, []);

  const getInitialOffset = (dir: SteelBlock['enterDir']) => {
    switch (dir) {
      case 'left':
        return 'translate3d(-135%, 0px, 0px) scale(0.92)';
      case 'right':
        return 'translate3d(135%, 0px, 0px) scale(0.92)';
      case 'top':
        return 'translate3d(0px, -135%, 0px) scale(0.92)';
      case 'bottom':
        return 'translate3d(0px, 135%, 0px) scale(0.92)';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/94 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="칼로스리그 준결승 이벤트"
    >
      {/* 3-Second Warning Alert Phase */}
      {phase === 'warning' && (
        <div className="w-full max-w-[690px] rounded-2xl border-2 border-red-500 bg-gradient-to-b from-red-950/95 via-slate-950 to-red-950/95 p-6 sm:p-10 text-center shadow-[0_0_85px_rgba(239,68,68,0.68)] relative overflow-hidden">
          <div className="kalos-warning-stripes" aria-hidden="true" />
          <div className="relative z-10 flex flex-col items-center gap-3.5">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-24 h-24 rounded-full border-2 border-red-400/60 animate-ping" />
              <div className="w-16 h-16 rounded-2xl bg-red-600/30 border-2 border-red-400 flex items-center justify-center animate-pulse shadow-[0_0_32px_rgba(248,113,113,0.85)]">
                <AlertTriangle className="w-9 h-9 text-red-300" />
              </div>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-red-950/90 border border-red-400/70 text-[11px] sm:text-xs font-black tracking-[0.28em] text-red-200 uppercase">
              <span>WARNING · SECURITY LOCKDOWN</span>
              <span className="font-num text-amber-300">T-{warningSec}s</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight drop-shadow-[0_3px_12px_rgba(239,68,68,0.9)]">
              경고! 미르시티 스타디움 긴급 봉쇄 발동
            </h2>
            <p className="text-sm sm:text-base font-bold text-amber-200/95">
              칼로스리그 준결승을 알리는 거대한 물과 유대의 파동이 스타디움에 울려 퍼집니다...
            </p>
            <div className="w-full max-w-[360px] h-2.5 rounded-full bg-slate-900/90 border border-red-400/50 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-red-500 transition-[width] duration-1000 ease-linear"
                style={{ width: `${(warningSec / 3) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Multi-Layered Steel Blast Doors + Systematic Steel Puzzle + Semifinal Reveal */}
      {phase !== 'warning' && (
        <div className="relative w-full max-w-[790px] min-h-[450px] sm:min-h-[490px] rounded-2xl border-2 border-slate-400/80 bg-slate-950 shadow-[0_28px_90px_rgba(0,0,0,0.96)] overflow-hidden flex items-center justify-center p-4 sm:p-7">
          {/* Layer 1: Outer Left & Right Heavy Hydraulic Steel Blast Doors */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/2 z-[1] bg-gradient-to-r from-slate-900 via-slate-800 to-slate-700 border-r-4 border-slate-300/60 shadow-[inset_-12px_0_26px_rgba(2,6,23,0.85)] transition-transform duration-300 ease-out"
            style={{
              transform: outerDoorClosed ? 'translateX(0%)' : 'translateX(-105%)',
            }}
          >
            <div className="absolute inset-y-0 right-2 w-2 bg-gradient-to-b from-amber-400/50 via-slate-400/30 to-amber-400/50" />
            <div className="absolute top-1/2 right-4 -translate-y-1/2 w-10 h-20 rounded border-2 border-slate-400/50 bg-slate-900/70" />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-1/2 z-[1] bg-gradient-to-l from-slate-900 via-slate-800 to-slate-700 border-l-4 border-slate-300/60 shadow-[inset_12px_0_26px_rgba(2,6,23,0.85)] transition-transform duration-300 ease-out"
            style={{
              transform: outerDoorClosed ? 'translateX(0%)' : 'translateX(105%)',
            }}
          >
            <div className="absolute inset-y-0 left-2 w-2 bg-gradient-to-b from-amber-400/50 via-slate-400/30 to-amber-400/50" />
            <div className="absolute top-1/2 left-4 -translate-y-1/2 w-10 h-20 rounded border-2 border-slate-400/50 bg-slate-900/70" />
          </div>

          {/* Layer 2: Top & Bottom Heavy Interlocking Steel Bulkhead Shutters */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[18%] z-[2] bg-gradient-to-b from-slate-950 via-slate-800 to-slate-700 border-b-2 border-cyan-300/45 shadow-lg transition-transform duration-300 ease-out"
            style={{
              transform: innerBulkheadClosed ? 'translateY(0%)' : 'translateY(-110%)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[18%] z-[2] bg-gradient-to-t from-slate-950 via-slate-800 to-slate-700 border-t-2 border-cyan-300/45 shadow-lg transition-transform duration-300 ease-out"
            style={{
              transform: innerBulkheadClosed ? 'translateY(0%)' : 'translateY(110%)',
            }}
          />

          {/* Layer 3: Systematic 4x6 Precision Interlocking Armored Steel Puzzle Matrix */}
          <div
            className="absolute inset-0 z-[3] grid grid-cols-6 grid-rows-4 gap-[2px] p-1.5 pointer-events-none"
            aria-hidden="true"
          >
            {STEEL_PUZZLE_BLOCKS.map((block) => (
              <div
                key={block.idx}
                className="relative rounded-[4px] border border-slate-300/40 bg-gradient-to-br from-slate-700 via-slate-800 to-slate-950 shadow-[inset_0_1px_1px_rgba(255,255,255,0.32),inset_0_-3px_8px_rgba(2,6,23,0.9)]"
                style={{
                  transform: puzzleLocked
                    ? 'translate3d(0px, 0px, 0px) scale(1)'
                    : getInitialOffset(block.enterDir),
                  opacity: puzzleLocked ? 1 : 0.05,
                  transition: `transform 360ms cubic-bezier(0.16, 1, 0.3, 1) ${block.delay}ms, opacity 220ms ease ${block.delay}ms`,
                }}
              >
                <div className="absolute inset-[3px] rounded-[2px] border border-cyan-300/18" />
                <div className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-300/55" />
                <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-300/55" />
                <div className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-slate-300/55" />
                <div className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-300/55" />
              </div>
            ))}
          </div>

          {/* Layer 4: Central Steel Iris Lock Seal Flash */}
          {phase === 'puzzle' && (
            <div
              className={`relative z-[4] flex flex-col items-center justify-center transition-all duration-300 ${
                vaultSealed ? 'scale-110 opacity-100' : 'scale-90 opacity-80'
              }`}
            >
              <div
                className={`w-28 h-28 rounded-full border-4 flex items-center justify-center shadow-[0_0_45px_rgba(34,211,238,0.55)] transition-colors duration-300 ${
                  vaultSealed
                    ? 'border-cyan-300 bg-cyan-950/90 text-cyan-200'
                    : 'border-slate-300/70 bg-slate-900/90 text-slate-200'
                }`}
              >
                <Lock className={`w-11 h-11 ${vaultSealed ? 'animate-bounce' : 'animate-pulse'}`} />
              </div>
              <div className="mt-3 px-3.5 py-1 rounded bg-slate-900/95 border border-cyan-400/60 text-xs font-black tracking-[0.22em] text-cyan-200 uppercase">
                {vaultSealed ? 'STEEL SEAL LOCKED · GATE UNLOCKING' : 'ARMOR SHUTTERS INTERLOCKING...'}
              </div>
            </div>
          )}

          {/* Layer 5: Semifinal Arena & Sawyer Reveal */}
          <div
            className={`relative z-[10] w-full flex flex-col items-center text-center transition-all duration-500 ${
              phase === 'reveal'
                ? 'opacity-100 scale-100 translate-y-0'
                : 'opacity-0 scale-95 translate-y-3 pointer-events-none hidden'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-md bg-emerald-950/90 border border-emerald-400/70 text-emerald-200 text-[11px] sm:text-xs font-black tracking-[0.2em] mb-2 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              KALOS LEAGUE · LUMIOSE STADIUM
            </div>

            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-cyan-100 to-emerald-300 drop-shadow-[0_4px_16px_rgba(16,185,129,0.55)]">
              칼로스리그 준결승
            </h2>

            <div className="mt-4 w-full max-w-[650px] rounded-xl border border-slate-400/55 bg-slate-950/90 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
              <div className="relative shrink-0 w-[132px] h-[146px] sm:w-[148px] sm:h-[164px] rounded-xl border-2 border-emerald-400/75 bg-gradient-to-b from-emerald-950/90 via-slate-900 to-slate-950 flex items-end justify-center overflow-hidden shadow-[0_0_26px_rgba(16,185,129,0.35)] p-1.5">
                <TrainerSprite
                  stage="SAWYER"
                  className="w-full h-full"
                />
                <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-300/60 text-[10px] font-black text-emerald-200">
                  메가링
                </div>
              </div>

              <div className="flex-1 text-left space-y-2.5">
                <div>
                  <div className="text-[11px] font-black text-emerald-300 tracking-wider">
                    SEMIFINAL OPPONENT · 트레이너 승태
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-white">
                    승태와의 운명의 준결승!
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-300 font-medium leading-relaxed mt-1">
                    &ldquo;철저히 분석한 전략과 메가나무킹의 힘으로 지우 씨를 넘어서겠어요!&rdquo;
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] sm:text-xs">
                  <div className="rounded-lg bg-sky-950/70 border border-sky-400/40 px-2.5 py-2">
                    <div className="font-black text-sky-300 mb-0.5">내 임시 편성 파티</div>
                    <div className="text-slate-100 font-bold">파이어로 · 피카츄 · 개굴닌자</div>
                  </div>
                  <div className="rounded-lg bg-emerald-950/70 border border-emerald-400/40 px-2.5 py-2">
                    <div className="font-black text-emerald-300 mb-0.5">승태 엔트리</div>
                    <div className="text-slate-100 font-bold">킬가르도 · 보만다 · 나루림 · 나무킹</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>전원 지우의 부름 버프 · 승리 시 유대변화 개굴닌자 각성/영입 · 소원의별 3개</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartBattle}
              className="mt-5 px-7 py-3 rounded-xl border-2 border-cyan-300/85 bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 hover:brightness-110 text-white font-black text-sm sm:text-base flex items-center gap-2.5 cursor-pointer shadow-[0_0_28px_rgba(34,211,238,0.5)] transition-transform active:scale-[0.98]"
            >
              <Swords className="w-5 h-5" />
              <span>배틀 시작하기</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
