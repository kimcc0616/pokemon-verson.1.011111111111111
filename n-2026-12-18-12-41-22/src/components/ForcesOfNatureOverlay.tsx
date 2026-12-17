import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CloudLightning, Sparkles } from 'lucide-react';
import {
  FORCES_CANONICAL_IDS,
  TC,
  createEnamorusTherian,
  getCanonicalSpeciesId,
  transformForceMonToTherian,
} from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

interface ForcesOfNatureOverlayProps {
  party: Pokemon[];
  ownerLabel?: string;
  onConfirm: (replaceSlotIndex: number | null) => void;
}

const MiniAnimatedSprite: React.FC<{ mon: Pokemon; size?: number }> = ({
  mon,
  size = 64,
}) => {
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
      className="object-contain [image-rendering:pixelated] drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
    />
  );
};

export const ForcesOfNatureOverlay: React.FC<ForcesOfNatureOverlayProps> = ({
  party,
  ownerLabel,
  onConfirm,
}) => {
  const enamorus = useMemo(() => createEnamorusTherian(), []);

  const incarnateTrio = useMemo(() => {
    const map = new Map<number, Pokemon>();
    for (const m of party) {
      const cid = getCanonicalSpeciesId(m.id);
      if ((cid === 641 || cid === 642 || cid === 645) && !map.has(cid)) {
        map.set(cid, m);
      }
    }
    return [641, 642, 645]
      .map((id) => map.get(id))
      .filter((m): m is Pokemon => Boolean(m))
      .map((before) => ({
        before,
        after: transformForceMonToTherian({ ...before }),
      }));
  }, [party]);

  const hasEmptySlot = party.length < 6;
  const defaultSlot = useMemo<number | null>(() => {
    if (hasEmptySlot) return null;
    const nonForceIdx = party.findIndex(
      (m) => !(FORCES_CANONICAL_IDS as readonly number[]).includes(getCanonicalSpeciesId(m.id))
    );
    return nonForceIdx >= 0 ? nonForceIdx : party.length - 1;
  }, [hasEmptySlot, party]);

  const [selectedSlot, setSelectedSlot] = useState<number | null>(defaultSlot);

  useEffect(() => {
    battleSound.shinySparkle();
  }, []);

  const selectedIsForceTrio =
    selectedSlot !== null &&
    party[selectedSlot] &&
    [641, 642, 645].includes(getCanonicalSpeciesId(party[selectedSlot].id));

  return (
    <div className="fixed inset-0 z-[135] bg-black/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      {/* Detailed Atmospheric Backdrop: Abundant Shrine · Tempest Gale · Thunder & Spring Blossom */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div className="absolute left-[18%] w-[420px] h-[420px] rounded-full bg-emerald-500/22 blur-3xl" />
        <div className="absolute right-[18%] w-[420px] h-[420px] rounded-full bg-pink-500/22 blur-3xl" />
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-55">
          <defs>
            <linearGradient id="forcesTempestSky" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(6,78,59,0.48)" />
              <stop offset="50%" stopColor="rgba(15,23,42,0.75)" />
              <stop offset="100%" stopColor="rgba(131,24,67,0.45)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#forcesTempestSky)" />
          {/* Swirling Tempest Gale Ribbons */}
          <path d="M-40,240 Q280,120 620,250 T1240,200" fill="none" stroke="rgba(52,211,153,0.4)" strokeWidth="4" />
          <path d="M-40,510 Q340,610 720,460 T1240,520" fill="none" stroke="rgba(244,114,182,0.38)" strokeWidth="3.5" />
          {/* Thundurus Golden Lightning Cracks */}
          <polyline points="220,30 185,140 240,155 190,280" fill="none" stroke="rgba(250,204,21,0.5)" strokeWidth="3" />
          <polyline points="980,45 940,150 1005,170 955,275" fill="none" stroke="rgba(250,204,21,0.45)" strokeWidth="2.5" />
          {/* Ancient Abundant Shrine Gate Silhouette */}
          <rect x="495" y="455" width="210" height="16" rx="4" fill="rgba(52,211,153,0.22)" />
          <rect x="520" y="485" width="160" height="10" fill="rgba(52,211,153,0.18)" />
          <rect x="530" y="471" width="14" height="249" fill="rgba(52,211,153,0.16)" />
          <rect x="656" y="471" width="14" height="249" fill="rgba(52,211,153,0.16)" />
          {/* Drifting Spring Blossom Petals */}
          {[
            [160, 420],
            [290, 290],
            [880, 310],
            [1010, 440],
            [740, 175],
            [430, 190],
          ].map(([px, py], i) => (
            <ellipse key={i} cx={px} cy={py} rx="9" ry="4.5" transform={`rotate(${i * 34} ${px} ${py})`} fill="rgba(249,168,212,0.55)" />
          ))}
        </svg>
        <div
          className="leg-rays absolute w-[980px] h-[980px] opacity-34"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(52,211,153,0.44) 26deg 44deg, transparent 48deg 120deg, rgba(244,114,182,0.42) 125deg 142deg, transparent 146deg 225deg, rgba(250,204,21,0.38) 230deg 248deg, transparent 252deg 360deg)',
          }}
        />
        <div className="recruit-ring-rev absolute w-[480px] h-[480px] rounded-full border-2 border-dashed border-emerald-300/35" />
      </div>

      <div className="recruit-aura-pulse relative z-10 w-full max-w-[780px] rounded-2xl border-[3px] border-emerald-300/85 bg-[linear-gradient(155deg,#081c24_0%,#0f172a_48%,#1e1b4b_100%)] shadow-[0_0_90px_rgba(16,185,129,0.38)] overflow-hidden my-auto">
        {/* Top Banner */}
        <div className="px-5 py-4 border-b border-emerald-400/30 bg-[linear-gradient(90deg,rgba(16,185,129,0.18),rgba(56,189,248,0.14),rgba(168,85,247,0.16))] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/60 text-emerald-200 text-[11px] font-black mb-1">
              <CloudLightning className="w-3.5 h-3.5" />
              {ownerLabel ? `${ownerLabel} · ` : ''}화신의 계약 발현!
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white">
              로스 사신 공명 · 영물폼 각성 &amp; 러브로스 강림!
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              토네로스 · 볼트로스 · 랜드로스가 모두 모여 <strong className="text-emerald-300">영물폼</strong>으로 변하고,{' '}
              <strong className="text-pink-300">러브로스(영물폼)</strong>를 파티 포켓몬과 교체할 수 있습니다!
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Incarnate -> Therian Trio + Enamorus Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Trio Transformation */}
            <div className="rounded-xl border border-emerald-400/40 bg-slate-950/65 p-3">
              <div className="text-[11px] font-black text-emerald-300 mb-2">
                바람 · 번개 · 땅의 화신 → 영물폼 각성
              </div>
              <div className="space-y-2">
                {incarnateTrio.map(({ before, after }) => (
                  <div
                    key={before.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/80 border border-slate-700/80 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MiniAnimatedSprite mon={before} size={42} />
                      <div className="text-[11px] font-bold text-slate-400 truncate">
                        {before.nm}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MiniAnimatedSprite mon={after} size={46} />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-emerald-200 truncate">
                          {after.nm}
                        </div>
                        <div className="flex gap-1 mt-0.5">
                          {after.tp.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-[1px] rounded text-[9px] font-black text-white"
                              style={{ backgroundColor: TC[t] }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Enamorus Arrival & Pact Description */}
            <div className="rounded-xl border border-pink-400/50 bg-[linear-gradient(155deg,rgba(131,24,67,0.28),rgba(15,23,42,0.85))] p-3 flex flex-col justify-between gap-2.5">
              <div>
                <div className="text-[11px] font-black text-pink-300 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  사랑과 증오의 화신 합류
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-slate-950/65 border border-pink-400/40 p-2.5">
                  <MiniAnimatedSprite mon={enamorus} size={66} />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">{enamorus.nm}</div>
                    <div className="flex gap-1 mt-1">
                      {enamorus.tp.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded text-[10px] font-black text-white"
                          style={{ backgroundColor: TC[t] }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="text-[10px] font-bold text-slate-300 mt-1">
                      HP {enamorus.maxHp} · 특공 {enamorus.st.spa} · 방어 {enamorus.st.def}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/45 p-2.5 text-[11px] text-emerald-100 leading-relaxed">
                <div className="font-black text-emerald-300 mb-0.5">
                  ☁️ 시너지 「화신의 계약」 (영물폼 4마리 집합 시)
                </div>
                로스 시리즈가 상대 포켓몬에게 상태이상이 없을 때 턴 종료 시 <strong>50% 확률</strong>로 상대 위에 구름이 생겨{' '}
                <span className="text-yellow-300 font-bold">마비(무시무시하게 큰 낙뢰)</span> ·{' '}
                <span className="text-cyan-300 font-bold">혼란(날카롭고 커다란 태풍)</span> ·{' '}
                <span className="text-purple-300 font-bold">독(보라색 산성비)</span> 중 하나를 내립니다!
              </div>
            </div>
          </div>

          {/* Swap Slot Selector */}
          <div className="rounded-xl border border-slate-700/90 bg-slate-950/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-xs font-black text-white">
                러브로스(영물폼)를 넣을 파티 슬롯을 선택하세요
              </div>
              {selectedIsForceTrio && (
                <span className="text-[11px] font-bold text-amber-300">
                  ⚠ 로스 삼신 중 1마리를 교체하면 4마리 시너지 「화신의 계약」이 발동하지 않습니다!
                </span>
              )}
            </div>

            {hasEmptySlot && (
              <button
                type="button"
                onClick={() => {
                  battleSound.click();
                  setSelectedSlot(null);
                }}
                className={`w-full mb-2 px-3 py-2 rounded-xl border-2 text-left text-xs font-black cursor-pointer transition-all ${
                  selectedSlot === null
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                + 빈 파티 슬롯({party.length + 1}번)에 러브로스(영물폼) 바로 합류시키기 (추천)
              </button>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {party.map((mon, idx) => {
                const cid = getCanonicalSpeciesId(mon.id);
                const isTrio = cid === 641 || cid === 642 || cid === 645;
                const isSelected = selectedSlot === idx;
                return (
                  <button
                    key={`${mon.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      battleSound.click();
                      setSelectedSlot(idx);
                    }}
                    className={`rounded-xl border-2 p-2 text-left flex items-center gap-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-pink-400 bg-pink-500/20 shadow-[0_0_16px_rgba(244,114,182,0.3)]'
                        : isTrio
                          ? 'border-emerald-500/35 bg-emerald-950/25 opacity-80 hover:border-amber-400'
                          : 'border-slate-700 bg-slate-900/80 hover:border-sky-400/70'
                    }`}
                  >
                    <MiniAnimatedSprite mon={mon} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-slate-400">
                        {idx + 1}번 슬롯 {isTrio ? '· 삼신(영물폼 각성)' : '· 교체 추천'}
                      </div>
                      <div className="text-xs font-black text-white truncate">
                        {mon.nm}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Confirm */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#080d1a] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              battleSound.powerUp();
              onConfirm(selectedSlot);
            }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-pink-500 hover:brightness-110 text-white text-xs sm:text-sm font-black shadow-[0_0_20px_rgba(16,185,129,0.45)] cursor-pointer transition-all"
          >
            {selectedSlot === null
              ? '영물폼 3마리 각성 & 러브로스 합류 완료!'
              : `${party[selectedSlot]?.nm ?? '선택 슬롯'} → 러브로스(영물폼) 교체 & 각성 완료!`}
          </button>
        </div>
      </div>
    </div>
  );
};
