import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { TC, unlockGreninjaBattleBond } from '../data/pokemonData';
import type { Pokemon } from '../types/battle';
import { battleSound } from '../utils/sound';
import { buildFrontAnimatedUrls } from '../utils/spriteSources';

export interface BattleBondAwakeningData {
  beforeMon: Pokemon;
  afterMon: Pokemon;
}

interface BattleBondAwakeningOverlayProps {
  event: BattleBondAwakeningData;
  currentParty?: Pokemon[];
  isRecruit?: boolean;
  onComplete: (finalTeam?: Pokemon[]) => void;
}

const BondEventSprite: React.FC<{ mon: Pokemon; size?: number; className?: string }> = ({
  mon,
  size = 112,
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
        className={`flex items-center justify-center text-5xl ${className}`}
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
      className={`object-contain [image-rendering:pixelated] drop-shadow-[0_0_24px_rgba(56,189,248,0.8)] ${className}`}
    />
  );
};

const BOND_SPARKLES = [
  { x: '6%', y: '18%', delay: '0s', size: 14 },
  { x: '90%', y: '16%', delay: '0.35s', size: 16 },
  { x: '12%', y: '82%', delay: '0.65s', size: 13 },
  { x: '88%', y: '78%', delay: '1.0s', size: 15 },
  { x: '50%', y: '-5%', delay: '0.2s', size: 18 },
  { x: '50%', y: '96%', delay: '0.8s', size: 14 },
  { x: '-3%', y: '50%', delay: '0.5s', size: 13 },
  { x: '97%', y: '48%', delay: '1.15s', size: 15 },
  { x: '22%', y: '8%', delay: '0.45s', size: 13 },
  { x: '78%', y: '90%', delay: '0.72s', size: 15 },
];

const BOND_BURST_STREAMS = [
  { left: '14%', top: '30%', tx: '-90px', ty: '-65px', delay: '0.02s', size: 16, color: '#38bdf8' },
  { left: '24%', top: '68%', tx: '-82px', ty: '52px', delay: '0.16s', size: 14, color: '#f87171' },
  { left: '36%', top: '20%', tx: '-42px', ty: '-85px', delay: '0.28s', size: 15, color: '#fde047' },
  { left: '50%', top: '16%', tx: '0px', ty: '-95px', delay: '0.1s', size: 18, color: '#e0f2fe' },
  { left: '64%', top: '22%', tx: '48px', ty: '-82px', delay: '0.22s', size: 15, color: '#38bdf8' },
  { left: '76%', top: '68%', tx: '86px', ty: '48px', delay: '0.12s', size: 14, color: '#f43f5e' },
  { left: '86%', top: '32%', tx: '92px', ty: '-60px', delay: '0.06s', size: 16, color: '#7dd3fc' },
  { left: '44%', top: '76%', tx: '-34px', ty: '72px', delay: '0.32s', size: 13, color: '#ffffff' },
  { left: '56%', top: '76%', tx: '34px', ty: '72px', delay: '0.38s', size: 13, color: '#fb7185' },
  { left: '18%', top: '50%', tx: '-96px', ty: '0px', delay: '0.24s', size: 15, color: '#38bdf8' },
  { left: '82%', top: '50%', tx: '96px', ty: '0px', delay: '0.26s', size: 15, color: '#f87171' },
] as const;

