export type StageId = 'GREEN' | 'RED' | 'KORRINA' | 'SAWYER' | 'CYNTHIA' | 'STEVEN' | 'KUKUI' | 'N' | 'GIOVANNI' | 'LYSANDRE' | 'DUMMY';

export type PokemonType =
  | '노말'
  | '불꽃'
  | '물'
  | '풀'
  | '전기'
  | '얼음'
  | '격투'
  | '독'
  | '땅'
  | '비행'
  | '에스퍼'
  | '벌레'
  | '바위'
  | '고스트'
  | '드래곤'
  | '악'
  | '강철'
  | '페어리';

export type MoveCategory = '물리' | '특수' | '변화';

export type StatusCondition = 0 | 'PAR' | 'BRN' | 'FRZ' | 'SLP' | 'PSN' | 'TOX';

export type StatKey = 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export type GimmickKind =
  | 0
  | 'TERA'
  | 'BOND'
  | 'MY'
  | 'MD'
  | 'MS'
  | 'MLOP'
  | 'PKYOGRE'
  | 'PGROUDON'
  | 'MRAY'
  | 'PLATE'
  | 'MEWTWO_MEGA'
  | 'MTY'
  | 'MMETA'
  | 'MGENG'
  | 'MLUC'
  | 'MBLAZ'
  | 'MGARCH'
  | 'MGARD'
  | 'EMAX';

export type WeatherType =
  | 'SUN'
  | 'HAIL'
  | 'RAIN'
  | 'RAIN_BASE'
  | 'SAND'
  | 'SUN_EX'
  | 'DELTA'
  | 'BLOOD_MOON'
  | 'LIFE_HUNT';

export interface WeatherState {
  type: WeatherType;
  t: number;
  fresh?: boolean;
}

export interface ArenaBgOverride {
  type: 'DEAD_LAND' | 'WORLD_TREE';
  t: number;
  fresh?: boolean;
}

export interface TerrainState {
  type: 'GRASSY' | 'ELECTRIC';
  t: number;
}

export type ProtectKind = 0 | 'PROTECT' | 'KINGS_SHIELD' | 'BANEFUL_BUNKER';

export interface MoveEffect {
  t: 'st' | 'dn' | 'fl' | 'cf';
  s?: StatusCondition | StatKey;
  v?: number;
  c: number;
}

export interface Move {
  name: string;
  type: PokemonType;
  cat: MoveCategory;
  power: number;
  acc: number;
  pp: number;
  cp: number;
  ct?: number;
  ds?: number;
  rc?: number;
  pr?: number;
  mh?: number;
  h2?: number;
  h3?: number;
  hc?: number;
  ac?: number;
  pl?: number;
  sound?: number;
  punch?: number;
  protect?: Exclude<ProtectKind, 0>;
  ou?: number;
  hl?: number;
  healStatus?: number;
  dr?: number;
  hitFly?: number;
  halveHp?: number;
  inf?: StatusCondition;
  cf?: number;
  seed?: number;
  w?: WeatherType;
  scr?: 'LS' | 'RF';
  aurora?: number;
  sr?: number;
  taunt?: number;
  haze?: number;
  roost?: number;
  curse?: number;
  ignoreTargetStages?: number;
  useDef?: number;
  bodyPress?: number;
  freezeDry?: number;
  hex?: number;
  fakeOut?: number;
  suckerPunch?: number;
  knockOff?: number;
  solar?: number;
  hpScale?: number;
  ash?: number;
  evaUp?: number;
  superBoost?: number;
  up?: Partial<Record<StatKey, number>>;
  selfUp?: Partial<Record<StatKey, number>>;
  dn?: Partial<Record<StatKey, number>>;
  sd?: Partial<Record<StatKey, number>>;
  ef?: MoveEffect;
}

