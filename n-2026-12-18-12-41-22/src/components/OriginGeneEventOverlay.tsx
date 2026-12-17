import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import { BIRD_TRIO_IDS, TC, getCanonicalSpeciesId } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

export interface OriginGeneEventData {
  birds: Pokemon[];
  mew: Pokemon;
  mewtwo: Pokemon;
}

interface OriginGeneEventOverlayProps {
  event: OriginGeneEventData;
  currentParty: Pokemon[];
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
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_16px_rgba(232,121,249,0.55)] ${className}`}
    />
  );
};

const PSYSHOCK_NEEDLES = [
  { left: '16%', delay: '0s' },
  { left: '30%', delay: '0.18s' },
  { left: '44%', delay: '0.07s' },
  { left: '56%', delay: '0.24s' },
  { left: '70%', delay: '0.12s' },
  { left: '84%', delay: '0.3s' },
];

export const OriginGeneEventOverlay: React.FC<OriginGeneEventOverlayProps> = ({
  event,
  currentParty,
  ownerLabel,
  onComplete,
}) => {
  // Phase 0: 3 Legendary Birds resonate
  // Phase 1: Psyshock erupts across the psychic field
  // Phase 2: Mew & Mewtwo materialize out of the Psyshock shockwaves
  // Phase 3: Interactive party recruitment ready
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  const toRecruit = useMemo(() => {
    const list: Pokemon[] = [];
    if (!currentParty.some((m) => getCanonicalSpeciesId(m.id) === 151)) {
      list.push(event.mew);
    }
    if (!currentParty.some((m) => getCanonicalSpeciesId(m.id) === 150)) {
      list.push(event.mewtwo);
    }
    return list;
  }, [currentParty, event.mew, event.mewtwo]);

  const freeSlots = Math.max(0, 6 - currentParty.length);
  const neededReplacements = Math.max(0, toRecruit.length - freeSlots);

  const replaceableIndices = useMemo(() => {
    const indices: number[] = [];
    currentParty.forEach((m, idx) => {
      const cid = getCanonicalSpeciesId(m.id);
      if (!(BIRD_TRIO_IDS as readonly number[]).includes(cid) && cid !== 150 && cid !== 151) {
        indices.push(idx);
      }
    });
    return indices;
  }, [currentParty]);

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
      battleSound.signatureMove('사이코키네시스', false);
      battleSound.hit(2, true);
    }, 1150);

    let t2Sub = 0;
    const t2 = window.setTimeout(() => {
      setPhase(2);
      battleSound.mewHighCry(false);
      battleSound.shinySparkle();
      t2Sub = window.setTimeout(() => battleSound.uiMenu('GIMMICK', true), 280);
    }, 2950);

    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.powerUp();
    }, 4350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t2Sub);
      window.clearTimeout(t3);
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
    if (toRecruit.length === 0) return [...currentParty];
    const nextTeam = [...currentParty];
    let recruitCursor = 0;

    for (const slotIdx of selectedReplaceSlots) {
      if (recruitCursor >= toRecruit.length) break;
      nextTeam[slotIdx] = toRecruit[recruitCursor++];
    }

    while (recruitCursor < toRecruit.length && nextTeam.length < 6) {
      nextTeam.push(toRecruit[recruitCursor++]);
    }
    return nextTeam;
  };

  const titleText =
    phase === 0
      ? '전설의 새 삼총사(프리져 · 파이어 · 썬더)의 유전자가 공명한다!'
      : phase === 1
        ? '공명하는 유전자 속에서 강렬한 「사이코 쇼크」가 작렬한다!!'
        : '사이코 쇼크의 빛 속에서 뮤와 뮤츠가 모습을 드러냈다!';

  const subText =
    phase === 0
      ? '관동지방 세 전설의 새가 모여 모든 포켓몬의 유전자를 일깨우고 있습니다.'
      : phase === 1
        ? '시공간을 가르는 에스퍼 결정 파동이 전장을 뒤흔듭니다!'
        : toRecruit.length === 0
          ? '이미 뮤와 뮤츠가 모두 파티에 합류해 있습니다!'
          : neededReplacements > 0
            ? `${toRecruit.map((m) => m.nm).join(' · ')} 영입을 위해 교체할 포켓몬 ${neededReplacements}마리를 선택하세요.`
            : `${toRecruit.map((m) => m.nm).join(' · ')}를 파티 빈 슬롯에 바로 영입할 수 있습니다!`;

  const canConfirm = phase >= 3 && selectedReplaceSlots.length >= neededReplacements;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#060312]/95 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="모든 포켓몬의 유전자 뮤와 뮤츠 영입 이벤트"
    >
      {/* Background psychic aura: Origin DNA Helix · Elemental Tri-Force · Esper Nebula */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`absolute left-[20%] w-[420px] h-[420px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-pink-500/30 scale-125'
              : phase >= 1
                ? 'bg-fuchsia-500/34 scale-115'
                : 'bg-pink-500/14 scale-90'
          }`}
        />
        <div
          className={`absolute right-[20%] w-[420px] h-[420px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2
              ? 'bg-purple-500/32 scale-125'
              : phase >= 1
                ? 'bg-violet-500/34 scale-115'
                : 'bg-purple-500/14 scale-90'
          }`}
        />
        <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-55">
          <defs>
            <radialGradient id="originNebulaGrad" cx="50%" cy="46%" r="62%">
              <stop offset="0%" stopColor="rgba(217,70,239,0.24)" />
              <stop offset="55%" stopColor="rgba(126,34,206,0.16)" />
              <stop offset="100%" stopColor="rgba(6,3,18,0.94)" />
            </radialGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#originNebulaGrad)" />
          {/* Left Cosmic DNA Double Helix */}
          <path d="M125,40 C195,140 55,240 125,340 C195,440 55,540 125,680" fill="none" stroke="rgba(244,114,182,0.5)" strokeWidth="3" />
          <path d="M125,40 C55,140 195,240 125,340 C55,440 195,540 125,680" fill="none" stroke="rgba(168,85,247,0.5)" strokeWidth="3" />
          {[110, 190, 290, 390, 490, 590].map((ry) => (
            <line key={`hl-${ry}`} x1="88" y1={ry} x2="162" y2={ry} stroke="rgba(245,208,254,0.38)" strokeWidth="2" />
          ))}
          {/* Right Cosmic DNA Double Helix */}
          <path d="M1075,40 C1145,140 1005,240 1075,340 C1145,440 1005,540 1075,680" fill="none" stroke="rgba(192,132,252,0.5)" strokeWidth="3" />
          <path d="M1075,40 C1005,140 1145,240 1075,340 C1005,440 1145,540 1075,680" fill="none" stroke="rgba(244,114,182,0.5)" strokeWidth="3" />
          {[110, 190, 290, 390, 490, 590].map((ry) => (
            <line key={`hr-${ry}`} x1="1038" y1={ry} x2="1112" y2={ry} stroke="rgba(233,213,255,0.38)" strokeWidth="2" />
          ))}
          {/* Elemental Bird Tri-Force Resonance Rings */}
          <circle cx="600" cy="360" r="285" fill="none" stroke="rgba(56,189,248,0.2)" strokeWidth="2" strokeDasharray="10 14" />
          <circle cx="600" cy="360" r="235" fill="none" stroke="rgba(249,115,22,0.2)" strokeWidth="2" strokeDasharray="12 10" />
          <circle cx="600" cy="360" r="185" fill="none" stroke="rgba(250,204,21,0.22)" strokeWidth="2" />
        </svg>
        <div
          className="leg-rays absolute w-[1000px] h-[1000px] opacity-38"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 22deg, rgba(244,114,182,0.44) 26deg 42deg, transparent 46deg 115deg, rgba(168,85,247,0.44) 120deg 138deg, transparent 142deg 220deg, rgba(56,189,248,0.38) 225deg 244deg, transparent 248deg 315deg, rgba(232,121,249,0.42) 320deg 340deg, transparent 344deg 360deg)',
          }}
        />
        <div className="recruit-ring-rev absolute w-[460px] h-[460px] rounded-full border-2 border-dashed border-fuchsia-300/35" />
        <div className="recruit-beam absolute left-1/2 bottom-0 w-44 h-[74vh] bg-gradient-to-t from-fuchsia-500/35 via-pink-400/18 to-transparent blur-md" />
      </div>

      <div className="recruit-aura-pulse relative z-10 w-full max-w-[820px] my-auto rounded-2xl border-2 border-fuchsia-300/85 bg-[#0e0b20]/96 p-5 sm:p-6 text-center shadow-[0_0_95px_rgba(217,70,239,0.4)] overflow-hidden">
        {phase === 1 && (
          <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30 opacity-75" />
        )}

        {/* Top Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-pink-500/25 via-slate-800/70 to-purple-500/25 border border-fuchsia-300/60 text-fuchsia-100 text-xs font-black tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
          {ownerLabel
            ? `${ownerLabel} · 모든 포켓몬의 유전자`
            : '모든 포켓몬의 유전자 · ORIGIN GENE'}
        </div>

        <h2 className="text-lg sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_10px_rgba(232,121,249,0.45)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Three Legendary Birds Row */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 max-w-[520px] mx-auto">
          {event.birds.map((mon) => (
            <div
              key={mon.id}
              className={`rounded-xl border-2 p-2 flex flex-col items-center transition-all duration-500 ${
                phase >= 1
                  ? 'border-fuchsia-400/80 bg-fuchsia-950/30 shadow-[0_0_22px_rgba(217,70,239,0.32)]'
                  : 'border-sky-400/60 bg-slate-900/85'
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

        {/* Center Stage: Psyshock Eruption -> Twin Mew & Mewtwo Chambers */}
        {phase < 2 ? (
          <div className="relative mt-4 min-h-[215px] rounded-2xl border-2 border-fuchsia-400/75 bg-[#160726] overflow-hidden flex flex-col items-center justify-center p-5 shadow-[0_0_40px_rgba(217,70,239,0.34)]">
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                phase >= 1 ? 'opacity-100' : 'opacity-25'
              }`}
              aria-hidden="true"
            >
              <div className="psyshock-ring" />
              <div
                className="psyshock-ring"
                style={{ animationDelay: '0.45s', width: '165px', height: '165px' }}
              />
              {PSYSHOCK_NEEDLES.map((nd, idx) => (
                <span
                  key={idx}
                  className="psyshock-needle"
                  style={{ left: nd.left, animationDelay: nd.delay }}
                />
              ))}
            </div>

            <div className="relative z-10 flex flex-col items-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-950/90 border border-fuchsia-300/75 text-xs font-black text-fuchsia-200 mb-3">
                <Zap className="w-3.5 h-3.5 text-pink-300" />
                {phase === 1 ? '사이코 쇼크 발동!' : '유전자 공명 개시'}
              </div>
              <div className="text-sm sm:text-base font-black text-pink-100 animate-pulse">
                {phase === 1
                  ? '💥 초고압 사이코 에너지가 실체화되어 전장을 관통한다!!'
                  : '삼새의 유전자 파동이 한곳으로 모이고 있습니다...'}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* LEFT: Mew */}
            <div className="relative min-h-[195px] rounded-2xl border-2 border-pink-400/80 bg-[#1e0a24] overflow-hidden flex flex-col items-center justify-center p-4 shadow-[0_0_32px_rgba(244,114,182,0.32)]">
              <div className="relative z-10 flex flex-col items-center johto-hooh-emerge">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-pink-400 text-slate-950 text-[10px] font-black mb-1">
                  모든 유전자의 기원
                </div>
                <EventMonSprite mon={event.mew} size={88} />
                <div className="text-lg font-black text-pink-200 mt-1">
                  {event.mew.shiny ? '✨ ' : ''}
                  {event.mew.nm}
                </div>
                <div className="flex items-center justify-center gap-1 mt-1">
                  {event.mew.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-[11px] font-num font-black text-emerald-300 ml-1">
                    HP {event.mew.maxHp}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                  {event.mew.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-pink-400/50 text-[10px] font-bold text-pink-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT: Mewtwo */}
            <div className="relative min-h-[195px] rounded-2xl border-2 border-purple-400/80 bg-[#130a29] overflow-hidden flex flex-col items-center justify-center p-4 shadow-[0_0_32px_rgba(168,85,247,0.34)]">
              <div className="relative z-10 flex flex-col items-center johto-lugia-emerge">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-purple-400 text-slate-950 text-[10px] font-black mb-1">
                  최강의 유전자 포켓몬
                </div>
                <EventMonSprite mon={event.mewtwo} size={90} />
                <div className="text-lg font-black text-purple-200 mt-1">
                  {event.mewtwo.shiny ? '✨ ' : ''}
                  {event.mewtwo.nm}
                </div>
                <div className="flex items-center justify-center gap-1 mt-1">
                  {event.mewtwo.tp.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: TC[t] }}
                    >
                      {t}
                    </span>
                  ))}
                  <span className="text-[11px] font-num font-black text-emerald-300 ml-1">
                    HP {event.mewtwo.maxHp}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                  {event.mewtwo.mv.map((mv) => (
                    <span
                      key={mv.name}
                      className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-purple-400/50 text-[10px] font-bold text-purple-100"
                    >
                      {mv.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Party Recruitment Slot Picker (Phase 3+) */}
        {phase >= 3 && neededReplacements > 0 && (
          <div className="mt-4 rounded-xl border border-fuchsia-400/45 bg-slate-950/75 p-3 text-left">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-fuchsia-200">
                영입 교체 슬롯 선택 ({selectedReplaceSlots.length} / {neededReplacements}마리 선택)
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                삼새(프리져 · 파이어 · 썬더)는 공명 유지를 위해 고정
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {currentParty.map((mon, idx) => {
                const cid = getCanonicalSpeciesId(mon.id);
                const isLockedMember =
                  (BIRD_TRIO_IDS as readonly number[]).includes(cid) || cid === 150 || cid === 151;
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
                          ? 'border-fuchsia-400 bg-fuchsia-950/55 shadow-[0_0_14px_rgba(217,70,239,0.35)] cursor-pointer'
                          : 'border-slate-700 bg-slate-900/80 hover:border-fuchsia-300/60 cursor-pointer'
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

        {/* Confirm Recruitment / Pass */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              battleSound.uiMenu('CONFIRM');
              onComplete(buildFinalTeam());
            }}
            className="flex-1 py-3 rounded-xl border-2 border-fuchsia-300 bg-[linear-gradient(90deg,#db2777,#9333ea,#6366f1)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_24px_rgba(217,70,239,0.4)]"
          >
            {phase < 3
              ? '모든 포켓몬의 유전자 각성 중...'
              : toRecruit.length === 0
                ? '✨ 유전자 시너지 각성 완료!'
                : `✨ ${toRecruit.map((m) => m.nm).join(' · ')} 파티에 영입하기!`}
          </button>
          {phase >= 3 && toRecruit.length > 0 && (
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                onComplete([...currentParty]);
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
