import React from 'react';
import { battleSound } from '../utils/sound';

interface MewtwoMegaModalProps {
  onSelect: (form: 'X' | 'Y') => void;
  onCancel: () => void;
}

export const MewtwoMegaModal: React.FC<MewtwoMegaModalProps> = ({
  onSelect,
  onCancel,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mewtwo-mega-modal-title"
    >
      <div className="w-full max-w-[600px] bg-[#13192b] border-[3px] border-purple-400/80 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="px-5 py-4 bg-[linear-gradient(90deg,#1e1b4b,#4c1d95,#3b0764)] border-b-2 border-purple-400/40 text-center">
          <div className="text-xs font-black tracking-[0.2em] text-purple-200 uppercase">
            Mega Evolution X · Y
          </div>
          <h2 id="mewtwo-mega-modal-title" className="text-xl font-black text-white mt-0.5">
            🧬 뮤츠 메가진화 선택
          </h2>
          <p className="text-xs text-slate-200 mt-1">
            메가뮤츠 X 또는 메가뮤츠 Y 중 원하는 폼으로 메가진화할 수 있습니다!
          </p>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Mega Mewtwo X */}
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onSelect('X');
            }}
            className="group relative rounded-xl border-2 border-indigo-400/85 bg-[linear-gradient(160deg,#171a42,#12172c)] hover:border-indigo-300 hover:shadow-[0_0_24px_rgba(99,102,241,0.5)] p-3.5 text-left transition-all flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/60">
                  뮤츠나이트 X
                </span>
                <span className="text-[11px] font-bold text-indigo-300">
                  에스퍼 · 격투
                </span>
              </div>

              <div className="flex items-center gap-3 my-2">
                <img
                  src="https://play.pokemonshowdown.com/sprites/gen5ani/mewtwo-megax.gif"
                  alt="메가뮤츠 X"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain [image-rendering:pixelated] drop-shadow-[0_0_14px_rgba(99,102,241,0.65)]"
                />
                <div className="min-w-0">
                  <div className="text-base font-black text-white">메가뮤츠 X</div>
                  <div className="text-[11px] text-indigo-300 font-bold mt-0.5">
                    공격 190 · 방어 100 · 스피드 130
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-200">
              <div>
                💪 <span className="text-indigo-200 font-black">격투 타입 추가</span> ·{' '}
                <span className="text-amber-300 font-black">인파이트 자속화!</span>
              </div>
              <div className="text-indigo-200/90 font-semibold">
                ✨ 특성: 불굴의마음 (풀죽으면 스피드 1단계 상승)
              </div>
            </div>
          </button>

          {/* Mega Mewtwo Y */}
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onSelect('Y');
            }}
            className="group relative rounded-xl border-2 border-fuchsia-400/85 bg-[linear-gradient(160deg,#3b0764,#171330)] hover:border-fuchsia-300 hover:shadow-[0_0_24px_rgba(232,121,249,0.5)] p-3.5 text-left transition-all flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/60">
                  뮤츠나이트 Y
                </span>
                <span className="text-[11px] font-bold text-fuchsia-300">
                  에스퍼
                </span>
              </div>

              <div className="flex items-center gap-3 my-2">
                <img
                  src="https://play.pokemonshowdown.com/sprites/gen5ani/mewtwo-megay.gif"
                  alt="메가뮤츠 Y"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain [image-rendering:pixelated] drop-shadow-[0_0_14px_rgba(232,121,249,0.65)]"
                />
                <div className="min-w-0">
                  <div className="text-base font-black text-white">메가뮤츠 Y</div>
                  <div className="text-[11px] text-fuchsia-300 font-bold mt-0.5">
                    특수공격 194 · 스피드 140 · 특방 120
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-200">
              <div>
                ⚡ <span className="text-fuchsia-200 font-black">초고속 · 초고화력</span> ·{' '}
                <span className="text-sky-300 font-black">사이코브레이크 극대화!</span>
              </div>
              <div className="text-fuchsia-200/90 font-semibold">
                ✨ 특성: 불면 (수면 상태이상 완전 면역)
              </div>
            </div>
          </button>
        </div>

        <div className="px-5 pb-4 flex justify-end">
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onCancel();
            }}
            className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
};
