import type { ArceusCreationEventData } from '../components/ArceusCreationOverlay';
import type { DraftCategory, MultiDraftMon, Pokemon, ProtagonistMeta } from '../types/battle';
import {
  CREATION_TRIO_IDS,
  FAMOUS_GEN_MON_FACTORIES,
  HIGH_LEGENDARY_FACTORIES,
  JOHTO_BEAST_IDS,
  LOW_LEGENDARY_FACTORIES,
  RATE_UP_SHINY_RATE,
  SHINY_RATE,
  SINGLE_NORMAL_MON_POOL,
  STARTER_NEW_FACTORIES,
  createArceus,
  createKeldeo,
  getCanonicalSpeciesId,
  hasAllJohtoBeasts,
  mk,
  pickRandomIndex,
  rollShiny,
  transformToOriginForm,
} from './pokemonData';

export const PROTAGONISTS: ProtagonistMeta[] = [
  // 1세대 (관동)
  {
    id: 'red',
    gen: 1,
    genLabel: '1세대',
    name: '레드',
    title: '관동 · 레드/그린 주인공 & 레전드',
    gender: 'M',
    sprites: [
      '/sprites/trainers/red_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red-gen3.png',
    ],
    accent: '#ef4444',
    quote: '"...... ......"',
  },
  {
    id: 'blue',
    gen: 1,
    genLabel: '1세대',
    name: '그린',
    title: '관동 · 전 챔피언 & 상록체육관 관장',
    gender: 'M',
    sprites: [
      '/sprites/trainers/blue_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/blue.png',
    ],
    accent: '#10b981',
    quote: '"본 실력이 어떤지 제대로 상대해 주지!"',
  },
  {
    id: 'misty',
    gen: 1,
    genLabel: '1세대',
    name: '이슬',
    title: '관동 · 블루시티 체육관 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/misty_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/misty.png',
    ],
    accent: '#06b6d4',
    quote: '"물타입 포켓몬과 전력으로 승부하자!"',
  },
  {
    id: 'sabrina',
    gen: 1,
    genLabel: '1세대',
    name: '초련',
    title: '관동 · 노랑시티 에스퍼 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/sabrina_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/sabrina.png',
    ],
    accent: '#c026d3',
    quote: '"네가 패배하는 미래는 이미 보였어."',
  },
  {
    id: 'giovanni',
    gen: 1,
    genLabel: '1세대',
    name: '비주기',
    title: '관동 · 상록체육관 관장 & 로켓단 보스',
    gender: 'M',
    sprites: [
      '/sprites/trainers/giovanni_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/giovanni.png',
    ],
    accent: '#f97316',
    quote: '"진정한 대지의 힘을 두 눈으로 똑똑히 봐라!"',
  },
  // 2세대 (성도)
  {
    id: 'lance',
    gen: 2,
    genLabel: '2세대',
    name: '목호',
    title: '성도/관동 · 드래곤 마스터 챔피언',
    gender: 'M',
    sprites: [
      '/sprites/trainers/lance_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/lance.png',
    ],
    accent: '#dc2626',
    quote: '"드래곤의 기백을 넘어설 수 있을까?"',
  },
  {
    id: 'jasmine',
    gen: 2,
    genLabel: '2세대',
    name: '규리',
    title: '성도 · 담청시티 강철 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/jasmine_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/jasmine.png',
    ],
    accent: '#94a3b8',
    quote: '"강철처럼 단단한 유대로 맞설게요!"',
  },
  {
    id: 'clair',
    gen: 2,
    genLabel: '2세대',
    name: '이향',
    title: '성도 · 검은먹시티 드래곤 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/clair_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/clair.png',
    ],
    accent: '#2563eb',
    quote: '"드래곤 타입 최강의 실력을 보여주마!"',
  },
  // 3세대 (호연)
  {
    id: 'steven',
    gen: 3,
    genLabel: '3세대',
    name: '성호',
    title: '호연 · 강철의 호연 챔피언',
    gender: 'M',
    sprites: [
      '/sprites/trainers/steven_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/steven.png',
    ],
    accent: '#38bdf8',
    quote: '"결국 제일 강하고 멋진 건 나와 포켓몬이지."',
  },
  {
    id: 'wallace',
    gen: 3,
    genLabel: '3세대',
    name: '윤진',
    title: '호연 · 물의 챔피언 & 루네 관장',
    gender: 'M',
    sprites: [
      '/sprites/trainers/wallace_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/wallace.png',
    ],
    accent: '#14b8a6',
    quote: '"아름다운 물의 일루전 속으로 초대하지!"',
  },
  {
    id: 'flannery',
    gen: 3,
    genLabel: '3세대',
    name: '민지',
    title: '호연 · 용암마을 불꽃 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/flannery_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/flannery.png',
    ],
    accent: '#f97316',
    quote: '"온천처럼 뜨겁게 타오르는 승부야!"',
  },
  // 4세대 (신오)
  {
    id: 'cynthia',
    gen: 4,
    genLabel: '4세대',
    name: '난천',
    title: '신오 · 역대 최강의 신오 챔피언',
    gender: 'F',
    sprites: [
      '/sprites/trainers/cynthia_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/cynthia.png',
    ],
    accent: '#a855f7',
    quote: '"자, 전력으로 승부를 겨루어 볼까요!"',
  },
  {
    id: 'volkner',
    gen: 4,
    genLabel: '4세대',
    name: '전진',
    title: '신오 · 물가시티 전기 관장',
    gender: 'M',
    sprites: [
      '/sprites/trainers/volkner_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/volkner.png',
    ],
    accent: '#eab308',
    quote: '"심장을 뛰게 할 짜릿한 승부를 기대하겠어."',
  },
  {
    id: 'candice',
    gen: 4,
    genLabel: '4세대',
    name: '무청',
    title: '신오 · 선단시티 얼음 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/candice_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/candice.png',
    ],
    accent: '#60a5fa',
    quote: '"얼음 같은 기합으로 승부할게!"',
  },
  // 5세대 (하나)
  {
    id: 'hilbert',
    gen: 5,
    genLabel: '5세대',
    name: '투지',
    title: '하나 · 블랙/화이트 남주인공',
    gender: 'M',
    sprites: [
      '/sprites/trainers/hilbert_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/hilbert.png',
    ],
    accent: '#6366f1',
    quote: '"진실과 이상을 걸고 정면 승부!"',
  },
  {
    id: 'hilda',
    gen: 5,
    genLabel: '5세대',
    name: '투희',
    title: '하나 · 블랙/화이트 여주인공',
    gender: 'F',
    sprites: [
      '/sprites/trainers/hilda_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/hilda.png',
    ],
    accent: '#f43f5e',
    quote: '"전력 배틀! 물러서지 않을 거야!"',
  },
  {
    id: 'nate',
    gen: 5,
    genLabel: '5세대',
    name: '공명',
    title: '하나 · 블랙2/화이트2 남주인공',
    gender: 'M',
    sprites: [
      '/sprites/trainers/nate_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/nate.png',
    ],
    accent: '#0ea5e9',
    quote: '"PWT 무대에서도 최고를 노린다!"',
  },
  {
    id: 'rosa',
    gen: 5,
    genLabel: '5세대',
    name: '명희',
    title: '하나 · 블랙2/화이트2 여주인공',
    gender: 'F',
    sprites: [
      '/sprites/trainers/rosa_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/rosa.png',
    ],
    accent: '#ec4899',
    quote: '"하나지방의 새로운 바람을 보여줄게!"',
  },
  {
    id: 'n',
    gen: 5,
    genLabel: '5세대',
    name: 'N',
    title: '하나 · 포켓몬의 목소리를 듣는 자',
    gender: 'M',
    sprites: [
      '/sprites/trainers/n_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/n.png',
    ],
    accent: '#22c55e',
    quote: '"네 포켓몬들의 목소리가 들려오는군..."',
  },
  {
    id: 'iris',
    gen: 5,
    genLabel: '5세대',
    name: '아이리스',
    title: '하나 · 드래곤의 하나 챔피언',
    gender: 'F',
    sprites: [
      '/sprites/trainers/iris_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/iris-gen5bw2.png',
    ],
    accent: '#d946ef',
    quote: '"포켓몬을 믿는 마음은 누구에게도 안 져!"',
  },
  {
    id: 'cheren',
    gen: 5,
    genLabel: '5세대',
    name: '체렌',
    title: '하나 · 부채시티 노말 관장',
    gender: 'M',
    sprites: [
      '/sprites/trainers/cheren_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/cheren-gen5bw2.png',
    ],
    accent: '#3b82f6',
    quote: '"우리가 걸어온 길의 해답을 배틀로 확인하자."',
  },
  {
    id: 'bianca',
    gen: 5,
    genLabel: '5세대',
    name: '벨',
    title: '하나 · 주박사의 조수 & 트레이너',
    gender: 'F',
    sprites: [
      '/sprites/trainers/bianca_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/bianca-gen5bw2.png',
    ],
    accent: '#84cc16',
    quote: '"좋아! 나도 열심히 배틀할 테니까!"',
  },
  {
    id: 'alder',
    gen: 5,
    genLabel: '5세대',
    name: '노간주',
    title: '하나 · 초대 하나지방 챔피언',
    gender: 'M',
    sprites: [
      '/sprites/trainers/alder_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/alder.png',
    ],
    accent: '#ea580c',
    quote: '"자, 서로의 온 힘을 다해 부딪혀 보자구나!"',
  },
  {
    id: 'elesa',
    gen: 5,
    genLabel: '5세대',
    name: '카밀레',
    title: '하나 · 뇌문시티 전기 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/elesa_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/elesa-gen5bw2.png',
    ],
    accent: '#facc15',
    quote: '"오늘 밤 제일 빛나는 건 바로 우리야!"',
  },
  {
    id: 'skyla',
    gen: 5,
    genLabel: '5세대',
    name: '풍란',
    title: '하나 · 궐수시티 비행 관장',
    gender: 'F',
    sprites: [
      '/sprites/trainers/skyla_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/skyla.png',
    ],
    accent: '#38bdf8',
    quote: '"하늘 높이 날아오르는 기분으로 승부야!"',
  },
  {
    id: 'colress',
    gen: 5,
    genLabel: '5세대',
    name: '아크로마',
    title: '하나 · 포켓몬 잠재력 연구가',
    gender: 'M',
    sprites: [
      '/sprites/trainers/colress_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/colress.png',
    ],
    accent: '#64748b',
    quote: '"포켓몬의 힘을 끌어내는 건 대체 무엇일까요?"',
  },
];


