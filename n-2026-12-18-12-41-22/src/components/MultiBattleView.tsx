import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dices, FastForward, Menu, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  CH,
  MEW_ID,
  MOVES,
  NORMAL_MEGA_CONFIGS,
  REGIGIGAS_ID,
  REGI_ASSIST_IDS,
  REGI_SERIES_IDS,
  TC,
  TERA_THEME,
  WISH_SEA_FOREST_IDS,
  applyAshGreninjaTransform,
  applyEternamaxTransform,
  applyHeroCrownedTransform,
  applyNormalMegaTransform,
  calcHp,
  calcStat,
  createMewCompanion,
  getArceusPlateInfo,
  getCanonicalSpeciesId,
  getRegiAssistStabMove,
  JOHTO_BEAST_IDS,
  hasAllLegendaryBirds,
  hasAllRuinousQuartet,
  hasAllTherianForcesSynergy,
  hasDarkraiCresseliaSynergy,
  hasFullRegiParty,
  hasJohtoTowerSynergy,
  hasMewSuperEffectiveSynergy,
  hasWeatherTrioSynergy,
  hasWishSeaForestSynergy,
  hasXerneasYveltalSynergy,
  hasZacianZamazentaSynergy,
  isCresseliaMon,
  isDarkraiMon,
  isForcesOfNatureMon,
  isLegendaryBird,
  isNormalMegaKind,
  isRuinousMon,
  isWishSeaForestMon,
  josa,
  resetTeamForBattle,
  syncLegendarySynergyHpBonus,
} from '../data/pokemonData';
import {
  ABILITY_DEFS,
  calcTypeEffectivenessWithAbility,
  canInflictStatus,
  computeDamageWithAbilities,
  getEffectiveMoveAcc,
  getEffectiveMoveType,
  getEffectiveSpeed,
  getEffectiveWeatherType,
  isAirLockActive,
  isDefenderAbilityBroken,
  resolvePokemonAbilityId,
  type AbilityId,
} from '../data/abilities';
import type {
  ArenaBgOverride,
  BattleBag,
  EnemyScreens,
  MenuView,
  Move,
  MultiBattleSnapshot,
  MultiPendingAction,
  MultiPlayerSetup,
  MultiSavedGameData,
  MultiSaveSlotMap,
  Pokemon,
  PokemonType,
  ProtagonistMeta,
  SaveSlotId,
  StatKey,
  StatusCondition,
  TerrainState,
  WeatherState,
  WeatherType,
} from '../types/battle';
import { hasAnyMultiSavedSlot } from '../utils/saveGame';
import {
  CANVAS_DASH_CONTACT_MOVES,
  getElementCenter,
  runDarkraiCresseliaLunarDanceFx,
  runDarkraiVoidSynergyFx,
  runEonTagFx,
  runEvoFx,
  runHealFx,
  runIncarnatePactFx,
  runLunarNightmareEntryFx,
  runMoveFx,
  runRegiSummonFx,
  runShinySparkleFx,
  runWeatherTrioRayquazaFx,
  runXerneasLifeHealFx,
  runXerneasWorldTreeFx,
  runYveltalDoomSphereFx,
  runYveltalSkyEventFx,
  startAmbientParticles,
} from '../utils/canvasFx';
import {
  cycleBattleSpeed,
  getBattleSpeed,
  scaleMs,
  subscribeBattleSpeed,
  waitBattle,
  type BattleSpeed,
} from '../utils/battleSpeed';
import { battleSound, type GimmickSfxKind } from '../utils/sound';
import { buildBattleSpriteSources } from '../utils/spriteSources';
import { ArceusPlateModal } from './ArceusPlateModal';
import {
  BattleArena,
  type IntroVisualState,
  type LunarNightmareAssistState,
  type MultiArenaInfo,
  type RegiAssistState,
  type WeatherTrioRayquazaState,
  type WishTrioAssistState,
} from './BattleArena';
import { ControlPanel } from './ControlPanel';
import { FusionModal } from './FusionModal';
import { MenuModal } from './MenuModal';
import { MewtwoMegaModal } from './MewtwoMegaModal';
import { ReviveModal } from './ReviveModal';
import { SaveResumeModal } from './SaveResumeModal';
import { SynergyModal } from './SynergyModal';

const SIGNATURE_MOVES = new Set([
  '볼트태클',
  '물수리검',
  '크로스썬더',
  '크로스플레임',
  '공간절단',
  '시간의포효',
  '지오컨트롤',
  '데스윙',
  '사우전드애로우',
  '코어퍼니셔',
  '거수참',
  '거수탄',
  '근원의파동',
  '단애의칼',
  '화룡점정',
  '미스트볼',
  '라스트퍼지',
  '카타스트로피',
  '사이코브레이크',
  '기어소서',
  '기어체인지',
  '드래곤에너지',
  '썬더프리즌',
  '마그마스톰',
  '초승달의기도',
  '묵사발',
  '얼어붙은 세계',
  '콜드플레어',
  '프리즈볼트',
  '암흑강타',
  'DD래리어트',
  '수류연타',
  'V제너레이트',
  '심판의뭉치',
  '다크홀',
  '시드플레어',
  '플라즈마피스트',
  '섀도스틸',
  '코멧펀치',
  '화염볼',
  '드래곤애로우',
  '테크노버스터',
  '다이아스톰',
  '신비의칼',
  '파멸의소원',
  '사이코부스트',
  '드럼어택',
  '노려맞히기',
  '치기치기',
  '고스트다이브',
  '에어로블라스트',
  '성스러운불꽃',
  '성스러운검',
  '다이맥스포',
  '무한다이빔',
  '액셀브레이크',
  '이라이트닝',
]);

const HEAVY_QUAKE_MOVES = new Set([
  '번개',
  '볼트태클',
  '와일드볼트',
  '플레어드라이브',
  '불대문자',
  '오버히트',
  '하이드로펌프',
  '파도타기',
  '지진',
  '대지의힘',
  '스톤에지',
  '용의파동',
  '용성군',
  '솔라빔',
  '리프스톰',
  '깨물어부수기',
  '누르기',
  '섀도볼',
  '인파이트',
  '바디프레스',
  '기합구슬',
  '역린',
  '메가혼',
  '리프블레이드',
  '아쿠아브레이크',
  '크로스썬더',
  '크로스플레임',
  '눈보라',
  '공간절단',
  '시간의포효',
  '거수참',
  '거수탄',
  '근원의파동',
  '단애의칼',
  '화룡점정',
  '사우전드애로우',
  '코어퍼니셔',
  '고드름떨구기',
  '성스러운검',
  '치근거리기',
  '카타스트로피',
  '문포스',
  '데스윙',
  '미스트볼',
  '라스트퍼지',
  '사이코브레이크',
  '드래곤에너지',
  '썬더프리즌',
  '마그마스톰',
  '묵사발',
  '얼어붙은 세계',
  '콜드플레어',
  '프리즈볼트',
  '암흑강타',
  '수류연타',
  'V제너레이트',
  '심판의뭉치',
  '시드플레어',
  '플라즈마피스트',
  '섀도스틸',
  '코멧펀치',
  '화염볼',
  '드래곤애로우',
  '테크노버스터',
  '다이아스톰',
  '신비의칼',
  '파멸의소원',
  '사이코부스트',
  '드럼어택',
  '노려맞히기',
  '브레이브버드',
  '치기치기',
  '고스트다이브',
  '에어로블라스트',
  '성스러운불꽃',
  '액셀브레이크',
  '이라이트닝',
]);

const wait = waitBattle;

const NON_TRACEABLE_ABILITIES = new Set<AbilityId>([
  'multitype',
  'stance_change',
  'disguise',
  'battle_bond',
  'power_construct',
  'illusion',
  'trace',
  'aura_break',
]);

const getMovePriority = (m: Move, actor: Pokemon) =>
  (m.pr || 0) +
  (m.cat === '변화' && resolvePokemonAbilityId(actor) === 'prankster' ? 1 : 0);

interface MultiBattleViewProps {
  p1Setup: MultiPlayerSetup;
  p2Setup: MultiPlayerSetup;
  initialSavedGame?: MultiSavedGameData | null;
  multiSaveSlots?: MultiSaveSlotMap;
  onSaveMultiSlot?: (slot: SaveSlotId, payload: MultiSavedGameData) => boolean;
  onLoadMultiSlot?: (slot: SaveSlotId) => void;
  onDeleteMultiSlot?: (slot: SaveSlotId) => void;
  onRerollDraft: () => void;
  onBackToSingle: () => void;
  muted: boolean;
  onToggleMute: () => void;
  hasSavedGame?: boolean;
  accountEmail?: string | null;
  onLoadSavedFromMulti?: () => void;
  onOpenTrainerSelectFromMulti?: () => void;
  onOpenAccountFromMulti?: () => void;
}

function createInitialMultiSnap(
  p1Setup: MultiPlayerSetup,
  p2Setup: MultiPlayerSetup
): MultiBattleSnapshot {
  return {
    t1: resetTeamForBattle(p1Setup.draft.map((d) => d.mon)),
    t2: resetTeamForBattle(p2Setup.draft.map((d) => d.mon)),
    i1: 0,
    i2: 0,
    bag1: { mr: 1, fr: 2, fh: 2 },
    bag2: { mr: 1, fr: 2, fh: 2 },
    gUsed1: false,
    gLbl1: '',
    gArm1: false,
    arceusPlateClaimed1: false,
    gUsed2: false,
    gLbl2: '',
    gArm2: false,
    arceusPlateClaimed2: false,
    scr1: { ls: 0, rf: 0 },
    scr2: { ls: 0, rf: 0 },
    sr1: false,
    sr2: false,
    w: null,
    terrain: null,
    arenaBgOverride: null,
    perspective: 1,
    p1Pending: null,
    forcedSwitchQueue: [],
    busy: true,
    over: false,
    winner: null,
    latiSigCount1: 0,
    latiSigCount2: 0,
    regiResonance1: false,
    regiResonance2: false,
    wishTrioUsed1: false,
    wishTrioUsed2: false,
    johtoReviveUsed1: false,
    johtoReviveUsed2: false,
  };
}

