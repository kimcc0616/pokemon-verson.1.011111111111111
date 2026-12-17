import React, { useEffect, useMemo, useState } from 'react';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';
import {
  SUB_LEGENDARY_STAR_COST,
  SUPER_LEGENDARY_STAR_COST,
  TC,
  getCanonicalSpeciesId,
  getPartySpeciesIdSet,
} from '../data/pokemonData';
import type { Pokemon } from '../types/battle';

type ShopTier = 'SUB' | 'SUPER';
type SubCategoryId = 'ALL' | 'RUIN' | 'FORCES_BIRDS' | 'SWORDS' | 'REGI' | 'MYTHICAL_URSHIFU';
type SuperCategoryId = 'ALL' | 'PALDEA' | 'KALOS_GALAR' | 'HOENN' | 'SINNOH' | 'UNOVA_MYTH';

interface SubLegendaryShopModalProps {
  subMons: Pokemon[];
  superMons: Pokemon[];
  initialTier?: ShopTier;
  playerTeam: Pokemon[];
  wishingStars: number;
  arceusLocked?: boolean;
  fromDraft?: boolean;
  recruitedCount?: number;
  onConfirmRecruit: (chosen: Pokemon, replaceSlotIndex: number, cost: number) => void;
  onClose: () => void;
}

const SUB_CATEGORY_TABS: ReadonlyArray<{ id: SubCategoryId; label: string }> = [
  { id: 'ALL', label: '전체' },
  { id: 'RUIN', label: '팔데아 사흉수' },
  { id: 'FORCES_BIRDS', label: '삼신 · 전설의 새' },
  { id: 'SWORDS', label: '성검사' },
  { id: 'REGI', label: '레지시리즈' },
  { id: 'MYTHICAL_URSHIFU', label: '우라오스 · 환상' },
];

const SUPER_CATEGORY_TABS: ReadonlyArray<{ id: SuperCategoryId; label: string }> = [
  { id: 'ALL', label: '전체' },
  { id: 'PALDEA', label: '팔데아' },
  { id: 'KALOS_GALAR', label: '칼로스 · 가라르' },
  { id: 'HOENN', label: '호연 초고대 · 라티' },
  { id: 'SINNOH', label: '신오 창조 · 거인' },
  { id: 'UNOVA_MYTH', label: '하나 · 뮤츠 · 다크라이' },
];

const getSubCategory = (id: number): Exclude<SubCategoryId, 'ALL'> => {
  if (id >= 1001 && id <= 1004) return 'RUIN';
  if (id === 638 || id === 639 || id === 640) return 'SWORDS';
  if (
    id === 641 ||
    id === 642 ||
    id === 645 ||
    id === 10019 ||
    id === 10021 ||
    id === 10020 ||
    id === 10249 ||
    id === 144 ||
    id === 146 ||
    id === 145
  ) {
    return 'FORCES_BIRDS';
  }
  if (id === 377 || id === 378 || id === 379 || id === 895 || id === 894) {
    return 'REGI';
  }
  return 'MYTHICAL_URSHIFU';
};

const getSuperCategory = (id: number): Exclude<SuperCategoryId, 'ALL'> => {
  if (id === 1007 || id === 1008) {
    return 'PALDEA';
  }
  if (id === 716 || id === 717 || id === 718 || id === 888 || id === 889) {
    return 'KALOS_GALAR';
  }
  if (id === 382 || id === 383 || id === 384 || id === 380 || id === 381) {
    return 'HOENN';
  }
  if (id === 483 || id === 484 || id === 487 || id === 486 || id === 485 || id === 488) {
    return 'SINNOH';
  }
  return 'UNOVA_MYTH';
};

const ShopMonSprite: React.FC<{ mon: Pokemon; size?: number }> = ({ mon, size = 76 }) => {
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
      className="object-contain [image-rendering:pixelated] drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:scale-110"
    />
  );
};

