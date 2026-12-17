import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MEW_ID,
  STAGES,
  getCanonicalSpeciesId,
  hasAllLegendaryBirds,
  hasAllRuinousQuartet,
  hasFullRegiParty,
  hasJohtoTowerSynergy,
  hasWeatherTrioSynergy,
  isLegendaryBird,
  isRegiSynergyMon,
  isRuinousMon,
} from '../data/pokemonData';
import type {
  ArenaBgOverride,
  EnemyScreens,
  Pokemon,
  ProtagonistMeta,
  StageId,
  TerrainState,
  WeatherState,
} from '../types/battle';
import { BattleHud } from './BattleHud';
import { MultiProtagonistSprite } from './MultiProtagonistSprite';
import { PokemonSprite, RegiGlyphAura } from './PokemonSprite';
import { TrainerSprite } from './TrainerSprite';

export interface RegiAssistState {
  side: 'player' | 'enemy';
  mon: Pokemon;
  typeColor: string;
  phase: 'enter' | 'attack' | 'exit';
}

export interface WishTrioAssistMember {
  mon: Pokemon;
  glow: string;
  active?: boolean;
}

export interface WishTrioAssistState {
  side: 'player' | 'enemy';
  members: WishTrioAssistMember[];
}

export interface WeatherTrioRayquazaState {
  side: 'player' | 'enemy';
  mon: Pokemon;
  phase: 'enter' | 'field' | 'exit';
}

export interface LunarNightmareAssistState {
  side: 'player' | 'enemy';
  kind: 'CRESSELIA' | 'DARKRAI';
  mon: Pokemon;
  phase: 'enter' | 'field' | 'exit';
}

import { buildBattleSpriteSources } from '../utils/spriteSources';

const buildAnimatedSpriteSources = (
  id: number,
  sd: string,
  shiny: boolean | undefined,
  isBack: boolean
): Array<{ url: string; flip: boolean }> =>
  buildBattleSpriteSources(id, sd, shiny, isBack).map((s) => ({
    url: s.url,
    flip: s.flip,
  }));

const WishTrioAssistSprite: React.FC<{ mon: Pokemon; isBack: boolean }> = ({ mon, isBack }) => {
  const sources = useMemo(
    () => buildAnimatedSpriteSources(mon.id, mon.sd, mon.shiny, isBack),
    [mon.id, mon.sd, mon.shiny, isBack]
  );
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny, isBack]);
  const cur = sources[step];
  return cur ? (
    <img
      src={cur.url}
      alt={mon.nm}
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => s + 1)}
      className={cur.flip ? 'flip' : undefined}
      style={{ '--s': Number((mon.sc * 0.92).toFixed(3)) } as React.CSSProperties}
    />
  ) : (
    <div className="text-[44px] leading-none z-[2]" role="img" aria-label={mon.nm}>
      {mon.em}
    </div>
  );
};

const WeatherTrioRayquazaSprite: React.FC<{ state: WeatherTrioRayquazaState }> = ({ state }) => {
  const { mon, phase, side } = state;
  const sources = useMemo(
    () => buildAnimatedSpriteSources(mon.id, mon.sd, mon.shiny, false),
    [mon.id, mon.sd, mon.shiny]
  );
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);
  const cur = sources[step];
  // Front sprites face LEFT by default (flip=false); flip horizontally so Rayquaza faces RIGHT toward enemy trainer.
  const shouldFlip = side === 'player' ? (cur ? !cur.flip : true) : Boolean(cur?.flip);

  return (
    <div
      className={`weather-rayquaza-slot phase-${phase}`}
      aria-label={mon.nm}
    >
      {cur ? (
        <img
          src={cur.url}
          alt={mon.nm}
          referrerPolicy="no-referrer"
          onError={() => setStep((s) => s + 1)}
          className={shouldFlip ? 'scale-x-[-1]' : undefined}
        />
      ) : (
        <div className="text-[52px] leading-none z-[2]" role="img" aria-label={mon.nm}>
          {mon.em}
        </div>
      )}
    </div>
  );
};

const LunarNightmareAssistSprite: React.FC<{
  state: LunarNightmareAssistState;
  wrapRef?: React.RefObject<HTMLDivElement | null>;
}> = ({ state, wrapRef }) => {
  const { mon, phase, side, kind } = state;
  const sources = useMemo(
    () => buildAnimatedSpriteSources(mon.id, mon.sd, mon.shiny, false),
    [mon.id, mon.sd, mon.shiny]
  );
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny]);
  const cur = sources[step];
  // Front sprites face LEFT by default (toward player); flip horizontally when assisting player so she/he always faces the opponent!
  const shouldFlip = side === 'player' ? (cur ? !cur.flip : true) : Boolean(cur?.flip);
  const darkraiImgStyle =
    kind === 'DARKRAI'
      ? ({
          '--s': mon.sc || 1.38,
          '--f': shouldFlip ? -1 : 1,
        } as React.CSSProperties)
      : undefined;

  return (
    <div
      ref={wrapRef}
      className={`lunar-nightmare-assist-slot side-${side} kind-${kind === 'CRESSELIA' ? 'cresselia' : 'darkrai'} phase-${phase}`}
      aria-label={mon.nm}
    >
      {cur ? (
        <img
          src={cur.url}
          alt={mon.nm}
          referrerPolicy="no-referrer"
          onError={() => setStep((s) => s + 1)}
          className={kind === 'DARKRAI' ? undefined : shouldFlip ? 'scale-x-[-1]' : undefined}
          style={darkraiImgStyle}
        />
      ) : (
        <div className="text-[48px] leading-none z-[2]" role="img" aria-label={mon.nm}>
          {mon.em}
        </div>
      )}
    </div>
  );
};

const RegiAssistSprite: React.FC<{ mon: Pokemon; isBack: boolean; showAura: boolean }> = ({
  mon,
  isBack,
  showAura,
}) => {
  const sources = useMemo(
    () => buildAnimatedSpriteSources(mon.id, mon.sd, mon.shiny, isBack),
    [mon.id, mon.sd, mon.shiny, isBack]
  );

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [mon.id, mon.sd, mon.shiny, isBack]);

  const cur = sources[step];

  return (
    <>
      <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 w-[74px] h-[14px] bg-slate-900/35 rounded-full z-0" />
      {showAura && isRegiSynergyMon(mon) && <RegiGlyphAura mon={mon} />}
      {cur ? (
        <img
          src={cur.url}
          alt={mon.nm}
          referrerPolicy="no-referrer"
          onError={() => setStep((s) => s + 1)}
          className={cur.flip ? 'flip' : undefined}
          style={{ '--s': Number((mon.sc * 0.8).toFixed(3)) } as React.CSSProperties}
        />
      ) : (
        <div className="text-[52px] leading-none z-[2]" role="img" aria-label={mon.nm}>
          {mon.em}
        </div>
      )}
    </>
  );
};

const MewCompanionSprite: React.FC<{
  side: 'player' | 'enemy';
  attacking: boolean;
  wrapRef?: React.RefObject<HTMLDivElement | null>;
}> = ({ side, attacking, wrapRef }) => {
  const isBack = side === 'player';
  const sources = useMemo(
    () => buildAnimatedSpriteSources(MEW_ID, 'mew', false, isBack),
    [isBack]
  );

  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [isBack]);

  const cur = sources[step];

  return (
    <div
      ref={wrapRef}
      className={`mew-companion-slot ${
        side === 'player' ? 'mew-player' : 'mew-enemy'
      } ${attacking ? 'mew-attacking' : ''}`}
      aria-label="동행 뮤"
    >
      <div className="mew-orbit-anchor">
        <div className="mew-self-axis">
          {cur ? (
            <img
              src={cur.url}
              alt="뮤"
              referrerPolicy="no-referrer"
              onError={() => setStep((s) => s + 1)}
              className={cur.flip ? 'flip' : undefined}
            />
          ) : (
            <span className="text-4xl">✨</span>
          )}
        </div>
      </div>
    </div>
  );
};

export interface IntroVisualState {
  show: boolean;
  open: boolean;
  flashGo: boolean;
  barPhase: 'idle' | 'in' | 'out';
}

export interface MultiArenaInfo {
  perspectiveSlot: 1 | 2;
  perspectiveName: string;
  perspectiveChar: ProtagonistMeta;
  opponentName: string;
  opponentChar: ProtagonistMeta;
  p1Name: string;
  p1Char: ProtagonistMeta;
  p2Name: string;
  p2Char: ProtagonistMeta;
}

