import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  FastForward,
  Menu,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ArceusCreationOverlay,
  type ArceusCreationEventData,
} from './components/ArceusCreationOverlay';
import { ArceusPlateModal } from './components/ArceusPlateModal';
import {
  BattleArena,
  type IntroVisualState,
  type LunarNightmareAssistState,
  type RegiAssistState,
  type WeatherTrioRayquazaState,
  type WishTrioAssistState,
} from './components/BattleArena';
import {
  BattleBondAwakeningOverlay,
  type BattleBondAwakeningData,
} from './components/BattleBondAwakeningOverlay';
import { ControlPanel } from './components/ControlPanel';
import {
  EternatusEventOverlay,
  type EternatusEventData,
} from './components/EternatusEventOverlay';
import { ForcesOfNatureOverlay } from './components/ForcesOfNatureOverlay';
import { FusionModal } from './components/FusionModal';
import { JohtoTowerEventOverlay } from './components/JohtoTowerEventOverlay';
import { KalosSemifinalOverlay } from './components/KalosSemifinalOverlay';
import {
  KeldeoEventOverlay,
  type KeldeoEventData,
} from './components/KeldeoEventOverlay';
import { LegendaryDraftModal } from './components/LegendaryDraftModal';
import { LegendaryEditModal } from './components/LegendaryEditModal';
import { LegendaryEncounterOverlay } from './components/LegendaryEncounterOverlay';
import { MenuModal } from './components/MenuModal';
import { MewtwoMegaModal } from './components/MewtwoMegaModal';
import { MultiBattleView } from './components/MultiBattleView';
import { MultiSetupFlow } from './components/MultiSetupFlow';
import {
  OriginGeneEventOverlay,
  type OriginGeneEventData,
} from './components/OriginGeneEventOverlay';
import { ReviveModal } from './components/ReviveModal';
import { SaveResumeModal } from './components/SaveResumeModal';
import { StartAuthModal } from './components/StartAuthModal';
import { SubLegendaryShopModal } from './components/SubLegendaryShopModal';
import { SynergyModal } from './components/SynergyModal';
import { TeamBuilderModal } from './components/TeamBuilderModal';
import { TrainerSelectModal } from './components/TrainerSelectModal';
import {
  BIRD_TRIO_IDS,
  CH,
  CREATION_TRIO_IDS,
  ETERNATUS_ID,
  HIGH_LEGENDARY_FACTORIES,
  KELDEO_ID,
  MEW_ID,
  MOVES,
  NORMAL_MEGA_CONFIGS,
  REGIGIGAS_ID,
  REGI_ASSIST_IDS,
  REGI_SERIES_IDS,
  STAGES,
  TC,
  TERA_THEME,
  WISH_SEA_FOREST_IDS,
  applyAshGreninjaTransform,
  applyEternamaxTransform,
  applyHeroCrownedTransform,
  applyNormalMegaTransform,
  calcHp,
  calcStat,
  createArceus,
  createBerserkZygarde,
  createEnamorusTherian,
  createEnemyTeam,
  createEternatus,
  createGuaranteedSubLegendaryList,
  createGuaranteedSuperLegendaryList,
  createHighLegendaryGroup,
  createKeldeo,
  createMew,
  createMewCompanion,
  createMewtwo,
  createPlayerTeam,
  createRandomLegendaryGroup,
  createBattleBondGreninjaBase,
  createSawyerBattlePlayerTeam,
  getArceusPlateInfo,
  getCanonicalSpeciesId,
  getRegiAssistStabMove,
  JOHTO_BEAST_IDS,
  hasAllLegendaryBirds,
  hasAllJohtoBeasts,
  hasAllRuinousQuartet,
  hasAllTherianForcesSynergy,
  hasDarkraiCresseliaSynergy,
  hasForcesIncarnateTrio,
  hasFullRegiParty,
  hasJohtoTowerSynergy,
  hasMewSuperEffectiveSynergy,
  hasSwordsOfJusticeSynergy,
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
  resetPokemonForBattle,
  resetTeamForBattle,
  rollShiny,
  SWORDS_OF_JUSTICE_IDS,
  syncLegendarySynergyHpBonus,
  syncRuinousPartyBonus,
  transformForceMonToTherian,
  transformToOriginForm,
  unlockGreninjaBattleBond,
} from './data/pokemonData';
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
} from './data/abilities';
import type {
  BattleSnapshot,
  LegendaryDraftState,
  MenuView,
  Move,
  MultiPhase,
  MultiPlayerSetup,
  MultiSavedGameData,
  MultiSaveSlotMap,
  Pokemon,
  PokemonType,
  RevivePromptState,
  SavedGameData,
  SaveSlotId,
  SaveSlotMap,
  StatKey,
  StageId,
  StatusCondition,
  WeatherType,
} from './types/battle';
import {
  CANVAS_DASH_CONTACT_MOVES,
  getElementCenter,
  runAshGreninjaGiantShurikenFinisherFx,
  runBerserkRootShieldFx,
  runDarkraiCresseliaLunarDanceFx,
  runDarkraiVoidSynergyFx,
  runEonTagFx,
  runEvoFx,
  runHealFx,
  runIncarnatePactFx,
  runLunarNightmareEntryFx,
  runMoveFx,
  runRegiSummonFx,
  runSawyerRootsCutAndVeilFx,
  runSawyerShurikenDodgeFx,
  runShinySparkleFx,
  runWaterVeilBlockSurgeFx,
  runWeatherTrioRayquazaFx,
  runXerneasLifeHealFx,
  runXerneasWorldTreeFx,
  runYveltalDoomSphereFx,
  runYveltalSkyEventFx,
  runZygardeAerialDescentFx,
  startAmbientParticles,
} from './utils/canvasFx';
import {
  SAVE_SLOT_IDS,
  clearMultiSaveSlot,
  clearSaveSlot,
  getMostRecentSlot,
  hasAnySavedSlot,
  loadAllMultiSaveSlots,
  loadAllMultiSaveSlotsBackup,
  loadAllSaveSlots,
  loadAllSaveSlotsBackup,
  writeMultiSaveSlot,
  writeSaveSlot,
} from './utils/saveGame';
import {
  deleteMultiSaveSlotFromFirestore,
  deleteSaveSlotFromFirestore,
  loadMultiSaveSlotsFromFirestore,
  loadSaveSlotsFromFirestore,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthUser,
  testFirestoreConnection,
  writeMultiSaveSlotToFirestore,
  writeSaveSlotToFirestore,
} from './utils/firebase';
import type { BgmTrackId } from './utils/bgmData';
import {
  cycleBattleSpeed,
  getBattleSpeed,
  scaleMs,
  subscribeBattleSpeed,
  waitBattle,
  type BattleSpeed,
} from './utils/battleSpeed';
import { battleSound, type GimmickSfxKind } from './utils/sound';
import {
  buildJohtoTowerParty,
  type JohtoTowerEventData,
} from './data/multiData';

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

function createInitialSnapshot(
  stage: StageId,
  customTeam?: Pokemon[],
  wishingStars = 0,
  arceusEventDone = false,
  birdMewEventDone = false,
  preSawyerTeam?: Pokemon[],
  sawyerEventDone = false,
  sawyerSceptileEventDone = false,
  johtoTowerEventDone = false,
  playerReviveLocked = false,
  eternatusEventDone = false,
  keldeoEventDone = false
): BattleSnapshot {
  return {
    stage,
    pt: customTeam ? resetTeamForBattle(customTeam) : createPlayerTeam(),
    et: createEnemyTeam(stage),
    pi: 0,
    ei: 0,
    bag: { mr: 1, fr: 2, fh: 2 },
    gUsed: false,
    gLbl: '',
    gArm: false,
    w: null,
    terrain: null,
    arenaBgOverride: null,
    eScr: { ls: 0, rf: 0 },
    pScr: { ls: 0, rf: 0 },
    eSr: false,
    pSr: false,
    busy: true,
    over: false,
    fs: false,
    pLatiSigCount: 0,
    eLatiSigCount: 0,
    wishingStars,
    arceusEventDone,
    arceusPlateClaimed: false,
    birdMewEventDone,
    johtoTowerEventDone,
    eternatusEventDone,
    keldeoEventDone,
    lysandreZygardeSummoned: false,
    pRegiResonance: false,
    eRegiResonance: false,
    pWishTrioUsed: false,
    eWishTrioUsed: false,
    pJohtoReviveUsed: false,
    eJohtoReviveUsed: false,
    playerReviveLocked,
    preSawyerTeam,
    sawyerEventDone,
    sawyerSceptileEventDone,
  };
}

