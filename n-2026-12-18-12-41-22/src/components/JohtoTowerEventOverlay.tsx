import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Sparkles, Wind } from 'lucide-react';
import { JOHTO_BEAST_IDS, TC, getCanonicalSpeciesId } from '../data/pokemonData';
import type { JohtoTowerEventData } from '../data/multiData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

interface JohtoTowerEventOverlayProps {
  event: JohtoTowerEventData;
  currentParty?: Pokemon[];
  ownerLabel?: string;
  onComplete: (finalTeam: Pokemon[]) => void;
}

const EventMonSprite: React.FC<{ mon: Pokemon; size?: number; className?: string }> = ({
  mon,
  size = 86,
  className = '',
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
        className={`flex items-center justify-center text-4xl ${className}`}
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
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(255,255,255,0.45)] ${className}`}
    />
  );
};

const LEFT_FLAME_TONGUES = [
  { left: '10%', h: '76%', w: '28px', delay: '0s', dur: '1.1s' },
  { left: '26%', h: '92%', w: '36px', delay: '0.18s', dur: '0.95s' },
  { left: '46%', h: '98%', w: '44px', delay: '0.07s', dur: '1.15s' },
  { left: '66%', h: '88%', w: '34px', delay: '0.26s', dur: '1.0s' },
  { left: '82%', h: '72%', w: '26px', delay: '0.12s', dur: '1.2s' },
];

const LEFT_EMBERS = [
  { left: '16%', top: '76%', delay: '0s' },
  { left: '34%', top: '68%', delay: '0.25s' },
  { left: '52%', top: '78%', delay: '0.45s' },
  { left: '70%', top: '64%', delay: '0.15s' },
  { left: '84%', top: '72%', delay: '0.6s' },
  { left: '44%', top: '52%', delay: '0.35s' },
];

export const JohtoTowerEventOverlay: React.FC<JohtoTowerEventOverlayProps> = ({
  event,
  currentParty,
  ownerLabel,
  onComplete,
}) => {
  // Phase 0: 3 Beasts resonate
  // Phase 1: Left Fire Energy Gathers Inward & Right Gray Storm Swirls Violently
  // Phase 2: Yellow Ho-Oh eyes & Blue Lugia eyes gleam inside (no central star)
  // Phase 3: Ho-Oh emerges from inside the flames & Storm clears as Lugia emerges
  // Phase 4: Interactive Recruitment ready
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(0);

  const partyList = useMemo(
    () =>
      currentParty && currentParty.length > 0
        ? currentParty
        : [...event.beasts, ...event.keptOthers, ...event.removedOthers],
    [currentParty, event.beasts, event.keptOthers, event.removedOthers]
  );

  const guardiansToRecruit = useMemo(() => {
    const list: Pokemon[] = [];
    if (!partyList.some((m) => getCanonicalSpeciesId(m.id) === 250)) {
      list.push(event.hoOh);
    }
    if (!partyList.some((m) => getCanonicalSpeciesId(m.id) === 249)) {
      list.push(event.lugia);
    }
    return list;
  }, [partyList, event.hoOh, event.lugia]);

  const freeSlots = Math.max(0, 6 - partyList.length);
  const neededReplacements = Math.max(0, guardiansToRecruit.length - freeSlots);

  const replaceableIndices = useMemo(() => {
    const indices: number[] = [];
    partyList.forEach((m, idx) => {
      const cid = getCanonicalSpeciesId(m.id);
      if (!(JOHTO_BEAST_IDS as readonly number[]).includes(cid) && cid !== 249 && cid !== 250) {
        indices.push(idx);
      }
    });
    return indices;
  }, [partyList]);

  const [selectedReplaceSlots, setSelectedReplaceSlots] = useState<number[]>(() =>
    replaceableIndices.slice(0, neededReplacements)
  );

  useEffect(() => {
    setSelectedReplaceSlots(replaceableIndices.slice(0, neededReplacements));
  }, [replaceableIndices, neededReplacements]);

  useEffect(() => {
    battleSound.powerUp();

    const t1 = window.setTimeout(() => {
      setPhase(1);
      battleSound.uiMenu('GIMMICK', true);
    }, 1250);

    const t2 = window.setTimeout(() => {
      setPhase(2);
      battleSound.shinySparkle();
    }, 2850);

    let t3Sub = 0;
    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.signatureMove('성스러운불꽃', false);
      battleSound.shinySparkle();
      t3Sub = window.setTimeout(() => battleSound.signatureMove('에어로블라스트', false), 360);
    }, 4450);

    const t4 = window.setTimeout(() => {
      setPhase(4);
      battleSound.powerUp();
    }, 5850);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t3Sub);
      window.clearTimeout(t4);
    };
  }, []);

  const toggleReplaceSlot = (idx: number) => {
    if (neededReplacements === 0) return;
    battleSound.click();
    setSelectedReplaceSlots((prev) => {
      if (prev.includes(idx)) {
        return prev.filter((i) => i !== idx);
      }
      if (prev.length >= neededReplacements) {
        return [...prev.slice(1), idx];
      }
      return [...prev, idx];
    });
  };

  const buildFinalTeam = (): Pokemon[] => {
    if (guardiansToRecruit.length === 0) return [...partyList];
    const nextTeam = [...partyList];
    let cursor = 0;

    for (const slotIdx of selectedReplaceSlots) {
      if (cursor >= guardiansToRecruit.length) break;
      nextTeam[slotIdx] = guardiansToRecruit[cursor++];
    }

    while (cursor < guardiansToRecruit.length && nextTeam.length < 6) {
      nextTeam.push(guardiansToRecruit[cursor++]);
    }
    return nextTeam;
  };

  const titleText =
    phase === 0
      ? '불탄탑의 삼신수(라이코 · 엔테이 · 스이쿤)가 공명한다!'
      : phase === 1
        ? '좌측에 불의 기운이 모여들고, 우측에 거센 폭풍우가 휘몰아친다!'
        : phase === 2
          ? '화염 속 황금빛 칠색조의 눈빛과 폭풍 속 푸른 루기아의 눈빛이 번뜩인다!'
          : '타오르는 화염과 걷히는 폭풍 속에서 칠색조 · 루기아가 나타났다!';

  const subText =
    phase === 0
      ? '성도지방 세 수호신의 기운이 고대의 두 탑을 깨우고 있습니다.'
      : phase === 1
        ? '응축되는 성스러운 불꽃과 맹렬한 소용돌이 폭풍이 최고조에 달합니다.'
        : phase === 2
          ? '화염과 폭풍 너머 두 수호신의 강렬한 안광이 빛납니다!'
          : guardiansToRecruit.length === 0
            ? '이미 칠색조와 루기아가 파티에 합류해 있습니다!'
            : neededReplacements > 0
              ? `${guardiansToRecruit.map((m) => m.nm).join(' · ')} 영입을 위해 교체할 포켓몬 ${neededReplacements}마리를 선택하세요.`
              : `${guardiansToRecruit.map((m) => m.nm).join(' · ')}를 파티에 바로 영입할 수 있습니다!`;

  const canConfirm = phase >= 4 && selectedReplaceSlots.length >= neededReplacements;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#03050c]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="성도 수호신 칠색조 루기아 영입 연출"
    >
      {/* Background twin aura: Twin Towers of Johto (Bell/Brass Fire vs Whirl Islands Storm) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`absolute left-[18%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-amber-500/32 scale-125'
              : phase >= 1
                ? 'bg-orange-600/26 scale-110'
                : 'bg-amber-500/14 scale-90'
          }`}
        />
        <div
          className={`absolute right-[18%] w-[440px] h-[440px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 3
              ? 'bg-sky-400/24 scale-110'
              : phase >= 1
                ? 'bg-slate-400/30 scale-115'
                : 'bg-slate-500/14 scale-90'
          }`}
        />
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-55">
          <defs>
            <linearGradient id="johtoSplitSky" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(124,45,18,0.45)" />
              <stop offset="48%" stopColor="rgba(15,23,42,0.5)" />
              <stop offset="100%" stopColor="rgba(14,116,144,0.38)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#johtoSplitSky)" />
          {/* Left: Burnt Brass Pagoda Multi-Tiered Roof Silhouette */}
          <g fill="rgba(251,146,60,0.18)" stroke="rgba(253,186,116,0.34)" strokeWidth="1.5">
            <polygon points="160,150 205,190 115,190" />
            <polygon points="160,210 225,255 95,255" />
            <polygon points="160,275 245,325 75,325" />
            <rect x="110" y="325" width="100" height="395" />
          </g>
          {/* Rising Rainbow Phoenix Ribbons (Left) */}
          <path d="M40,680 Q180,460 155,140" fill="none" stroke="rgba(251,191,36,0.36)" strokeWidth="3" strokeDasharray="10 12" />
          <path d="M260,700 Q210,480 285,220" fill="none" stroke="rgba(249,115,22,0.34)" strokeWidth="2.5" />
          {/* Right: Jagged Whirl Islands Lightning & Raging Ocean Waves */}
          <polyline points="990,45 950,150 1015,165 965,285" fill="none" stroke="rgba(125,211,252,0.55)" strokeWidth="3" />
          <polyline points="1085,75 1045,165 1095,180 1055,270" fill="none" stroke="rgba(224,242,254,0.42)" strokeWidth="2" />
          <path d="M640,615 Q740,545 835,610 T1030,605 T1200,615 L1200,720 L640,720 Z" fill="rgba(14,165,233,0.16)" stroke="rgba(125,211,252,0.34)" strokeWidth="2" />
          <path d="M680,655 Q780,595 880,655 T1080,650 T1200,660 L1200,720 L680,720 Z" fill="rgba(56,189,248,0.14)" />
        </svg>
        <div
          className="leg-rays absolute w-[980px] h-[980px] opacity-35"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(251,146,60,0.45) 26deg 42deg, transparent 46deg 115deg, rgba(56,189,248,0.42) 120deg 136deg, transparent 140deg 215deg, rgba(250,204,21,0.42) 220deg 238deg, transparent 242deg 315deg, rgba(148,163,184,0.4) 320deg 338deg, transparent 342deg 360deg)',
          }}
        />
        <div className="recruit-ring-rev absolute w-[480px] h-[480px] rounded-full border border-dashed border-amber-300/35" />
      </div>

      <div className="recruit-aura-pulse relative z-10 w-full max-w-[820px] my-auto rounded-2xl border-2 border-amber-300/85 bg-[#0b1120]/96 p-5 sm:p-6 text-center shadow-[0_0_95px_rgba(245,158,11,0.38)] overflow-hidden">
        {phase === 2 && (
          <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30 opacity-75" />
        )}

        {/* Top Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/25 via-slate-800/70 to-sky-500/25 border border-amber-300/60 text-amber-100 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          {ownerLabel
            ? `${ownerLabel} · 삼신수 공명 이벤트`
            : '삼신수 공명 이벤트 · GUARDIANS OF JOHTO'}
        </div>

        <h2 className="text-lg sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_10px_rgba(250,204,21,0.4)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Three Beasts Row */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 max-w-[520px] mx-auto">
          {event.beasts.map((mon) => (
            <div
              key={mon.id}
              className={`rounded-xl border-2 p-2 flex flex-col items-center transition-all duration-500 ${
                phase >= 2
                  ? 'border-amber-300/80 bg-amber-950/30 shadow-[0_0_22px_rgba(251,191,36,0.3)]'
                  : 'border-cyan-400/60 bg-slate-900/85'
              }`}
            >
              <EventMonSprite mon={mon} size={58} />
              <span className="text-[11px] font-black text-white mt-0.5">
                {mon.shiny ? '✨ ' : ''}
                {mon.nm}
              </span>
            </div>
          ))}
        </div>

        {/* Twin Chamber: Left = Fire Energy Gathers -> Ho-Oh Emerges Inside Flames, Right = Storm Swirls -> Storm Clears -> Lugia Emerges */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* LEFT: Fire Gathers Inward -> Ho-Oh Emerges From Inside Flames */}
          <div className="relative min-h-[215px] rounded-2xl border-2 border-orange-400/80 bg-[#1a0704] overflow-hidden flex flex-col items-center justify-center p-4 shadow-[0_0_36px_rgba(234,88,12,0.35)]">
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
                phase >= 1 ? 'opacity-100' : 'opacity-20'
              }`}
              aria-hidden="true"
            >
              <div className="johto-flame-backdrop" />
              {phase >= 1 && phase < 3 && (
                <>
                  <div className="johto-fire-gather-ring" />
                  <div className="johto-fire-gather-core" />
                </>
              )}
              {LEFT_FLAME_TONGUES.map((fl, idx) => (
                <div
                  key={idx}
                  className="johto-flame-tongue"
                  style={{
                    left: fl.left,
                    height: fl.h,
                    width: fl.w,
                    animationDelay: fl.delay,
                    animationDuration: fl.dur,
                  }}
                />
              ))}
              {LEFT_EMBERS.map((em, idx) => (
                <span
                  key={idx}
                  className="johto-flame-ember"
                  style={{ left: em.left, top: em.top, animationDelay: em.delay }}
                />
              ))}
            </div>

            {phase < 3 ? (
              <div className="relative z-10 flex flex-col items-center justify-center py-4">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-950/85 border border-orange-400/70 text-[10px] font-black text-amber-200 mb-3">
                  <Flame className="w-3 h-3 text-orange-400" />
                  방울탑 · 응축되는 화염
                </div>

                {phase >= 2 ? (
                  <div className="johto-eyes-wrap hooh-eyes" aria-label="칠색조의 노란빛 눈빛">
                    <div className="johto-eye-pair">
                      <span className="johto-eye hooh-eye left" />
                      <span className="johto-eye hooh-eye right" />
                    </div>
                  </div>
                ) : (
                  <div className="h-16 flex items-center justify-center text-xs font-black text-orange-200/85 animate-pulse">
                    {phase >= 1 ? '🔥 불의 기운이 하나로 모이고 있다...' : '불꽃의 기운 반응 중...'}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative z-10 flex flex-col items-center johto-hooh-emerge">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black mb-1">
                  무지개빛 수호신 · 화염 속 강림
                </div>
                <EventMonSprite mon={event.hoOh} size={92} />
                <div className="text-lg font-black text-amber-200 mt-1">
                  {event.hoOh.shiny ? '✨ ' : ''}
                  {event.hoOh.nm}
                </div>
                <div className="flex items-center justify-center gap-1 mt-1">
                  {event.hoOh.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-[11px] font-num font-black text-emerald-300 ml-1">
                    HP {event.hoOh.maxHp}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                  {event.hoOh.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-amber-400/50 text-[10px] font-bold text-amber-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Swirling Storm -> Clears/Parts -> Lugia Emerges */}
          <div className="relative min-h-[215px] rounded-2xl border-2 border-slate-400/80 bg-[#0c1424] overflow-hidden flex flex-col items-center justify-center p-4 shadow-[0_0_36px_rgba(148,163,184,0.32)]">
            <div
              className={`johto-storm-layer pointer-events-none absolute inset-0 ${
                phase >= 3 ? 'storm-clearing' : phase >= 1 ? 'opacity-100' : 'opacity-20'
              }`}
              aria-hidden="true"
            >
              <div className="johto-storm-backdrop" />
              <div className="johto-storm-vortex outer" />
              <div className="johto-storm-vortex inner" />
              <div className="johto-storm-gust g1" />
              <div className="johto-storm-gust g2" />
              <div className="johto-storm-gust g3" />
            </div>

            {phase < 3 ? (
              <div className="relative z-10 flex flex-col items-center justify-center py-4">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-400/70 text-[10px] font-black text-slate-200 mb-3">
                  <Wind className="w-3 h-3 text-sky-300" />
                  소용돌이섬 · 회색 폭풍우
                </div>

                {phase >= 2 ? (
                  <div className="johto-eyes-wrap lugia-eyes" aria-label="루기아의 푸른빛 눈빛">
                    <div className="johto-eye-pair">
                      <span className="johto-eye lugia-eye left" />
                      <span className="johto-eye lugia-eye right" />
                    </div>
                  </div>
                ) : (
                  <div className="h-16 flex items-center justify-center text-xs font-black text-slate-300/85 animate-pulse">
                    {phase >= 1 ? '🌪️ 거센 회색 폭풍우가 휘몰아친다...' : '폭풍의 기운 반응 중...'}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative z-10 flex flex-col items-center johto-lugia-emerge">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-sky-400 text-slate-950 text-[10px] font-black mb-1">
                  바다의 수호신 · 폭풍 너머 강림
                </div>
                <EventMonSprite mon={event.lugia} size={92} />
                <div className="text-lg font-black text-sky-200 mt-1">
                  {event.lugia.shiny ? '✨ ' : ''}
                  {event.lugia.nm}
                </div>
                <div className="flex items-center justify-center gap-1 mt-1">
                  {event.lugia.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-[11px] font-num font-black text-emerald-300 ml-1">
                    HP {event.lugia.maxHp}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                  {event.lugia.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-sky-400/50 text-[10px] font-bold text-sky-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Party Recruitment Slot Picker (Phase 4+) */}
        {phase >= 4 && neededReplacements > 0 && (
          <div className="mt-4 rounded-xl border border-amber-400/45 bg-slate-950/75 p-3 text-left">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-amber-200">
                영입 교체 슬롯 선택 ({selectedReplaceSlots.length} / {neededReplacements}마리 선택)
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                삼신수(라이코 · 엔테이 · 스이쿤)는 시너지 유지를 위해 고정
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {partyList.map((mon, idx) => {
                const cid = getCanonicalSpeciesId(mon.id);
                const isLockedMember =
                  (JOHTO_BEAST_IDS as readonly number[]).includes(cid) ||
                  cid === 249 ||
                  cid === 250;
                const isSelected = selectedReplaceSlots.includes(idx);
                return (
                  <button
                    key={`${mon.id}-${idx}`}
                    type="button"
                    disabled={isLockedMember}
                    onClick={() => toggleReplaceSlot(idx)}
                    className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition-all ${
                      isLockedMember
                        ? 'border-slate-800 bg-slate-900/50 opacity-55 cursor-not-allowed'
                        : isSelected
                          ? 'border-amber-400 bg-amber-950/50 shadow-[0_0_14px_rgba(251,191,36,0.32)] cursor-pointer'
                          : 'border-slate-700 bg-slate-900/80 hover:border-amber-300/60 cursor-pointer'
                    }`}
                  >
                    <EventMonSprite mon={mon} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-white truncate">{mon.nm}</div>
                      <div className="text-[10px] font-bold text-slate-400">
                        {isLockedMember ? '시너지 고정' : isSelected ? '✓ 교체 대상' : `HP ${mon.maxHp}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Continue / Recruit Buttons */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              battleSound.uiMenu('CONFIRM');
              onComplete(buildFinalTeam());
            }}
            className="flex-1 py-3 rounded-xl border-2 border-amber-300 bg-[linear-gradient(90deg,#ea580c,#f59e0b,#0284c7)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_24px_rgba(245,158,11,0.38)]"
          >
            {phase < 4
              ? '성도 수호신 강림 연출 진행 중...'
              : guardiansToRecruit.length === 0
                ? '✨ 칠색조 · 루기아 파티로 계속하기!'
                : `✨ ${guardiansToRecruit.map((m) => m.nm).join(' · ')} 파티에 영입하기!`}
          </button>
          {phase >= 4 && guardiansToRecruit.length > 0 && (
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                onComplete([...partyList]);
              }}
              className="sm:w-auto px-4 py-3 rounded-xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
            >
              영입 없이 유지
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