// ---------------------------------------------------------------------------
// Normal Pokémon Pool (일반 포켓몬)
// ---------------------------------------------------------------------------
export const NORMAL_MON_POOL: Array<() => Pokemon> = [
  () =>
    mk(25, 'pikachu', '피카츄', ['전기'], [35, 55, 40, 50, 50, 90], ['vt', 'surf', 'playrough', 'fakeout'], '⚡', {
      lb: 1,
      gk: 'TERA',
      tt: '전기',
      sc: 0.78,
      dm: 'dot-e',
    }),
  () =>
    mk(658, 'greninja', '개굴닌자', ['물', '악'], [72, 95, 67, 103, 71, 122], ['wsh', 'hpump', 'dp', 'ib'], '🐸', {
      battleBond: true,
      sc: 0.96,
      dm: 'dot-n',
      ev: { atk: 24, spa: 134, spe: 94 },
    }),
  () =>
    mk(6, 'charizard', '리자몽', ['불꽃', '비행'], [78, 84, 78, 109, 85, 100], ['fl', 'as', 'solarbeam', 'dd'], '🔥', {
      gk: 'MY',
      sc: 1.15,
      dm: 'dot-f',
    }),
  () =>
    mk(392, 'infernape', '초염몽', ['불꽃', '격투'], [76, 104, 71, 104, 71, 108], ['fb', 'cc', 'mp', 'sd'], '🐒', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 0.98,
      dm: 'dot-n',
    }),
  () =>
    mk(149, 'dragonite', '망나뇽', ['드래곤', '비행'], [91, 134, 95, 100, 100, 80], ['dd', 'ou', 'eq', 'es'], '🐲', {
      gk: 'MD',
      ms: 1,
      sc: 1.1,
      dm: 'dot-f',
    }),
  () =>
    mk(254, 'sceptile', '나무킹', ['풀'], [70, 85, 65, 105, 85, 120], ['leafstorm', 'drp', 'fbl', 'gd'], '🦎', {
      gk: 'MS',
      sc: 1.05,
      dm: 'dot-n',
    }),
  () =>
    mk(59, 'arcanine', '윈디', ['불꽃'], [90, 110, 80, 100, 80, 95], ['fb', 'es', 'cc', 'wow'], '🐕', {
      gk: 'TERA',
      tt: '노말',
      sc: 1.06,
      dm: 'dot-n',
    }),
  () =>
    mk(65, 'alakazam', '후딘', ['에스퍼'], [55, 50, 45, 135, 95, 120], ['psy', 'shb', 'fbl', 'np'], '🥄', {
      gk: 'TERA',
      tt: '에스퍼',
      sc: 0.96,
      dm: 'dot-n',
    }),
  () =>
    mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'au', 'dp', 'ss'], '🐢', {
      gk: 'TERA',
      tt: '물',
      sc: 1.04,
    }),
  () =>
    mk(3, 'venusaur', '이상해꽃', ['풀', '독'], [80, 82, 83, 100, 100, 80], ['gd', 'sb', 'ep', 'slp'], '🌺', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.08,
    }),
  () =>
    mk(131, 'lapras', '라프라스', ['물', '얼음'], [130, 85, 80, 85, 95, 60], ['surf', 'freezedry', 'tbolt', 'iceshard'], '🦕', {
      gk: 'TERA',
      tt: '얼음',
      sc: 1.08,
    }),
  () =>
    mk(143, 'snorlax', '잠만보', ['노말'], [160, 110, 65, 65, 110, 30], ['bs', 'cn', 'eq', 'cu'], '😴', {
      gk: 'TERA',
      tt: '고스트',
      sc: 1.1,
    }),
  () => FAMOUS_GEN_MON_FACTORIES[445](),
  () => FAMOUS_GEN_MON_FACTORIES[448](),
  () => FAMOUS_GEN_MON_FACTORIES[94](),
  () => FAMOUS_GEN_MON_FACTORIES[248](),
  () => FAMOUS_GEN_MON_FACTORIES[376](),
  () => FAMOUS_GEN_MON_FACTORIES[887](),
  () => FAMOUS_GEN_MON_FACTORIES[282](),
  () => STARTER_NEW_FACTORIES[257](),
  () => FAMOUS_GEN_MON_FACTORIES[130](),
  () => FAMOUS_GEN_MON_FACTORIES[212](),
  () => FAMOUS_GEN_MON_FACTORIES[815](),
  () => FAMOUS_GEN_MON_FACTORIES[812](),
  () => FAMOUS_GEN_MON_FACTORIES[818](),
  () => FAMOUS_GEN_MON_FACTORIES[778](),
  () => FAMOUS_GEN_MON_FACTORIES[823](),
  () =>
    mk(468, 'togekiss', '토게키스', ['페어리', '비행'], [85, 50, 95, 120, 115, 80], ['as', 'dg', 'hw', 'twave'], '🕊️', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.98,
      dm: 'dot-f',
      sg: 1,
    }),
  () =>
    mk(571, 'zoroark', '조로아크', ['악'], [60, 105, 60, 120, 60, 105], ['dp', 'fl', 'fbl', 'np'], '🦊', {
      gk: 'TERA',
      tt: '악',
      sc: 1.02,
      dm: 'dot-n',
    }),
  () => FAMOUS_GEN_MON_FACTORIES[34](),
  () => FAMOUS_GEN_MON_FACTORIES[68](),
  () => FAMOUS_GEN_MON_FACTORIES[121](),
  () => FAMOUS_GEN_MON_FACTORIES[135](),
  () => FAMOUS_GEN_MON_FACTORIES[142](),
  () => FAMOUS_GEN_MON_FACTORIES[181](),
  () => FAMOUS_GEN_MON_FACTORIES[184](),
  () => FAMOUS_GEN_MON_FACTORIES[196](),
  () => FAMOUS_GEN_MON_FACTORIES[197](),
  () => FAMOUS_GEN_MON_FACTORIES[214](),
  () => FAMOUS_GEN_MON_FACTORIES[230](),
  () => FAMOUS_GEN_MON_FACTORIES[242](),
  () => FAMOUS_GEN_MON_FACTORIES[260](),
  () => FAMOUS_GEN_MON_FACTORIES[286](),
  () => FAMOUS_GEN_MON_FACTORIES[306](),
  () => FAMOUS_GEN_MON_FACTORIES[330](),
  () => FAMOUS_GEN_MON_FACTORIES[359](),
  () => FAMOUS_GEN_MON_FACTORIES[373](),
  () => FAMOUS_GEN_MON_FACTORIES[389](),
  () => FAMOUS_GEN_MON_FACTORIES[395](),
  () => FAMOUS_GEN_MON_FACTORIES[398](),
  () => FAMOUS_GEN_MON_FACTORIES[405](),
  () => FAMOUS_GEN_MON_FACTORIES[461](),
  () => FAMOUS_GEN_MON_FACTORIES[466](),
  () => FAMOUS_GEN_MON_FACTORIES[472](),
  () => FAMOUS_GEN_MON_FACTORIES[475](),
  () => FAMOUS_GEN_MON_FACTORIES[497](),
  () => FAMOUS_GEN_MON_FACTORIES[530](),
  () => FAMOUS_GEN_MON_FACTORIES[609](),
  () => FAMOUS_GEN_MON_FACTORIES[612](),
  () => FAMOUS_GEN_MON_FACTORIES[625](),
  () => FAMOUS_GEN_MON_FACTORIES[635](),
  () => FAMOUS_GEN_MON_FACTORIES[637](),
  () => FAMOUS_GEN_MON_FACTORIES[652](),
  () => FAMOUS_GEN_MON_FACTORIES[655](),
  () => FAMOUS_GEN_MON_FACTORIES[663](),
  () => FAMOUS_GEN_MON_FACTORIES[700](),
  () => FAMOUS_GEN_MON_FACTORIES[701](),
  () => FAMOUS_GEN_MON_FACTORIES[706](),
  () => FAMOUS_GEN_MON_FACTORIES[724](),
  () => FAMOUS_GEN_MON_FACTORIES[727](),
  () => FAMOUS_GEN_MON_FACTORIES[745](),
  () => FAMOUS_GEN_MON_FACTORIES[768](),
  () => FAMOUS_GEN_MON_FACTORIES[784](),
  () => FAMOUS_GEN_MON_FACTORIES[849](),
  () => FAMOUS_GEN_MON_FACTORIES[861](),
  () => FAMOUS_GEN_MON_FACTORIES[865](),
  () => FAMOUS_GEN_MON_FACTORIES[869](),
  () => FAMOUS_GEN_MON_FACTORIES[882](),
  () => FAMOUS_GEN_MON_FACTORIES[884](),
];