export const SubLegendaryShopModal: React.FC<SubLegendaryShopModalProps> = ({
  subMons,
  superMons,
  initialTier = 'SUB',
  playerTeam,
  wishingStars,
  arceusLocked = false,
  fromDraft = false,
  recruitedCount = 0,
  onConfirmRecruit,
  onClose,
}) => {
  const [tier, setTier] = useState<ShopTier>(initialTier);
  const [subTab, setSubTab] = useState<SubCategoryId>('ALL');
  const [superTab, setSuperTab] = useState<SuperCategoryId>('ALL');
  const [selectedMon, setSelectedMon] = useState<Pokemon | null>(null);

  useEffect(() => {
    setTier(initialTier);
    setSelectedMon(null);
  }, [initialTier]);

  const ownedSpecies = useMemo(() => getPartySpeciesIdSet(playerTeam), [playerTeam]);

  const starCost = tier === 'SUPER' ? SUPER_LEGENDARY_STAR_COST : SUB_LEGENDARY_STAR_COST;
  const activeMons = tier === 'SUPER' ? superMons : subMons;

  const filteredMons = useMemo(() => {
    if (tier === 'SUPER') {
      if (superTab === 'ALL') return activeMons;
      return activeMons.filter((m) => getSuperCategory(m.id) === superTab);
    }
    if (subTab === 'ALL') return activeMons;
    return activeMons.filter((m) => getSubCategory(m.id) === subTab);
  }, [activeMons, subTab, superTab, tier]);

  const canAfford = wishingStars >= starCost;

  const handleChangeTier = (nextTier: ShopTier) => {
    setTier(nextTier);
    setSelectedMon(null);
    setSubTab('ALL');
    setSuperTab('ALL');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-legendary-shop-title"
    >
      <div
        className={`w-full max-w-[960px] my-auto rounded-2xl border-2 ${
          tier === 'SUPER' ? 'border-fuchsia-400/70' : 'border-amber-400/60'
        } bg-[#121827] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[92vh]`}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#0d121f] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-xs font-bold text-amber-300">
              {fromDraft
                ? '전설 이벤트 · 소원의별 확정 스카우트'
                : `소원의별 교환소 · 원하는 ${tier === 'SUPER' ? '초전설' : '준전설'} 확정 영입`}
            </div>
            <h2
              id="sub-legendary-shop-title"
              className="text-lg sm:text-xl font-black text-white mt-0.5"
            >
              {tier === 'SUPER'
                ? '👑 초전설 포켓몬 확정 영입'
                : '⭐ 준전설 포켓몬 확정 영입'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {selectedMon
                ? `${selectedMon.nm}${selectedMon.formLabel ? ` (${selectedMon.formLabel})` : ''}를 영입합니다. 교체할 내 파티 포켓몬을 선택하세요. (소원의별 ${starCost}개 소모)`
                : `트레이너를 쓰러뜨려 모은 소원의별 ${starCost}개를 사용해 원하는 ${tier === 'SUPER' ? '초전설' : '준전설'} 포켓몬 1마리를 확정으로 영입할 수 있습니다.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-amber-950/75 border border-amber-400/60 text-amber-200 text-xs font-black whitespace-nowrap">
              ⭐ 소원의별 보유:{' '}
              <span className="font-num text-amber-300">{wishingStars}개</span>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 border border-slate-600 text-slate-200 text-xs font-bold whitespace-nowrap">
              확정 비용: ⭐ {starCost}개
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {fromDraft
                ? recruitedCount > 0
                  ? '영입 완료 · 다음 진행'
                  : '기존 보상으로 돌아가기'
                : '닫기'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {/* Tier Switcher */}
          <div className="grid grid-cols-2 gap-2 mb-3.5">
            <button
              type="button"
              onClick={() => handleChangeTier('SUB')}
              className={`px-3 py-2 rounded-xl border-2 text-xs sm:text-sm font-black cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                tier === 'SUB'
                  ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 border-cyan-300 text-white shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                  : 'bg-slate-900/75 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              <span>🎯 준전설 확정</span>
              <span className="text-[11px] opacity-90">(⭐ {SUB_LEGENDARY_STAR_COST}개)</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangeTier('SUPER')}
              className={`px-3 py-2 rounded-xl border-2 text-xs sm:text-sm font-black cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                tier === 'SUPER'
                  ? 'bg-gradient-to-r from-fuchsia-600 to-amber-500 border-amber-300 text-white shadow-[0_0_16px_rgba(217,70,239,0.35)]'
                  : 'bg-slate-900/75 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              <span>👑 초전설 확정</span>
              <span className="text-[11px] opacity-90">(⭐ {SUPER_LEGENDARY_STAR_COST}개)</span>
            </button>
          </div>

          {recruitedCount > 0 && !selectedMon && (
            <div className="mb-4 rounded-xl border border-emerald-400/60 bg-emerald-950/45 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
              <span className="font-extrabold">
                ✓ 확정 영입 완료! (이번 방문 {recruitedCount}마리) 소원의별이 충분하면 추가로 영입할 수 있습니다.
              </span>
              <span className="text-emerald-300/90 font-bold shrink-0">
                남은 소원의별: ⭐ {wishingStars}개
              </span>
            </div>
          )}

          {arceusLocked && (
            <div className="mb-4 rounded-xl border-2 border-amber-400/70 bg-amber-950/50 px-4 py-3 text-center">
              <div className="text-sm font-black text-amber-200">
                ✨ 아르세우스 이벤트 달성 완료! 전설·준전설 추가 영입이 잠겨 있습니다.
              </div>
              <div className="text-xs text-amber-100/80 mt-0.5">
                창조신 아르세우스와 오리진폼 삼신 파티를 유지한 채 배틀을 진행해 주세요.
              </div>
            </div>
          )}

          {!arceusLocked && !canAfford && !selectedMon && (
            <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-200">
              <span className="font-bold">
                ⭐ 소원의별이 부족합니다. (현재 {wishingStars}개 보유 / 확정 영입 필요:{' '}
                {starCost}개)
              </span>
              <span className="text-amber-300/80 shrink-0">
                트레이너 승리 시 2개 획득
              </span>
            </div>
          )}

          {selectedMon === null ? (
            <>
              {/* Category Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-3 border-b border-slate-800">
                {tier === 'SUPER'
                  ? SUPER_CATEGORY_TABS.map((tab) => {
                      const active = superTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSuperTab(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer border transition-all ${
                            active
                              ? 'bg-fuchsia-500 text-white border-fuchsia-300 shadow-[0_0_12px_rgba(217,70,239,0.35)]'
                              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                          }`}
                        >
                          {tab.id === 'ALL' ? `${tab.label} (${superMons.length})` : tab.label}
                        </button>
                      );
                    })
                  : SUB_CATEGORY_TABS.map((tab) => {
                      const active = subTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSubTab(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer border transition-all ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                          }`}
                        >
                          {tab.id === 'ALL' ? `${tab.label} (${subMons.length})` : tab.label}
                        </button>
                      );
                    })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {filteredMons.map((mon) => {
                  const alreadyOwned =
                    ownedSpecies.has(mon.id) ||
                    ownedSpecies.has(getCanonicalSpeciesId(mon.id));
                  const isDisabled = alreadyOwned || !canAfford || arceusLocked;
                  return (
                    <button
                      key={mon.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (!isDisabled) setSelectedMon(mon);
                      }}
                      className={`group text-left rounded-xl border-2 bg-[#192136] p-3 transition-all flex flex-col justify-between ${
                        isDisabled
                          ? 'border-slate-800 opacity-50 cursor-not-allowed'
                          : mon.shiny
                            ? 'border-amber-400 hover:bg-[#1f2942] cursor-pointer shadow-[0_0_18px_rgba(250,204,21,0.3)]'
                            : 'border-slate-700 hover:border-amber-400 hover:bg-[#1f2942] cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1.5 mb-2">
                          <div className="min-w-0">
                            <div
                              className={`text-sm font-black text-white truncate ${
                                isDisabled ? '' : 'group-hover:text-amber-300'
                              }`}
                            >
                              {mon.shiny ? '✨ ' : ''}
                              {mon.nm}
                            </div>
                            {mon.formLabel && (
                              <div className="text-[10px] font-bold text-sky-300 truncate">
                                {mon.formLabel}
                              </div>
                            )}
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
                          className={`flex justify-center items-center h-[88px] py-1.5 rounded-lg border mb-2.5 overflow-hidden ${
                            mon.shiny
                              ? 'bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.28),rgba(15,23,42,0.85))] border-amber-400/50'
                              : 'bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.14),rgba(15,23,42,0.8))] border-slate-800'
                          }`}
                        >
                          <ShopMonSprite mon={mon} size={74} />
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

                        <div className="space-y-1">
                          {mon.mv.map((mv) => (
                            <div
                              key={mv.name}
                              className="flex items-center justify-between text-[10px] bg-slate-900/70 px-1.5 py-0.5 rounded"
                            >
                              <span className="font-bold text-slate-100 truncate">
                                {mv.name}
                              </span>
                              <span
                                className="px-1 py-[1px] rounded text-[9px] font-extrabold text-white shrink-0 ml-1"
                                style={{ backgroundColor: TC[mv.type] }}
                              >
                                {mv.type}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div
                        className={`mt-2.5 pt-2 border-t border-slate-700/70 text-center text-[11px] font-extrabold ${
                          isDisabled ? 'text-slate-400' : 'text-amber-300'
                        }`}
                      >
                        {arceusLocked
                          ? '선택 불가 (아르세우스 이벤트 달성)'
                          : alreadyOwned
                            ? '이미 파티에 있음'
                            : !canAfford
                              ? `소원의별 부족 (⭐ ${starCost}개 필요)`
                              : `⭐ ${starCost}개로 확정 영입`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-slate-900 border border-amber-400/50">
                    <ShopMonSprite mon={selectedMon} size={54} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-300">
                      확정 영입 선택: {selectedMon.shiny ? '✨ ' : ''}
                      {selectedMon.nm}
                      {selectedMon.formLabel ? ` (${selectedMon.formLabel})` : ''}
                    </div>
                    <div className="text-xs text-slate-400">
                      아래 내 파티 중 교체해서 내보낼 1마리를 선택하세요. (소원의별{' '}
                      {starCost}개 차감)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMon(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  다른 {tier === 'SUPER' ? '초전설' : '준전설'} 고르기
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {playerTeam.map((pm, idx) => (
                  <button
                    key={`${pm.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      const chosen = selectedMon;
                      setSelectedMon(null);
                      onConfirmRecruit(chosen, idx, starCost);
                    }}
                    className="group flex items-center gap-3 p-2.5 rounded-xl border-2 border-slate-700 hover:border-emerald-400 bg-[#192136] hover:bg-[#1f2942] cursor-pointer text-left transition-all"
                  >
                    <div className="w-14 h-14 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      <ShopMonSprite mon={pm} size={50} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-white truncate">
                        {pm.shiny ? '✨ ' : ''}
                        {pm.nm}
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
                      <div className="text-[11px] text-emerald-300 font-bold mt-1">
                        이 포켓몬과 교체 (⭐ -{starCost})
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
