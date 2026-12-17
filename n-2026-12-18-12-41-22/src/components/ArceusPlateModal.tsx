import React, { useState } from 'react';
import { ARCEUS_PLATES, TC, TERA_THEME } from '../data/pokemonData';
import type { Pokemon, PokemonType } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

interface ArceusPlateModalProps {
  mon: Pokemon;
  onSelect: (plateType: PokemonType) => void;
  onCancel: () => void;
}

const PlateArceusSprite: React.FC<{ slug: string; shiny?: boolean; alt: string }> = ({
  slug,
  shiny,
  alt,
}) => {
  const urls = buildFrontAnimatedUrls(493, slug, Boolean(shiny));
  const [step, setStep] = useState(0);

  if (step >= urls.length) {
    return <span className="text-2xl">☀️</span>;
  }
  return (
    <img
      src={urls[step]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      className="w-14 h-14 object-contain [image-rendering:pixelated]"
    />
  );
};

export const ArceusPlateModal: React.FC<ArceusPlateModalProps> = ({
  mon,
  onSelect,
  onCancel,
}) => {
  const currentType: PokemonType = mon.plateType || mon.tp[0] || '노말';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plate-modal-title"
    >
      <div className="w-full max-w-[820px] my-auto bg-[#121829] border-[3px] border-amber-300/80 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.9)] overflow-hidden">
        <div className="px-5 py-4 bg-[linear-gradient(90deg,#1e1b4b,#422006,#1e1b4b)] border-b-2 border-amber-400/40 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-black tracking-[0.2em] text-amber-300 uppercase">
              MULTITYPE · 아르세우스 플레이트 기믹
            </div>
            <h2 id="plate-modal-title" className="text-lg sm:text-xl font-black text-white mt-0.5">
              ✨ 타입 플레이트 선택
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              플레이트를 장착하면 아르세우스의 타입 · 폼과 <strong className="text-amber-200">심판의뭉치</strong>의 타입 및 이펙트·별빛 잔상이 선택한 타입으로 변합니다!
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onCancel();
            }}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
          >
            취소
          </button>
        </div>

        <div className="p-3.5 sm:p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 max-h-[68vh] overflow-y-auto">
          {ARCEUS_PLATES.map((plate) => {
            const isCurrent = plate.type === currentType;
            const theme = TERA_THEME[plate.type];
            return (
              <button
                key={plate.type}
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  battleSound.click();
                  onSelect(plate.type);
                }}
                style={{
                  borderColor: isCurrent ? '#475569' : theme.primary,
                  background: isCurrent
                    ? undefined
                    : `linear-gradient(160deg, ${theme.darkBg}, #131a2e)`,
                }}
                className={`rounded-xl border-2 p-2.5 text-center transition-all flex flex-col items-center justify-between ${
                  isCurrent
                    ? 'bg-slate-900/70 opacity-45 cursor-not-allowed'
                    : 'hover:scale-[1.03] hover:brightness-115 cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.4)]'
                }`}
              >
                <span
                  className="px-2 py-[1px] rounded text-[10px] font-black text-white"
                  style={{ backgroundColor: TC[plate.type] }}
                >
                  {plate.type}
                </span>
                <div className="my-1.5 flex items-center justify-center h-14">
                  <PlateArceusSprite
                    slug={plate.spriteSlug}
                    shiny={mon.shiny}
                    alt={`아르세우스 ${plate.type}`}
                  />
                </div>
                <div className="w-full">
                  <div className="text-[11px] font-black text-white truncate">
                    {plate.plateName}
                  </div>
                  <div className="text-[9px] font-bold text-amber-200/90 mt-0.5 truncate">
                    {isCurrent ? '현재 장착 중' : `심판의뭉치 → ${plate.type}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
