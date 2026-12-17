import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Swords, X } from 'lucide-react';
import { STAGES } from '../data/pokemonData';
import type { StageId } from '../types/battle';
import { ScarecrowSvg } from './PokemonSprite';
import { TrainerSprite } from './TrainerSprite';

interface TrainerSelectModalProps {
  currentStage: StageId;
  onSelectStage: (stage: StageId) => void;
  onBackToMenu?: () => void;
  onClose: () => void;
}

const SLIDE_STAGES: StageId[] = [
  'GREEN',
  'RED',
  'KORRINA',
  'SAWYER',
  'CYNTHIA',
  'STEVEN',
  'KUKUI',
  'N',
  'GIOVANNI',
  'LYSANDRE',
  'DUMMY',
];

const ACCENT_THEME: Record<
  StageId,
  { border: string; glow: string; bg: string; badge: string; btn: string }
> = {
  GREEN: {
    border: 'border-emerald-400/80',
    glow: 'shadow-[0_14px_40px_rgba(16,185,129,0.28)]',
    bg: 'from-emerald-950/85 via-[#132036] to-[#0d1424]',
    badge: 'text-emerald-300',
    btn: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/60',
  },
  RED: {
    border: 'border-red-400/80',
    glow: 'shadow-[0_14px_40px_rgba(239,68,68,0.28)]',
    bg: 'from-red-950/85 via-[#221426] to-[#0d1424]',
    badge: 'text-red-300',
    btn: 'bg-red-600 hover:bg-red-500 border-red-300/60',
  },
  KORRINA: {
    border: 'border-orange-400/80',
    glow: 'shadow-[0_14px_40px_rgba(249,115,22,0.28)]',
    bg: 'from-orange-950/85 via-[#1c1a32] to-[#0d1424]',
    badge: 'text-orange-300',
    btn: 'bg-orange-600 hover:bg-orange-500 border-orange-300/60',
  },
  SAWYER: {
    border: 'border-emerald-400/85',
    glow: 'shadow-[0_14px_40px_rgba(16,185,129,0.32)]',
    bg: 'from-emerald-950/85 via-[#0f2436] to-[#0d1424]',
    badge: 'text-emerald-300',
    btn: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/60',
  },
  CYNTHIA: {
    border: 'border-amber-300/80',
    glow: 'shadow-[0_14px_40px_rgba(251,191,36,0.28)]',
    bg: 'from-amber-950/75 via-[#211c33] to-[#0d1424]',
    badge: 'text-amber-300',
    btn: 'bg-amber-600 hover:bg-amber-500 border-amber-300/60',
  },
  STEVEN: {
    border: 'border-cyan-300/80',
    glow: 'shadow-[0_14px_40px_rgba(103,232,249,0.28)]',
    bg: 'from-slate-900/90 via-[#12263a] to-[#0d1424]',
    badge: 'text-cyan-300',
    btn: 'bg-cyan-700 hover:bg-cyan-600 border-cyan-300/60',
  },
  KUKUI: {
    border: 'border-cyan-400/80',
    glow: 'shadow-[0_14px_40px_rgba(34,211,238,0.28)]',
    bg: 'from-cyan-950/80 via-[#10263a] to-[#0d1424]',
    badge: 'text-cyan-300',
    btn: 'bg-cyan-600 hover:bg-cyan-500 border-cyan-300/60',
  },
  N: {
    border: 'border-teal-400/80',
    glow: 'shadow-[0_14px_40px_rgba(45,212,191,0.28)]',
    bg: 'from-teal-950/80 via-[#132234] to-[#0d1424]',
    badge: 'text-teal-300',
    btn: 'bg-teal-600 hover:bg-teal-500 border-teal-300/60',
  },
  GIOVANNI: {
    border: 'border-rose-400/80',
    glow: 'shadow-[0_14px_40px_rgba(244,63,94,0.3)]',
    bg: 'from-rose-950/85 via-[#231325] to-[#0d1424]',
    badge: 'text-rose-300',
    btn: 'bg-rose-600 hover:bg-rose-500 border-rose-300/60',
  },
  LYSANDRE: {
    border: 'border-orange-400/85',
    glow: 'shadow-[0_14px_40px_rgba(249,115,22,0.3)]',
    bg: 'from-orange-950/85 via-[#28151d] to-[#0d1424]',
    badge: 'text-orange-300',
    btn: 'bg-orange-600 hover:bg-orange-500 border-orange-300/60',
  },
  DUMMY: {
    border: 'border-yellow-400/80',
    glow: 'shadow-[0_14px_40px_rgba(234,179,8,0.28)]',
    bg: 'from-[#262b14] via-[#182217] to-[#0d1424]',
    badge: 'text-yellow-300',
    btn: 'bg-amber-600 hover:bg-amber-500 border-yellow-300/60',
  },
};

