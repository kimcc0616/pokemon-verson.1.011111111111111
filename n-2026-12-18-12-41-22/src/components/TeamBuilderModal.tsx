import React, { useEffect, useMemo, useState } from 'react';
import { Check, Dices, Search, Sparkles, Swords, X } from 'lucide-react';
import { getPokemonAbilityDef } from '../data/abilities';
import { getSelectableNormalMons, type SelectableNormalMon } from '../data/multiData';
import {
  POKEMON_GEN_BY_ID,
  TC,
  isNormalMegaKind,
  pickRandomIndex,
  rollShiny,
} from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

interface TeamBuilderModalProps {
  onConfirmTeam: (team: Pokemon[]) => void;
  onCancel?: () => void;
}

const DEFAULT_STARTER_IDS = [658, 392, 149, 254, 445, 257];

const NormalMonSprite: React.FC<{ mon: Pokemon; size?: number }> = ({
  mon,
  size = 56,
}) => {
  const urls = useMemo(
    () => buildFrontAnimatedUrls(mon.id, mon.sd, mon.shiny),
    [mon.id, mon.sd, mon.shiny]
  );

  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);

  if (step >= urls.length) {
    return (
      <div
        className="flex items-center justify-center text-3xl shrink-0"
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
      className="object-contain [image-rendering:pixelated] drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)] shrink-0"
    />
  );
};

function getGimmickBadge(mon: Pokemon): { label: string; cls: string } {
  if (mon.battleBond) {
    return {
      label: '유대변화',
      cls: 'bg-blue-500/20 text-blue-200 border-blue-400/50',
    };
  }
  if (
    mon.gk === 'MY' ||
    mon.gk === 'MD' ||
    mon.gk === 'MS' ||
    mon.gk === 'MLOP' ||
    isNormalMegaKind(mon.gk)
  ) {
    return {
      label: '메가진화',
      cls: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/50',
    };
  }
  return {
    label: `테라스탈 (${mon.tt || mon.tp[0]})`,
    cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50',
  };
}

