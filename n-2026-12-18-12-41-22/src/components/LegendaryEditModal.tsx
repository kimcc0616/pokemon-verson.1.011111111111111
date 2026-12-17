import React, { useEffect, useMemo, useState } from 'react';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';
import { Sparkles, X } from 'lucide-react';
import {
  LEGENDARY_EDIT_CATALOG,
  TC,
  getCanonicalSpeciesId,
  getPartySpeciesIdSet,
  type LegendaryEditEntry,
} from '../data/pokemonData';
import type { Pokemon } from '../types/battle';

type EditCategoryFilter = 'ALL' | 'NORMAL' | 'SPECIAL' | 'ORIGIN' | 'HIGH' | 'LOW' | 'MYTHICAL';

interface LegendaryEditModalProps {
  playerTeam: Pokemon[];
  activeIdx: number;
  onApplyPokemon: (mon: Pokemon, replaceSlotIndex: number | null) => void;
  onClose: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{ id: EditCategoryFilter; label: string }> = [
  { id: 'ALL', label: '전체' },
  { id: 'NORMAL', label: '일반 포켓몬' },
  { id: 'SPECIAL', label: '스페셜' },
  { id: 'HIGH', label: '초전설' },
  { id: 'ORIGIN', label: '창조신 · 오리진' },
  { id: 'LOW', label: '준전설 · 사흉수 · 레지' },
  { id: 'MYTHICAL', label: '환상' },
];

const EditSprite: React.FC<{ mon: Pokemon; size?: number }> = ({ mon, size = 68 }) => {
  const urls = useMemo(() => {
    if (mon.customSpriteUrl) {
      return [mon.customSpriteUrl];
    }
    return buildFrontAnimatedUrls(mon.id, mon.sd, Boolean(mon.shiny));
  }, [mon.customSpriteUrl, mon.id, mon.sd, mon.shiny]);

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.customSpriteUrl, mon.id, mon.sd, mon.shiny]);

  if (step >= urls.length) {
    return (
      <div
        className="flex items-center justify-center text-3xl"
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
      className={`object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)] ${
        mon.customSpriteUrl ? '' : '[image-rendering:pixelated]'
      }`}
    />
  );
};

