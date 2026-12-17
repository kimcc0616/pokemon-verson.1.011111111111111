import React, { useMemo, useState } from 'react';
import { STAGES, TC } from '../data/pokemonData';
import type { MultiSaveSlotMap, Pokemon, SaveSlotId, SaveSlotMap } from '../types/battle';
import {
  SAVE_SLOT_IDS,
  formatSavedTime,
  getMostRecentMultiSlot,
  getMostRecentSlot,
} from '../utils/saveGame';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

interface SaveResumeModalProps {
  mode: 'boot' | 'save' | 'load' | 'reset';
  variant?: 'SINGLE' | 'MULTI';
  saveSlots?: SaveSlotMap;
  multiSaveSlots?: MultiSaveSlotMap;
  onSaveToSlot?: (slot: SaveSlotId) => void;
  onLoadSlot: (slot: SaveSlotId) => void;
  onDeleteSlot: (slot: SaveSlotId) => void;
  onStartFresh?: () => void;
  onCancel?: () => void;
}

const MiniPartySprite: React.FC<{ mon: Pokemon }> = ({ mon }) => {
  const urls = useMemo(
    () =>
      mon.customSpriteUrl
        ? [mon.customSpriteUrl]
        : buildFrontAnimatedUrls(mon.id, mon.sd, Boolean(mon.shiny)),
    [mon.customSpriteUrl, mon.id, mon.sd, mon.shiny]
  );
  const [step, setStep] = useState(0);

  if (step >= urls.length) {
    return <span className="text-lg">{mon.em}</span>;
  }

  return (
    <img
      src={urls[step]}
      alt={mon.nm}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      className={`w-9 h-9 object-contain ${
        mon.customSpriteUrl ? '' : '[image-rendering:pixelated]'
      } ${mon.hp <= 0 ? 'grayscale opacity-50' : ''}`}
    />
  );
};