// ---------------------------------------------------------------------------
// Legendary Pokémon Pool (준전설 + 초전설 모두 포함, 중복 폼 제거)
// ---------------------------------------------------------------------------
const UNIQUE_LOW_LEGENDARY_IDS = [
  1001, 1002, 1003, 1004,
  641, 645, 642,
  144, 146, 145,
  243, 244, 245,
  638, 639, 640,
  377, 378, 379,
  895, 894,
  892, 10191,
  485, 488,
];

const UNIQUE_HIGH_LEGENDARY_IDS = [
  716, 717, 718,
  888, 889, 890,
  382, 383, 384,
  380, 381,
  484, 483, 487,
  486,
  643, 644, 646,
  1007, 1008,
];

const LOW_LEGENDARY_EXTRA_FROM_HIGH: Record<number, boolean> = {
  485: true,
  488: true,
};

const createLowLegendaryById = (id: number): Pokemon =>
  LOW_LEGENDARY_EXTRA_FROM_HIGH[id]
    ? HIGH_LEGENDARY_FACTORIES[id]()
    : LOW_LEGENDARY_FACTORIES[id]();

export const LEGENDARY_MON_POOL: Array<() => Pokemon> = [
  ...UNIQUE_LOW_LEGENDARY_IDS.map((id) => () => createLowLegendaryById(id)),
  ...UNIQUE_HIGH_LEGENDARY_IDS.map((id) => HIGH_LEGENDARY_FACTORIES[id]),
  () =>
    mk(150, 'mewtwo', '뮤츠', ['에스퍼'], [106, 110, 90, 154, 90, 130], ['psystrike', 'cc', 'shb', 'ib'], '🧬', {
      formLabel: '초전설 · 메가진화 X · Y 선택',
      gk: 'MEWTWO_MEGA',
      tt: '에스퍼',
      sc: 1.5,
      dm: 'dot-f',
    }),
];