export interface Pokemon {
  id: number;
  sd: string;
  nm: string;
  formLabel?: string;
  sc: number;
  dm: 'dot-n' | 'dot-f' | 'dot-e' | 'dot-h';
  tp: PokemonType[];
  ot: PokemonType[];
  em: string;
  lb: boolean;
  gk: GimmickKind;
  tt: PokemonType | 0;
  tera: number;
  plateType?: PokemonType;
  ash: number;
  battleBond?: boolean;
  battleBondEnduredUsed?: boolean;
  mY: number;
  mD: number;
  mS: number;
  mLop?: number;
  cMX: boolean;
  mX: number;
  cMG: boolean;
  mG: number;
  mTy?: number;
  mMeta?: number;
  mGeng?: number;
  mLuc?: number;
  mBlaz?: number;
  mGard?: number;
  cMB: boolean;
  mB: number;
  cTZ: boolean;
  cTR: boolean;
  shadow?: boolean;
  cMMX?: boolean;
  mMX?: number;
  canReviveMMY?: boolean;
  canReviveDarkTera?: boolean;
  canReviveMegaLucario?: boolean;
  canReviveShinyMegaMetagross?: boolean;
  canReviveMegaSceptile?: boolean;
  ashWaterVeilHits?: number;
  ashWaterVeilSurge?: number;
  ashWaterVeilBlocking?: boolean;
  sawyerBondUpgraded?: boolean;
  ashBondHpApplied?: boolean;
  ashCallBuff?: boolean;
  bonusHp?: number;
  mMY?: number;
  heroForm?: 'ZACIAN' | 'ZAMAZENTA';
  heroTransformed?: boolean;
  swarmChange?: boolean;
  zygarde100?: boolean;
  berserkZygarde?: boolean;
  canReviveBerserk100?: boolean;
  berserkPerfect?: boolean;
  berserkRootShieldHits?: number;
  primal?: boolean;
  mRay?: boolean;
  mLati?: boolean;
  emax?: boolean;
  shiny?: boolean;
  isDummy?: boolean;
  regiSynergyApplied?: boolean;
  ruinousSynergyApplied?: boolean;
  ruinousHpBoosted?: boolean;
  synergyHpBoosted?: boolean;
  kyuremForm?: 'WHITE' | 'BLACK';
  fusedPartner?: Pokemon;
  tc: number;
  ml: number;
  ms: boolean;
  lr: number;
  sg: boolean;
  abilityId?: string;
  copiedAbility?: string;
  disguiseBroken?: boolean;
  flashFireBoosted?: boolean;
  liberoUsed?: boolean;
  entryBoostDone?: boolean;
  bladeForm?: boolean;
  protectKind?: ProtectKind;
  protectConsecutive?: number;
  illusionTarget?: { id: number; sd: string; nm: string; em: string; shiny?: boolean };
  customSpriteUrl?: string;
  ev?: Partial<Record<StatKey, number>>;
  maxHp: number;
  hp: number;
  st: Record<StatKey, number>;
  stg: Record<StatKey, number>;
  eva?: number;
  sts: StatusCondition;
  slp: number;
  tox: number;
  cf: number;
  seed: number;
  ouc: number;
  turnsOnField?: number;
  taunt?: number;
  cursed?: number;
  knocked?: boolean;
  roosted?: boolean;
  chargingMove?: string | null;
  mv: Move[];
}

export interface LegendaryGroup {
  id: number;
  title: string;
  subtitle: string;
  mons: Pokemon[];
}

export interface LegendaryDraftState {
  defeatedStage: StageId;
  nextStage: StageId | 'CHAMPION';
  group: LegendaryGroup;
}

export interface RevivePromptState {
  maxCount: number;
  source?: 'MMY' | 'MAX_REVIVE' | 'JOHTO_BEASTS';
}

export interface BattleBag {
  mr: number;
  fr: number;
  fh: number;
  hp?: number;
}

export interface EnemyScreens {
  ls: number;
  rf: number;
}

export type MenuView = 'MAIN' | 'FIGHT' | 'SWITCH' | 'BAG';

export interface StageMeta {
  id: StageId;
  location: string;
  trainerTitle: string;
  trainerName: string;
  subLabel: string;
  quote: string;
  tag: string;
  leadName: string;
  arenaClass: string;
  vsClass: string;
  trainerSprites: string[];
}