export const LegendaryEditModal: React.FC<LegendaryEditModalProps> = ({
  playerTeam,
  activeIdx,
  onApplyPokemon,
  onClose,
}) => {
  const [filter, setFilter] = useState<EditCategoryFilter>('ALL');
  const [search, setSearch] = useState('');
  const [shinyMode, setShinyMode] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<LegendaryEditEntry | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  const catalogItems = useMemo(
    () =>
      LEGENDARY_EDIT_CATALOG.map((entry) => {
        const mon = entry.create();
        if (shinyMode) mon.shiny = true;
        return { entry, mon };
      }),
    [shinyMode]
  );

  const ownedIds = useMemo(() => getPartySpeciesIdSet(playerTeam), [playerTeam]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogItems.filter(({ entry, mon }) => {
      if (filter !== 'ALL') {
        if (filter === 'ORIGIN') {
          if (entry.category !== 'ORIGIN' && entry.id !== 493) return false;
        } else if (entry.category !== filter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        mon.nm.toLowerCase().includes(q) ||
        mon.tp.some((t) => t.toLowerCase().includes(q)) ||
        entry.badge.toLowerCase().includes(q)
      );
    });
  }, [catalogItems, filter, search]);

  const selectedMon = useMemo(() => {
    if (!selectedEntry) return null;
    const mon = selectedEntry.create();
    if (shinyMode) mon.shiny = true;
    return mon;
  }, [selectedEntry, shinyMode]);

  return (
    <div
      className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legendary-edit-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[980px] my-auto rounded-2xl border-2 border-amber-400/65 bg-[#111827] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0c1220] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-black text-amber-300">
              ✏️ 파티 에딧 · 전설 · 일반 포켓몬 즉시 편성
            </div>
            <h2
              id="legendary-edit-title"
              className="text-lg sm:text-xl font-black text-white mt-0.5"
            >
              포켓몬 파티 에딧
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {selectedMon
                ? `${selectedMon.shiny ? '✨ ' : ''}${selectedMon.nm}을(를) 내 파티에 추가하거나 교체할 슬롯을 선택하세요.`
                : '전설·환상·오리진·일반·스페셜 포켓몬을 선택해 현재 파티(최대 6마리)에 바로 편성할 수 있습니다.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShinyMode((v) => !v)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer transition-all ${
                shinyMode
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.45)]'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {shinyMode ? '이로치 ON' : '이로치 OFF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              닫기
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {addedFeedback && selectedEntry === null && (
            <div className="mb-3 rounded-xl border border-emerald-400/60 bg-emerald-950/55 px-4 py-2 text-xs font-extrabold text-emerald-200 flex items-center justify-between gap-2">
              <span>{addedFeedback}</span>
              <button
                type="button"
                onClick={() => setAddedFeedback(null)}
                className="text-emerald-300/80 hover:text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                확인
              </button>
            </div>
          )}
          {selectedMon === null || selectedEntry === null ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 mb-3 border-b border-slate-800">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {CATEGORY_TABS.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer border transition-all ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="포켓몬 이름 / 타입 검색..."
                  className="w-full sm:w-[220px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {filteredItems.map(({ entry, mon }) => {
                  const isOwned =
                    ownedIds.has(mon.id) || ownedIds.has(getCanonicalSpeciesId(mon.id));
                  return (
                    <button
                      key={`${entry.category}-${entry.id}-${mon.nm}`}
                      type="button"
                      onClick={() => setSelectedEntry(entry)}
                      className={`group text-left rounded-xl border-2 bg-[#192136] p-3 transition-all flex flex-col justify-between cursor-pointer ${
                        isOwned
                          ? 'border-emerald-500/55 hover:border-amber-400 hover:bg-[#1f2942]'
                          : shinyMode
                            ? 'border-amber-400/80 hover:bg-[#1f2942] shadow-[0_0_16px_rgba(250,204,21,0.22)]'
                            : 'border-slate-700 hover:border-amber-400 hover:bg-[#1f2942]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1.5 mb-1.5">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white truncate group-hover:text-amber-300">
                              {mon.shiny ? '✨ ' : ''}
                              {mon.nm}
                            </div>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className="px-1.5 py-[1px] rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[9px] font-black">
                                {entry.badge}
                              </span>
                              {isOwned && (
                                <span className="px-1.5 py-[1px] rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[9px] font-black">
                                  보유 중
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap justify-end gap-1 shrink-0">
                            {mon.tp.map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0.5 rounded text-[9px] font-extrabold text-white"
                                style={{ backgroundColor: TC[t] }}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div
                          className={`flex justify-center items-center h-[84px] py-1.5 rounded-lg border mb-2 overflow-hidden ${
                            shinyMode
                              ? 'bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.24),rgba(15,23,42,0.85))] border-amber-400/45'
                              : 'bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.14),rgba(15,23,42,0.8))] border-slate-800'
                          }`}
                        >
                          <EditSprite mon={mon} size={70} />
                        </div>

                        <div className="grid grid-cols-3 gap-x-1.5 gap-y-0.5 text-[10px] text-slate-300 font-num mb-2 bg-slate-900/55 rounded-lg px-2 py-1 border border-slate-800/80">
                          <span>
                            HP <strong className="text-emerald-300">{mon.maxHp}</strong>
                          </span>
                          <span>
                            공 <strong className="text-rose-300">{mon.st.atk}</strong>
                          </span>
                          <span>
                            방 <strong className="text-amber-300">{mon.st.def}</strong>
                          </span>
                          <span>
                            특공 <strong className="text-fuchsia-300">{mon.st.spa}</strong>
                          </span>
                          <span>
                            특방 <strong className="text-teal-300">{mon.st.spd}</strong>
                          </span>
                          <span>
                            스피드 <strong className="text-sky-300">{mon.st.spe}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="mt-1 pt-1.5 border-t border-slate-700/70 text-center text-[11px] font-extrabold text-amber-300">
                        파티에 넣기 / 교체하기
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-3 rounded-xl bg-slate-900/80 border border-amber-400/45">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-slate-950 border border-amber-400/50">
                    <EditSprite mon={selectedMon} size={56} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-300">
                      선택한 포켓몬: {selectedMon.shiny ? '✨ ' : ''}
                      {selectedMon.nm}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {playerTeam.length < 6
                        ? `현재 파티가 ${playerTeam.length}마리입니다. 빈 슬롯에 추가하거나 기존 포켓몬과 교체할 수 있습니다.`
                        : '현재 파티 6마리가 모두 찼습니다. 교체할 파티 슬롯(1~6번)을 선택하세요.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  다른 포켓몬 고르기
                </button>
              </div>

              {playerTeam.length < 6 && (
                <button
                  type="button"
                  onClick={() => {
                    const created = selectedEntry.create();
                    if (shinyMode) created.shiny = true;
                    onApplyPokemon(created, null);
                    setAddedFeedback(
                      `✅ ${created.shiny ? '✨ ' : ''}${created.nm}을(를) 빈 슬롯에 추가했습니다! (계속 다른 포켓몬을 더 데려오거나 닫기를 누르세요)`
                    );
                    setSelectedEntry(null);
                  }}
                  className="w-full mb-3 px-4 py-3 rounded-xl border-2 border-emerald-400/75 bg-emerald-950/55 hover:bg-emerald-900/65 text-emerald-100 font-black text-sm cursor-pointer transition-all"
                >
                  ➕ 빈 슬롯({playerTeam.length + 1}번)에 {selectedMon.nm} 바로 추가하기
                </button>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {playerTeam.map((pm, idx) => (
                  <button
                    key={`${pm.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      const created = selectedEntry.create();
                      if (shinyMode) created.shiny = true;
                      onApplyPokemon(created, idx);
                      setAddedFeedback(
                        `✅ ${created.shiny ? '✨ ' : ''}${created.nm}을(를) ${idx + 1}번 슬롯에 편성했습니다! (계속 다른 포켓몬을 더 데려오거나 닫기를 누르세요)`
                      );
                      setSelectedEntry(null);
                    }}
                    className="group flex items-center gap-3 p-2.5 rounded-xl border-2 border-slate-700 hover:border-amber-400 bg-[#192136] hover:bg-[#1f2942] cursor-pointer text-left transition-all"
                  >
                    <div className="w-14 h-14 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      <EditSprite mon={pm} size={50} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-slate-400">
                          {idx + 1}번
                        </span>
                        <span className="text-sm font-extrabold text-white truncate">
                          {pm.shiny ? '✨ ' : ''}
                          {pm.nm}
                        </span>
                        {idx === activeIdx && (
                          <span className="px-1.5 py-[1px] rounded bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-[9px] font-black shrink-0">
                            출전 중
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {pm.ot.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-[1px] rounded text-[9px] font-extrabold text-white"
                            style={{ backgroundColor: TC[t] }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-amber-300 font-bold mt-1">
                        이 슬롯에 {selectedMon.nm} 넣기
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