// ---------------------------------------------------------------------------
// Mythical Pokémon Pool (환상의 포켓몬)
// ---------------------------------------------------------------------------
export const MYTHICAL_MON_POOL: Array<() => Pokemon> = [
  () =>
    mk(151, 'mew', '뮤', ['에스퍼'], [100, 100, 100, 100, 100, 100], ['psystrike', 'rec', 'tbolt', 'cm'], '✨', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '에스퍼',
      sc: 0.98,
      dm: 'dot-f',
    }),
  () =>
    mk(251, 'celebi', '세레비', ['에스퍼', '풀'], [100, 100, 100, 100, 100, 100], ['leafstorm', 'psy', 'ep', 'rec'], '🌱', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 0.96,
      dm: 'dot-f',
    }),
  () =>
    mk(385, 'jirachi', '지라치', ['강철', '에스퍼'], [100, 100, 100, 100, 100, 100], ['doomdesire', 'ih', 'psy', 'cm'], '🌟', {
      formLabel: '환상 · 하늘의은총',
      gk: 'TERA',
      tt: '강철',
      sg: 1,
      sc: 0.98,
      dm: 'dot-f',
    }),
  () =>
    mk(386, 'deoxys', '테오키스', ['에스퍼'], [50, 150, 50, 150, 50, 150], ['psychoboost', 'fbl', 'tbolt', 'es'], '🧬', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '에스퍼',
      sc: 1.24,
      dm: 'dot-f',
    }),
  () =>
    mk(491, 'darkrai', '다크라이', ['악'], [70, 90, 90, 135, 90, 125], ['darkvoid', 'dp', 'fbl', 'np'], '🌑', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.24,
      dm: 'dot-f',
    }),
  () =>
    mk(10006, 'shaymin-sky', '쉐이미(스카이)', ['풀', '비행'], [100, 103, 75, 120, 75, 127], ['seedflare', 'as', 'ep', 'dg'], '🌸', {
      formLabel: '환상 · 하늘의은총',
      gk: 'TERA',
      tt: '풀',
      sg: 1,
      sc: 1.05,
      dm: 'dot-f',
    }),
  () =>
    mk(490, 'manaphy', '마나피', ['물'], [100, 100, 100, 100, 100, 100], ['tailglow', 'surf', 'ib', 'eb'], '💧', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.02,
      dm: 'dot-f',
    }),
  () => createArceus(),
  () =>
    mk(494, 'victini', '비크티니', ['에스퍼', '불꽃'], [100, 100, 100, 100, 100, 100], ['vcreate', 'psy', 'tbolt', 'fbl'], '✌️', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 0.96,
      dm: 'dot-f',
    }),
  () => createKeldeo(),
  () =>
    mk(649, 'genesect', '게노세크트', ['벌레', '강철'], [71, 120, 95, 120, 95, 99], ['technoblast', 'fcan', 'fl', 'tbolt'], '🤖', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.2,
      dm: 'dot-n',
    }),
  () =>
    mk(719, 'diancie', '디안시', ['바위', '페어리'], [50, 100, 150, 100, 150, 50], ['diamondstorm', 'moonblast', 'ep', 'cm'], '💎', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '페어리',
      sc: 1.06,
      dm: 'dot-f',
    }),
  () =>
    mk(802, 'marshadow', '마샤도', ['격투', '고스트'], [90, 125, 80, 90, 90, 125], ['spectralthief', 'cc', 'icepunch', 'bulkup'], '🥊', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '고스트',
      sc: 0.96,
      dm: 'dot-n',
    }),
  () =>
    mk(807, 'zeraora', '제라오라', ['전기'], [88, 112, 75, 102, 80, 143], ['plasmafists', 'cc', 'playrough', 'bulkup'], '⚡', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.12,
      dm: 'dot-n',
    }),
  () =>
    mk(893, 'zarude', '자루도', ['악', '풀'], [105, 120, 105, 70, 95, 105], ['knockoff', 'lb2', 'cc', 'bulkup'], '🐒', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.12,
      dm: 'dot-n',
    }),
];