interface BattleArenaProps {
  stage: StageId;
  weather: WeatherState | null;
  terrain?: TerrainState | null;
  playerMon: Pokemon;
  enemyMon: Pokemon;
  playerTeam: Pokemon[];
  enemyTeam: Pokemon[];
  arenaRef: React.RefObject<HTMLDivElement | null>;
  snowCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fxOverlayRef: React.RefObject<HTMLDivElement | null>;
  playerWrapRef: React.RefObject<HTMLDivElement | null>;
  enemyWrapRef: React.RefObject<HTMLDivElement | null>;
  arenaQuake: boolean;
  hideEnemyHud: boolean;
  hidePlayerHud: boolean;
  playerAnimClass: string;
  enemyAnimClass: string;
  intro: IntroVisualState;
  playerScreens?: EnemyScreens;
  enemyScreens?: EnemyScreens;
  playerStealthRock?: boolean;
  enemyStealthRock?: boolean;
  playerOverrideMon?: Pokemon | null;
  enemyOverrideMon?: Pokemon | null;
  berserkEyeActive?: boolean;
  berserkEyePulseKey?: number;
  regiAssist?: RegiAssistState | null;
  regiAssistWrapRef?: React.RefObject<HTMLDivElement | null>;
  mewAttackSide?: 'player' | 'enemy' | null;
  mewPlayerWrapRef?: React.RefObject<HTMLDivElement | null>;
  mewEnemyWrapRef?: React.RefObject<HTMLDivElement | null>;
  arenaBgOverride?: ArenaBgOverride | null;
  playerRegiResonance?: boolean;
  enemyRegiResonance?: boolean;
  wishTrioAssist?: WishTrioAssistState | null;
  wishTrioSlotRefs?: React.MutableRefObject<Record<number, HTMLDivElement | null>>;
  weatherTrioRayquaza?: WeatherTrioRayquazaState | null;
  lunarNightmareAssist?: LunarNightmareAssistState | null;
  lunarNightmareAssistRef?: React.RefObject<HTMLDivElement | null>;
  multiInfo?: MultiArenaInfo;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  stage,
  weather,
  terrain = null,
  playerMon,
  enemyMon,
  playerTeam,
  enemyTeam,
  arenaRef,
  snowCanvasRef,
  fxCanvasRef,
  fxOverlayRef,
  playerWrapRef,
  enemyWrapRef,
  arenaQuake,
  hideEnemyHud,
  hidePlayerHud,
  playerAnimClass,
  enemyAnimClass,
  intro,
  playerScreens,
  enemyScreens,
  playerStealthRock = false,
  enemyStealthRock = false,
  playerOverrideMon = null,
  enemyOverrideMon = null,
  berserkEyeActive = false,
  berserkEyePulseKey = 0,
  regiAssist = null,
  regiAssistWrapRef,
  mewAttackSide = null,
  mewPlayerWrapRef,
  mewEnemyWrapRef,
  arenaBgOverride = null,
  playerRegiResonance = false,
  enemyRegiResonance = false,
  wishTrioAssist = null,
  wishTrioSlotRefs,
  weatherTrioRayquaza = null,
  lunarNightmareAssist = null,
  lunarNightmareAssistRef,
  multiInfo,
}) => {
  const meta = STAGES[stage];
  const bgOverrideClass =
    arenaBgOverride?.type === 'DEAD_LAND'
      ? 'bg-dead-land'
      : arenaBgOverride?.type === 'WORLD_TREE'
        ? 'bg-world-tree'
        : '';

  type SynergyFieldDomain =
    | 'DEEP_SEA'
    | 'VOLCANO'
    | 'SKY_PILLAR'
    | 'RUINOUS_CALAMITY'
    | 'HOOH_SUN'
    | 'LUGIA_STORM';

  const getSynergyFieldDomain = (
    mon: Pokemon,
    team: Pokemon[]
  ): SynergyFieldDomain | null => {
    if (!mon || mon.hp <= 0 || mon.isDummy || mon.illusionTarget) {
      return null;
    }
    const cid = getCanonicalSpeciesId(mon.id);
    if (hasWeatherTrioSynergy(team)) {
      if (cid === 382) return 'DEEP_SEA';
      if (cid === 383) return 'VOLCANO';
      if (cid === 384) return 'SKY_PILLAR';
    }
    if (hasJohtoTowerSynergy(team)) {
      if (cid === 250) return 'HOOH_SUN';
      if (cid === 249) return 'LUGIA_STORM';
    }
    if (isRuinousMon(mon) && hasAllRuinousQuartet(team)) {
      return 'RUINOUS_CALAMITY';
    }
    return null;
  };

  const pWeatherKeyMon = playerOverrideMon ?? playerMon;
  const eWeatherKeyMon = enemyOverrideMon ?? enemyMon;
  const playerFieldDomain = getSynergyFieldDomain(pWeatherKeyMon, playerTeam);
  const enemyFieldDomain = getSynergyFieldDomain(eWeatherKeyMon, enemyTeam);

  const [recentDomainSide, setRecentDomainSide] = useState<'player' | 'enemy'>('player');
  const prevDomainEntryRef = useRef<{ pKey: string; eKey: string }>({ pKey: '', eKey: '' });
  useEffect(() => {
    const pKey = playerFieldDomain ? `${pWeatherKeyMon.id}:${pWeatherKeyMon.sd}:${playerFieldDomain}` : '';
    const eKey = enemyFieldDomain ? `${eWeatherKeyMon.id}:${eWeatherKeyMon.sd}:${enemyFieldDomain}` : '';
    const prev = prevDomainEntryRef.current;
    if (eKey && eKey !== prev.eKey) {
      setRecentDomainSide('enemy');
    }
    if (pKey && pKey !== prev.pKey) {
      setRecentDomainSide('player');
    }
    prevDomainEntryRef.current = { pKey, eKey };
  }, [
    playerFieldDomain,
    enemyFieldDomain,
    pWeatherKeyMon.id,
    pWeatherKeyMon.sd,
    eWeatherKeyMon.id,
    eWeatherKeyMon.sd,
  ]);

  const activeFieldDomain =
    playerFieldDomain && enemyFieldDomain
      ? recentDomainSide === 'enemy'
        ? enemyFieldDomain
        : playerFieldDomain
      : playerFieldDomain ?? enemyFieldDomain;

  const weatherDomainClass =
    !bgOverrideClass && activeFieldDomain === 'DEEP_SEA'
      ? 'bg-weather-sea'
      : !bgOverrideClass && activeFieldDomain === 'VOLCANO'
        ? 'bg-weather-volcano'
        : !bgOverrideClass && activeFieldDomain === 'SKY_PILLAR'
          ? 'bg-weather-sky'
          : !bgOverrideClass && activeFieldDomain === 'RUINOUS_CALAMITY'
            ? 'bg-ruinous-calamity'
            : !bgOverrideClass && activeFieldDomain === 'HOOH_SUN'
              ? 'bg-hooh-sun'
              : !bgOverrideClass && activeFieldDomain === 'LUGIA_STORM'
                ? 'bg-lugia-storm'
                : '';

  const activeBgKey =
    bgOverrideClass === 'bg-dead-land'
      ? 'dead-land'
      : bgOverrideClass === 'bg-world-tree'
        ? 'world-tree'
        : activeFieldDomain === 'DEEP_SEA'
          ? 'weather-sea'
          : activeFieldDomain === 'VOLCANO'
            ? 'weather-volcano'
            : activeFieldDomain === 'SKY_PILLAR'
              ? 'weather-sky'
              : activeFieldDomain === 'RUINOUS_CALAMITY'
                ? 'ruinous-calamity'
                : activeFieldDomain === 'HOOH_SUN'
                  ? 'hooh-sun'
                  : activeFieldDomain === 'LUGIA_STORM'
                    ? 'lugia-storm'
                    : multiInfo
                      ? 'kalos'
                      : meta.arenaClass || 'snow';

  const getSpecialPlatformClass = (mon: Pokemon): string => {
    if (!mon || mon.hp <= 0 || mon.isDummy || mon.illusionTarget) return '';
    const cid = getCanonicalSpeciesId(mon.id);
    if (mon.id === 10078 || (Boolean(mon.primal) && cid === 383)) return 'plat-primal-groudon';
    if (mon.id === 10077 || (Boolean(mon.primal) && cid === 382)) return 'plat-primal-kyogre';
    if (mon.id === 10079 || (Boolean(mon.mRay) && cid === 384)) return 'plat-mega-rayquaza';
    return '';
  };

  const enemyPlatformClass = getSpecialPlatformClass(eWeatherKeyMon);
  const playerPlatformClass = getSpecialPlatformClass(pWeatherKeyMon);

  const baseArenaStageClass =
    bgOverrideClass || weatherDomainClass ? '' : multiInfo ? 'kalos' : meta.arenaClass;

  const arenaClasses = [
    'arena',
    baseArenaStageClass,
    bgOverrideClass,
    weatherDomainClass,
    terrain?.type === 'ELECTRIC' ? 'terrain-electric' : '',
    arenaQuake ? 'quake' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const tagBorderClass = multiInfo
    ? multiInfo.perspectiveSlot === 1
      ? 'border-rose-400 text-rose-200'
      : 'border-sky-400 text-sky-200'
    : stage === 'KORRINA'
      ? 'border-orange-400 text-orange-200'
      : stage === 'SAWYER'
        ? 'border-emerald-400 text-emerald-200'
        : stage === 'CYNTHIA'
        ? 'border-yellow-400 text-yellow-200'
        : stage === 'STEVEN'
          ? 'border-cyan-300 text-cyan-100'
          : stage === 'KUKUI'
            ? 'border-cyan-400 text-cyan-200'
            : stage === 'GREEN'
              ? 'border-green-400 text-green-200'
              : stage === 'N'
                ? 'border-emerald-400 text-emerald-200'
                : stage === 'GIOVANNI'
                  ? 'border-rose-500 text-rose-200'
                  : stage === 'LYSANDRE'
                    ? 'border-orange-500 text-amber-200'
                    : stage === 'DUMMY'
                      ? 'border-amber-400 text-amber-200'
                      : 'border-red-500 text-white';

  return (
    <div ref={arenaRef} className={arenaClasses}>
      {/* VS Shutter Intro Overlay */}
      <div
        className={`intro-ov ${stage === 'KUKUI' && !multiInfo ? 'intro-kukui' : ''} ${
          intro.show ? 'show' : ''
        } ${intro.open ? 'open' : ''}`}
      >
        <div className="sh-top" />
        <div className="sh-bot" />
        {stage === 'KUKUI' && !multiInfo && (
          <>
            <div className="kukui-intro-aurora" aria-hidden="true" />
            <div className="kukui-intro-spot s1" aria-hidden="true" />
            <div className="kukui-intro-spot s2" aria-hidden="true" />
            <div className="kukui-intro-crest" aria-hidden="true" />
            <div className="kukui-intro-ring" aria-hidden="true" />
          </>
        )}
        <div className={`in-flash ${intro.flashGo ? 'go' : ''}`} />
        <div
          className={`vs-bar ${multiInfo ? 'vs-cynthia' : meta.vsClass} ${
            intro.barPhase === 'in' ? 'in' : intro.barPhase === 'out' ? 'out' : ''
          }`}
        >
          {multiInfo ? (
            <>
              <div className="relative z-[1] flex items-center gap-2.5">
                <div className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]">
                  <MultiProtagonistSprite
                    character={multiInfo.p1Char}
                    className="w-full h-full"
                  />
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-black text-sky-300">PLAYER 1</div>
                  <div className="text-base sm:text-xl font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)]">
                    {multiInfo.p1Name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200">
                    {multiInfo.p1Char.genLabel} {multiInfo.p1Char.name}
                  </div>
                </div>
              </div>

              <div className="relative z-[1] text-[30px] sm:text-[42px] font-black italic text-yellow-300 tracking-[-2px] drop-shadow-[3px_3px_0_#0f172a]">
                VS
              </div>

              <div className="relative z-[1] flex items-center gap-2.5">
                <div className="text-left">
                  <div className="text-[10px] font-black text-rose-300">PLAYER 2</div>
                  <div className="text-base sm:text-xl font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)]">
                    {multiInfo.p2Name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200">
                    {multiInfo.p2Char.genLabel} {multiInfo.p2Char.name}
                  </div>
                </div>
                <div className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]">
                  <MultiProtagonistSprite
                    character={multiInfo.p2Char}
                    className="w-full h-full"
                  />
                </div>
              </div>
            </>
          ) : stage === 'SAWYER' ? (
            <>
              <div className="relative z-[1] w-[116px] h-[116px] flex items-center justify-center drop-shadow-[0_0_20px_rgba(56,189,248,0.8)] ash-intro-avatar">
                <div className="ash-intro-vortex" aria-hidden="true" />
                <img
                  src="https://play.pokemonshowdown.com/sprites/gen5/greninja-ash.png"
                  alt="지우개굴닌자"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/10117.png';
                  }}
                  className="relative z-[2] w-[96px] h-[96px] object-contain [image-rendering:pixelated] pixel-dot-idle"
                />
              </div>
              <div className="relative z-[1] text-[30px] sm:text-[42px] font-black italic text-cyan-300 tracking-[-2px] drop-shadow-[3px_3px_0_#0f172a]">
                BOND
              </div>
              <div className="relative z-[1] text-left">
                <div className="text-xs font-extrabold tracking-[1.5px] text-cyan-200">
                  KALOS LEAGUE SEMIFINAL · 지우개굴닌자 유대 각성
                </div>
                <div className="text-[18px] sm:text-[24px] font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)] my-0.5 leading-tight">
                  스토리이벤트:칼로스리그 준결승
                </div>
                <div className="text-[13px] font-bold text-amber-200">
                  &ldquo;우리들의 유대로 칼로스리그 준결승을 돌파한다!&rdquo;
                </div>
              </div>
            </>
          ) : (
            <>
              <div
                className={`relative z-[1] w-[108px] h-[108px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)] ${
                  stage === 'KUKUI' ? 'kukui-trainer-enter' : ''
                }`}
              >
                <TrainerSprite stage={stage} className="w-full h-full" />
              </div>
              <div className="relative z-[1] text-[32px] sm:text-[44px] font-black italic text-yellow-300 tracking-[-2px] drop-shadow-[3px_3px_0_#0f172a]">
                VS
              </div>
              <div className="relative z-[1] text-left">
                <div className="text-xs font-extrabold tracking-[1.5px] text-slate-200/90">
                  {meta.subLabel}
                </div>
                <div className="text-[20px] sm:text-[26px] font-black text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.6)] my-0.5">
                  {meta.trainerName}
                </div>
                <div className="text-[13px] font-bold text-yellow-200">{meta.quote}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Stage 1: Green (Viridian Gym · Emerald Marble Sanctuary) */}
      {activeBgKey === 'green' && (
      <div className="green-bg overflow-hidden" aria-hidden="true">
        <div className="g-beam b1" />
        <div className="g-beam b2" />
        <div className="g-pill p1" />
        <div className="g-pill p2" />
        <div className="g-pill p3" />
        <div className="g-pill p4" />
        <div className="g-arch" />
        <svg className="g-crest-svg" viewBox="0 0 180 180">
          <defs>
            <radialGradient id="greenCrestGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#86efac" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#16a34a" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#052e16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="90" cy="90" r="82" fill="url(#greenCrestGlow)" />
          <circle cx="90" cy="90" r="62" fill="none" stroke="rgba(250, 204, 21, 0.55)" strokeWidth="2.5" strokeDasharray="10 6" />
          <circle cx="90" cy="90" r="48" fill="none" stroke="rgba(74, 222, 128, 0.72)" strokeWidth="3" />
          <path d="M90 36 L102 74 L142 74 L109 98 L121 136 L90 113 L59 136 L71 98 L38 74 L78 74 Z" fill="rgba(74, 222, 128, 0.18)" stroke="#4ade80" strokeWidth="2.2" />
          <circle cx="90" cy="90" r="14" fill="rgba(250, 204, 21, 0.35)" stroke="#fde047" strokeWidth="2" />
        </svg>
        <div className="g-wall" />
        <div className="g-floor" />
        <div className="g-emb" />
        <span className="arena-mote emerald m1" />
        <span className="arena-mote emerald m2" />
        <span className="arena-mote gold m3" />
        <span className="arena-mote emerald m4" />
      </div>
      )}

      {/* Stage 2: Red (Mt. Silver Starlit Summit & Aurora Peak) */}
      {activeBgKey === 'snow' && (
      <div className="snow-bg overflow-hidden" aria-hidden="true">
        <div className="snow-stars" />
        <div className="snow-aurora" />
        <svg className="snow-peaks-svg" viewBox="0 0 900 220" preserveAspectRatio="none">
          <defs>
            <linearGradient id="mtFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="32%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="mtMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="30%" stopColor="#94a3b8" />
              <stop offset="85%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <path d="M0,220 L0,136 L76,68 L156,122 L248,44 L344,116 L445,26 L546,104 L642,42 L738,118 L828,54 L900,108 L900,220 Z" fill="url(#mtFar)" opacity="0.88" />
          <path d="M248,44 L274,82 L254,78 L238,94 L222,74 Z" fill="#f8fafc" opacity="0.72" />
          <path d="M445,26 L484,78 L458,72 L438,96 L414,72 Z" fill="#ffffff" opacity="0.82" />
          <path d="M642,42 L674,84 L652,78 L632,96 L615,75 Z" fill="#f1f5f9" opacity="0.76" />
          <path d="M0,220 L0,158 L95,112 L188,162 L292,98 L398,166 L508,116 L602,170 L712,92 L818,154 L900,122 L900,220 Z" fill="url(#mtMid)" />
          <path d="M292,98 L322,136 L296,128 L278,144 L264,124 Z" fill="#ffffff" opacity="0.88" />
          <path d="M712,92 L746,134 L718,124 L696,142 L684,122 Z" fill="#ffffff" opacity="0.85" />
          {/* Silver Cave entrance glint */}
          <path d="M428,210 Q450,168 472,210 Z" fill="#020617" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.5" />
        </svg>
        <div className="snow-mist m1" />
        <div className="snow-mist m2" />
        <div className="pine" />
        <div className="snow-ground" />
      </div>
      )}

      {/* Stage 2.5: Korrina (Shalour Tower of Mastery · Mega Evolution Sanctuary) */}
      {activeBgKey === 'korrina' && (
      <div className="korrina-bg overflow-hidden" aria-hidden="true">
        <div className="ko-rays" />
        <div className="ko-arch" />
        <svg className="ko-emblem-svg" viewBox="0 0 220 220">
          <defs>
            <linearGradient id="koMegaGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <radialGradient id="koMegaGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fb923c" stopOpacity="0.34" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="110" r="102" fill="url(#koMegaGlow)" />
          <circle cx="110" cy="110" r="88" fill="none" stroke="rgba(251, 146, 60, 0.36)" strokeWidth="2" strokeDasharray="8 6" />
          <circle cx="110" cy="110" r="70" fill="none" stroke="url(#koMegaGrad)" strokeWidth="4" opacity="0.8" />
          <path d="M84,66 C126,80 126,140 84,154 M136,66 C94,80 94,140 136,154" fill="none" stroke="url(#koMegaGrad)" strokeWidth="6.5" strokeLinecap="round" opacity="0.88" />
          <line x1="90" y1="88" x2="130" y2="88" stroke="#fef08a" strokeWidth="3" strokeOpacity="0.7" />
          <line x1="87" y1="110" x2="133" y2="110" stroke="#38bdf8" strokeWidth="3.5" strokeOpacity="0.85" />
          <line x1="90" y1="132" x2="130" y2="132" stroke="#fef08a" strokeWidth="3" strokeOpacity="0.7" />
        </svg>
        <div className="ko-ring" />
        <div className="ko-wall" />
        <div className="ko-floor" />
        <span className="arena-mote amber m1" />
        <span className="arena-mote cyan m2" />
        <span className="arena-mote gold m3" />
        <span className="arena-mote amber m4" />
      </div>
      )}

      {/* Stage 2.8: Sawyer (Kalos League Semifinal Grand Stadium) */}
      {activeBgKey === 'sawyer' && (
      <div className="sawyer-bg overflow-hidden" aria-hidden="true">
        <div className="swy-tiers" />
        <div className="swy-spot s1" />
        <div className="swy-spot s2" />
        <div className="swy-spot s3" />
        <div className="swy-arch" />
        <svg className="swy-crest-svg" viewBox="0 0 200 200">
          <polygon points="100,20 168,58 168,142 100,180 32,142 32,58" fill="rgba(6, 78, 59, 0.35)" stroke="#34d399" strokeWidth="3.5" />
          <polygon points="100,36 152,66 152,134 100,164 48,134 48,66" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="10 6" />
          <path d="M100,52 L116,96 L146,100 L116,104 L100,148 L84,104 L54,100 L84,96 Z" fill="rgba(110, 231, 183, 0.35)" stroke="#a7f3d0" strokeWidth="2" />
        </svg>
        <div className="swy-crest" />
        <div className="swy-court" />
        <div className="swy-court-ring" />
        <span className="arena-mote emerald m1" />
        <span className="arena-mote cyan m2" />
        <span className="arena-mote emerald m3" />
        <span className="arena-mote cyan m4" />
      </div>
      )}

      {/* Stage 3: Cynthia & Multi Battle (Grand Champion Celestial Hall) */}
      {activeBgKey === 'kalos' && (
      <div className="kalos-bg overflow-hidden" aria-hidden="true">
        <div className="k-stars" />
        <div className="k-spot s1" />
        <div className="k-spot s2" />
        <div className="k-arch" />
        <svg className="k-emblem-svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="78" fill="none" stroke="rgba(250, 204, 21, 0.38)" strokeWidth="2" strokeDasharray="6 6" />
          <polygon points="100,24 124,76 176,100 124,124 100,176 76,124 24,100 76,76" fill="rgba(139, 92, 246, 0.2)" stroke="#facc15" strokeWidth="2.5" />
          <polygon points="100,48 114,86 152,100 114,114 100,152 86,114 48,100 86,86" fill="rgba(56, 189, 248, 0.25)" stroke="#7dd3fc" strokeWidth="2" />
          <circle cx="100" cy="100" r="10" fill="#fef08a" opacity="0.8" />
        </svg>
        <div className="k-crowd" />
        <div className="k-court" />
        <div className="k-court-seal" />
        <span className="arena-mote gold m1" />
        <span className="arena-mote cyan m2" />
        <span className="arena-mote gold m3" />
        <span className="arena-mote violet m4" />
      </div>
      )}

      {/* Stage 3.2: Steven (Hoenn Champion Mineral & Steel Grand Hall) */}
      {activeBgKey === 'steven' && (
      <div className="steven-bg overflow-hidden" aria-hidden="true">
        <div className="st-light" />
        <div className="st-pillar p1" />
        <div className="st-pillar p2" />
        <svg className="st-crystals-svg" viewBox="0 0 900 220" preserveAspectRatio="none">
          <defs>
            <linearGradient id="crystalCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#0891b2" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="crystalViolet" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e9d5ff" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#7c3aed" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          {/* Left crystalline mineral cluster */}
          <polygon points="18,220 42,76 74,108 62,220" fill="url(#crystalCyan)" stroke="#67e8f9" strokeWidth="1.5" />
          <polygon points="56,220 92,102 126,142 104,220" fill="url(#crystalViolet)" stroke="#c4b5fd" strokeWidth="1.5" />
          <polygon points="0,220 12,130 44,162 34,220" fill="url(#crystalViolet)" stroke="#a78bfa" strokeWidth="1.2" />
          {/* Right crystalline mineral cluster */}
          <polygon points="882,220 858,76 826,108 838,220" fill="url(#crystalCyan)" stroke="#67e8f9" strokeWidth="1.5" />
          <polygon points="844,220 808,102 774,142 796,220" fill="url(#crystalViolet)" stroke="#c4b5fd" strokeWidth="1.5" />
          <polygon points="900,220 888,130 856,162 866,220" fill="url(#crystalViolet)" stroke="#a78bfa" strokeWidth="1.2" />
        </svg>
        <div className="st-gem">
          <svg className="w-full h-full" viewBox="0 0 120 120">
            <polygon points="60,8 102,44 88,104 32,104 18,44" fill="rgba(34, 211, 238, 0.24)" stroke="#67e8f9" strokeWidth="2.8" />
            <polygon points="60,8 82,44 60,104 38,44" fill="rgba(165, 243, 252, 0.34)" stroke="#cffafe" strokeWidth="1.6" />
            <line x1="18" y1="44" x2="102" y2="44" stroke="#bae6fd" strokeWidth="1.8" />
          </svg>
        </div>
        <div className="st-wall" />
        <div className="st-floor" />
        <div className="st-floor-inlay" />
        <span className="arena-mote cyan m1" />
        <span className="arena-mote violet m2" />
        <span className="arena-mote cyan m3" />
        <span className="arena-mote violet m4" />
      </div>
      )}

      {/* Stage 3.5: Kukui (Alola Manalo Stadium Tropical Dusk Exhibition) */}
      {activeBgKey === 'alola' && (
      <div className="alola-bg overflow-hidden" aria-hidden="true">
        <div className="alola-sun" />
        <div className="alola-sun-path" />
        <div className="alola-ocean" />
        <svg className="alola-palms-svg" viewBox="0 0 900 220" preserveAspectRatio="none">
          {/* Tropical silhouettes framing left & right Manalo Stadium rim */}
          <path d="M0,220 L0,162 Q140,148 260,185 L260,220 Z" fill="#071a26" opacity="0.88" />
          <path d="M900,220 L900,162 Q760,148 640,185 L640,220 Z" fill="#071a26" opacity="0.88" />
          {/* Left palm trunk & fronds */}
          <path d="M36,210 Q52,140 72,82" stroke="#06141f" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M72,82 Q36,68 12,88 Q44,82 72,82 M72,82 Q42,46 18,48 Q50,62 72,82 M72,82 Q82,42 114,48 Q88,64 72,82 M72,82 Q110,72 132,96 Q100,86 72,82" fill="#06141f" />
          {/* Right palm trunk & fronds */}
          <path d="M864,210 Q848,140 828,82" stroke="#06141f" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M828,82 Q864,68 888,88 Q856,82 828,82 M828,82 Q858,46 882,48 Q850,62 828,82 M828,82 Q818,42 786,48 Q812,64 828,82 M828,82 Q790,72 768,96 Q800,86 828,82" fill="#06141f" />
        </svg>
        <div className="alola-spot s1" />
        <div className="alola-spot s2" />
        <div className="alola-floor" />
        <div className="alola-ring" />
        <span className="arena-mote amber m1" />
        <span className="arena-mote cyan m2" />
        <span className="arena-mote gold m3" />
        <span className="arena-mote amber m4" />
      </div>
      )}

      {/* Stage 4: N (N's Castle) */}
      {activeBgKey === 'ncastle' && (
      <div className="n-bg">
        <div className="n-pillar p1" />
        <div className="n-pillar p2" />
        <div className="n-win w1" />
        <div className="n-win w2" />
        <div className="n-throne" />
        <div className="n-stairs" />
        <div className="n-crest" />
        <div className="n-floor" />
      </div>
      )}

      {/* Stage 5: Giovanni (Team Rocket HQ Top Floor Penthouse) */}
      {activeBgKey === 'rocket' && (
      <div className="rocket-bg">
        <div className="r-window">
          <svg
            className="w-full h-full opacity-70"
            viewBox="0 0 600 180"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <rect x="0" y="110" width="600" height="70" fill="#070510" />
            <rect x="28" y="65" width="44" height="115" fill="#18122b" />
            <rect x="85" y="42" width="54" height="138" fill="#1f1636" />
            <rect x="155" y="78" width="48" height="102" fill="#161028" />
            <rect x="230" y="55" width="60" height="125" fill="#19132e" />
            <rect x="330" y="48" width="56" height="132" fill="#1f1636" />
            <rect x="405" y="72" width="48" height="108" fill="#140f24" />
            <rect x="472" y="34" width="58" height="146" fill="#1c1530" />
            <rect x="542" y="68" width="42" height="112" fill="#151024" />
            {/* City night lights */}
            <rect x="38" y="80" width="6" height="6" fill="#fde047" opacity="0.6" />
            <rect x="52" y="96" width="6" height="6" fill="#38bdf8" opacity="0.5" />
            <rect x="96" y="58" width="8" height="6" fill="#f87171" opacity="0.6" />
            <rect x="116" y="76" width="8" height="6" fill="#fde047" opacity="0.65" />
            <rect x="246" y="70" width="8" height="6" fill="#fde047" opacity="0.55" />
            <rect x="344" y="64" width="8" height="6" fill="#38bdf8" opacity="0.6" />
            <rect x="364" y="88" width="8" height="6" fill="#f87171" opacity="0.55" />
            <rect x="488" y="52" width="8" height="6" fill="#fde047" opacity="0.7" />
            <rect x="506" y="74" width="8" height="6" fill="#f87171" opacity="0.55" />
          </svg>
        </div>
        <div className="r-pillar p1" />
        <div className="r-pillar p2" />
        <div className="r-rail" />
        <div className="r-crest" />
        <div className="r-floor" />
      </div>
      )}

      {/* Stage 6: Lysandre (Kalos Tower, Towering Dark City & Volumetric XYZ Giant Tree & Moving Roots) */}
      {activeBgKey === 'flare' && (
      <div className="flare-bg">
        <div className="f-clouds" />
        {/* Towering Dark Lumiose Skyscrapers flanking Prism Tower */}
        <div className="f-city-wrap">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Distant tall background skyline monoliths */}
            <rect x="6" y="42" width="54" height="178" fill="#120408" />
            <rect x="64" y="18" width="66" height="202" fill="#160509" />
            <rect x="136" y="56" width="58" height="164" fill="#130408" />
            <rect x="200" y="28" width="70" height="192" fill="#17050a" />
            <rect x="276" y="64" width="56" height="156" fill="#120408" />
            <rect x="568" y="60" width="56" height="160" fill="#120408" />
            <rect x="630" y="24" width="72" height="196" fill="#17050a" />
            <rect x="708" y="52" width="58" height="168" fill="#130408" />
            <rect x="772" y="16" width="66" height="204" fill="#160509" />
            <rect x="844" y="40" width="52" height="180" fill="#120408" />

            {/* Mid-ground towering skyscrapers & spires */}
            <rect x="26" y="68" width="60" height="152" fill="#1d060b" stroke="#450a0a" strokeWidth="1" />
            <polygon points="34,68 56,34 78,68" fill="#190509" />
            <rect x="104" y="34" width="72" height="186" fill="#21060d" stroke="#5c0b16" strokeWidth="1.2" />
            <line x1="140" y1="8" x2="140" y2="34" stroke="#7f1d1d" strokeWidth="2.5" />
            <rect x="184" y="82" width="64" height="138" fill="#1a050a" stroke="#450a0a" strokeWidth="1" />
            <rect x="256" y="46" width="78" height="174" fill="#23070e" stroke="#6b0f1a" strokeWidth="1.2" />
            <line x1="295" y1="18" x2="295" y2="46" stroke="#991b1b" strokeWidth="2.2" />

            <rect x="566" y="48" width="76" height="172" fill="#23070e" stroke="#6b0f1a" strokeWidth="1.2" />
            <line x1="604" y1="18" x2="604" y2="48" stroke="#991b1b" strokeWidth="2.2" />
            <rect x="652" y="76" width="66" height="144" fill="#1a050a" stroke="#450a0a" strokeWidth="1" />
            <rect x="726" y="30" width="74" height="190" fill="#21060d" stroke="#5c0b16" strokeWidth="1.2" />
            <line x1="763" y1="6" x2="763" y2="30" stroke="#7f1d1d" strokeWidth="2.5" />
            <rect x="810" y="62" width="68" height="158" fill="#1d060b" stroke="#450a0a" strokeWidth="1" />
            <polygon points="820,62 844,28 868,62" fill="#190509" />

            {/* Glowing crimson city windows */}
            <g fill="#dc2626" opacity="0.48">
              <rect x="40" y="88" width="7" height="10" />
              <rect x="58" y="106" width="7" height="10" />
              <rect x="118" y="54" width="9" height="12" />
              <rect x="148" y="76" width="9" height="12" />
              <rect x="118" y="108" width="9" height="12" />
              <rect x="200" y="100" width="8" height="11" />
              <rect x="272" y="68" width="10" height="13" />
              <rect x="304" y="92" width="10" height="13" />
              <rect x="582" y="70" width="10" height="13" />
              <rect x="612" y="96" width="10" height="13" />
              <rect x="670" y="96" width="8" height="11" />
              <rect x="742" y="52" width="9" height="12" />
              <rect x="772" y="84" width="9" height="12" />
              <rect x="742" y="114" width="9" height="12" />
              <rect x="828" y="86" width="8" height="10" />
            </g>
            <g fill="#f97316" opacity="0.34">
              <rect x="134" y="138" width="8" height="11" />
              <rect x="288" y="128" width="9" height="11" />
              <rect x="596" y="126" width="9" height="11" />
              <rect x="758" y="142" width="8" height="11" />
            </g>
          </svg>
        </div>

        {/* Kalos / Prism Tower centerpiece */}
        <div className="f-tower-wrap">
          <svg
            className="w-full h-full"
            viewBox="0 0 360 220"
            preserveAspectRatio="xMidYMax meet"
            aria-hidden="true"
          >
            {/* Kalos / Prism Tower silhouette */}
            <path
              d="M177,6 L183,6 L186,44 L196,96 L214,156 L244,218 L209,218 L195,184 L165,184 L151,218 L116,218 L146,156 L164,96 L174,44 Z"
              fill="#0c0205"
              stroke="#991b1b"
              strokeWidth="2.4"
            />
            {/* Tower observation deck & glowing dark-crimson core rings */}
            <rect x="160" y="92" width="40" height="9" rx="2" fill="#1b050a" stroke="#dc2626" strokeWidth="1.6" />
            <rect x="148" y="148" width="64" height="11" rx="2" fill="#1b050a" stroke="#dc2626" strokeWidth="1.6" />
            <line x1="180" y1="6" x2="180" y2="182" stroke="#b91c1c" strokeWidth="2.2" opacity="0.9" />
            <line x1="162" y1="152" x2="198" y2="96" stroke="#7f1d1d" strokeWidth="1.4" opacity="0.75" />
            <line x1="198" y1="152" x2="162" y2="96" stroke="#7f1d1d" strokeWidth="1.4" opacity="0.75" />
            <circle cx="180" cy="122" r="12" fill="#7f1d1d" opacity="0.58" />
            <circle cx="180" cy="122" r="5" fill="#ef4444" opacity="0.92" />
          </svg>
        </div>

        {/* Colossal XYZ Giant Tree (Megalith-style massive thick wrinkled trunks coiling around Prism Tower) */}
        <div className="f-megalith-tree">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Left colossal horizontal-broad root arch wrapping skyline */}
            <path
              d="M-12,222 C35,168 105,112 225,84 C308,64 388,108 422,196 L354,222 C332,148 272,118 214,132 C145,148 92,188 64,222 Z"
              fill="#110307"
              stroke="#040102"
              strokeWidth="4"
            />
            <path
              d="M36,222 C75,172 135,134 222,110 C282,94 342,126 378,204"
              fill="none"
              stroke="#4a0915"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M42,220 C84,174 142,138 224,114 C278,98 334,128 370,198"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.78"
            />
            {/* XYZ anime transverse curved bark wrinkles across left arch */}
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.88">
              <path d="M58,196 Q90,178 112,208" strokeWidth="4.2" />
              <path d="M108,154 Q138,142 156,176" strokeWidth="4" />
              <path d="M158,120 Q186,112 198,146" strokeWidth="4" />
              <path d="M214,94 Q242,90 250,126" strokeWidth="4" />
              <path d="M268,88 Q298,96 292,132" strokeWidth="4" />
              <path d="M322,110 Q356,126 340,162" strokeWidth="4" />
              <path d="M358,150 Q392,166 376,198" strokeWidth="4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.48">
              <path d="M112,158 Q138,148 152,174" strokeWidth="1.6" />
              <path d="M216,99 Q240,95 247,123" strokeWidth="1.6" />
              <path d="M324,115 Q352,128 340,158" strokeWidth="1.6" />
            </g>

            {/* Right colossal Giant Tree arch sprawling behind right skyline & tower */}
            <path
              d="M912,222 C860,162 780,104 662,76 C575,56 498,104 468,198 L536,222 C558,148 614,114 676,128 C744,144 800,186 832,222 Z"
              fill="#110307"
              stroke="#040102"
              strokeWidth="4"
            />
            <path
              d="M862,222 C820,170 755,126 668,104 C606,88 548,124 510,204"
              fill="none"
              stroke="#4a0915"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M854,220 C814,172 752,130 666,108 C608,94 554,126 518,198"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.78"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.88">
              <path d="M842,194 Q808,176 786,208" strokeWidth="4.2" />
              <path d="M792,152 Q760,138 742,172" strokeWidth="4" />
              <path d="M738,116 Q708,106 696,142" strokeWidth="4" />
              <path d="M680,88 Q650,84 642,122" strokeWidth="4" />
              <path d="M622,82 Q592,90 598,128" strokeWidth="4" />
              <path d="M566,108 Q532,124 548,160" strokeWidth="4" />
              <path d="M528,148 Q496,164 512,196" strokeWidth="4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.48">
              <path d="M788,156 Q762,144 746,170" strokeWidth="1.6" />
              <path d="M676,94 Q650,90 644,120" strokeWidth="1.6" />
              <path d="M564,114 Q536,126 548,156" strokeWidth="1.6" />
            </g>

            {/* Twin wide gnarled Giant Tree horns rising high around Prism Tower */}
            <path
              d="M338,220 C324,154 342,92 372,44 C382,28 394,26 392,48 C382,92 384,154 402,220 Z"
              fill="#150409"
              stroke="#050102"
              strokeWidth="3.5"
            />
            <path
              d="M562,220 C576,154 558,92 528,44 C518,28 506,26 508,48 C518,92 516,154 498,220 Z"
              fill="#150409"
              stroke="#050102"
              strokeWidth="3.5"
            />
            <path d="M368,214 C356,156 364,104 382,58" fill="none" stroke="#dc2626" strokeWidth="3.2" opacity="0.68" />
            <path d="M532,214 C544,156 536,104 518,58" fill="none" stroke="#dc2626" strokeWidth="3.2" opacity="0.68" />
            <g fill="none" stroke="#050102" strokeWidth="3.5" strokeLinecap="round" opacity="0.88">
              <path d="M342,176 Q366,164 388,176" />
              <path d="M346,136 Q368,124 384,136" />
              <path d="M356,96 Q372,86 384,96" />
              <path d="M558,176 Q534,164 512,176" />
              <path d="M554,136 Q532,124 516,136" />
              <path d="M544,96 Q528,86 516,96" />
            </g>
          </svg>
        </div>

        <div className="f-floor" />

        {/* Broad, Thick, Wrinkled XYZ Giant Tree Roots across the dark scorched ground */}
        <div className="f-roots">
          <svg
            className="w-full h-full"
            viewBox="0 0 900 240"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Deep ambient drop shadows beneath colossal horizontal roots */}
            <g fill="#020001" opacity="0.9">
              <path d="M904,10 C772,30 618,22 458,82 C312,138 164,138 -18,226 L-18,256 C188,196 346,192 496,136 C652,78 784,88 908,74 Z" />
              <path d="M460,-2 C368,40 314,88 228,142 C148,192 66,204 -14,252 L68,256 C158,214 238,196 312,150 C392,102 456,56 544,8 Z" />
              <path d="M598,2 C562,64 606,120 554,186 C512,236 446,244 374,254 L486,256 C552,238 614,218 652,166 C694,108 660,54 684,2 Z" />
              <path d="M446,84 C526,122 632,128 746,184 C802,212 856,226 912,248 L912,202 C844,174 756,144 654,104 C570,72 512,56 462,64 Z" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #1 (sweeping across arena diagonally) */}
            <path
              d="M906,6 C774,24 616,18 456,78 C310,132 162,132 -16,218 L-16,248 C186,186 344,182 492,128 C648,70 784,78 908,64 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M896,24 C768,42 622,40 472,96 C328,150 182,152 4,228"
              fill="none"
              stroke="#4c0916"
              strokeWidth="22"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M896,24 C768,42 622,40 472,96 C328,150 182,152 4,228"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="5.2"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path
              d="M890,26 C766,44 622,42 474,98 C332,150 186,154 12,226"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Curved XYZ anime bark wrinkles across Root #1 */}
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M842,10 Q818,38 836,64" strokeWidth="4.8" />
              <path d="M770,16 Q744,44 764,70" strokeWidth="4.8" />
              <path d="M694,22 Q668,50 688,78" strokeWidth="4.8" />
              <path d="M618,30 Q594,60 618,88" strokeWidth="4.6" />
              <path d="M544,48 Q522,82 548,108" strokeWidth="4.6" />
              <path d="M472,74 Q454,110 482,134" strokeWidth="4.6" />
              <path d="M400,104 Q386,140 416,162" strokeWidth="4.6" />
              <path d="M326,128 Q312,164 344,186" strokeWidth="4.4" />
              <path d="M248,144 Q238,180 272,202" strokeWidth="4.4" />
              <path d="M168,162 Q160,198 196,218" strokeWidth="4.4" />
              <path d="M86,184 Q80,218 118,236" strokeWidth="4.4" />
            </g>
            <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity="0.5">
              <path d="M766,22 Q746,44 762,64" strokeWidth="1.6" />
              <path d="M616,36 Q598,60 616,82" strokeWidth="1.6" />
              <path d="M470,80 Q456,108 478,128" strokeWidth="1.6" />
              <path d="M324,134 Q314,162 340,180" strokeWidth="1.6" />
              <path d="M166,168 Q162,196 190,212" strokeWidth="1.6" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #2 (center-left broad root) */}
            <path
              d="M466,-4 C374,38 318,86 232,140 C152,190 66,204 -14,244 L56,252 C148,208 228,190 304,144 C384,96 448,52 536,4 Z"
              fill="#1b040a"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M494,6 C410,48 344,96 266,144 C188,192 108,210 18,244"
              fill="none"
              stroke="#520a18"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M494,6 C410,48 344,96 266,144 C188,192 108,210 18,244"
              fill="none"
              stroke="#b91c1c"
              strokeWidth="4.4"
              strokeLinecap="round"
              opacity="0.88"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M432,16 Q442,46 472,56" strokeWidth="4.4" />
              <path d="M372,52 Q382,84 414,92" strokeWidth="4.4" />
              <path d="M312,92 Q324,122 356,130" strokeWidth="4.4" />
              <path d="M250,130 Q262,160 294,168" strokeWidth="4.4" />
              <path d="M184,168 Q196,196 230,204" strokeWidth="4.2" />
              <path d="M114,198 Q128,224 162,232" strokeWidth="4.2" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #3 (center-right descending trunk) */}
            <path
              d="M602,-2 C568,60 610,118 558,182 C518,232 452,240 382,250 L478,252 C544,234 606,214 644,162 C686,104 654,50 676,-2 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4"
            />
            <path
              d="M638,4 C614,66 644,116 598,176 C562,222 498,234 428,246"
              fill="none"
              stroke="#4c0916"
              strokeWidth="19"
              strokeLinecap="round"
              opacity="0.82"
            />
            <path
              d="M638,4 C614,66 644,116 598,176 C562,222 498,234 428,246"
              fill="none"
              stroke="#dc2626"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M594,28 Q634,42 668,26" strokeWidth="4.4" />
              <path d="M592,76 Q634,90 668,72" strokeWidth="4.4" />
              <path d="M586,126 Q628,142 658,122" strokeWidth="4.4" />
              <path d="M554,178 Q594,196 622,180" strokeWidth="4.4" />
              <path d="M500,214 Q534,234 562,224" strokeWidth="4.2" />
            </g>

            {/* Primary massive wide-tapered Giant Tree Root #4 (right sprawling branch) */}
            <path
              d="M454,82 C530,118 634,126 746,182 C800,210 854,224 908,244 L908,200 C840,172 752,144 652,104 C570,72 512,56 466,64 Z"
              fill="#1b040a"
              stroke="#050102"
              strokeWidth="3.8"
            />
            <path
              d="M472,78 C544,104 646,124 756,174 C810,198 860,212 904,224"
              fill="none"
              stroke="#991b1b"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.86"
            />
            <g fill="none" stroke="#060103" strokeLinecap="round" opacity="0.9">
              <path d="M532,68 Q526,98 504,114" strokeWidth="4" />
              <path d="M604,90 Q598,124 576,142" strokeWidth="4.2" />
              <path d="M682,118 Q674,154 650,174" strokeWidth="4.2" />
              <path d="M764,152 Q754,188 730,208" strokeWidth="4.2" />
              <path d="M840,182 Q828,216 806,232" strokeWidth="4.2" />
            </g>
          </svg>
        </div>

        {/* Animated Moving XYZ Giant Tree Roots writhing across the battlefield */}
        <div className="f-roots-moving" aria-hidden="true">
          {/* Moving Root 1: Left foreground wide writhing root */}
          <svg className="f-anim-root r1" viewBox="0 0 260 190" preserveAspectRatio="none">
            <path
              d="M-10,174 C44,142 78,94 128,60 C166,34 206,22 246,14 C216,44 186,74 164,108 C132,154 78,176 26,188 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.5"
            />
            <path d="M8,176 C64,142 104,96 156,60 C186,38 214,28 238,20" fill="none" stroke="#5c0b16" strokeWidth="14" strokeLinecap="round" opacity="0.85" />
            <path d="M10,176 C66,142 106,96 156,60 C186,38 214,28 238,20" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4.2" strokeLinecap="round" opacity="0.92">
              <path d="M46,136 Q66,154 88,168" />
              <path d="M88,98 Q112,116 132,134" />
              <path d="M132,64 Q156,82 172,98" />
              <path d="M174,38 Q194,54 206,66" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" opacity="0.62">
              <path d="M50,138 Q68,152 84,164" />
              <path d="M92,102 Q112,116 128,130" />
              <path d="M136,68 Q154,82 168,94" />
            </g>
          </svg>

          {/* Moving Root 2: Center-left undulating wide root */}
          <svg className="f-anim-root r2" viewBox="0 0 220 180" preserveAspectRatio="none">
            <path
              d="M36,178 C52,130 92,98 112,56 C126,28 134,12 146,4 C156,34 156,68 148,104 C138,144 114,166 92,178 Z"
              fill="#1a040a"
              stroke="#050102"
              strokeWidth="4.2"
            />
            <path d="M64,174 C80,130 112,96 132,48 C138,32 142,20 144,10" fill="none" stroke="#520a18" strokeWidth="13" strokeLinecap="round" opacity="0.84" />
            <path d="M64,174 C80,130 112,96 132,48 C138,32 142,20 144,10" fill="none" stroke="#b91c1c" strokeWidth="3.8" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4" strokeLinecap="round" opacity="0.92">
              <path d="M50,144 Q82,134 110,148" />
              <path d="M74,108 Q108,98 136,112" />
              <path d="M100,72 Q128,64 150,76" />
              <path d="M120,38 Q138,32 152,40" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" opacity="0.58">
              <path d="M56,144 Q84,136 106,148" />
              <path d="M78,108 Q108,100 132,112" />
            </g>
          </svg>

          {/* Moving Root 3: Center-right coiling wide root */}
          <svg className="f-anim-root r3" viewBox="0 0 240 180" preserveAspectRatio="none">
            <path
              d="M148,178 C134,132 104,102 82,58 C68,30 62,14 52,4 C84,26 118,58 144,98 C170,138 194,160 212,178 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.2"
            />
            <path d="M180,174 C156,132 126,96 86,48 C72,30 64,18 56,10" fill="none" stroke="#520a18" strokeWidth="14" strokeLinecap="round" opacity="0.84" />
            <path d="M180,174 C156,132 126,96 86,48 C72,30 64,18 56,10" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.88" />
            <g fill="none" stroke="#060103" strokeWidth="4" strokeLinecap="round" opacity="0.92">
              <path d="M138,144 Q166,132 192,146" />
              <path d="M112,108 Q138,94 162,108" />
              <path d="M88,74 Q112,60 134,74" />
              <path d="M68,40 Q88,30 104,40" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" opacity="0.58">
              <path d="M142,142 Q166,134 188,146" />
              <path d="M116,108 Q138,96 158,108" />
            </g>
          </svg>

          {/* Moving Root 4: Right edge sweeping wide root */}
          <svg className="f-anim-root r4" viewBox="0 0 270 190" preserveAspectRatio="none">
            <path
              d="M278,176 C224,142 186,92 134,56 C94,28 54,18 16,10 C46,42 78,74 102,110 C134,158 188,178 242,188 Z"
              fill="#190409"
              stroke="#050102"
              strokeWidth="4.5"
            />
            <path d="M258,176 C204,140 162,94 108,56 C78,36 48,24 22,16" fill="none" stroke="#5c0b16" strokeWidth="14" strokeLinecap="round" opacity="0.85" />
            <path d="M258,176 C204,140 162,94 108,56 C78,36 48,24 22,16" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            <g fill="none" stroke="#060103" strokeWidth="4.2" strokeLinecap="round" opacity="0.92">
              <path d="M222,136 Q198,154 176,168" />
              <path d="M178,96 Q154,114 134,132" />
              <path d="M132,62 Q108,80 92,98" />
              <path d="M88,36 Q68,50 56,64" />
            </g>
            <g fill="none" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" opacity="0.62">
              <path d="M218,138 Q198,152 180,164" />
              <path d="M174,100 Q154,114 138,128" />
              <path d="M128,66 Q110,80 96,94" />
            </g>
          </svg>
        </div>
      </div>
      )}

      {/* Xerneas -> KO Synergy Stage: Calm Atmospheric Dead Land (죽음의 대지) + Blood Moon (핏빛달) */}
      {activeBgKey === 'dead-land' && (
      <div className="dead-land-bg overflow-hidden" aria-hidden="true">
        <img
          src="/src/assets/images/dead_land_calm_bg_1796625588106.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center brightness-[0.92] contrast-[1.03]"
        />
        {/* Subtle moody dusk vignette matching other trainer arenas */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 60%, transparent 45%, rgba(8, 6, 12, 0.5) 100%), linear-gradient(180deg, rgba(10,8,16,0.28) 0%, transparent 50%, rgba(10,6,8,0.34) 100%)',
          }}
        />
        {/* Restrained Blood Moon orb when BLOOD_MOON weather is active */}
        {weather?.type === 'BLOOD_MOON' && (
          <div className="blood-moon-orb absolute right-[14%] top-[6%] w-[74px] h-[74px] pointer-events-none">
            <div
              className="absolute -inset-6 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(220,38,38,0.34) 0%, rgba(153,27,27,0.16) 50%, transparent 74%)',
              }}
            />
            <div
              className="relative w-full h-full rounded-full overflow-hidden shadow-[0_0_20px_rgba(220,38,38,0.68)]"
              style={{
                background:
                  'radial-gradient(circle at 38% 34%, #fecaca 0%, #ef4444 34%, #991b1b 74%, #450a0a 100%)',
                boxShadow: 'inset -8px -10px 18px rgba(45,4,8,0.68), 0 0 18px rgba(220,38,38,0.65)',
              }}
            >
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  background:
                    'radial-gradient(circle at 62% 58%, rgba(69,10,10,0.65) 0%, transparent 28%), radial-gradient(circle at 32% 45%, rgba(69,10,10,0.5) 0%, transparent 22%), radial-gradient(circle at 52% 28%, rgba(127,29,29,0.45) 0%, transparent 18%)',
                }}
              />
            </div>
          </div>
        )}
      </div>
      )}

      {/* Yveltal -> KO Synergy Stage: Calm Atmospheric World Tree & Lake */}
      {activeBgKey === 'world-tree' && (
      <div className="world-tree-bg overflow-hidden" aria-hidden="true">
        <img
          src="/src/assets/images/world_tree_calm_bg_1796625596066.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center brightness-[0.95] contrast-[1.02]"
        />
        {/* Subtle depth framing matching other trainer arenas */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(12, 34, 42, 0.14) 0%, transparent 48%, rgba(6, 22, 18, 0.28) 100%)',
          }}
        />
      </div>
      )}

      {/* Weather Trio Synergy Field Domains (세계의 균형 발동 시) */}
      {activeBgKey === 'weather-sea' && (
      <div className="weather-sea-bg overflow-hidden" aria-hidden="true">
        <div className="weather-sea-ray r1" />
        <div className="weather-sea-ray r2" />
        <div className="weather-sea-ray r3" />
        <svg className="weather-sea-floor" viewBox="0 0 800 180" preserveAspectRatio="none">
          <path
            d="M0,180 L0,115 L95,88 L185,126 L290,94 L420,132 L540,98 L655,122 L745,82 L800,104 L800,180 Z"
            fill="#010917"
          />
          <path
            d="M0,180 L0,138 L120,118 L245,144 L385,124 L515,148 L670,122 L800,138 L800,180 Z"
            fill="#02142b"
            opacity="0.88"
          />
        </svg>
        <div className="weather-sea-bubble b1" />
        <div className="weather-sea-bubble b2" />
        <div className="weather-sea-bubble b3" />
        <div className="weather-sea-bubble b4" />
        <div className="weather-sea-bubble b5" />
        <div className="weather-sea-bubble b6" />
      </div>
      )}

      {activeBgKey === 'weather-volcano' && (
      <div className="weather-volcano-bg overflow-hidden" aria-hidden="true">
        <div className="weather-volcano-haze" />
        <svg className="weather-volcano-peaks" viewBox="0 0 800 220" preserveAspectRatio="none">
          <path
            d="M0,220 L0,140 L95,82 L175,128 L275,54 L365,124 L470,74 L575,132 L685,46 L800,118 L800,220 Z"
            fill="#190404"
          />
          <path
            d="M0,220 L0,170 L165,152 L310,168 L480,148 L645,172 L800,154 L800,220 Z"
            fill="#280705"
          />
          <path
            d="M118,162 Q235,144 355,168 T620,158 T800,174"
            fill="none"
            stroke="#dc2626"
            strokeWidth="12"
            opacity="0.72"
          />
          <path
            d="M118,162 Q235,144 355,168 T620,158 T800,174"
            fill="none"
            stroke="#fb923c"
            strokeWidth="5"
            opacity="0.9"
          />
          <path
            d="M0,192 Q185,176 390,196 T760,184"
            fill="none"
            stroke="#f97316"
            strokeWidth="8"
            opacity="0.82"
          />
          <path
            d="M0,192 Q185,176 390,196 T760,184"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.5"
            opacity="0.85"
          />
        </svg>
        <div className="weather-volcano-ember e1" />
        <div className="weather-volcano-ember e2" />
        <div className="weather-volcano-ember e3" />
        <div className="weather-volcano-ember e4" />
        <div className="weather-volcano-ember e5" />
        <div className="weather-volcano-ember e6" />
      </div>
      )}

      {activeBgKey === 'weather-sky' && (
      <div className="weather-sky-bg overflow-hidden" aria-hidden="true">
        <div className="weather-sky-aurora" />
        <div className="weather-sky-stars" />
        <div className="weather-sky-clouds back" />
        <div className="weather-sky-clouds front" />
      </div>
      )}

      {/* Ruinous Quartet Synergy Field Domain (재앙의 파편 발동 시) */}
      {activeBgKey === 'ruinous-calamity' && (
      <div className="ruinous-calamity-bg overflow-hidden" aria-hidden="true">
        <div className="ruinous-calamity-mist" />
        <svg className="ruinous-calamity-peaks" viewBox="0 0 800 220" preserveAspectRatio="none">
          <path
            d="M0,220 L0,142 L68,78 L142,132 L236,48 L322,126 L418,62 L512,130 L618,42 L714,122 L800,82 L800,220 Z"
            fill="#120206"
          />
          <path
            d="M0,220 L0,168 L135,148 L290,170 L455,146 L620,172 L800,152 L800,220 Z"
            fill="#1f0309"
          />
          <path
            d="M84,174 L175,160 L272,182 L396,158 L518,184 L642,162 L752,180"
            fill="none"
            stroke="#991b1b"
            strokeWidth="10"
            opacity="0.72"
          />
          <path
            d="M84,174 L175,160 L272,182 L396,158 L518,184 L642,162 L752,180"
            fill="none"
            stroke="#ef4444"
            strokeWidth="3.5"
            opacity="0.88"
          />
          <path
            d="M28,196 Q205,178 380,198 T765,188"
            fill="none"
            stroke="#dc2626"
            strokeWidth="5"
            opacity="0.7"
          />
        </svg>
        <div className="ruinous-calamity-ember r1" />
        <div className="ruinous-calamity-ember r2" />
        <div className="ruinous-calamity-ember r3" />
        <div className="ruinous-calamity-ember r4" />
        <div className="ruinous-calamity-ember r5" />
        <div className="ruinous-calamity-ember r6" />
      </div>
      )}

      {/* Johto Tower Synergy Field Domains: Ho-Oh Blazing Sun & Lugia Stormy Sea */}
      {activeBgKey === 'hooh-sun' && (
        <div className="hooh-sun-bg overflow-hidden" aria-hidden="true">
          <div className="hooh-sun-rays" />
          <div className="hooh-sun-orb" />
          <svg className="hooh-sun-horizon" viewBox="0 0 900 220" preserveAspectRatio="none">
            <path
              d="M0,220 L0,148 L96,102 L196,138 L314,88 L450,126 L588,82 L714,132 L816,96 L900,132 L900,220 Z"
              fill="#280704"
            />
            <path
              d="M0,220 L0,176 L180,158 L350,174 L540,156 L730,176 L900,162 L900,220 Z"
              fill="#190402"
            />
            <path
              d="M0,188 Q220,170 450,188 T900,180"
              fill="none"
              stroke="#f97316"
              strokeWidth="4.5"
              opacity="0.72"
            />
            <path
              d="M90,206 Q320,192 540,206 T860,198"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.2"
              opacity="0.65"
            />
          </svg>
          <span className="hooh-sun-ember e1" />
          <span className="hooh-sun-ember e2" />
          <span className="hooh-sun-ember e3" />
          <span className="hooh-sun-ember e4" />
        </div>
      )}

      {activeBgKey === 'lugia-storm' && (
        <div className="lugia-storm-bg overflow-hidden" aria-hidden="true">
          <div className="lugia-storm-clouds" />
          <div className="lugia-storm-rain" />
          <svg className="lugia-storm-waves" viewBox="0 0 900 220" preserveAspectRatio="none">
            <path
              d="M0,220 L0,126 Q75,104 150,126 T300,124 T450,126 T600,122 T750,128 T900,120 L900,220 Z"
              fill="#0c4a6e"
              opacity="0.78"
            />
            <path
              d="M0,220 L0,152 Q90,128 180,154 T360,148 T540,156 T720,146 T900,154 L900,220 Z"
              fill="#075985"
              opacity="0.88"
            />
            <path
              d="M0,152 Q90,128 180,154 T360,148 T540,156 T720,146 T900,154"
              fill="none"
              stroke="#bae6fd"
              strokeWidth="2.6"
              opacity="0.65"
            />
            <path
              d="M0,220 L0,180 Q105,158 210,184 T420,178 T630,186 T840,176 L900,182 L900,220 Z"
              fill="#03263f"
              opacity="0.96"
            />
            <path
              d="M0,180 Q105,158 210,184 T420,178 T630,186 T840,176 L900,182"
              fill="none"
              stroke="#e0f2fe"
              strokeWidth="3"
              opacity="0.72"
            />
          </svg>
        </div>
      )}

      {/* Mega Evolution Purple Backdrop (behind platforms, trainer, and Pokémon) */}
      <div className="mega-bg-backdrop" aria-hidden="true" />

      {/* Weather Trio Synergy Black Planetless Galaxy Backdrop */}
      <div className="weather-galaxy-backdrop" aria-hidden="true" />

      {/* Darkrai x Cresselia Synergy Dreamy Night & Pitch-Black Void Backdrops */}
      <div className="lunar-night-backdrop" aria-hidden="true" />
      <div className="dark-void-backdrop" aria-hidden="true" />

      {/* Sacred Fire Blazing Sky, Aeroblast Stormy Ocean & Signature Move Backdrops */}
      <div className="sacred-sky-backdrop" aria-hidden="true" />
      <div className="storm-sea-backdrop" aria-hidden="true" />
      <div className="psystrike-void-backdrop" aria-hidden="true" />
      <div className="spacial-purple-backdrop" aria-hidden="true" />
      <div className="roar-blue-backdrop" aria-hidden="true" />
      <div className="dynamax-purple-backdrop" aria-hidden="true" />
      <div className="sacred-fire-border" aria-hidden="true" />

      {/* Electric Terrain Ground & Air Plasma Surge */}
      {terrain?.type === 'ELECTRIC' && (
        <div className="electric-terrain-overlay" aria-hidden="true" />
      )}

      {/* Berserk Zygarde Screen Dim / Brighten Pulse */}
      {berserkEyeActive && berserkEyePulseKey > 0 && (
        <div key={berserkEyePulseKey} className="berserk-screen-dim" />
      )}

      {/* Weather Sun Overlay */}
      <div
        className={`sun-overlay ${
          weather?.type === 'SUN' || weather?.type === 'SUN_EX' ? 'on' : ''
        }`}
      />

      {/* SVG Color Matrix Filter for Ruinous Quartet Disaster-Crimson Move FX */}
      <svg
        width="0"
        height="0"
        className="absolute w-0 h-0 overflow-hidden pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <filter id="ruinous-fx-matrix" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="
                0.22 0.34 0.12 0 -0.05
                0.02 0.04 0.01 0 -0.02
                0.03 0.05 0.02 0 -0.02
                0    0    0    1  0
              "
            />
          </filter>
        </defs>
      </svg>

      {/* Ambient Particles & FX Canvas */}
      <canvas
        ref={snowCanvasRef}
        className="snow-canvas absolute inset-0 w-full h-full pointer-events-none z-[6]"
      />
      <div
        ref={fxOverlayRef}
        className="absolute inset-0 pointer-events-none z-[7] overflow-hidden"
      />
      <canvas
        ref={fxCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[8]"
      />

      {/* Trainer Tag */}
      <div
        className={`arena-trainer-tag absolute right-4 top-3 bg-slate-900/85 px-3 py-1 rounded-full text-xs font-bold border z-[5] ${tagBorderClass}`}
      >
        {multiInfo
          ? `P${multiInfo.perspectiveSlot === 1 ? 2 : 1} ${multiInfo.opponentName} · ${multiInfo.opponentChar.name}`
          : meta.tag}
      </div>

      {/* Enemy HUD & Trainer */}
      <BattleHud
        mon={enemyMon}
        team={enemyTeam}
        isPlayer={false}
        hidden={hideEnemyHud}
        screens={enemyScreens}
        stealthRock={enemyStealthRock}
      />
      {multiInfo ? (
        <MultiProtagonistSprite
          character={multiInfo.opponentChar}
          className="arena-trainer-sprite absolute right-3 sm:right-10 top-[46px] w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] z-[2]"
        />
      ) : stage !== 'DUMMY' ? (
        <TrainerSprite
          stage={stage}
          className="arena-trainer-sprite absolute right-3 sm:right-10 top-[46px] w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] z-[2]"
        />
      ) : null}

      {/* Enemy Platform & Pokemon */}
      <div className={`plat-e ${enemyPlatformClass}`.trim()} />
      <PokemonSprite
        mon={
          enemyOverrideMon ??
          (enemyMon.illusionTarget
            ? {
                ...enemyMon,
                id: enemyMon.illusionTarget.id,
                sd: enemyMon.illusionTarget.sd,
                em: enemyMon.illusionTarget.em,
                shiny: enemyMon.illusionTarget.shiny,
              }
            : enemyMon)
        }
        isBack={false}
        wrapRef={enemyWrapRef}
        className={enemyAnimClass}
        eyePulseActive={berserkEyeActive}
        eyePulseKey={berserkEyePulseKey}
        ruinousComplete={
          !enemyOverrideMon &&
          !enemyMon.illusionTarget &&
          isRuinousMon(enemyMon) &&
          hasAllRuinousQuartet(enemyTeam)
        }
        regiComplete={
          !enemyOverrideMon &&
          !enemyMon.illusionTarget &&
          Boolean(enemyRegiResonance) &&
          hasFullRegiParty(enemyTeam) &&
          Boolean(enemyMon.regiSynergyApplied) &&
          isRegiSynergyMon(enemyMon)
        }
      />

      {/* Player Platform & Pokemon */}
      <div className={`plat-p ${playerPlatformClass}`.trim()} />
      <PokemonSprite
        mon={playerOverrideMon ?? playerMon}
        isBack={true}
        wrapRef={playerWrapRef}
        className={playerAnimClass}
        ruinousComplete={
          !playerOverrideMon &&
          isRuinousMon(playerMon) &&
          hasAllRuinousQuartet(playerTeam)
        }
        regiComplete={
          !playerOverrideMon &&
          Boolean(playerRegiResonance) &&
          hasFullRegiParty(playerTeam) &&
          Boolean(playerMon.regiSynergyApplied) &&
          isRegiSynergyMon(playerMon)
        }
      />

      {/* Legendary Birds Trio + Mew Companion */}
      {!intro.show &&
        !enemyOverrideMon &&
        !enemyMon.illusionTarget &&
        enemyMon.hp > 0 &&
        isLegendaryBird(enemyMon) &&
        hasAllLegendaryBirds(enemyTeam) && (
          <MewCompanionSprite
            side="enemy"
            attacking={mewAttackSide === 'enemy'}
            wrapRef={mewEnemyWrapRef}
          />
        )}
      {!intro.show &&
        !playerOverrideMon &&
        playerMon.hp > 0 &&
        isLegendaryBird(playerMon) &&
        hasAllLegendaryBirds(playerTeam) && (
          <MewCompanionSprite
            side="player"
            attacking={mewAttackSide === 'player'}
            wrapRef={mewPlayerWrapRef}
          />
        )}

      {/* Regigigas + 5 Regis Party Assist Summon */}
      {regiAssist && (
        <div
          ref={regiAssistWrapRef}
          className={`regi-assist-slot ${
            regiAssist.side === 'player' ? 'regi-player' : 'regi-enemy'
          } regi-${regiAssist.phase}`}
          style={{ '--regi-color': regiAssist.typeColor } as React.CSSProperties}
        >
          <div className="regi-type-aura" />
          <RegiAssistSprite
            mon={regiAssist.mon}
            isBack={regiAssist.side === 'player'}
            showAura={
              hasFullRegiParty(regiAssist.side === 'player' ? playerTeam : enemyTeam) &&
              Boolean(regiAssist.side === 'player' ? playerRegiResonance : enemyRegiResonance)
            }
          />
        </div>
      )}

      {/* Jirachi · Manaphy · Celebi Mythical Trio Assist Summon */}
      {wishTrioAssist &&
        wishTrioAssist.members.map((member, idx) => (
          <div
            key={`${wishTrioAssist.side}-${member.mon.id}-${idx}`}
            ref={(el) => {
              if (wishTrioSlotRefs) {
                wishTrioSlotRefs.current[member.mon.id] = el;
              }
            }}
            className={`wish-trio-slot ${
              wishTrioAssist.side === 'player' ? `wish-player-${idx}` : `wish-enemy-${idx}`
            } ${member.active ? 'wish-active' : ''}`}
            style={{ '--wish-glow': member.glow } as React.CSSProperties}
          >
            <div className="wish-trio-aura" />
            <WishTrioAssistSprite
              mon={member.mon}
              isBack={wishTrioAssist.side === 'player'}
            />
          </div>
        ))}

      {/* Weather Trio Rayquaza Aerial Synergy Summon */}
      {weatherTrioRayquaza && <WeatherTrioRayquazaSprite state={weatherTrioRayquaza} />}

      {/* Darkrai x Cresselia Synergy Assist Summon */}
      {lunarNightmareAssist && (
        <LunarNightmareAssistSprite
          state={lunarNightmareAssist}
          wrapRef={lunarNightmareAssistRef}
        />
      )}

      {/* Player HUD */}
      <BattleHud
        mon={playerMon}
        team={playerTeam}
        isPlayer={true}
        hidden={hidePlayerHud}
        screens={playerScreens}
        stealthRock={playerStealthRock}
      />
    </div>
  );
};