export const BattleBondAwakeningOverlay: React.FC<BattleBondAwakeningOverlayProps> = ({
  event,
  currentParty = [],
  isRecruit = false,
  onComplete,
}) => {
  // Phase 0: Greninja resonates with Kalos victory
  // Phase 1: Blue water vortex + crimson bond flash surges around Greninja
  // Phase 2: Transforms into Ash-Greninja + Ability changes to 유대변화!
  // Phase 3: Ready to confirm / recruit
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);
  const [flashBurst, setFlashBurst] = useState(false);

  const freeSlots = Math.max(0, 6 - currentParty.length);
  const needsReplacement = isRecruit && freeSlots === 0;
  const [selectedReplaceSlot, setSelectedReplaceSlot] = useState<number | null>(() =>
    needsReplacement ? (currentParty.length > 0 ? currentParty.length - 1 : null) : null
  );

  useEffect(() => {
    setSelectedReplaceSlot(
      needsReplacement ? (currentParty.length > 0 ? currentParty.length - 1 : null) : null
    );
  }, [needsReplacement, currentParty.length]);

  useEffect(() => {
    battleSound.powerUp();

    const t1 = window.setTimeout(() => {
      setPhase(1);
      battleSound.uiMenu('GIMMICK', true);
    }, 1300);

    const tFlash = window.setTimeout(() => {
      setFlashBurst(true);
      battleSound.shinySparkle();
      battleSound.hit(2, true);
    }, 2550);

    const t2 = window.setTimeout(() => {
      setPhase(2);
      setFlashBurst(false);
      battleSound.playGimmickSfx('BOND', 10117);
      battleSound.powerUp();
    }, 3150);

    const t3 = window.setTimeout(() => {
      setPhase(3);
      battleSound.shinySparkle();
    }, 4350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(tFlash);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const activeMon = phase >= 2 ? event.afterMon : event.beforeMon;

  const titleText = isRecruit
    ? phase === 0
      ? '승태와의 격전 끝에 전설의 「유대변화 개굴닌자」가 나타났다!'
      : phase === 1
        ? '푸른 물보라와 붉은 유대의 폭풍이 개굴닌자를 휘감는다!!'
        : '유대변화 개굴닌자를 지금 파티에 영입할 수 있다!'
    : phase === 0
      ? '개굴닌자와의 뜨거운 유대가 공명하기 시작한다!'
      : phase === 1
        ? '푸른 물보라와 붉은 유대의 빛이 개굴닌자를 휘감는다!!'
        : '개굴닌자의 특성이 「유대변화」로 바뀌었다!';

  const subText = isRecruit
    ? phase === 0
      ? '칼로스리그 준결승 돌파의 열기에 이끌려 특별한 개굴닌자가 강림합니다.'
      : phase === 1
        ? '거대한 물수리검 오라와 함께 지우개굴닌자의 힘이 폭발합니다!'
        : needsReplacement
          ? '파티에서 교체할 포켓몬 1마리를 선택해 유대변화 개굴닌자를 영입하세요!'
          : '빈 파티 슬롯에 유대변화 개굴닌자를 바로 합류시킬 수 있습니다!'
    : phase === 0
      ? '칼로스리그 준결승 승리를 통해 잠들어 있던 유대의 힘이 깨어납니다.'
      : phase === 1
        ? '강렬한 수류 이펙트와 함께 개굴닌자의 모습이 변화합니다!'
        : '개굴닌자가 이펙트와 함께 지우개굴닌자로 변하며 유대변화가 해금되었습니다!';

  const buildRecruitedTeam = (): Pokemon[] => {
    const bondedGreninja = unlockGreninjaBattleBond(event.beforeMon);
    const nextTeam = [...currentParty];
    if (nextTeam.length < 6) {
      nextTeam.push(bondedGreninja);
      return nextTeam;
    }
    if (
      selectedReplaceSlot !== null &&
      selectedReplaceSlot >= 0 &&
      selectedReplaceSlot < nextTeam.length
    ) {
      nextTeam[selectedReplaceSlot] = bondedGreninja;
    }
    return nextTeam;
  };

  const canConfirm = phase >= 3 && (!needsReplacement || selectedReplaceSlot !== null);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#020612]/96 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="유대변화 개굴닌자 이벤트"
    >
      {/* Flashy Multi-Layered Water Vortex & Crimson Bond Resonance Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center" aria-hidden="true">
        <div
          className={`w-[680px] h-[680px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2 || flashBurst
              ? 'bg-sky-400/38 scale-125'
              : phase === 1
                ? 'bg-cyan-400/30 scale-115'
                : 'bg-blue-500/22 scale-95'
          }`}
        />
        <div
          className={`absolute w-[480px] h-[480px] rounded-full blur-3xl transition-all duration-1000 ${
            phase >= 2 ? 'bg-rose-500/28 scale-125' : 'bg-indigo-500/16 scale-90'
          }`}
        />
        <div
          className="leg-rays absolute w-[960px] h-[960px] opacity-60"
          style={{
            background:
              phase >= 2 || flashBurst
                ? 'conic-gradient(from 0deg, transparent 0deg 14deg, rgba(56,189,248,0.68) 18deg 30deg, transparent 34deg 58deg, rgba(244,63,94,0.58) 62deg 76deg, transparent 80deg 120deg, rgba(250,204,21,0.45) 124deg 136deg, transparent 140deg 180deg, rgba(56,189,248,0.65) 184deg 196deg, transparent 200deg 240deg, rgba(244,63,94,0.55) 244deg 258deg, transparent 262deg 360deg)'
                : 'conic-gradient(from 0deg, transparent 0deg 20deg, rgba(56,189,248,0.48) 24deg 36deg, transparent 40deg 180deg, rgba(99,102,241,0.42) 186deg 198deg, transparent 202deg 360deg)',
          }}
        />
        {/* Expanding Shockwave Rings */}
        <div className="leg-burst absolute w-56 h-56 rounded-full border-4 border-sky-300/80" />
        <div
          className="leg-burst absolute w-56 h-56 rounded-full border-4 border-rose-400/75"
          style={{ animationDelay: '0.55s' }}
        />
        <div
          className="leg-burst absolute w-56 h-56 rounded-full border-2 border-amber-300/70"
          style={{ animationDelay: '1.1s' }}
        />
      </div>

      <div className="relative z-10 w-full max-w-[780px] my-auto rounded-2xl border-2 border-sky-400/85 bg-[#091224]/96 p-5 sm:p-6 text-center shadow-[0_0_110px_rgba(56,189,248,0.42)] overflow-hidden">
        {flashBurst && <div className="arceus-origin-flash pointer-events-none absolute inset-0 z-30" />}

        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-md bg-gradient-to-r from-sky-500/25 via-indigo-500/25 to-rose-500/25 border border-sky-300/70 text-sky-100 text-xs font-black tracking-wider shadow-[0_0_18px_rgba(56,189,248,0.3)]">
          <Sparkles className="w-3.5 h-3.5 text-rose-400" />
          {isRecruit
            ? '칼로스리그 준결승 돌파 · 유대변화 개굴닌자 영입 이벤트'
            : '칼로스리그 준결승 돌파 · 유대변화 각성'}
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-white mt-3 drop-shadow-[0_2px_14px_rgba(56,189,248,0.65)]">
          {titleText}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">{subText}</p>

        {/* Center Transformation / Recruitment Pedestal */}
        <div
          className={`relative mt-5 rounded-2xl border-2 p-5 transition-all duration-700 overflow-hidden ${
            phase >= 2
              ? 'border-sky-300 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.28),rgba(239,68,68,0.16),rgba(10,17,34,0.95))] shadow-[0_0_54px_rgba(56,189,248,0.48)]'
              : phase === 1
                ? 'border-cyan-300 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.25),rgba(15,23,42,0.94))] shadow-[0_0_38px_rgba(34,211,238,0.42)]'
                : 'border-slate-700 bg-slate-900/75'
          }`}
        >
          {/* Shooting Burst Particles upon Awakening */}
          {phase >= 2 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              {BOND_BURST_STREAMS.map((p, idx) => (
                <span
                  key={idx}
                  className="keldeo-starlight-particle absolute select-none leading-none"
                  style={
                    {
                      left: p.left,
                      top: p.top,
                      fontSize: `${p.size}px`,
                      color: p.color,
                      animationDelay: p.delay,
                      textShadow: `0 0 12px ${p.color}`,
                      '--tx': p.tx,
                      '--ty': p.ty,
                    } as React.CSSProperties
                  }
                >
                  ✦
                </span>
              ))}
            </div>
          )}

          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-6">
            <div className="relative w-48 h-48 flex items-center justify-center shrink-0">
              <div
                className="arceus-halo-glow"
                style={{
                  background:
                    phase >= 2
                      ? 'radial-gradient(circle, rgba(56,189,248,0.52), rgba(239,68,68,0.34), transparent 72%)'
                      : undefined,
                }}
                aria-hidden="true"
              />
              <div
                className="arceus-halo-rays"
                style={{
                  background:
                    phase >= 2
                      ? 'conic-gradient(from 0deg, transparent 0deg 16deg, rgba(56,189,248,0.7) 22deg 34deg, transparent 40deg 84deg, rgba(239,68,68,0.58) 90deg 104deg, transparent 110deg 180deg, rgba(56,189,248,0.65) 186deg 198deg, transparent 204deg 360deg)'
                      : undefined,
                }}
                aria-hidden="true"
              />
              <div
                className="arceus-sacred-ring"
                style={{ borderColor: phase >= 2 ? 'rgba(125,211,252,0.92)' : undefined }}
                aria-hidden="true"
              />
              <div
                className="arceus-sacred-ring-inner"
                style={{ borderColor: phase >= 2 ? 'rgba(248,113,113,0.88)' : undefined }}
                aria-hidden="true"
              />

              {phase >= 1 &&
                BOND_SPARKLES.map((sp, i) => (
                  <span
                    key={i}
                    className="arceus-light-sparkle pointer-events-none"
                    style={{
                      left: sp.x,
                      top: sp.y,
                      animationDelay: sp.delay,
                      fontSize: `${sp.size}px`,
                      color: i % 3 === 0 ? '#7dd3fc' : i % 3 === 1 ? '#f87171' : '#fde047',
                    }}
                    aria-hidden="true"
                  >
                    ✦
                  </span>
                ))}

              <div
                className={`relative z-10 w-36 h-36 rounded-full border-2 flex items-center justify-center transition-all duration-500 ${
                  phase >= 2
                    ? 'keldeo-reveal-emerge border-sky-300 bg-sky-400/20 shadow-[0_0_40px_rgba(56,189,248,0.75),inset_0_0_22px_rgba(239,68,68,0.48)]'
                    : phase === 1
                      ? 'border-cyan-300 bg-cyan-400/18 shadow-[0_0_28px_rgba(34,211,238,0.65)] animate-pulse'
                      : 'border-slate-600 bg-slate-800/50'
                }`}
              >
                <BondEventSprite mon={activeMon} size={118} />
              </div>
            </div>

            <div className="text-center sm:text-left max-w-[390px]">
              <div
                className={`inline-block px-3 py-0.5 rounded-md text-[11px] font-black ${
                  phase >= 2
                    ? 'bg-[linear-gradient(90deg,#0284c7,#ef4444)] text-white shadow-[0_0_16px_rgba(56,189,248,0.5)]'
                    : 'bg-slate-700 text-slate-200'
                }`}
              >
                {phase >= 2 ? '특성 각성: 유대변화 (BATTLE BOND)!' : '특성: 변환자재'}
              </div>
              <div className="text-2xl font-black text-white mt-1.5">
                {activeMon.shiny ? '✨ ' : ''}
                {activeMon.nm}
              </div>

              <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-1.5">
                {activeMon.tp.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: TC[t] }}
                  >
                    {t}
                  </span>
                ))}
                {phase >= 2 && (
                  <span className="text-xs font-num font-black text-emerald-300 ml-1">
                    HP {event.afterMon.maxHp} (+50)
                  </span>
                )}
              </div>

              {phase >= 2 ? (
                <div className="mt-2.5 space-y-1.5 text-left rounded-xl border border-sky-400/45 bg-slate-950/80 p-3 shadow-[0_0_24px_rgba(56,189,248,0.18)]">
                  <div className="text-[11px] font-black text-sky-300">
                    {isRecruit
                      ? '✨ 유대변화 개굴닌자 (지우개굴닌자 각성 가능) 합류!'
                      : '✨ 개굴닌자의 특성이 「유대변화」로 바뀌었다!'}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200 leading-snug">
                    • 체력 +50 상승 · 방어·특방 2랭크업 · 특공 80 → 공격 전환
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {event.afterMon.mv.map((mv) => (
                      <span
                        key={mv.name}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-sky-400/45 text-[10px] font-bold text-sky-100"
                      >
                        {mv.name}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1 flex items-center gap-1 text-[11px] font-black text-amber-300">
                    <Star className="w-3.5 h-3.5 fill-amber-300" />
                    칼로스리그 준결승 승리 보상: 소원의별 +3개!
                  </div>
                </div>
              ) : (
                <div className="mt-3 py-2 text-xs font-bold text-cyan-200/85 animate-pulse">
                  💧 유대의 에너지가 개굴닌자 주위로 폭발적으로 모이고 있습니다...
                </div>
              )}
            </div>
          </div>

          {/* Empty Slot / Replacement Selector for Recruit Mode */}
          {isRecruit && phase >= 3 && (
            <div className="relative z-10 mt-4 text-left">
              {freeSlots > 0 ? (
                <div className="rounded-xl border border-emerald-400/65 bg-emerald-950/40 px-3.5 py-2.5 text-xs font-bold text-emerald-100 text-center">
                  ✨ 파티 빈 슬롯({currentParty.length + 1}번)에 유대변화 개굴닌자를 바로 영입할 수 있습니다!
                </div>
              ) : (
                <div className="rounded-xl border border-sky-400/45 bg-slate-950/80 p-3">
                  <div className="text-xs font-black text-sky-200 mb-2 text-center">
                    유대변화 개굴닌자와 교체할 파티 포켓몬 1마리를 선택하세요
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {currentParty.map((pm, idx) => {
                      const selected = selectedReplaceSlot === idx;
                      return (
                        <button
                          key={`${pm.id}-${idx}`}
                          type="button"
                          onClick={() => {
                            battleSound.click();
                            setSelectedReplaceSlot(idx);
                          }}
                          className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                            selected
                              ? 'border-sky-400 bg-sky-950/60 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                              : 'border-slate-700 bg-slate-900/85 hover:border-sky-300/60'
                          }`}
                        >
                          <BondEventSprite mon={pm} size={40} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-black text-white truncate">
                              {pm.shiny ? '✨ ' : ''}
                              {pm.nm}
                            </div>
                            <div className="text-[10px] font-bold text-slate-300">
                              {selected ? '✓ 교체 선택됨' : `HP ${pm.maxHp}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Continue / Recruit Actions */}
        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          {isRecruit ? (
            <>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => {
                  battleSound.uiMenu('CONFIRM');
                  onComplete(buildRecruitedTeam());
                }}
                className="flex-1 py-3 rounded-xl border-2 border-sky-300 bg-[linear-gradient(90deg,#0284c7,#2563eb,#dc2626)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_28px_rgba(56,189,248,0.48)]"
              >
                {phase < 3
                  ? '유대변화 개굴닌자 각성 진행 중...'
                  : freeSlots > 0
                    ? '✨ 유대변화 개굴닌자 파티에 영입하고 계속하기!'
                    : selectedReplaceSlot !== null
                      ? `✨ ${currentParty[selectedReplaceSlot].nm} → 유대변화 개굴닌자 영입하기!`
                      : '교체할 포켓몬을 선택하세요'}
              </button>
              {phase >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    battleSound.click();
                    onComplete([...currentParty]);
                  }}
                  className="sm:w-auto px-4 py-3 rounded-xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
                >
                  영입 없이 기존 파티 유지
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={phase < 3}
              onClick={() => {
                battleSound.uiMenu('CONFIRM');
                onComplete();
              }}
              className="w-full py-3 rounded-xl border-2 border-sky-300 bg-[linear-gradient(90deg,#0284c7,#2563eb,#dc2626)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-black cursor-pointer transition-all shadow-[0_0_28px_rgba(56,189,248,0.48)]"
            >
              {phase >= 3
                ? '✨ 유대변화 개굴닌자 & 원래 파티로 계속하기!'
                : '유대변화 각성 진행 중...'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