export type RateUpTier = 'SUB_LEGENDARY' | 'HIGH_LEGENDARY' | 'MYTHICAL';

export interface RateUpCandidate {
  id: number;
  canonicalId: number;
  tier: RateUpTier;
  sample: Pokemon;
}

const MEWTWO_FACTORY = () =>
  mk(150, 'mewtwo', '뮤츠', ['에스퍼'], [106, 110, 90, 154, 90, 130], ['psystrike', 'cc', 'shb', 'ib'], '🧬', {
    formLabel: '초전설 · 메가진화 X · Y 선택',
    gk: 'MEWTWO_MEGA',
    tt: '에스퍼',
    sc: 1.5,
    dm: 'dot-f',
  });

export const RATE_UP_CANDIDATES: RateUpCandidate[] = [
  ...UNIQUE_LOW_LEGENDARY_IDS.map((id) => {
    const sample = createLowLegendaryById(id);
    return {
      id: sample.id,
      canonicalId: getCanonicalSpeciesId(sample.id),
      tier: 'SUB_LEGENDARY' as RateUpTier,
      sample,
    };
  }),
  ...[...UNIQUE_HIGH_LEGENDARY_IDS.map((id) => HIGH_LEGENDARY_FACTORIES[id]), MEWTWO_FACTORY].map((fn) => {
    const sample = fn();
    return {
      id: sample.id,
      canonicalId: getCanonicalSpeciesId(sample.id),
      tier: 'HIGH_LEGENDARY' as RateUpTier,
      sample,
    };
  }),
  ...MYTHICAL_MON_POOL.map((fn) => {
    const sample = fn();
    return {
      id: sample.id,
      canonicalId: getCanonicalSpeciesId(sample.id),
      tier: 'MYTHICAL' as RateUpTier,
      sample,
    };
  }),
];