export interface BattleSnapshot {
  stage: StageId;
  pt: Pokemon[];
  et: Pokemon[];
  pi: number;
  ei: number;
  bag: BattleBag;
  gUsed: boolean;
  gLbl: string;
  gArm: boolean;
  w: WeatherState | null;
  terrain?: TerrainState | null;
  arenaBgOverride?: ArenaBgOverride | null;
  eScr: EnemyScreens;
  pScr?: EnemyScreens;
  eSr?: boolean;
  pSr?: boolean;
  busy: boolean;
  over: boolean;
  fs: boolean;
  pLatiSigCount?: number;
  eLatiSigCount?: number;
  wishingStars?: number;
  arceusEventDone?: boolean;
  arceusPlateClaimed?: boolean;
  birdMewEventDone?: boolean;
  johtoTowerEventDone?: boolean;
  eternatusEventDone?: boolean;
  keldeoEventDone?: boolean;
  lysandreZygardeSummoned?: boolean;
  pRegiResonance?: boolean;
  eRegiResonance?: boolean;
  pWishTrioUsed?: boolean;
  eWishTrioUsed?: boolean;
  pJohtoReviveUsed?: boolean;
  eJohtoReviveUsed?: boolean;
  playerReviveLocked?: boolean;
  preSawyerTeam?: Pokemon[];
  sawyerEventDone?: boolean;
  sawyerSceptileEventDone?: boolean;
}

export type SaveSlotId = 1 | 2 | 3;

export interface SavedGameData {
  version: number;
  savedAt: number;
  slot?: SaveSlotId;
  snap: BattleSnapshot;
  dialogue: string;
  logs: string[];
  seenLowGroups: number[];
  seenHighGroups: number[];
  pendingDraft: LegendaryDraftState | null;
}

export type SaveSlotMap = Partial<Record<SaveSlotId, SavedGameData>>;

export type DraftCategory = 'NORMAL' | 'LEGENDARY' | 'MYTHICAL';

export interface ProtagonistMeta {
  id: string;
  gen: number;
  genLabel: string;
  name: string;
  title: string;
  gender: 'M' | 'F';
  sprites: string[];
  accent: string;
  quote: string;
}

export interface MultiDraftMon {
  category: DraftCategory;
  mon: Pokemon;
}

export type MultiPhase =
  | 'CHAR_P1'
  | 'CHAR_P2'
  | 'NAME_AND_ROULETTE'
  | 'BATTLE'
  | 'RESULT';

export interface MultiPlayerSetup {
  slot: 1 | 2;
  character: ProtagonistMeta | null;
  name: string;
  nameConfirmed: boolean;
  rateUpIds?: number[];
  draft: MultiDraftMon[];
  ready: boolean;
}

export type MultiPendingAction =
  | { type: 'MOVE'; moveIndex: number; armGimmick: boolean }
  | { type: 'SWITCH'; targetIndex: number }
  | { type: 'BAG'; item: 'mr' | 'fr' | 'fh'; targetIndex?: number };

export interface MultiBattleSnapshot {
  t1: Pokemon[];
  t2: Pokemon[];
  i1: number;
  i2: number;
  bag1: BattleBag;
  bag2: BattleBag;
  gUsed1: boolean;
  gLbl1: string;
  gArm1: boolean;
  arceusPlateClaimed1: boolean;
  gUsed2: boolean;
  gLbl2: string;
  gArm2: boolean;
  arceusPlateClaimed2: boolean;
  scr1: EnemyScreens;
  scr2: EnemyScreens;
  sr1: boolean;
  sr2: boolean;
  w: WeatherState | null;
  terrain: TerrainState | null;
  arenaBgOverride: ArenaBgOverride | null;
  perspective: 1 | 2;
  p1Pending: MultiPendingAction | null;
  forcedSwitchQueue: Array<1 | 2>;
  busy: boolean;
  over: boolean;
  winner: 1 | 2 | null;
  latiSigCount1: number;
  latiSigCount2: number;
  regiResonance1: boolean;
  regiResonance2: boolean;
  wishTrioUsed1: boolean;
  wishTrioUsed2: boolean;
  johtoReviveUsed1: boolean;
  johtoReviveUsed2: boolean;
}

export interface MultiSavedGameData {
  version: number;
  savedAt: number;
  slot?: SaveSlotId;
  p1Setup: MultiPlayerSetup;
  p2Setup: MultiPlayerSetup;
  snap: MultiBattleSnapshot;
  dialogue: string;
  logs: string[];
}

export type MultiSaveSlotMap = Partial<Record<SaveSlotId, MultiSavedGameData>>;