export const TrainerSelectModal: React.FC<TrainerSelectModalProps> = ({
  currentStage,
  onSelectStage,
  onBackToMenu,
  onClose,
}) => {
  const initialIndex = Math.max(0, SLIDE_STAGES.indexOf(currentStage));
  const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragDeltaRef = useRef<number>(0);
  const movedDuringDragRef = useRef<boolean>(false);
  const wheelCooldownRef = useRef<number>(0);

  const clampIndex = useCallback(
    (idx: number) => Math.max(0, Math.min(SLIDE_STAGES.length - 1, idx)),
    []
  );

  const goTo = useCallback(
    (idx: number) => {
      setActiveIndex(clampIndex(idx));
      setDragOffsetPx(0);
    },
    [clampIndex]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex((prev) => clampIndex(prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((prev) => clampIndex(prev + 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onSelectStage(SLIDE_STAGES[activeIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, clampIndex, onClose, onSelectStage]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drags starting directly on action buttons
    if ((e.target as HTMLElement).closest('button[data-no-drag="true"]')) return;
    dragStartXRef.current = e.clientX;
    dragDeltaRef.current = 0;
    movedDuringDragRef.current = false;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture fallback
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragDeltaRef.current = dx;
    if (Math.abs(dx) > 8) movedDuringDragRef.current = true;
    // Resist past edges
    const atStart = activeIndex === 0 && dx > 0;
    const atEnd = activeIndex === SLIDE_STAGES.length - 1 && dx < 0;
    setDragOffsetPx(atStart || atEnd ? dx * 0.28 : dx);
  };

  const finishDrag = () => {
    if (dragStartXRef.current === null) return;
    const dx = dragDeltaRef.current;
    const threshold = 48;
    if (dx <= -threshold && activeIndex < SLIDE_STAGES.length - 1) {
      setActiveIndex((prev) => clampIndex(prev + 1));
    } else if (dx >= threshold && activeIndex > 0) {
      setActiveIndex((prev) => clampIndex(prev - 1));
    }
    dragStartXRef.current = null;
    dragDeltaRef.current = 0;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) < 16) return;
    const now = Date.now();
    if (now - wheelCooldownRef.current < 210) return;
    wheelCooldownRef.current = now;
    if (primaryDelta > 0) {
      goTo(activeIndex + 1);
    } else {
      goTo(activeIndex - 1);
    }
  };

  const selectedStage = SLIDE_STAGES[activeIndex];
  const selectedMeta = STAGES[selectedStage];
  const selectedTheme = ACCENT_THEME[selectedStage];
  const isDummySelected = selectedStage === 'DUMMY';

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/82 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="트레이너 선택"
    >
      <div
        className="w-full max-w-[740px] bg-[#0e1526] border-2 border-slate-600/80 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#151e34] border-b border-slate-700/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToMenu && (
              <button
                type="button"
                onClick={onBackToMenu}
                aria-label="메뉴로 돌아가기"
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                트레이너 선택
              </h2>
              <p className="text-xs text-slate-400 font-medium truncate">
                좌우로 슬라이드(드래그/스와이프)해서 상대를 고른 뒤 배틀을 시작하세요
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Slide Carousel Viewport */}
        <div
          className="relative py-5 sm:py-7 px-2 overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12)_0%,rgba(11,17,32,0.95)_70%)]"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onWheel={handleWheel}
        >
          {/* Left / Right Subtle Slide Controls */}
          <button
            type="button"
            data-no-drag="true"
            onClick={() => goTo(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="이전 트레이너"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-xl bg-slate-900/85 hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed text-white border border-slate-600/80 items-center justify-center cursor-pointer transition-all shadow-lg"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            data-no-drag="true"
            onClick={() => goTo(activeIndex + 1)}
            disabled={activeIndex === SLIDE_STAGES.length - 1}
            aria-label="다음 트레이너"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-xl bg-slate-900/85 hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed text-white border border-slate-600/80 items-center justify-center cursor-pointer transition-all shadow-lg"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Horizontal Slide Track */}
          <div className="relative h-[290px] sm:h-[325px] flex items-center justify-center">
            {SLIDE_STAGES.map((st, idx) => {
              const meta = STAGES[st];
              const theme = ACCENT_THEME[st];
              const offsetIndex = idx - activeIndex;
              const dragShiftRatio = dragOffsetPx / 250;
              const effectiveOffset = offsetIndex + dragShiftRatio;
              const absOffset = Math.abs(effectiveOffset);

              // Hide cards too far away
              if (absOffset > 2.4) return null;

              const scale = Math.max(0.76, 1 - absOffset * 0.14);
              const opacity = Math.max(0.28, 1 - absOffset * 0.42);
              const translateXPercent = effectiveOffset * 76;
              const zIndex = 20 - Math.round(absOffset * 5);
              const isActive = idx === activeIndex;
              const isDummy = st === 'DUMMY';
              const isCurrentBattle = st === currentStage;

              return (
                <div
                  key={st}
                  onClick={() => {
                    if (movedDuringDragRef.current) return;
                    if (!isActive) {
                      goTo(idx);
                    } else {
                      onSelectStage(st);
                    }
                  }}
                  style={{
                    transform: `translateX(${translateXPercent}%) scale(${scale})`,
                    opacity,
                    zIndex,
                    transition: isDragging
                      ? 'none'
                      : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease',
                  }}
                  className={`absolute w-[258px] sm:w-[320px] rounded-2xl border-2 bg-gradient-to-b ${theme.bg} ${theme.border} ${
                    isActive ? `${theme.glow} cursor-pointer` : 'cursor-pointer brightness-75'
                  } p-4 sm:p-5 flex flex-col items-center text-center select-none`}
                >
                  <div className="w-full flex items-center justify-between text-[11px] font-bold mb-2">
                    <span className={`${theme.badge} font-num`}>
                      {isDummy ? 'FREE TRAINING' : `#${idx + 1} · ${meta.location}`}
                    </span>
                    {isCurrentBattle && (
                      <span className="px-2 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-sky-200 font-black">
                        현재 상대
                      </span>
                    )}
                  </div>

                  <div className="w-[126px] h-[132px] sm:w-[144px] sm:h-[150px] rounded-xl bg-slate-950/75 border border-slate-700/80 flex items-center justify-center overflow-hidden mb-3 shadow-inner">
                    {isDummy ? (
                      <ScarecrowSvg className="w-[104px] h-[112px] sm:w-[120px] sm:h-[128px] pointer-events-none" />
                    ) : (
                      <TrainerSprite
                        stage={st}
                        className="w-[116px] h-[126px] sm:w-[132px] sm:h-[142px] pointer-events-none"
                      />
                    )}
                  </div>

                  <div className="text-lg sm:text-xl font-black text-white tracking-tight">
                    {isDummy ? '더미와 싸우기' : meta.trainerName}
                  </div>
                  <div className="text-xs sm:text-[13px] text-slate-300/90 mt-1 line-clamp-2 min-h-[34px]">
                    {isDummy
                      ? '쓰러지지 않는 불멸 허수아비 상대로 기술과 시너지를 테스트합니다'
                      : `선봉 ${meta.leadName} · 스테이지 ${idx + 1}`}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Slide Dots */}
          <div className="mt-3 flex items-center justify-center gap-2">
            {SLIDE_STAGES.map((st, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={st}
                  type="button"
                  data-no-drag="true"
                  onClick={() => goTo(idx)}
                  aria-label={`${st} 슬라이드로 이동`}
                  className={`h-2 rounded-sm transition-all cursor-pointer ${
                    active
                      ? 'w-7 bg-sky-400'
                      : 'w-2.5 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#131b30] border-t border-slate-700/80 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className={`text-[11px] font-bold ${selectedTheme.badge}`}>
              {isDummySelected ? '자유 훈련 모드' : `STAGE ${activeIndex + 1} / ${SLIDE_STAGES.length - 1}`}
            </div>
            <div className="text-sm sm:text-base font-black text-white truncate">
              {isDummySelected ? '더미와 싸우기' : `${selectedMeta.trainerName} · ${selectedMeta.location}`}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectStage(selectedStage)}
            className={`px-4 sm:px-6 py-2.5 rounded-xl border text-white font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shrink-0 transition-all shadow-lg ${selectedTheme.btn}`}
          >
            <Swords className="w-4 h-4" />
            <span>{isDummySelected ? '훈련 입장' : '배틀 시작'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