function isRateUpTarget(mon: Pokemon, rateUpSet: Set<number>): boolean {
  if (rateUpSet.size === 0) return false;
  return rateUpSet.has(mon.id) || rateUpSet.has(getCanonicalSpeciesId(mon.id));
}

function pickWeightedFactoryIndex(weights: number[]): number {
  const total = weights.reduce((acc, w) => acc + w, 0);
  if (total <= 0) return pickRandomIndex(weights.length);
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
}

function sampleDistinct(pool: Array<() => Pokemon>, count: number): Pokemon[] {
  const indices = pool.map((_, i) => i);
  const picked: Pokemon[] = [];
  for (let i = 0; i < count && indices.length > 0; i++) {
    const r = pickRandomIndex(indices.length);
    const [idx] = indices.splice(r, 1);
    picked.push(pool[idx]());
  }
  return picked;
}

function sampleWeightedDistinctWithShiny(
  pool: Array<() => Pokemon>,
  count: number,
  rateUpSet: Set<number>
): Pokemon[] {
  const entries = pool.map((factory) => {
    const sample = factory();
    const boosted = isRateUpTarget(sample, rateUpSet);
    return { factory, boosted, weight: boosted ? 6 : 1 };
  });
  const picked: Pokemon[] = [];
  for (let i = 0; i < count && entries.length > 0; i++) {
    const chosen = pickWeightedFactoryIndex(entries.map((e) => e.weight));
    const [entry] = entries.splice(chosen, 1);
    const mon = entry.factory();
    picked.push(rollShiny(mon, entry.boosted ? RATE_UP_SHINY_RATE : SHINY_RATE));
  }
  return picked;
}

function sampleWeightedAllowDuplicatesWithShiny(
  pool: Array<() => Pokemon>,
  count: number,
  rateUpSet: Set<number>
): Pokemon[] {
  const entries = pool.map((factory) => {
    const sample = factory();
    const boosted = isRateUpTarget(sample, rateUpSet);
    return { factory, boosted, weight: boosted ? 6 : 1 };
  });
  const weights = entries.map((e) => e.weight);
  const picked: Pokemon[] = [];
  for (let i = 0; i < count && entries.length > 0; i++) {
    const entry = entries[pickWeightedFactoryIndex(weights)];
    const mon = entry.factory();
    picked.push(rollShiny(mon, entry.boosted ? RATE_UP_SHINY_RATE : SHINY_RATE));
  }
  return picked;
}

export const LEGENDARY_AND_MYTHICAL_POOL: Array<() => Pokemon> = [
  ...LEGENDARY_MON_POOL,
  ...MYTHICAL_MON_POOL,
];

