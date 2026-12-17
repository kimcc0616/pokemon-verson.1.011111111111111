import React from 'react';
import { battleSound } from '../utils/sound';

interface FusionModalProps {
  hasReshiram: boolean;
  hasZekrom: boolean;
  onSelect: (partner: 'RESHIRAM' | 'ZEKROM') => void;
  onCancel: () => void;
}

export const FusionModal: React.FC<FusionModalProps> = ({
  hasReshiram,
  hasZekrom,
  onSelect,
  onCancel,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fusion-modal-title"
    >
      <div className="w-full max-w-[600px] bg-[#13192b] border-[3px] border-cyan-400/80 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="px-5 py-4 bg-[linear-gradient(90deg,#082f49,#1e1b4b,#3f1111)] border-b-2 border-cyan-500/40 text-center">
          <div className="text-xs font-black tracking-[0.2em] text-cyan-300 uppercase">
            DNA Splicers · 유전자쐐기
          </div>
          <h2 id="fusion-modal-title" className="text-xl font-black text-white mt-0.5">
            🧬 큐레무 합체 대상 선택
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            선택한 레시라무 또는 제크로무가 큐레무와 하나가 되어 이번 배틀에서 진정한 힘을 해방합니다!
          </p>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Reshiram -> White Kyurem */}
          <button
            type="button"
            disabled={!hasReshiram}
            onClick={() => {
              battleSound.click();
              onSelect('RESHIRAM');
            }}
            className={`group relative rounded-xl border-2 p-3.5 text-left transition-all flex flex-col justify-between ${
              hasReshiram
                ? 'border-orange-400/80 bg-[linear-gradient(160deg,#2a0f08,#171e36)] hover:border-orange-300 hover:shadow-[0_0_24px_rgba(249,115,22,0.45)] cursor-pointer'
                : 'border-slate-700 bg-slate-900/60 opacity-45 cursor-not-allowed'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-200 border border-orange-400/50">
                  레시라무 합체
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    hasReshiram ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {hasReshiram ? '합체 가능' : '파티에 없음'}
                </span>
              </div>

              <div className="flex items-center gap-3 my-2">
                <img
                  src="https://play.pokemonshowdown.com/sprites/gen5ani/kyurem-white.gif"
                  alt="화이트큐레무"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain [image-rendering:pixelated] drop-shadow-[0_0_14px_rgba(249,115,22,0.6)]"
                />
                <div className="min-w-0">
                  <div className="text-base font-black text-white">화이트큐레무</div>
                  <div className="text-[11px] text-orange-300 font-bold mt-0.5">
                    HP +120 · 특수공격 170 · 화염의 진실
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-200">
              <div>
                ❄️ <span className="text-slate-400">얼어붙은 세계</span> →{' '}
                <span className="text-orange-300 font-black">🔥 콜드플레어 (140·화상)</span>
              </div>
              <div className="text-orange-200/90 font-semibold">
                ✨ 모든 기술에 무수한 화염 · 얼음결정 이펙트 추가! (레시라무 합류)
              </div>
            </div>
          </button>

          {/* Zekrom -> Black Kyurem */}
          <button
            type="button"
            disabled={!hasZekrom}
            onClick={() => {
              battleSound.click();
              onSelect('ZEKROM');
            }}
            className={`group relative rounded-xl border-2 p-3.5 text-left transition-all flex flex-col justify-between ${
              hasZekrom
                ? 'border-indigo-400/80 bg-[linear-gradient(160deg,#121738,#0d1324)] hover:border-yellow-300 hover:shadow-[0_0_24px_rgba(99,102,241,0.5)] cursor-pointer'
                : 'border-slate-700 bg-slate-900/60 opacity-45 cursor-not-allowed'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/50">
                  제크로무 합체
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    hasZekrom ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {hasZekrom ? '합체 가능' : '파티에 없음'}
                </span>
              </div>

              <div className="flex items-center gap-3 my-2">
                <img
                  src="https://play.pokemonshowdown.com/sprites/gen5ani/kyurem-black.gif"
                  alt="블랙큐레무"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain [image-rendering:pixelated] drop-shadow-[0_0_14px_rgba(99,102,241,0.7)]"
                />
                <div className="min-w-0">
                  <div className="text-base font-black text-white">블랙큐레무</div>
                  <div className="text-[11px] text-sky-300 font-bold mt-0.5">
                    HP +120 · 공격 170 · 번개의 이상
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-200">
              <div>
                ❄️ <span className="text-slate-400">얼어붙은 세계</span> →{' '}
                <span className="text-yellow-300 font-black">⚡ 프리즈볼트 (140·마비)</span>
              </div>
              <div className="text-sky-200/90 font-semibold">
                ✨ 모든 기술에 무수한 번개 · 얼음결정 이펙트 추가! (제크로무 합류)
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