export const TeamBuilderModal: React.FC<TeamBuilderModalProps> = ({
  onConfirmTeam,
  onCancel,
}) => {
  const allEntries = useMemo(() => getSelectableNormalMons(), []);
  const entryById = useMemo(() => {
    const map = new Map<number, SelectableNormalMon>();
    for (const entry of allEntries) {
      map.set(entry.sample.id, entry);
    }
    return map;
  }, [allEntries]);

  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    DEFAULT_STARTER_IDS.filter((id) => entryById.has(id))
  );
  const [originFilter, setOriginFilter] = useState<'ALL' | 'SINGLE' | 'MULTI'>('ALL');
  const [genFilter, setGenFilter] = useState<number | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    let single = 0;
    let multi = 0;
    for (const e of allEntries) {
      if (e.inSingle) single++;
      if (e.inMulti) multi++;
    }
    return { all: allEntries.length, single, multi };
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (originFilter === 'SINGLE' && !entry.inSingle) return false;
      if (originFilter === 'MULTI' && !entry.inMulti) return false;
      if (genFilter !== 'ALL' && (POKEMON_GEN_BY_ID[entry.sample.id] ?? 0) !== genFilter) {
        return false;
      }
      if (!q) return true;
      const mon = entry.sample;
      const ab = getPokemonAbilityDef(mon);
      return (
        mon.nm.toLowerCase().includes(q) ||
        mon.tp.some((t) => t.toLowerCase().includes(q)) ||
        ab.name.toLowerCase().includes(q) ||
        mon.mv.some((m) => m.name.toLowerCase().includes(q))
      );
    });
  }, [allEntries, genFilter, originFilter, query]);

  const togglePick = (id: number) => {
    battleSound.click();
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 6) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleRandomFill = () => {
    battleSound.uiMenu('CONFIRM');
    const poolIds = allEntries.map((e) => e.sample.id);
    const chosen = selectedIds.length >= 6 ? [] : [...selectedIds];
    const remaining = poolIds.filter((id) => !chosen.includes(id));
    while (chosen.length < 6 && remaining.length > 0) {
      const idx = pickRandomIndex(remaining.length);
      const [pickedId] = remaining.splice(idx, 1);
      chosen.push(pickedId);
    }
    setSelectedIds(chosen);
  };

  const handleSelectDefaultStarters = () => {
    battleSound.uiMenu('CONFIRM');
    setSelectedIds(DEFAULT_STARTER_IDS.filter((id) => entryById.has(id)));
  };

  const handleConfirm = () => {
    if (selectedIds.length !== 6) return;
    battleSound.powerUp();
    const team = selectedIds
      .map((id) => entryById.get(id))
      .filter((e): e is SelectableNormalMon => Boolean(e))
      .map((e) => rollShiny(e.factory()));
    onConfirmTeam(team);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-builder-title"
    >
      <div className="w-full max-w-[980px] my-auto rounded-2xl border-2 border-emerald-400/60 bg-[#111726] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#0c111d] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-black text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>싱글 캠페인 · 스타트 파티 편성</span>
            </div>
            <h2
              id="team-builder-title"
              className="text-lg sm:text-xl font-black text-white mt-0.5"
            >
              원하는 일반 포켓몬 6마리를 선택하고 그린전부터 시작하세요!
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              피카츄 및 멀티배틀·신규 일반 포켓몬 중 원하는 6마리를 고를 수 있습니다. (일부 적 트레이너 전용 일반 포켓몬 제외)
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                onCancel();
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer shrink-0"
            >
              닫기
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Selected 6 Slots Bar */}
          <div className="rounded-xl border border-slate-700/90 bg-[#0b101b] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="text-xs font-black text-slate-200">
                선택된 파티{' '}
                <span
                  className={`font-num ml-1 ${
                    selectedIds.length === 6 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  ({selectedIds.length} / 6)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectDefaultStarters}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  기본 스타팅 6마리
                </button>
                <button
                  type="button"
                  onClick={handleRandomFill}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-700/80 hover:bg-indigo-600 border border-indigo-400/60 text-[11px] font-bold text-white cursor-pointer"
                >
                  <Dices className="w-3 h-3" />
                  {selectedIds.length >= 6 ? '전체 랜덤 6마리' : '남은 자리 랜덤 채우기'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    battleSound.click();
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/60 border border-slate-700 text-[11px] font-bold text-slate-300 hover:text-rose-200 cursor-pointer"
                >
                  모두 비우기
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {Array.from({ length: 6 }).map((_, idx) => {
                const pickedId = selectedIds[idx];
                const entry = pickedId ? entryById.get(pickedId) : undefined;
                if (!entry) {
                  return (
                    <div
                      key={idx}
                      className="h-[74px] rounded-xl border-2 border-dashed border-slate-800 bg-slate-900/40 flex flex-col items-center justify-center text-slate-600"
                    >
                      <span className="text-sm font-black">{idx + 1}</span>
                      <span className="text-[10px] font-bold">빈 슬롯</span>
                    </div>
                  );
                }

                const mon = entry.sample;
                return (
                  <button
                    key={`${mon.id}-${idx}`}
                    type="button"
                    onClick={() => togglePick(mon.id)}
                    title="클릭하여 파티에서 제외"
                    className="relative h-[74px] rounded-xl border-2 border-emerald-400/70 bg-[#152038] hover:border-rose-400 px-2 py-1 flex flex-col items-center justify-center cursor-pointer transition-all group"
                  >
                    <span className="absolute top-1 left-1.5 text-[10px] font-num font-black text-emerald-300">
                      {idx === 0 ? '선봉' : `${idx + 1}`}
                    </span>
                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-slate-900/90 text-slate-400 group-hover:bg-rose-600 group-hover:text-white flex items-center justify-center">
                      <X className="w-2.5 h-2.5" />
                    </span>
                    <NormalMonSprite mon={mon} size={42} />
                    <span className="text-[11px] font-black text-white truncate max-w-full">
                      {mon.nm}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Tabs & Search */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: `전체 (${counts.all})` },
                  { id: 'SINGLE', label: `싱글배틀 일반 (${counts.single})` },
                  { id: 'MULTI', label: `멀티배틀 일반 (${counts.multi})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    battleSound.click();
                    setOriginFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                    originFilter === tab.id
                      ? 'bg-emerald-600 border-emerald-300 text-white'
                      : 'bg-[#0b101b] border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-[230px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="포켓몬, 타입, 기술 검색..."
                className="w-full rounded-lg bg-[#0b101b] border border-slate-700 focus:border-emerald-400 outline-none pl-8 pr-3 py-1.5 text-xs font-bold text-white"
              />
            </div>
          </div>

          {/* Generation Filter Tabs (1세대 ~ 8세대) */}
          <div className="flex flex-wrap items-center gap-1">
            {(['ALL', 1, 2, 3, 4, 5, 6, 7, 8] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  battleSound.click();
                  setGenFilter(g);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold border cursor-pointer transition-colors ${
                  genFilter === g
                    ? 'bg-sky-600 border-sky-300 text-white'
                    : 'bg-[#0b101b] border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {g === 'ALL' ? '전 세대' : `${g}세대`}
              </button>
            ))}
          </div>

          {/* Pokemon Selection Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
            {filteredEntries.map((entry) => {
              const mon = entry.sample;
              const pickOrder = selectedIds.indexOf(mon.id);
              const isSelected = pickOrder !== -1;
              const gimmick = getGimmickBadge(mon);
              const ab = getPokemonAbilityDef(mon);

              return (
                <button
                  key={mon.id}
                  type="button"
                  onClick={() => togglePick(mon.id)}
                  className={`group rounded-xl border-2 p-2.5 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-950/35 shadow-[0_0_16px_rgba(52,211,153,0.28)]'
                      : 'border-slate-700/80 bg-[#171e30] hover:border-sky-400/70 hover:bg-[#1d2740]'
                  }`}
                >
                  <div className="w-14 h-14 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                    <NormalMonSprite mon={mon} size={52} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black text-white truncate">
                        {mon.nm}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {entry.inSingle && entry.inMulti ? (
                          <span className="px-1.5 py-[1px] rounded bg-purple-500/20 border border-purple-400/50 text-[9px] font-extrabold text-purple-200">
                            싱글·멀티
                          </span>
                        ) : entry.inSingle ? (
                          <span className="px-1.5 py-[1px] rounded bg-sky-500/20 border border-sky-400/50 text-[9px] font-extrabold text-sky-200">
                            싱글
                          </span>
                        ) : (
                          <span className="px-1.5 py-[1px] rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-extrabold text-amber-200">
                            멀티
                          </span>
                        )}
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                            {pickOrder + 1}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-1 mt-1">
                      {mon.tp.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-[1px] rounded text-[9px] font-extrabold text-white"
                          style={{ backgroundColor: TC[t] }}
                        >
                          {t}
                        </span>
                      ))}
                      <span
                        className={`px-1.5 py-[1px] rounded text-[9px] font-extrabold border ${gimmick.cls}`}
                      >
                        {gimmick.label}
                      </span>
                    </div>

                    <div className="text-[10px] font-num text-slate-300 mt-1 truncate">
                      HP {mon.maxHp} · 공 {mon.st.atk} · 방 {mon.st.def} · 특공{' '}
                      {mon.st.spa} · 스핏 {mon.st.spe}
                    </div>
                    <div
                      className="text-[10px] font-bold text-sky-300 mt-0.5 truncate"
                      title={ab.desc}
                    >
                      특성: {ab.name}
                    </div>

                    <div className="flex flex-wrap gap-1 mt-1">
                      {mon.mv.map((mv) => (
                        <span
                          key={mv.name}
                          className="px-1.5 py-[1px] rounded bg-slate-900/90 border border-slate-700/70 text-[9px] font-bold text-slate-200"
                        >
                          {mv.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Confirm CTA */}
          <button
            type="button"
            disabled={selectedIds.length !== 6}
            onClick={handleConfirm}
            className="w-full py-3.5 rounded-xl border-2 border-emerald-400 bg-[linear-gradient(90deg,#059669,#0d9488)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.35)]"
          >
            {selectedIds.length === 6 ? (
              <>
                <Swords className="w-5 h-5" />
                선택한 6마리로 그린전부터 시작하기!
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                포켓몬 {selectedIds.length} / 6마리 선택됨 (6마리를 골라주세요)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