export default function App() {
  const [snap, setSnap] = useState<BattleSnapshot>(() =>
    createInitialSnapshot('GREEN')
  );
  const snapRef = useRef<BattleSnapshot>(snap);

  const [, setRenderTick] = useState(0);
  const syncUi = useCallback(() => {
    setSnap({ ...snapRef.current });
    setRenderTick((t) => t + 1);
  }, []);

  const [dialogue, setDialogue] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [menuView, setMenuView] = useState<MenuView>('MAIN');
  const [muted, setMuted] = useState(false);
  const [battleSpeed, setBattleSpeed] = useState<BattleSpeed>(() => getBattleSpeed());
  useEffect(() => subscribeBattleSpeed(setBattleSpeed), []);
  const [encounterDraft, setEncounterDraft] = useState<LegendaryDraftState | null>(null);
  const [legendaryDraft, setLegendaryDraft] = useState<LegendaryDraftState | null>(null);
  const [revivePrompt, setRevivePrompt] = useState<RevivePromptState | null>(null);
  const [fusionModal, setFusionModal] = useState(false);
  const [mewtwoMegaModal, setMewtwoMegaModal] = useState(false);
  const [plateModal, setPlateModal] = useState(false);
  const [synergyModalOpen, setSynergyModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [trainerSelectModalOpen, setTrainerSelectModalOpen] = useState(false);
  const [teamBuilderOpen, setTeamBuilderOpen] = useState(false);
  const [teamBuilderCancelable, setTeamBuilderCancelable] = useState(false);
  const [subLegendaryShop, setSubLegendaryShop] = useState<{
    tier: 'SUB' | 'SUPER';
    subMons: Pokemon[];
    superMons: Pokemon[];
    fromDraft: boolean;
    recruitedCount?: number;
  } | null>(null);
  const [arceusEvent, setArceusEvent] = useState<{
    data: ArceusCreationEventData;
    nextStage: StageId | 'CHAMPION' | 'STAY';
    finalTeam: Pokemon[];
  } | null>(null);
  const [johtoEvent, setJohtoEvent] = useState<{
    data: JohtoTowerEventData;
    nextStage: StageId | 'CHAMPION' | 'STAY';
    team: Pokemon[];
  } | null>(null);
  const [originGeneEvent, setOriginGeneEvent] = useState<{
    data: OriginGeneEventData;
    nextStage: StageId | 'CHAMPION' | 'STAY';
    team: Pokemon[];
  } | null>(null);
  const [forcesEvent, setForcesEvent] = useState<{
    team: Pokemon[];
    nextStage: StageId | 'CHAMPION' | 'STAY';
  } | null>(null);
  const [eternatusEvent, setEternatusEvent] = useState<{
    data: EternatusEventData;
    nextStage: StageId | 'CHAMPION' | 'STAY';
    team: Pokemon[];
  } | null>(null);
  const [keldeoEvent, setKeldeoEvent] = useState<{
    data: KeldeoEventData;
    nextStage: StageId | 'CHAMPION' | 'STAY';
    team: Pokemon[];
  } | null>(null);
  const [battleBondEvent, setBattleBondEvent] = useState<{
    data: BattleBondAwakeningData;
    baseTeam: Pokemon[];
    nextGroup: ReturnType<typeof createRandomLegendaryGroup>;
    isRecruit?: boolean;
  } | null>(null);
  const [kalosSemifinalOpen, setKalosSemifinalOpen] = useState(false);

  const triggerBirdMewEventIfReady = useCallback(
    (
      team: Pokemon[],
      nextStage: StageId | 'CHAMPION' | 'STAY',
      forceReplay = false
    ): boolean => {
      if (!forceReplay && snapRef.current.birdMewEventDone) return false;
      if (!hasAllLegendaryBirds(team)) return false;
      const hasMew = team.some((m) => getCanonicalSpeciesId(m.id) === MEW_ID);
      const hasMewtwo = team.some((m) => getCanonicalSpeciesId(m.id) === 150);
      if (!forceReplay && hasMew && hasMewtwo) return false;

      const birdById = new Map<number, Pokemon>();
      let existingMew: Pokemon | null = null;
      let existingMewtwo: Pokemon | null = null;

      for (const m of team) {
        const cid = getCanonicalSpeciesId(m.id);
        if ((BIRD_TRIO_IDS as readonly number[]).includes(cid) && !birdById.has(cid)) {
          birdById.set(cid, m);
        } else if (cid === MEW_ID && !existingMew) {
          existingMew = m;
        } else if (cid === 150 && !existingMewtwo) {
          existingMewtwo = m;
        }
      }

      if (birdById.size < 3) return false;

      const birds: Pokemon[] = [
        birdById.get(144)!,
        birdById.get(146)!,
        birdById.get(145)!,
      ];
      const mewMon = existingMew ?? rollShiny(createMew());
      const mewtwoMon = existingMewtwo ?? rollShiny(createMewtwo());

      snapRef.current.birdMewEventDone = true;
      syncUi();
      setOriginGeneEvent({
        data: {
          birds,
          mew: mewMon,
          mewtwo: mewtwoMon,
        },
        nextStage,
        team: [...team],
      });
      return true;
    },
    [syncUi]
  );

  const triggerArceusCreationIfReady = useCallback(
    (
      team: Pokemon[],
      nextStage: StageId | 'CHAMPION' | 'STAY',
      forceReplay = false
    ): boolean => {
      if (!forceReplay && snapRef.current.arceusEventDone) return false;
      const hasArceus = team.some((m) => m.id === 493);
      if (!forceReplay && hasArceus) return false;

      const trioByCanonical = new Map<number, Pokemon>();
      for (const m of team) {
        const cid = getCanonicalSpeciesId(m.id);
        if (
          (CREATION_TRIO_IDS as readonly number[]).includes(cid) &&
          !trioByCanonical.has(cid)
        ) {
          trioByCanonical.set(cid, m);
        }
      }
      if (trioByCanonical.size < 2) return false;

      const missingId = CREATION_TRIO_IDS.find((id) => !trioByCanonical.has(id));
      let existingTrio: Pokemon[];
      let addedThird: Pokemon;
      if (missingId !== undefined) {
        existingTrio = Array.from(trioByCanonical.values());
        addedThird = rollShiny(HIGH_LEGENDARY_FACTORIES[missingId]());
      } else {
        const allThree = Array.from(trioByCanonical.values());
        existingTrio = allThree.slice(0, 2);
        addedThird = allThree[2];
      }

      const usedTrioSet = new Set<Pokemon>(Array.from(trioByCanonical.values()));
      const removedOthers = team.filter((m) => !usedTrioSet.has(m));
      const arceusMon = rollShiny(createArceus());
      const originTrio = [...existingTrio, addedThird].map((m) =>
        transformToOriginForm(m)
      );
      const finalTeam = [...originTrio, arceusMon];

      snapRef.current.arceusEventDone = true;
      snapRef.current.pt = finalTeam;
      snapRef.current.pi = 0;
      syncUi();

      setArceusEvent({
        data: {
          existingTrio,
          addedThird,
          originTrio,
          removedOthers,
          arceus: arceusMon,
        },
        nextStage,
        finalTeam,
      });
      return true;
    },
    [syncUi]
  );

  const triggerJohtoTowerIfReady = useCallback(
    (
      team: Pokemon[],
      nextStage: StageId | 'CHAMPION' | 'STAY',
      forceReplay = false
    ): boolean => {
      if (!forceReplay && snapRef.current.johtoTowerEventDone) return false;
      if (!hasAllJohtoBeasts(team)) return false;
      const hasHoOh = team.some((m) => getCanonicalSpeciesId(m.id) === 250);
      const hasLugia = team.some((m) => getCanonicalSpeciesId(m.id) === 249);
      if (!forceReplay && hasHoOh && hasLugia) return false;

      const { data } = buildJohtoTowerParty(team);
      snapRef.current.johtoTowerEventDone = true;
      syncUi();

      setJohtoEvent({
        data,
        nextStage,
        team: [...team],
      });
      return true;
    },
    [syncUi]
  );

  const triggerForcesAwakeningIfReady = useCallback(
    (team: Pokemon[], nextStage: StageId | 'CHAMPION' | 'STAY'): boolean => {
      if (!hasForcesIncarnateTrio(team)) return false;
      setForcesEvent({
        team: [...team],
        nextStage,
      });
      return true;
    },
    []
  );

  const triggerEternatusEventIfReady = useCallback(
    (
      team: Pokemon[],
      nextStage: StageId | 'CHAMPION' | 'STAY',
      forceReplay = false
    ): boolean => {
      if (!forceReplay && snapRef.current.eternatusEventDone) return false;
      if (!hasZacianZamazentaSynergy(team)) return false;
      if (!forceReplay && team.some((m) => getCanonicalSpeciesId(m.id) === ETERNATUS_ID)) return false;
      const zacian = team.find((m) => getCanonicalSpeciesId(m.id) === 888);
      const zamazenta = team.find((m) => getCanonicalSpeciesId(m.id) === 889);
      if (!zacian || !zamazenta) return false;

      const eternatus = rollShiny(createEternatus());
      snapRef.current.eternatusEventDone = true;
      syncUi();
      setEternatusEvent({
        data: { zacian, zamazenta, eternatus },
        nextStage,
        team: [...team],
      });
      return true;
    },
    [syncUi]
  );

  const triggerKeldeoEventIfReady = useCallback(
    (
      team: Pokemon[],
      nextStage: StageId | 'CHAMPION' | 'STAY',
      forceReplay = false
    ): boolean => {
      if (!forceReplay && snapRef.current.keldeoEventDone) return false;
      if (!hasSwordsOfJusticeSynergy(team)) return false;
      if (!forceReplay && team.some((m) => getCanonicalSpeciesId(m.id) === KELDEO_ID)) return false;
      const cobalion = team.find((m) => getCanonicalSpeciesId(m.id) === 638);
      const terrakion = team.find((m) => getCanonicalSpeciesId(m.id) === 639);
      const virizion = team.find((m) => getCanonicalSpeciesId(m.id) === 640);
      if (!cobalion || !terrakion || !virizion) return false;

      const keldeo = rollShiny(createKeldeo());
      snapRef.current.keldeoEventDone = true;
      syncUi();
      setKeldeoEvent({
        data: { cobalion, terrakion, virizion, keldeo },
        nextStage,
        team: [...team],
      });
      return true;
    },
    [syncUi]
  );
  const [saveSlots, setSaveSlots] = useState<SaveSlotMap>(() => loadAllSaveSlots());
  const [cloudSlots, setCloudSlots] = useState<SaveSlotMap>({});
  const [localSlots, setLocalSlots] = useState<SaveSlotMap>(() => loadAllSaveSlots());
  const [multiSaveSlots, setMultiSaveSlots] = useState<MultiSaveSlotMap>(() =>
    loadAllMultiSaveSlots()
  );
  const [cloudMultiSlots, setCloudMultiSlots] = useState<MultiSaveSlotMap>({});
  const [localMultiSlots, setLocalMultiSlots] = useState<MultiSaveSlotMap>(() =>
    loadAllMultiSaveSlots()
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [startModalOpen, setStartModalOpen] = useState(true);
  const [startModalCancelable, setStartModalCancelable] = useState(false);
  const firebaseUserRef = useRef<User | null>(null);
  const startModalOpenRef = useRef(true);
  const autoResumedUidRef = useRef<string | null>(null);
  const hasSavedGame = hasAnySavedSlot(saveSlots);
  const [saveModal, setSaveModal] = useState<{
    mode: 'boot' | 'save' | 'load' | 'reset';
  } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<SaveSlotId | null>(null);

  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);

  useEffect(() => {
    startModalOpenRef.current = startModalOpen;
  }, [startModalOpen]);

  // Multi Real Battle (2P) state
  const [appMode, setAppMode] = useState<'SINGLE' | 'MULTI_SETUP' | 'MULTI_BATTLE'>('SINGLE');
  const [multiSetupKey, setMultiSetupKey] = useState(0);
  const [multiBattleKey, setMultiBattleKey] = useState(0);
  const [multiInitPhase, setMultiInitPhase] = useState<MultiPhase>('CHAR_P1');
  const [multiP1, setMultiP1] = useState<MultiPlayerSetup | undefined>(undefined);
  const [multiP2, setMultiP2] = useState<MultiPlayerSetup | undefined>(undefined);
  const [multiSavedInit, setMultiSavedInit] = useState<MultiSavedGameData | null>(null);

  const encounterRef = useRef<LegendaryDraftState | null>(null);
  const legendaryDraftRef = useRef<LegendaryDraftState | null>(null);
  const reviveResolverRef = useRef<((indices: number[]) => void) | null>(null);
  const stageWonRef = useRef(false);
  const seenLowGroupsRef = useRef<number[]>([]);
  const seenHighGroupsRef = useRef<number[]>([]);
  const logsRef = useRef<string[]>([]);
  const dialogueRef = useRef<string>('');

  // Visual animation states
  const [arenaQuake, setArenaQuake] = useState(false);
  const [hideEnemyHud, setHideEnemyHud] = useState(true);
  const [hidePlayerHud, setHidePlayerHud] = useState(true);
  const [playerAnimClass, setPlayerAnimClass] = useState('fnt');
  const [enemyAnimClass, setEnemyAnimClass] = useState('fnt');
  const [playerOverrideMon, setPlayerOverrideMon] = useState<Pokemon | null>(null);
  const [enemyOverrideMon, setEnemyOverrideMon] = useState<Pokemon | null>(null);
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
  const [berserkEyeActive, setBerserkEyeActive] = useState(false);
  const [berserkEyePulseKey, setBerserkEyePulseKey] = useState(0);
  const berserkEyeTimerRef = useRef<number | null>(null);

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

  // Cancellation token for async battle sequences
  const sessionRef = useRef(0);

  const pMon = () => snapRef.current.pt[snapRef.current.pi];
  const eMon = () => snapRef.current.et[snapRef.current.ei];
  const getSpeed = (m: Pokemon, o?: Pokemon | null) =>
    getEffectiveSpeed(m, snapRef.current.w, o);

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

  const saveCurrentGameToSlot = useCallback(
    (slot: SaveSlotId, pendingDraftOverride?: LegendaryDraftState | null) => {
      const currentSnap = snapRef.current;
      const wonChampion =
        currentSnap.over &&
        currentSnap.stage === 'LYSANDRE' &&
        currentSnap.pt.some((m) => m.hp > 0);
      if (currentSnap.over && !wonChampion) return false;

      const pendingDraft =
        pendingDraftOverride !== undefined
          ? pendingDraftOverride
          : encounterRef.current ?? legendaryDraftRef.current;

      const payload: SavedGameData = JSON.parse(
        JSON.stringify({
          version: 1,
          slot,
          savedAt: Date.now(),
          snap: {
            ...currentSnap,
            busy: false,
            gArm: false,
          },
          dialogue: dialogueRef.current,
          logs: logsRef.current.slice(-80),
          seenLowGroups: seenLowGroupsRef.current,
          seenHighGroups: seenHighGroupsRef.current,
          pendingDraft,
        })
      );

      const user = firebaseUserRef.current;
      if (user) {
        setCloudSlots((prev) => {
          const next = { ...prev, [slot]: payload };
          setSaveSlots(next);
          return next;
        });
        void writeSaveSlotToFirestore(user.uid, slot, payload).catch((err) => {
          setAuthError(
            err instanceof Error
              ? `클라우드 저장 동기화 오류: ${err.message}`
              : '클라우드 저장 중 오류가 발생했습니다.'
          );
        });
        return true;
      }

      const ok = writeSaveSlot(slot, payload);
      if (ok) {
        const nextLocal = loadAllSaveSlots();
        setLocalSlots(nextLocal);
        setSaveSlots(nextLocal);
      }
      return ok;
    },
    []
  );

  const say = useCallback(
    async (msg: string, delay = 800, sid?: number) => {
      if (sid !== undefined && sid !== sessionRef.current) return;
      updateDialogue(msg);
      addLog(msg);
      const isCharacterSpeech =
        /[:：]\s*["'“]|[(（](?:그린|레드|코르니|승태|난천|성호|쿠쿠이|N|비주기|플라드리)\s*[:：]/.test(msg);
      const effectiveDelay = isCharacterSpeech ? Math.max(delay, 3200) : delay;
      await wait(effectiveDelay);
    },
    [addLog, updateDialogue]
  );

  const triggerBerserkEyePulse = useCallback(() => {
    if (berserkEyeTimerRef.current !== null) {
      window.clearTimeout(berserkEyeTimerRef.current);
    }
    battleSound.berserkEyeFlash();
    setBerserkEyePulseKey((k) => k + 1);
    setBerserkEyeActive(true);
    berserkEyeTimerRef.current = window.setTimeout(() => {
      setBerserkEyeActive(false);
      berserkEyeTimerRef.current = null;
    }, scaleMs(1750));
  }, []);

  const triggerQuake = useCallback(() => {
    setArenaQuake(false);
    requestAnimationFrame(() => {
      setArenaQuake(true);
      setTimeout(() => setArenaQuake(false), scaleMs(460));
    });
  }, []);

  const ballBurst = useCallback((isPlayer: boolean, col = '#fff') => {
    const ov = fxOverlayRef.current;
    const arenaEl = arenaRef.current;
    const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
    if (ov && arenaEl && wrap) {
      const { x, y } = getElementCenter(arenaEl, wrap);
      ov.innerHTML = `<div class="fx-rng" style="left:${x}px;top:${y}px;border-color:${col}"></div><div class="fx-fl" style="background:rgba(255,255,255,.35)"></div>`;
    }
    if (isPlayer) {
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

  const playShinyEntryFx = useCallback(async (isPlayer: boolean, mon: Pokemon, sid: number) => {
    if (!mon?.shiny || sid !== sessionRef.current) return;
    battleSound.shinySparkle();
    const arenaEl = arenaRef.current;
    const cv = fxCanvasRef.current;
    const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
    if (arenaEl && cv && wrap) {
      const center = getElementCenter(arenaEl, wrap);
      await runShinySparkleFx(arenaEl, cv, center);
    } else {
      await wait(550);
    }
  }, []);

  const playLunarNightmareEntry = useCallback(
    async (mon: Pokemon, isPlayerSide: boolean, sid: number) => {
      if (!mon || mon.hp <= 0 || sid !== sessionRef.current) return;
      const team = isPlayerSide ? snapRef.current.pt : snapRef.current.et;
      if (!hasDarkraiCresseliaSynergy(team)) return;
      const kind = isCresseliaMon(mon)
        ? 'CRESSELIA'
        : isDarkraiMon(mon)
          ? 'DARKRAI'
          : null;
      if (!kind) return;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isPlayerSide ? playerWrapRef.current : enemyWrapRef.current;
      battleSound.playLunarNightmareEntry(kind);
      if (arenaEl && cv && wrap) {
        await runLunarNightmareEntryFx(arenaEl, cv, wrap, kind, isPlayerSide);
      } else {
        await wait(520);
      }
    },
    []
  );

  const applyRegiSynergyOnEntry = useCallback(
    async (mon: Pokemon, team: Pokemon[], sid: number, isPlayer = true) => {
      if (sid !== sessionRef.current || snapRef.current.over || !mon || mon.hp <= 0 || mon.regiSynergyApplied) {
        return;
      }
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
        await say(`레지기가스의 기운으로 ${mon.nm}의 모든 능력치가 올랐다!`, 750, sid);
        if (fullRegi && sid === sessionRef.current) {
          if (isPlayer) snapRef.current.pRegiResonance = true;
          else snapRef.current.eRegiResonance = true;
          syncUi();
        }
      } else if (cid === REGIGIGAS_ID && fullRegi) {
        mon.regiSynergyApplied = true;
        mon.stg.atk = Math.min(6, mon.stg.atk + 3);
        mon.stg.def = Math.min(6, mon.stg.def + 3);
        battleSound.statStage(true, true);
        syncUi();
        await say(
          '고대의 기운이 공명하며 레지시리즈가 모두 모여 레지기가스의 공격과 방어가 3단계 올랐다!',
          800,
          sid
        );
        if (sid === sessionRef.current) {
          if (isPlayer) snapRef.current.pRegiResonance = true;
          else snapRef.current.eRegiResonance = true;
          syncUi();
        }
      }
    },
    [say, syncUi]
  );

  const applyRuinousSynergyOnEntry = useCallback(
    async (mon: Pokemon, team: Pokemon[], sid: number) => {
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
      if (isRuinousMon(mon) && hasAllRuinousQuartet(team)) {
        mon.ruinousSynergyApplied = true;
        mon.stg.atk = Math.min(6, mon.stg.atk + 1);
        mon.stg.spa = Math.min(6, mon.stg.spa + 1);
        battleSound.statStage(true, true);
        syncUi();
        await say(`재앙의 파편이 공명하며 ${mon.nm}의 공격과 특수공격이 1단계씩 올랐다!`, 750, sid);
      }
    },
    [say, syncUi]
  );

  const playEvoFx = useCallback(
    async (
      isPlayer: boolean,
      col1: string,
      col2: string,
      onTransform: () => void,
      sid: number,
      sfxKind: GimmickSfxKind = 'MEGA'
    ) => {
      if (sid !== sessionRef.current) return;
      const ov = fxOverlayRef.current;
      const arenaEl = arenaRef.current;
      const cv = fxCanvasRef.current;
      const wrap = isPlayer ? playerWrapRef.current : enemyWrapRef.current;
      const monId = isPlayer ? pMon().id : eMon().id;
      battleSound.playGimmickSfx(sfxKind, monId);

      const animCls = sfxKind === 'MEGA' ? 'a-mega-ev' : 'a-ev';
      if (isPlayer) setPlayerAnimClass(animCls);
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
              battleSound.playMegaSpeciesCry(isPlayer ? pMon().id : eMon().id);
            }
            triggerQuake();
          },
          () => sid !== sessionRef.current,
          { isPlayer, targetEl: wrap }
        );
      } else {
        await wait(560);
        if (sid !== sessionRef.current) return;
        onTransform();
        if (sfxKind === 'MEGA') {
          battleSound.playMegaSpeciesCry(isPlayer ? pMon().id : eMon().id);
        }
        triggerQuake();
        await wait(700);
      }

      if (sid !== sessionRef.current) return;
      if (isPlayer) setPlayerAnimClass('');
      else setEnemyAnimClass('');
      if (ov) ov.innerHTML = '';
    },
    [triggerQuake]
  );

  const triggerHeroPairSynergyOnEntry = useCallback(
    async (entering: Pokemon, team: Pokemon[], isPlayer: boolean, sid: number) => {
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
          `${isPlayer ? '' : '상대 '}자시안과 자마젠타의 영웅 공명으로 녹슨${isZacian ? '검' : '방패'}이 눈부시게 빛난다!`,
          700,
          sid
        );
        if (sid !== sessionRef.current) return;
        await playEvoFx(
          isPlayer,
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
    [playEvoFx, say, syncUi]
  );

  // Ambient particles & Berserk Zygarde movement sparkle loop
  useEffect(() => {
    if (appMode !== 'SINGLE') return;
    const cv = snowCanvasRef.current;
    if (!cv) return;
    return startAmbientParticles(
      cv,
      () => ({
        stage: snapRef.current.stage,
        weather: snapRef.current.w,
        terrain: snapRef.current.terrain,
      }),
      () => {
        const cur = snapRef.current;
        const activeE = cur.et[cur.ei];
        if (
          cur.over ||
          cur.stage !== 'LYSANDRE' ||
          !activeE ||
          !activeE.berserkZygarde ||
          activeE.hp <= 0
        ) {
          return null;
        }
        const arenaEl = arenaRef.current;
        const wrapEl = enemyWrapRef.current;
        if (!arenaEl || !wrapEl) return null;
        const spriteEl = wrapEl.querySelector('img') ?? wrapEl;
        const ar = arenaEl.getBoundingClientRect();
        const ir = spriteEl.getBoundingClientRect();
        if (ir.width <= 0 || ir.height <= 0) return null;
        return {
          active: true,
          x: ir.left - ar.left,
          y: ir.top - ar.top,
          w: ir.width,
          h: ir.height,
          perfect: Boolean(activeE.berserkPerfect),
        };
      }
    );
  }, [appMode]);

  // Periodic high-pitched Mew companion cry when a Legendary Bird is active with full Bird trio
  useEffect(() => {
    if (appMode !== 'SINGLE' || intro.show || snap.over || muted) return;
    const pActive = snap.pt[snap.pi];
    const eActive = snap.et[snap.ei];
    const pHasMew = Boolean(pActive && pActive.hp > 0 && isLegendaryBird(pActive) && hasAllLegendaryBirds(snap.pt));
    const eHasMew = Boolean(eActive && eActive.hp > 0 && isLegendaryBird(eActive) && hasAllLegendaryBirds(snap.et));
    if (!pHasMew && !eHasMew) return;
    const timer = window.setInterval(() => {
      const cur = snapRef.current;
      if (cur.over || cur.busy) return;
      const pCur = cur.pt[cur.pi];
      const eCur = cur.et[cur.ei];
      if (
        (pCur && pCur.hp > 0 && isLegendaryBird(pCur) && hasAllLegendaryBirds(cur.pt)) ||
        (eCur && eCur.hp > 0 && isLegendaryBird(eCur) && hasAllLegendaryBirds(cur.et))
      ) {
        battleSound.mewHighCry(true);
      }
    }, 4200);
    return () => window.clearInterval(timer);
  }, [appMode, intro.show, muted, snap.ei, snap.et, snap.over, snap.pi, snap.pt]);

  const playIntro = useCallback(
    async (stage: StageId, sid: number) => {
      const meta = STAGES[stage];
      battleSound.playBgm(stage);
      if (stage === 'KUKUI') {
        battleSound.kukuiIntro();
      }
      setMenuView('MAIN');
      setHideEnemyHud(true);
      setHidePlayerHud(true);
      setEnemyAnimClass('fnt');
      setPlayerAnimClass('fnt');
      setIntro({ show: true, open: false, flashGo: false, barPhase: 'idle' });

      const chalMsg =
        stage === 'SAWYER'
          ? '칼로스리그 준결승! 지우개굴닌자와 승태의 대결이 시작된다!'
          : `${josa(meta.trainerName, '이', '가')} 승부를 걸어왔다!`;
      updateDialogue(chalMsg);
      addLog(chalMsg);

      await wait(120);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, flashGo: true }));

      await wait(500);
      if (sid !== sessionRef.current) return;
      if (stage === 'SAWYER') {
        battleSound.playGimmickSfx('BOND', 10117);
      }
      setIntro((prev) => ({ ...prev, barPhase: 'in' }));

      await wait(3450);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, barPhase: 'out' }));

      await wait(240);
      if (sid !== sessionRef.current) return;
      setIntro((prev) => ({ ...prev, open: true }));

      await wait(480);
      if (sid !== sessionRef.current) return;

      setHideEnemyHud(false);
      ballBurst(false, '#ef4444');
      await say(
        `${josa(meta.trainerName, '은', '는')} ${josa(meta.leadName, '을', '를')} 내보냈다!`,
        650,
        sid
      );
      if (sid !== sessionRef.current) return;
      if (eMon().shiny) {
        await playShinyEntryFx(false, eMon(), sid);
        if (sid !== sessionRef.current) return;
      }
      await playLunarNightmareEntry(eMon(), false, sid);
      if (sid !== sessionRef.current) return;

      await applyRegiSynergyOnEntry(eMon(), snapRef.current.et, sid, false);
      if (sid !== sessionRef.current) return;
      await applyRuinousSynergyOnEntry(eMon(), snapRef.current.et, sid);
      if (sid !== sessionRef.current) return;
      await triggerHeroPairSynergyOnEntry(eMon(), snapRef.current.et, false, sid);
      if (sid !== sessionRef.current) return;
      await triggerEntryAbility(eMon(), null, snapRef.current.et, sid);
      if (sid !== sessionRef.current) return;

      setHidePlayerHud(false);
      ballBurst(true, '#38bdf8');
      await say(`가랏! ${pMon().nm}!`, 600, sid);
      if (sid !== sessionRef.current) return;
      if (pMon().shiny) {
        await playShinyEntryFx(true, pMon(), sid);
        if (sid !== sessionRef.current) return;
      }
      await playLunarNightmareEntry(pMon(), true, sid);
      if (sid !== sessionRef.current) return;
      await applyRegiSynergyOnEntry(pMon(), snapRef.current.pt, sid, true);
      if (sid !== sessionRef.current) return;
      await applyRuinousSynergyOnEntry(pMon(), snapRef.current.pt, sid);
      if (sid !== sessionRef.current) return;
      await triggerHeroPairSynergyOnEntry(pMon(), snapRef.current.pt, true, sid);
      if (sid !== sessionRef.current) return;
      if (isLegendaryBird(pMon()) && hasAllLegendaryBirds(snapRef.current.pt)) {
        battleSound.mewHighCry(false);
      }
      await triggerEntryAbility(pMon(), eMon(), snapRef.current.pt, sid);
      if (sid !== sessionRef.current) return;

      if (stage === 'SAWYER') {
        for (const ally of snapRef.current.pt) {
          if (!ally.ashCallBuff) {
            ally.ashCallBuff = true;
            ally.bonusHp = (ally.bonusHp ?? 0) + 100;
            ally.maxHp += 100;
            ally.hp += 100;
            ally.stg.def = Math.min(6, ally.stg.def + 2);
            ally.stg.spd = Math.min(6, ally.stg.spd + 2);
          }
        }
        battleSound.powerUp();
        battleSound.statStage(true, true);
        syncUi();
        await say(
          '✨ 파이어로, 피카츄, 개굴닌자는 지우의 부름을 받았다! (체력 +100 · 방어·특방 2랭크업!)',
          1400,
          sid
        );
        if (sid !== sessionRef.current) return;
      }

      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      snapRef.current.busy = false;
      syncUi();
      updateDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    },
    [addLog, applyRegiSynergyOnEntry, applyRuinousSynergyOnEntry, ballBurst, playShinyEntryFx, say, syncUi, triggerHeroPairSynergyOnEntry, updateDialogue]
  );

  const launchStage = useCallback(
    async (
      stage: StageId,
      options: {
        clearLog?: boolean;
        announceReset?: boolean;
        preserveTeam?: boolean;
        overrideTeam?: Pokemon[];
        arceusEventDone?: boolean;
        birdMewEventDone?: boolean;
        johtoTowerEventDone?: boolean;
        eternatusEventDone?: boolean;
        keldeoEventDone?: boolean;
        preSawyerTeam?: Pokemon[];
        sawyerEventDone?: boolean;
        sawyerSceptileEventDone?: boolean;
      } = {}
    ) => {
      const {
        clearLog = false,
        announceReset = false,
        preserveTeam = false,
        overrideTeam,
        arceusEventDone,
        birdMewEventDone,
        johtoTowerEventDone,
        eternatusEventDone,
        keldeoEventDone,
        preSawyerTeam,
        sawyerEventDone,
        sawyerSceptileEventDone,
      } = options;
      const sid = ++sessionRef.current;
      encounterRef.current = null;
      legendaryDraftRef.current = null;
      stageWonRef.current = false;
      if (reviveResolverRef.current) {
        reviveResolverRef.current([]);
        reviveResolverRef.current = null;
      }
      setRevivePrompt(null);
      setFusionModal(false);
      setMewtwoMegaModal(false);
      setPlateModal(false);
      setSynergyModalOpen(false);
      setEditModalOpen(false);
      setMenuModalOpen(false);
      setTrainerSelectModalOpen(false);
      setTeamBuilderOpen(false);
      setSubLegendaryShop(null);
      setArceusEvent(null);
      setJohtoEvent(null);
      setOriginGeneEvent(null);
      setForcesEvent(null);
      setEternatusEvent(null);
      setKeldeoEvent(null);
      setKalosSemifinalOpen(false);
      setEncounterDraft(null);
      setLegendaryDraft(null);
      setSaveModal(null);
      battleSound.playBgm(stage);
      if (clearLog) {
        logsRef.current = [];
        setLogs([]);
        seenLowGroupsRef.current = [];
        seenHighGroupsRef.current = [];
      }
      const nextTeam = overrideTeam
        ? overrideTeam
        : preserveTeam
          ? snapRef.current.pt
          : undefined;
      if (announceReset) {
        const count = nextTeam?.length ?? 6;
        await say(`내 포켓몬 ${count}마리의 체력과 기믹이 모두 초기화되었다!`, 850, sid);
        if (sid !== sessionRef.current) return;
      }
      if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';
      setBerserkEyeActive(false);
      setPlayerOverrideMon(null);
      setEnemyOverrideMon(null);
      setRegiAssist(null);
      setWishTrioAssist(null);
      setWeatherTrioRayquaza(null);
      setLunarNightmareAssist(null);
      setMewAttackSide(null);
      const carryStars =
        preserveTeam || overrideTeam ? (snapRef.current.wishingStars ?? 0) : 0;
      const carryArceusDone =
        arceusEventDone !== undefined
          ? arceusEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.arceusEventDone)
            : false;
      const carryBirdMewDone =
        birdMewEventDone !== undefined
          ? birdMewEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.birdMewEventDone)
            : false;
      const carryJohtoDone =
        johtoTowerEventDone !== undefined
          ? johtoTowerEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.johtoTowerEventDone)
            : false;
      const carryEternatusDone =
        eternatusEventDone !== undefined
          ? eternatusEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.eternatusEventDone)
            : false;
      const carryKeldeoDone =
        keldeoEventDone !== undefined
          ? keldeoEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.keldeoEventDone)
            : false;
      const carrySawyerDone =
        sawyerEventDone !== undefined
          ? sawyerEventDone
          : preserveTeam || overrideTeam
            ? Boolean(snapRef.current.sawyerEventDone)
            : false;
      const carryPreSawyerTeam =
        preSawyerTeam !== undefined
          ? preSawyerTeam
          : stage === 'SAWYER' && (preserveTeam || overrideTeam)
            ? snapRef.current.preSawyerTeam
            : undefined;
      const carrySawyerSceptileDone =
        sawyerSceptileEventDone !== undefined
          ? sawyerSceptileEventDone
          : false;
      const resolvedNextTeam =
        stage === 'SAWYER' && !overrideTeam && carryPreSawyerTeam
          ? createSawyerBattlePlayerTeam(carryPreSawyerTeam)
          : nextTeam;
      snapRef.current = createInitialSnapshot(
        stage,
        resolvedNextTeam,
        carryStars,
        carryArceusDone,
        carryBirdMewDone,
        carryPreSawyerTeam,
        carrySawyerDone,
        carrySawyerSceptileDone,
        carryJohtoDone,
        false,
        carryEternatusDone,
        carryKeldeoDone
      );
      syncUi();
      await playIntro(stage, sid);
      if (sid === sessionRef.current) {
        if (!triggerBirdMewEventIfReady(snapRef.current.pt, 'STAY')) {
          if (!triggerEternatusEventIfReady(snapRef.current.pt, 'STAY')) {
            triggerKeldeoEventIfReady(snapRef.current.pt, 'STAY');
          }
        }
      }
    },
    [playIntro, say, syncUi, triggerBirdMewEventIfReady, triggerEternatusEventIfReady, triggerKeldeoEventIfReady]
  );

  const restoreSavedGame = useCallback(
    (saved: SavedGameData) => {
      sessionRef.current++;
      if (reviveResolverRef.current) {
        reviveResolverRef.current([]);
        reviveResolverRef.current = null;
      }
      if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';

      const restoredSnap: BattleSnapshot = JSON.parse(JSON.stringify(saved.snap));
      restoredSnap.busy = false;
      restoredSnap.gArm = false;
      restoredSnap.pScr = restoredSnap.pScr || { ls: 0, rf: 0 };
      restoredSnap.eScr = restoredSnap.eScr || { ls: 0, rf: 0 };
      restoredSnap.terrain = restoredSnap.terrain ?? null;
      restoredSnap.arenaBgOverride = restoredSnap.arenaBgOverride ?? null;
      restoredSnap.pSr = Boolean(restoredSnap.pSr);
      restoredSnap.eSr = Boolean(restoredSnap.eSr);
      restoredSnap.pLatiSigCount = restoredSnap.pLatiSigCount ?? 0;
      restoredSnap.eLatiSigCount = restoredSnap.eLatiSigCount ?? 0;
      restoredSnap.wishingStars = restoredSnap.wishingStars ?? 0;
      const rawBag = restoredSnap.bag as
        | { mr?: number; fr?: number; fh?: number; hp?: number }
        | undefined;
      restoredSnap.bag = {
        mr: typeof rawBag?.mr === 'number' ? rawBag.mr : 1,
        fr:
          typeof rawBag?.fr === 'number'
            ? rawBag.fr
            : typeof rawBag?.hp === 'number'
              ? rawBag.hp
              : 2,
        fh: typeof rawBag?.fh === 'number' ? rawBag.fh : 2,
      };
      restoredSnap.sawyerEventDone = Boolean(restoredSnap.sawyerEventDone);
      restoredSnap.sawyerSceptileEventDone = Boolean(restoredSnap.sawyerSceptileEventDone);
      restoredSnap.lysandreZygardeSummoned = Boolean(restoredSnap.lysandreZygardeSummoned);
      restoredSnap.pRegiResonance = Boolean(
        restoredSnap.pRegiResonance ||
          (hasFullRegiParty(restoredSnap.pt) &&
            restoredSnap.pt[restoredSnap.pi]?.regiSynergyApplied)
      );
      restoredSnap.eRegiResonance = Boolean(
        restoredSnap.eRegiResonance ||
          (hasFullRegiParty(restoredSnap.et) &&
            restoredSnap.et[restoredSnap.ei]?.regiSynergyApplied)
      );
      restoredSnap.pWishTrioUsed = Boolean(restoredSnap.pWishTrioUsed);
      restoredSnap.eWishTrioUsed = Boolean(restoredSnap.eWishTrioUsed);
      restoredSnap.pJohtoReviveUsed = Boolean(restoredSnap.pJohtoReviveUsed);
      restoredSnap.eJohtoReviveUsed = Boolean(restoredSnap.eJohtoReviveUsed);
      restoredSnap.playerReviveLocked = Boolean(restoredSnap.playerReviveLocked);
      restoredSnap.arceusPlateClaimed = Boolean(
        restoredSnap.arceusPlateClaimed ||
          (restoredSnap.gUsed && restoredSnap.gLbl?.startsWith('멀티타입'))
      );
      restoredSnap.arceusEventDone = Boolean(
        restoredSnap.arceusEventDone ||
          (restoredSnap.pt.some((m) => m.id === 493) &&
            restoredSnap.pt.some(
              (m) => m.id === 10245 || m.id === 10246 || m.id === 10007
            ))
      );
      restoredSnap.birdMewEventDone = Boolean(
        restoredSnap.birdMewEventDone ||
          (hasAllLegendaryBirds(restoredSnap.pt) &&
            restoredSnap.pt.some((m) => m.id === MEW_ID) &&
            restoredSnap.pt.some((m) => getCanonicalSpeciesId(m.id) === 150))
      );
      restoredSnap.johtoTowerEventDone = Boolean(
        restoredSnap.johtoTowerEventDone || hasJohtoTowerSynergy(restoredSnap.pt)
      );
      restoredSnap.eternatusEventDone = Boolean(
        restoredSnap.eternatusEventDone ||
          restoredSnap.pt.some((m) => getCanonicalSpeciesId(m.id) === ETERNATUS_ID)
      );
      restoredSnap.keldeoEventDone = Boolean(
        restoredSnap.keldeoEventDone ||
          (hasSwordsOfJusticeSynergy(restoredSnap.pt) &&
            restoredSnap.pt.some((m) => getCanonicalSpeciesId(m.id) === KELDEO_ID))
      );
      const normalizeMoves = (m: Pokemon) => {
        m.mv.forEach((mv) => {
          if (mv.name === '얼다세계') mv.name = '얼어붙은 세계';
        });
        if (m.formLabel === '전용기 2회 공명 메가진화') {
          m.formLabel = '전용기 3회 공명 메가진화';
        }
        if (m.fusedPartner) normalizeMoves(m.fusedPartner);
      };
      restoredSnap.pt.forEach((mon) => {
        normalizeMoves(mon);
        if (mon.id === 150 && !mon.mMX && !mon.mMY && mon.gk === 'TERA') {
          mon.gk = 'MEWTWO_MEGA';
          mon.formLabel = '유전자 포켓몬 · 메가진화 X · Y 선택';
        }
        if ((mon.gk as unknown as string) === 'ZYGARDE100') {
          mon.gk = 0;
          mon.swarmChange = true;
        }
        if (
          (mon.gk as unknown as string) === 'MLATIAS' ||
          (mon.gk as unknown as string) === 'MLATIOS'
        ) {
          mon.gk = 0;
          mon.formLabel = '전용기 3회 공명 메가진화';
        }
      });
      restoredSnap.et.forEach(normalizeMoves);
      if (restoredSnap.preSawyerTeam) {
        restoredSnap.preSawyerTeam.forEach(normalizeMoves);
      }
      syncRuinousPartyBonus(restoredSnap.pt);
      syncRuinousPartyBonus(restoredSnap.et);
      syncLegendarySynergyHpBonus(restoredSnap.pt);
      syncLegendarySynergyHpBonus(restoredSnap.et);
      if (saved.pendingDraft?.group?.mons) {
        saved.pendingDraft.group.mons.forEach(normalizeMoves);
      }
      const activePRaw = restoredSnap.pt[restoredSnap.pi];
      if (!restoredSnap.over && (!activePRaw || activePRaw.hp <= 0)) {
        if (!restoredSnap.pt.some((m) => m.hp > 0)) {
          restoredSnap.over = true;
        } else {
          restoredSnap.fs = true;
        }
      }
      snapRef.current = restoredSnap;
      setSnap(restoredSnap);
      setFusionModal(false);
      setMewtwoMegaModal(false);
      setPlateModal(false);

      seenLowGroupsRef.current = [...(saved.seenLowGroups || [])];
      seenHighGroupsRef.current = [...(saved.seenHighGroups || [])];

      const restoredLogs = [...(saved.logs || [])];
      logsRef.current = restoredLogs;
      setLogs(restoredLogs);

      const activeP = restoredSnap.pt[restoredSnap.pi];
      const activeE = restoredSnap.et[restoredSnap.ei];

      setArenaQuake(false);
      setBerserkEyeActive(false);
      setPlayerOverrideMon(null);
      setEnemyOverrideMon(null);
      setRegiAssist(null);
      setWishTrioAssist(null);
      setWeatherTrioRayquaza(null);
      setLunarNightmareAssist(null);
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setHideEnemyHud(false);
      setHidePlayerHud(false);
      setPlayerAnimClass(activeP && activeP.hp <= 0 ? 'fnt' : '');
      setEnemyAnimClass(activeE && activeE.hp <= 0 ? 'fnt' : '');
      setRevivePrompt(null);
      setSaveModal(null);
      setSynergyModalOpen(false);
      setEditModalOpen(false);
      setTeamBuilderOpen(false);
      setSubLegendaryShop(null);
      setArceusEvent(null);
      setJohtoEvent(null);
      setOriginGeneEvent(null);
      setForcesEvent(null);
      setKalosSemifinalOpen(false);

      if (saved.pendingDraft) {
        battleSound.playBgm('VICTORY');
        stageWonRef.current = true;
        encounterRef.current = null;
        setEncounterDraft(null);
        legendaryDraftRef.current = saved.pendingDraft;
        setLegendaryDraft(saved.pendingDraft);
        updateDialogue('전설의 포켓몬 선택을 이어갑니다!');
        setMenuView('MAIN');
        return;
      }

      stageWonRef.current = false;
      encounterRef.current = null;
      legendaryDraftRef.current = null;
      setEncounterDraft(null);
      setLegendaryDraft(null);

      const wonChampion =
        restoredSnap.over &&
        restoredSnap.stage === 'LYSANDRE' &&
        restoredSnap.pt.some((m) => m.hp > 0);

      const resolveActiveBgmTrack = (snapState: BattleSnapshot): BgmTrackId => {
        const curEnemy = snapState.et[snapState.ei];
        if (
          snapState.stage === 'SAWYER' &&
          (curEnemy?.mS === 1 || snapState.et.some((m) => m.mS === 1 && m.hp > 0))
        ) {
          return 'SAWYER_SCEPTILE';
        }
        if (
          snapState.stage === 'SAWYER' &&
          (curEnemy?.id === 254 || snapState.sawyerSceptileEventDone)
        ) {
          return 'SAWYER_SCEPTILE';
        }
        if (
          snapState.stage === 'GIOVANNI' &&
          (curEnemy?.mMY === 1 || snapState.et.some((m) => m.mMY === 1 && m.hp > 0))
        ) {
          return 'GIOVANNI_MMY';
        }
        if (snapState.stage === 'N') {
          const zekromIdx = snapState.et.findIndex(
            (m) => m.id === 644 || m.id === 10022 || m.id === 10023
          );
          if (
            zekromIdx !== -1 &&
            (snapState.ei >= zekromIdx || snapState.et[zekromIdx].hp < snapState.et[zekromIdx].maxHp)
          ) {
            return 'N_ZEKROM';
          }
        }
        if (snapState.stage === 'LYSANDRE') {
          if (
            curEnemy?.berserkPerfect ||
            snapState.et.some((m) => m.berserkPerfect && m.hp > 0)
          ) {
            return 'LYSANDRE_ZYGARDE_100';
          }
          if (
            curEnemy?.berserkZygarde ||
            snapState.et.some((m) => m.berserkZygarde && m.hp > 0)
          ) {
            return 'LYSANDRE_ZYGARDE';
          }
        }
        return snapState.stage;
      };

      if (!restoredSnap.over) {
        battleSound.playBgm(resolveActiveBgmTrack(restoredSnap));
      } else if (wonChampion) {
        battleSound.playBgm('VICTORY');
      } else {
        battleSound.stopBgm(true);
      }

      const nextDialogue =
        saved.dialogue ||
        (restoredSnap.fs
          ? '다음 포켓몬을 선택하세요!'
          : restoredSnap.over
            ? '🏆 챔피언 결전 기록을 불러왔습니다!'
            : `${josa(activeP.nm, '은', '는')} 무엇을 할까?`);
      updateDialogue(nextDialogue);
      setMenuView(restoredSnap.fs ? 'SWITCH' : 'MAIN');
      if (!saved.pendingDraft && !restoredSnap.over) {
        if (!triggerArceusCreationIfReady(restoredSnap.pt, 'STAY')) {
          if (!triggerJohtoTowerIfReady(restoredSnap.pt, 'STAY')) {
            if (!triggerForcesAwakeningIfReady(restoredSnap.pt, 'STAY')) {
              if (!triggerBirdMewEventIfReady(restoredSnap.pt, 'STAY')) {
                if (!triggerEternatusEventIfReady(restoredSnap.pt, 'STAY')) {
                  triggerKeldeoEventIfReady(restoredSnap.pt, 'STAY');
                }
              }
            }
          }
        }
      }
    },
    [
      syncUi,
      triggerArceusCreationIfReady,
      triggerBirdMewEventIfReady,
      triggerEternatusEventIfReady,
      triggerForcesAwakeningIfReady,
      triggerJohtoTowerIfReady,
      triggerKeldeoEventIfReady,
      updateDialogue,
    ]
  );

  // Periodic crimson eye-pitch + screen dim/brighten effect while Berserk Zygarde is active
  useEffect(() => {
    const activeEnemy = snap.et[snap.ei];
    const isBerserkAlive =
      appMode === 'SINGLE' &&
      !snap.over &&
      snap.stage === 'LYSANDRE' &&
      Boolean(activeEnemy?.berserkZygarde && activeEnemy.hp > 0);

    if (!isBerserkAlive) {
      return;
    }

    const delay = 4400 + Math.floor(Math.random() * 2600);
    const id = window.setTimeout(() => {
      triggerBerserkEyePulse();
    }, delay);

    return () => window.clearTimeout(id);
  }, [
    appMode,
    snap.over,
    snap.stage,
    snap.ei,
    snap.et,
    berserkEyePulseKey,
    triggerBerserkEyePulse,
  ]);

  // Periodic low-toned monster cry while Berserk Zygarde is active
  useEffect(() => {
    const activeEnemy = snap.et[snap.ei];
    const isBerserkAlive =
      appMode === 'SINGLE' &&
      !snap.over &&
      snap.stage === 'LYSANDRE' &&
      Boolean(activeEnemy?.berserkZygarde && activeEnemy.hp > 0);

    if (!isBerserkAlive) {
      return;
    }

    let timerId: number | null = null;
    const scheduleCry = () => {
      const delay = 5600 + Math.floor(Math.random() * 3000);
      timerId = window.setTimeout(() => {
        const cur = snapRef.current;
        const curE = cur.et[cur.ei];
        if (!cur.over && cur.stage === 'LYSANDRE' && curE?.berserkZygarde && curE.hp > 0) {
          battleSound.zygardeLowCry();
          scheduleCry();
        }
      }, delay);
    };
    scheduleCry();

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [appMode, snap.over, snap.stage, snap.ei, snap.et]);

  useEffect(() => {
    let cancelled = false;
    void testFirestoreConnection();
    setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
    setStartModalCancelable(false);
    setStartModalOpen(true);

    void loadAllSaveSlotsBackup().then((backup) => {
      if (cancelled) return;
      setLocalSlots(backup);
      if (!firebaseUserRef.current) {
        setSaveSlots(backup);
      }
    });

    void loadAllMultiSaveSlotsBackup().then((backupMulti) => {
      if (cancelled) return;
      setLocalMultiSlots(backupMulti);
      if (!firebaseUserRef.current) {
        setMultiSaveSlots(backupMulti);
      }
    });

    const unsub = subscribeAuthUser((user) => {
      if (cancelled) return;
      setFirebaseUser(user);
      if (!user) {
        setCloudSlots({});
        setCloudMultiSlots({});
        setAuthBusy(false);
        setAuthReady(true);
        void loadAllSaveSlotsBackup().then((locs) => {
          if (cancelled) return;
          setLocalSlots(locs);
          setSaveSlots(locs);
        });
        void loadAllMultiSaveSlotsBackup().then((locMulti) => {
          if (cancelled) return;
          setLocalMultiSlots(locMulti);
          setMultiSaveSlots(locMulti);
        });
        return;
      }

      setAuthBusy(true);
      setAuthError(null);
      void loadMultiSaveSlotsFromFirestore(user.uid)
        .then((loadedMulti) => {
          if (cancelled) return;
          setCloudMultiSlots(loadedMulti);
          setMultiSaveSlots(loadedMulti);
        })
        .catch(() => {});

      void loadSaveSlotsFromFirestore(user.uid)
        .then((loaded) => {
          if (cancelled) return;
          setCloudSlots(loaded);
          setSaveSlots(loaded);
          const latest = getMostRecentSlot(loaded);
          if (
            latest &&
            startModalOpenRef.current &&
            autoResumedUidRef.current !== user.uid
          ) {
            autoResumedUidRef.current = user.uid;
            setStartModalOpen(false);
            setStartModalCancelable(false);
            restoreSavedGame(latest.data);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setAuthError(
            err instanceof Error
              ? `클라우드 저장 데이터를 불러오지 못했습니다: ${err.message}`
              : '클라우드 저장 데이터를 불러오지 못했습니다.'
          );
        })
        .finally(() => {
          if (cancelled) return;
          setAuthBusy(false);
          setAuthReady(true);
        });
    });

    return () => {
      cancelled = true;
      unsub();
      sessionRef.current++;
      battleSound.stopBgm(true);
    };
  }, [restoreSavedGame]);

  const isMewSuperEffectiveActor = (a: Pokemon, isP?: boolean): boolean => {
    if (getCanonicalSpeciesId(a.id) !== MEW_ID) return false;
    const atkTeam =
      isP !== undefined
        ? isP
          ? snapRef.current.pt
          : snapRef.current.et
        : snapRef.current.et.some((m) => m === a)
          ? snapRef.current.et
          : snapRef.current.pt;
    return hasMewSuperEffectiveSynergy(atkTeam);
  };

  const calcEff = (m: Move, a: Pokemon, d: Pokemon, isP?: boolean): number =>
    calcTypeEffectivenessWithAbility(
      m,
      a,
      d,
      getEffectiveWeatherType(snapRef.current.w, a, d),
      isMewSuperEffectiveActor(a, isP)
    );

  const dmgCalc = (a: Pokemon, d: Pokemon, m: Move, isP: boolean) => {
    const defScreens = isP
      ? snapRef.current.eScr
      : (snapRef.current.pScr ?? { ls: 0, rf: 0 });
    const atkTeam = isP ? snapRef.current.pt : snapRef.current.et;
    const ruinousComplete = isRuinousMon(a) && hasAllRuinousQuartet(atkTeam);
    const forceSuperEffective =
      getCanonicalSpeciesId(a.id) === MEW_ID && hasMewSuperEffectiveSynergy(atkTeam);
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

  const aiMove = (): Move => {
    const e = eMon();
    const p = pMon();
    if (e.chargingMove) {
      const charged = e.mv.find((m) => m.name === e.chargingMove && m.cp > 0);
      if (charged) return charged;
    }
    const rawValid = e.mv.filter((m) => m.cp > 0);
    const v =
      e.taunt && e.taunt > 0
        ? rawValid.filter((m) => m.cat !== '변화')
        : rawValid;
    const pool = v.length > 0 ? v : rawValid;
    const wType = getEffectiveWeatherType(snapRef.current.w, e, p);
    const pAbRaw = resolvePokemonAbilityId(p);
    const pAb = isDefenderAbilityBroken(e, pAbRaw) ? null : pAbRaw;
    let best = pool[0];
    let bs = -1;
    for (const m of pool) {
      let s = 10;
      const effType = getEffectiveMoveType(m, e);
      if (m.protect) {
        s = (e.protectConsecutive ?? 0) === 0 ? 32 : 0;
      } else if (m.hl) {
        s = e.hp >= e.maxHp ? 0 : e.hp < e.maxHp * 0.5 ? 140 : 4;
      } else if (m.aurora) {
        s =
          wType === 'HAIL' &&
          (snapRef.current.eScr.ls <= 0 || snapRef.current.eScr.rf <= 0)
            ? 88
            : 0;
      } else if (m.w) {
        const curW = snapRef.current.w?.type;
        s = curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA' ? 0 : 78;
      } else if (m.scr) {
        s = (m.scr === 'LS' ? snapRef.current.eScr.ls : snapRef.current.eScr.rf) > 0 ? 0 : 78;
      } else if (m.sr) {
        s = snapRef.current.pSr
          ? 0
          : snapRef.current.pt.filter((mon) => mon.hp > 0).length > 1
            ? 86
            : 12;
      } else if (m.taunt) {
        s =
          (p.taunt && p.taunt > 0) ||
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악'))
            ? 0
            : p.mv.some((pm) => pm.cat === '변화')
              ? 76
              : 6;
      } else if (m.haze) {
        s =
          p.stg.atk + p.stg.spa + p.stg.spe >= 2 && e.stg.atk + e.stg.spa <= 0
            ? 94
            : 0;
      } else if (m.dn) {
        s =
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악')) ||
          pAb === 'clear_body'
            ? 0
            : p.stg.spd > -3
              ? 68
              : 4;
      } else if (m.inf) {
        const stRes = canInflictStatus(p, m.inf, snapRef.current.w, e, snapRef.current.terrain);
        const immune =
          !stRes.ok ||
          (m.inf === 'PAR' && (p.tp.includes('땅') || pAb === 'lightning_rod')) ||
          (m.inf === 'BRN' && pAb === 'flash_fire') ||
          (m.name === '수면가루' && p.tp.includes('풀')) ||
          (resolvePokemonAbilityId(e) === 'prankster' && p.tp.includes('악'));
        s = immune ? 0 : m.inf === 'SLP' ? 84 : 74;
      } else if (m.cf) s = p.cf ? 0 : 66;
      else if (m.seed) s = p.seed || p.tp.includes('풀') ? 0 : 74;
      else if (m.curse)
        s = e.tp.includes('고스트')
          ? p.cursed || e.hp <= Math.floor(e.maxHp / 2)
            ? 0
            : 76
          : e.hp > e.maxHp * 0.5 && e.stg.atk < 3
            ? 74
            : 4;
      else if (m.evaUp)
        s = (e.eva ?? 0) < 3 && e.hp > e.maxHp * 0.45 ? 72 : 0;
      else if (m.cat === '변화')
        s = e.hp > e.maxHp * 0.52 && e.stg.atk < 2 && e.stg.spa < 2 ? 74 : 4;
      else {
        const { dmg, ef } = dmgCalc(e, p, m, false);
        const ea =
          (wType === 'SUN' || wType === 'SUN_EX') && (m.name === '번개' || m.name === '폭풍')
            ? 50
            : (wType === 'RAIN' || wType === 'RAIN_BASE') && (m.name === '번개' || m.name === '폭풍')
              ? 100
              : wType === 'HAIL' && m.name === '눈보라'
                ? 100
                : getEffectiveMoveAcc(m, e, snapRef.current.et);
        s = dmg * (Math.min(100, ea) / 100);
        if (m.mh || m.h2) s *= 2.2;
        if (m.solar && wType !== 'SUN' && wType !== 'SUN_EX') s *= 0.55;
        if (m.fakeOut) s = (e.turnsOnField ?? 0) === 0 && ef > 0 ? s + 95 : 0;
        if (m.suckerPunch && p.hp > dmg * 1.35) s *= 0.72;
        const absorbed =
          (effType === '전기' && (pAb === 'lightning_rod' || pAb === 'volt_absorb')) ||
          (effType === '물' && (pAb === 'water_absorb' || pAb === 'storm_drain')) ||
          (effType === '불꽃' && pAb === 'flash_fire');
        if (
          ef === 0 ||
          absorbed ||
          (wType === 'RAIN' && effType === '불꽃') ||
          (wType === 'SUN_EX' && effType === '물')
        ) {
          s = 0;
        }
        if (getMovePriority(m, e) > 0 && p.hp <= dmg * 1.2 && (!m.fakeOut || (e.turnsOnField ?? 0) === 0)) {
          s += 150;
        }
      }
      s += Math.random() * 12;
      if (s > bs) {
        bs = s;
        best = m;
      }
    }
    return best;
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
      await say(`${target.nm}의 ${josa(STAT_KO_MAP[stat], '은', '는')} 더 이상 떨어지지 않는다!`, 550, sid);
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
      await say(`${target.nm}의 승기 발동! 특수공격이 크게 올랐다!`, 620, sid);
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

  const triggerBattleBondEndureRevive = async (mon: Pokemon, isPlayerMon: boolean, sid: number) => {
    if (!mon || mon.hp <= 0 || sid !== sessionRef.current) return;
    mon.battleBondEnduredUsed = true;
    await say(`${josa(mon.nm, '은', '는')} 기절 직전 유대변화의 힘으로 체력을 1 남기고 버텼다!`, 700, sid);
    if (sid !== sessionRef.current || mon.hp <= 0) return;

    const healAmt = Math.max(1, Math.floor((mon.maxHp * 2) / 3));
    mon.hp = Math.min(mon.maxHp, mon.hp + healAmt);
    battleSound.heal();
    syncUi();

    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const wrap = isPlayerMon ? playerWrapRef.current : enemyWrapRef.current;
    const targetPt =
      arenaEl && wrap
        ? getElementCenter(arenaEl, wrap)
        : isPlayerMon
          ? { x: 220, y: 270 }
          : { x: 560, y: 150 };
    if (arenaEl && fxCv) {
      await runHealFx(arenaEl, fxCv, targetPt);
    } else {
      await wait(550);
    }
    if (sid !== sessionRef.current || mon.hp <= 0) return;
    await say(`${mon.nm}의 체력이 2/3 회복되었다!`, 650, sid);
    if (sid !== sessionRef.current || mon.hp <= 0) return;

    const wasAsh = Boolean(mon.ash);
    if (!wasAsh && getCanonicalSpeciesId(mon.id) === 658) {
      mon.ash = 1;
      if (snapRef.current.stage !== 'DUMMY' && isPlayerMon && !snapRef.current.gUsed) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '지우개굴닌자 유대변화';
      }
      await playEvoFx(
        isPlayerMon,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(mon);
          if (snapRef.current.stage !== 'SAWYER') {
            mon.ashWaterVeilHits = Math.max(mon.ashWaterVeilHits ?? 0, 1);
            mon.ashWaterVeilSurge = 1;
            mon.ashWaterVeilBlocking = false;
          }
          battleSound.statStage(true, true);
          syncUi();
        },
        sid,
        'BOND'
      );
      if (sid !== sessionRef.current) return;
    } else {
      ballBurst(isPlayerMon, '#38bdf8');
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
          ? `${josa(mon.nm, '으로', '로')} 유대변화하며 모든 상태이상이 회복되었다!`
          : `${josa(mon.nm, '은', '는')} 유대변화로 각성하며 상태이상까지 모두 정화되었다!`,
        850,
        sid
      );
    } else {
      await say(
        hadStatus
          ? `${mon.nm}의 모든 상태이상이 말끔히 회복되었다!`
          : `${mon.nm}의 유대변화가 다시 빛을 발했다!`,
        720,
        sid
      );
    }
  };

  const applyStealthRock = async (m: Pokemon, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const ab = resolvePokemonAbilityId(m);
    if (ab === 'magic_guard' || ab === 'levitate') {
      await say(`${m.nm}의 ${ABILITY_DEFS[ab].name} 덕분에 뾰족한 바위 데미지를 받지 않았다!`, 600, sid);
      return;
    }
    const eff = m.tp.reduce((acc, t) => acc * (CH['바위']?.[t] ?? 1), 1);
    const dmg = Math.max(1, Math.floor((m.maxHp * eff) / 8));
    const bondEndured = applyGuardedSelfDamage(m, dmg);
    battleSound.hit(eff >= 2 ? 2 : eff < 1 ? 0.5 : 1);
    syncUi();
    await say(`${m.nm}에게 뾰족한 바위가 박혔다!`, 700, sid);
    if (bondEndured && m.hp === 1 && sid === sessionRef.current) {
      await triggerBattleBondEndureRevive(m, m === pMon(), sid);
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
        await say(check.reason, 600, sid);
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
        await say(`${t.nm}의 싱크로로 ${attacker.nm}에게도 같은 상태이상이 옮았다!`, 600, sid);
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
    await say(`${sourceName}의 특성 ${abilityName}! ${weatherMsg[wt]}`, 680, sid);
  };

  const triggerEntryAbility = async (
    entering: Pokemon,
    foe: Pokemon | null | undefined,
    team: Pokemon[],
    sid: number
  ) => {
    if (sid !== sessionRef.current || snapRef.current.over || entering.hp <= 0) return;

    const rawAb = resolvePokemonAbilityId(entering);

    // Illusion disguise setup (before any other check)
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

    // Trace copies foe's ability
    if (rawAb === 'trace' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (!NON_TRACEABLE_ABILITIES.has(foeAb)) {
        entering.copiedAbility = foeAb;
        battleSound.powerUp();
        syncUi();
        await say(
          `${entering.nm}의 트레이스! ${foe.nm}의 ${ABILITY_DEFS[foeAb].name}(을)를 복사했다!`,
          680,
          sid
        );
        if (sid !== sessionRef.current) return;
      }
    }

    const ab = resolvePokemonAbilityId(entering);

    if (ab === 'air_lock' && snapRef.current.w) {
      await say(`${entering.nm}의 에어록으로 날씨의 영향이 사라졌다!`, 650, sid);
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
        await say(`${entering.nm}의 특성 그래스메이커! 발밑에 그래스필드가 펼쳐졌다!`, 680, sid);
      }
    } else if (ab === 'electric_surge' || ab === 'hadron_engine') {
      if (snapRef.current.terrain?.type !== 'ELECTRIC') {
        snapRef.current.terrain = { type: 'ELECTRIC', t: 5 };
        battleSound.statusMove('PAR');
        battleSound.shinySparkle();
        syncUi();
        await say(
          `${entering.nm}의 특성 ${ab === 'hadron_engine' ? '하드론엔진' : '일렉트릭메이커'}! 주변 필드가 일렉트릭필드로 변했다!`,
          700,
          sid
        );
      }
    } else if (ab === 'intimidate' && foe && foe.hp > 0) {
      const foeAb = resolvePokemonAbilityId(foe);
      if (foeAb === 'inner_focus' || foeAb === 'scrappy') {
        await say(`${foe.nm}의 ${ABILITY_DEFS[foeAb].name} 덕분에 위협이 통하지 않았다!`, 600, sid);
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
        await say(
          `${entering.nm}의 다운로드로 ${STAT_KO_MAP[boostKey]}이 올랐다!`,
          620,
          sid
        );
      }
    } else if (ab === 'intrepid_sword' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.atk < 6) {
        entering.stg.atk = Math.min(6, entering.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불요의검! 공격이 올랐다!`, 620, sid);
      }
    } else if (ab === 'dauntless_shield' && !entering.entryBoostDone) {
      entering.entryBoostDone = true;
      if (entering.stg.def < 6) {
        entering.stg.def = Math.min(6, entering.stg.def + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${entering.nm}의 불굴의방패! 방어가 올랐다!`, 620, sid);
      }
    }
  };

  const evoEnemy = async (m: Pokemon, sid: number) => {
    if (m.cMB) {
      m.cMB = false;
      m.mB = 1;
      await say('그린의 거북왕나이트가 파랗게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#38bdf8',
        '#0284c7',
        () => {
          m.id = 10036;
          m.sd = 'blastoise-mega';
          m.nm = '메가거북왕';
          m.ml = 1;
          m.sc = 1.14;
          m.st.atk = calcStat(103);
          m.st.def = calcStat(120);
          m.st.spa = calcStat(135);
          m.st.spd = calcStat(115);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('그린의 거북왕은 메가거북왕으로 메가진화했다! (특성 메가런처!)', 900, sid);
    }
    if (m.cMX) {
      m.cMX = false;
      m.mX = 1;
      await say('상대 리자몽의 리자몽나이트X가 격렬하게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#38bdf8',
        '#ec4899',
        () => {
          m.id = 10034;
          m.sd = 'charizard-megax';
          m.nm = '메가리자몽X';
          m.tp = ['불꽃', '드래곤'];
          m.tc = 1;
          m.sc = 1.18;
          m.st.atk = calcStat(130);
          m.st.def = calcStat(111);
          m.st.spa = calcStat(130);
          m.st.spe = calcStat(100);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('상대의 리자몽은 메가리자몽X로 메가진화했다!', 900, sid);
    }
    if (m.cMG) {
      m.cMG = false;
      m.mG = 1;
      await say('난천의 한카리아스나이트가 찬란하게 빛난다!', 700, sid);
      await playEvoFx(
        false,
        '#c084fc',
        '#ef4444',
        () => {
          m.id = 10058;
          m.sd = 'garchomp-mega';
          m.nm = '메가한카리아스';
          m.sc = 1.18;
          m.st.atk = calcStat(170);
          m.st.def = calcStat(115);
          m.st.spa = calcStat(120);
          m.st.spd = calcStat(95);
          m.st.spe = calcStat(92);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('난천의 한카리아스는 메가한카리아스로 메가진화했다!', 900, sid);
    }
    if (m.cMMX) {
      m.cMMX = false;
      await say('비주기의 키스톤과 뮤츠나이트X가 검붉은 빛으로 공명한다!', 750, sid);
      await playEvoFx(
        false,
        '#6366f1',
        '#a855f7',
        () => {
          m.id = 10043;
          m.sd = 'mewtwo-megax';
          m.nm = '메가뮤츠 X';
          m.tp = ['에스퍼', '격투'];
          m.mMX = 1;
          m.sc = 1.53;
          m.dm = 'dot-n';
          m.st.atk = calcStat(190);
          m.st.def = calcStat(100);
          m.st.spa = calcStat(154);
          m.st.spd = calcStat(100);
          m.st.spe = calcStat(130);
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('비주기의 뮤츠는 메가뮤츠 X로 메가진화했다!', 900, sid);
    }
    if (snapRef.current.stage === 'N' && m.id === 644 && !m.kyuremForm) {
      await say(
        '유전자쐐기가 격렬하게 공명한다! 큐레무의 얼음 에너지가 제크로무와 융합한다!',
        750,
        sid
      );
      await playEvoFx(
        false,
        '#6366f1',
        '#facc15',
        () => {
          m.id = 10022;
          m.sd = 'kyurem-black';
          m.nm = '블랙큐레무';
          m.kyuremForm = 'BLACK';
          m.formLabel = '유전자쐐기 융합 · 블랙큐레무';
          m.tp = ['드래곤', '얼음'];
          m.ot = ['드래곤', '얼음'];
          m.sc = 1.56;
          m.dm = 'dot-f';
          m.st.atk = calcStat(170);
          m.st.def = calcStat(100);
          m.st.spa = calcStat(120);
          m.st.spd = calcStat(90);
          m.st.spe = calcStat(95);
          const seIdx = m.mv.findIndex((mv) => mv.name === '스톤에지');
          if (seIdx >= 0) {
            m.mv[seIdx] = { ...MOVES.freezeshock, cp: MOVES.freezeshock.pp };
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      await say(
        '제크로무가 유전자쐐기 이펙트와 함께 블랙큐레무로 변신했다! (특성 테라볼트!)',
        900,
        sid
      );
    } else if (snapRef.current.stage === 'N' && m.id === 643 && !m.kyuremForm) {
      await say(
        '유전자쐐기가 진실의 빛으로 공명한다! 레시라무에게 큐레무의 얼음 에너지가 융합한다!',
        750,
        sid
      );
      await playEvoFx(
        false,
        '#f97316',
        '#38bdf8',
        () => {
          m.id = 10023;
          m.sd = 'kyurem-white';
          m.nm = '화이트큐레무';
          m.kyuremForm = 'WHITE';
          m.formLabel = '유전자쐐기 융합 · 화이트큐레무';
          m.tp = ['드래곤', '얼음'];
          m.ot = ['드래곤', '얼음'];
          m.sc = 1.56;
          m.dm = 'dot-f';
          m.st.atk = calcStat(120);
          m.st.def = calcStat(90);
          m.st.spa = calcStat(170);
          m.st.spd = calcStat(100);
          m.st.spe = calcStat(95);
          const roostIdx = m.mv.findIndex((mv) => mv.name === '날개쉬기');
          if (roostIdx >= 0) {
            m.mv[roostIdx] = { ...MOVES.iceburn, cp: MOVES.iceburn.pp };
          }
          syncUi();
        },
        sid,
        'FUSION'
      );
      await say(
        '레시라무가 유전자쐐기 이펙트와 함께 화이트큐레무로 변신했다! (특성 터보블레이즈!)',
        900,
        sid
      );
    }
    if (m.cTZ || m.cTR) {
      const teraType = m.tt || (m.cTR ? '불꽃' : '전기');
      const teraTheme = TERA_THEME[teraType];
      m.cTZ = false;
      m.cTR = false;
      await say(`N의 테라스탈오브가 빛난다! ${m.nm}에게 테라스탈 에너지가 모인다!`, 700, sid);
      await playEvoFx(
        false,
        teraTheme.primary,
        teraTheme.secondary,
        () => {
          m.tera = 1;
          if (m.tt) m.tp = [m.tt];
          syncUi();
        },
        sid,
        'TERA'
      );
      await say(
        `${josa(m.nm, '은', '는')} ${teraType} 타입으로 테라스탈했다! (${teraType} 기술 자속 2.0배!)`,
        900,
        sid
      );
    }
  };

  const transformZygarde100 = async (p: Pokemon, sid: number) => {
    if (p.zygarde100) return;
    p.zygarde100 = true;
    await say(
      '지가르데의 특성 스웜체인지 발동! 수많은 셀이 모여든다!',
      700,
      sid
    );
    await playEvoFx(
      true,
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
    await say('지가르데는 퍼펙트 지가르데(100%폼)로 변신했다!', 900, sid);
  };

  const isMonAlreadyAwakened = (p: Pokemon) =>
    Boolean(
      p.tera ||
        p.ash ||
        p.mY ||
        p.mD ||
        p.mS ||
        p.mLop ||
        p.mTy ||
        p.mMeta ||
        p.mGeng ||
        p.mLuc ||
        p.mBlaz ||
        p.mGard ||
        p.mX ||
        p.mG ||
        p.mB ||
        p.mMX ||
        p.mMY ||
        p.primal ||
        p.mRay ||
        p.mLati ||
        p.kyuremForm ||
        p.emax
    );

  const evoPlayer = async (p: Pokemon, sid: number) => {
    const isTraining = snapRef.current.stage === 'DUMMY';
    if ((!isTraining && snapRef.current.gUsed) || isMonAlreadyAwakened(p)) return;
    if (p.gk === 'TERA' && p.tt) {
      const teraTheme = TERA_THEME[p.tt];
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = `${p.nm} ${p.tt} 테라스탈`;
      }
      await say(
        `테라스탈오브가 눈부시게 빛난다! ${p.nm}에게 테라스탈의 힘이 모인다!`,
        700,
        sid
      );
      await playEvoFx(
        true,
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
      await say(`${josa(p.nm, '은', '는')} ${p.tt} 타입으로 테라스탈했다! (자속 2.0배!)`, 900, sid);
    } else if (p.gk === 'BOND') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '지우개굴닌자 유대변화';
      }
      p.ash = 1;
      await say('개굴닌자와 트레이너의 유대가 강하게 공명한다!', 700, sid);
      await playEvoFx(
        true,
        '#38bdf8',
        '#ef4444',
        () => {
          applyAshGreninjaTransform(p);
          if (snapRef.current.stage !== 'SAWYER') {
            p.ashWaterVeilHits = Math.max(p.ashWaterVeilHits ?? 0, 1);
            p.ashWaterVeilSurge = 1;
            p.ashWaterVeilBlocking = false;
          }
          battleSound.statStage(true, true);
          syncUi();
        },
        sid,
        'BOND'
      );
      await say(
        snapRef.current.stage !== 'SAWYER'
          ? '개굴닌자는 지우개굴닌자로 변신했다! (체력 +30 · 공격 2단계 · 방어·특방 1단계 상승 · 특공 80 공격 전환 · 기술배치 변경 · 물수리검 강화 · 물보라 보호막 1회!)'
          : '개굴닌자는 지우개굴닌자로 변신했다! (체력 +30 · 공격 2단계 · 방어·특방 1단계 상승 · 특공 80 공격 전환 · 기술배치 변경 · 물수리검 강화!)',
        900,
        sid
      );
    } else if (p.gk === 'MY') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '메가리자몽Y 메가진화';
      }
      p.mY = 1;
      await say('내 리자몽의 리자몽나이트Y가 뜨겁게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'SUN', t: 5 };
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say('리자몽은 메가리자몽Y로 메가진화했다! (특성 가뭄: 쾌청!)', 900, sid);
    } else if (p.gk === 'MD') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '메가망나뇽 메가진화';
      }
      p.mD = 1;
      await say('내 망나뇽의 망나뇽나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('망나뇽은 메가망나뇽으로 메가진화했다! (멀티스케일 유지!)', 900, sid);
    } else if (p.gk === 'MS') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '메가나무킹 메가진화';
      }
      p.mS = 1;
      await say('내 나무킹의 나무킹나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('나무킹은 메가나무킹으로 메가진화했다! (풀·드래곤 / 피뢰침!)', 900, sid);
    } else if (p.gk === 'PKYOGRE') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '원시가이오가 원시회귀';
      }
      p.primal = true;
      await say('쪽빛구슬이 눈부시게 빛난다! 가이오가에게 고대의 에너지가 흘러든다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'RAIN', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('가이오가는 원시가이오가로 원시회귀했다! (특성 시작의바다 발동!)', 900, sid);
    } else if (p.gk === 'PGROUDON') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '원시그란돈 원시회귀';
      }
      p.primal = true;
      await say('주홍구슬이 작열한다! 그란돈에게 태고의 대지 에너지가 솟구친다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'SUN_EX', t: 5 };
          syncUi();
        },
        sid,
        'PRIMAL'
      );
      await say('그란돈은 원시그란돈으로 원시회귀했다! (땅·불꽃 / 특성 끝의대지!)', 900, sid);
    } else if (p.gk === 'MRAY') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '메가레쿠쟈 메가진화';
      }
      p.mRay = true;
      await say('트레이너의 염원이 레쿠쟈에게 닿아 천공의 힘이 해방된다!', 700, sid);
      await playEvoFx(
        true,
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
          snapRef.current.w = { type: 'DELTA', t: 5 };
          syncUi();
        },
        sid,
        'MRAY'
      );
      await say('레쿠쟈는 메가레쿠쟈로 메가진화했다! (특성 델타스트림 발동!)', 900, sid);
    } else if (p.gk === 'MLOP') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '메가이어롭 메가진화';
      }
      p.mLop = 1;
      await say('내 이어롭의 이어롭나이트가 눈부시게 빛난다!', 700, sid);
      await playEvoFx(
        true,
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
      await say('이어롭은 메가이어롭으로 메가진화했다! (노말·격투 / 특성 배짱!)', 900, sid);
    } else if (isNormalMegaKind(p.gk)) {
      const mCfg = NORMAL_MEGA_CONFIGS[p.gk];
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = `${mCfg.megaName} 메가진화`;
      }
      await say(`내 ${mCfg.baseName}의 ${mCfg.stoneName}가 눈부시게 빛난다!`, 700, sid);
      await playEvoFx(
        true,
        mCfg.colors[0],
        mCfg.colors[1],
        () => {
          applyNormalMegaTransform(p, mCfg);
          if (mCfg.weather === 'SAND') {
            snapRef.current.w = { type: 'SAND', t: 5 };
          }
          syncUi();
        },
        sid,
        'MEGA'
      );
      await say(mCfg.completeMsg, 900, sid);
    } else if (p.gk === 'EMAX') {
      if (!isTraining) {
        snapRef.current.gUsed = true;
        snapRef.current.gLbl = '무한다이맥스 각성';
      }
      await say(
        '블랙나이트의 재앙 에너지가 폭주하며 무한다이노의 무한 코어가 개방된다!',
        720,
        sid
      );
      await playEvoFx(
        true,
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
        950,
        sid
      );
    }
  };

  const isLatiasMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 380 || m.id === 10062));
  const isLatiosMon = (m?: Pokemon | null) =>
    Boolean(m && (m.id === 381 || m.id === 10063));

  const triggerAutoLatiMega = async (isP: boolean, sid: number) => {
    if (sid !== sessionRef.current || snapRef.current.over) return;
    const count = isP
      ? (snapRef.current.pLatiSigCount ?? 0)
      : (snapRef.current.eLatiSigCount ?? 0);
    if (count < 3) return;
    const mon = isP ? pMon() : eMon();
    if (!mon || mon.hp <= 0 || mon.mLati) return;

    if (isLatiasMon(mon)) {
      mon.mLati = true;
      await say(
        `라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티아스나이트가 눈부시게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        isP,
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
        `라티아스와 라티오스의 전용기 공명으로 ${mon.nm}의 라티오스나이트가 날카롭게 빛난다!`,
        700,
        sid
      );
      await playEvoFx(
        isP,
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
    isP: boolean,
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
    if (a.hp <= 0 || snapRef.current.over || sid !== sessionRef.current) return { fl: 0 };
    if (a.isDummy) {
      await say('훈련용 허수아비는 미풍에 흔들리며 묵묵히 공격을 견뎌냈다!', 650, sid);
      return { fl: 0 };
    }

    if (a.sts === 'SLP') {
      a.slp--;
      if (a.slp > 0) {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 쿨쿨 잠들어 있다!`, 800, sid);
        return { fl: 0 };
      }
      a.sts = 0;
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 눈을 떴다!`, 700, sid);
    }

    if (a.sts === 'FRZ') {
      if (Math.random() < 0.2 || m.type === '불꽃') {
        a.sts = 0;
        syncUi();
        await say(`${a.nm}의 얼음이 녹았다!`, 700, sid);
      } else {
        a.chargingMove = null;
        await say(`${josa(a.nm, '은', '는')} 얼어붙어서 움직일 수 없다!`, 800, sid);
        return { fl: 0 };
      }
    }

    if (a.sts === 'PAR' && Math.random() < 0.25) {
      a.chargingMove = null;
      await say(`${josa(a.nm, '은', '는')} 몸이 저려서 움직일 수 없다!`, 800, sid);
      return { fl: 0 };
    }

    if (a.cf > 0) {
      a.cf--;
      if (!a.cf) {
        await say(`${a.nm}의 혼란이 풀렸다!`, 700, sid);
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
            await triggerBattleBondEndureRevive(a, isP, sid);
          }
          return { fl: 0 };
        }
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };

    if (a.taunt && a.taunt > 0 && m.cat === '변화') {
      battleSound.statusMove('FAIL');
      await say(`${josa(a.nm, '은', '는')} 도발에 걸려 ${josa(m.name, '을', '를')} 쓸 수 없다!`, 700, sid);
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
      await say(`${isP ? '' : '상대 '}${josa(a.nm, '은', '는')} 빛을 모으기 시작했다!`, 750, sid);
      return { fl: 0 };
    }
    a.chargingMove = null;

    if (
      snapRef.current.stage !== 'DUMMY' &&
      !options?.isSummonedLatios &&
      !options?.isSummonedRegi &&
      !options?.isSummonedMew
    ) {
      const targetsFoe =
        m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
      const ppCost = defAbRaw === 'pressure' && targetsFoe ? 2 : 1;
      m.cp = Math.max(0, m.cp - ppCost);
      syncUi();
    }
    await say(`${isP ? '' : '상대 '}${a.nm}의 ${m.name}!`, 480, sid);
    if (sid !== sessionRef.current) return { fl: 0 };

    if (m.fakeOut && (a.turnsOnField ?? 0) > 0) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다! (나온 첫 턴에만 사용할 수 있다)', 750, sid);
      return { fl: 0 };
    }

    if (m.suckerPunch && (options?.foeAlreadyMoved || options?.foeMoveCat === '변화')) {
      battleSound.statusMove('FAIL');
      await say('하지만 실패했다!', 700, sid);
      return { fl: 0 };
    }

    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const baseAw = isP ? playerWrapRef.current : enemyWrapRef.current;
    const aw = options?.isSummonedRegi
      ? (regiAssistWrapRef.current ?? baseAw)
      : options?.isSummonedMew
        ? ((isP ? mewPlayerWrapRef.current : mewEnemyWrapRef.current) ?? baseAw)
        : baseAw;
    const dw = isP ? enemyWrapRef.current : playerWrapRef.current;
    const ac = arenaEl && aw ? getElementCenter(arenaEl, aw) : { x: 200, y: 200 };
    const dc = arenaEl && dw ? getElementCenter(arenaEl, dw) : { x: 500, y: 150 };

    const isRuinousCompleteAtk =
      isRuinousMon(a) &&
      hasAllRuinousQuartet(isP ? snapRef.current.pt : snapRef.current.et);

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
      const wtTeam = isP ? snapRef.current.pt : snapRef.current.et;
      if (!hasWeatherTrioSynergy(wtTeam)) return;
      if (Math.random() >= 0.5) return;
      const rayPartner = wtTeam.find((mon) => getCanonicalSpeciesId(mon.id) === 384);
      if (!rayPartner) return;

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
      const raySide: 'player' | 'enemy' = isP ? 'player' : 'enemy';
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
        const res = dmgCalc(rayActor, d, meteorMove, isP);
        metEff = res.ef;
        metCrit = res.cr ? 1 : 0;
        metBondEndured = applyGuardedSelfDamage(d, res.dmg, d.isDummy ? 1 : 0);
        battleSound.playWeatherTrioSynergySfx('COLOSSAL_BOOM');
        battleSound.hit(res.ef, true);
        triggerQuake();
        if (isP) setEnemyAnimClass('a-hit');
        else setPlayerAnimClass('a-hit');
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
      if (isP) setEnemyAnimClass('');
      else setPlayerAnimClass('');
      if (sid !== sessionRef.current) return;
      if (!metHit) applyMeteorImpact();
      if (metCrit) await say('급소에 맞았다!', 460, sid);
      if (metEff >= 2) await say('효과가 굉장했다!', 500, sid);
      else if (metEff < 1 && metEff > 0) await say('효과가 별로인 듯하다...', 500, sid);
      if (metBondEndured && d.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(d, !isP, sid);
      }
    };

    const activeSyTeam = isP ? snapRef.current.pt : snapRef.current.et;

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
        !hasDarkraiCresseliaSynergy(activeSyTeam)
      ) {
        return;
      }
      const cresseliaPartner = activeSyTeam.find((mon) => isCresseliaMon(mon));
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
        !hasDarkraiCresseliaSynergy(activeSyTeam) ||
        Math.random() >= 0.5
      ) {
        return;
      }
      const darkraiPartner = activeSyTeam.find((mon) => isDarkraiMon(mon));
      if (!darkraiPartner) return;

      const assistSide: 'player' | 'enemy' = isP ? 'player' : 'enemy';
      const setActiveAnim = (cls: string) =>
        isP ? setPlayerAnimClass(cls) : setEnemyAnimClass(cls);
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

    // Helper: check Protect/King's Shield/Baneful Bunker on target moves
    const targetsOpponent =
      m.cat !== '변화' || Boolean(m.inf || m.cf || m.seed || m.dn || m.taunt);
    if (targetsOpponent && d.protectKind) {
      if (m.cat !== '변화' && m.ct && atkAb === 'unseen_fist') {
        await say(`${a.nm}의 보이지않는주먹이 방어를 뚫었다!`, 520, sid);
      } else {
        battleSound.statusMove('FAIL');
        await say(`${josa(d.nm, '은', '는')} 공격을 방어했다!`, 620, sid);
        if (m.cat !== '변화' && m.ct && d.protectKind === 'KINGS_SHIELD' && a.hp > 0) {
          await applyStatDrop(a, d, 'atk', -2, sid);
        } else if (m.cat !== '변화' && m.ct && d.protectKind === 'BANEFUL_BUNKER' && a.hp > 0) {
          await infSt(a, 'PSN', sid, d);
        }
        return { fl: 0 };
      }
    }

    // Ash-Greninja XYZ swirling circular water veil: blocks incoming attacking/status moves & spins rapidly only while blocking
    if (targetsOpponent && (d.ashWaterVeilHits ?? 0) > 0) {
      d.ashWaterVeilHits = Math.max(0, (d.ashWaterVeilHits ?? 1) - 1);
      d.ashWaterVeilSurge = 4;
      d.ashWaterVeilBlocking = true;
      battleSound.powerUp();
      syncUi();
      if (arenaEl && fxCv) {
        await runWaterVeilBlockSurgeFx(arenaEl, fxCv, dc, 4);
      }
      if (sid !== sessionRef.current) return { fl: 0 };
      d.ashWaterVeilBlocking = false;
      d.ashWaterVeilSurge = d.ashWaterVeilHits > 0 ? 1 : 0;
      syncUi();
      await say(
        `지우개굴닌자 주변의 물보라가 빠르게 회전하며 ${m.name}(을)를 막아냈다! (남은 보호막: ${d.ashWaterVeilHits}회)`,
        820,
        sid
      );
      if (d.ashWaterVeilHits === 0 && sid === sessionRef.current) {
        d.ashWaterVeilSurge = 0;
        d.ashWaterVeilBlocking = false;
        syncUi();
        await say('지우개굴닌자를 감싸던 물보라 보호막이 공격을 모두 막아내고 흩어졌다!', 720, sid);
      }
      return { fl: 0 };
    }

    if (m.cat === '변화') {
      if (m.protect) {
        const consec = a.protectConsecutive ?? 0;
        if (Math.random() >= 1 / Math.pow(2, consec)) {
          a.protectConsecutive = 0;
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 650, sid);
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
          600,
          sid
        );
        return { fl: 0 };
      }
      if (m.w) {
        const curW = snapRef.current.w?.type;
        if (curW === m.w || curW === 'SUN_EX' || curW === 'RAIN' || curW === 'DELTA') {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다!', 700, sid);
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
        const myScr = isP ? (snapRef.current.pScr ??= { ls: 0, rf: 0 }) : snapRef.current.eScr;
        if (wTypeNow !== 'HAIL' || (myScr.ls > 0 && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('하지만 실패했다! (싸라기눈이 내릴 때만 쓸 수 있다)', 750, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        myScr.ls = 5;
        myScr.rf = 5;
        syncUi();
        await say(
          `오로라베일로 ${isP ? '내' : '상대'} 필드의 물리·특수 방어가 모두 강해졌다!`,
          650,
          sid
        );
        return { fl: 0 };
      }
      if (m.scr) {
        const myScr = isP ? (snapRef.current.pScr ??= { ls: 0, rf: 0 }) : snapRef.current.eScr;
        if ((m.scr === 'LS' && myScr.ls > 0) || (m.scr === 'RF' && myScr.rf > 0)) {
          battleSound.statusMove('FAIL');
          await say('이미 장막 효과가 지속되고 있다!', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('SCREEN');
        if (m.scr === 'LS') {
          myScr.ls = 5;
          syncUi();
          await say(`빛의장막으로 ${isP ? '내' : '상대'} 필드의 특수 방어가 강해졌다!`, 600, sid);
        } else {
          myScr.rf = 5;
          syncUi();
          await say(`리플렉터로 ${isP ? '내' : '상대'} 필드의 물리 방어가 강해졌다!`, 600, sid);
        }
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
      if (m.sr) {
        const alreadySet = isP ? snapRef.current.eSr : snapRef.current.pSr;
        if (alreadySet) {
          battleSound.statusMove('FAIL');
          await say('이미 뾰족한 바위가 펼쳐져 있다!', 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        battleSound.statusMove('ROCK');
        if (isP) snapRef.current.eSr = true;
        else snapRef.current.pSr = true;
        syncUi();
        await say(`${isP ? '상대' : '내'} 진영 주위에 뾰족한 바위가 떠다니기 시작했다!`, 650, sid);
        return { fl: 0 };
      }
      if (atkAb === 'prankster' && targetsOpponent && d.tp.includes('악')) {
        battleSound.statusMove('FAIL');
        await say(`악 타입인 ${d.nm}에게는 짓궂은마음의 변화 기술이 통하지 않는다!`, 680, sid);
        return { fl: 0 };
      }
      if (m.taunt) {
        if (d.taunt && d.taunt > 0) {
          battleSound.statusMove('FAIL');
          await say('이미 도발에 걸려 있다!', 700, sid);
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
            await say('그러나 빗나갔다!', 700, sid);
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
          await say(`${a.nm}의 체력은 이미 가득 차 있다!`, 700, sid);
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
              : `${a.nm}의 체력이 회복되었다!${
                  m.roost && a.tp.includes('비행') ? ' (이 턴 동안 비행 타입 해제!)' : ''
                }`,
          650,
          sid
        );
        await maybeTriggerCresseliaDarkraiSynergy();
        return { fl: 0 };
      }
      if (m.inf) {
        let effAcc =
          m.inf === 'TOX' && a.tp.includes('독')
            ? 999
            : getEffectiveMoveAcc(m, a, isP ? snapRef.current.pt : snapRef.current.et);
        if (effAcc < 999 && atkAb !== 'no_guard' && defAbRaw !== 'no_guard') {
          if (atkAb === 'victory_star' || atkAb === 'keen_eye') effAcc *= 1.1;
          const defEvaInf = Math.max(0, Math.min(6, d.eva ?? 0));
          if (defEvaInf > 0) effAcc *= 3 / (3 + defEvaInf);
          if (Math.random() * 100 > effAcc) {
            battleSound.statusMove('FAIL');
            await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 700, sid);
            return { fl: 0 };
          }
        }
        if (m.name === '수면가루' && d.tp.includes('풀')) {
          battleSound.statusMove('FAIL');
          await say(`풀 타입인 ${d.nm}에게는 가루가 통하지 않는다!`, 700, sid);
          return { fl: 0 };
        }
        if (effMoveType === '전기' && defAb === 'lightning_rod') {
          await runFxSafe();
          if (d.stg.spa >= 6) {
            battleSound.statusMove('FAIL');
            await say(`${d.nm}의 피뢰침! 하지만 특수공격은 더 이상 오르지 않는다!`, 700, sid);
          } else {
            d.stg.spa = Math.min(6, d.stg.spa + 1);
            battleSound.statStage(true);
            syncUi();
            await say(`${d.nm}의 피뢰침으로 특수공격이 올랐다!`, 700, sid);
          }
          return { fl: 0 };
        }
        if (effMoveType === '불꽃' && defAb === 'flash_fire') {
          await runFxSafe();
          d.flashFireBoosted = true;
          battleSound.powerUp();
          syncUi();
          await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 680, sid);
          return { fl: 0 };
        }
        if (m.inf === 'PAR' && d.tp.includes('땅')) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없는 것 같다...`, 700, sid);
          return { fl: 0 };
        }
        await runFxSafe();
        if (d.sts !== 0) {
          battleSound.statusMove('FAIL');
          await say(`${josa(d.nm, '은', '는')} 이미 상태이상 상태다!`, 700, sid);
        } else if (!(await infSt(d, m.inf, sid, a))) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 700, sid);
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
          await say('이미 혼란 상태다!', 700, sid);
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
            await say('그러나 빗나갔다!', 700, sid);
            return { fl: 0 };
          }
        }
        await runFxSafe();
        if (d.tp.includes('풀') || d.seed) {
          battleSound.statusMove('FAIL');
          await say(`${d.nm}에게는 효과가 없었다...`, 700, sid);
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
            await say(`${josa(d.nm, '은', '는')} 이미 저주에 걸려 있다!`, 700, sid);
            return { fl: 0 };
          }
          await runFxSafe();
          const curseBondEndured = applyGuardedSelfDamage(a, Math.floor(a.maxHp / 2), a.isDummy ? 1 : 0);
          d.cursed = 1;
          battleSound.statusMove('TOX');
          syncUi();
          await say(
            `${josa(a.nm, '은', '는')} 자신의 체력을 깎아 ${d.nm}에게 저주를 걸었다!`,
            700,
            sid
          );
          if (curseBondEndured && a.hp === 1 && sid === sessionRef.current) {
            await triggerBattleBondEndureRevive(a, isP, sid);
          }
          return { fl: 0 };
        }
        await runFxSafe();
        const curseChanges: Array<[StatKey, number]> = [
          ['spe', -1],
          ['atk', 1],
          ['def', 1],
        ];
        for (const [k, v] of curseChanges) {
          const prev = a.stg[k];
          const next = Math.max(-6, Math.min(6, prev + v));
          a.stg[k] = next;
          syncUi();
          if (prev === next) {
            battleSound.statusMove('FAIL');
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`,
              450,
              sid
            );
          } else {
            battleSound.statStage(v > 0);
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '이', '가')} ${v > 0 ? '올랐다!' : '떨어졌다!'}`,
              450,
              sid
            );
          }
        }
        return { fl: 0 };
      }
      let didRunStatusFx = false;
      if (m.evaUp) {
        if (effMove.name === '그림자분신') {
          if (isP) setPlayerAnimClass('double-team-split');
          else setEnemyAnimClass('double-team-split');
        }
        await runFxSafe();
        didRunStatusFx = true;
        if (effMove.name === '그림자분신' && sid === sessionRef.current) {
          if (isP) setPlayerAnimClass('');
          else setEnemyAnimClass('');
        }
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
            await say(
              `${a.nm}의 ${josa(STAT_KO[k], '은', '는')} 더 이상 ${v > 0 ? '오르지' : '떨어지지'} 않는다!`,
              480,
              sid
            );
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
        if (raisedAny && maxBoost >= 2) {
          battleSound.powerUp();
        }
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
      isP ? snapRef.current.pt : snapRef.current.et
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
      await say(`그러나 ${a.nm}의 공격은 빗나갔다!`, 700, sid);
      if (m.name === '무릎차기' && a.hp > 0) {
        const crashDmg = Math.max(1, Math.floor(a.maxHp / 2));
        const crashBondEndured = applyGuardedSelfDamage(a, crashDmg, a.isDummy ? 1 : 0);
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 650, sid);
        if (crashBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, isP, sid);
        }
      }
      return { fl: 0 };
    }

    const mewForceSuper = isMewSuperEffectiveActor(a, isP);

    // Absorb / Immunity abilities (bypassed when Mew has full legendary birds + Mewtwo resonance)
    if (!mewForceSuper && effMoveType === '전기' && defAb === 'lightning_rod') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 피뢰침이 전기 기술을 흡수했다!`, 700, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '전기' && defAb === 'volt_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 축전으로 전기 공격을 흡수해 체력을 회복했다!`, 700, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '물' && defAb === 'water_absorb') {
      const heal = Math.max(1, Math.floor(d.maxHp / 4));
      d.hp = Math.min(d.maxHp, d.hp + heal);
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 저수로 물 공격을 흡수해 체력을 회복했다!`, 700, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '물' && defAb === 'storm_drain') {
      d.stg.spa = Math.min(6, d.stg.spa + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${d.nm}의 마중물이 물 기술을 흡수해 특수공격이 올랐다!`, 700, sid);
      return { fl: 0 };
    }
    if (!mewForceSuper && effMoveType === '불꽃' && defAb === 'flash_fire') {
      d.flashFireBoosted = true;
      battleSound.powerUp();
      syncUi();
      await say(`${d.nm}의 타오르는불꽃으로 불꽃의 위력이 올라갔다!`, 700, sid);
      return { fl: 0 };
    }

    if (wType === 'RAIN' && effMoveType === '불꽃') {
      await say('시작의 바다의 강한 비로 불꽃 공격이 사라졌다!', 700, sid);
      return { fl: 0 };
    }
    if (wType === 'SUN_EX' && effMoveType === '물') {
      await say('끝의 대지의 강렬한 햇살로 물 공격이 증발했다!', 700, sid);
      return { fl: 0 };
    }
    if (calcEff(m, a, d, isP) === 0) {
      if (defAb === 'levitate' && effMoveType === '땅' && !m.hitFly) {
        await say(`${d.nm}의 부유 특성 덕분에 땅 타입 공격이 닿지 않는다!`, 700, sid);
      } else {
        await say(`${d.nm}에게는 효과가 없는 것 같다...`, 700, sid);
      }
      if (m.name === '무릎차기' && a.hp > 0) {
        const crashDmg = Math.max(1, Math.floor(a.maxHp / 2));
        const crashBondEndured = applyGuardedSelfDamage(a, crashDmg, a.isDummy ? 1 : 0);
        battleSound.hit(1.5);
        syncUi();
        await say(`${josa(a.nm, '은', '는')} 기세가 남아 지면에 세게 부딪혔다!`, 650, sid);
        if (crashBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, isP, sid);
        }
      }
      return { fl: 0 };
    }
    if (d.berserkPerfect && (d.berserkRootShieldHits ?? 0) > 0) {
      d.berserkRootShieldHits = Math.max(0, (d.berserkRootShieldHits ?? 1) - 1);
      battleSound.berserkEyeFlash();
      triggerQuake();
      if (arenaEl && fxCv) {
        await runBerserkRootShieldFx(arenaEl, fxCv, dc);
      } else {
        await wait(700);
      }
      if (sid !== sessionRef.current) return { fl: 0 };
      syncUi();
      await say(
        `검붉은 거목의 뿌리가 솟아올라 ${m.name}의 데미지를 완전히 막아냈다! (남은 결계: ${d.berserkRootShieldHits}회)`,
        1050,
        sid
      );
      if (d.berserkRootShieldHits === 0 && sid === sessionRef.current) {
        await say('거목의 뿌리 결계가 모두 부서졌다! 이제부터 공격 데미지가 통한다!', 850, sid);
      }
      return { fl: 0 };
    }

    if (m.name === '미스트볼' || m.name === '라스트퍼지') {
      if (isP) snapRef.current.pLatiSigCount = (snapRef.current.pLatiSigCount ?? 0) + 1;
      else snapRef.current.eLatiSigCount = (snapRef.current.eLatiSigCount ?? 0) + 1;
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
    let wishTrioEnduredNow = false;
    let battleBondEnduredNow = false;
    let disguiseTriggeredNow = false;
    let knockedNow = false;

    const isCustomGreninjaSlash =
      m.name === '풀베기' ||
      (m.name === '제비반환' && (a.id === 10117 || a.id === 658 || Boolean(a.ash)));

    for (let h = 0; h < hits; h++) {
      if (d.hp <= 0 || wishTrioEnduredNow || battleBondEnduredNow || sid !== sessionRef.current) break;
      const atkCls =
        m.name === '화룡점정' ||
        m.name === '암흑강타' ||
        m.name === '성스러운불꽃' ||
        m.name === '에어로블라스트' ||
        isCustomGreninjaSlash ||
        CANVAS_DASH_CONTACT_MOVES.has(m.name)
          ? ''
          : m.ds
            ? isP
              ? 'a-dp'
              : 'a-de'
            : isP
              ? 'a-ap'
              : 'a-ae';
      if (isP) setPlayerAnimClass(atkCls);
      else setEnemyAnimClass(atkCls);

      await runFxSafe(() => {
        if (
          [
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
            '치기치기',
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
            '파워휩',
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
            '물거품아리아',
            '플레어송',
            '무릎차기',
            '블레이즈킥',
            '고스트다이브',
            '에어로블라스트',
            '성스러운불꽃',
            '액셀브레이크',
            '이라이트닝',
          ].includes(m.name)
        ) {
          triggerQuake();
        }
        if (isP) setEnemyAnimClass('a-hit');
        else setPlayerAnimClass('a-hit');

        const res = dmgCalc(a, d, m, isP);
        le = res.ef;

        if (defAb === 'disguise' && !d.disguiseBroken && res.ef > 0) {
          d.disguiseBroken = true;
          disguiseTriggeredNow = true;
          const maskRecoil = Math.min(d.hp, Math.max(1, Math.floor(d.maxHp / 8)));
          d.hp = Math.max(0, d.hp - maskRecoil);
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
        let zygardeEnduredNow = false;
        if (!d.isDummy && d.hp > 0 && nextHp <= 0 && d.swarmChange && !d.zygarde100) {
          nextHp = 1;
          zygardeEnduredNow = true;
        }
        if (!d.isDummy && d.hp > 0 && nextHp <= 0 && !zygardeEnduredNow && canBattleBondEndure(d)) {
          nextHp = 1;
          battleBondEnduredNow = true;
          d.battleBondEnduredUsed = true;
        }
        const defTeamForWish = isP ? snapRef.current.et : snapRef.current.pt;
        const defWishUsed = isP
          ? Boolean(snapRef.current.eWishTrioUsed)
          : Boolean(snapRef.current.pWishTrioUsed);
        if (
          !d.isDummy &&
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
          if (isP) snapRef.current.eWishTrioUsed = true;
          else snapRef.current.pWishTrioUsed = true;
        }
        const act = d.isDummy ? res.dmg : d.hp - nextHp;
        d.hp = nextHp;
        td += act;
        if (m.knockOff && d.hp > 0 && act > 0 && !d.knocked) {
          d.knocked = true;
          knockedNow = true;
        }
        if ((effMoveType === '불꽃' || m.name === '열탕') && d.sts === 'FRZ') d.sts = 0;
        battleSound.hit(res.ef, SIGNATURE_MOVES.has(m.name));
        syncUi();
        if (zygardeEnduredNow && d.hp === 1) {
          // Will announce right after hit animation settles
        }
      });

      if (isP) {
        setPlayerAnimClass('');
        setEnemyAnimClass('');
      } else {
        setEnemyAnimClass('');
        setPlayerAnimClass('');
      }

      if (disguiseTriggeredNow) {
        disguiseTriggeredNow = false;
        await say(`${d.nm}의 탈이 대신 공격을 막아내고 벗겨졌다!`, 650, sid);
        if (sid !== sessionRef.current) return { fl: 0 };
      }
    }

    if (sid !== sessionRef.current) return { fl: 0 };
    if (d.illusionTarget && (td > 0 || d.hp <= 0)) {
      d.illusionTarget = undefined;
      syncUi();
      if (d.hp > 0) {
        await say(`${d.nm}의 일루전이 풀려 정체가 드러났다!`, 650, sid);
      }
    }
    if (msTriggered) await say(`${d.nm}의 멀티스케일로 데미지가 약해졌다!`, 550, sid);
    if (thickFatTriggered) await say(`${d.nm}의 두꺼운지방으로 데미지가 약해졌다!`, 520, sid);
    if (solidRockTriggered) await say(`${d.nm}의 하드록으로 데미지가 경감되었다!`, 520, sid);
    if (d.swarmChange && !d.zygarde100 && d.hp === 1 && td > 0) {
      await say(`${josa(d.nm, '은', '는')} 수많은 셀의 의지로 체력을 1 남기고 견뎌냈다!`, 650, sid);
    } else if (sturdyTriggered && d.hp === 1) {
      await say(`${josa(d.nm, '은', '는')} 옹골참으로 버텨냈다!`, 580, sid);
    }
    if (wishTrioEnduredNow && d.hp === 1) {
      await say(`${josa(d.nm, '은', '는')} 기절 직전 환상의 공명으로 체력을 1 남기고 버텼다!`, 700, sid);
    }
    if (hits > 1) await say(`${hits}번 맞았다!`, 550, sid);
    if (acr) await say('급소에 맞았다!', 520, sid);
    if (le >= 2) await say('효과가 굉장했다!', 600, sid);
    else if (le < 1) await say('효과가 별로인 듯하다...', 600, sid);
    if (knockedNow && d.hp > 0) {
      await say(`${d.nm}의 지닌 도구를 탁쳐서 떨어뜨렸다!`, 550, sid);
    }
    if (battleBondEnduredNow && d.hp === 1 && sid === sessionRef.current) {
      await triggerBattleBondEndureRevive(d, !isP, sid);
    }

    // Contact & Hit-Reactive Abilities
    if (td > 0 && sid === sessionRef.current) {
      if (d.hp > 0 && effMoveType === '악' && resolvePokemonAbilityId(d) === 'justified' && d.stg.atk < 6) {
        d.stg.atk = Math.min(6, d.stg.atk + 1);
        battleSound.statStage(true);
        syncUi();
        await say(`${d.nm}의 정의의마음으로 공격이 올랐다!`, 540, sid);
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
        await say(`${josa(a.nm, '은', '는')} ${d.nm}의 까칠한피부에 상처를 입었다!`, 560, sid);
        if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, isP, sid);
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
        await say(`${d.nm}의 유폭으로 ${a.nm}에게 폭발 데미지가 들어갔다!`, 620, sid);
        if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
          await triggerBattleBondEndureRevive(a, isP, sid);
        }
      }
    }

    if (m.dr && td > 0) {
      a.hp = Math.min(a.maxHp, a.hp + Math.max(1, Math.floor(td * m.dr)));
      battleSound.heal();
      syncUi();
      await say(`${d.nm}의 체력을 흡수했다!`, 550, sid);
    }
    if (m.rc && td > 0 && atkAb !== 'magic_guard') {
      const atkBondEndured = applyGuardedSelfDamage(
        a,
        Math.max(1, Math.floor(td * m.rc)),
        a.isDummy ? 1 : 0
      );
      syncUi();
      await say(`${josa(a.nm, '은', '는')} 반동으로 데미지를 입었다!`, 600, sid);
      if (atkBondEndured && a.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(a, isP, sid);
      }
    }
    if (m.selfUp && a.hp > 0) {
      for (const [k, v] of Object.entries(m.selfUp) as Array<[StatKey, number]>) {
        if (a.stg[k] < 6) {
          a.stg[k] = Math.min(6, a.stg[k] + v);
          battleSound.statStage(true, v >= 2);
          syncUi();
          await say(`${a.nm}의 ${josa(STAT_KO[k], '이', '가')} 올랐다!`, 500, sid);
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
          await say(`${josa(a.nm, '은', '는')} 너무 지쳐서 혼란에 빠졌다!`, 600, sid);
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
        await say(`${josa(d.nm, '은', '는')} 혼란에 빠졌다!`, 550, sid);
      } else if (m.ef.t === 'fl') {
        fl = 1;
      }
    }

    const activeTeam = isP ? snapRef.current.pt : snapRef.current.et;

    if (!options?.isSummonedLatios && m.name === '라스트퍼지' && isLatiosMon(a) && a.hp > 0 && sid === sessionRef.current) {
      const hasLatiasPartner = activeTeam.some((mon) => isLatiasMon(mon) && mon.hp > 0);
      if (hasLatiasPartner) {
        const healAmt = Math.max(1, Math.floor(a.maxHp / 3));
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        battleSound.heal();
        if (isP) setPlayerAnimClass('eon-heal');
        else setEnemyAnimClass('eon-heal');
        syncUi();
        if (arenaEl && fxCv) {
          await runHealFx(arenaEl, fxCv, ac);
        } else {
          await wait(620);
        }
        if (isP) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        await say('라티아스가 회복을 시켜주었다!', 800, sid);
        if (sid !== sessionRef.current) return { fl };
      }
    }

    if (!options?.isSummonedLatios && m.name === '미스트볼' && isLatiasMon(a) && a.hp > 0 && sid === sessionRef.current) {
      const latiosPartner = activeTeam.find((mon) => isLatiosMon(mon) && mon.hp > 0);
      if (latiosPartner) {
        await say('라티오스가 부름을 받았습니다!', 700, sid);
        if (sid !== sessionRef.current) return { fl };

        if (isP) setPlayerAnimClass('eon-soar');
        else setEnemyAnimClass('eon-soar');
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'DEPART');
        } else {
          await wait(520);
        }
        if (sid !== sessionRef.current) {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
          return { fl };
        }

        const summonSpriteMon: Pokemon = { ...latiosPartner };
        if (isP) {
          setPlayerOverrideMon(summonSpriteMon);
          setPlayerAnimClass('eon-descend');
        } else {
          setEnemyOverrideMon(summonSpriteMon);
          setEnemyAnimClass('eon-descend');
        }
        battleSound.powerUp();
        if (arenaEl && fxCv) {
          await runEonTagFx(arenaEl, fxCv, ac, 'SUMMON');
        } else {
          await wait(560);
        }
        if (isP) setPlayerAnimClass('');
        else setEnemyAnimClass('');
        if (sid !== sessionRef.current) {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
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
          const summonRes = await execAtk(summonActor, d, lusterMove, isP, sid, {
            isSummonedLatios: true,
          });
          if (summonRes.fl) fl = 1;
        } else {
          if (isP) snapRef.current.pLatiSigCount = (snapRef.current.pLatiSigCount ?? 0) + 1;
          else snapRef.current.eLatiSigCount = (snapRef.current.eLatiSigCount ?? 0) + 1;
          await say(`${isP ? '' : '상대 '}${summonActor.nm}의 ${lusterMove.name}!`, 480, sid);
          if (sid === sessionRef.current) {
            battleSound.signatureMove(lusterMove.name, false);
            if (arenaEl && fxCv) {
              await runMoveFx(arenaEl, fxCv, lusterMove, ac, dc, summonActor, () => {
                battleSound.hit(calcEff(lusterMove, summonActor, d, isP), true);
              }, aw);
            }
          }
        }

        if (sid === sessionRef.current) {
          if (isP) setPlayerAnimClass('eon-soar');
          else setEnemyAnimClass('eon-soar');
          await wait(240);
          if (isP) {
            setPlayerOverrideMon(null);
            setPlayerAnimClass('eon-descend');
          } else {
            setEnemyOverrideMon(null);
            setEnemyAnimClass('eon-descend');
          }
          if (arenaEl && fxCv) {
            await runEonTagFx(arenaEl, fxCv, ac, 'RETURN');
          } else {
            await wait(480);
          }
          if (isP) setPlayerAnimClass('');
          else setEnemyAnimClass('');
          await say(`${josa(a.nm, '이', '가')} 필드로 돌아왔다!`, 600, sid);
        } else {
          setPlayerOverrideMon(null);
          setEnemyOverrideMon(null);
          return { fl };
        }
      }
    }

    if (!options?.isSummonedLatios && (m.name === '미스트볼' || m.name === '라스트퍼지')) {
      await triggerAutoLatiMega(isP, sid);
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
          const assistSide: 'player' | 'enemy' = isP ? 'player' : 'enemy';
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
              : { x: ac.x + (isP ? 120 : 96), y: ac.y };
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
            const regiRes = await execAtk(summonActor, d, stabMove, isP, sid, {
              isSummonedRegi: true,
            });
            if (regiRes.fl) fl = 1;
          } else {
            await say(`${isP ? '' : '상대 '}${summonActor.nm}의 ${stabMove.name}!`, 480, sid);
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
                    battleSound.hit(calcEff(stabMove, summonActor, d, isP), true);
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
      const mewSide: 'player' | 'enemy' = isP ? 'player' : 'enemy';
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
        const mewRes = await execAtk(mewActor, d, coMove, isP, sid, {
          isSummonedMew: true,
        });
        if (mewRes.fl) fl = 1;
      } else {
        await say(`${isP ? '' : '상대 '}${mewActor.nm}의 ${coMove.name}!`, 460, sid);
        if (sid === sessionRef.current) {
          if (SIGNATURE_MOVES.has(coMove.name)) {
            battleSound.signatureMove(coMove.name, false);
          } else {
            battleSound.moveSfx(coMove);
          }
          const mewWrap = isP ? mewPlayerWrapRef.current : mewEnemyWrapRef.current;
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
                battleSound.hit(calcEff(coMove, mewActor, d, isP), true);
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
            const res = dmgCalc(yveltalActor, d, doomMove, isP);
            doomEff = res.ef;
            doomCrit = res.cr ? 1 : 0;
            doomBondEndured = applyGuardedSelfDamage(d, res.dmg, d.isDummy ? 1 : 0);
            if (isP) setEnemyAnimClass('a-hit');
            else setPlayerAnimClass('a-hit');
            battleSound.hit(res.ef, true);
            syncUi();
          };

          if (arenaEl && fxCv) {
            await runYveltalDoomSphereFx(arenaEl, fxCv, dc, applyDoomHit, isP);
          } else {
            await wait(700);
            applyDoomHit();
          }

          if (isP) setEnemyAnimClass('');
          else setPlayerAnimClass('');
          if (sid !== sessionRef.current) return { fl };
          if (doomCrit) await say('급소에 맞았다!', 460, sid);
          if (doomEff >= 2) await say('효과가 굉장했다!', 500, sid);
          else if (doomEff < 1 && doomEff > 0) await say('효과가 별로인 듯하다...', 500, sid);
          if (doomBondEndured && d.hp === 1 && sid === sessionRef.current) {
            await triggerBattleBondEndureRevive(d, !isP, sid);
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
      const defTeam = isP ? snapRef.current.et : snapRef.current.pt;
      const dCanonId = getCanonicalSpeciesId(d.id);
      const partners = WISH_SEA_FOREST_IDS.filter((id) => id !== dCanonId)
        .map((id) => defTeam.find((mon) => getCanonicalSpeciesId(mon.id) === id))
        .filter((mon): mon is Pokemon => Boolean(mon));

      if (partners.length === 2) {
        const defSide: 'player' | 'enemy' = isP ? 'enemy' : 'player';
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
              const res = dmgCalc(actor, a, doomMove, !isP);
              hitEf = res.ef;
              hitCr = res.cr ? 1 : 0;
              wishBondEndured = applyGuardedSelfDamage(a, res.dmg, a.isDummy ? 1 : 0);
              if (isP) setPlayerAnimClass('a-hit');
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
            if (isP) setPlayerAnimClass('');
            else setEnemyAnimClass('');
            if (sid !== sessionRef.current) break;
            if (hitCr) await say('급소에 맞았다!', 460, sid);
            if (hitEf >= 2) await say('효과가 굉장했다!', 500, sid);
            else if (hitEf < 1 && hitEf > 0) await say('효과가 별로인 듯하다...', 500, sid);
            if (wishBondEndured && a.hp === 1 && sid === sessionRef.current) {
              await triggerBattleBondEndureRevive(a, isP, sid);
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
              const res = dmgCalc(actor, a, surfMove, !isP);
              hitEf = res.ef;
              hitCr = res.cr ? 1 : 0;
              surfBondEndured = applyGuardedSelfDamage(a, res.dmg, a.isDummy ? 1 : 0);
              if (isP) setPlayerAnimClass('a-hit');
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
            if (isP) setPlayerAnimClass('');
            else setEnemyAnimClass('');
            if (sid !== sessionRef.current) break;
            if (hitCr) await say('급소에 맞았다!', 460, sid);
            if (hitEf >= 2) await say('효과가 굉장했다!', 500, sid);
            else if (hitEf < 1 && hitEf > 0) await say('효과가 별로인 듯하다...', 500, sid);
            if (surfBondEndured && a.hp === 1 && sid === sessionRef.current) {
              await triggerBattleBondEndureRevive(a, isP, sid);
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

  const endTurn = async (m: Pokemon, o: Pokemon, sid: number) => {
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    const isPlayerMon = m === pMon();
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
      await say(msg, 540, sid);
      if (bondEndured && m.hp === 1 && sid === sessionRef.current) {
        await triggerBattleBondEndureRevive(m, isPlayerMon, sid);
      }
    };

    if (effW === 'HAIL' && !m.tp.includes('얼음') && mAb !== 'magic_guard') {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 16)),
        `${josa(m.nm, '은', '는')} 싸라기눈에 데미지를 입었다!`
      );
    }
    if (m.hp > 0 && effW === 'SAND' && !m.tp.includes('바위') && !m.tp.includes('땅') && !m.tp.includes('강철') && mAb !== 'magic_guard' && sid === sessionRef.current) {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 16)),
        `${josa(m.nm, '은', '는')} 모래바람에 데미지를 입었다!`
      );
    }
    if (m.hp > 0 && mAb === 'solar_power' && (effW === 'SUN' || effW === 'SUN_EX') && sid === sessionRef.current) {
      await applyEndTurnDmg(
        Math.max(1, Math.floor(m.maxHp / 8)),
        `${m.nm}의 선파워로 체력이 줄어들었다!`
      );
    }
    if (m.hp > 0 && snapRef.current.terrain?.type === 'GRASSY' && m.hp < m.maxHp && sid === sessionRef.current) {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.floor(m.maxHp / 16)));
      battleSound.heal();
      syncUi();
      await say(`그래스필드로 ${m.nm}의 체력이 조금 회복되었다!`, 480, sid);
    }
    if (m.hp > 0 && mAb === 'hydration' && (effW === 'RAIN' || effW === 'RAIN_BASE') && m.sts !== 0 && sid === sessionRef.current) {
      m.sts = 0;
      m.slp = 0;
      m.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`${m.nm}의 촉촉바디로 상태이상이 말끔히 회복되었다!`, 520, sid);
    }
    if (m.hp <= 0 || sid !== sessionRef.current) return;
    if (mAb !== 'magic_guard') {
      if (m.sts === 'BRN') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 16)),
          `${josa(m.nm, '은', '는')} 화상 데미지를 입었다!`
        );
      } else if (m.sts === 'PSN') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 8)),
          `${josa(m.nm, '은', '는')} 독 데미지를 입었다!`
        );
      } else if (m.sts === 'TOX') {
        await applyEndTurnDmg(
          Math.max(1, Math.floor((m.maxHp / 16) * m.tox++)),
          `${josa(m.nm, '은', '는')} 맹독 데미지를 입었다!`
        );
      }
      if (m.hp > 0 && m.cursed && sid === sessionRef.current) {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 4)),
          `${josa(m.nm, '은', '는')} 저주로 인해 체력이 깎였다!`,
          () => battleSound.statusMove('TOX')
        );
      }
      if (m.hp > 0 && m.seed && o && o.hp > 0 && sid === sessionRef.current) {
        const d = Math.max(1, Math.floor(m.maxHp / 8));
        await applyEndTurnDmg(
          d,
          `${m.nm}의 체력이 씨뿌리기로 흡수되었다!`,
          undefined,
          (actual) => {
            o.hp = Math.min(o.maxHp, o.hp + actual);
          }
        );
      }
      if (m.hp > 0 && o && o.hp > 0 && oAb === 'bad_dreams' && m.sts === 'SLP' && sid === sessionRef.current) {
        await applyEndTurnDmg(
          Math.max(1, Math.floor(m.maxHp / 8)),
          `${o.nm}의 나이트메어로 ${m.nm}에게 악몽 데미지가 들어갔다!`,
          () => battleSound.statusMove('TOX')
        );
      }
    }
    if (m.hp > 0 && mAb === 'speed_boost' && m.stg.spe < 6 && sid === sessionRef.current) {
      m.stg.spe = Math.min(6, m.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${m.nm}의 가속으로 스피드가 올랐다!`, 480, sid);
    }
  };

  const applyIncarnatePactEndTurn = async (
    actor: Pokemon,
    actorTeam: Pokemon[],
    target: Pokemon,
    targetIsPlayer: boolean,
    sid: number
  ) => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      snapRef.current.fs ||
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
    const targetWrap = targetIsPlayer ? playerWrapRef.current : enemyWrapRef.current;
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

  const triggerLegendaryEncounter = (
    defeatedStage: StageId,
    nextStage: StageId | 'CHAMPION',
    group: LegendaryDraftState['group']
  ) => {
    const payload: LegendaryDraftState = { defeatedStage, nextStage, group };
    if (snapRef.current.arceusEventDone) {
      legendaryDraftRef.current = payload;
      battleSound.uiMenu('CONFIRM');
      setLegendaryDraft(payload);
      return;
    }
    encounterRef.current = payload;
    battleSound.powerUp();
    setEncounterDraft(payload);
  };

  const triggerXerneasYveltalKoSynergy = async (
    attacker: Pokemon,
    attackerTeam: Pokemon[],
    isPlayerAnchor: boolean,
    sid: number
  ) => {
    if (sid !== sessionRef.current || attacker.hp <= 0) return;
    if (!hasXerneasYveltalSynergy(attackerTeam)) return;
    const cid = getCanonicalSpeciesId(attacker.id);
    if (cid !== 716 && cid !== 717) return;
    const activeWeather = snapRef.current.w?.type;
    if (cid === 716 && activeWeather === 'BLOOD_MOON') return;
    if (cid === 717 && activeWeather === 'LIFE_HUNT') return;
    const arenaEl = arenaRef.current;
    const fxCv = fxCanvasRef.current;
    const anchorWrap = isPlayerAnchor ? playerWrapRef.current : enemyWrapRef.current;
    const anchorPt =
      arenaEl && anchorWrap ? getElementCenter(arenaEl, anchorWrap) : { x: 420, y: 210 };

    if (cid === 716) {
      await say('제르네아스의 쓰러뜨리기에 호응해 하늘에서 이벨타르가 날아왔다!', 620, sid);
      if (sid !== sessionRef.current) return;
      battleSound.powerUp();
      if (arenaEl && fxCv) {
        await runYveltalSkyEventFx(arenaEl, fxCv, anchorPt, 'DESCEND', isPlayerAnchor);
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
        await runYveltalSkyEventFx(arenaEl, fxCv, anchorPt, 'ASCEND', isPlayerAnchor);
      } else {
        await wait(550);
      }
      if (sid !== sessionRef.current) return;
      await say('이벨타르는 다시 핏빛 하늘 위로 날아올랐다!', 600, sid);
    } else {
      await say('이벨타르의 쓰러뜨리기에 호응해 뒤쪽에서 제르네아스가 나타났다!', 620, sid);
      if (sid !== sessionRef.current) return;
      battleSound.heal();
      if (arenaEl && fxCv) {
        await runXerneasWorldTreeFx(arenaEl, fxCv, anchorPt, isPlayerAnchor);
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

  const tryJohtoBeastRevive = async (sid: number): Promise<boolean> => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.pJohtoReviveUsed ||
      snapRef.current.playerReviveLocked
    ) {
      return false;
    }
    const pt = snapRef.current.pt;
    if (!hasJohtoTowerSynergy(pt)) return false;
    const allBeastsFainted = JOHTO_BEAST_IDS.every((id) =>
      pt.some((m) => getCanonicalSpeciesId(m.id) === id && m.hp <= 0)
    );
    if (!allBeastsFainted) return false;

    snapRef.current.pJohtoReviveUsed = true;
    battleSound.uiMenu('GIMMICK', true);
    await say(
      '✨ 불탄탑의 공명! 라이코·엔테이·스이쿤이 모두 쓰러지자 루기아와 칠색조의 수호의 힘이 깃든다!',
      1050,
      sid
    );
    if (sid !== sessionRef.current) return false;

    const picked = await new Promise<number[]>((resolve) => {
      reviveResolverRef.current = resolve;
      setRevivePrompt({ maxCount: 1, source: 'JOHTO_BEASTS' });
    });
    if (sid !== sessionRef.current) return false;

    const idx = picked[0];
    const target = typeof idx === 'number' ? pt[idx] : undefined;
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

    if (idx === snapRef.current.pi) {
      setPlayerAnimClass('');
      ballBurst(true, '#fbbf24');
    }
    battleSound.heal();
    syncUi();
    await say(
      `루기아와 칠색조의 축복으로 ${target.nm}의 체력이 완전히 회복되며 부활했다!`,
      950,
      sid
    );
    return true;
  };

  const chkFnt = async (sid: number): Promise<boolean> => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      encounterRef.current ||
      stageWonRef.current
    ) {
      return true;
    }
    const p = pMon();
    const e = eMon();

    if (
      p.hp > 0 &&
      p.hp <= p.maxHp * 0.5 &&
      p.swarmChange &&
      !p.zygarde100
    ) {
      await transformZygarde100(p, sid);
      if (sid !== sessionRef.current) return true;
    }

    if (e.hp <= 0) {
      const willReviveBerserk100 = Boolean(e.canReviveBerserk100);
      const willReviveMegaSceptile = Boolean(e.canReviveMegaSceptile);
      const isSawyerMegaSceptileFinisher =
        snapRef.current.stage === 'SAWYER' &&
        e.id === 10065 &&
        !willReviveMegaSceptile;
      const wasBerserkZygarde = Boolean(e.berserkZygarde);
      if (willReviveBerserk100) {
        e.canReviveBerserk100 = false;
      } else if (e.berserkZygarde) {
        setBerserkEyeActive(false);
        e.berserkZygarde = false;
        e.berserkPerfect = false;
        e.berserkRootShieldHits = 0;
        e.zygarde100 = false;
        e.id = 718;
        e.sd = 'zygarde';
        e.nm = '지가르데';
        e.formLabel = '50% 폼 · 제어 회복';
        e.sc = 1.48;
        ballBurst(false, '#22c55e');
        battleSound.heal();
        syncUi();
        await say('붉은 폭주의 기운이 걷히며 폭주 지가르데가 원래의 지가르데로 돌아왔다!', 1400, sid);
        if (sid !== sessionRef.current) return true;
      }
      if (wasBerserkZygarde) {
        battleSound.zygardeHeavyCollapse();
        triggerQuake();
      }
      if (isSawyerMegaSceptileFinisher) {
        if (p.hp > 0 && getCanonicalSpeciesId(p.id) === 658 && !p.ash) {
          p.ash = 1;
          applyAshGreninjaTransform(p);
          syncUi();
        }
        setEnemyAnimClass('');
        await say('지우개굴닌자가 최후의 일격을 준비하며 공중으로 뛰어올랐다!', 650, sid);
        if (sid !== sessionRef.current) return true;
        setPlayerAnimClass('a-ap');
        await wait(240);
        if (sid !== sessionRef.current) return true;
        setPlayerAnimClass('ash-leap-air');
        battleSound.playGimmickSfx('BOND', 10117);

        const arenaEl = arenaRef.current;
        const fxCv = fxCanvasRef.current;
        const pw = playerWrapRef.current;
        const ew = enemyWrapRef.current;
        const ac = arenaEl && pw ? getElementCenter(arenaEl, pw) : { x: 200, y: 200 };
        const dc = arenaEl && ew ? getElementCenter(arenaEl, ew) : { x: 500, y: 150 };
        await runAshGreninjaGiantShurikenFinisherFx(
          arenaEl,
          fxCv,
          ac,
          dc,
          () => {
            if (sid !== sessionRef.current) return;
            battleSound.signatureMove('물수리검', true);
          },
          () => {
            if (sid !== sessionRef.current) return;
            e.id = 254;
            e.sd = 'sceptile';
            e.nm = '나무킹';
            e.tp = ['풀'];
            e.ot = ['풀'];
            e.mS = 0;
            e.lr = 0;
            e.abilityId = 'overgrow';
            e.sc = 1.08;
            e.formLabel = undefined;
            syncUi();
          },
          () => {
            if (sid !== sessionRef.current) return;
            setEnemyAnimClass('fnt');
            setPlayerAnimClass('');
          }
        );
        if (sid !== sessionRef.current) return true;
        setPlayerAnimClass('');
        setEnemyAnimClass('fnt');
        await say('3단계로 거대해진 물수리검이 화면을 뒤덮는 대폭발을 일으켰다!!', 750, sid);
        if (sid !== sessionRef.current) return true;
        await say('자욱한 수증기가 걷히자, 메가나무킹은 원래의 나무킹으로 돌아와 쓰러졌다!', 950, sid);
        if (sid !== sessionRef.current) return true;
      } else {
        setEnemyAnimClass('fnt');
        await say(`상대의 ${josa(e.nm, '은', '는')} 쓰러졌다!`, 800, sid);
        if (sid !== sessionRef.current) return true;
      }

      if (p.hp > 0 && p.heroForm && !p.heroTransformed) {
        if (p.heroForm === 'ZACIAN') {
          await say('자시안이 첫 쓰러뜨리기를 달성해 녹슨검이 눈부시게 빛난다!', 700, sid);
          await playEvoFx(
            true,
            '#38bdf8',
            '#fde047',
            () => {
              applyHeroCrownedTransform(p);
              p.stg.atk = Math.min(6, p.stg.atk + 1);
              syncUi();
            },
            sid,
            'HERO'
          );
          await say('자시안은 검왕 자시안으로 각성했다! (공격 1단계 상승!)', 900, sid);
        } else {
          await say('자마젠타가 첫 쓰러뜨리기를 달성해 녹슨방패가 눈부시게 빛난다!', 700, sid);
          await playEvoFx(
            true,
            '#ef4444',
            '#fde047',
            () => {
              applyHeroCrownedTransform(p);
              p.stg.def = Math.min(6, p.stg.def + 1);
              syncUi();
            },
            sid,
            'HERO'
          );
          await say('자마젠타는 방패왕 자마젠타로 각성했다! (방어 1단계 상승!)', 900, sid);
        }
        if (sid !== sessionRef.current) return true;
      }

      if (p.hp > 0 && p.battleBond && !p.ash) {
        p.ash = 1;
        await say('개굴닌자가 첫 쓰러뜨리기를 달성해 트레이너와의 유대가 강하게 공명한다!', 700, sid);
        await playEvoFx(
          true,
          '#38bdf8',
          '#ef4444',
          () => {
            applyAshGreninjaTransform(p);
            if (snapRef.current.stage !== 'SAWYER') {
              p.ashWaterVeilHits = Math.max(p.ashWaterVeilHits ?? 0, 1);
              p.ashWaterVeilSurge = 1;
              p.ashWaterVeilBlocking = false;
            }
            battleSound.statStage(true, true);
            syncUi();
          },
          sid,
          'BOND'
        );
        if (sid !== sessionRef.current) return true;
        await say(
          snapRef.current.stage !== 'SAWYER'
            ? '특성 유대변화로 지우개굴닌자로 변신했다! (체력 +30 · 공격 2단계 · 방어·특방 1단계 상승 · 특공 80 공격 전환 · 기술배치 변경 · 물수리검 강화 · 물보라 보호막 1회!)'
            : '특성 유대변화로 지우개굴닌자로 변신했다! (체력 +30 · 공격 2단계 · 방어·특방 1단계 상승 · 특공 80 공격 전환 · 기술배치 변경 · 물수리검 강화!)',
          900,
          sid
        );
      }

      if (!e.isDummy && p.hp > 0 && sid === sessionRef.current) {
        await triggerXerneasYveltalKoSynergy(p, snapRef.current.pt, true, sid);
        if (sid !== sessionRef.current) return true;
      }

      if (e.isDummy) {
        setEnemyAnimClass('');
        ballBurst(false, '#4ade80');
        e.hp = e.maxHp;
        e.sts = 0;
        e.slp = 0;
        e.tox = 0;
        e.cf = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.eva = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say('훈련용 허수아비의 체력이 다시 차오르며 부활했다!', 750, sid);
        return true;
      }

      if (willReviveBerserk100) {
        battleSound.stopBgm(true, 2.6);
        await say(
          '플라드리: "아직 끝나지 않았다...! 대지의 분노와 함께 완전한 모습으로 깨어나라, 지가르데!!"',
          2800,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#dc2626');
        battleSound.zygardeHeavyEntry();
        triggerQuake();
        await playEvoFx(
          false,
          '#dc2626',
          '#09090b',
          () => {
            e.id = 10120;
            e.sd = 'zygarde-complete';
            e.nm = '폭주 지가르데(100%폼)';
            e.formLabel = 'XYZ 폭주 퍼펙트폼';
            e.tp = ['드래곤', '땅'];
            e.ot = ['드래곤', '땅'];
            e.sc = 1.61;
            e.dm = 'dot-f';
            e.berserkZygarde = true;
            e.berserkPerfect = true;
            e.zygarde100 = true;
            e.berserkRootShieldHits = 2;
            e.maxHp = 401;
            e.hp = 401;
            e.sts = 0;
            e.cf = 0;
            e.slp = 0;
            e.tox = 0;
            e.seed = 0;
            e.cursed = 0;
            e.taunt = 0;
            e.roosted = false;
            e.chargingMove = null;
            e.turnsOnField = 0;
            e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
            e.eva = 0;
            e.st.atk = calcStat(130);
            e.st.def = calcStat(121);
            e.st.spa = calcStat(115);
            e.st.spd = calcStat(105);
            e.st.spe = calcStat(100);
            e.mv.forEach((mv) => {
              mv.cp = mv.pp;
            });
            syncUi();
          },
          sid,
          'ZYGARDE'
        );
        if (sid !== sessionRef.current) return true;

        battleSound.playBgm('LYSANDRE_ZYGARDE_100');
        battleSound.zygardeLowCry();
        triggerBerserkEyePulse();
        await say(
          '검붉은 거목의 뿌리가 대지를 뚫고 솟아오르며 폭주 지가르데(100%폼)으로 다시 부활했다!!',
          1400,
          sid
        );
        if (sid !== sessionRef.current) return true;
        await say(
          '거목의 뿌리 결계가 전개되었다! (처음 공격 2회 데미지 무효 · 상태이상 변화기는 적용)',
          1200,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          await tryJohtoBeastRevive(sid);
          if (sid !== sessionRef.current) return true;
          if (pMon().hp > 0) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 플라드리 박사에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (e.canReviveMMY) {
        e.canReviveMMY = false;
        await say(
          '비주기: "아직 끝나지 않았다... 유전자의 정점에 선 자여, 진정한 힘으로 다시 깨어나라!!"',
          2400,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#e879f9');
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.eva = 0;
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say(`쓰러졌던 ${e.nm}가 초사이코 에너지로 다시 일어섰다!`, 950, sid);
        if (sid !== sessionRef.current) return true;

        await say('비주기의 메가링과 뮤츠나이트Y가 강렬한 핑크빛 섬광으로 공명한다!', 800, sid);
        if (sid !== sessionRef.current) return true;
        await playEvoFx(
          false,
          '#e879f9',
          '#38bdf8',
          () => {
            e.id = 10044;
            e.sd = 'mewtwo-megay';
            e.nm = '메가뮤츠 Y';
            e.tp = ['에스퍼'];
            e.ot = ['에스퍼'];
            e.mMX = 0;
            e.mMY = 1;
            e.cMMX = false;
            e.abilityId = 'insomnia';
            e.formLabel = '메가진화 Y · 불면';
            e.sc = 1.46;
            e.dm = 'dot-f';
            e.st.atk = calcStat(150);
            e.st.def = calcStat(70);
            e.st.spa = calcStat(194);
            e.st.spd = calcStat(120);
            e.st.spe = calcStat(140);
            syncUi();
          },
          sid,
          'MEGA'
        );
        if (sid !== sessionRef.current) return true;
        snapRef.current.playerReviveLocked = true;
        battleSound.playBgm('GIOVANNI_MMY');
        syncUi();
        await say(
          '뮤츠는 메가뮤츠 Y로 메가진화하며 부활했다!! (특수공격 194 · 스피드 140 / 특성 불면!)',
          1100,
          sid
        );
        if (sid !== sessionRef.current) return true;
        await say(
          '🚫 메가뮤츠 Y의 강대한 사이코 압박으로 인해 더 이상 플레이어의 포켓몬을 부활시킬 수 없다!',
          1100,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 비주기에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (e.canReviveDarkTera) {
        e.canReviveDarkTera = false;
        await say(
          '쿠쿠이: "아직 승부는 끝나지 않았어! 일어서라 어흥염, 악의 투지로 다시 불타올라라!!"',
          2200,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#7c3aed');
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.eva = 0;
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say(`쓰러졌던 ${e.nm}이 불굴의 투지로 부활했다!`, 1100, sid);
        if (sid !== sessionRef.current) return true;

        const darkTheme = TERA_THEME['악'];
        await say(`쿠쿠이의 테라스탈오브가 칠흑빛으로 빛난다! ${e.nm}에게 테라스탈 에너지가 모인다!`, 850, sid);
        if (sid !== sessionRef.current) return true;
        await playEvoFx(
          false,
          darkTheme.primary,
          darkTheme.secondary,
          () => {
            e.tera = 1;
            e.tt = '악';
            e.tp = ['악'];
            syncUi();
          },
          sid,
          'TERA'
        );
        if (sid !== sessionRef.current) return true;
        await say(
          `${josa(e.nm, '은', '는')} 악 타입으로 테라스탈했다! (악 타입 기술 자속 2.0배!)`,
          950,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          await tryJohtoBeastRevive(sid);
          if (sid !== sessionRef.current) return true;
          if (pMon().hp > 0) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 쿠쿠이 박사에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (e.canReviveMegaLucario) {
        e.canReviveMegaLucario = false;
        await say(
          '코르니: "아직이야! 전력 전개 메가진화! 일어서라 루카리오!!"',
          2200,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#38bdf8');
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.eva = 0;
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say(`쓰러졌던 ${e.nm}가 파동의 투지로 다시 일어섰다!`, 950, sid);
        if (sid !== sessionRef.current) return true;

        await say('코르니의 메가링과 루카리오나이트가 강렬하게 공명한다!', 800, sid);
        if (sid !== sessionRef.current) return true;
        await playEvoFx(
          false,
          '#38bdf8',
          '#f59e0b',
          () => {
            applyNormalMegaTransform(e, NORMAL_MEGA_CONFIGS.MLUC);
            syncUi();
          },
          sid,
          'MEGA'
        );
        if (sid !== sessionRef.current) return true;
        await say(
          '루카리오는 메가루카리오로 메가진화했다! (특성 적응력!)',
          950,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          await tryJohtoBeastRevive(sid);
          if (sid !== sessionRef.current) return true;
          if (pMon().hp > 0) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 코르니에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (e.canReviveMegaSceptile) {
        e.canReviveMegaSceptile = false;
        await say(
          '승태: "아직 끝나지 않았어요! 나의 최고 파트너와 함께 메가진화다, 나무킹!!"',
          2400,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#22c55e');
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 1, spa: 0, spd: 1, spe: 0 };
        e.eva = 0;
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say(`쓰러졌던 ${e.nm}이 뜨거운 투지로 다시 일어섰다!`, 900, sid);
        if (sid !== sessionRef.current) return true;

        await say('승태의 메가링과 나무킹나이트가 녹색 섬광으로 강렬하게 공명한다!', 800, sid);
        if (sid !== sessionRef.current) return true;
        await playEvoFx(
          false,
          '#22c55e',
          '#38bdf8',
          () => {
            e.id = 10065;
            e.sd = 'sceptile-mega';
            e.nm = '메가나무킹';
            e.tp = ['풀', '드래곤'];
            e.ot = ['풀', '드래곤'];
            e.mS = 1;
            e.lr = 1;
            e.abilityId = 'lightning_rod';
            e.formLabel = '메가진화 · 피뢰침';
            e.sc = 1.12;
            e.bonusHp = (e.bonusHp ?? 0) + 30;
            e.maxHp += 30;
            e.hp = e.maxHp;
            e.stg.def = 1;
            e.stg.spd = 1;
            e.st.atk = calcStat(110);
            e.st.def = calcStat(75);
            e.st.spa = calcStat(145);
            e.st.spe = calcStat(145);
            battleSound.statStage(true, false);
            syncUi();
          },
          sid,
          'MEGA'
        );
        if (sid !== sessionRef.current) return true;
        battleSound.playBgm('SAWYER_SCEPTILE');
        await say(
          '나무킹은 메가나무킹으로 메가진화했다! (체력 +30 추가 · 방어·특방 1랭크업 · 풀·드래곤 / 특성 피뢰침!)',
          1050,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          await tryJohtoBeastRevive(sid);
          if (sid !== sessionRef.current) return true;
          if (pMon().hp > 0) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 승태에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      if (e.canReviveShinyMegaMetagross) {
        e.canReviveShinyMegaMetagross = false;
        await say(
          '성호: "지금부터가 진짜 승부다! 나의 파트너, 빛나는 메가메타그로스여!!"',
          2200,
          sid
        );
        if (sid !== sessionRef.current) return true;
        setEnemyAnimClass('');
        ballBurst(false, '#e2e8f0');
        e.hp = e.maxHp;
        e.sts = 0;
        e.cf = 0;
        e.slp = 0;
        e.tox = 0;
        e.seed = 0;
        e.cursed = 0;
        e.taunt = 0;
        e.roosted = false;
        e.chargingMove = null;
        e.turnsOnField = 0;
        e.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        e.eva = 0;
        e.mv.forEach((mv) => {
          mv.cp = mv.pp;
        });
        battleSound.heal();
        syncUi();
        await say(`쓰러졌던 이로치 ${e.nm}가 강철의 집념으로 부활했다!`, 950, sid);
        if (sid !== sessionRef.current) return true;

        await say('성호의 메가브로치와 메타그로스나이트가 은빛 섬광을 뿜는다!', 800, sid);
        if (sid !== sessionRef.current) return true;
        await playEvoFx(
          false,
          '#38bdf8',
          '#94a3b8',
          () => {
            applyNormalMegaTransform(e, NORMAL_MEGA_CONFIGS.MMETA);
            e.shiny = true;
            syncUi();
          },
          sid,
          'MEGA'
        );
        if (sid !== sessionRef.current) return true;
        await playShinyEntryFx(false, e, sid);
        if (sid !== sessionRef.current) return true;
        await say(
          '✨ 이로치 메타그로스는 이로치 메가메타그로스로 메가진화했다! (특성 단단한발톱!)',
          950,
          sid
        );
        if (sid !== sessionRef.current) return true;

        if (p.hp <= 0 && sid === sessionRef.current) {
          setPlayerAnimClass('fnt');
          await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
          if (sid !== sessionRef.current) return true;
          await tryJohtoBeastRevive(sid);
          if (sid !== sessionRef.current) return true;
          if (pMon().hp > 0) return true;
          if (!snapRef.current.pt.some((m) => m.hp > 0)) {
            snapRef.current.over = true;
            battleSound.stopBgm(true);
            battleSound.defeat();
            syncUi();
            await say('눈앞이 깜깜해졌다... 성호에게 패배했다.', 1100, sid);
            return true;
          }
          snapRef.current.fs = true;
          syncUi();
          updateDialogue('다음 포켓몬을 선택하세요!');
          setMenuView('SWITCH');
          return true;
        }

        return true;
      }

      const ne = snapRef.current.et.findIndex((m) => m.hp > 0);
      if (ne === -1) {
        if (
          snapRef.current.stage === 'LYSANDRE' &&
          !snapRef.current.lysandreZygardeSummoned
        ) {
          snapRef.current.lysandreZygardeSummoned = true;
          battleSound.stopBgm(true, 2.6);
          await say(
            '플라드리: "크윽... 여기서 멈출 순 없다! 나와라 지가르데, 붉은 폭주로 세계를 정화하라!!"',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;

          const zygardeBoss = createBerserkZygarde();
          snapRef.current.et.push(zygardeBoss);
          snapRef.current.ei = snapRef.current.et.length - 1;
          setEnemyAnimClass('zygarde-descend');
          syncUi();
          battleSound.zygardeHeavyEntry();
          triggerQuake();

          const arenaEl = arenaRef.current;
          const fxCv = fxCanvasRef.current;
          const ew = enemyWrapRef.current;
          if (arenaEl && fxCv && ew) {
            const targetPt = getElementCenter(arenaEl, ew);
            await runZygardeAerialDescentFx(arenaEl, fxCv, targetPt);
          } else {
            await wait(1150);
          }
          if (sid !== sessionRef.current) return true;

          setEnemyAnimClass('');
          battleSound.playBgm('LYSANDRE_ZYGARDE');
          battleSound.zygardeLowCry();
          triggerBerserkEyePulse();
          await say(
            '하늘에서 강렬한 붉은 섬광과 함께 XYZ 폭주 지가르데가 강림했다! (체력 401)',
            1400,
            sid
          );
          if (sid !== sessionRef.current) return true;

          if (snapRef.current.eSr && sid === sessionRef.current) {
            await applyStealthRock(zygardeBoss, sid);
            if (await chkFnt(sid)) return true;
          }

          if (p.hp <= 0 && sid === sessionRef.current) {
            setPlayerAnimClass('fnt');
            await say(`${josa(p.nm, '은', '는')} 쓰러졌다!`, 800, sid);
            if (sid !== sessionRef.current) return true;
            await tryJohtoBeastRevive(sid);
            if (sid !== sessionRef.current) return true;
            if (pMon().hp > 0) return true;
            if (!snapRef.current.pt.some((m) => m.hp > 0)) {
              snapRef.current.over = true;
              battleSound.stopBgm(true);
              battleSound.defeat();
              syncUi();
              await say('눈앞이 깜깜해졌다... 플라드리 박사에게 패배했다.', 1100, sid);
              return true;
            }
            snapRef.current.fs = true;
            syncUi();
            updateDialogue('다음 포켓몬을 선택하세요!');
            setMenuView('SWITCH');
            return true;
          }

          return true;
        }

        stageWonRef.current = true;
        battleSound.playBgm('VICTORY');
        const wonStage = snapRef.current.stage;
        if (wonStage !== 'SAWYER') {
          snapRef.current.wishingStars = (snapRef.current.wishingStars ?? 0) + 2;
        }
        syncUi();
        if (wonStage === 'GREEN') {
          await say(
            '트레이너 그린과의 승부에서 이겼다! (그린: 칫... 역시 만만치 않군!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('어디선가 전설의 포켓몬의 기운이 느껴진다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('GREEN', 'RED', group);
          return true;
        }
        if (wonStage === 'RED') {
          await say(
            '트레이너 레드와의 승부에서 이겼다! (레드: ...... ......)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('어디선가 전설의 포켓몬의 기운이 느껴진다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('RED', 'KORRINA', group);
          return true;
        }
        if (wonStage === 'KORRINA') {
          await say(
            '관장 코르니와의 메가진화 대결에서 승리했다! (코르니: 최고였어! 다음 도전자에게도 전력으로 맞서봐!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          const nextStageAfterKorrina: StageId =
            !snapRef.current.sawyerEventDone ? 'SAWYER' : 'CYNTHIA';
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('어디선가 전설의 포켓몬의 기운이 느껴진다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('KORRINA', nextStageAfterKorrina, group);
          return true;
        }
        if (wonStage === 'SAWYER') {
          const baseTeam =
            snapRef.current.preSawyerTeam && snapRef.current.preSawyerTeam.length > 0
              ? resetTeamForBattle(snapRef.current.preSawyerTeam)
              : resetTeamForBattle(snapRef.current.pt);
          await say(
            '트레이너 승태와의 칼로스리그 준결승에서 승리했다! (승태: 지우 씨와의 배틀은 정말 최고였어요!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;

          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, baseTeam);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];

          const gIdx = baseTeam.findIndex((m) => getCanonicalSpeciesId(m.id) === 658);
          if (gIdx !== -1) {
            const gSrc = baseTeam[gIdx];
            const beforeMon: Pokemon = {
              ...gSrc,
              id: 658,
              sd: 'greninja',
              nm: '개굴닌자',
              abilityId: 'protean',
              ash: 0,
            };
            const unlocked = unlockGreninjaBattleBond(gSrc);
            const afterMon: Pokemon = {
              ...unlocked,
              id: 10117,
              sd: 'greninja-ash',
              nm: '지우개굴닌자',
              ash: 1,
            };
            setBattleBondEvent({
              data: { beforeMon, afterMon },
              baseTeam,
              nextGroup: group,
              isRecruit: false,
            });
            return true;
          }

          const baseGreninja = createBattleBondGreninjaBase();
          const unlocked = unlockGreninjaBattleBond(baseGreninja);
          const afterMon: Pokemon = {
            ...unlocked,
            id: 10117,
            sd: 'greninja-ash',
            nm: '지우개굴닌자',
            ash: 1,
          };
          setBattleBondEvent({
            data: { beforeMon: baseGreninja, afterMon },
            baseTeam,
            nextGroup: group,
            isRecruit: true,
          });
          return true;
        }
        if (snapRef.current.stage === 'CYNTHIA') {
          await say(
            '챔피언 난천과의 결승전에서 승리했다! (난천: 훌륭한 유대감이었어!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('어디선가 전설의 포켓몬의 기운이 느껴진다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('CYNTHIA', 'STEVEN', group);
          return true;
        }
        if (snapRef.current.stage === 'STEVEN') {
          await say(
            '호연 챔피언 성호와의 승부에서 승리했다! (성호: 결국 너는 정말 멋진 트레이너였구나!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('어디선가 전설의 포켓몬의 기운이 느껴진다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('STEVEN', 'KUKUI', group);
          return true;
        }
        if (snapRef.current.stage === 'KUKUI') {
          await say(
            '알로라의 초대 챔피언 쿠쿠이 박사와의 승부에서 승리했다! (쿠쿠이: 하하, 정말 최고로 뜨거운 배틀이었어!)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
          const group = createRandomLegendaryGroup(seenLowGroupsRef.current, snapRef.current.pt);
          seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
          await say('준전설 포켓몬의 기운이 마지막으로 빛을 발한다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('KUKUI', 'N', group);
          return true;
        }
        if (snapRef.current.stage === 'N') {
          await say(
            '플라스마단 N과의 결전에서 승리했다! (N: 진실과 이상이 하나가 되었어...)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
          const group = createHighLegendaryGroup(seenHighGroupsRef.current, snapRef.current.pt);
          seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
          await say('로켓단 비밀 기지 결전을 앞두고 초전설의 기운이 응답한다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('N', 'GIOVANNI', group);
          return true;
        }
        if (snapRef.current.stage === 'GIOVANNI') {
          await say(
            '로켓단 보스 비주기와의 결전에서 승리했다! (비주기: 큭... 로켓단의 야망이 무너지다니...)',
            3200,
            sid
          );
          if (sid !== sessionRef.current) return true;
          battleSound.shinySparkle();
          await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
          if (sid !== sessionRef.current) return true;
          if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
          const group = createHighLegendaryGroup(seenHighGroupsRef.current, snapRef.current.pt);
          seenHighGroupsRef.current = [...seenHighGroupsRef.current, group.id];
          await say('플레어단 비밀 기지의 최종 결전을 앞두고 초전설의 기운이 응답한다!', 1100, sid);
          if (sid !== sessionRef.current) return true;
          triggerLegendaryEncounter('GIOVANNI', 'LYSANDRE', group);
          return true;
        }
        await say(
          '플레어단 보스 플라드리 박사와 폭주 지가르데와의 최종 결전에서 승리했다! (플라드리: 이런... 나의 이상이...) ',
          3200,
          sid
        );
        if (sid !== sessionRef.current) return true;
        battleSound.shinySparkle();
        await say('⭐ 트레이너를 쓰러뜨려 소원의별 2개를 획득했다!', 900, sid);
        if (sid !== sessionRef.current) return true;
        snapRef.current.over = true;
        syncUi();
        await say(
          '🏆 그린, 레드, 코르니, 난천, 성호, 쿠쿠이 박사, N, 비주기, 그리고 플라드리 박사와 폭주 지가르데까지 모두 쓰러뜨리고 진정한 챔피언이 되었다!!',
          3200,
          sid
        );
        return true;
      }

      snapRef.current.ei = ne;
      const enteringEnemy = eMon();
      enteringEnemy.turnsOnField = 0;
      enteringEnemy.roosted = false;
      enteringEnemy.chargingMove = null;
      enteringEnemy.ruinousSynergyApplied = false;
      setEnemyAnimClass('');
      syncUi();
      const tn =
        snapRef.current.stage === 'LYSANDRE'
          ? '플라드리 박사'
          : snapRef.current.stage === 'GIOVANNI'
            ? '보스 비주기'
            : snapRef.current.stage === 'N'
              ? '트레이너 N'
              : snapRef.current.stage === 'KUKUI'
                ? '쿠쿠이 박사'
                : snapRef.current.stage === 'STEVEN'
                  ? '챔피언 성호'
                  : snapRef.current.stage === 'CYNTHIA'
                    ? '챔피언 난천'
                    : snapRef.current.stage === 'SAWYER'
                      ? '트레이너 승태'
                      : snapRef.current.stage === 'KORRINA'
                        ? '관장 코르니'
                        : snapRef.current.stage === 'RED'
                          ? '트레이너 레드'
                          : '트레이너 그린';
      const isNZekromPhase2 =
        snapRef.current.stage === 'N' && enteringEnemy.id === 644 && sid === sessionRef.current;
      const isSawyerSceptileEntry =
        snapRef.current.stage === 'SAWYER' &&
        enteringEnemy.id === 254 &&
        sid === sessionRef.current;
      if (isNZekromPhase2) {
        battleSound.stopBgm(true, 2.6);
      }
      await say(
        `${josa(tn, '은', '는')} ${josa(enteringEnemy.nm, '을', '를')} 내보냈다!`,
        isNZekromPhase2 ? 2700 : 800,
        sid
      );
      if (isNZekromPhase2 && sid === sessionRef.current) {
        battleSound.playBgm('N_ZEKROM');
      } else if (isSawyerSceptileEntry && sid === sessionRef.current) {
        battleSound.playBgm('SAWYER_SCEPTILE');
      }
      if (enteringEnemy.shiny && sid === sessionRef.current) {
        await playShinyEntryFx(false, enteringEnemy, sid);
      }

      // Sawyer's Sceptile entry choreography:
      // 1) Faint Pikachu & Talonflame if alive -> send out Greninja & transform to Ash-Greninja
      // 2) Ash-Greninja throws Water Shuriken -> Sceptile dodges sideways
      // 3) Sceptile shoots 4 tree roots -> Aerial Ace cuts all 4 -> XYZ swirling 3-hit water veil
      if (
        snapRef.current.stage === 'SAWYER' &&
        enteringEnemy.id === 254 &&
        !snapRef.current.sawyerSceptileEventDone &&
        sid === sessionRef.current
      ) {
        snapRef.current.sawyerSceptileEventDone = true;
        enteringEnemy.bonusHp = (enteringEnemy.bonusHp ?? 0) + 50;
        enteringEnemy.maxHp += 50;
        enteringEnemy.hp += 50;
        enteringEnemy.stg.def = Math.min(6, enteringEnemy.stg.def + 1);
        enteringEnemy.stg.spd = Math.min(6, enteringEnemy.stg.spd + 1);
        battleSound.statStage(true, true);
        syncUi();
        await say(
          '⚡ 승태의 나무킹이 전장에 나와 체력이 50 증가하고 방어·특방이 1랭크 올랐다!',
          950,
          sid
        );
        if (sid !== sessionRef.current) return true;

        const faintedNames: string[] = [];
        for (const ally of snapRef.current.pt) {
          if ((ally.id === 25 || ally.id === 663) && ally.hp > 0) {
            ally.hp = 0;
            ally.sts = 0;
            ally.cf = 0;
            faintedNames.push(ally.nm);
          }
        }
        if (faintedNames.length > 0) {
          const curActive = pMon();
          if (curActive.id === 25 || curActive.id === 663) {
            setPlayerAnimClass('fnt');
          }
          syncUi();
          await say(
            `승태의 나무킹이 뿜어내는 압도적인 위압감에 ${faintedNames.join(', ')}(은)는 쓰러졌다!`,
            950,
            sid
          );
          if (sid !== sessionRef.current) return true;
        }

        const greninjaIdx = snapRef.current.pt.findIndex(
          (m) => getCanonicalSpeciesId(m.id) === 658
        );
        if (greninjaIdx !== -1) {
          const gMon = snapRef.current.pt[greninjaIdx];
          if (gMon.hp <= 0) {
            gMon.hp = gMon.maxHp;
            gMon.sts = 0;
            gMon.cf = 0;
          }
          if (snapRef.current.pi !== greninjaIdx) {
            snapRef.current.pi = greninjaIdx;
            gMon.turnsOnField = 0;
            gMon.protectKind = 0;
            gMon.protectConsecutive = 0;
            if (gMon.ashCallBuff) {
              gMon.stg.def = Math.max(gMon.stg.def, 2);
              gMon.stg.spd = Math.max(gMon.stg.spd, 2);
            }
            setPlayerAnimClass('');
            ballBurst(true, '#38bdf8');
            syncUi();
            await say('가랏! 개굴닌자!', 700, sid);
            if (sid !== sessionRef.current) return true;
          }
          if (!gMon.ash) {
            gMon.ash = 1;
            await say(
              '지우와 개굴닌자의 유대가 정점에 달하며 거대한 물의 소용돌이가 피어오른다!',
              750,
              sid
            );
            if (sid !== sessionRef.current) return true;
            await playEvoFx(
              true,
              '#38bdf8',
              '#ef4444',
              () => {
                applyAshGreninjaTransform(gMon);
                battleSound.statStage(true, true);
                syncUi();
              },
              sid,
              'BOND'
            );
            if (sid !== sessionRef.current) return true;
            await say('개굴닌자는 지우개굴닌자로 유대변화했다!', 800, sid);
            if (sid !== sessionRef.current) return true;
          }

          const arenaEl = arenaRef.current;
          const fxCv = fxCanvasRef.current;
          const pw = playerWrapRef.current;
          const ew = enemyWrapRef.current;
          const ac = arenaEl && pw ? getElementCenter(arenaEl, pw) : { x: 200, y: 200 };
          const dc = arenaEl && ew ? getElementCenter(arenaEl, ew) : { x: 500, y: 150 };

          await runSawyerShurikenDodgeFx(arenaEl, fxCv, ac, dc, (clashIdx) => {
            if (sid !== sessionRef.current) return;
            battleSound.swordClash(clashIdx);
            setPlayerAnimClass('a-ap');
            setEnemyAnimClass('a-ae');
            if (clashIdx === 2 || clashIdx === 6) {
              triggerQuake();
            }
            window.setTimeout(() => {
              if (sid === sessionRef.current) {
                setPlayerAnimClass('');
                setEnemyAnimClass('');
              }
            }, scaleMs(160));
          });
          if (sid !== sessionRef.current) return true;
          setPlayerAnimClass('');
          setEnemyAnimClass('');
          await say(
            '지우개굴닌자(하얀 동그라미)와 승태의 나무킹(날카로운 초록 손톱)이 좌·우·중앙에서 7연속 초고속 격돌을 벌였다!',
            1050,
            sid
          );
          if (sid !== sessionRef.current) return true;

          setEnemyAnimClass('a-ae');
          battleSound.moveSfx({
            name: '하드플랜트',
            type: '풀',
            cat: '특수',
            power: 120,
            acc: 90,
            pp: 5,
            cp: 5,
          });
          await runSawyerRootsCutAndVeilFx(
            arenaEl,
            fxCv,
            dc,
            ac,
            () => {
              if (sid !== sessionRef.current) return;
              setPlayerAnimClass('a-dp');
              battleSound.moveSfx(
                {
                  name: '제비반환',
                  type: '비행',
                  cat: '물리',
                  power: 60,
                  acc: 999,
                  pp: 20,
                  cp: 20,
                },
                true
              );
              triggerQuake();
              window.setTimeout(() => {
                if (sid === sessionRef.current) {
                  setPlayerAnimClass('');
                }
              }, scaleMs(180));
            },
            () => {
              if (sid !== sessionRef.current) return;
              setPlayerAnimClass('');
              gMon.ashWaterVeilHits = 2;
              gMon.ashWaterVeilSurge = 1;
              gMon.ashWaterVeilBlocking = false;
              battleSound.powerUp();
              syncUi();
            }
          );
          if (sid !== sessionRef.current) return true;
          setEnemyAnimClass('');
          setPlayerAnimClass('');
          snapRef.current.fs = false;
          if ((gMon.ashWaterVeilHits ?? 0) <= 0) {
            gMon.ashWaterVeilHits = 2;
            gMon.ashWaterVeilSurge = 1;
            gMon.ashWaterVeilBlocking = false;
            syncUi();
          }
          await say(
            '승태의 나무킹이 아래에서 위로 3배 거대해진 나무뿌리 4개를 솟아오르게 한 뒤 빠르게 뻗었다!',
            850,
            sid
          );
          if (sid !== sessionRef.current) return true;
          await say(
            '자신에게 부딪히기 직전, 지우개굴닌자가 제비반환 카운터로 나무뿌리를 전부 베어버리고 물보라 보호막을 둘렀다! (모든 공격·변화기 2회 무효!)',
            1150,
            sid
          );
          if (sid !== sessionRef.current) return true;
        }
      }

      if (snapRef.current.eSr && sid === sessionRef.current) {
        await applyStealthRock(enteringEnemy, sid);
        if (await chkFnt(sid)) return true;
      }
      await evoEnemy(enteringEnemy, sid);
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await playLunarNightmareEntry(enteringEnemy, false, sid);
      }
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await applyRegiSynergyOnEntry(enteringEnemy, snapRef.current.et, sid, false);
      }
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await applyRuinousSynergyOnEntry(enteringEnemy, snapRef.current.et, sid);
      }
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await triggerHeroPairSynergyOnEntry(enteringEnemy, snapRef.current.et, false, sid);
      }
      if (enteringEnemy.hp > 0 && sid === sessionRef.current) {
        await triggerEntryAbility(enteringEnemy, pMon(), snapRef.current.et, sid);
      }
    }

    const curP = pMon();
    const curE = eMon();
    if (curP.hp <= 0 && sid === sessionRef.current) {
      setPlayerAnimClass('fnt');
      await say(`${josa(curP.nm, '은', '는')} 쓰러졌다!`, 800, sid);
      if (sid !== sessionRef.current) return true;

      if (curE.hp > 0) {
        await triggerXerneasYveltalKoSynergy(curE, snapRef.current.et, false, sid);
        if (sid !== sessionRef.current) return true;
      }

      await tryJohtoBeastRevive(sid);
      if (sid !== sessionRef.current) return true;
      if (pMon().hp > 0) {
        return false;
      }

      if (!snapRef.current.pt.some((m) => m.hp > 0)) {
        snapRef.current.over = true;
        battleSound.stopBgm(true);
        battleSound.defeat();
        syncUi();
        const lm =
          snapRef.current.stage === 'LYSANDRE'
            ? '플라드리 박사에게 패배했다.'
            : snapRef.current.stage === 'GIOVANNI'
              ? '비주기에게 패배했다.'
              : snapRef.current.stage === 'N'
                ? 'N에게 패배했다.'
                : snapRef.current.stage === 'KUKUI'
                  ? '쿠쿠이 박사에게 패배했다.'
                  : snapRef.current.stage === 'STEVEN'
                    ? '성호에게 패배했다.'
                    : snapRef.current.stage === 'CYNTHIA'
                      ? '난천에게 패배했다.'
                      : snapRef.current.stage === 'SAWYER'
                        ? '승태에게 패배했다.'
                        : snapRef.current.stage === 'KORRINA'
                          ? '코르니에게 패배했다.'
                          : snapRef.current.stage === 'RED'
                            ? '레드에게 패배했다.'
                            : '그린에게 패배했다.';
        await say(`눈앞이 깜깜해졌다... ${lm}`, 1100, sid);
        return true;
      }

      snapRef.current.fs = true;
      syncUi();
      updateDialogue('다음 포켓몬을 선택하세요!');
      setMenuView('SWITCH');
      return true;
    }

    return false;
  };

  const turnEnd = async (sid: number) => {
    if (
      sid !== sessionRef.current ||
      snapRef.current.over ||
      encounterRef.current ||
      stageWonRef.current
    ) {
      return;
    }
    if (!snapRef.current.over && !snapRef.current.fs) {
      const pCur = pMon();
      const eCur = eMon();
      pCur.roosted = false;
      eCur.roosted = false;
      pCur.protectKind = 0;
      eCur.protectKind = 0;
      await endTurn(pCur, eCur, sid);
      await endTurn(eCur, pCur, sid);
      if (!snapRef.current.over && !snapRef.current.fs && pCur.hp > 0 && eCur.hp > 0 && sid === sessionRef.current) {
        await applyIncarnatePactEndTurn(pCur, snapRef.current.pt, eCur, false, sid);
      }
      if (!snapRef.current.over && !snapRef.current.fs && pCur.hp > 0 && eCur.hp > 0 && sid === sessionRef.current) {
        await applyIncarnatePactEndTurn(eCur, snapRef.current.et, pCur, true, sid);
      }
      if (eCur.isDummy && eCur.hp <= 0 && sid === sessionRef.current) {
        if (await chkFnt(sid)) return;
      }
      if (eCur.isDummy && eCur.hp > 0 && sid === sessionRef.current) {
        const needsRestore =
          eCur.hp < eCur.maxHp ||
          eCur.sts !== 0 ||
          eCur.cf > 0 ||
          eCur.seed > 0 ||
          (eCur.cursed ?? 0) > 0 ||
          (eCur.taunt ?? 0) > 0 ||
          Object.values(eCur.stg).some((v) => v !== 0);
        if (needsRestore) {
          eCur.hp = eCur.maxHp;
          eCur.sts = 0;
          eCur.slp = 0;
          eCur.tox = 0;
          eCur.cf = 0;
          eCur.seed = 0;
          eCur.cursed = 0;
          eCur.taunt = 0;
          eCur.eva = 0;
          eCur.stg = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
          battleSound.heal();
          syncUi();
          await say('훈련용 허수아비는 짚을 털어내고 말끔하게 제자리를 지켰다!', 650, sid);
        }
      }
      if (!(await chkFnt(sid))) {
        pCur.turnsOnField = (pCur.turnsOnField ?? 0) + 1;
        eCur.turnsOnField = (eCur.turnsOnField ?? 0) + 1;
        for (const mon of [pCur, eCur]) {
          if (mon.hp > 0 && mon.taunt && mon.taunt > 0) {
            mon.taunt--;
            if (mon.taunt === 0) {
              await say(`${mon.nm}의 도발이 풀렸다!`, 480, sid);
            }
          }
        }
        if (snapRef.current.eScr.ls > 0) snapRef.current.eScr.ls--;
        if (snapRef.current.eScr.rf > 0) snapRef.current.eScr.rf--;
        if (snapRef.current.pScr) {
          if (snapRef.current.pScr.ls > 0) snapRef.current.pScr.ls--;
          if (snapRef.current.pScr.rf > 0) snapRef.current.pScr.rf--;
        }
        if (snapRef.current.w) {
          if (snapRef.current.w.fresh) {
            snapRef.current.w.fresh = false;
            syncUi();
          } else {
            snapRef.current.w.t--;
            if (snapRef.current.w.t <= 0) {
              const wt = snapRef.current.w.type;
              snapRef.current.w = null;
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
              await say(weatherEndMsg, 650, sid);
            } else {
              syncUi();
            }
          }
        }
        if (snapRef.current.arenaBgOverride) {
          if (snapRef.current.arenaBgOverride.fresh) {
            snapRef.current.arenaBgOverride.fresh = false;
            syncUi();
          } else {
            snapRef.current.arenaBgOverride.t--;
            if (snapRef.current.arenaBgOverride.t <= 0) {
              const bgT = snapRef.current.arenaBgOverride.type;
              snapRef.current.arenaBgOverride = null;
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
        if (snapRef.current.terrain) {
          snapRef.current.terrain.t--;
          if (snapRef.current.terrain.t <= 0) {
            const endedType = snapRef.current.terrain.type;
            snapRef.current.terrain = null;
            syncUi();
            await say(
              endedType === 'ELECTRIC'
                ? '일렉트릭필드가 원래대로 돌아왔다!'
                : '그래스필드가 원래대로 돌아왔다!',
              600,
              sid
            );
          } else {
            syncUi();
          }
        }
      }
    }
    if (sid !== sessionRef.current) return;
    snapRef.current.busy = false;
    syncUi();
    if (!snapRef.current.over && !snapRef.current.fs) {
      updateDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
      setMenuView('MAIN');
    }
  };

  const handleFlinchedActor = async (
    victim: Pokemon,
    attacker: Pokemon,
    sid: number
  ): Promise<boolean> => {
    const vAb = resolvePokemonAbilityId(victim);
    const broken = isDefenderAbilityBroken(attacker, vAb);
    if (!broken && vAb === 'inner_focus') {
      await say(`${victim.nm}의 정신력으로 풀죽지 않았다!`, 580, sid);
      return false;
    }
    victim.chargingMove = null;
    await say(`${josa(victim.nm, '은', '는')} 풀죽어서 움직일 수 없다!`, 700, sid);
    if (vAb === 'steadfast' && victim.stg.spe < 6 && sid === sessionRef.current) {
      victim.stg.spe = Math.min(6, victim.stg.spe + 1);
      battleSound.statStage(true);
      syncUi();
      await say(`${victim.nm}의 불굴의마음으로 스피드가 올랐다!`, 560, sid);
    }
    return true;
  };

  const handleUseMove = async (i: number) => {
    if (snapRef.current.busy || snapRef.current.over) return;
    battleSound.uiMenu('MOVE');
    const sid = sessionRef.current;
    snapRef.current.busy = true;
    const ag = snapRef.current.gArm;
    snapRef.current.gArm = false;

    const p = pMon();
    const e = eMon();
    p.protectKind = 0;
    e.protectKind = 0;
    syncUi();

    if (ag && (snapRef.current.stage === 'DUMMY' || !snapRef.current.gUsed)) {
      await evoPlayer(p, sid);
      if (sid !== sessionRef.current) return;
    }

    const pm = p.mv[i];
    const em = aiMove();
    const pPr = getMovePriority(pm, p);
    const ePr = getMovePriority(em, e);
    const pf =
      pPr !== ePr ? pPr > ePr : getSpeed(p, e) >= getSpeed(e, p);

    if (pf) {
      const r = await execAtk(p, e, pm, true, sid, {
        foeMoveCat: em.cat,
        foeAlreadyMoved: false,
      });
      if (!(await chkFnt(sid)) && e.hp > 0 && sid === sessionRef.current) {
        const flinched = r.fl ? await handleFlinchedActor(e, p, sid) : false;
        if (!flinched && sid === sessionRef.current) {
          await execAtk(e, p, em, false, sid, {
            foeMoveCat: pm.cat,
            foeAlreadyMoved: true,
          });
        }
        await chkFnt(sid);
      }
    } else {
      const r = await execAtk(e, p, em, false, sid, {
        foeMoveCat: pm.cat,
        foeAlreadyMoved: false,
      });
      if (!(await chkFnt(sid)) && p.hp > 0 && sid === sessionRef.current) {
        const flinched = r.fl ? await handleFlinchedActor(p, e, sid) : false;
        if (!flinched && sid === sessionRef.current) {
          await execAtk(p, e, pm, true, sid, {
            foeMoveCat: em.cat,
            foeAlreadyMoved: true,
          });
        }
        await chkFnt(sid);
      }
    }

    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleSwitchPokemon = async (ni: number, forced: boolean) => {
    if (snapRef.current.busy && !forced) return;
    battleSound.uiMenu('CONFIRM');
    const sid = sessionRef.current;
    // 적 트레이너는 플레이어의 교체를 예상하지 않고 교체 직전 필드의 포켓몬을 대상으로 기술을 결정한다.
    const preselectedEnemyMove = !forced ? aiMove() : null;
    snapRef.current.busy = true;
    snapRef.current.fs = false;
    snapRef.current.gArm = false;
    syncUi();

    const o = pMon();
    o.protectKind = 0;
    o.protectConsecutive = 0;
    o.illusionTarget = undefined;
    o.flashFireBoosted = false;
    o.liberoUsed = false;
    o.ashWaterVeilHits = 0;
    o.ashWaterVeilSurge = 0;
    o.ashWaterVeilBlocking = false;
    o.copiedAbility = undefined;
    if (o.id === 681 && o.bladeForm) {
      o.bladeForm = false;
      o.st.atk = calcStat(50);
      o.st.def = calcStat(140);
      o.st.spa = calcStat(50);
      o.st.spd = calcStat(140);
    }
    eMon().protectKind = 0;

    if (o.hp > 0) {
      const oAb = resolvePokemonAbilityId(o);
      if (oAb === 'regenerator' && o.hp < o.maxHp) {
        o.hp = Math.min(o.maxHp, o.hp + Math.max(1, Math.floor(o.maxHp / 3)));
        battleSound.heal();
        syncUi();
        await say(`${o.nm}의 재생력으로 체력이 회복되었다!`, 620, sid);
        if (sid !== sessionRef.current) return;
      } else if (oAb === 'natural_cure' && o.sts !== 0) {
        o.sts = 0;
        o.slp = 0;
        o.tox = 0;
        battleSound.heal();
        syncUi();
        await say(`${o.nm}의 자연회복으로 상태이상이 나았다!`, 600, sid);
        if (sid !== sessionRef.current) return;
      }
    }

    o.stg = { atk: 0, def: o.ashCallBuff ? 2 : 0, spa: 0, spd: o.ashCallBuff ? 2 : 0, spe: 0 };
    o.eva = 0;
    o.cf = 0;
    o.seed = 0;
    o.cursed = 0;
    o.taunt = 0;
    o.roosted = false;
    o.chargingMove = null;
    o.turnsOnField = 0;
    o.ouc = 0;
    o.regiSynergyApplied = false;
    o.ruinousSynergyApplied = false;
    if (o.sts === 'TOX') o.tox = 1;

    if (!forced) {
      await say(`돌아와! ${o.nm}!`, 600, sid);
      if (sid !== sessionRef.current) return;
    }

    snapRef.current.pi = ni;
    const enteringPlayer = pMon();
    enteringPlayer.turnsOnField = 0;
    enteringPlayer.roosted = false;
    enteringPlayer.chargingMove = null;
    enteringPlayer.regiSynergyApplied = false;
    enteringPlayer.ruinousSynergyApplied = false;
    enteringPlayer.protectKind = 0;
    enteringPlayer.protectConsecutive = 0;
    if (enteringPlayer.ashCallBuff) {
      enteringPlayer.stg.def = Math.max(enteringPlayer.stg.def, 2);
      enteringPlayer.stg.spd = Math.max(enteringPlayer.stg.spd, 2);
    }
    setPlayerAnimClass('');
    ballBurst(true, '#38bdf8');
    syncUi();
    await say(`가랏! ${enteringPlayer.nm}!`, 700, sid);
    if (sid !== sessionRef.current) return;
    if (enteringPlayer.shiny) {
      await playShinyEntryFx(true, enteringPlayer, sid);
      if (sid !== sessionRef.current) return;
    }

    let enteredDead = false;
    if (snapRef.current.pSr && sid === sessionRef.current) {
      await applyStealthRock(enteringPlayer, sid);
      enteredDead = await chkFnt(sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await playLunarNightmareEntry(enteringPlayer, true, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await applyRegiSynergyOnEntry(enteringPlayer, snapRef.current.pt, sid, true);
      if (isLegendaryBird(enteringPlayer) && hasAllLegendaryBirds(snapRef.current.pt)) {
        battleSound.mewHighCry(false);
      }
    }

    if (!enteredDead && sid === sessionRef.current) {
      await applyRuinousSynergyOnEntry(enteringPlayer, snapRef.current.pt, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await triggerHeroPairSynergyOnEntry(enteringPlayer, snapRef.current.pt, true, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await triggerAutoLatiMega(true, sid);
    }

    if (!enteredDead && sid === sessionRef.current) {
      await triggerEntryAbility(enteringPlayer, eMon(), snapRef.current.pt, sid);
    }

    if (!enteredDead && !forced && sid === sessionRef.current) {
      const em = preselectedEnemyMove ?? aiMove();
      await execAtk(eMon(), enteringPlayer, em, false, sid, {
        foeMoveCat: '변화',
        foeAlreadyMoved: true,
      });
      await chkFnt(sid);
    }

    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      !snapRef.current.fs &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleUseBag = async (k: 'mr' | 'fr' | 'fh') => {
    if (snapRef.current.busy || snapRef.current.over) return;
    if (snapRef.current.bag[k] <= 0) return;
    const p = pMon();

    if (k === 'mr') {
      if (snapRef.current.playerReviveLocked) {
        battleSound.statusMove('FAIL');
        await say('메가뮤츠 Y의 사이코 압박으로 더 이상 포켓몬을 부활시킬 수 없다!', 950);
        return;
      }
      if (!snapRef.current.pt.some((m) => m.hp <= 0)) {
        await say('쓰러진 포켓몬이 없다!', 800);
        return;
      }
      battleSound.uiMenu('CONFIRM');
      const sid = sessionRef.current;
      snapRef.current.busy = true;
      snapRef.current.gArm = false;
      syncUi();

      const picked = await new Promise<number[]>((resolve) => {
        reviveResolverRef.current = resolve;
        setRevivePrompt({ maxCount: 1, source: 'MAX_REVIVE' });
      });
      if (sid !== sessionRef.current) return;
      if (picked.length === 0) {
        snapRef.current.busy = false;
        syncUi();
        updateDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
        return;
      }
      const target = snapRef.current.pt[picked[0]];
      if (!target || target.hp > 0) {
        snapRef.current.busy = false;
        syncUi();
        return;
      }
      snapRef.current.bag.mr--;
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
      await say(`기력의덩어리로 ${target.nm}의 체력과 상태가 완전히 회복되며 부활했다!`, 850, sid);

      if (sid !== sessionRef.current) return;
      await execAtk(eMon(), pMon(), aiMove(), false, sid);
      await chkFnt(sid);
      if (
        !snapRef.current.over &&
        !encounterRef.current &&
        !stageWonRef.current &&
        sid === sessionRef.current
      ) {
        await turnEnd(sid);
      }
      return;
    }

    if (k === 'fr' && p.hp === p.maxHp && !p.sts && !p.cf) {
      await say('체력과 상태이상이 이미 완벽하다!', 800);
      return;
    }
    if (k === 'fh' && !p.sts && !p.cf) {
      await say('상태이상에 걸려 있지 않다!', 800);
      return;
    }

    battleSound.uiMenu('CONFIRM');
    const sid = sessionRef.current;
    snapRef.current.busy = true;
    snapRef.current.gArm = false;
    snapRef.current.bag[k]--;

    if (k === 'fr') {
      p.hp = p.maxHp;
      p.sts = 0;
      p.cf = 0;
      p.slp = 0;
      p.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`풀회복약으로 ${p.nm}의 체력과 상태이상이 완전히 회복되었다!`, 800, sid);
    } else {
      p.sts = 0;
      p.cf = 0;
      p.slp = 0;
      p.tox = 0;
      battleSound.heal();
      syncUi();
      await say(`만병통치제로 ${p.nm}의 상태이상이 회복되었다!`, 800, sid);
    }

    if (sid !== sessionRef.current) return;
    await execAtk(eMon(), p, aiMove(), false, sid);
    await chkFnt(sid);
    if (
      !snapRef.current.over &&
      !encounterRef.current &&
      !stageWonRef.current &&
      sid === sessionRef.current
    ) {
      await turnEnd(sid);
    }
  };

  const handleTryRun = async () => {
    if (snapRef.current.busy || snapRef.current.over) return;
    battleSound.uiMenu('RUN');
    const sid = sessionRef.current;
    if (snapRef.current.stage === 'DUMMY') {
      await say('더미 훈련을 마치고 트레이너 선택 화면을 연다!', 560, sid);
      if (sid !== sessionRef.current) return;
      setTrainerSelectModalOpen(true);
      setDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
      return;
    }
    await say('안돼! 트레이너와의 승부에서는 도망칠 수 없다!', 850, sid);
    if (sid !== sessionRef.current) return;
    setDialogue(`${josa(pMon().nm, '은', '는')} 무엇을 할까?`);
  };

  const handleSkipBattle = () => {
    const cur = snapRef.current;
    if (
      cur.over ||
      arceusEvent !== null ||
      johtoEvent !== null ||
      originGeneEvent !== null ||
      forcesEvent !== null ||
      battleBondEvent !== null ||
      kalosSemifinalOpen ||
      encounterDraft !== null ||
      legendaryDraft !== null ||
      revivePrompt !== null ||
      teamBuilderOpen
    ) {
      return;
    }

    battleSound.click();
    sessionRef.current++;
    if (fxOverlayRef.current) fxOverlayRef.current.innerHTML = '';

    setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
    setHideEnemyHud(false);
    setHidePlayerHud(false);
    setPlayerAnimClass('');
    setEnemyAnimClass('');
    setPlayerOverrideMon(null);
    setEnemyOverrideMon(null);
    setRegiAssist(null);
    setWishTrioAssist(null);
    setWeatherTrioRayquaza(null);
    setLunarNightmareAssist(null);
    setMewAttackSide(null);
    setBerserkEyeActive(false);
    setFusionModal(false);
    setMewtwoMegaModal(false);
    setPlateModal(false);
    setEditModalOpen(false);
    setMenuModalOpen(false);
    setSubLegendaryShop(null);

    cur.busy = false;
    cur.gArm = false;
    cur.fs = false;

    const curStage = cur.stage;
    const meta = STAGES[curStage];

    if (curStage === 'DUMMY') {
      syncUi();
      const msg = '⏭ 훈련용 더미 배틀을 스킵하고 트레이너 선택으로 이동합니다!';
      addLog(msg);
      updateDialogue(msg);
      setTrainerSelectModalOpen(true);
      return;
    }

    stageWonRef.current = true;
    cur.et.forEach((m) => {
      m.hp = 0;
    });
    battleSound.playBgm('VICTORY');

    if (curStage === 'LYSANDRE') {
      cur.wishingStars = (cur.wishingStars ?? 0) + 2;
      cur.over = true;
      syncUi();
      battleSound.shinySparkle();
      const champMsg =
        '🏆 배틀을 스킵하고 그린, 레드, 코르니, 난천, 성호, 쿠쿠이 박사, N, 비주기, 그리고 플라드리 박사까지 모두 제패해 챔피언이 되었다!!';
      addLog(`⏭ VS ${meta.trainerTitle} 배틀 스킵! (⭐ 소원의별 +2)`);
      addLog(champMsg);
      updateDialogue(champMsg);
      return;
    }

    if (curStage === 'SAWYER') {
      const baseTeam =
        cur.preSawyerTeam && cur.preSawyerTeam.length > 0
          ? resetTeamForBattle(cur.preSawyerTeam)
          : resetTeamForBattle(cur.pt);
      if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
      const group = createRandomLegendaryGroup(seenLowGroupsRef.current, baseTeam);
      seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];

      const gIdx = baseTeam.findIndex((m) => getCanonicalSpeciesId(m.id) === 658);
      if (gIdx !== -1) {
        const gSrc = baseTeam[gIdx];
        const beforeMon: Pokemon = {
          ...gSrc,
          id: 658,
          sd: 'greninja',
          nm: '개굴닌자',
          abilityId: 'protean',
          ash: 0,
        };
        const unlocked = unlockGreninjaBattleBond(gSrc);
        const afterMon: Pokemon = {
          ...unlocked,
          id: 10117,
          sd: 'greninja-ash',
          nm: '지우개굴닌자',
          ash: 1,
        };
        addLog('⏭ VS 승태 배틀을 스킵했다! (개굴닌자 유대변화 각성 이벤트)');
        setBattleBondEvent({
          data: { beforeMon, afterMon },
          baseTeam,
          nextGroup: group,
          isRecruit: false,
        });
        return;
      }

      const baseGreninja = createBattleBondGreninjaBase();
      const unlocked = unlockGreninjaBattleBond(baseGreninja);
      const afterMon: Pokemon = {
        ...unlocked,
        id: 10117,
        sd: 'greninja-ash',
        nm: '지우개굴닌자',
        ash: 1,
      };
      addLog('⏭ VS 승태 배틀을 스킵했다! (유대변화 개굴닌자 영입 이벤트)');
      setBattleBondEvent({
        data: { beforeMon: baseGreninja, afterMon },
        baseTeam,
        nextGroup: group,
        isRecruit: true,
      });
      return;
    }

    cur.wishingStars = (cur.wishingStars ?? 0) + 2;
    syncUi();
    battleSound.shinySparkle();
    addLog(`⏭ VS ${meta.trainerTitle} 배틀을 스킵했다! (⭐ 소원의별 +2)`);

    if (
      curStage === 'GREEN' ||
      curStage === 'RED' ||
      curStage === 'KORRINA' ||
      curStage === 'CYNTHIA' ||
      curStage === 'STEVEN' ||
      curStage === 'KUKUI'
    ) {
      const nextStage: StageId =
        curStage === 'GREEN'
          ? 'RED'
          : curStage === 'RED'
            ? 'KORRINA'
            : curStage === 'KORRINA'
              ? !cur.sawyerEventDone
                ? 'SAWYER'
                : 'CYNTHIA'
              : curStage === 'CYNTHIA'
                ? 'STEVEN'
                : curStage === 'STEVEN'
                  ? 'KUKUI'
                  : 'N';
      if (seenLowGroupsRef.current.length >= 8) seenLowGroupsRef.current = [];
      const group = createRandomLegendaryGroup(seenLowGroupsRef.current, cur.pt);
      seenLowGroupsRef.current = [...seenLowGroupsRef.current, group.id];
      updateDialogue(`⏭ ${meta.trainerTitle} 스킵 완료! 전설의 포켓몬 보상을 선택하세요.`);
      triggerLegendaryEncounter(curStage, nextStage, group);
      return;
    }

    const nextHighStage: StageId = curStage === 'N' ? 'GIOVANNI' : 'LYSANDRE';
    if (seenHighGroupsRef.current.length >= 8) seenHighGroupsRef.current = [];
    const highGroup = createHighLegendaryGroup(seenHighGroupsRef.current, cur.pt);
    seenHighGroupsRef.current = [...seenHighGroupsRef.current, highGroup.id];
    updateDialogue(`⏭ ${meta.trainerTitle} 스킵 완료! 초전설 포켓몬 보상을 선택하세요.`);
    triggerLegendaryEncounter(curStage, nextHighStage, highGroup);
  };

  const handleToggleGimmick = () => {
    const cur = snapRef.current;
    if (cur.busy || cur.over) return;
    const isTraining = cur.stage === 'DUMMY';
    const p = pMon();
    if (p.gk === 'PLATE') {
      if (!isTraining && cur.gUsed && !cur.arceusPlateClaimed) return;
      battleSound.uiMenu('GIMMICK', true);
      setPlateModal(true);
      return;
    }
    if ((!isTraining && cur.gUsed) || isMonAlreadyAwakened(p)) return;
    if (p.gk === 'MEWTWO_MEGA' && p.id === 150 && !p.mMX && !p.mMY) {
      battleSound.uiMenu('GIMMICK', true);
      setMewtwoMegaModal(true);
      return;
    }
    const hasFusionPartner = cur.pt.some((m) => m.id === 643 || m.id === 644);
    if (p.id === 646 && !p.kyuremForm && hasFusionPartner) {
      battleSound.uiMenu('GIMMICK', true);
      setFusionModal(true);
      return;
    }
    const nextArmed = !cur.gArm;
    battleSound.uiMenu('GIMMICK', nextArmed);
    cur.gArm = nextArmed;
    syncUi();
  };

  const handleConfirmMewtwoMega = async (form: 'X' | 'Y') => {
    setMewtwoMegaModal(false);
    const cur = snapRef.current;
    const isTraining = cur.stage === 'DUMMY';
    if (cur.busy || cur.over || (!isTraining && cur.gUsed)) return;
    const p = pMon();
    if (p.id !== 150 || p.mMX || p.mMY) return;

    const sid = sessionRef.current;
    cur.busy = true;
    cur.gArm = false;
    if (!isTraining) {
      cur.gUsed = true;
    }
    syncUi();

    if (form === 'X') {
      if (!isTraining) cur.gLbl = '메가뮤츠 X 메가진화';
      await say('트레이너의 키스톤과 뮤츠나이트X가 격렬하게 공명한다!', 700, sid);
      await playEvoFx(
        true,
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
        900,
        sid
      );
    } else {
      if (!isTraining) cur.gLbl = '메가뮤츠 Y 메가진화';
      await say('트레이너의 키스톤과 뮤츠나이트Y가 신비로운 빛으로 공명한다!', 700, sid);
      await playEvoFx(
        true,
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
        900,
        sid
      );
    }

    if (sid !== sessionRef.current) return;
    cur.busy = false;
    syncUi();
    updateDialogue(`${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmPlate = async (plateType: PokemonType) => {
    setPlateModal(false);
    const cur = snapRef.current;
    const isTraining = cur.stage === 'DUMMY';
    if (cur.busy || cur.over || (!isTraining && cur.gUsed && !cur.arceusPlateClaimed)) return;
    const p = pMon();
    if (p.gk !== 'PLATE') return;

    const sid = sessionRef.current;
    const info = getArceusPlateInfo(plateType);
    const theme = TERA_THEME[plateType];
    cur.busy = true;
    cur.gArm = false;
    if (!isTraining) {
      cur.gUsed = true;
      cur.arceusPlateClaimed = true;
      cur.gLbl = `멀티타입 · ${info.plateName}`;
    }
    syncUi();

    await say(
      `아르세우스가 ${info.plateName}(을)를 몸에 두르기 시작했다!`,
      620,
      sid
    );
    await playEvoFx(
      true,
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
      900,
      sid
    );
    if (sid !== sessionRef.current) return;
    cur.busy = false;
    syncUi();
    updateDialogue(`${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleConfirmFusion = async (partner: 'RESHIRAM' | 'ZEKROM') => {
    setFusionModal(false);
    const cur = snapRef.current;
    const isTraining = cur.stage === 'DUMMY';
    if (cur.busy || cur.over || (!isTraining && cur.gUsed)) return;
    const p = pMon();
    if (p.id !== 646 || p.kyuremForm) return;
    const hasPartner = cur.pt.some((m) =>
      partner === 'RESHIRAM' ? m.id === 643 : m.id === 644
    );
    if (!hasPartner) return;

    const sid = sessionRef.current;
    cur.busy = true;
    cur.gArm = false;
    if (!isTraining) {
      cur.gUsed = true;
    }
    syncUi();

    if (partner === 'RESHIRAM') {
      cur.gLbl = '화이트큐레무 합체';
      await say(
        '유전자쐐기가 눈부시게 공명한다! 큐레무와 레시라무의 진실의 힘이 하나가 된다!',
        700,
        sid
      );
      await playEvoFx(
        true,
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
          if (glIdx >= 0) {
            p.mv[glIdx] = { ...MOVES.iceburn, cp: MOVES.iceburn.pp };
          }
          const partnerIdx = cur.pt.findIndex((m) => m.id === 643);
          if (partnerIdx >= 0) {
            const [absorbed] = cur.pt.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            cur.pi = cur.pt.indexOf(p);
          }
          syncLegendarySynergyHpBonus(cur.pt);
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '레시라무가 합체하여 화이트큐레무가 되었다! (HP+120 / 얼어붙은 세계 → 콜드플레어 / 모든 기술에 화염·얼음결정 이펙트!)',
        950,
        sid
      );
    } else {
      cur.gLbl = '블랙큐레무 합체';
      await say(
        '유전자쐐기가 격렬하게 공명한다! 큐레무와 제크로무의 이상의 힘이 하나가 된다!',
        700,
        sid
      );
      await playEvoFx(
        true,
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
          if (glIdx >= 0) {
            p.mv[glIdx] = { ...MOVES.freezeshock, cp: MOVES.freezeshock.pp };
          }
          const partnerIdx = cur.pt.findIndex((m) => m.id === 644);
          if (partnerIdx >= 0) {
            const [absorbed] = cur.pt.splice(partnerIdx, 1);
            p.fusedPartner = absorbed;
            cur.pi = cur.pt.indexOf(p);
          }
          syncLegendarySynergyHpBonus(cur.pt);
          syncUi();
        },
        sid,
        'FUSION'
      );
      if (sid !== sessionRef.current) return;
      await say(
        '제크로무가 합체하여 블랙큐레무가 되었다! (HP+120 / 얼어붙은 세계 → 프리즈볼트 / 모든 기술에 번개·얼음결정 이펙트!)',
        950,
        sid
      );
    }

    if (sid !== sessionRef.current) return;
    cur.busy = false;
    syncUi();
    updateDialogue(`${josa(p.nm, '은', '는')} 무엇을 할까?`);
    setMenuView('FIGHT');
  };

  const handleSelectMenu = (view: MenuView) => {
    if (view === 'FIGHT') battleSound.uiMenu('FIGHT');
    else if (view === 'BAG') battleSound.uiMenu('BAG');
    else if (view === 'SWITCH') battleSound.uiMenu('SWITCH');
    else battleSound.uiMenu('BACK');
    if (view !== 'FIGHT') {
      snapRef.current.gArm = false;
      syncUi();
    }
    setMenuView(view);
  };

  const handleEncounterComplete = useCallback(() => {
    const current = encounterRef.current;
    encounterRef.current = null;
    setEncounterDraft(null);
    if (current) {
      legendaryDraftRef.current = current;
      setLegendaryDraft(current);
    }
  }, []);

  const handleConfirmRevive = useCallback((indices: number[]) => {
    setRevivePrompt(null);
    const resolver = reviveResolverRef.current;
    reviveResolverRef.current = null;
    resolver?.(indices);
  }, []);

  const proceedAfterLegendaryStage = async (
    nextStage: StageId | 'CHAMPION',
    team: Pokemon[],
    options?: {
      arceusEventDone?: boolean;
      birdMewEventDone?: boolean;
      johtoTowerEventDone?: boolean;
      eternatusEventDone?: boolean;
      keldeoEventDone?: boolean;
      preserveTeam?: boolean;
    }
  ) => {
    if (nextStage === 'CHAMPION') {
      snapRef.current.pt = resetTeamForBattle(team);
      snapRef.current.over = true;
      syncUi();
      await say(
        '🏆 그린, 레드, 코르니, 난천, 성호, 쿠쿠이 박사, N, 비주기, 그리고 플라드리 박사까지 모두 꺾고 진정한 챔피언이 되었다!!',
        3200
      );
      return;
    }
    if (nextStage === 'SAWYER' && !snapRef.current.sawyerEventDone) {
      snapRef.current.pt = resetTeamForBattle(team);
      snapRef.current.pi = 0;
      if (options?.arceusEventDone) {
        snapRef.current.arceusEventDone = true;
      }
      if (options?.birdMewEventDone) {
        snapRef.current.birdMewEventDone = true;
      }
      if (options?.johtoTowerEventDone) {
        snapRef.current.johtoTowerEventDone = true;
      }
      if (options?.eternatusEventDone) {
        snapRef.current.eternatusEventDone = true;
      }
      if (options?.keldeoEventDone) {
        snapRef.current.keldeoEventDone = true;
      }
      syncUi();
      await say(
        '⚠️ 미르시티 스타디움에서 칼로스리그 준결승 긴급 도전 신호가 울려 퍼진다!!',
        1100
      );
      setKalosSemifinalOpen(true);
      return;
    }
    await launchStage(nextStage, {
      announceReset: true,
      ...(options?.preserveTeam ? { preserveTeam: true } : { overrideTeam: team }),
      ...(options?.arceusEventDone ? { arceusEventDone: true } : {}),
      ...(options?.birdMewEventDone ? { birdMewEventDone: true } : {}),
      ...(options?.johtoTowerEventDone ? { johtoTowerEventDone: true } : {}),
      ...(options?.eternatusEventDone ? { eternatusEventDone: true } : {}),
      ...(options?.keldeoEventDone ? { keldeoEventDone: true } : {}),
    });
  };

  const handleConfirmLegendarySwap = async (
    legendaryIndex: number,
    replaceSlotIndex: number
  ) => {
    if (!legendaryDraft) return;
    battleSound.powerUp();
    const { nextStage, group } = legendaryDraft;
    const chosen = group.mons[legendaryIndex];
    const replaced = snapRef.current.pt[replaceSlotIndex];
    const updatedTeam = [...snapRef.current.pt];
    updatedTeam[replaceSlotIndex] = chosen;
    if (replaced.fusedPartner && updatedTeam.length < 6) {
      updatedTeam.push(replaced.fusedPartner);
    }
    snapRef.current.pt = updatedTeam;
    legendaryDraftRef.current = null;
    setLegendaryDraft(null);
    await say(
      `${replaced.nm} 대신 ${josa(chosen.nm, '이', '가')} 파티에 합류했다!`,
      900
    );

    const nextTeam = updatedTeam;
    if (triggerArceusCreationIfReady(nextTeam, nextStage)) {
      return;
    }
    if (triggerJohtoTowerIfReady(nextTeam, nextStage)) {
      return;
    }
    if (triggerForcesAwakeningIfReady(nextTeam, nextStage)) {
      return;
    }
    if (triggerBirdMewEventIfReady(nextTeam, nextStage)) {
      return;
    }
    if (triggerEternatusEventIfReady(nextTeam, nextStage)) {
      return;
    }
    if (triggerKeldeoEventIfReady(nextTeam, nextStage)) {
      return;
    }

    await proceedAfterLegendaryStage(nextStage, nextTeam);
  };

  const handleCompleteJohtoTowerEvent = async (finalTeam: Pokemon[]) => {
    if (!johtoEvent) return;
    const { data, nextStage } = johtoEvent;
    setJohtoEvent(null);
    snapRef.current.johtoTowerEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, finalTeam.length - 1));
    syncRuinousPartyBonus(finalTeam);
    syncLegendarySynergyHpBonus(finalTeam);
    addLog(
      `🔥🌪️ 삼신수 공명 발동! 불꽃 속에서 ${data.hoOh.nm}(HP ${data.hoOh.maxHp})가, 걷히는 폭풍우 속에서 ${data.lugia.nm}(HP ${data.lugia.maxHp})가 파티에 합류했다!`
    );
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = 0;
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      const lead = snapRef.current.pt[0];
      if (!snapRef.current.over && lead) {
        updateDialogue(`${josa(lead.nm, '은', '는')} 무엇을 할까?`);
        setMenuView('MAIN');
      }
      return;
    }
    await proceedAfterLegendaryStage(nextStage, finalTeam, { johtoTowerEventDone: true });
  };

  const handleCompleteOriginGeneEvent = async (finalTeam: Pokemon[]) => {
    if (!originGeneEvent) return;
    const { data, nextStage } = originGeneEvent;
    setOriginGeneEvent(null);
    snapRef.current.birdMewEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, finalTeam.length - 1));
    syncRuinousPartyBonus(finalTeam);
    syncLegendarySynergyHpBonus(finalTeam);
    addLog(
      `✨ 프리져·파이어·썬더의 유전자가 공명해 사이코 쇼크가 작렬한 뒤, ${data.mew.nm}와 ${data.mewtwo.nm}가 파티에 합류했다!`
    );
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = 0;
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      const lead = snapRef.current.pt[0];
      if (!snapRef.current.over && lead) {
        updateDialogue(`${josa(lead.nm, '은', '는')} 무엇을 할까?`);
        setMenuView('MAIN');
      }
      return;
    }
    await proceedAfterLegendaryStage(nextStage, finalTeam, { birdMewEventDone: true });
  };

  const handleCompleteForcesEvent = async (replaceSlotIndex: number | null) => {
    if (!forcesEvent) return;
    const { team, nextStage } = forcesEvent;
    setForcesEvent(null);

    const transformed = team.map((m) => {
      const cid = getCanonicalSpeciesId(m.id);
      if (cid === 641 || cid === 642 || cid === 645) {
        return resetPokemonForBattle(transformForceMonToTherian(m));
      }
      return m;
    });
    const enamorus = resetPokemonForBattle(createEnamorusTherian());
    let finalTeam: Pokemon[];
    let swapMsg: string;
    if (replaceSlotIndex === null || replaceSlotIndex < 0 || replaceSlotIndex >= transformed.length) {
      finalTeam = [...transformed, enamorus];
      swapMsg = `✨ 로스 삼신이 모두 영물폼으로 각성하고, ${josa(enamorus.nm, '이', '가')} 파티에 합류했다!`;
    } else {
      const replaced = transformed[replaceSlotIndex];
      finalTeam = [...transformed];
      finalTeam[replaceSlotIndex] = enamorus;
      swapMsg = `✨ 로스 삼신이 영물폼으로 각성하고, ${replaced.nm} 대신 ${josa(enamorus.nm, '이', '가')} 파티에 합류했다!`;
    }

    snapRef.current.pt = finalTeam;
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = Math.min(snapRef.current.pi, readyTeam.length - 1);
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      addLog(swapMsg);
      if (hasAllTherianForcesSynergy(readyTeam)) {
        addLog('☁️ 영물폼 사신이 모여 시너지 「화신의 계약」이 활성화되었다!');
      }
      if (!snapRef.current.over) {
        updateDialogue(swapMsg);
      }
      return;
    }

    addLog(swapMsg);
    await proceedAfterLegendaryStage(nextStage, finalTeam);
  };

  const handleCompleteEternatusEvent = async (finalTeam: Pokemon[]) => {
    if (!eternatusEvent) return;
    const { data, nextStage } = eternatusEvent;
    setEternatusEvent(null);
    snapRef.current.eternatusEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, finalTeam.length - 1));
    syncRuinousPartyBonus(finalTeam);
    syncLegendarySynergyHpBonus(finalTeam);
    const joined = finalTeam.some((m) => getCanonicalSpeciesId(m.id) === ETERNATUS_ID);
    addLog(
      joined
        ? `🌌 자시안·자마젠타의 블랙나이트 공명으로 땅에서 재앙의 기둥빔이 솟구친 뒤, 초전설 ${data.eternatus.nm}(HP ${data.eternatus.maxHp})가 파티에 합류했다!`
        : '🌌 자시안·자마젠타의 블랙나이트 공명을 마치고 기존 파티를 유지했다.'
    );
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, readyTeam.length - 1));
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      const lead = snapRef.current.pt[0];
      if (!snapRef.current.over && lead) {
        updateDialogue(`${josa(lead.nm, '은', '는')} 무엇을 할까?`);
        setMenuView('MAIN');
      }
      return;
    }
    await proceedAfterLegendaryStage(nextStage, finalTeam, { eternatusEventDone: true });
  };

  const handleCompleteKeldeoEvent = async (finalTeam: Pokemon[]) => {
    if (!keldeoEvent) return;
    const { data, nextStage } = keldeoEvent;
    setKeldeoEvent(null);
    snapRef.current.keldeoEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, finalTeam.length - 1));
    syncRuinousPartyBonus(finalTeam);
    syncLegendarySynergyHpBonus(finalTeam);
    const joined = finalTeam.some((m) => getCanonicalSpeciesId(m.id) === KELDEO_ID);
    addLog(
      joined
        ? `⚔️⭐ 하나 성검사 공명! 하늘에서 내려온 거대한 별빛이 폭발하며 환상의 포켓몬 ${data.keldeo.nm}(HP ${data.keldeo.maxHp})가 파티에 합류했다!`
        : '⚔️⭐ 하나 성검사 공명을 마치고 기존 파티를 유지했다.'
    );
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = Math.min(snapRef.current.pi, Math.max(0, readyTeam.length - 1));
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      const lead = snapRef.current.pt[0];
      if (!snapRef.current.over && lead) {
        updateDialogue(`${josa(lead.nm, '은', '는')} 무엇을 할까?`);
        setMenuView('MAIN');
      }
      return;
    }
    await proceedAfterLegendaryStage(nextStage, finalTeam, { keldeoEventDone: true });
  };

  const handleCompleteArceusEvent = async () => {
    if (!arceusEvent) return;
    const { data, nextStage, finalTeam } = arceusEvent;
    setArceusEvent(null);
    snapRef.current.arceusEventDone = true;
    snapRef.current.pt = finalTeam;
    snapRef.current.pi = 0;
    addLog(
      `✨ 시공의 삼신 공명으로 ${data.addedThird.nm}이(가) 자동 추가되어 디아루가·펄기아·기라티나가 전부 오리진폼으로 각성하고, 나머지 포켓몬이 사라진 뒤 ${data.arceus.nm}(HP ${data.arceus.maxHp})가 파티에 합류했다!`
    );
    if (nextStage === 'STAY') {
      const readyTeam = resetTeamForBattle(finalTeam);
      snapRef.current.pt = readyTeam;
      snapRef.current.pi = 0;
      snapRef.current.fs = false;
      snapRef.current.gArm = false;
      snapRef.current.busy = false;
      setPlayerAnimClass('');
      setPlayerOverrideMon(null);
      syncUi();
      const lead = snapRef.current.pt[0];
      if (!snapRef.current.over && lead) {
        updateDialogue(`${josa(lead.nm, '은', '는')} 무엇을 할까?`);
        setMenuView('MAIN');
      }
      return;
    }
    await proceedAfterLegendaryStage(nextStage, finalTeam, { arceusEventDone: true });
  };

  const handleCompleteBattleBondEvent = (finalTeam?: Pokemon[]) => {
    if (!battleBondEvent) return;
    const { baseTeam, nextGroup, isRecruit } = battleBondEvent;
    setBattleBondEvent(null);
    const upgradedTeam = isRecruit
      ? resetTeamForBattle(finalTeam && finalTeam.length > 0 ? finalTeam : baseTeam)
      : resetTeamForBattle(
          baseTeam.map((m) =>
            getCanonicalSpeciesId(m.id) === 658 ? unlockGreninjaBattleBond(m) : m
          )
        );
    const recruitedGreninja =
      isRecruit && upgradedTeam.some((m) => getCanonicalSpeciesId(m.id) === 658);
    snapRef.current.pt = upgradedTeam;
    snapRef.current.pi = 0;
    snapRef.current.preSawyerTeam = undefined;
    snapRef.current.sawyerEventDone = true;
    snapRef.current.sawyerSceptileEventDone = true;
    snapRef.current.wishingStars = (snapRef.current.wishingStars ?? 0) + 3;
    setPlayerAnimClass('');
    syncUi();
    battleSound.powerUp();
    battleSound.shinySparkle();
    const doneMsg = isRecruit
      ? recruitedGreninja
        ? '✨ 유대변화 개굴닌자(지우개굴닌자 각성 가능)가 파티에 합류했다! (⭐ 소원의별 +3개 획득!)'
        : '✨ 칼로스리그 준결승을 돌파하고 기존 파티로 복귀했다! (⭐ 소원의별 +3개 획득!)'
      : '✨ 원래 파티로 복귀하고, 개굴닌자의 특성이 「유대변화」로 바뀌었다! (⭐ 소원의별 +3개 획득!)';
    addLog(doneMsg);
    updateDialogue(doneMsg);
    triggerLegendaryEncounter('SAWYER', 'CYNTHIA', nextGroup);
  };

  const handleRerollLegendaryDraft = () => {
    const current = legendaryDraftRef.current ?? legendaryDraft;
    if (!current) return;
    const stars = snapRef.current.wishingStars ?? 0;
    if (stars < 1) return;

    snapRef.current.wishingStars = stars - 1;
    battleSound.shinySparkle();

    const isHigh =
      current.defeatedStage === 'N' ||
      current.defeatedStage === 'GIOVANNI';
    const seenRef = isHigh ? seenHighGroupsRef : seenLowGroupsRef;
    const totalGroups = 8;
    const exclude = Array.from(new Set([...seenRef.current, current.group.id]));
    const nextGroup = isHigh
      ? createHighLegendaryGroup(
          exclude.length >= totalGroups ? [current.group.id] : exclude,
          snapRef.current.pt
        )
      : createRandomLegendaryGroup(
          exclude.length >= totalGroups ? [current.group.id] : exclude,
          snapRef.current.pt
        );
    if (exclude.length >= totalGroups) {
      seenRef.current = [nextGroup.id];
    } else {
      seenRef.current = [
        ...seenRef.current.filter((id) => id !== nextGroup.id),
        nextGroup.id,
      ];
    }

    const nextDraft: LegendaryDraftState = {
      ...current,
      group: nextGroup,
    };
    legendaryDraftRef.current = nextDraft;
    setLegendaryDraft(nextDraft);
    syncUi();

    const rerollMsg = `⭐ 소원의별을 사용해 전설의 포켓몬(${nextGroup.title})을 다시 뽑았다!`;
    updateDialogue(rerollMsg);
    addLog(rerollMsg);
  };

  const handleOpenSubLegendaryShop = (
    fromDraft = false,
    tier: 'SUB' | 'SUPER' = 'SUB'
  ) => {
    battleSound.click();
    setSubLegendaryShop({
      tier,
      subMons: createGuaranteedSubLegendaryList(),
      superMons: createGuaranteedSuperLegendaryList(),
      fromDraft,
      recruitedCount: 0,
    });
  };

  const handleConfirmSubLegendaryShop = async (
    chosen: Pokemon,
    replaceSlotIndex: number,
    cost: number
  ) => {
    const cur = snapRef.current;
    const stars = cur.wishingStars ?? 0;
    if (stars < cost) return;

    const isFromDraft = Boolean(subLegendaryShop?.fromDraft && legendaryDraft);

    cur.wishingStars = stars - cost;
    const replaced = cur.pt[replaceSlotIndex];
    const recruited = isFromDraft ? chosen : resetPokemonForBattle(chosen);
    const updatedTeam = [...cur.pt];
    updatedTeam[replaceSlotIndex] = recruited;
    if (replaced?.fusedPartner && updatedTeam.length < 6) {
      updatedTeam.push(resetPokemonForBattle(replaced.fusedPartner));
    }
    cur.pt = updatedTeam;
    if (!isFromDraft && replaceSlotIndex === cur.pi) {
      cur.fs = false;
      setPlayerAnimClass('');
    }
    battleSound.powerUp();

    const ruinousActivated = !isFromDraft && syncRuinousPartyBonus(cur.pt);
    const synergyHpActivated = !isFromDraft && syncLegendarySynergyHpBonus(cur.pt);
    syncUi();
    setSubLegendaryShop((prev) =>
      prev ? { ...prev, recruitedCount: (prev.recruitedCount ?? 0) + 1 } : prev
    );

    const recruitMsg = `⭐ 소원의별을 사용해 ${replaced.nm} 대신 ${josa(recruited.nm, '이', '가')} 확정 영입되었다!`;
    updateDialogue(recruitMsg);
    addLog(recruitMsg);
    if (ruinousActivated) {
      addLog('🌑 사흉수 4마리가 모두 모여 재앙의파편이 발동! 모든 사흉수 포켓몬의 체력이 50 증가했다!');
    }
    if (synergyHpActivated) {
      addLog('✨ 시너지가 발동된 전설의 포켓몬들의 최대 체력이 +30 증가했다!');
    }
  };

  const handleCloseSubLegendaryShop = async () => {
    const shop = subLegendaryShop;
    const draft = legendaryDraftRef.current ?? legendaryDraft;
    setSubLegendaryShop(null);
    if (!shop || (shop.recruitedCount ?? 0) <= 0) return;

    const cur = snapRef.current;
    if (shop.fromDraft && draft) {
      legendaryDraftRef.current = null;
      setLegendaryDraft(null);
      const nextTeam = cur.pt;
      if (triggerArceusCreationIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      if (triggerJohtoTowerIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      if (triggerForcesAwakeningIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      if (triggerBirdMewEventIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      if (triggerEternatusEventIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      if (triggerKeldeoEventIfReady(nextTeam, draft.nextStage)) {
        return;
      }
      await proceedAfterLegendaryStage(draft.nextStage, nextTeam);
      return;
    }

    if (triggerArceusCreationIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (triggerJohtoTowerIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (triggerForcesAwakeningIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (triggerBirdMewEventIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (triggerEternatusEventIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (triggerKeldeoEventIfReady(cur.pt, 'STAY')) {
      return;
    }
    if (!cur.over && !cur.busy) {
      updateDialogue(
        cur.fs
          ? '다음 포켓몬을 선택하세요!'
          : `${josa(cur.pt[cur.pi].nm, '은', '는')} 무엇을 할까?`
      );
    }
  };

  const handleSkipLegendarySwap = async () => {
    if (!legendaryDraft) return;
    battleSound.click();
    const { nextStage } = legendaryDraft;
    legendaryDraftRef.current = null;
    setLegendaryDraft(null);
    if (triggerArceusCreationIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    if (triggerJohtoTowerIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    if (triggerForcesAwakeningIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    if (triggerBirdMewEventIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    if (triggerEternatusEventIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    if (triggerKeldeoEventIfReady(snapRef.current.pt, nextStage)) {
      return;
    }
    await proceedAfterLegendaryStage(nextStage, snapRef.current.pt, {
      preserveTeam: true,
    });
  };

  const handleGoogleLogin = async () => {
    battleSound.click();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const user = await signInWithGoogle();
      setFirebaseUser(user);
      void loadMultiSaveSlotsFromFirestore(user.uid)
        .then((loadedMulti) => {
          setCloudMultiSlots(loadedMulti);
          setMultiSaveSlots(loadedMulti);
        })
        .catch(() => {});
      const loaded = await loadSaveSlotsFromFirestore(user.uid);
      setCloudSlots(loaded);
      setSaveSlots(loaded);
      const latest = getMostRecentSlot(loaded);
      if (latest) {
        autoResumedUidRef.current = user.uid;
        setStartModalOpen(false);
        setStartModalCancelable(false);
        restoreSavedGame(latest.data);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google 로그인이 취소되었습니다.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('브라우저 팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도해 주세요.');
      } else {
        setAuthError(
          err instanceof Error
            ? `Google 로그인 중 오류가 발생했습니다: ${err.message}`
            : 'Google 로그인 중 오류가 발생했습니다.'
        );
      }
    } finally {
      setAuthBusy(false);
      setAuthReady(true);
    }
  };

  const handleGoogleLogout = async () => {
    battleSound.click();
    setAuthError(null);
    autoResumedUidRef.current = null;
    try {
      await signOutGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? `로그아웃 오류: ${err.message}` : '로그아웃에 실패했습니다.'
      );
    }
  };

  const handleSyncLocalToCloudAndResume = async () => {
    battleSound.click();
    const user = firebaseUserRef.current;
    if (!user) return;
    const latestLocal = getMostRecentSlot(localSlots);
    if (!latestLocal) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const nextCloud: SaveSlotMap = {};
      for (const slotId of SAVE_SLOT_IDS) {
        const d = localSlots[slotId];
        if (d) {
          await writeSaveSlotToFirestore(user.uid, slotId, d);
          nextCloud[slotId] = d;
        }
      }
      setCloudSlots(nextCloud);
      setSaveSlots(nextCloud);
      const nextCloudMulti: MultiSaveSlotMap = {};
      for (const slotId of SAVE_SLOT_IDS) {
        const md = localMultiSlots[slotId];
        if (md) {
          await writeMultiSaveSlotToFirestore(user.uid, slotId, md);
          nextCloudMulti[slotId] = md;
        }
      }
      if (Object.keys(nextCloudMulti).length > 0) {
        setCloudMultiSlots(nextCloudMulti);
        setMultiSaveSlots(nextCloudMulti);
      }
      autoResumedUidRef.current = user.uid;
      setStartModalOpen(false);
      setStartModalCancelable(false);
      restoreSavedGame(latestLocal.data);
    } catch (err) {
      setAuthError(
        err instanceof Error ? `동기화 오류: ${err.message}` : '로컬 데이터 동기화에 실패했습니다.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOpenSaveModal = () => {
    battleSound.click();
    if (firebaseUserRef.current) {
      setSaveSlots(cloudSlots);
    } else {
      const locs = loadAllSaveSlots();
      setLocalSlots(locs);
      setSaveSlots(locs);
    }
    setSaveModal({ mode: 'save' });
  };

  const handleSaveToSlot = (slot: SaveSlotId) => {
    battleSound.click();
    if (saveCurrentGameToSlot(slot)) {
      setSaveModal(null);
      setSaveFeedback(slot);
      setTimeout(() => setSaveFeedback(null), 1900);
    }
  };

  const handleLoadSavedFromUi = async () => {
    battleSound.click();
    const user = firebaseUserRef.current;
    if (user) {
      try {
        const loaded = await loadSaveSlotsFromFirestore(user.uid);
        setCloudSlots(loaded);
        setSaveSlots(loaded);
        if (hasAnySavedSlot(loaded)) {
          setSaveModal({ mode: 'load' });
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? `불러오기 오류: ${err.message}` : '클라우드 저장 데이터를 불러오지 못했습니다.'
        );
      }
      return;
    }
    const backup = await loadAllSaveSlotsBackup();
    setLocalSlots(backup);
    setSaveSlots(backup);
    if (hasAnySavedSlot(backup)) {
      setSaveModal({ mode: 'load' });
    }
  };

  const handleLoadSlot = (slot: SaveSlotId) => {
    battleSound.click();
    const target = firebaseUserRef.current
      ? cloudSlots[slot] ?? saveSlots[slot]
      : saveSlots[slot] ?? loadAllSaveSlots()[slot];
    if (target) {
      setStartModalOpen(false);
      setStartModalCancelable(false);
      restoreSavedGame(target);
    }
  };

  const handleFreshRestart = () => {
    battleSound.click();
    sessionRef.current++;
    battleSound.stopBgm(true);
    setStartModalOpen(false);
    setStartModalCancelable(false);
    setSaveModal(null);
    setEncounterDraft(null);
    setLegendaryDraft(null);
    setRevivePrompt(null);
    setFusionModal(false);
    setMewtwoMegaModal(false);
    setPlateModal(false);
    setEditModalOpen(false);
    setSubLegendaryShop(null);
    setArceusEvent(null);
    setJohtoEvent(null);
    setOriginGeneEvent(null);
    setForcesEvent(null);
    setEternatusEvent(null);
    setKeldeoEvent(null);
    setKalosSemifinalOpen(false);
    setRegiAssist(null);
    setWishTrioAssist(null);
    setWeatherTrioRayquaza(null);
    setLunarNightmareAssist(null);
    setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
    setTeamBuilderCancelable(false);
    setTeamBuilderOpen(true);
  };

  const handleConfirmCustomTeam = (pickedTeam: Pokemon[]) => {
    setTeamBuilderOpen(false);
    setTeamBuilderCancelable(false);
    void launchStage('GREEN', {
      clearLog: true,
      overrideTeam: pickedTeam,
      arceusEventDone: false,
      birdMewEventDone: false,
      johtoTowerEventDone: false,
      eternatusEventDone: false,
      keldeoEventDone: false,
      sawyerEventDone: false,
      preSawyerTeam: undefined,
      sawyerSceptileEventDone: false,
    });
  };

  const handleStartSawyerSemifinal = () => {
    battleSound.click();
    setKalosSemifinalOpen(false);
    const savedTeam = resetTeamForBattle(
      snapRef.current.stage === 'SAWYER' && snapRef.current.preSawyerTeam?.length
        ? snapRef.current.preSawyerTeam
        : snapRef.current.pt
    );
    const sawyerParty = createSawyerBattlePlayerTeam(savedTeam);
    void launchStage('SAWYER', {
      overrideTeam: sawyerParty,
      preSawyerTeam: savedTeam,
      sawyerEventDone: false,
      sawyerSceptileEventDone: false,
    });
  };

  const handleDeleteSlot = (slot: SaveSlotId) => {
    battleSound.click();
    const wasBoot = saveModal?.mode === 'boot';
    const user = firebaseUserRef.current;
    if (user) {
      const nextCloud: SaveSlotMap = { ...cloudSlots };
      delete nextCloud[slot];
      setCloudSlots(nextCloud);
      setSaveSlots(nextCloud);
      void deleteSaveSlotFromFirestore(user.uid, slot).catch((err) => {
        setAuthError(
          err instanceof Error ? `삭제 오류: ${err.message}` : '클라우드 슬롯 삭제에 실패했습니다.'
        );
      });
      if (wasBoot && !hasAnySavedSlot(nextCloud)) {
        setSaveModal(null);
        setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
        setTeamBuilderCancelable(false);
        setTeamBuilderOpen(true);
      } else if (saveModal?.mode === 'load' && !hasAnySavedSlot(nextCloud)) {
        setSaveModal(null);
      }
      return;
    }

    const next = clearSaveSlot(slot);
    setLocalSlots(next);
    setSaveSlots(next);
    if (wasBoot && !hasAnySavedSlot(next)) {
      setSaveModal(null);
      setIntro({ show: false, open: false, flashGo: false, barPhase: 'idle' });
      setTeamBuilderCancelable(false);
      setTeamBuilderOpen(true);
    } else if (saveModal?.mode === 'load' && !hasAnySavedSlot(next)) {
      setSaveModal(null);
    }
  };

  const handleOpenEditModal = () => {
    const cur = snapRef.current;
    if (
      cur.busy ||
      cur.over ||
      encounterRef.current ||
      legendaryDraftRef.current ||
      revivePrompt !== null ||
      fusionModal ||
      mewtwoMegaModal ||
      plateModal ||
      saveModal !== null ||
      teamBuilderOpen ||
      subLegendaryShop !== null ||
      arceusEvent !== null ||
      johtoEvent !== null ||
      originGeneEvent !== null ||
      forcesEvent !== null ||
      eternatusEvent !== null ||
      keldeoEvent !== null ||
      battleBondEvent !== null ||
      kalosSemifinalOpen
    ) {
      return;
    }
    battleSound.click();
    setEditModalOpen(true);
  };

  const handleApplyLegendaryEdit = (
    chosenMon: Pokemon,
    replaceSlotIndex: number | null
  ) => {
    const cur = snapRef.current;
    const editedMon = resetPokemonForBattle(chosenMon);
    if (chosenMon.shiny) editedMon.shiny = true;
    battleSound.powerUp();

    let editMsg = '';
    let replacedMon: Pokemon | null = null;
    if (replaceSlotIndex === null) {
      if (cur.pt.length < 6) {
        cur.pt = [...cur.pt, editedMon];
        editMsg = `✏️ [에딧] 빈 슬롯(${cur.pt.length}번)에 ${editedMon.shiny ? '✨ ' : ''}${josa(editedMon.nm, '이', '가')} 파티에 합류했다!`;
      } else {
        const replaced = cur.pt[cur.pt.length - 1];
        replacedMon = replaced;
        const nextTeam = [...cur.pt];
        nextTeam[cur.pt.length - 1] = editedMon;
        cur.pt = nextTeam;
        editMsg = `✏️ [에딧] ${replaced.nm} 대신 ${editedMon.shiny ? '✨ ' : ''}${josa(editedMon.nm, '이', '가')} 파티에 합류했다!`;
      }
    } else {
      const replaced = cur.pt[replaceSlotIndex];
      replacedMon = replaced;
      const nextTeam = [...cur.pt];
      nextTeam[replaceSlotIndex] = editedMon;
      cur.pt = nextTeam;
      if (replaceSlotIndex === cur.pi) {
        cur.fs = false;
        cur.gArm = false;
        setPlayerAnimClass('');
        setPlayerOverrideMon(null);
      }
      editMsg = `✏️ [에딧] ${replaced.nm} 대신 ${editedMon.shiny ? '✨ ' : ''}${josa(editedMon.nm, '이', '가')} ${replaceSlotIndex + 1}번 슬롯에 합류했다!`;
    }

    const ruinousActivated = syncRuinousPartyBonus(cur.pt);
    const synergyHpActivated = syncLegendarySynergyHpBonus(cur.pt);
    syncUi();
    addLog(editMsg);
    if (ruinousActivated) {
      addLog('🌑 사흉수 4마리가 모두 모여 재앙의파편이 발동! 모든 사흉수 포켓몬의 체력이 50 증가했다!');
    }
    if (synergyHpActivated) {
      addLog('✨ 시너지가 발동된 포켓몬들의 최대 체력이 영구적으로 +30 증가했다! (1회)');
    }
    const editedCanonId = getCanonicalSpeciesId(editedMon.id);
    const replacedCanonId = replacedMon ? getCanonicalSpeciesId(replacedMon.id) : null;
    const replayArceus =
      (CREATION_TRIO_IDS as readonly number[]).includes(editedCanonId) || replacedCanonId === 493;
    const replayJohto =
      (JOHTO_BEAST_IDS as readonly number[]).includes(editedCanonId) ||
      replacedCanonId === 249 ||
      replacedCanonId === 250;
    const replayBirdMew =
      (BIRD_TRIO_IDS as readonly number[]).includes(editedCanonId) ||
      replacedCanonId === 150 ||
      replacedCanonId === 151;
    const replayEternatus =
      editedCanonId === 888 || editedCanonId === 889 || replacedCanonId === ETERNATUS_ID;
    const replayKeldeo =
      (SWORDS_OF_JUSTICE_IDS as readonly number[]).includes(editedCanonId) ||
      replacedCanonId === KELDEO_ID;

    if (triggerArceusCreationIfReady(cur.pt, 'STAY', replayArceus)) {
      setEditModalOpen(false);
      return;
    }
    if (triggerJohtoTowerIfReady(cur.pt, 'STAY', replayJohto)) {
      setEditModalOpen(false);
      return;
    }
    if (triggerForcesAwakeningIfReady(cur.pt, 'STAY')) {
      setEditModalOpen(false);
      return;
    }
    if (triggerBirdMewEventIfReady(cur.pt, 'STAY', replayBirdMew)) {
      setEditModalOpen(false);
      return;
    }
    if (triggerEternatusEventIfReady(cur.pt, 'STAY', replayEternatus)) {
      setEditModalOpen(false);
      return;
    }
    if (triggerKeldeoEventIfReady(cur.pt, 'STAY', replayKeldeo)) {
      setEditModalOpen(false);
      return;
    }
    if (!cur.over && !cur.busy) {
      updateDialogue(
        cur.fs
          ? '다음 포켓몬을 선택하세요!'
          : `${josa(cur.pt[cur.pi].nm, '은', '는')} 무엇을 할까?`
      );
    }
  };

  const toggleMute = () => {
    const next = !muted;
    battleSound.muted = next;
    setMuted(next);
  };

  const handleCycleBattleSpeed = () => {
    const next = cycleBattleSpeed();
    setBattleSpeed(next);
    battleSound.click();
  };

  const handleEnterMultiMode = () => {
    battleSound.uiMenu('FIGHT');
    sessionRef.current++;
    battleSound.stopBgm(true);
    if (reviveResolverRef.current) {
      reviveResolverRef.current([]);
      reviveResolverRef.current = null;
    }
    setRevivePrompt(null);
    setFusionModal(false);
    setMewtwoMegaModal(false);
    setPlateModal(false);
    setTeamBuilderOpen(false);
    setSubLegendaryShop(null);
    setArceusEvent(null);
    setJohtoEvent(null);
    setOriginGeneEvent(null);
    setForcesEvent(null);
    setKalosSemifinalOpen(false);
    setEncounterDraft(null);
    setLegendaryDraft(null);
    setSaveModal(null);
    setPlayerOverrideMon(null);
    setEnemyOverrideMon(null);
    setMultiP1(undefined);
    setMultiP2(undefined);
    setMultiSavedInit(null);
    setMultiInitPhase('CHAR_P1');
    setMultiSetupKey((k) => k + 1);
    setAppMode('MULTI_SETUP');
  };

  const handleSaveMultiSlot = (slot: SaveSlotId, payload: MultiSavedGameData): boolean => {
    const user = firebaseUserRef.current;
    if (user) {
      setCloudMultiSlots((prev) => {
        const next = { ...prev, [slot]: payload };
        setMultiSaveSlots(next);
        return next;
      });
      void writeMultiSaveSlotToFirestore(user.uid, slot, payload).catch((err) => {
        setAuthError(
          err instanceof Error
            ? `멀티 클라우드 저장 오류: ${err.message}`
            : '멀티 클라우드 저장 중 오류가 발생했습니다.'
        );
      });
      return true;
    }

    const ok = writeMultiSaveSlot(slot, payload);
    if (ok) {
      const nextLocal = loadAllMultiSaveSlots();
      setLocalMultiSlots(nextLocal);
      setMultiSaveSlots(nextLocal);
    }
    return ok;
  };

  const handleDeleteMultiSlot = (slot: SaveSlotId) => {
    const user = firebaseUserRef.current;
    if (user) {
      const nextCloud: MultiSaveSlotMap = { ...cloudMultiSlots };
      delete nextCloud[slot];
      setCloudMultiSlots(nextCloud);
      setMultiSaveSlots(nextCloud);
      void deleteMultiSaveSlotFromFirestore(user.uid, slot).catch((err) => {
        setAuthError(
          err instanceof Error
            ? `멀티 삭제 오류: ${err.message}`
            : '멀티 클라우드 슬롯 삭제에 실패했습니다.'
        );
      });
      return;
    }

    const next = clearMultiSaveSlot(slot);
    setLocalMultiSlots(next);
    setMultiSaveSlots(next);
  };

  const handleLoadMultiSlot = (slot: SaveSlotId) => {
    const target = firebaseUserRef.current
      ? cloudMultiSlots[slot] ?? multiSaveSlots[slot]
      : multiSaveSlots[slot] ?? loadAllMultiSaveSlots()[slot];
    if (!target) return;
    battleSound.stopBgm(true);
    sessionRef.current++;
    setMultiP1(target.p1Setup);
    setMultiP2(target.p2Setup);
    setMultiSavedInit(target);
    setMultiBattleKey((k) => k + 1);
    setAppMode('MULTI_BATTLE');
  };

  const handleExitMultiToSingle = () => {
    battleSound.stopBgm(true);
    setMultiSavedInit(null);
    setAppMode('SINGLE');
    if (intro.show || snapRef.current.busy || snapRef.current.over) {
      const hasAlive = snapRef.current.pt.some((m) => m.hp > 0);
      void launchStage(hasAlive ? snapRef.current.stage : 'GREEN', {
        preserveTeam: hasAlive,
        clearLog: !hasAlive,
      });
    } else {
      const curSnap = snapRef.current;
      const curE = curSnap.et[curSnap.ei];
      let nextBgm: BgmTrackId = curSnap.stage;
      if (
        curSnap.stage === 'SAWYER' &&
        (curE?.mS === 1 || curSnap.et.some((m) => m.mS === 1 && m.hp > 0))
      ) {
        nextBgm = 'SAWYER_SCEPTILE';
      } else if (
        curSnap.stage === 'SAWYER' &&
        (curE?.id === 254 || curSnap.sawyerSceptileEventDone)
      ) {
        nextBgm = 'SAWYER_SCEPTILE';
      } else if (
        curSnap.stage === 'GIOVANNI' &&
        (curE?.mMY === 1 || curSnap.et.some((m) => m.mMY === 1 && m.hp > 0))
      ) {
        nextBgm = 'GIOVANNI_MMY';
      } else if (curSnap.stage === 'N') {
        const zIdx = curSnap.et.findIndex((m) => m.id === 644);
        if (zIdx !== -1 && (curSnap.ei >= zIdx || curSnap.et[zIdx].hp < curSnap.et[zIdx].maxHp)) {
          nextBgm = 'N_ZEKROM';
        }
      } else if (curSnap.stage === 'LYSANDRE') {
        if (curE?.berserkPerfect || curSnap.et.some((m) => m.berserkPerfect && m.hp > 0)) {
          nextBgm = 'LYSANDRE_ZYGARDE_100';
        } else if (curE?.berserkZygarde || curSnap.et.some((m) => m.berserkZygarde && m.hp > 0)) {
          nextBgm = 'LYSANDRE_ZYGARDE';
        }
      }
      battleSound.playBgm(nextBgm);
    }
  };

  const handleRerollMultiDraft = () => {
    battleSound.stopBgm(true);
    setMultiP1((prev) =>
      prev ? { ...prev, draft: [], ready: false, nameConfirmed: true } : prev
    );
    setMultiP2((prev) =>
      prev ? { ...prev, draft: [], ready: false, nameConfirmed: true } : prev
    );
    setMultiSavedInit(null);
    setMultiInitPhase('NAME_AND_ROULETTE');
    setMultiSetupKey((k) => k + 1);
    setAppMode('MULTI_SETUP');
  };

  if (appMode === 'MULTI_SETUP') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
        <main className="w-full max-w-[980px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden">
          <MultiSetupFlow
            key={multiSetupKey}
            initialPhase={multiInitPhase}
            initialP1={multiP1}
            initialP2={multiP2}
            multiSaveSlots={multiSaveSlots}
            onLoadMultiSlot={handleLoadMultiSlot}
            onDeleteMultiSlot={handleDeleteMultiSlot}
            onStartBattle={(p1, p2) => {
              setMultiP1(p1);
              setMultiP2(p2);
              setMultiSavedInit(null);
              setMultiBattleKey((k) => k + 1);
              setAppMode('MULTI_BATTLE');
            }}
            onExitToSingle={handleExitMultiToSingle}
          />
        </main>
      </div>
    );
  }

  if (appMode === 'MULTI_BATTLE' && multiP1 && multiP2) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
        <MultiBattleView
          key={multiBattleKey}
          p1Setup={multiP1}
          p2Setup={multiP2}
          initialSavedGame={multiSavedInit}
          multiSaveSlots={multiSaveSlots}
          onSaveMultiSlot={handleSaveMultiSlot}
          onLoadMultiSlot={handleLoadMultiSlot}
          onDeleteMultiSlot={handleDeleteMultiSlot}
          onRerollDraft={handleRerollMultiDraft}
          onBackToSingle={handleExitMultiToSingle}
          muted={muted}
          onToggleMute={toggleMute}
          hasSavedGame={hasSavedGame}
          accountEmail={firebaseUser?.email}
          onLoadSavedFromMulti={() => {
            battleSound.stopBgm(true);
            setAppMode('SINGLE');
            void handleLoadSavedFromUi();
          }}
          onOpenTrainerSelectFromMulti={() => {
            battleSound.stopBgm(true);
            setAppMode('SINGLE');
            setTrainerSelectModalOpen(true);
          }}
          onOpenAccountFromMulti={() => {
            battleSound.stopBgm(true);
            setAppMode('SINGLE');
            setStartModalCancelable(true);
            setStartModalOpen(true);
          }}
        />
      </div>
    );
  }

  const stageMeta = STAGES[snap.stage];
  const canSave = !(
    intro.show ||
    revivePrompt !== null ||
    fusionModal ||
    mewtwoMegaModal ||
    plateModal ||
    teamBuilderOpen ||
    subLegendaryShop !== null ||
    arceusEvent !== null ||
    johtoEvent !== null ||
    originGeneEvent !== null ||
    battleBondEvent !== null ||
    kalosSemifinalOpen ||
    (snap.over && !(snap.stage === 'LYSANDRE' && snap.pt.some((m) => m.hp > 0)))
  );
  const canEdit = !(
    snap.busy ||
    snap.over ||
    encounterDraft !== null ||
    legendaryDraft !== null ||
    revivePrompt !== null ||
    fusionModal ||
    mewtwoMegaModal ||
    plateModal ||
    saveModal !== null ||
    teamBuilderOpen ||
    subLegendaryShop !== null ||
    arceusEvent !== null ||
    johtoEvent !== null ||
    originGeneEvent !== null ||
    battleBondEvent !== null ||
    kalosSemifinalOpen
  );
  const canSkipBattle = !(
    snap.over ||
    arceusEvent !== null ||
    johtoEvent !== null ||
    originGeneEvent !== null ||
    battleBondEvent !== null ||
    kalosSemifinalOpen ||
    encounterDraft !== null ||
    legendaryDraft !== null ||
    revivePrompt !== null ||
    teamBuilderOpen
  );

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-5">
      <main className="w-full max-w-[840px] bg-[#161b29] border-4 border-slate-700 rounded-[18px] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5 bg-[#0f1422] border-b-2 border-[#2b334e] text-sm">
          <div className="flex items-center gap-2 min-w-0 shrink">
            <span className="font-bold text-blue-300 truncate whitespace-nowrap">
              {stageMeta.location}
            </span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-200 font-semibold truncate whitespace-nowrap">
              VS {stageMeta.trainerTitle} ({snap.pt.length} vs {snap.et.length})
            </span>
            {canSkipBattle && (
              <button
                type="button"
                onClick={handleSkipBattle}
                title="현재 배틀을 스킵하고 다음 단계로 진행"
                aria-label="배틀 스킵"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-400/65 bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 text-[11px] font-black cursor-pointer shrink-0 transition-colors whitespace-nowrap"
              >
                <FastForward className="w-3 h-3" />
                배틀 스킵
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                battleSound.click();
                setSynergyModalOpen(true);
              }}
              title="현재 가능한 파티 시너지 확인"
              aria-label="시너지 확인"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-400/65 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-black cursor-pointer shrink-0 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3" />
              시너지
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {snap.w && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap shrink-0 ${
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
                }${isAirLockActive(snap.pt[snap.pi], snap.et[snap.ei]) ? ' opacity-55 line-through' : ''}`}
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
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white whitespace-nowrap shrink-0 bg-[linear-gradient(90deg,#16a34a,#059669)]">
                🌿 그래스필드 ({snap.terrain.t}턴)
              </span>
            )}
            {snap.terrain?.type === 'ELECTRIC' && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-slate-950 whitespace-nowrap shrink-0 bg-[linear-gradient(90deg,#facc15,#38bdf8)] shadow-[0_0_12px_rgba(250,204,21,0.45)]">
                ⚡ 일렉트릭필드 ({snap.terrain.t}턴)
              </span>
            )}
            {saveFeedback && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600 border border-emerald-400 text-white text-xs font-bold whitespace-nowrap">
                ✓ 슬롯 {saveFeedback} 저장됨!
              </span>
            )}

            <button
              type="button"
              onClick={handleCycleBattleSpeed}
              title={`전투 배속 전환 (현재 ${battleSpeed}배속)`}
              aria-label={`전투 배속 ${battleSpeed}배`}
              className={`flex items-center gap-1 h-9 px-2.5 rounded-lg border cursor-pointer shrink-0 text-xs font-black font-num whitespace-nowrap transition-colors ${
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
              onClick={toggleMute}
              title={muted ? '소리 켜기' : '음소거'}
              aria-label={muted ? '소리 켜기' : '음소거'}
              className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#2c3552] hover:bg-[#384366] text-slate-200 border border-[#495682] cursor-pointer shrink-0 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                battleSound.click();
                setMenuModalOpen(true);
              }}
              aria-label="메뉴 열기"
              className="flex items-center gap-1.5 min-h-[38px] bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-110 text-white border border-sky-300/70 rounded-lg px-3.5 py-1.5 cursor-pointer text-xs font-black whitespace-nowrap shrink-0 shadow-[0_0_14px_rgba(56,189,248,0.28)] transition-all"
            >
              <Menu className="w-4 h-4" />
              메뉴
            </button>
          </div>
        </header>

        {/* Battle Arena */}
        <BattleArena
          stage={snap.stage}
          weather={snap.w}
          terrain={snap.terrain}
          playerMon={snap.pt[snap.pi]}
          enemyMon={snap.et[snap.ei]}
          playerTeam={snap.pt}
          enemyTeam={snap.et}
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
          playerScreens={snap.pScr}
          enemyScreens={snap.eScr}
          playerStealthRock={snap.pSr}
          enemyStealthRock={snap.eSr}
          playerOverrideMon={playerOverrideMon}
          enemyOverrideMon={enemyOverrideMon}
          berserkEyeActive={berserkEyeActive}
          berserkEyePulseKey={berserkEyePulseKey}
          regiAssist={regiAssist}
          regiAssistWrapRef={regiAssistWrapRef}
          mewAttackSide={mewAttackSide}
          mewPlayerWrapRef={mewPlayerWrapRef}
          mewEnemyWrapRef={mewEnemyWrapRef}
          arenaBgOverride={snap.arenaBgOverride}
          playerRegiResonance={Boolean(snap.pRegiResonance)}
          enemyRegiResonance={Boolean(snap.eRegiResonance)}
          wishTrioAssist={wishTrioAssist}
          wishTrioSlotRefs={wishTrioSlotRefs}
          weatherTrioRayquaza={weatherTrioRayquaza}
          lunarNightmareAssist={lunarNightmareAssist}
          lunarNightmareAssistRef={lunarNightmareAssistRef}
        />

        {/* Controls & Battle Log */}
        <ControlPanel
          dialogue={dialogue}
          logs={logs}
          menuView={menuView}
          busy={snap.busy}
          over={snap.over}
          forcedSwitch={snap.fs}
          stage={snap.stage}
          playerMon={snap.pt[snap.pi]}
          enemyMon={snap.et[snap.ei]}
          weather={snap.w}
          isMewSuperEffective={
            getCanonicalSpeciesId(snap.pt[snap.pi]?.id ?? 0) === MEW_ID &&
            hasMewSuperEffectiveSynergy(snap.pt)
          }
          playerTeam={snap.pt}
          playerIdx={snap.pi}
          bag={snap.bag}
          gimmickUsed={snap.gUsed}
          gimmickLabel={snap.gLbl}
          gimmickArmed={snap.gArm}
          arceusPlateClaimed={Boolean(snap.arceusPlateClaimed)}
          playerReviveLocked={Boolean(snap.playerReviveLocked)}
          onSelectMenu={handleSelectMenu}
          onToggleGimmick={handleToggleGimmick}
          onUseMove={handleUseMove}
          onSwitchPokemon={handleSwitchPokemon}
          onUseBag={handleUseBag}
          onTryRun={handleTryRun}
          onRetryStage={(st) => {
            battleSound.click();
            launchStage(st, { preserveTeam: true });
          }}
          onRestartAll={handleFreshRestart}
          onPlayNewGamePlus={() => {
            battleSound.click();
            launchStage('GREEN', { clearLog: true, preserveTeam: true });
          }}
          hasSavedGame={hasSavedGame}
          onLoadSavedGame={handleLoadSavedFromUi}
        />
      </main>

      {saveModal && (
        <SaveResumeModal
          mode={saveModal.mode}
          saveSlots={saveSlots}
          onSaveToSlot={handleSaveToSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onStartFresh={
            saveModal.mode === 'boot' || saveModal.mode === 'reset'
              ? handleFreshRestart
              : undefined
          }
          onCancel={
            saveModal.mode === 'save' ||
            saveModal.mode === 'load' ||
            saveModal.mode === 'reset'
              ? () => {
                  battleSound.click();
                  setSaveModal(null);
                }
              : undefined
          }
        />
      )}

      {encounterDraft && (
        <LegendaryEncounterOverlay
          group={encounterDraft.group}
          isHighTier={
            encounterDraft.defeatedStage === 'N' ||
            encounterDraft.defeatedStage === 'GIOVANNI'
          }
          onComplete={handleEncounterComplete}
        />
      )}

      {legendaryDraft && !subLegendaryShop && (
        <LegendaryDraftModal
          group={legendaryDraft.group}
          playerTeam={snap.pt}
          defeatedTrainer={legendaryDraft.defeatedStage}
          nextTrainer={legendaryDraft.nextStage}
          wishingStars={snap.wishingStars ?? 0}
          legendaryLocked={false}
          onReroll={handleRerollLegendaryDraft}
          onOpenSubLegendaryShop={() => handleOpenSubLegendaryShop(true, 'SUB')}
          onOpenSuperLegendaryShop={() => handleOpenSubLegendaryShop(true, 'SUPER')}
          onConfirmSwap={handleConfirmLegendarySwap}
          onSkip={handleSkipLegendarySwap}
        />
      )}

      {subLegendaryShop && (
        <SubLegendaryShopModal
          subMons={subLegendaryShop.subMons}
          superMons={subLegendaryShop.superMons}
          initialTier={subLegendaryShop.tier}
          playerTeam={snap.pt}
          wishingStars={snap.wishingStars ?? 0}
          arceusLocked={false}
          fromDraft={subLegendaryShop.fromDraft}
          recruitedCount={subLegendaryShop.recruitedCount ?? 0}
          onConfirmRecruit={handleConfirmSubLegendaryShop}
          onClose={() => {
            battleSound.click();
            void handleCloseSubLegendaryShop();
          }}
        />
      )}

      {revivePrompt && (
        <ReviveModal
          playerTeam={snap.pt}
          maxCount={revivePrompt.maxCount}
          source={revivePrompt.source}
          allowedSpeciesIds={
            revivePrompt.source === 'JOHTO_BEASTS' ? JOHTO_BEAST_IDS : undefined
          }
          onConfirm={handleConfirmRevive}
        />
      )}

      {fusionModal && (
        <FusionModal
          hasReshiram={snap.pt.some((m) => m.id === 643)}
          hasZekrom={snap.pt.some((m) => m.id === 644)}
          onSelect={handleConfirmFusion}
          onCancel={() => setFusionModal(false)}
        />
      )}

      {mewtwoMegaModal && (
        <MewtwoMegaModal
          onSelect={handleConfirmMewtwoMega}
          onCancel={() => setMewtwoMegaModal(false)}
        />
      )}

      {plateModal && (
        <ArceusPlateModal
          mon={snap.pt[snap.pi]}
          onSelect={handleConfirmPlate}
          onCancel={() => setPlateModal(false)}
        />
      )}

      {teamBuilderOpen && (
        <TeamBuilderModal
          onConfirmTeam={handleConfirmCustomTeam}
          onCancel={
            teamBuilderCancelable
              ? () => {
                  setTeamBuilderOpen(false);
                  setTeamBuilderCancelable(false);
                }
              : undefined
          }
        />
      )}

      {arceusEvent && (
        <ArceusCreationOverlay
          event={arceusEvent.data}
          onComplete={handleCompleteArceusEvent}
        />
      )}

      {johtoEvent && (
        <JohtoTowerEventOverlay
          event={johtoEvent.data}
          currentParty={johtoEvent.team}
          onComplete={handleCompleteJohtoTowerEvent}
        />
      )}

      {originGeneEvent && (
        <OriginGeneEventOverlay
          event={originGeneEvent.data}
          currentParty={originGeneEvent.team}
          onComplete={handleCompleteOriginGeneEvent}
        />
      )}

      {forcesEvent && (
        <ForcesOfNatureOverlay
          party={forcesEvent.team}
          onConfirm={handleCompleteForcesEvent}
        />
      )}

      {eternatusEvent && (
        <EternatusEventOverlay
          event={eternatusEvent.data}
          currentParty={eternatusEvent.team}
          onComplete={handleCompleteEternatusEvent}
        />
      )}

      {keldeoEvent && (
        <KeldeoEventOverlay
          event={keldeoEvent.data}
          currentParty={keldeoEvent.team}
          onComplete={handleCompleteKeldeoEvent}
        />
      )}

      {battleBondEvent && (
        <BattleBondAwakeningOverlay
          event={battleBondEvent.data}
          currentParty={battleBondEvent.baseTeam}
          isRecruit={Boolean(battleBondEvent.isRecruit)}
          onComplete={handleCompleteBattleBondEvent}
        />
      )}

      {kalosSemifinalOpen && (
        <KalosSemifinalOverlay onStartBattle={handleStartSawyerSemifinal} />
      )}

      {editModalOpen && (
        <LegendaryEditModal
          playerTeam={snap.pt}
          activeIdx={snap.pi}
          onApplyPokemon={handleApplyLegendaryEdit}
          onClose={() => {
            battleSound.click();
            setEditModalOpen(false);
          }}
        />
      )}

      {startModalOpen && (
        <StartAuthModal
          user={firebaseUser}
          authReady={authReady}
          authBusy={authBusy}
          authError={authError}
          cloudSlots={cloudSlots}
          localSlots={localSlots}
          canCancel={startModalCancelable}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          onResumeCloudSlot={handleLoadSlot}
          onSyncLocalToCloudAndResume={handleSyncLocalToCloudAndResume}
          onResumeLocalSlot={(slot) => {
            battleSound.click();
            const target = localSlots[slot] ?? loadAllSaveSlots()[slot];
            if (target) {
              setStartModalOpen(false);
              setStartModalCancelable(false);
              restoreSavedGame(target);
            }
          }}
          onOpenLocalLoadModal={() => {
            battleSound.click();
            setStartModalOpen(false);
            setStartModalCancelable(false);
            setSaveSlots(localSlots);
            setSaveModal({ mode: 'load' });
          }}
          onStartFresh={handleFreshRestart}
          onCancel={
            startModalCancelable
              ? () => {
                  battleSound.click();
                  setStartModalOpen(false);
                  setStartModalCancelable(false);
                }
              : undefined
          }
        />
      )}

      {menuModalOpen && (
        <MenuModal
          canSave={canSave}
          hasSavedGame={hasSavedGame}
          canEdit={canEdit}
          wishingStars={snap.wishingStars ?? 0}
          accountEmail={firebaseUser?.email}
          onOpenAccount={() => {
            battleSound.click();
            setMenuModalOpen(false);
            setStartModalCancelable(true);
            setStartModalOpen(true);
          }}
          onSave={() => {
            setMenuModalOpen(false);
            handleOpenSaveModal();
          }}
          onLoad={() => {
            setMenuModalOpen(false);
            handleLoadSavedFromUi();
          }}
          onEdit={() => {
            setMenuModalOpen(false);
            handleOpenEditModal();
          }}
          onOpenLegendaryShop={() => {
            setMenuModalOpen(false);
            handleOpenSubLegendaryShop(false, 'SUB');
          }}
          onRestart={async () => {
            battleSound.click();
            setMenuModalOpen(false);
            const user = firebaseUserRef.current;
            if (user) {
              try {
                const loaded = await loadSaveSlotsFromFirestore(user.uid);
                setCloudSlots(loaded);
                setSaveSlots(loaded);
                if (hasAnySavedSlot(loaded)) {
                  setSaveModal({ mode: 'reset' });
                } else {
                  handleFreshRestart();
                }
              } catch {
                handleFreshRestart();
              }
              return;
            }
            const backup = await loadAllSaveSlotsBackup();
            setLocalSlots(backup);
            setSaveSlots(backup);
            if (hasAnySavedSlot(backup)) {
              setSaveModal({ mode: 'reset' });
            } else {
              handleFreshRestart();
            }
          }}
          onMultiBattle={() => {
            setMenuModalOpen(false);
            handleEnterMultiMode();
          }}
          onOpenTrainerSelect={() => {
            battleSound.click();
            setMenuModalOpen(false);
            setTrainerSelectModalOpen(true);
          }}
          onClose={() => {
            battleSound.click();
            setMenuModalOpen(false);
          }}
        />
      )}

      {trainerSelectModalOpen && (
        <TrainerSelectModal
          currentStage={snap.stage}
          onSelectStage={(st) => {
            battleSound.click();
            setTrainerSelectModalOpen(false);
            if (st === 'SAWYER') {
              setKalosSemifinalOpen(true);
              return;
            }
            launchStage(st, {
              clearLog: false,
              preserveTeam: true,
            });
          }}
          onBackToMenu={() => {
            battleSound.click();
            setTrainerSelectModalOpen(false);
            setMenuModalOpen(true);
          }}
          onClose={() => {
            battleSound.click();
            setTrainerSelectModalOpen(false);
          }}
        />
      )}

      {synergyModalOpen && (
        <SynergyModal
          team={snap.pt}
          onClose={() => {
            battleSound.click();
            setSynergyModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