export const SUPER_LEGENDARY_AND_MYTHICAL_POOL: Array<() => Pokemon> = [
  ...UNIQUE_HIGH_LEGENDARY_IDS.map((id) => HIGH_LEGENDARY_FACTORIES[id]),
  MEWTWO_FACTORY,
  ...MYTHICAL_MON_POOL,
];

/**
 * Generates a 6-Pokémon party for Multi Real Battle:
 * - 3 Normal Pokémon
 * - 2 Legendary & Mythical Pokémon (Sub-Legendary, Super-Legendary, or Mythical, duplicates allowed, Rate-Up 6x weight + 1/10 shiny)
 * - 1 Guaranteed Super-Legendary or Mythical Pokémon (strictly 초전설 or 환상, Rate-Up 6x weight + 1/10 shiny)
 */
export function generateMultiDraft(rateUpIds: number[] = []): MultiDraftMon[] {
  const rateUpSet = new Set<number>();
  for (const id of rateUpIds) {
    rateUpSet.add(id);
    rateUpSet.add(getCanonicalSpeciesId(id));
  }

  const normals = sampleDistinct(NORMAL_MON_POOL, 3).map((mon) => ({
    category: 'NORMAL' as DraftCategory,
    mon: rollShiny(mon),
  }));
  const legendaries = sampleWeightedAllowDuplicatesWithShiny(
    LEGENDARY_AND_MYTHICAL_POOL,
    2,
    rateUpSet
  ).map((mon) => ({
    category: 'LEGENDARY' as DraftCategory,
    mon,
  }));
  const mythicals = sampleWeightedDistinctWithShiny(
    SUPER_LEGENDARY_AND_MYTHICAL_POOL,
    1,
    rateUpSet
  ).map((mon) => ({
    category: 'MYTHICAL' as DraftCategory,
    mon,
  }));
  return [...normals, ...legendaries, ...mythicals];
}

export function tryBuildArceusCreationForDraft(
  draft: MultiDraftMon[],
  rateUpIds: number[] = []
): { event: ArceusCreationEventData; nextDraft: MultiDraftMon[] } | null {
  if (draft.some((entry) => entry.mon.id === 493)) return null;

  const rateUpSet = new Set<number>();
  for (const id of rateUpIds) {
    rateUpSet.add(id);
    rateUpSet.add(getCanonicalSpeciesId(id));
  }

  const trioByCanonical = new Map<number, Pokemon>();
  for (const entry of draft) {
    const cid = getCanonicalSpeciesId(entry.mon.id);
    if (
      (CREATION_TRIO_IDS as readonly number[]).includes(cid) &&
      !trioByCanonical.has(cid)
    ) {
      trioByCanonical.set(cid, entry.mon);
    }
  }
  if (trioByCanonical.size < 2) return null;

  const missingId = CREATION_TRIO_IDS.find((id) => !trioByCanonical.has(id));
  let existingTrio: Pokemon[];
  let addedThird: Pokemon;
  if (missingId !== undefined) {
    existingTrio = Array.from(trioByCanonical.values());
    const thirdBase = HIGH_LEGENDARY_FACTORIES[missingId]();
    addedThird = rollShiny(
      thirdBase,
      isRateUpTarget(thirdBase, rateUpSet) ? RATE_UP_SHINY_RATE : SHINY_RATE
    );
  } else {
    const allThree = Array.from(trioByCanonical.values());
    existingTrio = allThree.slice(0, 2);
    addedThird = allThree[2];
  }

  const usedTrioSet = new Set<Pokemon>(Array.from(trioByCanonical.values()));
  const removedOthers = draft.filter((d) => !usedTrioSet.has(d.mon)).map((d) => d.mon);
  const arceusBase = createArceus();
  const arceusMon = rollShiny(
    arceusBase,
    isRateUpTarget(arceusBase, rateUpSet) ? RATE_UP_SHINY_RATE : SHINY_RATE
  );
  const originTrio = [...existingTrio, addedThird].map((m) => transformToOriginForm(m));

  const nextDraft: MultiDraftMon[] = [
    ...originTrio.map((mon) => ({ category: 'LEGENDARY' as DraftCategory, mon })),
    { category: 'MYTHICAL' as DraftCategory, mon: arceusMon },
  ];

  return {
    event: {
      existingTrio,
      addedThird,
      originTrio,
      removedOthers,
      arceus: arceusMon,
    },
    nextDraft,
  };
}

export interface JohtoTowerEventData {
  beasts: Pokemon[];
  hoOh: Pokemon;
  lugia: Pokemon;
  removedOthers: Pokemon[];
  keptOthers: Pokemon[];
}

