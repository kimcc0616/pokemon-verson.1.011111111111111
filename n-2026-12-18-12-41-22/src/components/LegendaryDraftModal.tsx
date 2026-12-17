import React, { useEffect, useMemo, useState } from 'react';
import { TC, getCanonicalSpeciesId, getPartySpeciesIdSet } from '../data/pokemonData';
import type { LegendaryGroup, Pokemon, StageId } from '../types/battle';

interface LegendaryDraftModalProps {
  group: LegendaryGroup;
  playerTeam: Pokemon[];
  defeatedTrainer: StageId;
  nextTrainer?: StageId | 'CHAMPION';
  wishingStars: number;
  legendaryLocked?: boolean;
  onReroll?: () => void;
  onOpenSubLegendaryShop?: () => void;
  onOpenSuperLegendaryShop?: () => void;
  onConfirmSwap: (legendaryIndex: number, replaceSlotIndex: number) => void;
  onSkip: () => void;
}

import { buildFrontAnimatedUrls } from '../utils/spriteSources';

const AnimatedMonSprite: React.FC<{
  mon: Pokemon;
  size?: number;
  bob?: boolean;
}> = ({ mon, size = 84 }) => {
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
        className="flex items-center justify-center text-4xl"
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

export const LegendaryDraftModal: React.FC<LegendaryDraftModalProps> = ({
  group,
  playerTeam,
  defeatedTrainer,
  nextTrainer,
  wishingStars,
  legendaryLocked = false,
  onReroll,
  onOpenSubLegendaryShop,
  onOpenSuperLegendaryShop,
  onConfirmSwap,
  onSkip,
}) => {
  const [selectedLegIdx, setSelectedLegIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedLegIdx(null);
  }, [group]);

  const ownedSpecies = useMemo(() => getPartySpeciesIdSet(playerTeam), [playerTeam]);

  const selectedLegendary =
    selectedLegIdx !== null ? group.mons[selectedLegIdx] : null;

  const rewardBanner =
    defeatedTrainer === 'GREEN'
      ? '트레이너 그린 승리 보상 · 레드전 대비'
      : defeatedTrainer === 'RED'
        ? '트레이너 레드 승리 보상 · 코르니전 대비'
        : defeatedTrainer === 'KORRINA'
          ? nextTrainer === 'SAWYER'
            ? '관장 코르니 승리 보상 · 승태전 대비'
            : '관장 코르니 승리 보상 · 난천전 대비'
          : defeatedTrainer === 'SAWYER'
            ? '승태 승리 보상 · 난천전 대비'
            : defeatedTrainer === 'CYNTHIA'
            ? '챔피언 난천 승리 보상 · 성호전 대비'
            : defeatedTrainer === 'STEVEN'
              ? '챔피언 성호 승리 보상 · 쿠쿠이 박사전 대비'
              : defeatedTrainer === 'KUKUI'
                ? '쿠쿠이 박사 승리 보상 · N전 대비'
                : defeatedTrainer === 'N'
                  ? 'N 승리 보상 · 비주기전 대비'
                  : '비주기 승리 보상 · 플라드리 박사전 대비';

  const gridColsClass =
    group.mons.length === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : group.mons.length === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-[560px] mx-auto'
        : 'grid-cols-1 sm:grid-cols-3';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legendary-draft-title"
    >
      {/* Radiant Cosmic Backdrop Aura */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div className="w-[720px] h-[720px] rounded-full bg-[radial-gradient(circle,rgba(250,204,21,0.2),rgba(14,165,233,0.16),transparent_70%)] blur-3xl" />
        <div
          className="leg-rays absolute w-[980px] h-[980px] opacity-30"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(250,204,21,0.35) 26deg 42deg, transparent 46deg 120deg, rgba(56,189,248,0.32) 124deg 142deg, transparent 146deg 240deg, rgba(168,85,247,0.32) 244deg 262deg, transparent 266deg 360deg)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-[920px] my-auto rounded-2xl border-2 border-amber-300/70 bg-[#101728]/96 text-slate-100 shadow-[0_0_90px_rgba(250,204,21,0.22),0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Header */}
        <div className="relative px-5 py-4 bg-gradient-to-r from-[#0d121f] via-[#171c36] to-[#0d121f] border-b border-amber-400/35 flex flex-wrap items-center justify-between gap-3 overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300 to-transparent opacity-80" />
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/45 text-[11px] font-black text-amber-200 mb-1">
              ✨ {rewardBanner}
            </div>
            <h2
              id="legendary-draft-title"
              className="text-lg sm:text-xl font-black text-white mt-0.5 drop-shadow-[0_2px_10px_rgba(250,204,21,0.3)]"
            >
              {group.title}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {selectedLegendary
                ? `${selectedLegendary.nm}${selectedLegendary.formLabel ? ` (${selectedLegendary.formLabel})` : ''}와(과) 교체할 내 파티 포켓몬을 선택하세요.`
                : group.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-amber-950/70 border border-amber-400/60 text-amber-200 text-xs font-black whitespace-nowrap">
              ⭐ 소원의별 보유: <span className="font-num text-amber-300">{wishingStars}개</span>
            </div>
            {onReroll && (
              <button
                type="button"
                disabled={wishingStars < 1 || Boolean(legendaryLocked)}
                onClick={onReroll}
                title={
                  legendaryLocked
                    ? '아르세우스 이벤트 달성 후에는 전설을 선택할 수 없습니다'
                    : wishingStars > 0
                      ? '소원의별 1개를 소모해 전설의 포켓몬을 다시 뽑습니다'
                      : '소원의별이 부족합니다 (트레이너 승리 시 2개 획득)'
                }
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-fuchsia-600 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white border border-amber-300/70 text-xs font-black cursor-pointer whitespace-nowrap shadow-[0_0_14px_rgba(245,158,11,0.35)] transition-all"
              >
                ⭐ 소원의별 1개로 다시 뽑기
              </button>
            )}
            {onOpenSubLegendaryShop && (
              <button
                type="button"
                disabled={Boolean(legendaryLocked)}
                onClick={onOpenSubLegendaryShop}
                title={
                  legendaryLocked
                    ? '아르세우스 이벤트 달성 후에는 전설을 선택할 수 없습니다'
                    : '소원의별 2개를 사용해 원하는 준전설 포켓몬을 확정으로 영입합니다'
                }
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white border border-cyan-300/70 text-xs font-black cursor-pointer whitespace-nowrap shadow-[0_0_14px_rgba(34,211,238,0.28)] transition-all"
              >
                🎯 준전설 확정 영입 (⭐ 2개)
              </button>
            )}
            {onOpenSuperLegendaryShop && (
              <button
                type="button"
                disabled={Boolean(legendaryLocked)}
                onClick={onOpenSuperLegendaryShop}
                title={
                  legendaryLocked
                    ? '아르세우스 이벤트 달성 후에는 전설을 선택할 수 없습니다'
                    : '소원의별 4개를 사용해 원하는 초전설 포켓몬을 확정으로 영입합니다'
                }
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white border border-amber-300/80 text-xs font-black cursor-pointer whitespace-nowrap shadow-[0_0_14px_rgba(217,70,239,0.32)] transition-all"
              >
                👑 초전설 확정 영입 (⭐ 4개)
              </button>
            )}
            <button
              type="button"
              onClick={onSkip}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {legendaryLocked ? '선택 없이 계속하기' : '바꾸지 않고 계속하기'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5">
          {legendaryLocked && (
            <div className="mb-4 rounded-xl border-2 border-amber-400/70 bg-amber-950/50 px-4 py-3 text-center">
              <div className="text-sm font-black text-amber-200">
                ✨ 아르세우스 이벤트 달성 완료! 전설 이벤트에서는 더 이상 전설의 포켓몬을 선택할 수 없습니다.
              </div>
              <div className="text-xs text-amber-100/80 mt-0.5">
                창조신 아르세우스와 오리진폼 삼신 파티를 유지한 채 다음 배틀로 진행해 주세요.
              </div>
            </div>
          )}
          {selectedLegIdx === null ? (
            <div className={`grid gap-3.5 ${gridColsClass}`}>
              {group.mons.map((mon, idx) => {
                const alreadyOwned =
                  ownedSpecies.has(mon.id) ||
                  ownedSpecies.has(getCanonicalSpeciesId(mon.id));
                const isDisabled = alreadyOwned || Boolean(legendaryLocked);
                return (
                  <button
                    key={`${mon.id}-${idx}`}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      if (!isDisabled) setSelectedLegIdx(idx);
                    }}
                    className={`group text-left rounded-xl border-2 bg-[#172036] p-3.5 transition-all duration-200 flex flex-col justify-between ${
                      isDisabled
                        ? 'border-slate-800 opacity-45 cursor-not-allowed'
                        : mon.shiny
                          ? 'recruit-aura-pulse border-amber-300 hover:-translate-y-1 hover:bg-[#1f2942] cursor-pointer shadow-[0_0_26px_rgba(250,204,21,0.42)]'
                          : 'border-slate-700 hover:-translate-y-1 hover:border-amber-300 hover:bg-[#1f2942] hover:shadow-[0_0_24px_rgba(250,204,21,0.28)] cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-base font-black text-white ${
                                alreadyOwned ? '' : 'group-hover:text-amber-300'
                              }`}
                            >
                              {mon.shiny ? '✨ ' : ''}
                              {mon.nm}
                            </span>
                          </div>
                          {mon.formLabel && (
                            <div className="text-[11px] font-bold text-sky-300">
                              {mon.formLabel}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap justify-end gap-1 shrink-0">
                          {mon.tp.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 rounded text-[10px] font-extrabold text-white"
                              style={{ backgroundColor: TC[t] }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div
                        className={`relative flex justify-center items-center h-[108px] py-2 rounded-lg border mb-3 overflow-hidden ${
                          mon.shiny
                            ? 'bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.34),rgba(168,85,247,0.16),rgba(15,23,42,0.88))] border-amber-300/65'
                            : 'bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.2),rgba(15,23,42,0.84))] border-slate-700/80 group-hover:border-amber-400/50'
                        }`}
                      >
                        <AnimatedMonSprite mon={mon} size={88} bob={!isDisabled} />
                      </div>

                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300 font-num mb-2.5 bg-slate-900/55 rounded-lg px-2.5 py-1.5 border border-slate-800/80">
                        <span>
                          HP <strong className="text-emerald-300">{mon.maxHp}</strong>
                        </span>
                        <span>
                          스피드 <strong className="text-sky-300">{mon.st.spe}</strong>
                        </span>
                        <span>
                          공격 <strong className="text-rose-300">{mon.st.atk}</strong>
                        </span>
                        <span>
                          방어 <strong className="text-amber-300">{mon.st.def}</strong>
                        </span>
                        <span>
                          특공 <strong className="text-fuchsia-300">{mon.st.spa}</strong>
                        </span>
                        <span>
                          특방 <strong className="text-teal-300">{mon.st.spd}</strong>
                        </span>
                      </div>

                      <div className="space-y-1">
                        {mon.mv.map((mv) => (
                          <div
                            key={mv.name}
                            className="flex items-center justify-between text-[11px] bg-slate-900/70 px-2 py-1 rounded"
                          >
                            <span className="font-bold text-slate-100 truncate">
                              {mv.name}
                            </span>
                            <span
                              className="px-1.5 py-[1px] rounded text-[9px] font-extrabold text-white shrink-0 ml-1"
                              style={{ backgroundColor: TC[mv.type] }}
                            >
                              {mv.type}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div
                      className={`mt-3 pt-2 border-t border-slate-700/70 text-center text-xs font-extrabold ${
                        isDisabled ? 'text-slate-400' : 'text-amber-300'
                      }`}
                    >
                      {legendaryLocked
                        ? '선택 불가 (아르세우스 이벤트 달성)'
                        : alreadyOwned
                          ? '이미 파티에 있음 (선택 불가)'
                          : '이 포켓몬 영입하기'}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-slate-900 border border-amber-400/50">
                    <AnimatedMonSprite mon={selectedLegendary!} size={54} bob={false} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-300">
                      영입 선택: {selectedLegendary!.nm}
                      {selectedLegendary!.formLabel ? ` (${selectedLegendary!.formLabel})` : ''}
                    </div>
                    <div className="text-xs text-slate-400">
                      아래 내 파티 중 교체해서 내보낼 1마리를 선택하세요.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLegIdx(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  다른 전설 고르기
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {playerTeam.map((pm, idx) => (
                  <button
                    key={`${pm.id}-${idx}`}
                    type="button"
                    onClick={() => onConfirmSwap(selectedLegIdx, idx)}
                    className="group flex items-center gap-3 p-2.5 rounded-xl border-2 border-slate-700 hover:border-emerald-400 bg-[#192136] hover:bg-[#1f2942] cursor-pointer text-left transition-all"
                  >
                    <div className="w-14 h-14 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                      <AnimatedMonSprite mon={pm} size={50} bob={false} />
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
                        이 포켓몬과 교체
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