export const SaveResumeModal: React.FC<SaveResumeModalProps> = ({
  mode,
  variant = 'SINGLE',
  saveSlots = {},
  multiSaveSlots = {},
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onStartFresh,
  onCancel,
}) => {
  const isMulti = variant === 'MULTI';
  const latestSingle = getMostRecentSlot(saveSlots);
  const latestMulti = getMostRecentMultiSlot(multiSaveSlots);
  const latestSlot = isMulti ? latestMulti?.slot : latestSingle?.slot;
  const hasAny = isMulti ? Boolean(latestMulti) : Boolean(latestSingle);

  const headingLabel = isMulti
    ? mode === 'save'
      ? 'MULTI SAVE SLOTS (최대 3개)'
      : 'LOAD MULTI SAVED DATA'
    : mode === 'save'
      ? 'SAVE SLOTS (최대 3개)'
      : mode === 'load'
        ? 'LOAD SAVED DATA'
        : mode === 'boot'
          ? 'SAVE DATA FOUND'
          : 'GAME RESET';

  const headingTitle = isMulti
    ? mode === 'save'
      ? '어느 슬롯에 현재 멀티 배틀을 저장할까요?'
      : '이어할 멀티 배틀 슬롯을 선택하세요'
    : mode === 'save'
      ? '어느 슬롯에 현재 모험을 저장할까요?'
      : mode === 'load'
        ? '이어할 저장 슬롯을 선택하세요'
        : mode === 'boot'
          ? '저장된 모험 데이터를 이어하시겠습니까?'
          : '처음부터 다시 시작하시겠습니까?';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
    >
      <div className="w-full max-w-[700px] my-auto rounded-2xl border-2 border-sky-400/60 bg-[#121827] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="px-5 py-4 bg-[#0d121f] border-b border-slate-700/80 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black tracking-wider text-sky-300">
              {headingLabel}
            </div>
            <h2 id="save-modal-title" className="text-lg sm:text-xl font-black text-white mt-0.5">
              {headingTitle}
            </h2>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-300 cursor-pointer shrink-0"
            >
              돌아가기
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {SAVE_SLOT_IDS.map((slotId) => {
            const singleData = isMulti ? undefined : saveSlots[slotId];
            const multiData = isMulti ? multiSaveSlots[slotId] : undefined;
            const hasSlotData = Boolean(isMulti ? multiData : singleData);
            const savedAt = isMulti ? multiData?.savedAt : singleData?.savedAt;
            const meta = singleData ? STAGES[singleData.snap.stage] : null;
            const aliveCount = singleData
              ? singleData.snap.pt.filter((m) => m.hp > 0).length
              : 0;
            const enemyAliveCount = singleData
              ? singleData.snap.et.filter((m) => m.hp > 0).length
              : 0;
            const isChampionCleared = Boolean(
              singleData &&
                singleData.snap.over &&
                singleData.snap.stage === 'LYSANDRE' &&
                aliveCount > 0
            );
            const p1Alive = multiData
              ? multiData.snap.t1.filter((m) => m.hp > 0).length
              : 0;
            const p2Alive = multiData
              ? multiData.snap.t2.filter((m) => m.hp > 0).length
              : 0;
            const p1Name = multiData?.p1Setup.name || '플레이어 1';
            const p2Name = multiData?.p2Setup.name || '플레이어 2';
            const isLatest = latestSlot === slotId;

            return (
              <div
                key={slotId}
                className={`rounded-xl border p-3.5 transition-colors ${
                  hasSlotData
                    ? isLatest
                      ? 'border-sky-400/70 bg-[#172138]'
                      : 'border-slate-700/90 bg-[#151d30]'
                    : 'border-dashed border-slate-700/80 bg-[#111726]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-slate-900 border border-slate-600 text-xs font-black text-sky-300">
                      슬롯 {slotId}
                    </span>
                    {isLatest && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-[11px] font-black text-amber-300">
                        최근 저장
                      </span>
                    )}
                    {isMulti && multiData ? (
                      <span className="text-sm font-black text-white">
                        P1 {p1Name} vs P2 {p2Name}
                      </span>
                    ) : singleData && meta ? (
                      <span className="text-sm font-black text-white">
                        {meta.location} · VS {meta.trainerTitle}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-400">
                        비어 있는 슬롯 (저장된 기록 없음)
                      </span>
                    )}
                  </div>

                  {savedAt && (
                    <span className="text-[11px] font-bold text-slate-400 bg-slate-900/80 border border-slate-700 rounded-md px-2 py-0.5">
                      {formatSavedTime(savedAt)}
                    </span>
                  )}
                </div>

                {!isMulti && singleData && (
                  <>
                    <div className="text-xs text-slate-300 mt-1.5">
                      {isChampionCleared
                        ? '🏆 챔피언 클리어 상태'
                        : singleData.pendingDraft
                          ? '✨ 전설의 포켓몬 선택 대기 중'
                          : `내 파티 생존 ${aliveCount}/6 · 상대 남은 포켓몬 ${enemyAliveCount}/6`}
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2.5">
                      {singleData.snap.pt.map((mon, idx) => {
                        const pct = Math.max(0, Math.min(100, (mon.hp / mon.maxHp) * 100));
                        return (
                          <div
                            key={`${slotId}-${mon.id}-${idx}`}
                            className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-900/80 border border-slate-800 min-w-0"
                          >
                            <div className="w-8 h-8 rounded bg-slate-950/80 flex items-center justify-center shrink-0">
                              <MiniPartySprite mon={mon} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-bold text-white truncate">
                                {mon.nm}
                              </div>
                              <div className="flex gap-0.5 mt-0.5 overflow-hidden">
                                {mon.tp.slice(0, 1).map((t) => (
                                  <span
                                    key={t}
                                    className="px-1 rounded text-[8px] font-extrabold text-white"
                                    style={{ backgroundColor: TC[t] }}
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                                <div
                                  className={`h-full ${
                                    pct > 50
                                      ? 'bg-emerald-400'
                                      : pct > 20
                                        ? 'bg-amber-400'
                                        : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {isMulti && multiData && (
                  <>
                    <div className="text-xs text-slate-300 mt-1.5">
                      {multiData.snap.over && multiData.snap.winner
                        ? `🏆 P${multiData.snap.winner} ${multiData.snap.winner === 1 ? p1Name : p2Name} 승리`
                        : `P1 생존 ${p1Alive}/${multiData.snap.t1.length} · P2 생존 ${p2Alive}/${multiData.snap.t2.length} · 현재 차례: P${multiData.snap.perspective}`}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5">
                      {[
                        { label: 'P1', name: p1Name, team: multiData.snap.t1, cls: 'border-sky-500/40 text-sky-300' },
                        { label: 'P2', name: p2Name, team: multiData.snap.t2, cls: 'border-rose-500/40 text-rose-300' },
                      ].map((side) => (
                        <div
                          key={side.label}
                          className={`rounded-lg bg-slate-900/80 border ${side.cls} p-2`}
                        >
                          <div className="text-[10px] font-black mb-1 truncate">
                            {side.label} {side.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {side.team.map((mon, idx) => (
                              <div
                                key={`${slotId}-${side.label}-${mon.id}-${idx}`}
                                className="w-8 h-8 rounded bg-slate-950/85 border border-slate-800 flex items-center justify-center shrink-0"
                                title={`${mon.nm} (${mon.hp}/${mon.maxHp})`}
                              >
                                <MiniPartySprite mon={mon} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 mt-3">
                  {mode === 'save' && onSaveToSlot && (
                    <button
                      type="button"
                      onClick={() => onSaveToSlot(slotId)}
                      className="px-3.5 py-2 rounded-lg border border-emerald-400 bg-[linear-gradient(90deg,#059669,#0d9488)] hover:brightness-110 text-white text-xs font-black cursor-pointer transition-all"
                    >
                      {hasSlotData ? `💾 슬롯 ${slotId} 덮어쓰기 저장` : `💾 슬롯 ${slotId}에 저장`}
                    </button>
                  )}

                  {hasSlotData && mode !== 'save' && (
                    <button
                      type="button"
                      onClick={() => onLoadSlot(slotId)}
                      className="px-3.5 py-2 rounded-lg border border-emerald-400 bg-[linear-gradient(90deg,#059669,#0d9488)] hover:brightness-110 text-white text-xs font-black cursor-pointer transition-all"
                    >
                      ▶ 슬롯 {slotId} 이어하기
                    </button>
                  )}

                  {hasSlotData && (
                    <button
                      type="button"
                      onClick={() => onDeleteSlot(slotId)}
                      className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:border-rose-400/70 hover:text-rose-300 text-slate-400 text-xs font-bold cursor-pointer transition-colors"
                    >
                      삭제
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {(mode === 'boot' || mode === 'reset') && onStartFresh && (
            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onStartFresh}
                className="flex-1 py-3 px-4 rounded-xl border-2 border-rose-400/80 bg-[linear-gradient(90deg,#be123c,#dc2626)] hover:brightness-110 text-white text-sm sm:text-base font-black cursor-pointer transition-all"
              >
                🔄 처음부터 다시하기 (초기 파티)
              </button>
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-1">
            {isMulti
              ? `💾 멀티 배틀 전용 슬롯(최대 3개)에 싱글 배틀과 별도로 저장됩니다.${!hasAny ? ' (아직 저장된 멀티 기록이 없습니다)' : ''}`
              : `💾 최대 3개의 슬롯에 각 모험 시점을 영구 저장해 두고 언제든 원하는 슬롯으로 돌아올 수 있습니다.${!hasAny ? ' (아직 저장된 기록이 없습니다)' : ''}`}
          </p>
        </div>
      </div>
    </div>
  );
};