export function buildJohtoTowerParty(
  team: Pokemon[],
  rateUpIds: number[] = []
): { data: JohtoTowerEventData; finalTeam: Pokemon[] } {
  const rateUpSet = new Set<number>();
  for (const id of rateUpIds) {
    rateUpSet.add(id);
    rateUpSet.add(getCanonicalSpeciesId(id));
  }

  const beastById = new Map<number, Pokemon>();
  let existingHoOh: Pokemon | null = null;
  let existingLugia: Pokemon | null = null;
  const nonGuardOthers: Pokemon[] = [];

  for (const m of team) {
    const cid = getCanonicalSpeciesId(m.id);
    if ((JOHTO_BEAST_IDS as readonly number[]).includes(cid) && !beastById.has(cid)) {
      beastById.set(cid, m);
    } else if (cid === 250 && !existingHoOh) {
      existingHoOh = m;
    } else if (cid === 249 && !existingLugia) {
      existingLugia = m;
    } else {
      nonGuardOthers.push(m);
    }
  }

  const beasts = JOHTO_BEAST_IDS.map((id) => beastById.get(id)).filter((m): m is Pokemon => Boolean(m));
  const hoOhBase = existingHoOh ?? HIGH_LEGENDARY_FACTORIES[250]();
  const hoOh = existingHoOh
    ? existingHoOh
    : rollShiny(hoOhBase, isRateUpTarget(hoOhBase, rateUpSet) ? RATE_UP_SHINY_RATE : SHINY_RATE);
  const lugiaBase = existingLugia ?? HIGH_LEGENDARY_FACTORIES[249]();
  const lugia = existingLugia
    ? existingLugia
    : rollShiny(lugiaBase, isRateUpTarget(lugiaBase, rateUpSet) ? RATE_UP_SHINY_RATE : SHINY_RATE);

  const maxOtherKeep = Math.max(0, 6 - beasts.length - 2);
  const keptOthers = nonGuardOthers.slice(0, maxOtherKeep);
  const removedOthers = nonGuardOthers.slice(maxOtherKeep);
  const finalTeam = [...beasts, ...keptOthers, hoOh, lugia];

  return {
    data: {
      beasts,
      hoOh,
      lugia,
      removedOthers,
      keptOthers,
    },
    finalTeam,
  };
}

export function tryBuildJohtoTowerForDraft(
  draft: MultiDraftMon[],
  rateUpIds: number[] = []
): { event: JohtoTowerEventData; nextDraft: MultiDraftMon[] } | null {
  const mons = draft.map((d) => d.mon);
  if (!hasAllJohtoBeasts(mons)) return null;
  const hasHoOh = mons.some((m) => getCanonicalSpeciesId(m.id) === 250);
  const hasLugia = mons.some((m) => getCanonicalSpeciesId(m.id) === 249);
  if (hasHoOh && hasLugia) return null;

  const { data, finalTeam } = buildJohtoTowerParty(mons, rateUpIds);
  const entryMap = new Map<Pokemon, DraftCategory>();
  for (const d of draft) entryMap.set(d.mon, d.category);

  const nextDraft: MultiDraftMon[] = finalTeam.map((mon) => ({
    category:
      mon === data.hoOh || mon === data.lugia
        ? ('MYTHICAL' as DraftCategory)
        : (entryMap.get(mon) ?? ('LEGENDARY' as DraftCategory)),
    mon,
  }));

  return { event: data, nextDraft };
}

export function getRouletteCandidates(category: DraftCategory): Pokemon[] {
  if (category === 'NORMAL') return NORMAL_MON_POOL.map((fn) => fn());
  if (category === 'LEGENDARY') return LEGENDARY_AND_MYTHICAL_POOL.map((fn) => fn());
  return SUPER_LEGENDARY_AND_MYTHICAL_POOL.map((fn) => fn());
}

export function getProtagonistById(id: string): ProtagonistMeta {
  return PROTAGONISTS.find((p) => p.id === id) ?? PROTAGONISTS[0];
}

export interface SelectableNormalMon {
  factory: () => Pokemon;
  sample: Pokemon;
  inSingle: boolean;
  inMulti: boolean;
}

// Enemy trainer normal Pokémon in Single Battle (excluded from pre-game starter selection, keeping 445 한카리아스)
const SINGLE_TRAINER_NORMAL_IDS = new Set<number>([
  18, 59, 103, 464, 65, 9,
  3, 131, 143, 6,
  442, 407, 423, 468, 350,
  584, 565, 601, 571,
  53, 67,
  671, 569, 302, 715,
]);

export function getSelectableNormalMons(): SelectableNormalMon[] {
  const byId = new Map<number, SelectableNormalMon>();

  for (const factory of SINGLE_NORMAL_MON_POOL) {
    const sample = factory();
    if (SINGLE_TRAINER_NORMAL_IDS.has(sample.id)) continue;
    if (!byId.has(sample.id)) {
      byId.set(sample.id, {
        factory,
        sample,
        inSingle: true,
        inMulti: false,
      });
    }
  }

  for (const factory of NORMAL_MON_POOL) {
    const sample = factory();
    if (SINGLE_TRAINER_NORMAL_IDS.has(sample.id)) continue;
    const existing = byId.get(sample.id);
    if (existing) {
      existing.inMulti = true;
    } else {
      byId.set(sample.id, {
        factory,
        sample,
        inSingle: false,
        inMulti: true,
      });
    }
  }

  return Array.from(byId.values());
}