export const MultiBattleView: React.FC<MultiBattleViewProps> = ({
  p1Setup,
  p2Setup,
  initialSavedGame = null,
  multiSaveSlots = {},
  onSaveMultiSlot,
  onLoadMultiSlot,
  onDeleteMultiSlot,
  onRerollDraft,
  onBackToSingle,
  muted,
  onToggleMute,
  accountEmail = null,
  onOpenTrainerSelectFromMulti,
  onOpenAccountFromMulti,
}) => {
  const p1Name = p1Setup.name || '플레이어 1';
  const p2Name = p2Setup.name || '플레이어 2';
  const p1Char: ProtagonistMeta = p1Setup.character!;
  const p2Char: ProtagonistMeta = p2Setup.character!;

  const [snap, setSnap] = useState<MultiBattleSnapshot>(() =>
    createInitialMultiSnap(p1Setup, p2Setup)
  );
  const snapRef = useRef<MultiBattleSnapshot>(snap);

  const [, setRenderTick] = useState(0);
  const syncUi = useCallback(() => {
    setSnap({ ...snapRef.current });
    setRenderTick((t) => t + 1);
  }, []);

  const [dialogue, setDialogue] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const dialogueRef = useRef<string>('');
  const logsRef = useRef<string[]>([]);
  const [menuView, setMenuView] = useState<MenuView>('MAIN');
  const [fusionModal, setFusionModal] = useState(false);
  const [mewtwoMegaModal, setMewtwoMegaModal] = useState(false);
  const [plateModal, setPlateModal] = useState(false);
  const [synergyModalOpen, setSynergyModalOpen] = useState(false);
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [multiSaveModal, setMultiSaveModal] = useState<{ mode: 'save' | 'load' } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<SaveSlotId | null>(null);
  const [revivePrompt, setRevivePrompt] = useState<{
    team: Pokemon[];
    source: 'MAX_REVIVE' | 'JOHTO_BEASTS';
    allowedSpeciesIds?: readonly number[];
    ownerLabel?: string;
    onConfirm: (indices: number[]) => void;
  } | null>(null);
  const [battleSpeed, setBattleSpeed] = useState<BattleSpeed>(() => getBattleSpeed());

  useEffect(() => subscribeBattleSpeed(setBattleSpeed), []);

  const p1ActiveKey = `${snap.t1[snap.i1]?.id ?? 0}:${snap.t1[snap.i1]?.sd ?? ''}:${snap.t1[snap.i1]?.shiny ? 1 : 0}`;
  const p2ActiveKey = `${snap.t2[snap.i2]?.id ?? 0}:${snap.t2[snap.i2]?.sd ?? ''}:${snap.t2[snap.i2]?.shiny ? 1 : 0}`;

  useEffect(() => {
    const mons = [...snapRef.current.t1, ...snapRef.current.t2];
    const imgs: HTMLImageElement[] = [];
    const seen = new Set<string>();
    for (const mon of mons) {
      if (!mon || mon.isDummy || mon.customSpriteUrl) continue;
      const front = buildBattleSpriteSources(mon.id, mon.sd, mon.shiny, false);
      const back = buildBattleSpriteSources(mon.id, mon.sd, mon.shiny, true);
      for (const s of [front[0], back[0], front[1], back[1]]) {
        if (!s?.url || seen.has(s.url)) continue;
        seen.add(s.url);
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.src = s.url;
        imgs.push(img);
      }
    }
    return () => {
      imgs.length = 0;
    };
  }, [p1Setup, p2Setup, p1ActiveKey, p2ActiveKey]);

  // Visual states
  const [arenaQuake, setArenaQuake] = useState(false);
  const [hideEnemyHud, setHideEnemyHud] = useState(true);
  const [hidePlayerHud, setHidePlayerHud] = useState(true);
  const [playerAnimClass, setPlayerAnimClass] = useState('fnt');
  const [enemyAnimClass, setEnemyAnimClass] = useState('fnt');
  const [overrideBySlot, setOverrideBySlot] = useState<{
    1: Pokemon | null;
    2: Pokemon | null;
  }>({ 1: null, 2: null });
  const [regiAssist, setRegiAssist] = useState<RegiAssistState | null>(null);
  const [wishTrioAssist, setWishTrioAssist] = useState<WishTrioAssistState | null>(null);
  const [weatherTrioRayquaza, setWeatherTrioRayquaza] = useState<WeatherTrioRayquazaState | null>(null);
  const [lunarNightmareAssist, setLunarNightmareAssist] = useState<LunarNightmareAssistState | null>(null);
  const [mewAttackSide, setMewAttackSide] = useState<'player' | 'enemy' | null>(null);
  const [intro, setIntro] = useState<IntroVisualState>({
    show: true,
    open: false,
    flashGo: false,
    barPhase: 'idle',
  });

  // DOM refs
  const arenaRef = useRef<HTMLDivElement>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxOverlayRef = useRef<HTMLDivElement>(null);
  const playerWrapRef = useRef<HTMLDivElement>(null);
  const enemyWrapRef = useRef<HTMLDivElement>(null);
  const regiAssistWrapRef = useRef<HTMLDivElement>(null);
  const lunarNightmareAssistRef = useRef<HTMLDivElement>(null);
  const wishTrioSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const mewPlayerWrapRef = useRef<HTMLDivElement>(null);
  const mewEnemyWrapRef = useRef<HTMLDivElement>(null);

  const sessionRef = useRef(0);

  const getPlayerLabel = useCallback(
    (slot: 1 | 2) => (slot === 1 ? `P1 ${p1Name}` : `P2 ${p2Name}`),
    [p1Name, p2Name]
  );

  const getMon = (slot: 1 | 2): Pokemon =>
    slot === 1
      ? snapRef.current.t1[snapRef.current.i1]
      : snapRef.current.t2[snapRef.current.i2];

  const getTeam = (slot: 1 | 2): Pokemon[] =>
    slot === 1 ? snapRef.current.t1 : snapRef.current.t2;

  const getSpeed = (m: Pokemon, o?: Pokemon | null) =>
    getEffectiveSpeed(m, snapRef.current.w, o);

  const isForegroundSlot = (slot: 1 | 2): boolean =>
    slot === snapRef.current.perspective;

  const updateDialogue = useCallback((msg: string) => {
    dialogueRef.current = msg;
    setDialogue(msg);
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => {
      const next = [...prev, msg];
      logsRef.current = next;
      return next;
    });
  }, []);

  const say = useCallback(
    async (msg: string, delay = 780, sid?: number) => {
      if (sid !== undefined && sid !== sessionRef.current) return;
      updateDialogue(msg);
      addLog(msg);
      await wait(delay);
    },
    [addLog, updateDialogue]
  );

  const triggerQuake = useCallback(() => {
    setArenaQuake(false);
    requestAnimationFrame(() => {
      setArenaQuake(true);
      setTimeout(() => setArenaQuake(false), scaleMs(460));
    });
  }, []);

  const ballBurst = useCallback((isForeground: boolean, col = '#fff') => {
    const ov = fxOverlayRef.current;
    const arenaEl = arenaRef.current;
    const wrap = isForeground ? playerWrapRef.current : enemyWrapRef.current;
    if (ov && arenaEl && wrap) {
      const { x, y } = getElementCenter(arenaEl, wrap);
      ov.innerHTML = `<div class="fx-rng" style="left:${x}px;top:${y}px;border-color:${col}"></div><div class="fx-fl" style="background:rgba(255,255,255,.35)"></div>`;
    }
    if (isForeground) {
      setPlayerAnimClass('b-pop');
      setTimeout(() => {
        setPlayerAnimClass((prev) => (prev === 'b-pop' ? '' : prev));
        if (ov) ov.innerHTML = '';
      }, scaleMs(450));
    } else {
      setEnemyAnimClass('b-pop');
      setTimeout(() => {
        setEnemyAnimClass((prev) => (prev === 'b-pop' ? '' : prev));
        if (ov) ov.innerHTML = '';
      }, scaleMs(450));
    }
  }, []);

  const playShinyEntryFx = useCallback(async (slot: 1 | 2, mon: Pokemon, sid: number) => {
    if (!mon?.shiny || sid !== sessionRef.current) return;
    battleSound.shinySparkle();
    const isFg = slot === snapRef.current.perspective;
    const arenaEl = arenaRef.current;
    const cv = fxCanvasRef.current;
    const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
    if (arenaEl && cv && wrap) {
      const center = getElementCenter(arenaEl, wrap);
      await runShinySparkleFx(arenaEl, cv, center);
    } else {
      await wait(550);
    }
  }, []);

  const playLunarNightmareEntry = useCallback(
    async (mon: Pokemon, slot: 1 | 2, sid: number) => {
      if (!mon || mon.hp <= 0 || sid !== sessionRef.current) return;
      const team = slot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      if (!hasDarkraiCresseliaSynergy(team)) return;
      const kind = isCresseliaMon(mon)
        ? 'CRESSELIA'
        : isDarkraiMon(mon)
          ? 'DARKRAI'
          : null;
      if (!kind) return;
      const isFg = slot === snapRef.current.perspective;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
      battleSound.playLunarNightmareEntry(kind);
      if (arenaEl && cv && wrap) {
        await runLunarNightmareEntryFx(arenaEl, cv, wrap, kind, isFg);
      } else {
        await wait(520);
      }
    },
    []
  );

  const applyRegiSynergyOnEntry = useCallback(
    async (mon: Pokemon, slot: 1 | 2, sid: number) => {
      if (sid !== sessionRef.current || snapRef.current.over || !mon || mon.hp <= 0 || mon.regiSynergyApplied) {
        return;
      }
      const team = slot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      const pLbl = getPlayerLabel(slot);
      const cid = getCanonicalSpeciesId(mon.id);
      const fullRegi = hasFullRegiParty(team);
      if (REGI_SERIES_IDS.has(cid) && team.some((m) => getCanonicalSpeciesId(m.id) === REGIGIGAS_ID)) {
        mon.regiSynergyApplied = true;
        const keys: StatKey[] = ['atk', 'def', 'spa', 'spd', 'spe'];
        for (const k of keys) {
          mon.stg[k] = Math.min(6, mon.stg[k] + 1);
        }
        battleSound.statStage(true, true);
        syncUi();
        await say(`${pLbl}: 레지기가스의 기운으로 ${mon.nm}의 모든 능력치가 올랐다!`, 750, sid);
        if (fullRegi && sid === sessionRef.current) {
          if (slot === 1) snapRef.current.regiResonance1 = true;
          else snapRef.current.regiResonance2 = true;
          syncUi();
        }
      } else if (cid === REGIGIGAS_ID && fullRegi) {
        mon.regiSynergyApplied = true;
        mon.stg.atk = Math.min(6, mon.stg.atk + 3);
        mon.stg.def = Math.min(6, mon.stg.def + 3);
        battleSound.statStage(true, true);
        syncUi();
        await say(
          `${pLbl}: 고대의 기운이 공명하며 레지시리즈가 모두 모여 레지기가스의 공격과 방어가 3단계 올랐다!`,
          800,
          sid
        );
        if (sid === sessionRef.current) {
          if (slot === 1) snapRef.current.regiResonance1 = true;
          else snapRef.current.regiResonance2 = true;
          syncUi();
        }
      }
    },
    [getPlayerLabel, say, syncUi]
  );

  const applyRuinousSynergyOnEntry = useCallback(
    async (mon: Pokemon, slot: 1 | 2, sid: number) => {
      if (
        sid !== sessionRef.current ||
        snapRef.current.over ||
        !mon ||
        mon.hp <= 0 ||
        mon.ruinousSynergyApplied ||
        mon.illusionTarget
      ) {
        return;
      }
      const team = slot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      const pLbl = getPlayerLabel(slot);
      if (isRuinousMon(mon) && hasAllRuinousQuartet(team)) {
        mon.ruinousSynergyApplied = true;
        mon.stg.atk = Math.min(6, mon.stg.atk + 1);
        mon.stg.spa = Math.min(6, mon.stg.spa + 1);
        battleSound.statStage(true, true);
        syncUi();
        await say(`${pLbl}: 재앙의 파편이 공명하며 ${mon.nm}의 공격과 특수공격이 1단계씩 올랐다!`, 750, sid);
      }
    },
    [getPlayerLabel, say, syncUi]
  );

  const playEvoFx = useCallback(
    async (
      slot: 1 | 2,
      col1: string,
      col2: string,
      onTransform: () => void,
      sid: number,
      sfxKind: GimmickSfxKind = 'MEGA'
    ) => {
      if (sid !== sessionRef.current) return;
      const isFg = slot === snapRef.current.perspective;
      const ov = fxOverlayRef.current;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
      const monId = getMon(slot).id;
      battleSound.playGimmickSfx(sfxKind, monId);

      const animCls = sfxKind === 'MEGA' ? 'a-mega-ev' : 'a-ev';
      if (isFg) setPlayerAnimClass(animCls);
      else setEnemyAnimClass(animCls);

      if (arenaEl && cv && wrap) {
        const center = getElementCenter(arenaEl, wrap);
        await runEvoFx(
          arenaEl,
          cv,
          center,
          col1,
          col2,
          sfxKind,
          monId,
          () => {
            if (sid !== sessionRef.current) return;
            onTransform();
            if (sfxKind === 'MEGA') {
              battleSound.playMegaSpeciesCry(getMon(slot).id);
            }
            triggerQuake();
          },
          () => sid !== sessionRef.current,
          { isPlayer: isFg, targetEl: wrap }
        );
      } else {
        await wait(560);
        if (sid !== sessionRef.current) return;
        onTransform();
        if (sfxKind === 'MEGA') {
          battleSound.playMegaSpeciesCry(getMon(slot).id);
        }
        triggerQuake();
        await wait(700);
      }

      if (sid !== sessionRef.current) return;
      if (isFg) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      if (ov) ov.innerHTML = '';
    },
    [triggerQuake]
  );

  const triggerHeroPairSynergyOnEntry = useCallback(
    async (entering: Pokemon, slot: 1 | 2, sid: number) => {
      const team = slot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      if (
        sid !== sessionRef.current ||
        snapRef.current.over ||
        !entering ||
        entering.hp <= 0 ||
        !entering.heroForm ||
        !hasZacianZamazentaSynergy(team)
      ) {
        return;
      }

      if (!entering.heroTransformed) {
        const isZacian = entering.heroForm === 'ZACIAN';
        await say(
          `${getPlayerLabel(slot)}의 자시안과 자마젠타가 공명하며 녹슨${isZacian ? '검' : '방패'}이 눈부시게 빛난다!`,
          700,
          sid
        );
        if (sid !== sessionRef.current) return;
        await playEvoFx(
          slot,
          isZacian ? '#38bdf8' : '#ef4444',
          '#fde047',
          () => {
            applyHeroCrownedTransform(entering);
            team.forEach((m) => {
              applyHeroCrownedTransform(m);
            });
            syncUi();
          },
          sid,
          'HERO'
        );
        if (sid !== sessionRef.current) return;
        await say(
          `${entering.nm}(은)는 킬 조건 없이 즉시 ${isZacian ? '검왕 자시안' : '방패왕 자마젠타'}으로 각성했다!`,
          820,
          sid
        );
        if (sid !== sessionRef.current) return;
      } else {
        team.forEach((m) => {
          applyHeroCrownedTransform(m);
        });
      }

      entering.entryBoostDone = true;
      if (entering.stg.atk < 6 || entering.stg.def < 6) {
        entering.stg.atk = Math.min(6, entering.stg.atk + 1);
        entering.stg.def = Math.min(6, entering.stg.def + 1);
        battleSound.statStage(true, true);
        syncUi();
        await say(
          `${entering.nm}의 영웅 공명으로 공격과 방어가 1단계씩 올랐다!`,
          720,
          sid
        );
      }
    },
    [getPlayerLabel, playEvoFx, say, syncUi]
  );

  // Ambient weather particles
  useEffect(() => {
    const cv = snowCanvasRef.current;
    if (!cv) return;
    return startAmbientParticles(cv, () => ({
      stage: 'CYNTHIA',
      weather: snapRef.current.w,
      terrain: snapRef.current.terrain,
    }));
  }, []);

  // Periodic high-pitched Mew companion cry when a Legendary Bird is active with full Bird trio
  useEffect(() => {
    if (intro.show || snap.over || muted) return;
    const p1Cur = snap.t1[snap.i1];
    const p2Cur = snap.t2[snap.i2];
    const hasMew =
      Boolean(p1Cur && p1Cur.hp > 0 && isLegendaryBird(p1Cur) && hasAllLegendaryBirds(snap.t1)) ||
      Boolean(p2Cur && p2Cur.hp > 0 && isLegendaryBird(p2Cur) && hasAllLegendaryBirds(snap.t2));
    if (!hasMew) return;
    const timer = window.setInterval(() => {
      const s = snapRef.current;
      if (s.over || s.busy) return;
      const a1 = s.t1[s.i1];
      const a2 = s.t2[s.i2];
      if (
        (a1 && a1.hp > 0 && isLegendaryBird(a1) && hasAllLegendaryBirds(s.t1)) ||
        (a2 && a2.hp > 0 && isLegendaryBird(a2) && hasAllLegendaryBirds(s.t2))
      ) {
        battleSound.mewHighCry(true);
      }
    }, 4200);
    return () => window.clearInterval(timer);
  }, [intro.show, muted, snap.i1, snap.i2, snap.over, snap.t1, snap.t2]);

  const playIntro = useCallback(
    async (sid: number) => {
      battleSound.playBgm('CYNTHIA');
      setMenuView('MAIN');
      setHideEnemyHud(true);
      setHidePlayerHud(true);
      setEnemyAnimClass('fnt');
      setPlayerAnimClass('fnt');
      setIntro({ show: true, open: false, flashGo: false, barPhase: 'idle' });

      const chalMsg = `${p1Name} vs ${p2Name}! 2인 실전 배틀이 시작되었다!`;
      updateDialogue(chalMsg);
      addLog(chalMsg);

      await wait(120);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, flashGo: true }));

      await wait(450);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'in' }));

      await wait(2400);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'out' }));

      await wait(240);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, open: true }));

      await wait(450);
      if (sid !== sessionRef.current) return;

      setHideEnemyHud(false);
      ballBurst(false, '#ef4444');
      await say(
        `P2 ${josa(p2Name, '은', '는')} ${josa(snapRef.current.t2[0].nm, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (snapRef.current.t2[0]?.shiny) {
        await playShinyEntryFx(2, snapRef.current.t2[0], sid);
        if (sid !== sessionRef.current) return;
      }
      await playLunarNightmareEntry(snapRef.current.t2[0], 2, sid);
      if (sid !== sessionRef.current) return;
      await applyRegiSynergyOnEntry(snapRef.current.t2[0], 2, sid);
      if (sid !== sessionRef.current) return;
      await applyRuinousSynergyOnEntry(snapRef.current.t2[0], 2, sid);
      if (sid !== sessionRef.current) return;
      await triggerHeroPairSynergyOnEntry(snapRef.current.t2[0], 2, sid);
      if (sid !== sessionRef.current) return;
      if (isLegendaryBird(snapRef.current.t2[0]) && hasAllLegendaryBirds(snapRef.current.t2)) {
        battleSound.mewHighCry(false);
      }
      await triggerEntryAbility(snapRef.current.t2[0], null, 2, sid);
      if (sid !== sessionRef.current) return;

      setHidePlayerHud(false);
      ballBurst(true, '#38bdf8');
      await say(
        `P1 ${josa(p1Name, '은', '는')} ${josa(snapRef.current.t1[0].nm, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (snapRef.current.t1[0]?.shiny) {
        await playShinyEntryFx(1, snapRef.current.t1[0], sid);
        if (sid !== sessionRef.current) return;
      }
      await playLunarNightmareEntry(snapRef.current.t1[0], 1, sid);
      if (sid !== sessionRef.current) return;
      await applyRegiSynergyOnEntry(snapRef.current.t1[0], 1, sid);
      if (sid !== sessionRef.current) return;
      await applyRuinousSynergyOnEntry(snapRef.current.t1[0], 1, sid);
      if (sid !== sessionRef.current) return;
      await triggerHeroPairSynergyOnEntry(snapRef.current.t1[0], 1, sid);
      if (sid !== sessionRef.current) return;
      if (isLegendaryBird(snapRef.current.t1[0]) && hasAllLegendaryBirds(snapRef.current.t1)) {
        battleSound.mewHighCry(false);
      }
      await triggerEntryAbility(snapRef.current.t1[0], snapRef.current.t2[0], 1, sid);
      if (sid !== sessionRef.current) return;

      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      snapRef.current.perspective = 1;
      snapRef.current.busy = false;
      syncUi();
      updateDialogue(`P1 ${p1Name}의 차례! ${josa(snapRef.current.t1[0].nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    },
    [addLog, applyRegiSynergyOnEntry, applyRuinousSynergyOnEntry, ballBurst, p1Name, p2Name, playLunarNightmareEntry, playShinyEntryFx, say, syncUi, triggerHeroPairSynergyOnEntry, updateDialogue]
  );

  const startBattleSession = useCallback(() => {
    const sid = ++sessionRef.current;
    if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
    logsRef.current = [];
    dialogueRef.current = '';
    setLogs([]);
    setFusionModal(false);
    setMewtwoMegaModal(false);
    setPlateModal(false);
    setSynergyModalOpen(false);
    setMultiSaveModal(null);
    setOverrideBySlot({ 1: null, 2: null });
    setRegiAssist(null);
    setWishTrioAssist(null);
    setWeatherTrioRayquaza(null);
    setLunarNightmareAssist(null);
    setMewAttackSide(null);
    snapRef.current = createInitialMultiSnap(p1Setup, p2Setup);
    syncUi();
    void playIntro(sid);
  }, [p1Setup, p2Setup, playIntro, syncUi]);

  useEffect(() => {
    if (initialSavedGame) {
      sessionRef.current++;
      if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
      const restored = JSON.parse(
        JSON.stringify(initialSavedGame.snap)
      ) as MultiBattleSnapshot;
      restored.busy = false;
      restored.gArm1 = false;
      restored.gArm2 = false;
      snapRef.current = restored;
      const restoredLogs = Array.isArray(initialSavedGame.logs)
        ? [...initialSavedGame.logs]
        : [];
      const fallbackDlg =
        initialSavedGame.dialogue ||
        `P${restored.perspective}의 차례!`;
      logsRef.current = restoredLogs;
      dialogueRef.current = fallbackDlg;
      setLogs(restoredLogs);
      updateDialogue(fallbackDlg);
      setFusionModal(false);
      setMewtwoMegaModal(false);
      setPlateModal(false);
      setSynergyModalOpen(false);
      setMultiSaveModal(null);
      setOverrideBySlot({ 1: null, 2: null });
      setRegiAssist(null);
      setWishTrioAssist(null);
      setWeatherTrioRayquaza(null);
      setLunarNightmareAssist(null);
      setMewAttackSide(null);
      setHideEnemyHud(false);
      setHidePlayerHud(false);
      setPlayerAnimClass('');
      setEnemyAnimClass('');
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setMenuView('MAIN');
      battleSound.playBgm('CYNTHIA');
      syncUi();
    } else {
      startBattleSession();
    }
    return () => {
      sessionRef.current++;
      battleSound.stopBgm(true);
    };
  }, [initialSavedGame, startBattleSession, syncUi, updateDialogue]);

  const isMewSuperEffectiveActor = (a: Pokemon, attackerSlot?: 1 | 2): boolean => {
    if (getCanonicalSpeciesId(a.id) !== MEW_ID) return false;
    const atkTeam =
      attackerSlot !== undefined
        ? attackerSlot === 1
          ? snapRef.current.t1
          : snapRef.current.t2
        : snapRef.current.t1.some((m) => m === a)
          ? snapRef.current.t1
          : snapRef.current.t2;
    return hasMewSuperEffectiveSynergy(atkTeam);
  };

  const calcEff = (m: Move, a: Pokemon, d: Pokemon, attackerSlot?: 1 | 2): number =>
    calcTypeEffectivenessWithAbility(
      m,
      a,
      d,
      getEffectiveWeatherType(snapRef.current.w, a, d),
      isMewSuperEffectiveActor(a, attackerSlot)
    );

  const dmgCalc = (a: Pokemon, d: Pokemon, m: Move, defenderSlot: 1 | 2) => {
    const defScreens = defenderSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
    const attackerTeam = defenderSlot === 1 ? snapRef.current.t2 : snapRef.current.t1;
    const ruinousComplete = isRuinousMon(a) && hasAllRuinousQuartet(attackerTeam);
    const forceSuperEffective =
      getCanonicalSpeciesId(a.id) === MEW_ID && hasMewSuperEffectiveSynergy(attackerTeam);
    return computeDamageWithAbilities({
      a,
      d,
      m,
      weather: snapRef.current.w,
      terrain: snapRef.current.terrain,
      defScreens,
      ruinousComplete,
      forceSuperEffective,
    });
  };

  const STAT_KO_MAP: Record<StatKey, string> = {
    atk: '공격',
    def: '방어',
    spa: '특수공격',
    spd: '특수방어',
    spe: '스피드',
  };

  const applyStatDrop = async (
    target: Pokemon,
    source: Pokemon | null | undefined,
    stat: StatKey,
    delta: number,
    sid: number,
    viaMirrorArmor = false
  ): Promise<boolean> => {
    if (sid !== sessionRef.current || target.hp <= 0 || delta >= 0) return false;
    const tAbRaw = resolvePokemonAbilityId(target);
    const broken = source ? isDefenderAbilityBroken(source, tAbRaw) : false;
    const tAb = broken ? null : tAbRaw;

    if (tAb === 'clear_body') {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 클리어바디로 능력치가 떨어지지 않는다!`, 550, sid);
      return false;
    }
    if (tAb === 'flower_veil' && target.tp.includes('풀')) {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 플라워베일로 능력치가 떨어지지 않는다!`, 550, sid);
      return false;
    }
    if (tAb === 'mirror_armor' && !viaMirrorArmor && source && source !== target && source.hp > 0) {
      battleSound.powerUp();
      await say(`${target.nm}의 미러아머가 능력치 하락을 되돌려주었다!`, 580, sid);
      return applyStatDrop(source, target, stat, delta, sid, true);
    }

    if (target.stg[stat] <= -6) {
      battleSound.statusMove('FAIL');
      await say(`${target.nm}의 ${josa(STAT_KO_MAP[stat], '은', '는')} 더 이상 떨어지지 않는다!`, 520, sid);
      return false;
    }

    target.stg[stat] = Math.max(-6, Math.min(6, target.stg[stat] + delta));
    battleSound.statStage(false, delta <= -2);
    syncUi();
    await say(
      `${target.nm}의 ${josa(STAT_KO_MAP[stat], '이', '가')} ${delta <= -2 ? '크게 ' : ''}떨어졌다!`,
      520,
      sid
    );

    if (
      source &&
      source !== target &&
      target.hp > 0 &&
      resolvePokemonAbilityId(target) === 'competitive' &&
      target.stg.spa < 6 &&
      sid === sessionRef.current
    ) {
      target.stg.spa = Math.min(6, target.stg.spa + 2);
      battleSound.statStage(true, true);
      syncUi();
      await say(`${target.nm}의 승기 발동! 특수공격이 크게 올랐다!`, 600, sid);
    }
    return true;
  };

  const canBattleBondEndure = (mon: Pokemon | null | undefined): boolean =>
    Boolean(
      mon &&
        !mon.isDummy &&
        !mon.battleBondEnduredUsed &&
        (Boolean(mon.battleBond) || resolvePokemonAbilityId(mon) === 'battle_bond')
    );

  const applyGuardedSelfDamage = (mon: Pokemon, dmg: number, baseMinHp = 0): boolean => {
    const rawNext = mon.hp - dmg;
    if (!mon.isDummy && mon.hp > 0 && rawNext <= 0 && canBattleBondEndure(mon)) {
      mon.hp = 1;
      mon.battleBondEnduredUsed = true;
      return true;
    }
    const minHp = mon.swarmChange && !mon.zygarde100 ? Math.max(1, baseMinHp) : baseMinHp;
    mon.hp = Math.max(minHp, rawNext);
    return false;
  };

  const triggerBattleBondEndureRevive = async (mon: Pokemon, slot: 1 | 2, sid: number) => {
    if (!mon || mon.hp <= 0 || sid !== sessionRef.current) return;
    mon.battleBondEnduredUsed = true;
    const lbl = `${getPlayerLabel(slot)}의 `;
    const isFg = isForegroundSlot(slot);
    await say(`${lbl}${josa(mon.nm, '은', '는')} 기절 직전 유대변화의 힘으로 체력을 1 남기고 버텼다!`, 700, sid);
    if (sid !== sessionRef.current || mon.hp <= 0) return;

    const healAmt = Math.max(1, Math.floor((mon.maxHp * 2) / 3));
    mon.hp = Math.min(mon.maxHp, mon.hp + healAmt);
    battleSound.heal();
    syncUi();

    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const wrap = isFg ? playerWrapRef.current : enemyWrapRef.current;
    const targetPt =
      arenaEl && wrap
        ? getElementCenter(arenaEl, wrap)
        : isFg
          ? { x: 220, y: 270 }
          : { x: 560, y: 150 };
    if (arenaEl && fxCv) {
      await runHealFx(arenaEl, fxCv, targetPt);
    } else {
      await wait(550);
    }
    if (sid !== sessionRef.current || mon.hp <= 0) return;
    await say(`${lbl}${mon.nm}의 체력이 2/3 회복되었다!`, 650, sid);
    if (sid !== sessionRef.current || mon.hp <= 0) return;

    const wasAsh = Boolean(mon.ash);
    if (!wasAsh && getCanonicalSpeciesId(mon.id) === 658) {
      mon.ash = 1;
      await playEvoFx(
        slot,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(mon, { skipRankUps: true });
          syncUi();
        },
        sid,
        'BOND'
      );
      if (sid !== sessionRef.current) return;
    } else {
      ballBurst(isFg, '#38bdf8');
      battleSound.playGimmickSfx('BOND', mon.id);
      syncUi();
      await wait(450);
      if (sid !== sessionRef.current) return;
    }

    const hadStatus =
      mon.sts !== 0 ||
      mon.slp > 0 ||
      mon.tox > 0 ||
      mon.cf > 0 ||
      (mon.taunt ?? 0) > 0 ||
      Boolean(mon.seed) ||
      Boolean(mon.cursed);
    mon.sts = 0;
    mon.slp = 0;
    mon.tox = 0;
    mon.cf = 0;
    mon.taunt = 0;
    mon.seed = 0;
    mon.cursed = 0;
    if (hadStatus) {
      battleSound.heal();
    }
    syncUi();

    if (!wasAsh) {
      await say(
        hadStatus
          ? `${lbl}${josa(mon.nm, '으로', '로')} 유대변화하며 모든 상태이상이 회복되었다!`
          : `${lbl}${josa(mon.nm, '은', '는')} 유대변화로 각성하며 상태이상까지 모두 정화되었다!`,
        850,
        sid
      );
    } else {
      await say(
        hadStatus
          ? `${lbl}${mon.nm}의 모든 상태이상이 말끔히 회복되었다!`
          : `${lbl}${mon.nm}의 유대변화가 다시 빛을 발했다!`,
        720,
        sid
      );
    }
  };

  const applyStealthRock = async (m: Pokemon, slot: 1 | 2, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const ab = resolvePokemonAbilityId(m);
    if (ab === 'magic_guard' || ab === 'levitate') {
      await say(
        `${getPlayerLabel(slot)}의 ${m.nm}은(는) ${ABILITY_DEFS[ab].name} 덕분에 뾰족한 바위 데미지를 받지 않았다!`,
        600,
        sid
      );
      return;
    }
    const eff = m.tp.reduce((acc, t) => acc * (CH['바위']?.[t] ?? 1), 1);
    const dmg = Math.max(1, Math.floor((m.maxHp * eff) / 8));
    const bondEndured = applyGuardedSelfDamage(m, dmg);
    battleSound.hit(eff >= 2 ? 2 : eff < 1 ? 0.5 : 1);
    syncUi();
    await say(`${getPlayerLabel(slot)}의 ${m.nm}에게 뾰족한 바위가 박혔다!`, 700, sid);
    if (bondEndured && m.hp === 1 && sid === sessionRef.current) {
      await triggerBattleBondEndureRevive(m, slot, sid);
    }
  };

  const infSt = async (
    t: Pokemon,
    s: Exclude<StatusCondition, 0>,
    sid: number,
    attacker?: Pokemon | null
  ) => {
    const check = canInflictStatus(t, s, snapRef.current.w, attacker, snapRef.current.terrain);
    if (!check.ok) {
      if (check.reason) {
        await say(check.reason, 580, sid);
      }
      return false;
    }
    t.sts = s;
    if (s === 'SLP') t.slp = 1 + Math.floor(Math.random() * 3);
    if (s === 'TOX') t.tox = 1;
    battleSound.statusMove(s);
    syncUi();
    const mm: Record<Exclude<StatusCondition, 0>, string> = {
      PAR: '마비되었다!',
      BRN: '화상을 입었다!',
      FRZ: '얼어붙었다!',
      SLP: '잠들어 버렸다!',
      PSN: '독에 중독되었다!',
      TOX: '맹독에 걸렸다!',
    };
    await say(`${josa(t.nm, '은', '는')} ${mm[s]}`, 600, sid);
    if (
      attacker &&
      attacker !== t &&
      attacker.hp > 0 &&
      t.hp > 0 &&
      (s === 'PAR' || s === 'BRN' || s === 'PSN' || s === 'TOX') &&
      resolvePokemonAbilityId(t) === 'synchronize' &&
      sid === sessionRef.current
    ) {
      const syncCheck = canInflictStatus(attacker, s, snapRef.current.w, t, snapRef.current.terrain);
      if (syncCheck.ok) {
        attacker.sts = s;
        if (s === 'TOX') attacker.tox = 1;
        battleSound.statusMove(s);
        syncUi();
        await say(`${t.nm}의 싱크로로 ${attacker.nm}에게도 같은 상태이상이 옮았다!`, 580, sid);
      }
    }
    return true;
  };

  const setWeatherFromAbility = async (
    wt: WeatherType,
    sourceName: string,
    abilityName: string,
    sid: number
  ) => {
    if (sid !== sessionRef.current) return;
    const curW = snapRef.current.w?.type;
    const isExtreme = wt === 'RAIN' || wt === 'SUN_EX' || wt === 'DELTA';
    if (!isExtreme && (curW === 'RAIN' || curW === 'SUN_EX' || curW === 'DELTA')) {
      return;
    }
    if (curW === wt) return;
    snapRef.current.w = { type: wt, t: 5 };
    battleSound.statusMove(wt === 'HAIL' || wt === 'SAND' ? 'HAZE' : 'ROCK');
    syncUi();
    const weatherMsg: Record<WeatherType, string> = {
      SUN: '햇살이 강해졌다!',
      HAIL: '하늘에서 싸라기눈이 내리기 시작했다!',
      RAIN_BASE: '하늘에서 비가 내리기 시작했다!',
      SAND: '모래바람이 불기 시작했다!',
      RAIN: '강한 비가 쏟아지기 시작했다!',
      SUN_EX: '아주 강한 햇살이 내리쬐기 시작했다!',
      DELTA: '난기류가 비행 타입을 감싸기 시작했다!',
      BLOOD_MOON: '하늘이 핏빛달로 물들었다!',
      LIFE_HUNT: '생명의 기운이 대지를 감싸기 시작했다!',
    };
    await say(`${sourceName}의 특성 ${abilityName}! ${weatherMsg[wt]}`, 650, sid);
  };

  const triggerEntryAbility = async (
    entering: Pokemon,
    foe: Pokemon | null | undefined,
    slot: 1 | 2,
    sid: number
  ) => {
    if (sid !== sessionRef.current || snapRef.current.over || entering.hp <= 0) return;
    const team = getTeam(slot);
    const rawAb = resolvePokemonAbilityId(entering);

    if (rawAb === 'illusion') {
      const disguiseCandidates = team.filter((m) => m !== entering && m.hp > 0);
      const disguiseTarget = disguiseCandidates[disguiseCandidates.length - 1];
      if (disguiseTarget) {
        entering.illusionTarget = {
          id: disguiseTarget.id,
          sd: disguiseTarget.sd,
          nm: disguiseTarget.nm,
          em: disguiseTarget.em,
          shiny: disguiseTarget.shiny,
        };
        syncUi();
      } else {
        entering.illusionTarget = undefined;
      }
    }

    if (rawAb === 'trace' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (!NON_TRACEABLE_ABILITIES.has(foeAb)) {
        entering.copiedAbility = foeAb;
        battleSound.powerUp();
        syncUi();
        await say(
          `${getPlayerLabel(slot)}의 ${entering.nm}의 트레이스! ${foe.nm}의 ${ABILITY_DEFS[foeAb].name}(을)를 복사했다!`,
          650,
          sid
        );
        if (sid !== sessionRef.current) return;
      }
    }

    const ab = resolvePokemonAbilityId(entering);

    if (ab === 'air_lock' && snapRef.current.w) {
      await say(`${entering.nm}의 에어록으로 날씨의 영향이 사라졌다!`, 620, sid);
      if (sid !== sessionRef.current) return;
    }
    if (ab === 'drought') {
      await setWeatherFromAbility('SUN', entering.nm, '가뭄', sid);
    } else if (ab === 'orichalcum_pulse') {
      await setWeatherFromAbility('SUN', entering.nm, '진홍빛고동', sid);
    } else if (ab === 'drizzle') {
      await setWeatherFromAbility('RAIN_BASE', entering.nm, '잔비', sid);
    } else if (ab === 'sand_stream') {
      await setWeatherFromAbility('SAND', entering.nm, '모래날림', sid);
    } else if (ab === 'snow_warning') {
      await setWeatherFromAbility('HAIL', entering.nm, '눈퍼뜨리기', sid);
    } else if (ab === 'grassy_surge') {
      if (snapRef.current.terrain?.type !== 'GRASSY') {
        snapRef.current.terrain = { type: 'GRASSY', t: 5 };
        battleSound.heal();
        syncUi();
        await say(`${entering.nm}의 특성 그래스메이커! 발밑에 그래스필드가 펼쳐졌다!`, 650, sid);
      }
    } else if (ab === 'electric_surge' || ab === 'hadron_engine') {
      if (snapRef.current.terrain?.type !== 'ELECTRIC') {
        snapRef.current.terrain = { type: 'ELECTRIC', t: 5 };
        battleSound.statusMove('PAR');
        battleSound.shinySparkle();
        syncUi();
        await say(
          `${entering.nm}의 특성 ${ab === 'hadron_engine' ? '하드론엔진' : '일렉트릭메이커'}! 주변 필드가 일렉트릭필드로 변했다!`,
          680,
          sid
        );
      }
    } else if (ab === 'intimidate' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (foeAb === 'inner_focus' || foeAb === 'scrappy') {
        await say(`${foe.nm}의 ${ABILITY_DEFS[foeAb].name} 덕분에 위협이 통하지 않았다!`, 580, sid);
      } else {
        await say(`${entering.nm}의 위협!`, 420, sid);
        await applyStatDrop(foe, entering, 'atk', -1, sid);
      }
    } else if (ab === 'download' && foe && foe.hp > 0) {
      const boostKey: StatKey = foe.st.def < foe.st.spd ? 'atk' : 'spa';
      if (entering.stg[boostKey] < 6) {
        entering.stg[boostKey] = Math.min(6, entering.stg[boostKey] + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 다운로드로 ${STAT_KO_MAP[boostKey]}이 올랐다!`, 600, sid);
      }
    } else if (ab === 'intrepid_sword' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.atk < 6) {
        entering.stg.atk = Math.min(6, entering.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불요의검! 공격이 올랐다!`, 600, sid);
      }
    } else if (ab === 'dauntless_shield' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.def < 6) {
        entering.stg.def = Math.min(6, entering.stg.def + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불굴의방패! 방어가 올랐다!`, 600, sid);
      }
    }
  };

  const transformZygarde100 = async (p: Pokemon, slot: 1 | 2, sid: number) => {
    if (p.zygarde100) return;
    p.zygarde100 = true;
    await say(
      `${getPlayerLabel(slot)} 지가르데의 특성 스웜체인지 발동! 수많은 셀이 모여든다!`,
      700,
      sid
    );
    await playEvoFx(
      slot,
      '#34d399',
      '#0ea5e9',
      () => {
        const newMax = calcHp(216);
        const hpGain = Math.max(0, newMax - p.maxHp);
        p.id = 10120;
        p.sd = 'zygarde-complete';
        p.nm = '지가르데(100%폼)';
        p.sc = 1.61;
        p.maxHp = newMax;
        p.hp = Math.min(newMax, p.hp + hpGain);
        p.st.atk = calcStat(100);
        p.st.def = calcStat(121);
        p.st.spa = calcStat(91);
        p.st.spd = calcStat(95);
        p.st.spe = calcStat(85);
        syncUi();
      },
      sid,
      'ZYGARDE'
    );
    await say(`${getPlayerLabel(slot)}의 지가르데는 퍼펙트 지가르데(100%폼)로 변신했다!`, 900, sid);
  };

  const triggerKillTransform = async (
    attacker: Pokemon,
    attackerSlot: 1 | 2,
    sid: number
  ) => {
    if (attacker.hp <= 0 || sid !== sessionRef.current) return;
    if (attacker.heroForm && !attacker.heroTransformed) {
      if (attacker.heroForm === 'ZACIAN') {
        await say(`${getPlayerLabel(attackerSlot)}의 자시안이 첫 쓰러뜨리기를 달성해 녹슨검이 빛난다!`, 700, sid);
        await playEvoFx(
          attackerSlot,
          '#38bdf8',
          '#fde047',
          () => {
            applyHeroCrownedTransform(attacker);
            attacker.stg.atk = Math.min(6, attacker.stg.atk + 1);
            syncUi();
          },
          sid,
          'HERO'
        );
        await say('자시안은 검왕 자시안으로 각성했다! (공격 1단계 상승!)', 850, sid);
      } else {
        await say(`${getPlayerLabel(attackerSlot)}의 자마젠타가 첫 쓰러뜨리기를 달성해 녹슨방패가 빛난다!`, 700, sid);
        await playEvoFx(
          attackerSlot,
          '#ef4444',
          '#fde047',
          () => {
            applyHeroCrownedTransform(attacker);
            attacker.stg.def = Math.min(6, attacker.stg.def + 1);
            syncUi();
          },
          sid,
          'HERO'
        );
        await say('자마젠타는 방패왕 자마젠타로 각성했다! (방어 1단계 상승!)', 850, sid);
      }
    }
    if (attacker.hp > 0 && attacker.battleBond && !attacker.ash && sid === sessionRef.current) {
      attacker.ash = 1;
      await say(`${getPlayerLabel(attackerSlot)}의 개굴닌자가 첫 쓰러뜨리기를 달성해 유대가 공명한다!`, 700, sid);
      await playEvoFx(
        attackerSlot,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(attacker, { skipRankUps: true });
          syncUi();
        },
        sid,
        'BOND'
      );
      await say(
        '특성 유대변화로 지우개굴닌자로 변신했다! (특수노력치 60 공격 전환 · 기술배치 변경 · 물수리검 강화!)',
        850,
        sid
      );
    }
  };

  const triggerXerneasYveltalKoSynergy = async (
    attacker: Pokemon,
    attackerSlot: 1 | 2,
    sid: number
  ) => {
    if (attacker.hp <= 0 || sid !== sessionRef.current) return;
    const team = getTeam(attackerSlot);
    if (!hasXerneasYveltalSynergy(team)) return;
    const cid = getCanonicalSpeciesId(attacker.id);
    if (cid !== 716 && cid !== 717) return;
    const activeWeather = snapRef.current.w?.type;
    if (cid === 716 && activeWeather === 'BLOOD_MOON') return;
    if (cid === 717 && activeWeather === 'LIFE_HUNT') return;
    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const isFg = isForegroundSlot(attackerSlot);
    const anchorWrap = isFg
      ? playerWrapRef.current
      : enemyWrapRef.current;
    const anchorPt =
      arenaEl && anchorWrap ? getElementCenter(arenaEl, anchorWrap) : { x: 420, y: 210 };

    if (cid === 716) {
      await say(
        `${getPlayerLabel(attackerSlot)} 제르네아스의 쓰러뜨리기에 호응해 하늘에서 이벨타르가 날아왔다!`,
        620,
        sid
      );
      if (sid !== sessionRef.current) return;
      battleSound.powerUp();
      if (arenaEl && fxCv) {
        await runYveltalSkyEventFx(arenaEl, fxCv, anchorPt, 'DESCEND', isFg);
      } else {
        await wait(700);
      }
      if (sid !== sessionRef.current) return;
      snapRef.current.arenaBgOverride = { type: 'DEAD_LAND', t: 3, fresh: true };
      snapRef.current.w = { type: 'BLOOD_MOON', t: 3, fresh: true };
      battleSound.statusMove('HAZE');
      syncUi();
      await say(
        '이벨타르의 기운으로 전장이 3턴간 죽음의 대지로 변하고 하늘에 핏빛달이 떠올랐다!',
        920,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (arenaEl && fxCv) {
        await runYveltalSkyEventFx(arenaEl, fxCv, anchorPt, 'ASCEND', isFg);
      } else {
        await wait(550);
      }
      if (sid !== sessionRef.current) return;
      await say('이벨타르는 다시 핏빛 하늘 위로 날아올랐다!', 600, sid);
    } else {
      await say(
        `${getPlayerLabel(attackerSlot)} 이벨타르의 쓰러뜨리기에 호응해 뒤쪽에서 제르네아스가 나타났다!`,
        620,
        sid
      );
      if (sid !== sessionRef.current) return;
      battleSound.heal();
      if (arenaEl && fxCv) {
        await runXerneasWorldTreeFx(arenaEl, fxCv, anchorPt, isFg);
      } else {
        await wait(800);
      }
      if (sid !== sessionRef.current) return;
      snapRef.current.arenaBgOverride = { type: 'WORLD_TREE', t: 3, fresh: true };
      snapRef.current.w = { type: 'LIFE_HUNT', t: 3, fresh: true };
      battleSound.powerUp();
      syncUi();
      await say(
        '제르네아스의 생명의 힘으로 전장이 3턴간 세계수로 변하고 생명의수렵이 시작되었다!',
        920,
        sid
      );
    }
  };

  const evoForSlot = async (slot: 1 | 2, p: Pokemon, sid: number) => {
    const s = snapRef.current;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    if (isUsed || p.hp <= 0 || p.emax) return;

    const markUsed = (lbl: string) => {
      if (slot === 1) {
        s.gUsed1 = true;
        s.gLbl1 = lbl;
      } else {
        s.gUsed2 = true;
        s.gLbl2 = lbl;
      }
    };

    const pLbl = getPlayerLabel(slot);

    if (p.gk === 'TERA' && p.tt) {
      const teraTheme = TERA_THEME[p.tt];
      markUsed(`${p.nm} ${p.tt} 테라스탈`);
      await say(
        `${pLbl}의 테라스탈오브가 눈부시게 빛난다! ${p.nm}에게 테라스탈의 힘이 모인다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        teraTheme.primary,
        teraTheme.secondary,
        () => {
          p.tera = 1;
          if (p.tt) p.tp = [p.tt];
          syncUi();
        },
        sid,
        'TERA'
      );
      await say(`${josa(p.nm, '은', '는')} ${p.tt} 타입으로 테라스탈했다! (자속 2.0배!)`, 850, sid);
    } else if (p.gk === 'BOND') {
      markUsed('지우개굴닌자 유대변화');
      p.ash = 1;
      await say(`${pLbl}의 개굴닌자와 트레이너의 유대가 강하게 공명한다!`, 700, sid);
      await playEvoFx(
        slot,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(p, { skipRankUps: true });
          syncUi();
        },
        sid,
        'BOND'
      );
      await say(
        '개굴닌자는 지우개굴닌자로 변신했다! (특수노력치 60 공격 전환 · 기술배치 변경 · 물수리검 강화!)',
        850,
        sid
      );
    } else if (p.gk === 'MY') {
      markUsed('메가리자몽Y 메가진화');
      p.mY = 1;
      await say(`${pLbl}의 리자몽나이트Y가 뜨겁게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#fde047',
        '#ef4444',
        () => {
          p.id = 10035;
          p.sd = 'charizard-megay';
          p.nm = '메가리자몽Y';
          p.sc = 1.18;
          p.st.atk = calcStat(104);
          p.st.spa = calcStat(159);
          p.st.spd = calcStat(115);
          s.w = { type: 'SUN', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('리자몽은 메가리자몽Y로 메가진화했다! (특성 가뭄: 쾌청!)', 850, sid);
    } else if (p.gk === 'MD') {
      markUsed('메가망나뇽 메가진화');
      p.mD = 1;
      await say(`${pLbl}의 망나뇽나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#818cf8',
        '#fde047',
        () => {
          p.id = 10281;
          p.sd = 'dragonite-mega';
          p.nm = '메가망나뇽';
          p.sc = 1.16;
          p.st.atk = calcStat(124);
          p.st.def = calcStat(115);
          p.st.spa = calcStat(145);
          p.st.spd = calcStat(125);
          p.st.spe = calcStat(100);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('망나뇽은 메가망나뇽으로 메가진화했다!', 850, sid);
    } else if (p.gk === 'MS') {
      markUsed('메가나무킹 메가진화');
      p.mS = 1;
      await say(`${pLbl}의 나무킹나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#4ade80',
        '#0ea5e9',
        () => {
          p.id = 10065;
          p.sd = 'sceptile-mega';
          p.nm = '메가나무킹';
          p.tp = ['풀', '드래곤'];
          p.ot = ['풀', '드래곤'];
          p.lr = 1;
          p.sc = 1.12;
          p.st.atk = calcStat(110);
          p.st.def = calcStat(75);
          p.st.spa = calcStat(145);
          p.st.spe = calcStat(145);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('나무킹은 메가나무킹으로 메가진화했다!', 850, sid);
    } else if (p.gk === 'PKYOGRE') {
      markUsed('원시가이오가 원시회귀');
      p.primal = true;
      await say(`${pLbl}의 쪽빛구슬이 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#38bdf8',
        '#1d4ed8',
        () => {
          p.id = 10077;
          p.sd = 'kyogre-primal';
          p.nm = '원시가이오가';
          p.sc = 1.59;
          p.st.atk = calcStat(150);
          p.st.def = calcStat(90);
          p.st.spa = calcStat(180);
          p.st.spd = calcStat(160);
          p.st.spe = calcStat(90);
          s.w = { type: 'RAIN', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('가이오가는 원시가이오가로 원시회귀했다! (특성 시작의바다!)', 850, sid);
    } else if (p.gk === 'PGROUDON') {
      markUsed('원시그란돈 원시회귀');
      p.primal = true;
      await say(`${pLbl}의 주홍구슬이 작열한다!`, 700, sid);
      await playEvoFx(
        slot,
        '#ef4444',
        '#f59e0b',
        () => {
          p.id = 10078;
          p.sd = 'groudon-primal';
          p.nm = '원시그란돈';
          p.tp = ['땅', '불꽃'];
          p.ot = ['땅', '불꽃'];
          p.sc = 1.61;
          p.st.atk = calcStat(180);
          p.st.def = calcStat(160);
          p.st.spa = calcStat(150);
          p.st.spd = calcStat(90);
          p.st.spe = calcStat(90);
          s.w = { type: 'SUN_EX', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('그란돈은 원시그란돈으로 원시회귀했다! (특성 끝의대지!)', 850, sid);
    } else if (p.gk === 'MRAY') {
      markUsed('메가레쿠쟈 메가진화');
      p.mRay = true;
      await say(`${pLbl}의 염원이 레쿠쟈에게 닿아 천공의 힘이 해방된다!`, 700, sid);
      await playEvoFx(
        slot,
        '#4ade80',
        '#fde047',
        () => {
          p.id = 10079;
          p.sd = 'rayquaza-mega';
          p.nm = '메가레쿠쟈';
          p.sc = 1.61;
          p.st.atk = calcStat(180);
          p.st.def = calcStat(100);
          p.st.spa = calcStat(180);
          p.st.spd = calcStat(100);
          p.st.spe = calcStat(115);
          s.w = { type: 'DELTA', t: 5 };
          syncUi();
        },
        sid,
        'MRAY'
      );
      await say('레쿠쟈는 메가레쿠쟈로 메가진화했다! (특성 델타스트림!)', 850, sid);
    } else if (p.gk === 'MLOP') {
      markUsed('메가이어롭 메가진화');
      p.mLop = 1;
      await say(`${pLbl}의 이어롭나이트가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        '#f472b6',
        '#fb923c',
        () => {
          p.id = 10088;
          p.sd = 'lopunny-mega';
          p.nm = '메가이어롭';
          p.tp = ['노말', '격투'];
          p.ot = ['노말', '격투'];
          p.sc = 1.08;
          p.st.atk = calcStat(136);
          p.st.def = calcStat(94);
          p.st.spa = calcStat(54);
          p.st.spd = calcStat(96);
          p.st.spe = calcStat(135);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('이어롭은 메가이어롭으로 메가진화했다! (노말·격투 / 특성 배짱!)', 850, sid);
    } else if (isNormalMegaKind(p.gk)) {
      const mCfg = NORMAL_MEGA_CONFIGS[p.gk];
      markUsed(`${mCfg.megaName} 메가진화`);
      await say(`${pLbl}의 ${mCfg.baseName}의 ${mCfg.stoneName}가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        slot,
        mCfg.colors[0],
        mCfg.colors[1],
        () => {
          applyNormalMegaTransform(p, mCfg);
          if (mCfg.weather === 'SAND') {
            s.w = { type: 'SAND', t: 5 };
          }
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say(mCfg.completeMsg, 850, sid);
    } else if (p.gk === 'EMAX') {
      markUsed('무한다이맥스 각성');
      await say(
        `${pLbl}의 무한다이노에게 블랙나이트의 재앙 에너지가 폭주하며 무한 코어가 개방된다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#ef4444',
        '#a855f7',
        () => {
          applyEternamaxTransform(p);
          syncUi();
        },
        sid,
        'EMAX'
      );
      await say(
        '무한다이노는 무한다이맥스 무한다이노로 각성했다! (체력 +115 · 방어·특방 250 / 다이맥스포 → 무한다이빔!)',
        900,
        sid
      );
    }
  };

  const isLatiasMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 380 || m.id === 10062));
  const isLatiosMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 381 || m.id === 10063));

  const setSlotOverride = (slot: 1 | 2, mon: Pokemon | null) =>
    setOverrideBySlot((prev) => ({ ...prev, [slot]: mon }));

  const triggerAutoLatiMega = async (slot: 1 | 2, sid: number) => {
    if (sid !== sessionRef.current || snapRef.current.over) return;
    const count =
      slot === 1 ? snapRef.current.latiSigCount1 : snapRef.current.latiSigCount2;
    if (count < 3) return;
    const mon = getMon(slot);
    if (!mon || mon.hp <= 0 || mon.mLati) return;
    const pLbl = getPlayerLabel(slot);

    if (isLatiasMon(mon)) {
      mon.mLati = true;
      await say(
        `${pLbl}의 라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티아스나이트가 눈부시게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#f472b6',
        '#a855f7',
        () => {
          mon.id = 10062;
          mon.sd = 'latias-mega';
          mon.nm = '메가라티아스';
          mon.sc = 1.43;
          mon.st.atk = calcStat(100);
          mon.st.def = calcStat(120);
          mon.st.spa = calcStat(140);
          mon.st.spd = calcStat(150);
          mon.st.spe = calcStat(110);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say('라티아스는 메가라티아스로 메가진화했다!', 850, sid);
    } else if (isLatiosMon(mon)) {
      mon.mLati = true;
      await say(
        `${pLbl}의 라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티오스나이트가 날카롭게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#60a5fa',
        '#818cf8',
        () => {
          mon.id = 10063;
          mon.sd = 'latios-mega';
          mon.nm = '메가라티오스';
          mon.sc = 1.46;
          mon.st.atk = calcStat(130);
          mon.st.def = calcStat(100);
          mon.st.spa = calcStat(160);
          mon.st.spd = calcStat(120);
          mon.st.spe = calcStat(110);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say('라티오스는 메가라티오스로 메가진화했다!', 850, sid);
    }
  };

  const execAtk = async (
    a: Pokemon,
    d: Pokemon,
    m: Move,
    attackerSlot: 1 | 2,
    sid: number,
    options?: {
      foeMoveCat?: Move['cat'];
      foeAlreadyMoved?: boolean;
      isSummonedLatios?: boolean;
      isSummonedRegi?: boolean;
      isSummonedMew?: boolean;
      isWishTrioAssist?: boolean;
      isSummonedRayquaza?: boolean;
      isSummonedDarkrai?: boolean;
    }
  ): Promise<{ fl: number }> => {
    const defenderSlot: 1 | 2 = attackerSlot === 1 ? 2 : 1;
    if (a.hp <= 0 || snapRef.current.over || sid !== sessionRef.current) return { fl: 0 };

    if (a.sts === 'SLP') {
      a.slp--;
      if (a.slp > 0) {
        a.chargingMove = null;
        await say(`${getPlayerLabel(attackerSlot)}의 ${josa(a.nm, '은', '는')} 쿨쿨 잠들어 있다!`, 750, sid);
        return { fl: 0 };
      }
      a.sts = 0;
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 눈을 떴다!`, 650, sid);
    }

    if (a.sts === 'FRZ') {
      if (Math.random() < 0.2 || m.type === '불꽃') {
        a.sts = 0;
        syncUi();
        await say(`${a.nm}의 얼음이 녹았다!`, 650, sid);
      } else {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 얼어붙어서 움직일 수 없다!`, 750, sid);
        return { fl: 0 };
      }
    }

    if (a.sts === 'PAR' && Math.random() < 0.25) {
      a.chargingMove = null;
      await say(`${josa(a.nm, '은', '는')} 몸이 저려서 움직일 수 없다!`, 750, sid);
      return { fl: 0 };
    }

    if (a.cf > 0) {
      a.cf--;
      if (!a.cf) {
        await say(`${a.nm}의 혼란이 풀렸다!`, 650, sid);
      } else {
        await say(`${josa(a.nm, '은', '는')} 혼란에 빠져 있다!`, 450, sid);
        if (Math.random() < 1 / 3) {
          a.chargingMove = null;
          const selfDmg = Math.max(1, Math.floor((22 * 40 * (a.st.atk / a.st.def)) / 50 + 2));
          const bondEndured = applyGuardedSelfDamage(a, selfDmg, a.isDummy ? 1 : 0);
          battleSound.hit(1);
          syncUi();
          await say('영문도 모르고 자신을 공격했다!', 600, sid);
          if (bondEndured && a.hp === 1 && sid === sessionRef.current) {
            await triggerBattleBondEndureRevive(a, attackerSlot, sid);
          }
          return { fl: 0 };
        }
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };

    if (a.taunt && a.taunt > 0 && m.cat === '변화') {
      battleSound.statusMove('FAIL');
      await say(`${josa(a.nm, '은', '는')} 도발에 걸려 ${josa(m.name, '을', '를')} 쓸 수 없다!`, 650, sid);
      return { fl: 0 };
    }

    const atkAb = resolvePokemonAbilityId(a);
    const defAbRaw = resolvePokemonAbilityId(d);
    const defBroken = isDefenderAbilityBroken(a, defAbRaw);
    const defAb = defBroken ? null : defAbRaw;
    const effMoveType = getEffectiveMoveType(m, a);
    const effMove: Move = effMoveType === m.type ? m : { ...m, type: effMoveType };

    if (!m.protect) {
      a.protectConsecutive = 0;
    }

    // Stance Change (Aegislash #681) before move executes
    if (atkAb === 'stance_change' && a.id === 681) {
      if (m.protect === 'KINGS_SHIELD' && a.bladeForm) {
        a.bladeForm = false;
        a.st.atk = calcStat(50);
        a.st.def = calcStat(140);
        a.st.spa = calcStat(50);
        a.st.spd = calcStat(140);
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 배틀스위치! 실드폼으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      } else if (m.cat !== '변화' && !a.bladeForm) {
        a.bladeForm = true;
        a.st.atk = calcStat(140);
        a.st.def = calcStat(50);
        a.st.spa = calcStat(140);
        a.st.spd = calcStat(50);
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 배틀스위치! 블레이드폼으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    // Libero (Cinderace #815) before attacking move
    if (atkAb === 'libero' && !a.liberoUsed && m.cat !== '변화') {
      a.liberoUsed = true;
      if (a.tp.length !== 1 || a.tp[0] !== effMoveType) {
        a.tp = [effMoveType];
        a.ot = [effMoveType];
        battleSound.powerUp();
        syncUi();
        await say(`${a.nm}의 리베로! ${effMoveType} 타입으로 변했다!`, 520, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    // Protean (Greninja #658) before any move
    if (atkAb === 'protean' && (a.tp.length !== 1 || a.tp[0] !== effMoveType)) {
      a.tp = [effMoveType];
      a.ot = [effMoveType];
      battleSound.powerUp();
      syncUi();
      await say(`${a.nm}의 변환자재! ${effMoveType} 타입으로 변했다!`, 520, sid);
      if (sid !== sessionRef.current) return { fl: 0 };
    }

    const wTypeNow = getEffectiveWeatherType(snapRef.current.w, a, d);
    if (m.solar && wTypeNow !== 'SUN' && wTypeNow !== 'SUN_EX' && a.chargingMove !== m.name) {
      a.chargingMove = m.name;
      battleSound.powerUp();
      syncUi();
      await say(`${getPlayerLabel(attackerSlot)}의 ${josa(a.nm, '은', '는')} 빛을 모으기 시작했다!`, 700, sid);
      return { fl: 0 };
    }
    a.chargingMove = null;

    if (!options?.isSummonedLatios && !options?.isSummonedRegi && !options?.isSummonedMew) {
      const targetsFoe =
        m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
      const ppCost = defAbRaw === 'pressure' && targetsFoe ? 2 : 1;
      m.cp = Math.max(0, m.cp - ppCost);
      syncUi();
    }
    await say(`${getPlayerLabel(attackerSlot)} · ${a.nm}의 ${m.name}!`, 480, sid);
    if (sid !== sessionRef.current) return { fl: 0 };

    if (m.fakeOut && (a.turnsOnField ?? 0) > 0) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다! (나온 첫 턴에만 사용할 수 있다)', 700, sid);
      return { fl: 0 };
    }

    if (m.suckerPunch && (options?.foeAlreadyMoved || options?.foeMoveCat === '변화')) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다!', 650, sid);
      return { fl: 0 };
    }

    const isFgAttacker = isForegroundSlot(attackerSlot);
    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const baseAw = isFgAttacker ? playerWrapRef.current : enemyWrapRef.current;
    const aw = options?.isSummonedRegi
      ? (regiAssistWrapRef.current ?? baseAw)
      : options?.isSummonedMew
        ? ((isFgAttacker ? mewPlayerWrapRef.current : mewEnemyWrapRef.current) ?? baseAw)
        : baseAw;
    const dw = isFgAttacker ? enemyWrapRef.current : playerWrapRef.current;
    const ac = arenaEl && aw ? getElementCenter(arenaEl, aw) : { x: 200, y: 200 };
    const dc = arenaEl && dw ? getElementCenter(arenaEl, dw) : { x: 500, y: 150 };

    const attackerTeam = attackerSlot === 1 ? snapRef.current.t1 : snapRef.current.t2;
    const isRuinousCompleteAtk =
      isRuinousMon(a) &&
      hasAllRuinousQuartet(attackerTeam);
    const mewForceSuper =
      getCanonicalSpeciesId(a.id) === MEW_ID &&
      hasMewSuperEffectiveSynergy(attackerTeam);

    const runFxSafe = (onHit?: () => void) => {
      if (SIGNATURE_MOVES.has(effMove.name)) {
        const isMegaMewtwo =
          a.id === 10043 ||
          a.id === 10044 ||
          Boolean(a.mMX) ||
          Boolean(a.mMY) ||
          a.sd === 'mewtwo-megax' ||
          a.sd === 'mewtwo-megay';
        battleSound.signatureMove(
          effMove.name,
          Boolean(a.heroTransformed || a.primal || a.id === 10077 || a.id === 10078),
          isMegaMewtwo ? 'MEGA_MEWTWO' : undefined
        );
      } else {
        battleSound.moveSfx(effMove, Boolean(a.ash || a.id === 10117));
      }
      if (arenaEl && fxCv) {
        return runMoveFx(arenaEl, fxCv, effMove, ac, dc, a, onHit, aw, isRuinousCompleteAtk, dw);
      }
      if (onHit) onHit();
      return Promise.resolve();
    };

    const STAT_KO = STAT_KO_MAP;

    const maybeTriggerWeatherTrioSynergy = async () => {
      if (
        options?.isSummonedRayquaza ||
        options?.isSummonedMew ||
        options?.isSummonedLatios ||
        options?.isSummonedRegi ||
        options?.isWishTrioAssist ||
        sid !== sessionRef.current ||
        snapRef.current.over ||
        a.hp <= 0 ||
        d.hp <= 0
      ) {
        return;
      }
      const wtCanonId = getCanonicalSpeciesId(a.id);
      if (wtCanonId !== 382 && wtCanonId !== 383) return;
      const wtTeam = attackerSlot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      if (!hasWeatherTrioSynergy(wtTeam)) return;
      if (Math.random() >= 0.5) return;
      const rayPartner = wtTeam.find((mon) => getCanonicalSpeciesId(mon.id) === 384);
      if (!rayPartner) return;

      const isFgDef = isForegroundSlot(defenderSlot);
      const rayActor: Pokemon = {
        ...rayPartner,
        hp: Math.max(1, rayPartner.hp || rayPartner.maxHp),
        sts: 0,
        cf: 0,
        taunt: 0,
        stg: { ...rayPartner.stg },
      };
      const meteorMove: Move = {
        name: '삼신 유성군',
        type: '드래곤',
        cat: rayActor.st.spa >= rayActor.st.atk ? '특수' : '물리',
        power: 95,
        acc: 999,
        pp: 99,
        cp: 99,
      };
      const raySide: 'player' | 'enemy' = isFgAttacker ? 'player' : 'enemy';
      const msg = `${a.nm}의 기세에 공명해 ${rayActor.nm}(이)가 운석과 함께 창공에서 강림했다!`;
      updateDialogue(msg);
      addLog(msg);
      setWeatherTrioRayquaza({ side: raySide, mon: rayPartner, phase: 'enter' });
      battleSound.playWeatherTrioSynergySfx('ENTRY');
      syncUi();
      await wait(40);
      if (sid !== sessionRef.current) {
        setWeatherTrioRayquaza(null);
        return;
      }
      setWeatherTrioRayquaza({ side: raySide, mon: rayPartner, phase: 'field' });

      let metEff = 1;
      let metCrit = 0;
      let metHit = false;
      let metBondEndured = false;

      const applyMeteorImpact = () => {
        if (metHit || sid !== sessionRef.current) return;
        metHit = true;
        const res = dmgCalc(rayActor, d, meteorMove, defenderSlot);
        metEff = res.ef;
        metCrit = res.cr ? 1 : 0;
        metBondEndured = applyGuardedSelfDamage(d, res.dmg, d.isDummy ? 1 : 0);
        battleSound.playWeatherTrioSynergySfx('COLOSSAL_BOOM');
        battleSound.hit(res.ef, true);
        triggerQuake();
        if (isFgDef) setPlayerAnimClass('a-hit');
        else setEnemyAnimClass('a-hit');
        syncUi();
      };

      if (arenaEl && fxCv) {
        await runWeatherTrioRayquazaFx(arenaEl, fxCv, dc, {
          onArriveField: () => {
            if (sid === sessionRef.current) {
              setWeatherTrioRayquaza({ side: raySide, mon: rayPartner, phase: 'field' });
            }
          },
          onMeteorHit: () => {
            if (sid === sessionRef.current) {
              battleSound.playWeatherTrioSynergySfx('METEOR_HIT');
            }
          },
          onColossalDrop: () => {
            if (sid === sessionRef.current) {
              battleSound.playWeatherTrioSynergySfx('COLOSSAL_DROP');
            }
          },
          onColossalImpact: applyMeteorImpact,
          onExitStart: () => {
            if (sid === sessionRef.current) {
              setWeatherTrioRayquaza({ side: raySide, mon: rayPartner, phase: 'exit' });
            }
          },
          shouldCancel: () => sid !== sessionRef.current,
        });
      } else {
        await wait(900);
        applyMeteorImpact();
      }

      setWeatherTrioRayquaza(null);
      if (isFgDef) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      if (sid !== sessionRef.current) return;
      if (!metHit) applyMeteorImpact();
      if (metCrit) await say('급소에 맞았다!', 460, sid);
      if (metEff >= 2) await say('효과가 굉장했다!', 500, sid);
      else if (metEff < 1 && metEff > 0) await say('효과가 별로인 듯하다...', 500, sid);
      if (metBondEndured && d.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(d, defenderSlot, sid);
      }
    };

    const maybeTriggerDarkraiCresseliaSleepSynergy = async () => {
      if (
        options?.isSummonedDarkrai ||
        options?.isSummonedMew ||
        options?.isSummonedLatios ||
        options?.isSummonedRegi ||
        options?.isWishTrioAssist ||
        options?.isSummonedRayquaza ||
        sid !== sessionRef.current ||
        snapRef.current.over ||
        a.hp <= 0 ||
        !isDarkraiMon(a) ||
        !hasDarkraiCresseliaSynergy(attackerTeam)
      ) {
        return;
      }
      const cresseliaPartner = attackerTeam.find((mon) => isCresseliaMon(mon));
      if (!cresseliaPartner) return;

      const msg = `몽환적인 밤하늘 아래 신비한 달빛이 내려와 ${a.nm}에게 초승달의기도 효과를 일으켰다!`;
      updateDialogue(msg);
      addLog(msg);

      let healedApplied = false;
      const applyLunarHeal = () => {
        if (healedApplied || sid !== sessionRef.current) return;
        healedApplied = true;
        const healAmt = Math.max(1, Math.floor(a.maxHp * 0.5));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        a.sts = 0;
        a.slp = 0;
        a.tox = 0;
        a.cf = 0;
        battleSound.signatureMove('초승달의기도', false);
        battleSound.heal();
        syncUi();
      };

      if (arenaEl && fxCv) {
        await runDarkraiCresseliaLunarDanceFx(
          arenaEl,
          fxCv,
          null,
          aw,
          {
            onCastHeal: applyLunarHeal,
            shouldCancel: () => sid !== sessionRef.current,
          }
        );
      } else {
        await wait(850);
        applyLunarHeal();
      }
      if (sid !== sessionRef.current) return;
      if (!healedApplied) applyLunarHeal();
      await say(`${a.nm}의 체력과 상태이상이 신비로운 달빛으로 회복되었다!`, 680, sid);
    };

    const maybeTriggerCresseliaDarkraiSynergy = async () => {
      if (
        options?.isSummonedDarkrai ||
        options?.isSummonedMew ||
        options?.isSummonedLatios ||
        options?.isSummonedRegi ||
        options?.isWishTrioAssist ||
        options?.isSummonedRayquaza ||
        sid !== sessionRef.current ||
        snapRef.current.over ||
        a.hp <= 0 ||
        d.hp <= 0 ||
        !isCresseliaMon(a) ||
        !hasDarkraiCresseliaSynergy(attackerTeam) ||
        Math.random() >= 0.5
      ) {
        return;
      }
      const darkraiPartner = attackerTeam.find((mon) => isDarkraiMon(mon));
      if (!darkraiPartner) return;

      const assistSide: 'player' | 'enemy' = isFgAttacker ? 'player' : 'enemy';
      const setActiveAnim = (cls: string) =>
        isFgAttacker ? setPlayerAnimClass(cls) : setEnemyAnimClass(cls);
      const darkraiActor: Pokemon = {
        ...darkraiPartner,
        hp: Math.max(1, darkraiPartner.hp || darkraiPartner.maxHp),
        sts: 0,
        cf: 0,
        taunt: 0,
        stg: { ...darkraiPartner.stg },
      };

      updateDialogue(`${a.nm}(이)가 텔레포트로 필드에서 사라졌다!`);
      setActiveAnim('teleport-warp-out');
      battleSound.uiMenu('GIMMICK', true);
      await wait(420);
      if (sid !== sessionRef.current) {
        setActiveAnim('');
        return;
      }
      setActiveAnim('teleported-hidden');
      await wait(110);
      if (sid !== sessionRef.current) {
        setActiveAnim('');
        return;
      }

      setLunarNightmareAssist({
        side: assistSide,
        kind: 'DARKRAI',
        mon: { ...darkraiPartner },
        phase: 'enter',
      });
      battleSound.playLunarNightmareEntry('DARKRAI');
      syncUi();
      await wait(430);
      if (sid !== sessionRef.current) {
        setLunarNightmareAssist(null);
        setActiveAnim('');
        return;
      }
      setLunarNightmareAssist({
        side: assistSide,
        kind: 'DARKRAI',
        mon: { ...darkraiPartner },
        phase: 'field',
      });

      const msg = `검은 공허가 펼쳐지며 ${darkraiPartner.nm}(이)가 텔레포트로 나타나 다크홀을 시전했다!`;
      updateDialogue(msg);
      addLog(msg);

      if (arenaEl && fxCv) {
        await runDarkraiVoidSynergyFx(
          arenaEl,
          fxCv,
          lunarNightmareAssistRef.current,
          dw,
          {
            onDarkVoidImpact: () => {
              if (sid === sessionRef.current) {
                battleSound.signatureMove('다크홀', false);
              }
            },
            shouldCancel: () => sid !== sessionRef.current,
          }
        );
      } else {
        battleSound.signatureMove('다크홀', false);
        await wait(850);
      }

      if (sid !== sessionRef.current) {
        setLunarNightmareAssist(null);
        setActiveAnim('');
        return;
      }

      if (d.hp > 0) {
        if (d.sts !== 0) {
          battleSound.statusMove('FAIL');
          await say(`${josa(d.nm, '은', '는')} 이미 상태이상 상태다!`, 620, sid);
        } else if (!(await infSt(d, 'SLP', sid, darkraiActor))) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 620, sid);
        }
      }

      if (sid !== sessionRef.current) {
        setLunarNightmareAssist(null);
        setActiveAnim('');
        return;
      }

      setLunarNightmareAssist({
        side: assistSide,
        kind: 'DARKRAI',
        mon: { ...darkraiPartner },
        phase: 'exit',
      });
      await wait(400);
      setLunarNightmareAssist(null);
      if (sid !== sessionRef.current) {
        setActiveAnim('');
        return;
      }

      setActiveAnim('teleport-warp-in');
      battleSound.uiMenu('GIMMICK', true);
      await wait(420);
      setActiveAnim('');
    };

    const targetsOpponent =
      m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
    if (targetsOpponent && d.protectKind) {
      if (m.cat !== '변화' && m.ct && atkAb === 'unseen_fist') {
        await say(`${a.nm}의 보이지않는주먹이 방어를 뚫었다!`, 520, sid);
      } else {
        battleSound.statusMove('FAIL');
        await say(`${josa(d.nm, '은', '는')} 공격을 방어했다!`, 600, sid);
        if (m.cat !== '변화' && m.ct && d.protectKind === 'KINGS_SHIELD' && a.hp > 0) {
          await applyStatDrop(a, d, 'atk', -2, sid);
        } else if (m.cat !== '변화' && m.ct && d.protectKind === 'BANEFUL_BUNKER' && a.hp > 0) {
          await infSt(a, 'PSN', sid, d);
        }
        return { fl: 0 };
      }
    }

    if (m.cat === '변화') {
      if (m.protect) {
        const consec = a.protectConsecutive ?? 0;
        if (Math.random() >= 1 / Math.pow(2, consec)) {
          a.protectConsecutive = 0;
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 620, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        a.protectKind = m.protect;
        a.protectConsecutive = consec + 1;
        syncUi();
        await say(
          m.protect === 'KINGS_SHIELD'
            ? `${josa(a.nm, '은', '는')} 킹실드로 몸을 지켰다!`
            : m.protect === 'BANEFUL_BUNKER'
              ? `${josa(a.nm, '은', '는')} 토치카 방어 태세를 갖췄다!`
              : `${josa(a.nm, '은', '는')} 방어 태세를 갖췄다!`,
          580,
          sid
        );
        return { fl: 0 };
      }
      if (m.w) {
        const curW = snapRef.current.w?.type;
        if (curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA') {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('HAZE');
        snapRef.current.w = { type: m.w, t: 5 };
        syncUi();
        await say('하늘에서 싸라기눈이 내리기 시작했다!', 650, sid);
        return { fl: 0 };
      }
      if (m.aurora) {
        const myScr = attackerSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
        if (wTypeNow !== 'HAIL' || (myScr.ls > 0 && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다! (싸라기눈이 내릴 때만 쓸 수 있다)', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        myScr.ls = 5;
        myScr.rf = 5;
        syncUi();
        await say(`오로라베일로 ${getPlayerLabel(attackerSlot)} 필드의 방어가 모두 강해졌다!`, 650, sid);
        return { fl: 0 };
      }
      if (m.scr) {
        const myScr = attackerSlot === 1 ? snapRef.current.scr1 : snapRef.current.scr2;
        if ((m.scr === 'LS' && myScr.ls > 0) || (m.scr === 'RF' && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('이미 장막 효과가 지속되고 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        if (m.scr === 'LS') {
          myScr.ls = 5;
          syncUi();
          await say(`빛의장막으로 ${getPlayerLabel(attackerSlot)} 필드의 특수 방어가 강해졌다!`, 600, sid);
        } else {
          myScr.rf = 5;
          syncUi();
          await say(`리플렉터로 ${getPlayerLabel(attackerSlot)} 필드의 물리 방어가 강해졌다!`, 600, sid);
        }
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
      if (m.sr) {
        const alreadySet = defenderSlot === 1 ? snapRef.current.sr1 : snapRef.current.sr2;
        if (alreadySet) {
          battleSound.statusMove('FAIL');
          await say('이미 뾰족한 바위가 펼쳐져 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('ROCK');
        if (defenderSlot === 1) snapRef.current.sr1 = true;
        else snapRef.current.sr2 = true;
        syncUi();
        await say(`${getPlayerLabel(defenderSlot)} 진영 주위에 뾰족한 바위가 떠다니기 시작했다!`, 650, sid);
        return { fl: 0 };
      }
      if (atkAb === 'prankster' && targetsOpponent && d.tp.includes('악')) {
        battleSound.statusMove('FAIL');
        await say(`악 타입인 ${d.nm}에게는 짓궂은마음의 변화 기술이 통하지 않는다!`, 650, sid);
        return { fl: 0 };
      }
      if (m.taunt) {
        if (d.taunt && d.taunt > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 도발에 걸려 있다!', 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('TAUNT');
        d.taunt = 3;
        syncUi();
        await say(`${josa(d.nm, '은', '는')} 도발에 넘어가 버렸다! (3턴간 변화기 불가)`, 650, sid);
        return { fl: 0 };
      }
      if (m.haze) {
        await runFxSafe();
        battleSound.statusMove('HAZE');
        a.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        d.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        a.eva = 0;
        d.eva = 0;
        syncUi();
        await say('흑안개로 모두의 능력 변화가 원래대로 돌아왔다!', 650, sid);
        return { fl: 0 };
      }
      if (m.dn) {
        let raDn = m.acc;
        if (raDn < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') raDn *= 1.1;
          const defEvaDn = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaDn > 0) raDn *= 3 / (3 + defEvaDn);
          if (Math.random() * 100 > raDn) {
            battleSound.statusMove('FAIL');
            await say('그러나 빗나갔다!', 650, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        for (const [k, v] of Object.entries(m.dn) as Array<[StatKey, number]>) {
          await applyStatDrop(d, a, k, v, sid);
        }
        return { fl: 0 };
      }
      if (m.hl) {
        if (a.hp >= a.maxHp && (!m.healStatus || a.sts === 0)) {
          battleSound.statusMove('FAIL');
          await say(`${a.nm}의 체력은 이미 가득 차 있다!`, 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        const healedHp = a.hp < a.maxHp;
        const curedStatus = Boolean(m.healStatus && a.sts !== 0);
        a.hp = Math.min(a.maxHp, a.hp + Math.floor(a.maxHp * m.hl));
        if (m.healStatus) {
          a.sts = 0;
          a.slp = 0;
          a.tox = 0;
        }
        if (m.roost) a.roosted = true;
        battleSound.heal();
        syncUi();
        await say(
          curedStatus && healedHp
            ? `${a.nm}의 체력과 상태이상이 모두 회복되었다!`
            : curedStatus
              ? `${a.nm}의 상태이상이 말끔히 회복되었다!`
              : `${a.nm}의 체력이 회복되었다!`,
          650,
          sid
        );
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
      if (m.inf) {
        const attackerTeamInf = attackerSlot === 1 ? snapRef.current.t1 : snapRef.current.t2;
        let effAcc =
          m.inf === 'TOX' && a.tp.includes('독')
            ? 999
            : getEffectiveMoveAcc(m, a, attackerTeamInf);
        if (effAcc < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') effAcc *= 1.1;
          const defEvaInf = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaInf > 0) effAcc *= 3 / (3 + defEvaInf);
          if (Math.random() * 100 > effAcc) {
            battleSound.statusMove('FAIL');
            await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 650, sid);
            return { fl: 0 };
          }
        }
        if (m.name === '수면가루' && d.tp.includes('풀')) {
          battleSound.statusMove('FAIL');
          await say(`풀 타입인 ${d.nm}에게는 가루가 통하지 않는다!`, 650, sid);
          return { fl: 0 };
        }
        if (effMoveType === '전기' && defAb === 'lightning_rod') {
          await runFxSafe();
          if (d.stg.spa >= 6) {
            battleSound.statusMove('FAIL');
            await say(`${d.nm}의 피뢰침! 하지만 특수공격은 더 이상 오르지 않는다!`, 650, sid);
          } else {
            d.stg.spa = Math.min(6, d.stg.spa + 1);
            battleSound.statStage(true);
            syncUi();
            await say(`${d.nm}의 피뢰침으로 특수공격이 올랐다!`, 650, sid);
          }
          return { fl: 0 };
        }
        if (effMoveType === '불꽃' && defAb === 'flash_fire') {
          await runFxSafe();
          d.flashFireBoosted = true;
          battleSound.powerUp();
          syncUi();
          await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 650, sid);
          return { fl: 0 };
        }
        if (m.inf === 'PAR' && d.tp.includes('땅')) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없는 것 같다...`, 650, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        if (d.sts !== 0) {
          battleSound.statusMove('FAIL');
          await say(`${josa(d.nm, '은', '는')} 이미 상태이상 상태다!`, 650, sid);
        } else if (!(await infSt(d, m.inf, sid, a))) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 650, sid);
        } else if (m.inf === 'SLP') {
          await maybeTriggerDarkraiCresseliaSleepSynergy();
        }
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
      if (m.cf) {
        await runFxSafe();
        if (d.cf > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 혼란 상태다!', 650, sid);
        } else {
          d.cf = 2 + Math.floor(Math.random() * 3);
          battleSound.statusMove('CF');
          await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.seed) {
        let raSeed = m.acc;
        if (raSeed < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') raSeed *= 1.1;
          const defEvaSeed = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaSeed > 0) raSeed *= 3 / (3 + defEvaSeed);
          if (Math.random() * 100 > raSeed) {
            battleSound.statusMove('FAIL');
            await say('그러나 빗나갔다!', 650, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        if (d.tp.includes('풀') || d.seed) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 650, sid);
        } else {
          d.seed = 1;
          battleSound.statusMove('SEED');
          syncUi();
          await say(`${d.nm}에게 씨앗을 심었다!`, 600, sid);
        }
        return { fl: 0 };
      }
      if (m.curse) {
        if (a.tp.includes('고스트')) {
          if (d.cursed) {
            battleSound.statusMove('FAIL');
            await say(`${josa(d.nm, '은', '는')} 이미 저주에 걸려 있다!`, 650, sid);
            return { fl: 0 };
          }
          await runFxSafe();
          const curseBondEndured = applyGuardedSelfDamage(a, Math.floor(a.maxHp / 2), a.isDummy ? 1 : 0);
          d.cursed = 1;
          battleSound.statusMove('TOX');
          syncUi();
          await say(`${josa(a.nm, '은', '는')} 자신의 체력을 깎아 ${d.nm}에게 저주를 걸었다!`, 650, sid);
          if (curseBondEndured && a.hp === 1 && sid === sessionRef.current) {
            await triggerBattleBondEndureRevive(a, attackerSlot, sid);
          }
          return { fl: 0 };
        }
        await runFxSafe();
        for (const [k, v] of [
          ['spe', -1],
          ['atk', 1],
          ['def', 1],
        ] as Array<[StatKey, number]>) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          a.stg[k] = next;
          syncUi();
          if (prev !== next) {
            battleSound.statStage(v > 0);
            await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${v > 0 ? '올랐다!' : '떨어졌다!'}`, 450, sid);
          }
        }
        return { fl: 0 };
      }
      let didRunStatusFx = false;
      if (m.evaUp) {
        await runFxSafe();
        didRunStatusFx = true;
        const prev = a.eva ?? 0;
        const next = Math.min(6, prev + m.evaUp);
        a.eva = next;
        syncUi();
        if (prev === next) {
          battleSound.statusMove('FAIL');
          await say(`${a.nm}의 회피율은 더 이상 오르지 않는다!`, 480, sid);
        } else {
          battleSound.statStage(true, m.evaUp >= 2);
          await say(
            `${a.nm}의 회피율이 ${m.evaUp >= 2 ? '크게 올랐다!' : '올랐다!'}`,
            520,
            sid
          );
        }
        if (!m.up) {
          await maybeTriggerWeatherTrioSynergy();
          await maybeTriggerCresseliaDarkraiSynergy();
          return { fl: 0 };
        }
      }
      if (m.up) {
        if (!didRunStatusFx) {
          await runFxSafe();
        }
        const entries = Object.entries(m.up) as Array<[StatKey, number]>;
        let raisedAny = false;
        let maxBoost = 1;
        for (const [k, v] of entries) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          if (v > 0 && next > prev) {
            raisedAny = true;
            if (v > maxBoost) maxBoost = v;
          }
          a.stg[k] = next;
          syncUi();
          if (prev === next) {
            battleSound.statusMove('FAIL');
            await say(`${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`, 480, sid);
          } else {
            if (v > 0) battleSound.statStage(true, v >= 2);
            else battleSound.statStage(false, v <= -2);
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${
                v > 0
                  ? v >= 2
                    ? '크게 올랐다!'
                    : '올랐다!'
                  : v <= -2
                    ? '크게 떨어졌다!'
                    : '떨어졌다!'
              }`,
              480,
              sid
            );
          }
        }
        if (raisedAny && maxBoost >= 2) battleSound.powerUp();
        await maybeTriggerWeatherTrioSynergy();
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
    }

    const wType = wTypeNow;
    const isAshShurikenGuaranteed =
      m.name === '물수리검' && Boolean(m.ash || a.ash || a.id === 10117);
    const effMoveAcc = getEffectiveMoveAcc(
      m,
      a,
      attackerSlot === 1 ? snapRef.current.t1 : snapRef.current.t2
    );
    let ra =
      effMoveAcc >= 999 || isAshShurikenGuaranteed || atkAb === 'no_guard' || defAbRaw === 'no_guard'
        ? 999
        : wType === 'HAIL' && m.name === '눈보라'
          ? 100
          : (wType === 'RAIN' || wType === 'RAIN_BASE') && (m.name === '번개' || m.name === '폭풍')
            ? 100
            : (wType === 'SUN' || wType === 'SUN_EX') &&
                (m.name === '번개' || m.name === '폭풍')
              ? 50
              : effMoveAcc;
    if (ra < 999 && (atkAb === 'victory_star' || atkAb === 'keen_eye')) {
      ra *= 1.1;
    }
    const defEvaMain = Math.max(0, Math.min(6, d.eva ?? 0));
    if (ra < 999 && defEvaMain > 0 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
      ra *= 3 / (3 + defEvaMain);
    }
    if (ra < 999 && Math.random() * 100 > ra) {
      await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 650, sid);
      if (m.name === '무릎차기' && a.hp > 0) {
        const crashDmg = Math.max(1, Math.floor(a.maxHp / 2));
        const crashBondEndured = applyGuardedSelfDamage(a, crashDmg, a.isDummy ? 1 : 0);
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 620, sid);
        if (crashBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, attackerSlot, sid);
        }
      }
      return { fl: 0 };
    }

    if (!mewForceSuper && effMoveType === '전기' && defAb === 'lightning_rod') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 피뢰침이 전기 기술을 흡수했다!`, 650, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '전기' && defAb === 'volt_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 축전으로 전기 공격을 흡수해 체력을 회복했다!`, 650, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '물' && defAb === 'water_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 저수로 물 공격을 흡수해 체력을 회복했다!`, 650, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '물' && defAb === 'storm_drain') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 마중물이 물 기술을 흡수해 특수공격이 올랐다!`, 650, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '불꽃' && defAb === 'flash_fire') {
      d.flashFireBoosted = true;
      battleSound.powerUp();
      syncUi();
      await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 650, sid);
      return { fl: 0 };
    }

    if (wType === 'RAIN' && effMoveType === '불꽃') {
      await say('시작의 바다의 강한 비로 불꽃 공격이 사라졌다!', 650, sid);
      return { fl: 0 };
    }
    if (wType === 'SUN_EX' && effMoveType === '물') {
      await say('끝의 대지의 강렬한 햇살로 물 공격이 증발했다!', 650, sid);
      return { fl: 0 };
    }
    if (calcEff(m, a, d, attackerSlot) === 0) {
      if (defAb === 'levitate' && effMoveType === '땅' && !m.hitFly) {
        await say(`${d.nm}의 부유 특성 덕분에 땅 타입 공격이 닿지 않는다!`, 650, sid);
      } else {
        await say(`${d.nm}에게는 효과가 없는 것 같다...`, 650, sid);
      }
      if (m.name === '무릎차기' && a.hp > 0) {
        const crashDmg = Math.max(1, Math.floor(a.maxHp / 2));
        const crashBondEndured = applyGuardedSelfDamage(a, crashDmg, a.isDummy ? 1 : 0);
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 620, sid);
        if (crashBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, attackerSlot, sid);
        }
      }
      return { fl: 0 };
    }

    if (m.name === '미스트볼' || m.name === '라스트퍼지') {
      if (attackerSlot === 1) snapRef.current.latiSigCount1++;
      else snapRef.current.latiSigCount2++;
    }

    const isAshShurikenMulti =
      Boolean(m.ash) || (m.name === '물수리검' && Boolean(a.ash || a.id === 10117));
    const hits = m.h3
      ? 3
      : m.h2
        ? 2
        : m.mh
          ? isAshShurikenMulti
            ? 3 + Math.floor(Math.random() * 3)
            : Math.random() < 0.35
              ? 2
              : Math.random() < 0.6
                ? 3
                : 4
          : 1;
    let td = 0;
    let le = 1;
    let acr = 0;
    let msTriggered = 0;
    let solidRockTriggered = 0;
    let thickFatTriggered = 0;
    let sturdyTriggered = 0;
    let disguiseTriggeredNow = false;
    let wishTrioEnduredNow = false;
    let knockedNow = false;

    let battleBondEnduredNow = false;

    const isCustomGreninjaSlash =
      m.name === '풀베기' ||
      (m.name === '제비반환' && (a.id === 10117 || a.id === 658 || Boolean(a.ash)));

    for (let h = 0; h < hits; h++) {
      if (d.hp <= 0 || battleBondEnduredNow || sid !== sessionRef.current) break;
      const atkCls =
        m.name === '화룡점정' ||
        m.name === '암흑강타' ||
        m.name === '성스러운불꽃' ||
        m.name === '에어로블라스트' ||
        isCustomGreninjaSlash ||
        CANVAS_DASH_CONTACT_MOVES.has(m.name)
          ? ''
          : m.ds
            ? isFgAttacker
              ? 'a-dp'
              : 'a-de'
            : isFgAttacker
              ? 'a-ap'
              : 'a-ae';
      if (isFgAttacker) setPlayerAnimClass(atkCls);
      else setEnemyAnimClass(atkCls);

      await runFxSafe(() => {
        if (HEAVY_QUAKE_MOVES.has(m.name) || m.power >= 95) {
          triggerQuake();
        }
        if (isFgAttacker) setEnemyAnimClass('a-hit');
        else setPlayerAnimClass('a-hit');

        const res = dmgCalc(a, d, m, defenderSlot);
        le = res.ef;

        if (defAb === 'disguise' && !d.disguiseBroken && res.ef > 0) {
          d.disguiseBroken = true;
          disguiseTriggeredNow = true;
          const maskRecoil = Math.min(d.hp, Math.max(1, Math.floor(d.maxHp / 8)));
          d.hp -= maskRecoil;
          battleSound.hit(0.5);
          syncUi();
          return;
        }

        if (res.cr) acr = 1;
        if (res.msHit) msTriggered = 1;
        if (res.solidRockHit) solidRockTriggered = 1;
        if (res.thickFatHit) thickFatTriggered = 1;
        if (res.sturdyTriggered) sturdyTriggered = 1;

        let nextHp = Math.max(0, d.hp - res.dmg);
        const zygardeEnduredNow = d.hp > 0 && nextHp <= 0 && Boolean(d.swarmChange) && !d.zygarde100;
        if (zygardeEnduredNow) {
          nextHp = 1;
        }
        if (!d.isDummy && d.hp > 0 && nextHp <= 0 && !zygardeEnduredNow && canBattleBondEndure(d)) {
          nextHp = 1;
          battleBondEnduredNow = true;
          d.battleBondEnduredUsed = true;
        }
        const defTeamForWish = defenderSlot === 1 ? snapRef.current.t1 : snapRef.current.t2;
        const defWishUsed =
          defenderSlot === 1
            ? Boolean(snapRef.current.wishTrioUsed1)
            : Boolean(snapRef.current.wishTrioUsed2);
        if (
          !options?.isWishTrioAssist &&
          d.hp > 0 &&
          nextHp <= 0 &&
          !zygardeEnduredNow &&
          !battleBondEnduredNow &&
          isWishSeaForestMon(d) &&
          hasWishSeaForestSynergy(defTeamForWish) &&
          !defWishUsed
        ) {
          nextHp = 1;
          wishTrioEnduredNow = true;
          if (defenderSlot === 1) snapRef.current.wishTrioUsed1 = true;
          else snapRef.current.wishTrioUsed2 = true;
        }
        const act = d.hp - nextHp;
        d.hp = nextHp;
        td += act;
        if (m.knockOff && d.hp > 0 && act > 0 && !d.knocked) {
          d.knocked = true;
          knockedNow = true;
        }
        if ((effMoveType === '불꽃' || m.name === '열탕') && d.sts === 'FRZ') d.sts = 0;
        battleSound.hit(res.ef, SIGNATURE_MOVES.has(m.name));
        syncUi();
      });

      setPlayerAnimClass('');
      setEnemyAnimClass('');

      if (disguiseTriggeredNow) {
        disguiseTriggeredNow = false;
        await say(`${d.nm}의 탈이 대신 공격을 막아내고 벗겨졌다!`, 620, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };
    if (d.illusionTarget && (td > 0 || d.hp <= 0)) {
      d.illusionTarget = undefined;
      syncUi();
      if (d.hp > 0) {
        await say(`${d.nm}의 일루전이 풀려 정체가 드러났다!`, 620, sid);
      }
    }
    if (msTriggered) await say(`${d.nm}의 멀티스케일로 데미지가 약해졌다!`, 520, sid);
    if (thickFatTriggered) await say(`${d.nm}의 두꺼운지방으로 데미지가 약해졌다!`, 500, sid);
    if (solidRockTriggered) await say(`${d.nm}의 하드록으로 데미지가 경감되었다!`, 500, sid);
    if (d.swarmChange && !d.zygarde100 && d.hp === 1 && td > 0) {
      await say(`${josa(d.nm, '은', '는')} 수많은 셀의 의지로 체력을 1 남기고 견뎌냈다!`, 620, sid);
    } else if (sturdyTriggered && d.hp === 1) {
      await say(`${josa(d.nm, '은', '는')} 옹골참으로 버텨냈다!`, 560, sid);
    }
    if (wishTrioEnduredNow && d.hp === 1) {
      await say(`${josa(d.nm, '은', '는')} 기절 직전 환상의 공명으로 체력을 1 남기고 버텼다!`, 700, sid);
    }
    if (hits > 1) await say(`${hits}번 맞았다!`, 520, sid);
    if (acr) await say('급소에 맞았다!', 500, sid);
    if (le >= 2) await say('효과가 굉장했다!', 550, sid);
    else if (le < 1) await say('효과가 별로인 듯하다...', 550, sid);
    if (knockedNow && d.hp > 0) {
      await say(`${d.nm}의 지닌 도구를 탁쳐서 떨어뜨렸다!`, 520, sid);
    }
    if (battleBondEnduredNow && d.hp === 1 && sid === sessionRef.current) {
      await triggerBattleBondEndureRevive(d, defenderSlot, sid);
    }

    if (td > 0 && sid === sessionRef.current) {
      if (d.hp > 0 && effMoveType === '악' && resolvePokemonAbilityId(d) === 'justified' && d.stg.atk < 6) {
        d.stg.atk = Math.min(6, d.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${d.nm}의 정의의마음으로 공격이 올랐다!`, 520, sid);
      }
      if (d.hp > 0 && resolvePokemonAbilityId(d) === 'cursed_body' && a.hp > 0 && Math.random() < 0.3) {
        const dropStat: StatKey = a.st.atk >= a.st.spa ? 'atk' : 'spa';
        await say(`${d.nm}의 저주받은바디가 발동했다!`, 460, sid);
        await applyStatDrop(a, d, dropStat, -1, sid);
      }
      const aBaseMinHp = a.isDummy ? 1 : 0;
      if (m.ct && resolvePokemonAbilityId(d) === 'rough_skin' && a.hp > 0 && atkAb !== 'magic_guard') {
        const atkBondEndured = applyGuardedSelfDamage(
          a,
          Math.max(1, Math.floor(a.maxHp / 8)),
          aBaseMinHp
        );
        battleSound.hit(1);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} ${d.nm}의 까칠한피부에 상처를 입었다!`, 550, sid);
        if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, attackerSlot, sid);
        }
      }
      if (m.ct && d.hp <= 0 && resolvePokemonAbilityId(d) === 'aftermath' && a.hp > 0 && atkAb !== 'magic_guard') {
        const atkBondEndured = applyGuardedSelfDamage(
          a,
          Math.max(1, Math.floor(a.maxHp / 4)),
          aBaseMinHp
        );
        battleSound.hit(1.5);
        syncUi();
        await say(`${d.nm}의 유폭으로 ${a.nm}에게 폭발 데미지가 들어갔다!`, 600, sid);
        if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, attackerSlot, sid);
        }
      }
    }

    if (m.dr && td > 0) {
      a.hp = Math.min(a.maxHp, a.hp + Math.max(1, Math.floor(td * m.dr)));
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 체력을 흡수했다!`, 520, sid);
    }
    if (m.rc && td > 0 && atkAb !== 'magic_guard') {
      const atkBondEndured = applyGuardedSelfDamage(
        a,
        Math.max(1, Math.floor(td * m.rc)),
        a.isDummy ? 1 : 0
      );
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 반동으로 데미지를 입었다!`, 550, sid);
      if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(a, attackerSlot, sid);
      }
    }
    if (m.selfUp && a.hp > 0) {
      for (const [k, v] of Object.entries(m.selfUp) as Array<[StatKey, number]>) {
        if (a.stg[k] < 6) {
          a.stg[k] = Math.min(6, a.stg[k] + v);
          battleSound.statStage(true, v >= 2);
          syncUi();
          await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} 올랐다!`, 480, sid);
        }
      }
    }
    if (m.sd && a.hp > 0) {
      const loweredLabels: string[] = [];
      let bigDrop = false;
      for (const [k, v] of Object.entries(m.sd) as Array<[StatKey, number]>) {
        a.stg[k] = Math.max(-6, Math.min(6, a.stg[k] + v));
        loweredLabels.push(STAT_KO[k]);
        if (v <= -2) bigDrop = true;
      }
      battleSound.statStage(false, bigDrop);
      syncUi();
      await say(
        `${a.nm}의 ${josa(loweredLabels.join('·'), '이', '가')} ${bigDrop ? '크게 ' : ''}떨어졌다!`,
        520,
        sid
      );
    }
    if (m.ou && a.hp > 0) {
      a.ouc++;
      if (a.ouc >= 2) {
        a.ouc = 0;
        if (!a.cf) {
          a.cf = 2 + Math.floor(Math.random() * 2);
          battleSound.statusMove('CF');
          await say(`${josa(a.nm, '은', '는')} 너무 지쳐서 혼란에 빠졌다!`, 550, sid);
        }
      }
    }

    let fl = m.fakeOut ? 1 : 0;
    const ec = m.ef ? m.ef.c * (atkAb === 'serene_grace' ? 2 : 1) : 0;
    if (d.hp > 0 && m.ef && Math.random() * 100 < ec) {
      if (m.ef.t === 'st' && m.ef.s && m.ef.s !== 'def' && m.ef.s !== 'spd') {
        const inflicted = await infSt(d, m.ef.s as Exclude<StatusCondition, 0>, sid, a);
        if (inflicted && m.ef.s === 'SLP') {
          await maybeTriggerDarkraiCresseliaSleepSynergy();
        }
      } else if (m.ef.t === 'dn' && m.ef.s && m.ef.v !== undefined) {
        await applyStatDrop(d, a, m.ef.s as StatKey, m.ef.v, sid);
      } else if (m.ef.t === 'cf' && !d.cf) {
        d.cf = 2 + Math.floor(Math.random() * 3);
        battleSound.statusMove('CF');
        await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 520, sid);
      } else if (m.ef.t === 'fl') {
        fl = 1;
      }
    }

    const activeTeam = getTeam(attackerSlot);

    if (
      !options?.isSummonedLatios &&
      m.name === '라스트퍼지' &&
      isLatiosMon(a) &&
      a.hp > 0 &&
      sid === sessionRef.current
    ) {
      const hasLatiasPartner = activeTeam.some((mon) => isLatiasMon(mon) && mon.hp > 0);
      if (hasLatiasPartner) {
        const healAmt = Math.max(1, Math.floor(a.maxHp / 3));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        battleSound.heal();
        if (isFgAttacker) setPlayerAnimClass('eon-heal');
        else setEnemyAnimClass('eon-heal');
        syncUi();
        if (arenaEl && fxCv) {
          await runHealFx(arenaEl, fxCv, ac);
        } else {
          await wait(620);
        }
        if (isFgAttacker) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        await say('라티아스가 회복을 시켜주었다!', 780, sid);
        if (sid !== sessionRef.current) return { fl };
      }
    }

    if (
      !options?.isSummonedLatios &&
      m.name === '미스트볼' &&
      isLatiasMon(a) &&
      a.hp > 0 &&
      sid === sessionRef.current
    ) {
      const latiosPartner = activeTeam.find((mon) => isLatiosMon(mon) && mon.hp > 0);
      if (latiosPartner) {
        await say('라티오스가 부름을 받았습니다!', 700, sid);
        if (sid !== sessionRef.current) return { fl };

        if (isFgAttacker) setPlayerAnimClass('eon-soar');
        else setEnemyAnimClass('eon-soar');
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'DEPART');
        } else {
          await wait(520);
        }
        if (sid !== sessionRef.current) {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }

        const summonSpriteMon: Pokemon = { ...latiosPartner };
        setSlotOverride(attackerSlot, summonSpriteMon);
        if (isFgAttacker) setPlayerAnimClass('eon-descend');
        else setEnemyAnimClass('eon-descend');
        battleSound.powerUp();
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'SUMMON');
        } else {
          await wait(560);
        }
        if (isFgAttacker) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        if (sid !== sessionRef.current) {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }

        const lusterMove: Move = { ...MOVES.lusterpurge, cp: MOVES.lusterpurge.pp };
        const summonActor: Pokemon = {
          ...latiosPartner,
          hp: Math.max(1, latiosPartner.hp),
          sts: 0,
          cf: 0,
          taunt: 0,
          stg: { ...latiosPartner.stg },
        };

        if (d.hp > 0) {
          const summonRes = await execAtk(summonActor, d, lusterMove, attackerSlot, sid, {
            isSummonedLatios: true,
          });
          if (summonRes.fl) fl = 1;
        } else {
          if (attackerSlot === 1) snapRef.current.latiSigCount1++;
          else snapRef.current.latiSigCount2++;
          await say(`${getPlayerLabel(attackerSlot)} · ${summonActor.nm}의 ${lusterMove.name}!`, 480, sid);
          if (sid === sessionRef.current) {
            battleSound.signatureMove(lusterMove.name, false);
            if (arenaEl && fxCv) {
              await runMoveFx(arenaEl, fxCv, lusterMove, ac, dc, summonActor, () => {
                battleSound.hit(calcEff(lusterMove, summonActor, d, attackerSlot), true);
              }, aw);
            }
          }
        }

        if (sid === sessionRef.current) {
          if (isFgAttacker) setPlayerAnimClass('eon-soar');
          else setEnemyAnimClass('eon-soar');
          await wait(240);
          setSlotOverride(attackerSlot, null);
          if (isFgAttacker) setPlayerAnimClass('eon-descend');
          else setEnemyAnimClass('eon-descend');
          if (arenaEl && fxCv) {
            await runEonTagFx(arenaEl, fxCv, ac, 'RETURN');
          } else {
            await wait(480);
          }
          if (isFgAttacker) setPlayerAnimClass('');
          else setEnemyAnimClass('');
          await say(`${josa(a.nm, '이', '가')} 필드로 돌아왔다!`, 600, sid);
        } else {
          setSlotOverride(attackerSlot, null);
          return { fl };
        }
      }
    }

    if (!options?.isSummonedLatios && (m.name === '미스트볼' || m.name === '라스트퍼지')) {
      await triggerAutoLatiMega(attackerSlot, sid);
    }

    if (
      !options?.isSummonedRegi &&
      !options?.isSummonedLatios &&
      getCanonicalSpeciesId(a.id) === REGIGIGAS_ID &&
      m.cat !== '변화' &&
      a.hp > 0 &&
      hasFullRegiParty(activeTeam) &&
      sid === sessionRef.current &&
      Math.random() < 0.5
    ) {
      const candidates = REGI_ASSIST_IDS.filter((rid) =>
        activeTeam.some((mon) => getCanonicalSpeciesId(mon.id) === rid)
      );
      if (candidates.length > 0) {
        const pickedId = candidates[Math.floor(Math.random() * candidates.length)];
        const regiPartner = activeTeam.find((mon) => getCanonicalSpeciesId(mon.id) === pickedId);
        if (regiPartner) {
          const stabMove = getRegiAssistStabMove(regiPartner);
          const typeColor = TC[stabMove.type] ?? '#facc15';
          const assistSide: 'player' | 'enemy' = isFgAttacker ? 'player' : 'enemy';
          setRegiAssist({
            side: assistSide,
            mon: { ...regiPartner },
            typeColor,
            phase: 'enter',
          });
          await wait(55);
          if (sid !== sessionRef.current) {
            setRegiAssist(null);
            return { fl };
          }
          const regiPt =
            arenaEl && regiAssistWrapRef.current
              ? getElementCenter(arenaEl, regiAssistWrapRef.current)
              : { x: ac.x + (isFgAttacker ? 120 : 96), y: ac.y };
          battleSound.powerUp();
          if (arenaEl && fxCv) {
            await runRegiSummonFx(arenaEl, fxCv, regiPt, typeColor);
          } else {
            await wait(520);
          }
          if (sid !== sessionRef.current) {
            setRegiAssist(null);
            return { fl };
          }
          await say(`${regiPartner.nm}이(가) 레지기가스 오른쪽에 나타났다!`, 700, sid);
          if (sid !== sessionRef.current) {
            setRegiAssist(null);
            return { fl };
          }

          setRegiAssist({
            side: assistSide,
            mon: { ...regiPartner },
            typeColor,
            phase: 'attack',
          });

          const summonActor: Pokemon = {
            ...regiPartner,
            hp:
              regiPartner.hp > 0
                ? regiPartner.hp
                : Math.max(1, Math.floor(regiPartner.maxHp * 0.65)),
            sts: 0,
            cf: 0,
            taunt: 0,
            stg: { ...regiPartner.stg },
          };

          if (d.hp > 0) {
            const regiRes = await execAtk(summonActor, d, stabMove, attackerSlot, sid, {
              isSummonedRegi: true,
            });
            if (regiRes.fl) fl = 1;
          } else {
            await say(`${getPlayerLabel(attackerSlot)} · ${summonActor.nm}의 ${stabMove.name}!`, 480, sid);
            if (sid === sessionRef.current) {
              if (SIGNATURE_MOVES.has(stabMove.name)) {
                battleSound.signatureMove(stabMove.name, false);
              } else {
                battleSound.moveSfx(stabMove);
              }
              if (arenaEl && fxCv) {
                await runMoveFx(
                  arenaEl,
                  fxCv,
                  stabMove,
                  regiPt,
                  dc,
                  summonActor,
                  () => {
                    battleSound.hit(calcEff(stabMove, summonActor, d, attackerSlot), true);
                  },
                  regiAssistWrapRef.current ?? aw
                );
              }
            }
          }

          if (sid === sessionRef.current) {
            setRegiAssist({
              side: assistSide,
              mon: { ...regiPartner },
              typeColor,
              phase: 'exit',
            });
            await wait(460);
            if (sid === sessionRef.current) {
              await say(`${regiPartner.nm}은(는) 뒤로 모습을 감추었다!`, 460, sid);
            }
          }
          setRegiAssist(null);
          if (sid !== sessionRef.current) return { fl };
        }
      }
    }

    if (
      !options?.isSummonedMew &&
      !options?.isSummonedLatios &&
      !options?.isSummonedRegi &&
      a.hp > 0 &&
      isLegendaryBird(a) &&
      hasAllLegendaryBirds(activeTeam) &&
      sid === sessionRef.current
    ) {
      const mewSide: 'player' | 'enemy' = isFgAttacker ? 'player' : 'enemy';
      setMewAttackSide(mewSide);
      battleSound.mewHighCry(false);
      await say(`${a.nm} 앞쪽의 뮤도 함께 ${josa(m.name, '을', '를')} 사용했다!`, 580, sid);
      if (sid !== sessionRef.current) {
        setMewAttackSide(null);
        return { fl };
      }

      const mewActor = createMewCompanion(a);
      const coMove: Move = { ...m, cp: m.pp };

      if (d.hp > 0) {
        const mewRes = await execAtk(mewActor, d, coMove, attackerSlot, sid, {
          isSummonedMew: true,
        });
        if (mewRes.fl) fl = 1;
      } else {
        await say(`${getPlayerLabel(attackerSlot)} · ${mewActor.nm}의 ${coMove.name}!`, 460, sid);
        if (sid === sessionRef.current) {
          if (SIGNATURE_MOVES.has(coMove.name)) {
            battleSound.signatureMove(coMove.name, false);
          } else {
            battleSound.moveSfx(coMove);
          }
          const mewWrap = isFgAttacker ? mewPlayerWrapRef.current : mewEnemyWrapRef.current;
          const mewPt = arenaEl && mewWrap ? getElementCenter(arenaEl, mewWrap) : ac;
          if (arenaEl && fxCv) {
            await runMoveFx(
              arenaEl,
              fxCv,
              coMove,
              mewPt,
              dc,
              mewActor,
              () => {
                battleSound.hit(calcEff(coMove, mewActor, d, attackerSlot), true);
              },
              mewWrap ?? aw
            );
          }
        }
      }

      setMewAttackSide(null);
      if (sid !== sessionRef.current) return { fl };
    }

    if (
      !options?.isSummonedMew &&
      !options?.isSummonedLatios &&
      !options?.isSummonedRegi &&
      m.cat !== '변화' &&
      td > 0 &&
      sid === sessionRef.current &&
      hasXerneasYveltalSynergy(activeTeam)
    ) {
      const syEffWeather = getEffectiveWeatherType(snapRef.current.w, a, d);
      const syCanonId = getCanonicalSpeciesId(a.id);

      if (syCanonId === 716 && d.hp > 0 && syEffWeather === 'BLOOD_MOON') {
        const yvPartner = activeTeam.find((mon) => getCanonicalSpeciesId(mon.id) === 717);
        if (yvPartner) {
          const defenderSlot: 1 | 2 = attackerSlot === 1 ? 2 : 1;
          const isFgDef = isForegroundSlot(defenderSlot);
          const yveltalActor: Pokemon = {
            ...yvPartner,
            hp: Math.max(1, yvPartner.hp || yvPartner.maxHp),
            sts: 0,
            cf: 0,
            taunt: 0,
            stg: { ...yvPartner.stg },
          };
          const doomMove: Move = {
            name: '종말의구체',
            type: '악',
            cat: '특수',
            power: 90,
            acc: 999,
            pp: 99,
            cp: 99,
          };
          await say('이벨타르가 종말의구체를 사용했다!', 540, sid);
          if (sid !== sessionRef.current) return { fl };

          battleSound.signatureMove('데스윙', false);
          let doomEff = 1;
          let doomCrit = 0;
          let doomHitTriggered = false;

          let doomBondEndured = false;
          const applyDoomHit = () => {
            if (doomHitTriggered || sid !== sessionRef.current) return;
            doomHitTriggered = true;
            const res = dmgCalc(yveltalActor, d, doomMove, defenderSlot);
            doomEff = res.ef;
            doomCrit = res.cr ? 1 : 0;
            doomBondEndured = applyGuardedSelfDamage(d, res.dmg, d.isDummy ? 1 : 0);
            if (isFgDef) setPlayerAnimClass('a-hit');
            else setEnemyAnimClass('a-hit');
            battleSound.hit(res.ef, true);
            syncUi();
          };

          if (arenaEl && fxCv) {
            await runYveltalDoomSphereFx(arenaEl, fxCv, dc, applyDoomHit, isFgAttacker);
          } else {
            await wait(700);
            applyDoomHit();
          }

          if (isFgDef) setPlayerAnimClass('');
          else setEnemyAnimClass('');
          if (sid !== sessionRef.current) return { fl };
          if (doomCrit) await say('급소에 맞았다!', 460, sid);
          if (doomEff >= 2) await say('효과가 굉장했다!', 500, sid);
          else if (doomEff < 1 && doomEff > 0) await say('효과가 별로인 듯하다...', 500, sid);
          if (doomBondEndured && d.hp === 1 && sid === sessionRef.current) {
            await triggerBattleBondEndureRevive(d, defenderSlot, sid);
          }
          if (sid !== sessionRef.current) return { fl };
        }
      } else if (syCanonId === 717 && a.hp > 0 && syEffWeather === 'LIFE_HUNT') {
        const healAmt = Math.max(1, Math.floor(a.maxHp / 3));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        battleSound.heal();
        syncUi();
        if (arenaEl && fxCv) {
          await runXerneasLifeHealFx(arenaEl, fxCv, ac);
        } else {
          await wait(700);
        }
        if (sid !== sessionRef.current) return { fl };
        await say('제르네아스가 이벨타르의 체력을 1/3 회복시켜 주었다!', 650, sid);
        if (sid !== sessionRef.current) return { fl };
      }
    }

    if (m.cat !== '변화' && td > 0 && d.hp > 0 && sid === sessionRef.current) {
      await maybeTriggerWeatherTrioSynergy();
      if (sid !== sessionRef.current) return { fl };
    }

    if (m.cat !== '변화' && td > 0 && sid === sessionRef.current) {
      await maybeTriggerCresseliaDarkraiSynergy();
      if (sid !== sessionRef.current) return { fl };
    }

    if (wishTrioEnduredNow && d.hp > 0 && sid === sessionRef.current) {
      const defTeam = defenderSlot === 1 ? snapRef.current.t1 : snapRef.current.t2;
      const dCanonId = getCanonicalSpeciesId(d.id);
      const partners = WISH_SEA_FOREST_IDS.filter((id) => id !== dCanonId)
        .map((id) => defTeam.find((mon) => getCanonicalSpeciesId(mon.id) === id))
        .filter((mon): mon is Pokemon => Boolean(mon));

      if (partners.length === 2) {
        const isFgDef = isForegroundSlot(defenderSlot);
        const defSide: 'player' | 'enemy' = isFgDef ? 'player' : 'enemy';
        setWishTrioAssist({
          side: defSide,
          members: partners.map((mon) => ({
            mon,
            glow: TC[mon.tp[0]] || '#fde047',
            active: false,
          })),
        });
        battleSound.shinySparkle();
        syncUi();
        await say(
          `파티의 ${partners.map((mon) => mon.nm).join('·')}(이)가 상대 트레이너를 향해 출현했다!`,
          720,
          sid
        );
        if (sid !== sessionRef.current) {
          setWishTrioAssist(null);
          return { fl };
        }

        for (const partner of partners) {
          if (sid !== sessionRef.current) break;
          const pCanon = getCanonicalSpeciesId(partner.id);
          if (pCanon === 385 && a.hp > 0) {
            setWishTrioAssist((prev) =>
              prev
                ? {
                    ...prev,
                    members: prev.members.map((mb) => ({
                      ...mb,
                      active: getCanonicalSpeciesId(mb.mon.id) === 385,
                    })),
                  }
                : null
            );
            const doomMove: Move = { ...MOVES.doomdesire, cp: MOVES.doomdesire.pp };
            const actor: Pokemon = {
              ...partner,
              hp: Math.max(1, partner.hp || partner.maxHp),
              sts: 0,
              cf: 0,
              taunt: 0,
              stg: { ...partner.stg },
            };
            await say('지라치의 파멸의소원!', 520, sid);
            if (sid !== sessionRef.current) break;
            const slotEl = wishTrioSlotRefs.current[partner.id] ?? dw;
            const originPt = arenaEl && slotEl ? getElementCenter(arenaEl, slotEl) : dc;
            const targetPt = arenaEl && aw ? getElementCenter(arenaEl, aw) : ac;
            let hitEf = 1;
            let hitCr = 0;
            let hitDone = false;
            let wishBondEndured = false;
            const applyWishHit = () => {
              if (hitDone || sid !== sessionRef.current) return;
              hitDone = true;
              const res = dmgCalc(actor, a, doomMove, attackerSlot);
              hitEf = res.ef;
              hitCr = res.cr ? 1 : 0;
              wishBondEndured = applyGuardedSelfDamage(a, res.dmg, a.isDummy ? 1 : 0);
              if (isFgAttacker) setPlayerAnimClass('a-hit');
              else setEnemyAnimClass('a-hit');
              battleSound.hit(res.ef, true);
              syncUi();
            };
            battleSound.signatureMove(doomMove.name, false);
            if (arenaEl && fxCv) {
              triggerQuake();
              await runMoveFx(arenaEl, fxCv, doomMove, originPt, targetPt, actor, applyWishHit, slotEl);
            } else {
              await wait(650);
              applyWishHit();
            }
            if (isFgAttacker) setPlayerAnimClass('');
            else setEnemyAnimClass('');
            if (sid !== sessionRef.current) break;
            if (hitCr) await say('급소에 맞았다!', 460, sid);
            if (hitEf >= 2) await say('효과가 굉장했다!', 500, sid);
            else if (hitEf < 1 && hitEf > 0) await say('효과가 별로인 듯하다...', 500, sid);
            if (wishBondEndured && a.hp === 1 && sid === sessionRef.current) {
              await triggerBattleBondEndureRevive(a, attackerSlot, sid);
            }
          } else if (pCanon === 490 && a.hp > 0) {
            setWishTrioAssist((prev) =>
              prev
                ? {
                    ...prev,
                    members: prev.members.map((mb) => ({
                      ...mb,
                      active: getCanonicalSpeciesId(mb.mon.id) === 490,
                    })),
                  }
                : null
            );
            const surfMove: Move = { ...MOVES.surf, cp: MOVES.surf.pp };
            const actor: Pokemon = {
              ...partner,
              hp: Math.max(1, partner.hp || partner.maxHp),
              sts: 0,
              cf: 0,
              taunt: 0,
              stg: { ...partner.stg },
            };
            await say('마나피의 파도타기!', 520, sid);
            if (sid !== sessionRef.current) break;
            const slotEl = wishTrioSlotRefs.current[partner.id] ?? dw;
            const originPt = arenaEl && slotEl ? getElementCenter(arenaEl, slotEl) : dc;
            const targetPt = arenaEl && aw ? getElementCenter(arenaEl, aw) : ac;
            let hitEf = 1;
            let hitCr = 0;
            let hitDone = false;
            let surfBondEndured = false;
            const applySurfHit = () => {
              if (hitDone || sid !== sessionRef.current) return;
              hitDone = true;
              const res = dmgCalc(actor, a, surfMove, attackerSlot);
              hitEf = res.ef;
              hitCr = res.cr ? 1 : 0;
              surfBondEndured = applyGuardedSelfDamage(a, res.dmg, a.isDummy ? 1 : 0);
              if (isFgAttacker) setPlayerAnimClass('a-hit');
              else setEnemyAnimClass('a-hit');
              battleSound.hit(res.ef, false);
              syncUi();
            };
            battleSound.moveSfx(surfMove);
            if (arenaEl && fxCv) {
              triggerQuake();
              await runMoveFx(arenaEl, fxCv, surfMove, originPt, targetPt, actor, applySurfHit, slotEl);
            } else {
              await wait(650);
              applySurfHit();
            }
            if (isFgAttacker) setPlayerAnimClass('');
            else setEnemyAnimClass('');
            if (sid !== sessionRef.current) break;
            if (hitCr) await say('급소에 맞았다!', 460, sid);
            if (hitEf >= 2) await say('효과가 굉장했다!', 500, sid);
            else if (hitEf < 1 && hitEf > 0) await say('효과가 별로인 듯하다...', 500, sid);
            if (surfBondEndured && a.hp === 1 && sid === sessionRef.current) {
              await triggerBattleBondEndureRevive(a, attackerSlot, sid);
            }
          } else if (pCanon === 251) {
            setWishTrioAssist((prev) =>
              prev
                ? {
                    ...prev,
                    members: prev.members.map((mb) => ({
                      ...mb,
                      active: getCanonicalSpeciesId(mb.mon.id) === 251,
                    })),
                  }
                : null
            );
            const healAmt = Math.max(1, Math.floor((d.maxHp * 2) / 3));
            d.hp = Math.min(d.maxHp, d.hp + healAmt);
            battleSound.heal();
            syncUi();
            if (arenaEl && fxCv) {
              await runHealFx(arenaEl, fxCv, dc);
            } else {
              await wait(650);
            }
            if (sid !== sessionRef.current) break;
            await say(`세레비가 ${d.nm}의 체력을 2/3 회복시켜 주었다!`, 700, sid);
          }
        }

        if (dCanonId === 251 && d.hp > 0 && sid === sessionRef.current) {
          const healAmt = Math.max(1, Math.floor((d.maxHp * 2) / 3));
          d.hp = Math.min(d.maxHp, d.hp + healAmt);
          battleSound.heal();
          syncUi();
          if (arenaEl && fxCv) {
            await runHealFx(arenaEl, fxCv, dc);
          } else {
            await wait(650);
          }
          if (sid === sessionRef.current) {
            await say('세레비 자신의 치유의 힘으로 체력이 2/3 회복되었다!', 700, sid);
          }
        }
      }
      setWishTrioAssist(null);
      syncUi();
    }

    return { fl };
  };

  const endTurnStatusForMon = async (m: Pokemon, o: Pokemon, slot: 1 | 2, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const lbl = `${getPlayerLabel(slot)}의 `;
    const mAb = resolvePokemonAbilityId(m);
    const oAb = o ? resolvePokemonAbilityId(o) : null;
    const effW = getEffectiveWeatherType(snapRef.current.w, m, o);

    const applyEndTurnDmg = async (
      dmgAmt: number,
      msg: string,
      beforeSyncSound?: () => void,
      onDrained?: (actual: number) => void
    ) => {
      if (m.hp <= 0 || sid !== sessionRef.current) return;
      const prevHp = m.hp;
      const bondEndured = applyGuardedSelfDamage(m, dmgAmt, m.isDummy ? 1 : 0);
      const actual = Math.max(0, prevHp - m.hp);
      if (onDrained && actual > 0) onDrained(actual);
      beforeSyncSound?.();
      syncUi();
      await say(msg, 500, sid);
      if (bondEndured && m.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(m, slot, sid);
      }
    };

    if (effW === 'HAIL' && !m.tp.includes('얼음') && mAb !== 'magic_guard') {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 16)),
        `${lbl}${josa(m.nm, '은', '는')} 싸라기눈에 데미지를 입었다!`
      );
    }
    if (m.hp > 0 && effW === 'SAND' && !m.tp.includes('바위') && !m.tp.includes('땅') && !m.tp.includes('강철') && mAb !== 'magic_guard' && sid === sessionRef.current) {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 16)),
        `${lbl}${josa(m.nm, '은', '는')} 모래바람에 데미지를 입었다!`
      );
    }
    if (m.hp > 0 && mAb === 'solar_power' && (effW === 'SUN' || effW === 'SUN_EX') && sid === sessionRef.current) {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 8)),
        `${lbl}${m.nm}의 선파워로 체력이 줄어들었다!`
      );
    }
    if (m.hp > 0 && snapRef.current.terrain?.type === 'GRASSY' && m.hp < m.maxHp && sid === sessionRef.current) {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.floor(m.maxHp / 16)));
      battleSound.heal();
      syncUi();
      await say(`그래스필드로 ${lbl}${m.nm}의 체력이 조금 회복되었다!`, 480, sid);
    }
    if (m.hp > 0 && mAb === 'hydration' && (effW === 'RAIN' || effW === 'RAIN_BASE') && m.sts !== 0 && sid === sessionRef.current) {
      m.sts = 0;
      m.slp = 0;
      m.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${lbl}${m.nm}의 촉촉바디로 상태이상이 말끔히 회복되었다!`, 500, sid);
    }
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    if (mAb !== 'magic_guard') {
      if (m.sts === 'BRN') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 16)),
          `${lbl}${josa(m.nm, '은', '는')} 화상 데미지를 입었다!`
        );
      } else if (m.sts === 'PSN') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 8)),
          `${lbl}${josa(m.nm, '은', '는')} 독 데미지를 입었다!`
        );
      } else if (m.sts === 'TOX') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor((m.maxHp / 16) * m.tox++)),
          `${lbl}${josa(m.nm, '은', '는')} 맹독 데미지를 입었다!`
        );
      }
      if (m.hp > 0 && m.cursed && sid === sessionRef.current) {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 4)),
          `${lbl}${josa(m.nm, '은', '는')} 저주로 인해 체력이 깎였다!`,
          () => battleSound.statusMove('TOX')
        );
      }
      if (m.hp > 0 && m.seed && o && o.hp > 0 && sid === sessionRef.current) {
        const d = Math.max(1, Math.floor(m.maxHp / 8));
        await applyEndTurnDmg(
          d,
          `${lbl}${m.nm}의 체력이 씨뿌리기로 흡수되었다!`,
          undefined,
          (actual) => {
            o.hp = Math.min(o.maxHp, o.hp + actual);
          }
        );
      }
      if (m.hp > 0 && o && o.hp > 0 && oAb === 'bad_dreams' && m.sts === 'SLP' && sid === sessionRef.current) {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 8)),
          `${o.nm}의 나이트메어로 ${lbl}${m.nm}에게 악몽 데미지가 들어갔다!`,
          () => battleSound.statusMove('TOX')
        );
      }
    }
    if (m.hp > 0 && mAb === 'speed_boost' && m.stg.spe < 6 && sid === sessionRef.current) {
      m.stg.spe = Math.min(6, m.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${lbl}${m.nm}의 가속으로 스피드가 올랐다!`, 480, sid);
    }
  };

  const applyIncarnatePactEndTurn = async (
    actor: Pokemon,
    actorTeam: Pokemon[],
    target: Pokemon,
    targetSlot: 1 | 2,
    sid: number
  ) => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      actor.hp <= 0 ||
      target.hp <= 0 ||
      !isForcesOfNatureMon(actor) ||
      !hasAllTherianForcesSynergy(actorTeam) ||
      target.sts !== 0 ||
      target.cf > 0
    ) {
      return;
    }

    const pool: Array<'PAR' | 'CONFUSE' | 'PSN'> = [];
    if (canInflictStatus(target, 'PAR', snapRef.current.w, actor, snapRef.current.terrain).ok) {
      pool.push('PAR');
    }
    pool.push('CONFUSE');
    if (canInflictStatus(target, 'PSN', snapRef.current.w, actor, snapRef.current.terrain).ok) {
      pool.push('PSN');
    }
    if (pool.length === 0) return;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    await say(
      `☁️ 화신의 계약 발동! ${actor.nm}의 힘으로 ${target.nm} 위에 거대한 먹구름이 피어올랐다!`,
      620,
      sid
    );
    if (sid !== sessionRef.current) return;

    if (chosen === 'PAR') {
      battleSound.statusMove('PAR');
      triggerQuake();
    } else if (chosen === 'CONFUSE') {
      battleSound.statusMove('HAZE');
    } else {
      battleSound.statusMove('PSN');
    }

    const arenaEl = arenaRef.current;
    const cv = fxCanvasRef.current;
    const targetWrap = isForegroundSlot(targetSlot) ? playerWrapRef.current : enemyWrapRef.current;
    if (arenaEl && cv && targetWrap) {
      const targetPt = getElementCenter(arenaEl, targetWrap);
      await runIncarnatePactFx(arenaEl, cv, targetPt, chosen);
    } else {
      await wait(700);
    }
    if (sid !== sessionRef.current || target.hp <= 0) return;

    if (chosen === 'PAR') {
      await say(`⚡ 무시무시하게 큰 낙뢰가 ${josa(target.nm, '을', '를')} 내리쳤다!`, 520, sid);
      await infSt(target, 'PAR', sid, actor);
    } else if (chosen === 'CONFUSE') {
      target.cf = 2 + Math.floor(Math.random() * 3);
      battleSound.statusMove('CF');
      syncUi();
      await say(
        `🌪️ 날카롭고 커다란 태풍이 휘몰아쳐 ${josa(target.nm, '은', '는')} 혼란에 빠졌다!`,
        650,
        sid
      );
    } else {
      await say(`☔ 보라색 산성비가 쏟아져 ${target.nm}에게 독이 스며들었다!`, 520, sid);
      await infSt(target, 'PSN', sid, actor);
    }
  };

  const announceZygardeIfNeeded = async (sid: number) => {
    for (const slot of [1, 2] as const) {
      const mon = getMon(slot);
      if (mon.hp > 0 && mon.hp <= mon.maxHp * 0.5 && mon.swarmChange && !mon.zygarde100) {
        await transformZygarde100(mon, slot, sid);
        if (sid !== sessionRef.current) return;
      }
    }
  };

  const performSwitchIn = async (
    slot: 1 | 2,
    targetIndex: number,
    forced: boolean,
    sid: number
  ) => {
    const s = snapRef.current;
    const oldMon = getMon(slot);
    oldMon.protectKind = 0;
    oldMon.protectConsecutive = 0;
    oldMon.illusionTarget = undefined;
    oldMon.flashFireBoosted = false;
    oldMon.liberoUsed = false;
    oldMon.copiedAbility = undefined;
    if (oldMon.id === 681 && oldMon.bladeForm) {
      oldMon.bladeForm = false;
      oldMon.st.atk = calcStat(50);
      oldMon.st.def = calcStat(140);
      oldMon.st.spa = calcStat(50);
      oldMon.st.spd = calcStat(140);
    }

    if (oldMon.hp > 0) {
      const oAb = resolvePokemonAbilityId(oldMon);
      if (oAb === 'regenerator' && oldMon.hp < oldMon.maxHp) {
        oldMon.hp = Math.min(oldMon.maxHp, oldMon.hp + Math.max(1, Math.floor(oldMon.maxHp / 3)));
        battleSound.heal();
        syncUi();
        await say(`${getPlayerLabel(slot)}의 ${oldMon.nm}은(는) 재생력으로 체력을 회복했다!`, 600, sid);
        if (sid !== sessionRef.current) return;
      } else if (oAb === 'natural_cure' && oldMon.sts !== 0) {
        oldMon.sts = 0;
        oldMon.slp = 0;
        oldMon.tox = 0;
        battleSound.heal();
        syncUi();
        await say(`${getPlayerLabel(slot)}의 ${oldMon.nm}은(는) 자연회복으로 상태이상이 나았다!`, 580, sid);
        if (sid !== sessionRef.current) return;
      }
    }

    oldMon.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    oldMon.eva = 0;
    oldMon.cf = 0;
    oldMon.seed = 0;
    oldMon.cursed = 0;
    oldMon.taunt = 0;
    oldMon.roosted = false;
    oldMon.chargingMove = null;
    oldMon.turnsOnField = 0;
    oldMon.ouc = 0;
    oldMon.regiSynergyApplied = false;
    oldMon.ruinousSynergyApplied = false;
    if (oldMon.sts === 'TOX') oldMon.tox = 1;

    if (!forced) {
      await say(`${getPlayerLabel(slot)}: 돌아와! ${oldMon.nm}!`, 550, sid);
      if (sid !== sessionRef.current) return;
    }

    if (slot === 1) s.i1 = targetIndex;
    else s.i2 = targetIndex;

    const entering = getMon(slot);
    entering.turnsOnField = 0;
    entering.roosted = false;
    entering.chargingMove = null;
    entering.regiSynergyApplied = false;
    entering.ruinousSynergyApplied = false;
    entering.protectKind = 0;
    entering.protectConsecutive = 0;

    const isFg = isForegroundSlot(slot);
    if (isFg) setPlayerAnimClass('');
    else setEnemyAnimClass('');
    ballBurst(isFg, slot === 1 ? '#38bdf8' : '#fb7185');
    syncUi();
    await say(`${getPlayerLabel(slot)}: 가랏! ${entering.nm}!`, 650, sid);
    if (sid !== sessionRef.current) return;
    if (entering.shiny) {
      await playShinyEntryFx(slot, entering, sid);
      if (sid !== sessionRef.current) return;
    }

    const hasSr = slot === 1 ? s.sr1 : s.sr2;
    if (hasSr) {
      await applyStealthRock(entering, slot, sid);
      if (sid !== sessionRef.current) return;
      if (entering.hp <= 0) {
        if (isFg) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(slot)}의 ${josa(entering.nm, '은', '는')} 쓰러졌다!`, 700, sid);
        if (sid !== sessionRef.current) return;
        await tryJohtoBeastReviveForSlot(slot, sid);
      }
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await playLunarNightmareEntry(entering, slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await applyRegiSynergyOnEntry(entering, slot, sid);
      if (isLegendaryBird(entering) && hasAllLegendaryBirds(getTeam(slot))) {
        battleSound.mewHighCry(false);
      }
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await applyRuinousSynergyOnEntry(entering, slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await triggerHeroPairSynergyOnEntry(entering, slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await triggerAutoLatiMega(slot, sid);
    }
    if (entering.hp > 0 && sid === sessionRef.current) {
      await triggerEntryAbility(entering, getMon(slot === 1 ? 2 : 1), slot, sid);
    }
  };

  const performBagItem = async (
    slot: 1 | 2,
    item: 'mr' | 'fr' | 'fh',
    sid: number,
    targetIndex?: number
  ) => {
    const s = snapRef.current;
    const bag = slot === 1 ? s.bag1 : s.bag2;
    const team = getTeam(slot);
    const mon = getMon(slot);
    if (bag[item] <= 0) return;

    if (item === 'mr') {
      const target = typeof targetIndex === 'number' ? team[targetIndex] : undefined;
      if (!target || target.hp > 0) return;
      bag.mr--;
      target.hp = target.maxHp;
      target.sts = 0;
      target.cf = 0;
      target.slp = 0;
      target.tox = 0;
      target.seed = 0;
      target.cursed = 0;
      target.taunt = 0;
      battleSound.heal();
      syncUi();
      await say(
        `${getPlayerLabel(slot)}: 기력의덩어리로 ${target.nm}의 체력과 상태가 완전히 회복되며 부활했다!`,
        750,
        sid
      );
      return;
    }

    if (mon.hp <= 0) return;
    bag[item]--;

    if (item === 'fr') {
      mon.hp = mon.maxHp;
      mon.sts = 0;
      mon.cf = 0;
      mon.slp = 0;
      mon.tox = 0;
      battleSound.heal();
      syncUi();
      await say(
        `${getPlayerLabel(slot)}: 풀회복약으로 ${mon.nm}의 체력과 상태이상이 완전히 회복되었다!`,
        750,
        sid
      );
    } else {
      mon.sts = 0;
      mon.cf = 0;
      mon.slp = 0;
      mon.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${getPlayerLabel(slot)}: 만병통치제로 ${mon.nm}의 상태이상이 회복되었다!`, 750, sid);
    }
  };

  const tryJohtoBeastReviveForSlot = async (
    slot: 1 | 2,
    sid: number,
    faintFlag?: { done: boolean }
  ): Promise<boolean> => {
    const s = snapRef.current;
    if (sid !== sessionRef.current) return false;
    if (slot === 1 ? s.johtoReviveUsed1 : s.johtoReviveUsed2) return false;
    const team = getTeam(slot);
    if (!hasJohtoTowerSynergy(team)) return false;
    const allBeastsFainted = JOHTO_BEAST_IDS.every((id) =>
      team.some((m) => getCanonicalSpeciesId(m.id) === id && m.hp <= 0)
    );
    if (!allBeastsFainted) return false;

    if (slot === 1) s.johtoReviveUsed1 = true;
    else s.johtoReviveUsed2 = true;

    battleSound.uiMenu('GIMMICK', true);
    await say(
      `✨ 불탄탑의 공명! ${getPlayerLabel(slot)}의 라이코·엔테이·스이쿤이 모두 쓰러지자 루기아와 칠색조의 수호의 힘이 깃든다!`,
      950,
      sid
    );
    if (sid !== sessionRef.current) return false;

    const picked = await new Promise<number[]>((resolve) => {
      setRevivePrompt({
        team,
        source: 'JOHTO_BEASTS',
        allowedSpeciesIds: JOHTO_BEAST_IDS,
        ownerLabel: getPlayerLabel(slot),
        onConfirm: (indices) => {
          setRevivePrompt(null);
          resolve(indices);
        },
      });
    });
    if (sid !== sessionRef.current) return false;

    const idx = picked[0];
    const target = typeof idx === 'number' ? team[idx] : undefined;
    if (
      !target ||
      target.hp > 0 ||
      !(JOHTO_BEAST_IDS as readonly number[]).includes(getCanonicalSpeciesId(target.id))
    ) {
      return false;
    }

    target.hp = target.maxHp;
    target.sts = 0;
    target.cf = 0;
    target.slp = 0;
    target.tox = 0;
    target.seed = 0;
    target.cursed = 0;
    target.taunt = 0;
    target.roosted = false;
    target.chargingMove = null;
    target.turnsOnField = 0;
    target.eva = 0;
    target.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

    const activeIdx = slot === 1 ? s.i1 : s.i2;
    if (idx === activeIdx) {
      if (faintFlag) faintFlag.done = false;
      const fg = isForegroundSlot(slot);
      if (fg) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      ballBurst(fg, '#fbbf24');
    }
    battleSound.heal();
    syncUi();
    await say(
      `${getPlayerLabel(slot)}: 루기아와 칠색조의 축복으로 ${target.nm}의 체력이 완전히 회복되며 부활했다!`,
      850,
      sid
    );
    return true;
  };

  const promptNextStateAfterAction = async (sid: number) => {
    if (sid !== sessionRef.current) return;
    const s = snapRef.current;

    const p1Alive = s.t1.some((m) => m.hp > 0);
    const p2Alive = s.t2.some((m) => m.hp > 0);

    if (!p1Alive || !p2Alive) {
      s.over = true;
      s.busy = false;
      s.forcedSwitchQueue = [];
      const winnerSlot: 1 | 2 = p1Alive ? 1 : 2;
      s.winner = winnerSlot;
      const winName = winnerSlot === 1 ? p1Name : p2Name;
      const loseName = winnerSlot === 1 ? p2Name : p1Name;
      battleSound.playBgm('VICTORY');
      syncUi();
      await say(
        `🏆 P${winnerSlot} ${josa(winName, '이', '가')} P${winnerSlot === 1 ? 2 : 1} ${loseName}와의 멀티 실전배틀에서 승리했다!!`,
        950,
        sid
      );
      return;
    }

    const needSwitch: Array<1 | 2> = [];
    if (s.t1[s.i1].hp <= 0) needSwitch.push(1);
    if (s.t2[s.i2].hp <= 0) needSwitch.push(2);

    if (needSwitch.length > 0) {
      s.forcedSwitchQueue = needSwitch;
      const nextSlot = needSwitch[0];
      s.perspective = nextSlot;
      s.busy = false;
      syncUi();

      // Re-sync sprite visibility for new perspective
      setPlayerAnimClass(getMon(nextSlot).hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(getMon(nextSlot === 1 ? 2 : 1).hp <= 0 ? 'fnt' : '');
      setMenuView('SWITCH');
      const nextName = nextSlot === 1 ? p1Name : p2Name;
      updateDialogue(`P${nextSlot} ${nextName}: 다음 포켓몬을 선택하세요!`);
      return;
    }

    // Normal next turn -> Switch back to Player 1 perspective immediately
    s.perspective = 1;
    s.p1Pending = null;
    s.gArm1 = false;
    s.gArm2 = false;
    s.busy = false;
    syncUi();

    setPlayerAnimClass(s.t1[s.i1].hp <= 0 ? 'fnt' : '');
    setEnemyAnimClass(s.t2[s.i2].hp <= 0 ? 'fnt' : '');
    setMenuView('MAIN');
    updateDialogue(`P1 ${p1Name}의 차례! ${josa(s.t1[s.i1].nm, '은', '는')} 무엇을 할까?`);
  };

  const handleFlinchedActor = async (
    victim: Pokemon,
    attacker: Pokemon,
    victimSlot: 1 | 2,
    sid: number
  ): Promise<boolean> => {
    const vAb = resolvePokemonAbilityId(victim);
    const broken = isDefenderAbilityBroken(attacker, vAb);
    if (!broken && vAb === 'inner_focus') {
      await say(`${getPlayerLabel(victimSlot)}의 ${victim.nm}은(는) 정신력으로 풀죽지 않았다!`, 560, sid);
      return false;
    }
    victim.chargingMove = null;
    await say(`${getPlayerLabel(victimSlot)}의 ${josa(victim.nm, '은', '는')} 풀죽어서 움직일 수 없다!`, 650, sid);
    if (vAb === 'steadfast' && victim.stg.spe < 6 && sid === sessionRef.current) {
      victim.stg.spe = Math.min(6, victim.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${victim.nm}의 불굴의마음으로 스피드가 올랐다!`, 550, sid);
    }
    return true;
  };

  const resolveMultiTurn = async (a1: MultiPendingAction, a2: MultiPendingAction) => {
    const sid = sessionRef.current;
    const s = snapRef.current;
    s.busy = true;
    s.p1Pending = null;
    getMon(1).protectKind = 0;
    getMon(2).protectKind = 0;
    syncUi();

    const p1FaintedFlags = { done: false };
    const p2FaintedFlags = { done: false };

    const handlePostHitFaint = async (
      attacker: Pokemon,
      attackerSlot: 1 | 2,
      defender: Pokemon,
      defenderSlot: 1 | 2
    ) => {
      if (sid !== sessionRef.current) return;
      await announceZygardeIfNeeded(sid);
      if (sid !== sessionRef.current) return;

      if (defender.hp <= 0 && !(defenderSlot === 1 ? p1FaintedFlags.done : p2FaintedFlags.done)) {
        if (defenderSlot === 1) p1FaintedFlags.done = true;
        else p2FaintedFlags.done = true;
        if (isForegroundSlot(defenderSlot)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(defenderSlot)}의 ${josa(defender.nm, '은', '는')} 쓰러졌다!`, 750, sid);
        if (sid !== sessionRef.current) return;
        await triggerKillTransform(attacker, attackerSlot, sid);
        if (sid !== sessionRef.current) return;
        await triggerXerneasYveltalKoSynergy(attacker, attackerSlot, sid);
        if (sid !== sessionRef.current) return;
        await tryJohtoBeastReviveForSlot(
          defenderSlot,
          sid,
          defenderSlot === 1 ? p1FaintedFlags : p2FaintedFlags
        );
      }

      if (attacker.hp <= 0 && !(attackerSlot === 1 ? p1FaintedFlags.done : p2FaintedFlags.done)) {
        if (attackerSlot === 1) p1FaintedFlags.done = true;
        else p2FaintedFlags.done = true;
        if (isForegroundSlot(attackerSlot)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(attackerSlot)}의 ${josa(attacker.nm, '은', '는')} 쓰러졌다!`, 750, sid);
        if (sid !== sessionRef.current) return;
        await tryJohtoBeastReviveForSlot(
          attackerSlot,
          sid,
          attackerSlot === 1 ? p1FaintedFlags : p2FaintedFlags
        );
      }
    };

    // Phase 1: Switches & Bag items resolve before attacks
    const nonMoveSlots: Array<{ slot: 1 | 2; act: MultiPendingAction }> = [];
    if (a1.type !== 'MOVE') nonMoveSlots.push({ slot: 1, act: a1 });
    if (a2.type !== 'MOVE') nonMoveSlots.push({ slot: 2, act: a2 });

    // Faster active Pokémon switches/heals first if both non-move
    if (nonMoveSlots.length === 2) {
      if (getSpeed(getMon(2), getMon(1)) > getSpeed(getMon(1), getMon(2))) {
        nonMoveSlots.reverse();
      }
    }

    for (const entry of nonMoveSlots) {
      if (sid !== sessionRef.current) return;
      if (entry.act.type === 'SWITCH') {
        await performSwitchIn(entry.slot, entry.act.targetIndex, false, sid);
      } else if (entry.act.type === 'BAG') {
        await performBagItem(entry.slot, entry.act.item, sid, entry.act.targetIndex);
      }
    }
    if (sid !== sessionRef.current) return;

    // Phase 2: Armed gimmicks activate before moves
    const moveEntries: Array<{
      slot: 1 | 2;
      moveIndex: number;
      armGimmick: boolean;
    }> = [];
    if (a1.type === 'MOVE' && getMon(1).hp > 0) {
      moveEntries.push({ slot: 1, moveIndex: a1.moveIndex, armGimmick: a1.armGimmick });
    }
    if (a2.type === 'MOVE' && getMon(2).hp > 0) {
      moveEntries.push({ slot: 2, moveIndex: a2.moveIndex, armGimmick: a2.armGimmick });
    }

    // Activate gimmicks for move users that armed them (in speed order)
    const gimmickUsers = moveEntries.filter((e) => e.armGimmick);
    if (gimmickUsers.length === 2 && getSpeed(getMon(2), getMon(1)) > getSpeed(getMon(1), getMon(2))) {
      gimmickUsers.reverse();
    }
    for (const gUser of gimmickUsers) {
      if (sid !== sessionRef.current) return;
      await evoForSlot(gUser.slot, getMon(gUser.slot), sid);
    }
    if (sid !== sessionRef.current) return;

    // Phase 3: Move Execution Order
    if (moveEntries.length === 1) {
      const only = moveEntries[0];
      const foeSlot: 1 | 2 = only.slot === 1 ? 2 : 1;
      const attacker = getMon(only.slot);
      const defender = getMon(foeSlot);
      if (attacker.hp > 0 && defender.hp > 0) {
        const mv = attacker.mv[only.moveIndex];
        await execAtk(attacker, defender, mv, only.slot, sid, {
          foeMoveCat: '변화',
          foeAlreadyMoved: true,
        });
        await handlePostHitFaint(attacker, only.slot, defender, foeSlot);
      }
    } else if (moveEntries.length === 2) {
      const m1 = getMon(1);
      const m2 = getMon(2);
      const mv1 = m1.mv[a1.type === 'MOVE' ? a1.moveIndex : 0];
      const mv2 = m2.mv[a2.type === 'MOVE' ? a2.moveIndex : 0];
      const pr1 = getMovePriority(mv1, m1);
      const pr2 = getMovePriority(mv2, m2);
      let p1First: boolean;
      if (pr1 !== pr2) {
        p1First = pr1 > pr2;
      } else {
        const sp1 = getSpeed(m1, m2);
        const sp2 = getSpeed(m2, m1);
        p1First = sp1 === sp2 ? Math.random() < 0.5 : sp1 > sp2;
      }

      const firstSlot: 1 | 2 = p1First ? 1 : 2;
      const secondSlot: 1 | 2 = p1First ? 2 : 1;
      const firstMon = getMon(firstSlot);
      const secondMon = getMon(secondSlot);
      const firstMv = p1First ? mv1 : mv2;
      const secondMv = p1First ? mv2 : mv1;

      if (firstMon.hp > 0 && secondMon.hp > 0) {
        const r = await execAtk(firstMon, secondMon, firstMv, firstSlot, sid, {
          foeMoveCat: secondMv.cat,
          foeAlreadyMoved: false,
        });
        await handlePostHitFaint(firstMon, firstSlot, secondMon, secondSlot);

        if (sid === sessionRef.current && firstMon.hp > 0 && secondMon.hp > 0) {
          const flinched = r.fl
            ? await handleFlinchedActor(secondMon, firstMon, secondSlot, sid)
            : false;
          if (!flinched && sid === sessionRef.current) {
            await execAtk(secondMon, firstMon, secondMv, secondSlot, sid, {
              foeMoveCat: firstMv.cat,
              foeAlreadyMoved: true,
            });
            await handlePostHitFaint(secondMon, secondSlot, firstMon, firstSlot);
          }
        }
      }
    }

    if (sid !== sessionRef.current) return;

    // Phase 4: End of Turn
    const cur1 = getMon(1);
    const cur2 = getMon(2);
    cur1.roosted = false;
    cur2.roosted = false;
    cur1.protectKind = 0;
    cur2.protectKind = 0;

    if (cur1.hp > 0) {
      await endTurnStatusForMon(cur1, cur2, 1, sid);
      if (cur1.hp <= 0 && !p1FaintedFlags.done) {
        p1FaintedFlags.done = true;
        if (isForegroundSlot(1)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(1)}의 ${josa(cur1.nm, '은', '는')} 쓰러졌다!`, 700, sid);
        if (sid !== sessionRef.current) return;
        await tryJohtoBeastReviveForSlot(1, sid, p1FaintedFlags);
      }
    }
    if (cur2.hp > 0 && sid === sessionRef.current) {
      await endTurnStatusForMon(cur2, cur1, 2, sid);
      if (cur2.hp <= 0 && !p2FaintedFlags.done) {
        p2FaintedFlags.done = true;
        if (isForegroundSlot(2)) setPlayerAnimClass('fnt');
        else setEnemyAnimClass('fnt');
        await say(`${getPlayerLabel(2)}의 ${josa(cur2.nm, '은', '는')} 쓰러졌다!`, 700, sid);
        if (sid !== sessionRef.current) return;
        await tryJohtoBeastReviveForSlot(2, sid, p2FaintedFlags);
      }
    }
    if (sid !== sessionRef.current) return;

    if (cur1.hp > 0 && cur2.hp > 0 && sid === sessionRef.current) {
      await applyIncarnatePactEndTurn(cur1, s.t1, cur2, 2, sid);
    }
    if (cur1.hp > 0 && cur2.hp > 0 && sid === sessionRef.current) {
      await applyIncarnatePactEndTurn(cur2, s.t2, cur1, 1, sid);
    }
    if (sid !== sessionRef.current) return;

    await announceZygardeIfNeeded(sid);
    if (sid !== sessionRef.current) return;

    for (const mon of [cur1, cur2]) {
      if (mon.hp > 0) {
        mon.turnsOnField = (mon.turnsOnField ?? 0) + 1;
        if (mon.taunt && mon.taunt > 0) {
          mon.taunt--;
          if (mon.taunt === 0) {
            await say(`${mon.nm}의 도발이 풀렸다!`, 480, sid);
          }
        }
      }
    }

    if (s.scr1.ls > 0) s.scr1.ls--;
    if (s.scr1.rf > 0) s.scr1.rf--;
    if (s.scr2.ls > 0) s.scr2.ls--;
    if (s.scr2.rf > 0) s.scr2.rf--;

    if (s.w) {
      if (s.w.fresh) {
        s.w.fresh = false;
        syncUi();
      } else {
        s.w.t--;
        if (s.w.t <= 0) {
          const wt = s.w.type;
          s.w = null;
          syncUi();
          const weatherEndMsg =
            wt === 'HAIL'
              ? '싸라기눈이 그쳤다!'
              : wt === 'RAIN'
                ? '시작의 바다의 폭우가 잦아들었다!'
                : wt === 'RAIN_BASE'
                  ? '비가 그쳤다!'
                  : wt === 'SAND'
                    ? '모래바람이 잦아들었다!'
                    : wt === 'SUN_EX'
                      ? '끝의 대지의 강렬한 햇살이 잦아들었다!'
                      : wt === 'DELTA'
                        ? '델타스트림의 난기류가 잦아들었다!'
                        : wt === 'BLOOD_MOON'
                          ? '핏빛달이 사라지고 하늘이 원래대로 돌아왔다!'
                          : wt === 'LIFE_HUNT'
                            ? '생명의수렵의 기운이 잦아들었다!'
                            : '햇살이 원래대로 돌아왔다!';
          await say(weatherEndMsg, 600, sid);
        } else {
          syncUi();
        }
      }
    }

    if (s.arenaBgOverride) {
      if (s.arenaBgOverride.fresh) {
        s.arenaBgOverride.fresh = false;
        syncUi();
      } else {
        s.arenaBgOverride.t--;
        if (s.arenaBgOverride.t <= 0) {
          const bgT = s.arenaBgOverride.type;
          s.arenaBgOverride = null;
          syncUi();
          await say(
            bgT === 'DEAD_LAND'
              ? '죽음의 대지가 걷히고 원래의 전장으로 돌아왔다!'
              : '세계수의 기운이 걷히고 원래의 전장으로 돌아왔다!',
            600,
            sid
          );
        } else {
          syncUi();
        }
      }
    }

    if (s.terrain) {
      s.terrain.t--;
      if (s.terrain.t <= 0) {
        const endedType = s.terrain.type;
        s.terrain = null;
        syncUi();
        await say(
          endedType === 'ELECTRIC'
            ? '일렉트릭필드가 원래대로 돌아왔다!'
            : '그래스필드가 원래대로 돌아왔다!',
          550,
          sid
        );
      } else {
        syncUi();
      }
    }

    await promptNextStateAfterAction(sid);
  };

  const commitPlayerAction = async (action: MultiPendingAction) => {
    const s = snapRef.current;
    if (s.busy || s.over) return;

    if (s.perspective === 1) {
      // Save P1's secret decision & flip immediately to P2!
      s.p1Pending = action;
      s.gArm1 = false;
      s.perspective = 2;
      syncUi();
      setPlayerAnimClass(s.t2[s.i2].hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(s.t1[s.i1].hp <= 0 ? 'fnt' : '');
      setMenuView('MAIN');
      updateDialogue(
        `P1 ${josa(p1Name, '이', '가')} 선택을 마쳤다! 바로 P2 ${p2Name}의 차례! ${josa(s.t2[s.i2].nm, '은', '는')} 무엇을 할까?`
      );
      return;
    }

    // perspective === 2 -> Both actions collected -> Resolve turn!
    const p1Act = s.p1Pending;
    if (!p1Act) return;
    s.gArm2 = false;
    await resolveMultiTurn(p1Act, action);
  };

  const handleUseMove = (moveIdx: number) => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    battleSound.uiMenu('MOVE');
    const armGimmick = s.perspective === 1 ? s.gArm1 : s.gArm2;
    void commitPlayerAction({ type: 'MOVE', moveIndex: moveIdx, armGimmick });
  };

  const handleSwitchPokemon = async (ni: number, forced: boolean) => {
    const s = snapRef.current;
    if ((s.busy && !forced) || s.over) return;
    battleSound.uiMenu('CONFIRM');

    if (forced) {
      const sid = sessionRef.current;
      const activeSlot = s.perspective;
      s.busy = true;
      if (activeSlot === 1) s.gArm1 = false;
      else s.gArm2 = false;
      syncUi();

      await performSwitchIn(activeSlot, ni, true, sid);
      if (sid !== sessionRef.current) return;

      // Remove this slot from forcedSwitchQueue & check next
      s.forcedSwitchQueue = s.forcedSwitchQueue.filter((x) => x !== activeSlot);
      await promptNextStateAfterAction(sid);
      return;
    }

    void commitPlayerAction({ type: 'SWITCH', targetIndex: ni });
  };

  const handleUseBag = async (item: 'mr' | 'fr' | 'fh') => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    const mon = getMon(s.perspective);
    const team = getTeam(s.perspective);
    const bag = s.perspective === 1 ? s.bag1 : s.bag2;
    if (bag[item] <= 0) return;
    if (item === 'mr') {
      if (!team.some((m) => m.hp <= 0)) {
        await say('쓰러진 포켓몬이 없다!', 700);
        return;
      }
      battleSound.uiMenu('CONFIRM');
      setRevivePrompt({
        team,
        source: 'MAX_REVIVE',
        onConfirm: (indices) => {
          setRevivePrompt(null);
          if (indices.length > 0) {
            void commitPlayerAction({
              type: 'BAG',
              item: 'mr',
              targetIndex: indices[0],
            });
          }
        },
      });
      return;
    }
    if (item === 'fr' && mon.hp === mon.maxHp && !mon.sts && !mon.cf) {
      await say('체력과 상태이상이 이미 완벽하다!', 700);
      return;
    }
    if (item === 'fh' && !mon.sts && !mon.cf) {
      await say('상태이상에 걸려 있지 않다!', 700);
      return;
    }
    battleSound.uiMenu('CONFIRM');
    void commitPlayerAction({ type: 'BAG', item });
  };

  const handleTryRun = async () => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    battleSound.uiMenu('RUN');
    const sid = sessionRef.current;
    await say('안돼! 멀티 실전배틀에서는 도망칠 수 없다!', 750, sid);
    if (sid !== sessionRef.current) return;
    const curSlot = snapRef.current.perspective;
    const curName = curSlot === 1 ? p1Name : p2Name;
    updateDialogue(`P${curSlot} ${curName}의 차례! ${josa(getMon(curSlot).nm, '은', '는')} 무엇을 할까?`);
  };

  const handleToggleGimmick = () => {
    const s = snapRef.current;
    if (s.busy || s.over) return;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    const isPlateClaimed =
      slot === 1 ? s.arceusPlateClaimed1 : s.arceusPlateClaimed2;
    const p = getMon(slot);
    if (p.gk === 'PLATE') {
      if (isUsed && !isPlateClaimed) return;
      battleSound.uiMenu('GIMMICK', true);
      setPlateModal(true);
      return;
    }
    if (isUsed) return;
    const team = getTeam(slot);
    const hasFusionPartner = team.some((m) => m.id === 643 || m.id === 644);
    if (p.id === 646 && !p.kyuremForm && hasFusionPartner) {
      battleSound.uiMenu('GIMMICK', true);
      setFusionModal(true);
      return;
    }
    if (p.gk === 'MEWTWO_MEGA' && p.id === 150 && !p.mMX && !p.mMY) {
      battleSound.uiMenu('GIMMICK', true);
      setMewtwoMegaModal(true);
      return;
    }
    if (slot === 1) {
      const next = !s.gArm1;
      battleSound.uiMenu('GIMMICK', next);
      s.gArm1 = next;
    } else {
      const next = !s.gArm2;
      battleSound.uiMenu('GIMMICK', next);
      s.gArm2 = next;
    }
    syncUi();
  };

  const handleConfirmPlate = async (plateType: PokemonType) => {
    setPlateModal(false);
    const s = snapRef.current;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    const isPlateClaimed =
      slot === 1 ? s.arceusPlateClaimed1 : s.arceusPlateClaimed2;
    if (s.busy || s.over || (isUsed && !isPlateClaimed)) return;

    const p = getMon(slot);
    if (p.gk !== 'PLATE') return;

    const sid = sessionRef.current;
    const info = getArceusPlateInfo(plateType);
    const theme = TERA_THEME[plateType];
    s.busy = true;
    if (slot === 1) {
      s.gArm1 = false;
      s.gUsed1 = true;
      s.arceusPlateClaimed1 = true;
      s.gLbl1 = `멀티타입 · ${info.plateName}`;
    } else {
      s.gArm2 = false;
      s.gUsed2 = true;
      s.arceusPlateClaimed2 = true;
      s.gLbl2 = `멀티타입 · ${info.plateName}`;
    }
    syncUi();

    await say(
      `${getPlayerLabel(slot)}의 아르세우스가 ${info.plateName}(을)를 몸에 두르기 시작했다!`,
      620,
      sid
    );
    await playEvoFx(
      slot,
      theme.primary,
      theme.secondary,
      () => {
        p.plateType = plateType;
        p.tp = [plateType];
        p.ot = [plateType];
        p.sd = info.spriteSlug;
        p.formLabel = `창조신 · ${info.plateName}`;
        p.mv = p.mv.map((mv) =>
          mv.name === '심판의뭉치' ? { ...mv, type: plateType } : mv
        );
        syncUi();
      },
      sid,
      'PLATE'
    );
    if (sid !== sessionRef.current) return;
    await say(
      `아르세우스는 ${plateType} 타입으로 변했다! 심판의뭉치도 ${plateType} 타입이 되었다!`,
      850,
      sid
    );
    if (sid !== sessionRef.current) return;
    s.busy = false;
    syncUi();
    const curName = slot === 1 ? p1Name : p2Name;
    updateDialogue(`P${slot} ${curName}의 차례! ${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmMewtwoMega = async (form: 'X' | 'Y') => {
    setMewtwoMegaModal(false);
    const s = snapRef.current;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    if (s.busy || s.over || isUsed) return;

    const p = getMon(slot);
    if (p.gk !== 'MEWTWO_MEGA' || p.id !== 150 || p.mMX || p.mMY) return;

    const sid = sessionRef.current;
    s.busy = true;
    if (slot === 1) {
      s.gArm1 = false;
      s.gUsed1 = true;
    } else {
      s.gArm2 = false;
      s.gUsed2 = true;
    }
    syncUi();

    if (form === 'X') {
      if (slot === 1) s.gLbl1 = '메가뮤츠 X 메가진화';
      else s.gLbl2 = '메가뮤츠 X 메가진화';
      await say(
        `${getPlayerLabel(slot)}의 키스톤과 뮤츠나이트X가 격렬하게 공명한다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#6366f1',
        '#a855f7',
        () => {
          p.id = 10043;
          p.sd = 'mewtwo-megax';
          p.nm = '메가뮤츠 X';
          p.formLabel = '메가진화 X · 불굴의마음';
          p.tp = ['에스퍼', '격투'];
          p.ot = ['에스퍼', '격투'];
          p.mMX = 1;
          p.sc = 1.53;
          p.dm = 'dot-n';
          p.st.atk = calcStat(190);
          p.st.def = calcStat(100);
          p.st.spa = calcStat(154);
          p.st.spd = calcStat(100);
          p.st.spe = calcStat(130);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '뮤츠는 메가뮤츠 X로 메가진화했다! (에스퍼·격투 / 공격 190 / 특성 불굴의마음!)',
        850,
        sid
      );
    } else {
      if (slot === 1) s.gLbl1 = '메가뮤츠 Y 메가진화';
      else s.gLbl2 = '메가뮤츠 Y 메가진화';
      await say(
        `${getPlayerLabel(slot)}의 키스톤과 뮤츠나이트Y가 신비로운 빛으로 공명한다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#e879f9',
        '#38bdf8',
        () => {
          p.id = 10044;
          p.sd = 'mewtwo-megay';
          p.nm = '메가뮤츠 Y';
          p.formLabel = '메가진화 Y · 불면';
          p.tp = ['에스퍼'];
          p.ot = ['에스퍼'];
          p.mMY = 1;
          p.sc = 1.46;
          p.dm = 'dot-f';
          p.st.atk = calcStat(150);
          p.st.def = calcStat(70);
          p.st.spa = calcStat(194);
          p.st.spd = calcStat(120);
          p.st.spe = calcStat(140);
          syncUi();
        },
        sid,
        'MEGA'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '뮤츠는 메가뮤츠 Y로 메가진화했다! (에스퍼 / 특수공격 194 · 스피드 140 / 특성 불면!)',
        850,
        sid
      );
    }

    if (sid !== sessionRef.current) return;
    s.busy = false;
    syncUi();
    const curName = slot === 1 ? p1Name : p2Name;
    updateDialogue(`P${slot} ${curName}의 차례! ${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmFusion = async (partner: 'RESHIRAM' | 'ZEKROM') => {
    setFusionModal(false);
    const s = snapRef.current;
    const slot = s.perspective;
    const isUsed = slot === 1 ? s.gUsed1 : s.gUsed2;
    if (s.busy || s.over || isUsed) return;

    const team = getTeam(slot);
    const p = getMon(slot);
    if (p.id !== 646 || p.kyuremForm) return;
    const hasPartner = team.some((m) =>
      partner === 'RESHIRAM' ? m.id === 643 : m.id === 644
    );
    if (!hasPartner) return;

    const sid = sessionRef.current;
    s.busy = true;
    if (slot === 1) {
      s.gArm1 = false;
      s.gUsed1 = true;
    } else {
      s.gArm2 = false;
      s.gUsed2 = true;
    }
    syncUi();

    if (partner === 'RESHIRAM') {
      if (slot === 1) s.gLbl1 = '화이트큐레무 합체';
      else s.gLbl2 = '화이트큐레무 합체';
      await say(
        `${getPlayerLabel(slot)}의 유전자쐐기가 공명한다! 큐레무와 레시라무가 하나가 된다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#f97316',
        '#38bdf8',
        () => {
          p.id = 10023;
          p.sd = 'kyurem-white';
          p.nm = '화이트큐레무';
          p.kyuremForm = 'WHITE';
          p.sc = 1.56;
          p.dm = 'dot-f';
          p.maxHp += 120;
          p.hp += 120;
          p.st.atk = calcStat(120);
          p.st.def = calcStat(90);
          p.st.spa = calcStat(170);
          p.st.spd = calcStat(100);
          p.st.spe = calcStat(95);
          const glIdx = p.mv.findIndex((mv) => mv.name === '얼어붙은 세계');
          if (glIdx >= 0) p.mv[glIdx] = { ...MOVES.iceburn, cp: MOVES.iceburn.pp };
          const partnerIdx = team.findIndex((m) => m.id === 643);
          if (partnerIdx >= 0) {
            const [absorbed] = team.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            if (slot === 1) s.i1 = team.indexOf(p);
            else s.i2 = team.indexOf(p);
          }
          syncLegendarySynergyHpBonus(team);
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say('레시라무가 합체하여 화이트큐레무가 되었다!', 850, sid);
    } else {
      if (slot === 1) s.gLbl1 = '블랙큐레무 합체';
      else s.gLbl2 = '블랙큐레무 합체';
      await say(
        `${getPlayerLabel(slot)}의 유전자쐐기가 격렬하게 공명한다! 큐레무와 제크로무가 하나가 된다!`,
        700,
        sid
      );
      await playEvoFx(
        slot,
        '#6366f1',
        '#facc15',
        () => {
          p.id = 10022;
          p.sd = 'kyurem-black';
          p.nm = '블랙큐레무';
          p.kyuremForm = 'BLACK';
          p.sc = 1.56;
          p.dm = 'dot-f';
          p.maxHp += 120;
          p.hp += 120;
          p.st.atk = calcStat(170);
          p.st.def = calcStat(100);
          p.st.spa = calcStat(120);
          p.st.spd = calcStat(90);
          p.st.spe = calcStat(95);
          const glIdx = p.mv.findIndex((mv) => mv.name === '얼어붙은 세계');
          if (glIdx >= 0) p.mv[glIdx] = { ...MOVES.freezeshock, cp: MOVES.freezeshock.pp };
          const partnerIdx = team.findIndex((m) => m.id === 644);
          if (partnerIdx >= 0) {
            const [absorbed] = team.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            if (slot === 1) s.i1 = team.indexOf(p);
            else s.i2 = team.indexOf(p);
          }
          syncLegendarySynergyHpBonus(team);
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say('제크로무가 합체하여 블랙큐레무가 되었다!', 850, sid);
    }

    if (sid !== sessionRef.current) return;
    s.busy = false;
    syncUi();
    const curName = slot === 1 ? p1Name : p2Name;
    updateDialogue(`P${slot} ${curName}의 차례! ${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleSelectMenu = (view: MenuView) => {
    if (view === 'FIGHT') battleSound.uiMenu('FIGHT');
    else if (view === 'BAG') battleSound.uiMenu('BAG');
    else if (view === 'SWITCH') battleSound.uiMenu('SWITCH');
    else battleSound.uiMenu('BACK');
    if (view !== 'FIGHT') {
      if (snapRef.current.perspective === 1) snapRef.current.gArm1 = false;
      else snapRef.current.gArm2 = false;
      syncUi();
    }
    setMenuView(view);
  };

  const isP1View = snap.perspective === 1;
  const activeMon = isP1View ? snap.t1[snap.i1] : snap.t2[snap.i2];
  const oppMon = isP1View ? snap.t2[snap.i2] : snap.t1[snap.i1];
  const activeTeam = isP1View ? snap.t1 : snap.t2;
  const oppTeam = isP1View ? snap.t2 : snap.t1;
  const activeIdx = isP1View ? snap.i1 : snap.i2;
  const activeBag = isP1View ? snap.bag1 : snap.bag2;
  const activeGimmickUsed = isP1View ? snap.gUsed1 : snap.gUsed2;
  const activeGimmickLbl = isP1View ? snap.gLbl1 : snap.gLbl2;
  const activeGimmickArm = isP1View ? snap.gArm1 : snap.gArm2;
  const activeScreens = isP1View ? snap.scr1 : snap.scr2;
  const oppScreens = isP1View ? snap.scr2 : snap.scr1;
  const activeSr = isP1View ? snap.sr1 : snap.sr2;
  const oppSr = isP1View ? snap.sr2 : snap.sr1;
  const forcedSwitch =
    !snap.over && snap.forcedSwitchQueue.includes(snap.perspective);

  const multiArenaInfo: MultiArenaInfo = {
    perspectiveSlot: snap.perspective,
    perspectiveName: isP1View ? p1Name : p2Name,
    perspectiveChar: isP1View ? p1Char : p2Char,
    opponentName: isP1View ? p2Name : p1Name,
    opponentChar: isP1View ? p2Char : p1Char,
    p1Name,
    p1Char,
    p2Name,
    p2Char,
  };

  return (
    <main className="w-full max-w-[840px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden relative">
      {/* Header */}
      <header className="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#0f1422] border-b-2 border-[#2b334e] text-sm">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="px-2 py-0.5 rounded bg-gradient-to-r from-sky-600 to-rose-600 text-white text-[11px] font-black shrink-0">
            멀티 실전배틀
          </span>
          <span className="font-black text-sky-300 truncate max-w-[90px]">{p1Name}</span>
          <span className="text-slate-500 text-xs font-black">VS</span>
          <span className="font-black text-rose-300 truncate max-w-[90px]">{p2Name}</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
          {snap.w && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap ${
                snap.w.type === 'HAIL'
                  ? 'bg-[linear-gradient(90deg,#38bdf8,#0284c7)]'
                  : snap.w.type === 'RAIN' || snap.w.type === 'RAIN_BASE'
                    ? 'bg-[linear-gradient(90deg,#2563eb,#1d4ed8)]'
                    : snap.w.type === 'SAND'
                      ? 'bg-[linear-gradient(90deg,#d97706,#92400e)]'
                      : snap.w.type === 'DELTA'
                        ? 'bg-[linear-gradient(90deg,#10b981,#0f766e)]'
                        : snap.w.type === 'SUN_EX'
                          ? 'bg-[linear-gradient(90deg,#dc2626,#ea580c)]'
                          : snap.w.type === 'BLOOD_MOON'
                            ? 'bg-[linear-gradient(90deg,#7f1d1d,#dc2626)]'
                            : snap.w.type === 'LIFE_HUNT'
                              ? 'bg-[linear-gradient(90deg,#059669,#22c55e)]'
                              : 'bg-[linear-gradient(90deg,#f59e0b,#ef4444)]'
              }${isAirLockActive(activeMon, oppMon) ? ' opacity-55 line-through' : ''}`}
            >
              {snap.w.type === 'HAIL'
                ? `🌨️ 싸라기눈 (${snap.w.t}턴)`
                : snap.w.type === 'RAIN'
                  ? `🌧️ 시작의바다 (${snap.w.t}턴)`
                  : snap.w.type === 'RAIN_BASE'
                    ? `🌧️ 비 (${snap.w.t}턴)`
                    : snap.w.type === 'SAND'
                      ? `🏜️ 모래바람 (${snap.w.t}턴)`
                      : snap.w.type === 'DELTA'
                        ? `🌪️ 델타스트림 (${snap.w.t}턴)`
                        : snap.w.type === 'SUN_EX'
                          ? `🌋 끝의대지 (${snap.w.t}턴)`
                          : snap.w.type === 'BLOOD_MOON'
                            ? `🩸 핏빛달 (${snap.w.t}턴)`
                            : snap.w.type === 'LIFE_HUNT'
                              ? `🌿 생명의수렵 (${snap.w.t}턴)`
                              : `☀️ 쾌청 (${snap.w.t}턴)`}
            </span>
          )}
          {snap.terrain?.type === 'GRASSY' && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap bg-[linear-gradient(90deg,#16a34a,#059669)]">
              🌿 그래스필드 ({snap.terrain.t}턴)
            </span>
          )}
          {snap.terrain?.type === 'ELECTRIC' && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-slate-950 whitespace-nowrap bg-[linear-gradient(90deg,#facc15,#38bdf8)] shadow-[0_0_12px_rgba(250,204,21,0.45)]">
              ⚡ 일렉트릭필드 ({snap.terrain.t}턴)
            </span>
          )}
          {saveFeedback && (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-600 border border-emerald-400 text-white text-xs font-bold whitespace-nowrap">
              ✓ 멀티 슬롯 {saveFeedback} 저장됨!
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              setSynergyModalOpen(true);
            }}
            title="현재 가능한 파티 시너지 확인"
            aria-label="시너지 확인"
            className="flex items-center gap-1 bg-emerald-600/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            시너지
          </button>

          <button
            type="button"
            onClick={() => {
              const next = cycleBattleSpeed();
              setBattleSpeed(next);
              battleSound.click();
            }}
            title={`전투 배속 전환 (현재 ${battleSpeed}배속)`}
            aria-label={`전투 배속 ${battleSpeed}배`}
            className={`flex items-center gap-1 h-8 px-2 rounded-lg border cursor-pointer shrink-0 text-xs font-black font-num whitespace-nowrap transition-colors ${
              battleSpeed > 1
                ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-400/70'
                : 'bg-[#2c3552] hover:bg-[#384366] text-slate-200 border-[#495682]'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            {battleSpeed}x
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? '소리 켜기' : '음소거'}
            aria-label={muted ? '소리 켜기' : '음소거'}
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#2c3552] hover:bg-[#384366] text-slate-200 border border-[#495682] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onRerollDraft();
            }}
            className="flex items-center gap-1 bg-amber-600/85 hover:bg-amber-500 text-white border border-amber-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            <Dices className="w-3.5 h-3.5" />
            다시 뽑기
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              startBattleSession();
            }}
            className="flex items-center gap-1 bg-sky-700/85 hover:bg-sky-600 text-white border border-sky-400/60 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            재대결
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              onBackToSingle();
            }}
            className="bg-[#2c3552] hover:bg-[#384366] text-white border border-[#495682] rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-bold whitespace-nowrap"
          >
            싱글 모드
          </button>

          <button
            type="button"
            onClick={() => {
              battleSound.click();
              setMenuModalOpen(true);
            }}
            aria-label="메뉴 열기"
            className="flex items-center gap-1 bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-110 text-white border border-sky-300/70 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs font-black whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(56,189,248,0.28)]"
          >
            <Menu className="w-3.5 h-3.5" />
            메뉴
          </button>
        </div>
      </header>

      {/* Arena */}
      <BattleArena
        stage="CYNTHIA"
        weather={snap.w}
        terrain={snap.terrain}
        playerMon={activeMon}
        enemyMon={oppMon}
        playerTeam={activeTeam}
        enemyTeam={oppTeam}
        arenaRef={arenaRef}
        snowCanvasRef={snowCanvasRef}
        fxCanvasRef={fxCanvasRef}
        fxOverlayRef={fxOverlayRef}
        playerWrapRef={playerWrapRef}
        enemyWrapRef={enemyWrapRef}
        arenaQuake={arenaQuake}
        hideEnemyHud={hideEnemyHud}
        hidePlayerHud={hidePlayerHud}
        playerAnimClass={playerAnimClass}
        enemyAnimClass={enemyAnimClass}
        intro={intro}
        playerScreens={activeScreens}
        enemyScreens={oppScreens}
        playerStealthRock={activeSr}
        enemyStealthRock={oppSr}
        playerOverrideMon={isP1View ? overrideBySlot[1] : overrideBySlot[2]}
        enemyOverrideMon={isP1View ? overrideBySlot[2] : overrideBySlot[1]}
        regiAssist={regiAssist}
        regiAssistWrapRef={regiAssistWrapRef}
        mewAttackSide={mewAttackSide}
        mewPlayerWrapRef={mewPlayerWrapRef}
        mewEnemyWrapRef={mewEnemyWrapRef}
        arenaBgOverride={snap.arenaBgOverride}
        playerRegiResonance={isP1View ? snap.regiResonance1 : snap.regiResonance2}
        enemyRegiResonance={isP1View ? snap.regiResonance2 : snap.regiResonance1}
        wishTrioAssist={wishTrioAssist}
        wishTrioSlotRefs={wishTrioSlotRefs}
        weatherTrioRayquaza={weatherTrioRayquaza}
        lunarNightmareAssist={lunarNightmareAssist}
        lunarNightmareAssistRef={lunarNightmareAssistRef}
        multiInfo={multiArenaInfo}
      />

      {/* Controls */}
      <ControlPanel
        dialogue={dialogue}
        logs={logs}
        menuView={menuView}
        busy={snap.busy}
        over={snap.over}
        forcedSwitch={forcedSwitch}
        stage="CYNTHIA"
        playerMon={activeMon}
        enemyMon={oppMon}
        weather={snap.w}
        isMewSuperEffective={
          getCanonicalSpeciesId(activeMon.id) === MEW_ID &&
          hasMewSuperEffectiveSynergy(activeTeam)
        }
        playerTeam={activeTeam}
        playerIdx={activeIdx}
        bag={activeBag}
        gimmickUsed={activeGimmickUsed}
        gimmickLabel={activeGimmickLbl}
        gimmickArmed={activeGimmickArm}
        arceusPlateClaimed={
          isP1View ? snap.arceusPlateClaimed1 : snap.arceusPlateClaimed2
        }
        onSelectMenu={handleSelectMenu}
        onToggleGimmick={handleToggleGimmick}
        onUseMove={handleUseMove}
        onSwitchPokemon={handleSwitchPokemon}
        onUseBag={handleUseBag}
        onTryRun={handleTryRun}
        onRetryStage={() => startBattleSession()}
        onRestartAll={onRerollDraft}
        onPlayNewGamePlus={() => startBattleSession()}
        activeTurnBadge={
          !snap.over
            ? {
                slot: snap.perspective,
                name: isP1View ? p1Name : p2Name,
                character: isP1View ? p1Char : p2Char,
              }
            : undefined
        }
        multiVictory={
          snap.over && snap.winner
            ? {
                winnerSlot: snap.winner,
                winnerName: snap.winner === 1 ? p1Name : p2Name,
                onRerollDraft: () => {
                  battleSound.click();
                  onRerollDraft();
                },
                onRematchSameTeam: () => {
                  battleSound.click();
                  startBattleSession();
                },
                onBackToSingle: () => {
                  battleSound.click();
                  onBackToSingle();
                },
              }
            : undefined
        }
      />

      {/* Kyurem Fusion Modal */}
      {fusionModal && (
        <FusionModal
          hasReshiram={activeTeam.some((m) => m.id === 643)}
          hasZekrom={activeTeam.some((m) => m.id === 644)}
          onSelect={handleConfirmFusion}
          onCancel={() => setFusionModal(false)}
        />
      )}

      {/* Mewtwo Mega X / Y Choice Modal */}
      {mewtwoMegaModal && (
        <MewtwoMegaModal
          onSelect={handleConfirmMewtwoMega}
          onCancel={() => setMewtwoMegaModal(false)}
        />
      )}

      {/* Arceus Multitype Plate Modal */}
      {plateModal && (
        <ArceusPlateModal
          mon={activeMon}
          onSelect={handleConfirmPlate}
          onCancel={() => setPlateModal(false)}
        />
      )}

      {synergyModalOpen && (
        <SynergyModal
          team={activeTeam}
          teams={[
            { id: 'p1', label: `P1 ${p1Name} 파티`, team: snap.t1 },
            { id: 'p2', label: `P2 ${p2Name} 파티`, team: snap.t2 },
          ]}
          initialTeamId={snap.perspective === 1 ? 'p1' : 'p2'}
          onClose={() => {
            battleSound.click();
            setSynergyModalOpen(false);
          }}
        />
      )}

      {revivePrompt && (
        <ReviveModal
          playerTeam={revivePrompt.team}
          maxCount={1}
          source={revivePrompt.source}
          allowedSpeciesIds={revivePrompt.allowedSpeciesIds}
          ownerLabel={revivePrompt.ownerLabel}
          onConfirm={revivePrompt.onConfirm}
        />
      )}

      {menuModalOpen && (
        <MenuModal
          inMultiBattle
          canSave={
            Boolean(onSaveMultiSlot) &&
            !(
              intro.show ||
              revivePrompt !== null ||
              fusionModal ||
              mewtwoMegaModal ||
              plateModal ||
              snap.busy
            )
          }
          hasSavedGame={hasAnyMultiSavedSlot(multiSaveSlots) && Boolean(onLoadMultiSlot)}
          canEdit={false}
          accountEmail={accountEmail}
          onOpenAccount={() => {
            battleSound.click();
            setMenuModalOpen(false);
            if (onOpenAccountFromMulti) {
              sessionRef.current++;
              onOpenAccountFromMulti();
            }
          }}
          onSave={() => {
            battleSound.click();
            setMenuModalOpen(false);
            setMultiSaveModal({ mode: 'save' });
          }}
          onLoad={() => {
            battleSound.click();
            setMenuModalOpen(false);
            setMultiSaveModal({ mode: 'load' });
          }}
          onEdit={() => {}}
          onRestart={() => {
            battleSound.click();
            setMenuModalOpen(false);
            sessionRef.current++;
            onRerollDraft();
          }}
          onMultiBattle={() => {
            battleSound.click();
            setMenuModalOpen(false);
            sessionRef.current++;
            onBackToSingle();
          }}
          onOpenTrainerSelect={() => {
            battleSound.click();
            setMenuModalOpen(false);
            sessionRef.current++;
            if (onOpenTrainerSelectFromMulti) {
              onOpenTrainerSelectFromMulti();
            } else {
              onBackToSingle();
            }
          }}
          onClose={() => {
            battleSound.click();
            setMenuModalOpen(false);
          }}
        />
      )}

      {multiSaveModal && (
        <SaveResumeModal
          mode={multiSaveModal.mode}
          variant="MULTI"
          multiSaveSlots={multiSaveSlots}
          onSaveToSlot={
            multiSaveModal.mode === 'save' && onSaveMultiSlot
              ? (slot) => {
                  battleSound.click();
                  const payload: MultiSavedGameData = JSON.parse(
                    JSON.stringify({
                      version: 1,
                      slot,
                      savedAt: Date.now(),
                      p1Setup,
                      p2Setup,
                      snap: {
                        ...snapRef.current,
                        busy: false,
                        gArm1: false,
                        gArm2: false,
                      },
                      dialogue: dialogueRef.current,
                      logs: logsRef.current.slice(-80),
                    })
                  );
                  if (onSaveMultiSlot(slot, payload)) {
                    setMultiSaveModal(null);
                    setSaveFeedback(slot);
                    window.setTimeout(() => setSaveFeedback(null), 1900);
                  }
                }
              : undefined
          }
          onLoadSlot={(slot) => {
            battleSound.click();
            setMultiSaveModal(null);
            if (onLoadMultiSlot) {
              sessionRef.current++;
              onLoadMultiSlot(slot);
            }
          }}
          onDeleteSlot={(slot) => {
            battleSound.click();
            onDeleteMultiSlot?.(slot);
          }}
          onCancel={() => {
            battleSound.click();
            setMultiSaveModal(null);
          }}
        />
      )}
    </main>
  );
};
