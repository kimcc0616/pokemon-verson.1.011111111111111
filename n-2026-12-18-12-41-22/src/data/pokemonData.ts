import type {
  GimmickKind,
  LegendaryGroup,
  Move,
  Pokemon,
  PokemonType,
  StageId,
  StageMeta,
  StatKey,
} from '../types/battle';

export const josa = (w: string, a: string, b: string): string => {
  const c = w.charCodeAt(w.length - 1);
  return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b);
};

export const TC: Record<PokemonType, string> = {
  노말: '#9ca3af',
  불꽃: '#ef4444',
  물: '#3b82f6',
  풀: '#22c55e',
  전기: '#eab308',
  얼음: '#38bdf8',
  격투: '#c2410c',
  독: '#a855f7',
  땅: '#ca8a04',
  비행: '#818cf8',
  에스퍼: '#ec4899',
  벌레: '#84cc16',
  바위: '#a16207',
  고스트: '#6366f1',
  드래곤: '#4f46e5',
  악: '#374151',
  강철: '#64748b',
  페어리: '#f472b6',
};

export const TERA_THEME: Record<
  PokemonType,
  { primary: string; secondary: string; darkBg: string }
> = {
  노말: { primary: '#e2e8f0', secondary: '#94a3b8', darkBg: '#1e293b' },
  불꽃: { primary: '#fb923c', secondary: '#ef4444', darkBg: '#450a0a' },
  물: { primary: '#38bdf8', secondary: '#2563eb', darkBg: '#082f49' },
  풀: { primary: '#4ade80', secondary: '#16a34a', darkBg: '#052e16' },
  전기: { primary: '#fde047', secondary: '#eab308', darkBg: '#422006' },
  얼음: { primary: '#67e8f9', secondary: '#0ea5e9', darkBg: '#083344' },
  격투: { primary: '#fb923c', secondary: '#c2410c', darkBg: '#431407' },
  독: { primary: '#c084fc', secondary: '#9333ea', darkBg: '#3b0764' },
  땅: { primary: '#fbbf24', secondary: '#b45309', darkBg: '#451a03' },
  비행: { primary: '#a5b4fc', secondary: '#6366f1', darkBg: '#1e1b4b' },
  에스퍼: { primary: '#f472b6', secondary: '#db2777', darkBg: '#500724' },
  벌레: { primary: '#a3e635', secondary: '#65a30d', darkBg: '#1a2e05' },
  바위: { primary: '#d6d3d1', secondary: '#a16207', darkBg: '#292524' },
  고스트: { primary: '#a78bfa', secondary: '#5b21b6', darkBg: '#2e1065' },
  드래곤: { primary: '#818cf8', secondary: '#4338ca', darkBg: '#1e1b4b' },
  악: { primary: '#94a3b8', secondary: '#475569', darkBg: '#111827' },
  강철: { primary: '#cbd5e1', secondary: '#64748b', darkBg: '#1e293b' },
  페어리: { primary: '#f9a8d4', secondary: '#ec4899', darkBg: '#500724' },
};

export const CH: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  노말: { 바위: 0.5, 고스트: 0, 강철: 0.5 },
  불꽃: { 불꽃: 0.5, 물: 0.5, 풀: 2, 얼음: 2, 벌레: 2, 바위: 0.5, 드래곤: 0.5, 강철: 2 },
  물: { 불꽃: 2, 물: 0.5, 풀: 0.5, 땅: 2, 바위: 2, 드래곤: 0.5 },
  풀: { 불꽃: 0.5, 물: 2, 풀: 0.5, 독: 0.5, 땅: 2, 비행: 0.5, 벌레: 0.5, 바위: 2, 드래곤: 0.5, 강철: 0.5 },
  전기: { 물: 2, 풀: 0.5, 전기: 0.5, 땅: 0, 비행: 2, 드래곤: 0.5 },
  얼음: { 불꽃: 0.5, 물: 0.5, 풀: 2, 얼음: 0.5, 땅: 2, 비행: 2, 드래곤: 2, 강철: 0.5 },
  격투: { 노말: 2, 얼음: 2, 독: 0.5, 비행: 0.5, 에스퍼: 0.5, 벌레: 0.5, 바위: 2, 고스트: 0, 악: 2, 강철: 2, 페어리: 0.5 },
  독: { 풀: 2, 독: 0.5, 땅: 0.5, 바위: 0.5, 고스트: 0.5, 강철: 0, 페어리: 2 },
  땅: { 불꽃: 2, 풀: 0.5, 전기: 2, 독: 2, 비행: 0, 벌레: 0.5, 바위: 2, 강철: 2 },
  비행: { 풀: 2, 전기: 0.5, 격투: 2, 벌레: 2, 바위: 0.5, 강철: 0.5 },
  에스퍼: { 격투: 2, 독: 2, 에스퍼: 0.5, 악: 0, 강철: 0.5 },
  벌레: { 불꽃: 0.5, 풀: 2, 격투: 0.5, 독: 0.5, 비행: 0.5, 에스퍼: 2, 고스트: 0.5, 악: 2, 강철: 0.5, 페어리: 0.5 },
  바위: { 불꽃: 2, 얼음: 2, 격투: 0.5, 땅: 0.5, 비행: 2, 벌레: 2, 강철: 0.5 },
  고스트: { 노말: 0, 에스퍼: 2, 고스트: 2, 악: 0.5 },
  드래곤: { 드래곤: 2, 강철: 0.5, 페어리: 0 },
  악: { 격투: 0.5, 에스퍼: 2, 고스트: 2, 악: 0.5, 페어리: 0.5 },
  강철: { 불꽃: 0.5, 물: 0.5, 전기: 0.5, 얼음: 2, 바위: 2, 강철: 0.5, 페어리: 2 },
  페어리: { 불꽃: 0.5, 격투: 2, 독: 0.5, 드래곤: 2, 악: 2, 강철: 0.5 },
};

export const eff = (m: PokemonType, d: PokemonType[]): number =>
  d.reduce((a, t) => a * (CH[m]?.[t] ?? 1), 1);

type MoveTemplate = Omit<Move, 'cp'>;

export const MOVES: Record<string, MoveTemplate> = {
  tbolt: { name: '10만볼트', type: '전기', cat: '특수', power: 90, acc: 100, pp: 15, ef: { t: 'st', s: 'PAR', c: 10 } },
  thnd: { name: '번개', type: '전기', cat: '특수', power: 110, acc: 70, pp: 10, ef: { t: 'st', s: 'PAR', c: 30 } },
  vt: { name: '볼트태클', type: '전기', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3, ef: { t: 'st', s: 'PAR', c: 10 } },
  itail: { name: '아이언테일', type: '강철', cat: '물리', power: 100, acc: 75, pp: 15, ct: 1, ds: 1, ef: { t: 'dn', s: 'def', v: -1, c: 30 } },
  twave: { name: '전기자석파', type: '전기', cat: '변화', power: 0, acc: 90, pp: 20, inf: 'PAR' },
  qa: { name: '전광석화', type: '노말', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1 },
  wsh: { name: '물수리검', type: '물', cat: '물리', power: 15, acc: 100, pp: 20, pr: 1, mh: 1 },
  ab: { name: '아쿠아브레이크', type: '물', cat: '물리', power: 85, acc: 100, pp: 10, ct: 1, ds: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  ns: { name: '깜짝베기', type: '악', cat: '물리', power: 70, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  hpump: { name: '하이드로펌프', type: '물', cat: '특수', power: 110, acc: 80, pp: 5 },
  dp: { name: '악의파동', type: '악', cat: '특수', power: 80, acc: 100, pp: 15, pl: 1, ef: { t: 'fl', c: 20 } },
  tox: { name: '맹독', type: '독', cat: '변화', power: 0, acc: 90, pp: 10, inf: 'TOX' },
  ib: { name: '냉동빔', type: '얼음', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'st', s: 'FRZ', c: 10 } },
  fl: { name: '화염방사', type: '불꽃', cat: '특수', power: 90, acc: 100, pp: 15, ef: { t: 'st', s: 'BRN', c: 10 } },
  fb: { name: '플레어드라이브', type: '불꽃', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3, ef: { t: 'st', s: 'BRN', c: 10 } },
  hw: { name: '열풍', type: '불꽃', cat: '특수', power: 95, acc: 90, pp: 10, ef: { t: 'st', s: 'BRN', c: 10 } },
  as: { name: '에어슬래시', type: '비행', cat: '특수', power: 75, acc: 95, pp: 15, ef: { t: 'fl', c: 30 } },
  hr: { name: '폭풍', type: '비행', cat: '특수', power: 110, acc: 70, pp: 10, ef: { t: 'cf', c: 30 } },
  drp: { name: '용의파동', type: '드래곤', cat: '특수', power: 85, acc: 100, pp: 10, pl: 1 },
  dynamaxcannon: { name: '다이맥스포', type: '드래곤', cat: '특수', power: 100, acc: 100, pp: 5 },
  eternabeam: { name: '무한다이빔', type: '드래곤', cat: '특수', power: 160, acc: 90, pp: 5 },
  spacialrend: { name: '공간절단', type: '드래곤', cat: '특수', power: 100, acc: 95, pp: 5, hc: 1 },
  roaroftime: { name: '시간의포효', type: '드래곤', cat: '특수', power: 150, acc: 90, pp: 5 },
  roost: { name: '날개쉬기', type: '비행', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5, roost: 1 },
  cc: { name: '인파이트', type: '격투', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, sd: { def: -1, spd: -1 } },
  mp: { name: '마하펀치', type: '격투', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1, punch: 1 },
  es: { name: '신속', type: '노말', cat: '물리', power: 80, acc: 100, pp: 5, ct: 1, ds: 1, pr: 2 },
  ou: { name: '역린', type: '드래곤', cat: '물리', power: 120, acc: 100, pp: 10, ct: 1, ds: 1, ou: 1 },
  eb: { name: '에너지볼', type: '풀', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  lb2: { name: '리프블레이드', type: '풀', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  fbl: { name: '기합구슬', type: '격투', cat: '특수', power: 120, acc: 70, pp: 5, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  ls: { name: '씨뿌리기', type: '풀', cat: '변화', power: 0, acc: 90, pp: 10, seed: 1 },
  gd: { name: '기가드레인', type: '풀', cat: '특수', power: 75, acc: 100, pp: 10, dr: 0.5 },
  sb: { name: '오물폭탄', type: '독', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'st', s: 'PSN', c: 30 } },
  slp: { name: '수면가루', type: '풀', cat: '변화', power: 0, acc: 75, pp: 15, inf: 'SLP' },
  ss: { name: '껍질깨기', type: '노말', cat: '변화', power: 0, acc: 100, pp: 15, up: { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 } },
  surf: { name: '파도타기', type: '물', cat: '특수', power: 90, acc: 100, pp: 15 },
  cr: { name: '이상한빛', type: '고스트', cat: '변화', power: 0, acc: 100, pp: 10, cf: 1 },
  dc: { name: '드래곤크루', type: '드래곤', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1 },
  eq: { name: '지진', type: '땅', cat: '물리', power: 100, acc: 100, pp: 10 },
  se: { name: '스톤에지', type: '바위', cat: '물리', power: 100, acc: 80, pp: 5, hc: 1 },
  mh2: { name: '메가혼', type: '벌레', cat: '물리', power: 120, acc: 85, pp: 10, ct: 1 },
  rp: { name: '록커트', type: '바위', cat: '변화', power: 0, acc: 100, pp: 20, up: { spe: 2 } },
  cm: { name: '명상', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 1, spd: 1 } },
  dd: { name: '용의춤', type: '드래곤', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 1, spe: 1 } },
  bs: { name: '누르기', type: '노말', cat: '물리', power: 85, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'st', s: 'PAR', c: 30 } },
  cn: { name: '깨물어부수기', type: '악', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  cu: { name: '저주', type: '고스트', cat: '변화', power: 0, acc: 100, pp: 10, curse: 1, up: { atk: 1, def: 1, spe: -1 } },
  shb: { name: '섀도볼', type: '고스트', cat: '특수', power: 80, acc: 100, pp: 15, ef: { t: 'dn', s: 'spd', v: -1, c: 20 } },
  psy: { name: '사이코키네시스', type: '에스퍼', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  wow: { name: '도깨비불', type: '불꽃', cat: '변화', power: 0, acc: 85, pp: 15, inf: 'BRN' },
  sc: { name: '열탕', type: '물', cat: '특수', power: 80, acc: 100, pp: 15, ef: { t: 'st', s: 'BRN', c: 30 } },
  ep: { name: '대지의힘', type: '땅', cat: '특수', power: 90, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  rec: { name: 'HP회복', type: '노말', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5 },
  dg: { name: '매지컬샤인', type: '페어리', cat: '특수', power: 80, acc: 100, pp: 10 },
  au: { name: '파동탄', type: '격투', cat: '특수', power: 80, acc: 999, pp: 20, pl: 1 },
  ih: { name: '아이언헤드', type: '강철', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'fl', c: 30 } },
  sd: { name: '칼춤', type: '노말', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 2 } },
  blz: { name: '눈보라', type: '얼음', cat: '특수', power: 110, acc: 70, pp: 5, ef: { t: 'st', s: 'FRZ', c: 10 } },
  frb: { name: '얼음숨결', type: '얼음', cat: '특수', power: 60, acc: 90, pp: 10, ac: 1 },
  fcan: { name: '러스터캐논', type: '강철', cat: '특수', power: 80, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  hail: { name: '싸라기눈', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 10, w: 'HAIL' },
  aj: { name: '아쿠아제트', type: '물', cat: '물리', power: 40, acc: 100, pp: 20, ct: 1, ds: 1, pr: 1 },
  wf: { name: '폭포오르기', type: '물', cat: '물리', power: 80, acc: 100, pp: 15, ct: 1, ds: 1, ef: { t: 'fl', c: 20 } },
  gg: { name: '기어소서', type: '강철', cat: '물리', power: 50, acc: 85, pp: 15, ct: 1, h2: 1 },
  msd: { name: '금속음', type: '강철', cat: '변화', power: 0, acc: 85, pp: 40, dn: { spd: -2 } },
  np: { name: '나쁜음모', type: '악', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 2 } },
  fblt: { name: '크로스썬더', type: '전기', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  zh: { name: '사념의박치기', type: '에스퍼', cat: '물리', power: 80, acc: 90, pp: 15, ct: 1, ef: { t: 'fl', c: 20 } },
  lsc: { name: '빛의장막', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 30, scr: 'LS' },
  ffl: { name: '크로스플레임', type: '불꽃', cat: '특수', power: 100, acc: 100, pp: 5 },
  ext: { name: '신통력', type: '에스퍼', cat: '특수', power: 80, acc: 100, pp: 20, ef: { t: 'fl', c: 10 } },
  rfl: { name: '리플렉터', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 20, scr: 'RF' },
  geomancy: { name: '지오컨트롤', type: '페어리', cat: '변화', power: 0, acc: 100, pp: 10, up: { spa: 2, spd: 2, spe: 2 } },
  moonblast: { name: '문포스', type: '페어리', cat: '특수', power: 95, acc: 100, pp: 15, ef: { t: 'dn', s: 'spa', v: -1, c: 30 } },
  oblivionwing: { name: '데스윙', type: '비행', cat: '특수', power: 80, acc: 100, pp: 10, dr: 0.75 },
  thousandarrows: { name: '사우전드애로우', type: '땅', cat: '물리', power: 90, acc: 100, pp: 10, hitFly: 1 },
  coreenforcer: { name: '코어퍼니셔', type: '드래곤', cat: '특수', power: 100, acc: 100, pp: 10 },
  behemothblade: { name: '거수참', type: '강철', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  behemothbash: { name: '거수탄', type: '강철', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1 },
  playrough: { name: '치근거리기', type: '페어리', cat: '물리', power: 90, acc: 90, pp: 10, ct: 1, ds: 1, ef: { t: 'dn', s: 'atk', v: -1, c: 10 } },
  originpulse: { name: '근원의파동', type: '물', cat: '특수', power: 110, acc: 85, pp: 10, pl: 1 },
  precipiceblades: { name: '단애의칼', type: '땅', cat: '물리', power: 120, acc: 85, pp: 10 },
  dragonascent: { name: '화룡점정', type: '비행', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, ds: 1, sd: { def: -1, spd: -1 } },
  mistball: { name: '미스트볼', type: '에스퍼', cat: '특수', power: 95, acc: 100, pp: 10, ef: { t: 'dn', s: 'spa', v: -1, c: 50 } },
  lusterpurge: { name: '라스트퍼지', type: '에스퍼', cat: '특수', power: 95, acc: 100, pp: 10, ef: { t: 'dn', s: 'spd', v: -1, c: 50 } },
  ruination: { name: '카타스트로피', type: '악', cat: '특수', power: 0, acc: 90, pp: 10, halveHp: 1 },
  iciclecrash: { name: '고드름떨구기', type: '얼음', cat: '물리', power: 85, acc: 90, pp: 10, ef: { t: 'fl', c: 30 } },
  iceshard: { name: '얼음뭉치', type: '얼음', cat: '물리', power: 40, acc: 100, pp: 30, pr: 1, ds: 1 },
  sacredsword: { name: '성스러운검', type: '격투', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1 },
  psystrike: { name: '사이코브레이크', type: '에스퍼', cat: '특수', power: 100, acc: 100, pp: 10, useDef: 1 },
  fireblast: { name: '불대문자', type: '불꽃', cat: '특수', power: 110, acc: 85, pp: 5, ef: { t: 'st', s: 'BRN', c: 10 } },
  overheat: { name: '오버히트', type: '불꽃', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  solarbeam: { name: '솔라빔', type: '풀', cat: '특수', power: 120, acc: 100, pp: 10, solar: 1 },
  leafstorm: { name: '리프스톰', type: '풀', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  dracometeor: { name: '용성군', type: '드래곤', cat: '특수', power: 130, acc: 90, pp: 5, sd: { spa: -2 } },
  freezedry: { name: '프리즈드라이', type: '얼음', cat: '특수', power: 70, acc: 100, pp: 20, freezeDry: 1, ef: { t: 'st', s: 'FRZ', c: 10 } },
  hex: { name: '병상첨병', type: '고스트', cat: '특수', power: 65, acc: 100, pp: 10, hex: 1 },
  phantomforce: { name: '고스트다이브', type: '고스트', cat: '물리', power: 90, acc: 100, pp: 10, ct: 1, ds: 1 },
  bodypress: { name: '바디프레스', type: '격투', cat: '물리', power: 80, acc: 100, pp: 10, ct: 1, ds: 1, bodyPress: 1 },
  irondefense: { name: '철벽', type: '강철', cat: '변화', power: 0, acc: 100, pp: 15, up: { def: 2 } },
  bulkup: { name: '벌크업', type: '격투', cat: '변화', power: 0, acc: 100, pp: 20, up: { atk: 1, def: 1 } },
  shiftgear: { name: '기어체인지', type: '강철', cat: '변화', power: 0, acc: 100, pp: 10, up: { atk: 1, spe: 2 } },
  stealthrock: { name: '스텔스록', type: '바위', cat: '변화', power: 0, acc: 100, pp: 20, sr: 1 },
  taunt: { name: '도발', type: '악', cat: '변화', power: 0, acc: 100, pp: 20, taunt: 1 },
  haze: { name: '흑안개', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 30, haze: 1 },
  auroraveil: { name: '오로라베일', type: '얼음', cat: '변화', power: 0, acc: 100, pp: 20, aurora: 1 },
  fakeout: { name: '속이다', type: '노말', cat: '물리', power: 40, acc: 100, pp: 10, ct: 1, ds: 1, pr: 3, fakeOut: 1 },
  suckerpunch: { name: '기습', type: '악', cat: '물리', power: 70, acc: 100, pp: 5, ct: 1, ds: 1, pr: 1, suckerPunch: 1 },
  knockoff: { name: '탁쳐서떨구기', type: '악', cat: '물리', power: 65, acc: 100, pp: 20, ct: 1, ds: 1, knockOff: 1 },
  wildcharge: { name: '와일드볼트', type: '전기', cat: '물리', power: 90, acc: 100, pp: 15, ct: 1, ds: 1, rc: 0.25 },
  icepunch: { name: '냉동펀치', type: '얼음', cat: '물리', power: 75, acc: 100, pp: 15, ct: 1, ds: 1, punch: 1, ef: { t: 'st', s: 'FRZ', c: 10 } },
  hypervoice: { name: '하이퍼보이스', type: '노말', cat: '특수', power: 90, acc: 100, pp: 10, sound: 1 },
  dragonenergy: { name: '드래곤에너지', type: '드래곤', cat: '특수', power: 150, acc: 100, pp: 5, hpScale: 1 },
  thundercage: { name: '썬더프리즌', type: '전기', cat: '특수', power: 80, acc: 90, pp: 15 },
  magmastorm: { name: '마그마스톰', type: '불꽃', cat: '특수', power: 100, acc: 85, pp: 5, ef: { t: 'st', s: 'BRN', c: 20 } },
  lunarblessing: { name: '초승달의기도', type: '에스퍼', cat: '변화', power: 0, acc: 100, pp: 10, hl: 0.5, healStatus: 1 },
  crushgrip: { name: '묵사발', type: '노말', cat: '물리', power: 120, acc: 100, pp: 5, ct: 1, ds: 1 },
  glaciate: { name: '얼어붙은 세계', type: '얼음', cat: '특수', power: 75, acc: 95, pp: 10, ef: { t: 'dn', s: 'spe', v: -1, c: 100 } },
  iceburn: { name: '콜드플레어', type: '얼음', cat: '특수', power: 140, acc: 90, pp: 5, ef: { t: 'st', s: 'BRN', c: 30 } },
  freezeshock: { name: '프리즈볼트', type: '얼음', cat: '물리', power: 140, acc: 90, pp: 5, ef: { t: 'st', s: 'PAR', c: 30 } },
  wickedblow: { name: '암흑강타', type: '악', cat: '물리', power: 75, acc: 100, pp: 5, ct: 1, ds: 1, ac: 1 },
  surgingstrikes: { name: '수류연타', type: '물', cat: '물리', power: 25, acc: 100, pp: 5, ct: 1, ds: 1, h3: 1, ac: 1 },
  vcreate: { name: 'V제너레이트', type: '불꽃', cat: '물리', power: 180, acc: 95, pp: 5, ct: 1, ds: 1, sd: { def: -1, spd: -1, spe: -1 } },
  judgment: { name: '심판의뭉치', type: '노말', cat: '특수', power: 100, acc: 100, pp: 10 },
  darkvoid: { name: '다크홀', type: '악', cat: '변화', power: 0, acc: 80, pp: 10, inf: 'SLP' },
  seedflare: { name: '시드플레어', type: '풀', cat: '특수', power: 120, acc: 85, pp: 5, ef: { t: 'dn', s: 'spd', v: -2, c: 40 } },
  plasmafists: { name: '플라즈마피스트', type: '전기', cat: '물리', power: 100, acc: 100, pp: 15, ct: 1, ds: 1, punch: 1 },
  spectralthief: { name: '섀도스틸', type: '고스트', cat: '물리', power: 90, acc: 100, pp: 10, ct: 1, ds: 1 },
  meteormash: { name: '코멧펀치', type: '강철', cat: '물리', power: 90, acc: 90, pp: 10, ct: 1, ds: 1, punch: 1, ef: { t: 'dn', s: 'def', v: -1, c: 20 } },
  pyroball: { name: '화염볼', type: '불꽃', cat: '물리', power: 120, acc: 90, pp: 5, ds: 1, ef: { t: 'st', s: 'BRN', c: 10 } },
  dragondarts: { name: '드래곤애로우', type: '드래곤', cat: '물리', power: 50, acc: 100, pp: 10, h2: 1 },
  technoblast: { name: '테크노버스터', type: '노말', cat: '특수', power: 120, acc: 100, pp: 5 },
  diamondstorm: { name: '다이아스톰', type: '바위', cat: '물리', power: 100, acc: 95, pp: 5, ef: { t: 'dn', s: 'def', v: -1, c: 30 } },
  secretsword: { name: '신비의칼', type: '격투', cat: '특수', power: 85, acc: 100, pp: 10, useDef: 1 },
  doomdesire: { name: '파멸의소원', type: '강철', cat: '특수', power: 140, acc: 100, pp: 5 },
  psychoboost: { name: '사이코부스트', type: '에스퍼', cat: '특수', power: 140, acc: 90, pp: 5, sd: { spa: -2 } },
  bravebird: { name: '브레이브버드', type: '비행', cat: '물리', power: 120, acc: 100, pp: 15, ct: 1, ds: 1, rc: 1 / 3 },
  bulletpunch: { name: '불릿펀치', type: '강철', cat: '물리', power: 40, acc: 100, pp: 30, ct: 1, ds: 1, pr: 1, punch: 1 },
  snipeshot: { name: '노려맞히기', type: '물', cat: '특수', power: 80, acc: 100, pp: 15, hc: 1 },
  drumbeating: { name: '드럼어택', type: '풀', cat: '물리', power: 80, acc: 100, pp: 10, ef: { t: 'dn', s: 'spe', v: -1, c: 100 } },
  shadowclaw: { name: '섀도클로', type: '고스트', cat: '물리', power: 70, acc: 100, pp: 15, ct: 1, ds: 1, hc: 1 },
  tailglow: { name: '반딧불', type: '벌레', cat: '변화', power: 0, acc: 100, pp: 20, up: { spa: 3 } },
  powerwhip: { name: '파워휩', type: '풀', cat: '물리', power: 120, acc: 85, pp: 10, ct: 1, ds: 1 },
  aeroblast: { name: '에어로블라스트', type: '비행', cat: '특수', power: 100, acc: 95, pp: 5, hc: 1 },
  sacredfire: { name: '성스러운불꽃', type: '불꽃', cat: '물리', power: 100, acc: 95, pp: 5, ef: { t: 'st', s: 'BRN', c: 50 } },
  gunkshot: { name: '더스트슈트', type: '독', cat: '물리', power: 120, acc: 80, pp: 5, ef: { t: 'st', s: 'PSN', c: 30 } },
  darkestlariat: { name: 'DD래리어트', type: '악', cat: '물리', power: 85, acc: 100, pp: 10, ct: 1, ds: 1, ignoreTargetStages: 1 },
  accelerock: { name: '액셀록', type: '바위', cat: '물리', power: 40, acc: 100, pp: 20, ct: 1, ds: 1, pr: 1 },
  sparklingaria: { name: '물거품아리아', type: '물', cat: '특수', power: 90, acc: 100, pp: 10, sound: 1 },
  torchsong: { name: '플레어송', type: '불꽃', cat: '특수', power: 80, acc: 100, pp: 10, sound: 1, selfUp: { spa: 1 } },
  kingsshield: { name: '킹실드', type: '강철', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'KINGS_SHIELD' },
  protect: { name: '방어', type: '노말', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'PROTECT' },
  banefulbunker: { name: '토치카', type: '독', cat: '변화', power: 0, acc: 100, pp: 10, pr: 4, protect: 'BANEFUL_BUNKER' },
  blazekick: { name: '블레이즈킥', type: '불꽃', cat: '물리', power: 85, acc: 90, pp: 10, ct: 1, ds: 1, hc: 1, ef: { t: 'st', s: 'BRN', c: 10 } },
  returnmove: { name: '은혜갚기', type: '노말', cat: '물리', power: 102, acc: 100, pp: 20, ct: 1, ds: 1 },
  highjumpkick: { name: '무릎차기', type: '격투', cat: '물리', power: 130, acc: 90, pp: 10, ct: 1, ds: 1 },
  cut: { name: '풀베기', type: '노말', cat: '물리', power: 50, acc: 95, pp: 30, ct: 1, ds: 1 },
  doubleteam: { name: '그림자분신', type: '노말', cat: '변화', power: 0, acc: 100, pp: 15, evaUp: 1, up: { spe: 1 } },
  aerialace: { name: '제비반환', type: '비행', cat: '물리', power: 60, acc: 999, pp: 20, ct: 1, ds: 1 },
  chigichigi: { name: '치기치기', type: '노말', cat: '물리', power: 55, acc: 100, pp: 30, ct: 1, ds: 1, h2: 1, ef: { t: 'fl', c: 20 } },
  bugbuzz: { name: '벌레의야단법석', type: '벌레', cat: '특수', power: 90, acc: 100, pp: 10, sound: 1, ef: { t: 'dn', s: 'spd', v: -1, c: 10 } },
  poisonjab: { name: '독찌르기', type: '독', cat: '물리', power: 80, acc: 100, pp: 20, ct: 1, ds: 1, ef: { t: 'st', s: 'PSN', c: 30 } },
  rockslide: { name: '스톤샤워', type: '바위', cat: '물리', power: 75, acc: 90, pp: 10, ef: { t: 'fl', c: 30 } },
  icehammer: { name: '아이스해머', type: '얼음', cat: '물리', power: 100, acc: 90, pp: 10, ct: 1, ds: 1, punch: 1, sd: { spe: -1 } },
  drainpunch: { name: '드레인펀치', type: '격투', cat: '물리', power: 75, acc: 100, pp: 10, ct: 1, ds: 1, punch: 1, dr: 0.5 },
  collisioncourse: { name: '액셀브레이크', type: '격투', cat: '물리', power: 100, acc: 100, pp: 5, ct: 1, ds: 1, superBoost: 1 },
  electrodrift: { name: '이라이트닝', type: '전기', cat: '특수', power: 100, acc: 100, pp: 5, superBoost: 1 },
};

export const mkMove = (key: keyof typeof MOVES): Move => ({
  ...MOVES[key],
  cp: MOVES[key].pp,
});

export const calcHp = (b: number): number => Math.floor(((2 * b + 52) * 50) / 100) + 60;
export const calcStat = (b: number): number => Math.floor(((2 * b + 52) * 50) / 100) + 5;
export const calcStatWithEv = (b: number, ev: number): number =>
  Math.floor(((2 * b + 31 + Math.floor(ev / 4)) * 50) / 100) + 5;

export const applyAshGreninjaTransform = (
  mon: Pokemon,
  opts?: { skipRankUps?: boolean }
): void => {
  mon.id = 10117;
  mon.sd = 'greninja-ash';
  mon.nm = '지우개굴닌자';
  mon.sc = 1.02;
  mon.abilityId = 'battle_bond';
  mon.battleBond = true;
  mon.st.atk = calcStatWithEv(225, 84);
  mon.st.spa = calcStatWithEv(73, 74);
  mon.st.spe = calcStatWithEv(132, 94);
  if (!opts?.skipRankUps) {
    if (!mon.ashBondHpApplied) {
      mon.ashBondHpApplied = true;
      mon.bonusHp = (mon.bonusHp ?? 0) + 30;
      mon.maxHp += 30;
      if (mon.hp > 0) {
        mon.hp = Math.min(mon.maxHp, mon.hp + 30);
      }
    }
    mon.stg.atk = Math.min(6, mon.stg.atk + 2);
    mon.stg.def = Math.min(6, mon.stg.def + 1);
    mon.stg.spd = Math.min(6, mon.stg.spd + 1);
  }
  const oldWsh = mon.mv.find((x) => x.name === '물수리검');
  const wshMove = mkMove('wsh');
  wshMove.power = 20;
  wshMove.acc = 999;
  wshMove.ash = 1;
  if (oldWsh) {
    wshMove.cp = Math.min(wshMove.pp, Math.max(0, oldWsh.cp));
  }
  mon.mv = [wshMove, mkMove('cut'), mkMove('doubleteam'), mkMove('aerialace')];
};

export const unlockGreninjaBattleBond = (mon: Pokemon): Pokemon => {
  const wshMove = mkMove('wsh');
  wshMove.power = 20;
  wshMove.acc = 999;
  wshMove.ash = 1;
  const evAtk = mon.ev?.atk ?? 24;
  const evSpa = mon.ev?.spa ?? 134;
  const evSpe = mon.ev?.spe ?? 94;
  const baseHp = calcHp(72) + 50;
  return {
    ...mon,
    id: 658,
    sd: 'greninja',
    nm: '개굴닌자',
    formLabel: '유대변화 각성 (HP+50 · 방/특방+2 · 특공80→공격)',
    abilityId: 'battle_bond',
    battleBond: true,
    battleBondEnduredUsed: false,
    sawyerBondUpgraded: true,
    gk: 'BOND',
    tt: 0,
    tera: 0,
    ash: 0,
    bonusHp: 50,
    maxHp: baseHp,
    hp: baseHp,
    st: {
      ...mon.st,
      atk: calcStatWithEv(175, evAtk),
      spa: calcStatWithEv(23, evSpa),
      spe: calcStatWithEv(122, evSpe),
    },
    mv: [wshMove, mkMove('cut'), mkMove('doubleteam'), mkMove('aerialace')],
  };
};

interface MakeMonOpts {
  formLabel?: string;
  abilityId?: string;
  sc?: number;
  dm?: 'dot-n' | 'dot-f' | 'dot-e' | 'dot-h';
  lb?: number | boolean;
  gk?: GimmickKind;
  tt?: PokemonType;
  cMX?: number | boolean;
  cMG?: number | boolean;
  cMB?: number | boolean;
  cTZ?: number | boolean;
  cTR?: number | boolean;
  shadow?: boolean;
  cMMX?: number | boolean;
  canReviveMMY?: number | boolean;
  canReviveDarkTera?: boolean;
  canReviveMegaLucario?: boolean;
  canReviveShinyMegaMetagross?: boolean;
  canReviveMegaSceptile?: boolean;
  shiny?: boolean;
  heroForm?: 'ZACIAN' | 'ZAMAZENTA';
  swarmChange?: boolean;
  battleBond?: boolean;
  ms?: number | boolean;
  sg?: number | boolean;
  bonusHp?: number;
  ev?: Partial<Record<StatKey, number>>;
  customSpriteUrl?: string;
}

export const mk = (
  id: number,
  sd: string,
  nm: string,
  tp: PokemonType[],
  bs: [number, number, number, number, number, number],
  mv: string[],
  em: string,
  o: MakeMonOpts = {}
): Pokemon => {
  const mh = calcHp(bs[0]) + (o.bonusHp ?? 0);
  return {
    id,
    sd,
    nm,
    formLabel: o.formLabel,
    abilityId: o.abilityId,
    sc: o.sc || 1,
    dm: o.dm || 'dot-h',
    tp: [...tp],
    ot: [...tp],
    em,
    lb: !!o.lb,
    gk: o.gk || 0,
    tt: o.tt || 0,
    tera: 0,
    ash: 0,
    battleBond: !!o.battleBond,
    battleBondEnduredUsed: false,
    mY: 0,
    mD: 0,
    mS: 0,
    mLop: 0,
    cMX: !!o.cMX,
    mX: 0,
    cMG: !!o.cMG,
    mG: 0,
    mTy: 0,
    mMeta: 0,
    mGeng: 0,
    mLuc: 0,
    mBlaz: 0,
    mGard: 0,
    cMB: !!o.cMB,
    mB: 0,
    cTZ: !!o.cTZ,
    cTR: !!o.cTR,
    shadow: !!o.shadow,
    cMMX: !!o.cMMX,
    mMX: 0,
    canReviveMMY: !!o.canReviveMMY,
    canReviveDarkTera: !!o.canReviveDarkTera,
    canReviveMegaLucario: !!o.canReviveMegaLucario,
    canReviveShinyMegaMetagross: !!o.canReviveShinyMegaMetagross,
    canReviveMegaSceptile: !!o.canReviveMegaSceptile,
    shiny: o.shiny || undefined,
    mMY: 0,
    heroForm: o.heroForm,
    heroTransformed: false,
    swarmChange: !!o.swarmChange,
    zygarde100: false,
    primal: false,
    mRay: false,
    mLati: false,
    emax: false,
    kyuremForm: undefined,
    fusedPartner: undefined,
    tc: 0,
    ml: 0,
    ms: !!o.ms,
    lr: 0,
    sg: !!o.sg,
    copiedAbility: undefined,
    disguiseBroken: false,
    flashFireBoosted: false,
    liberoUsed: false,
    entryBoostDone: false,
    bladeForm: false,
    protectKind: 0,
    protectConsecutive: 0,
    chargingMove: undefined,
    customSpriteUrl: o.customSpriteUrl,
    ev: o.ev ? { ...o.ev } : undefined,
    maxHp: mh,
    hp: mh,
    st: {
      atk: o.ev?.atk !== undefined ? calcStatWithEv(bs[1], o.ev.atk) : calcStat(bs[1]),
      def: o.ev?.def !== undefined ? calcStatWithEv(bs[2], o.ev.def) : calcStat(bs[2]),
      spa: o.ev?.spa !== undefined ? calcStatWithEv(bs[3], o.ev.spa) : calcStat(bs[3]),
      spd: o.ev?.spd !== undefined ? calcStatWithEv(bs[4], o.ev.spd) : calcStat(bs[4]),
      spe: o.ev?.spe !== undefined ? calcStatWithEv(bs[5], o.ev.spe) : calcStat(bs[5]),
    },
    stg: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    eva: 0,
    sts: 0,
    slp: 0,
    tox: 0,
    cf: 0,
    seed: 0,
    ouc: 0,
    mv: mv.map((k) => ({ ...MOVES[k], cp: MOVES[k].pp })),
  };
};

export const pickRandomIndex = (length: number): number => {
  if (length <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % length;
  }
  return Math.floor(Math.random() * length);
};

// Low Legendary Pools (shared between encounter draft & battle reset)
export const LOW_LEGENDARY_FACTORIES: Record<number, () => Pokemon> = {
  // Group 1: 팔데아 사흉수 (총지엔 · 파오젠 · 딩루 · 위유이 - 테라스탈)
  1001: () =>
    mk(1001, 'wochien', '총지엔', ['악', '풀'], [85, 85, 100, 95, 135, 70], ['ruination', 'gd', 'ls', 'knockoff'], '🐌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 1.35,
      dm: 'dot-h',
    }),
  1002: () =>
    mk(1002, 'chienpao', '파오젠', ['악', '얼음'], [80, 120, 80, 90, 65, 135], ['iciclecrash', 'suckerpunch', 'ruination', 'sacredsword'], '🐆', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.33,
      dm: 'dot-n',
    }),
  1003: () =>
    mk(1003, 'tinglu', '딩루', ['악', '땅'], [155, 110, 125, 55, 80, 45], ['ruination', 'eq', 'stealthrock', 'ih'], '🦌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '땅',
      sc: 1.46,
      dm: 'dot-h',
    }),
  1004: () =>
    mk(1004, 'chiyu', '위유이', ['악', '불꽃'], [55, 80, 80, 135, 120, 100], ['overheat', 'fl', 'dp', 'ruination'], '🐠', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.25,
      dm: 'dot-f',
    }),
  // Group 2: 삼신(기본 화신폼 · 영물폼 각성) - 토네로스 · 랜드로스 · 볼트로스
  641: () =>
    mk(641, 'tornadus', '토네로스', ['비행'], [79, 115, 70, 125, 80, 111], ['hr', 'hw', 'fbl', 'taunt'], '🌪️', {
      formLabel: '화신폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '비행',
      sc: 1.36,
      dm: 'dot-f',
    }),
  645: () =>
    mk(645, 'landorus', '랜드로스', ['땅', '비행'], [89, 125, 90, 115, 80, 101], ['eq', 'se', 'knockoff', 'stealthrock'], '🏜️', {
      formLabel: '화신폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '땅',
      sc: 1.38,
      dm: 'dot-f',
    }),
  642: () =>
    mk(642, 'thundurus', '볼트로스', ['전기', '비행'], [79, 115, 70, 125, 80, 111], ['tbolt', 'fbl', 'np', 'twave'], '🌩️', {
      formLabel: '화신폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.36,
      dm: 'dot-f',
    }),
  10019: () =>
    mk(10019, 'tornadus-therian', '토네로스', ['비행'], [79, 100, 80, 110, 90, 121], ['hr', 'hw', 'fbl', 'taunt'], '🌪️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '비행',
      sc: 1.38,
      dm: 'dot-f',
    }),
  10021: () =>
    mk(10021, 'landorus-therian', '랜드로스', ['땅', '비행'], [89, 145, 90, 105, 80, 91], ['eq', 'se', 'knockoff', 'stealthrock'], '🏜️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '땅',
      sc: 1.4,
      dm: 'dot-f',
    }),
  10020: () =>
    mk(10020, 'thundurus-therian', '볼트로스', ['전기', '비행'], [79, 105, 70, 145, 80, 101], ['tbolt', 'fbl', 'np', 'twave'], '🌩️', {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '전기',
      sc: 1.38,
      dm: 'dot-f',
    }),
  // Group 3: 관동 전설의 새 (프리져 · 파이어 · 썬더)
  144: () =>
    mk(144, 'articuno', '프리져', ['얼음', '비행'], [90, 85, 100, 95, 125, 85], ['freezedry', 'hr', 'roost', 'cm'], '❄️', {
      gk: 'TERA',
      tt: '얼음',
      sc: 1.4,
      dm: 'dot-f',
    }),
  146: () =>
    mk(146, 'moltres', '파이어', ['불꽃', '비행'], [90, 100, 90, 125, 85, 90], ['fl', 'hr', 'roost', 'wow'], '🔥', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.4,
      dm: 'dot-f',
    }),
  145: () =>
    mk(145, 'zapdos', '썬더', ['전기', '비행'], [90, 90, 85, 125, 90, 100], ['tbolt', 'hr', 'hw', 'roost'], '⚡', {
      gk: 'TERA',
      tt: '전기',
      sc: 1.4,
      dm: 'dot-f',
    }),
  // Group 4: 호연 삼거인 (레지락 · 레지아이스 · 레지스틸)
  377: () =>
    mk(377, 'regirock', '레지락', ['바위'], [80, 100, 200, 50, 100, 50], ['se', 'bodypress', 'eq', 'stealthrock'], '🪨', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '바위',
      sc: 1.38,
      dm: 'dot-h',
    }),
  378: () =>
    mk(378, 'regice', '레지아이스', ['얼음'], [80, 50, 100, 100, 200, 50], ['ib', 'tbolt', 'fbl', 'rp'], '🧊', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.38,
      dm: 'dot-f',
    }),
  379: () =>
    mk(379, 'registeel', '레지스틸', ['강철'], [80, 75, 150, 75, 150, 50], ['bodypress', 'irondefense', 'ih', 'tox'], '🤖', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.38,
      dm: 'dot-h',
    }),
  // Group 5: 가라르 새로운 거인 (레지드라고 · 레지에레키)
  895: () =>
    mk(895, 'regidrago', '레지드라고', ['드래곤'], [200, 100, 50, 100, 50, 80], ['dragonenergy', 'drp', 'ep', 'dd'], '🐲', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.42,
      dm: 'dot-f',
    }),
  894: () =>
    mk(894, 'regieleki', '레지에레키', ['전기'], [80, 100, 50, 100, 50, 200], ['thundercage', 'tbolt', 'es', 'lsc'], '⚡', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.36,
      dm: 'dot-f',
    }),
  // Group 6: 가라르 무술의 전설 (우라오스 일격의 태세 · 연격의 태세)
  892: () =>
    mk(892, 'urshifu', '우라오스(일격)', ['격투', '악'], [100, 130, 100, 63, 60, 97], ['wickedblow', 'cc', 'suckerpunch', 'sd'], '🥋', {
      formLabel: '일격의 태세 · 테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.38,
      dm: 'dot-h',
    }),
  10191: () =>
    mk(10191, 'urshifu-rapidstrike', '우라오스(연격)', ['격투', '물'], [100, 130, 100, 63, 60, 97], ['surgingstrikes', 'cc', 'aj', 'sd'], '🌊', {
      formLabel: '연격의 태세 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.38,
      dm: 'dot-n',
    }),
  // Group 7: 소원·바다·숲의 환상 (지라치 · 마나피 · 세레비)
  385: () =>
    mk(385, 'jirachi', '지라치', ['강철', '에스퍼'], [100, 100, 100, 100, 100, 100], ['doomdesire', 'ih', 'psy', 'cm'], '🌟', {
      formLabel: '환상 · 하늘의은총 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sg: 1,
      sc: 1.06,
      dm: 'dot-f',
    }),
  490: () =>
    mk(490, 'manaphy', '마나피', ['물'], [100, 100, 100, 100, 100, 100], ['tailglow', 'surf', 'ib', 'eb'], '💧', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.04,
      dm: 'dot-f',
    }),
  251: () =>
    mk(251, 'celebi', '세레비', ['에스퍼', '풀'], [100, 100, 100, 100, 100, 100], ['leafstorm', 'psy', 'ep', 'rec'], '🌱', {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 1.04,
      dm: 'dot-f',
    }),
  // Group 8: 성도 불탄탑의 삼신수 (라이코 · 엔테이 · 스이쿤)
  243: () =>
    mk(243, 'raikou', '라이코', ['전기'], [90, 85, 75, 115, 100, 115], ['tbolt', 'thnd', 'au', 'cm'], '⚡', {
      formLabel: '성도 삼신수 · 테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.38,
      dm: 'dot-n',
    }),
  244: () =>
    mk(244, 'entei', '엔테이', ['불꽃'], [115, 115, 85, 90, 75, 100], ['fb', 'se', 'eq', 'es'], '🔥', {
      formLabel: '성도 삼신수 · 테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.4,
      dm: 'dot-h',
    }),
  245: () =>
    mk(245, 'suicune', '스이쿤', ['물'], [100, 75, 115, 90, 115, 85], ['sc', 'ib', 'cm', 'rec'], '💧', {
      formLabel: '성도 삼신수 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.4,
      dm: 'dot-f',
    }),
  // Group 9: 하나지방 성검사 트리오 (코바르온 · 테라키온 · 비리디온)
  638: () =>
    mk(638, 'cobalion', '코바르온', ['강철', '격투'], [91, 90, 129, 90, 72, 108], ['sacredsword', 'ih', 'cc', 'stealthrock'], '🦌', {
      formLabel: '하나 성검사 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.42,
      dm: 'dot-n',
    }),
  639: () =>
    mk(639, 'terrakion', '테라키온', ['바위', '격투'], [91, 129, 90, 72, 90, 108], ['cc', 'se', 'sacredsword', 'eq'], '🐂', {
      formLabel: '하나 성검사 · 테라스탈 가능',
      gk: 'TERA',
      tt: '바위',
      sc: 1.46,
      dm: 'dot-h',
    }),
  640: () =>
    mk(640, 'virizion', '비리디온', ['풀', '격투'], [91, 90, 72, 90, 129, 108], ['sacredsword', 'gd', 'cc', 'cm'], '🌿', {
      formLabel: '하나 성검사 · 테라스탈 가능',
      gk: 'TERA',
      tt: '풀',
      sc: 1.4,
      dm: 'dot-f',
    }),
};

export const REGIGIGAS_ID = 486;
export const REGI_SERIES_IDS = new Set([377, 378, 379, 894, 895]);
export const REGI_ASSIST_IDS = [377, 378, 379, 894, 895] as const;

export const BIRD_TRIO_IDS = [144, 145, 146] as const;
export const MEW_ID = 151;

export const RUINOUS_QUARTET_IDS = [1001, 1002, 1003, 1004] as const;

export const SWORDS_OF_JUSTICE_IDS = [638, 639, 640] as const;
export const KELDEO_ID = 647;

export const SUB_LEGENDARY_STAR_COST = 2;
export const SUPER_LEGENDARY_STAR_COST = 4;

export const SUB_LEGENDARY_IDS: readonly number[] = [
  1001, 1002, 1003, 1004,
  641, 645, 642,
  144, 146, 145,
  243, 244, 245,
  638, 639, 640,
  377, 378, 379, 895, 894,
  892, 10191,
  385, 490, 251,
];

export const SUPER_LEGENDARY_IDS: readonly number[] = [
  716, 717, 718,
  888, 889,
  382, 383, 384,
  380, 381,
  484, 483, 487,
  486, 485,
  643, 644, 646,
  488, 491,
  1007, 1008,
  150,
];

export const SHINY_RATE = 1 / 20;
export const RATE_UP_SHINY_RATE = 1 / 10;

export const rollShiny = <T extends Pokemon>(mon: T, rate: number = SHINY_RATE): T => {
  if (Math.random() < rate) {
    mon.shiny = true;
  }
  return mon;
};

export const createGuaranteedSubLegendaryList = (): Pokemon[] =>
  SUB_LEGENDARY_IDS.map((id) => rollShiny(LOW_LEGENDARY_FACTORIES[id]()));

export const createGuaranteedSuperLegendaryList = (): Pokemon[] =>
  SUPER_LEGENDARY_IDS.map((id) =>
    rollShiny(id === 150 ? createMewtwo() : HIGH_LEGENDARY_FACTORIES[id]())
  );

export const CANONICAL_SPECIES_ID: Record<number, number> = {
  10117: 658, // 지우개굴닌자 -> 개굴닌자
  10035: 6,   // 메가리자몽Y -> 리자몽
  10281: 149, // 메가망나뇽 -> 망나뇽
  10065: 254, // 메가나무킹 -> 나무킹
  10188: 888, // 검왕 자시안 -> 자시안
  10189: 889, // 방패왕 자마젠타 -> 자마젠타
  10120: 718, // 100% 지가르데 -> 지가르데
  10077: 382, // 원시가이오가 -> 가이오가
  10078: 383, // 원시그란돈 -> 그란돈
  10079: 384, // 메가레쿠쟈 -> 레쿠쟈
  10062: 380, // 메가라티아스 -> 라티아스
  10063: 381, // 메가라티오스 -> 라티오스
  10022: 646, // 블랙큐레무 -> 큐레무
  10023: 646, // 화이트큐레무 -> 큐레무
  10043: 150, // 메가뮤츠 X -> 뮤츠
  10044: 150, // 메가뮤츠 Y -> 뮤츠
  10245: 483, // 디아루가(오리진폼) -> 디아루가
  10246: 484, // 펄기아(오리진폼) -> 펄기아
  10007: 487, // 기라티나(오리진폼) -> 기라티나
  10049: 248, // 메가마기라스 -> 마기라스
  10076: 376, // 메가메타그로스 -> 메타그로스
  10038: 94,  // 메가팬텀 -> 팬텀
  10059: 448, // 메가루카리오 -> 루카리오
  10050: 257, // 메가번치코 -> 번치코
  10058: 445, // 메가한카리아스 -> 한카리아스
  10051: 282, // 메가가디안 -> 가디안
  10019: 641, // 토네로스(영물폼) -> 토네로스
  10020: 642, // 볼트로스(영물폼) -> 볼트로스
  10021: 645, // 랜드로스(영물폼) -> 랜드로스
  10249: 905, // 러브로스(영물폼) -> 러브로스
  10190: 890, // 무한다이맥스 무한다이노 -> 무한다이노
};

export interface NormalMegaConfig {
  gk: 'MTY' | 'MMETA' | 'MGENG' | 'MLUC' | 'MBLAZ' | 'MGARCH' | 'MGARD';
  flagKey: 'mTy' | 'mMeta' | 'mGeng' | 'mLuc' | 'mBlaz' | 'mG' | 'mGard';
  baseName: string;
  stoneName: string;
  megaId: number;
  megaSd: string;
  megaName: string;
  tp: PokemonType[];
  bs: [number, number, number, number, number, number];
  sc: number;
  colors: [string, string];
  weather?: 'SAND';
  completeMsg: string;
}

export const NORMAL_MEGA_CONFIGS: Record<NormalMegaConfig['gk'], NormalMegaConfig> = {
  MTY: {
    gk: 'MTY',
    flagKey: 'mTy',
    baseName: '마기라스',
    stoneName: '마기라스나이트',
    megaId: 10049,
    megaSd: 'tyranitar-mega',
    megaName: '메가마기라스',
    tp: ['바위', '악'],
    bs: [100, 164, 150, 95, 120, 71],
    sc: 1.18,
    colors: ['#84cc16', '#334155'],
    weather: 'SAND',
    completeMsg: '마기라스는 메가마기라스로 메가진화했다! (특성 모래날림: 모래바람!)',
  },
  MMETA: {
    gk: 'MMETA',
    flagKey: 'mMeta',
    baseName: '메타그로스',
    stoneName: '메타그로스나이트',
    megaId: 10076,
    megaSd: 'metagross-mega',
    megaName: '메가메타그로스',
    tp: ['강철', '에스퍼'],
    bs: [80, 145, 150, 105, 110, 110],
    sc: 1.2,
    colors: ['#38bdf8', '#94a3b8'],
    completeMsg: '메타그로스는 메가메타그로스로 메가진화했다! (특성 단단한발톱!)',
  },
  MGENG: {
    gk: 'MGENG',
    flagKey: 'mGeng',
    baseName: '팬텀',
    stoneName: '팬텀나이트',
    megaId: 10038,
    megaSd: 'gengar-mega',
    megaName: '메가팬텀',
    tp: ['고스트', '독'],
    bs: [60, 65, 80, 170, 95, 130],
    sc: 1.08,
    colors: ['#a855f7', '#ec4899'],
    completeMsg: '팬텀은 메가팬텀으로 메가진화했다! (특성 그림자밟기!)',
  },
  MLUC: {
    gk: 'MLUC',
    flagKey: 'mLuc',
    baseName: '루카리오',
    stoneName: '루카리오나이트',
    megaId: 10059,
    megaSd: 'lucario-mega',
    megaName: '메가루카리오',
    tp: ['격투', '강철'],
    bs: [70, 145, 88, 140, 70, 112],
    sc: 1.08,
    colors: ['#38bdf8', '#f59e0b'],
    completeMsg: '루카리오는 메가루카리오로 메가진화했다! (특성 적응력!)',
  },
  MBLAZ: {
    gk: 'MBLAZ',
    flagKey: 'mBlaz',
    baseName: '번치코',
    stoneName: '번치코나이트',
    megaId: 10050,
    megaSd: 'blaziken-mega',
    megaName: '메가번치코',
    tp: ['불꽃', '격투'],
    bs: [80, 160, 80, 130, 80, 100],
    sc: 1.14,
    colors: ['#ef4444', '#facc15'],
    completeMsg: '번치코는 메가번치코로 메가진화했다! (특성 가속 유지!)',
  },
  MGARCH: {
    gk: 'MGARCH',
    flagKey: 'mG',
    baseName: '한카리아스',
    stoneName: '한카리아스나이트',
    megaId: 10058,
    megaSd: 'garchomp-mega',
    megaName: '메가한카리아스',
    tp: ['드래곤', '땅'],
    bs: [108, 170, 115, 120, 95, 92],
    sc: 1.2,
    colors: ['#6366f1', '#f43f5e'],
    completeMsg: '한카리아스는 메가한카리아스로 메가진화했다! (특성 모래의힘!)',
  },
  MGARD: {
    gk: 'MGARD',
    flagKey: 'mGard',
    baseName: '가디안',
    stoneName: '가디안나이트',
    megaId: 10051,
    megaSd: 'gardevoir-mega',
    megaName: '메가가디안',
    tp: ['에스퍼', '페어리'],
    bs: [68, 85, 65, 165, 135, 100],
    sc: 1.1,
    colors: ['#f472b6', '#ffffff'],
    completeMsg: '가디안은 메가가디안으로 메가진화했다! (특성 페어리스킨: 노말 기술 페어리화!)',
  },
};

export const isNormalMegaKind = (gk: GimmickKind): gk is NormalMegaConfig['gk'] =>
  typeof gk === 'string' && gk in NORMAL_MEGA_CONFIGS;

export const applyNormalMegaTransform = (
  mon: Pokemon,
  cfg: NormalMegaConfig
): void => {
  mon[cfg.flagKey] = 1;
  mon.id = cfg.megaId;
  mon.sd = cfg.megaSd;
  mon.nm = cfg.megaName;
  mon.tp = [...cfg.tp];
  mon.ot = [...cfg.tp];
  mon.sc = cfg.sc;
  mon.st.atk = calcStat(cfg.bs[1]);
  mon.st.def = calcStat(cfg.bs[2]);
  mon.st.spa = calcStat(cfg.bs[3]);
  mon.st.spd = calcStat(cfg.bs[4]);
  mon.st.spe = calcStat(cfg.bs[5]);
};

export const getCanonicalSpeciesId = (id: number): number =>
  CANONICAL_SPECIES_ID[id] ?? id;

export const getPartySpeciesIdSet = (team: Pokemon[]): Set<number> => {
  const owned = new Set<number>();
  for (const m of team) {
    owned.add(m.id);
    owned.add(getCanonicalSpeciesId(m.id));
    if (m.fusedPartner) {
      owned.add(m.fusedPartner.id);
      owned.add(getCanonicalSpeciesId(m.fusedPartner.id));
    }
  }
  return owned;
};

export const isRuinousMon = (mon: Pokemon | null | undefined): boolean =>
  Boolean(mon && (RUINOUS_QUARTET_IDS as readonly number[]).includes(getCanonicalSpeciesId(mon.id)));

export const hasAllRuinousQuartet = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return RUINOUS_QUARTET_IDS.every((id) => owned.has(id));
};

export const syncRuinousPartyBonus = (team: Pokemon[]): boolean => {
  const complete = hasAllRuinousQuartet(team);
  let activatedNow = false;
  for (const mon of team) {
    if (!isRuinousMon(mon)) {
      if (mon.ruinousHpBoosted) {
        mon.maxHp = Math.max(1, mon.maxHp - 50);
        mon.hp = Math.min(mon.maxHp, mon.hp);
        mon.ruinousHpBoosted = false;
      }
      continue;
    }
    if (complete && !mon.ruinousHpBoosted) {
      mon.maxHp += 50;
      if (mon.hp > 0) mon.hp += 50;
      mon.ruinousHpBoosted = true;
      activatedNow = true;
    } else if (!complete && mon.ruinousHpBoosted) {
      mon.maxHp = Math.max(1, mon.maxHp - 50);
      mon.hp = Math.min(mon.maxHp, mon.hp);
      mon.ruinousHpBoosted = false;
    }
  }
  return activatedNow;
};

export const hasFullRegiParty = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return owned.has(REGIGIGAS_ID) && REGI_ASSIST_IDS.every((id) => owned.has(id));
};

export const isRegiSynergyMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return cid === REGIGIGAS_ID || REGI_SERIES_IDS.has(cid);
};

export const isLegendaryBird = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (BIRD_TRIO_IDS as readonly number[]).includes(cid);
};

export const hasAllLegendaryBirds = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return BIRD_TRIO_IDS.every((id) => owned.has(id));
};

export const MEW_SYNERGY_IDS = [144, 145, 146, 150] as const;

export const hasMewSuperEffectiveSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return MEW_SYNERGY_IDS.every((id) => owned.has(id));
};

export const hasXerneasYveltalSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return owned.has(716) && owned.has(717);
};

export const ZACIAN_ID = 888;
export const ZAMAZENTA_ID = 889;
export const ETERNATUS_ID = 890;
export const ETERNAMAX_ID = 10190;

export const hasZacianZamazentaSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return owned.has(ZACIAN_ID) && owned.has(ZAMAZENTA_ID);
};

export const isEternatusMon = (mon: Pokemon | null | undefined): boolean =>
  Boolean(mon && getCanonicalSpeciesId(mon.id) === ETERNATUS_ID);

export const applyEternamaxTransform = (mon: Pokemon): boolean => {
  if (mon.emax) return false;
  mon.emax = true;
  mon.id = ETERNAMAX_ID;
  mon.sd = 'eternatus-eternamax';
  mon.nm = '무한다이맥스 무한다이노';
  mon.formLabel = '무한다이맥스 · 무한다이포켓몬';
  mon.sc = 1.68;
  mon.dm = 'dot-f';
  const hpBoost = calcHp(255) - calcHp(140);
  mon.maxHp += hpBoost;
  if (mon.hp > 0) mon.hp += hpBoost;
  mon.st.atk = calcStat(115);
  mon.st.def = calcStat(250);
  mon.st.spa = calcStat(165);
  mon.st.spd = calcStat(250);
  mon.st.spe = calcStat(130);
  const dcIdx = mon.mv.findIndex((mv) => mv.name === '다이맥스포');
  if (dcIdx >= 0) {
    mon.mv[dcIdx] = { ...MOVES.eternabeam, cp: MOVES.eternabeam.pp };
  } else {
    mon.mv = [{ ...MOVES.eternabeam, cp: MOVES.eternabeam.pp }, ...mon.mv.slice(1)];
  }
  return true;
};

export const applyHeroCrownedTransform = (mon: Pokemon): boolean => {
  if (!mon.heroForm || mon.heroTransformed) return false;
  mon.heroTransformed = true;
  if (mon.heroForm === 'ZACIAN') {
    mon.id = 10188;
    mon.sd = 'zacian-crowned';
    mon.nm = '자시안(검왕)';
    mon.tp = ['페어리', '강철'];
    mon.ot = ['페어리', '강철'];
    mon.sc = 1.53;
    mon.st.atk = calcStat(150);
    mon.st.spe = calcStat(148);
  } else {
    mon.id = 10189;
    mon.sd = 'zamazenta-crowned';
    mon.nm = '자마젠타(방패왕)';
    mon.tp = ['격투', '강철'];
    mon.ot = ['격투', '강철'];
    mon.sc = 1.53;
    mon.st.def = calcStat(140);
    mon.st.spd = calcStat(140);
    mon.st.spe = calcStat(128);
  }
  return true;
};

export const WISH_SEA_FOREST_IDS = [385, 490, 251] as const;

export const isWishSeaForestMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (WISH_SEA_FOREST_IDS as readonly number[]).includes(cid);
};

export const hasWishSeaForestSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return WISH_SEA_FOREST_IDS.every((id) => owned.has(id));
};

export const WEATHER_TRIO_IDS = [382, 383, 384] as const;

export const isWeatherTrioMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (WEATHER_TRIO_IDS as readonly number[]).includes(cid);
};

export const hasWeatherTrioSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return WEATHER_TRIO_IDS.every((id) => owned.has(id));
};

export const CRESSELIA_ID = 488;
export const DARKRAI_ID = 491;

export const isCresseliaMon = (mon: Pokemon | null | undefined): boolean =>
  Boolean(mon && getCanonicalSpeciesId(mon.id) === CRESSELIA_ID);

export const isDarkraiMon = (mon: Pokemon | null | undefined): boolean =>
  Boolean(mon && getCanonicalSpeciesId(mon.id) === DARKRAI_ID);

export const isDarkraiCresseliaMon = (mon: Pokemon | null | undefined): boolean =>
  isCresseliaMon(mon) || isDarkraiMon(mon);

export const hasDarkraiCresseliaSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return owned.has(CRESSELIA_ID) && owned.has(DARKRAI_ID);
};

export const JOHTO_BEAST_IDS = [243, 244, 245] as const;
export const JOHTO_TOWER_GUARDIAN_IDS = [249, 250] as const;

export const isJohtoBeastMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (JOHTO_BEAST_IDS as readonly number[]).includes(cid);
};

export const hasAllJohtoBeasts = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return JOHTO_BEAST_IDS.every((id) => owned.has(id));
};

export const hasJohtoTowerSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return (
    JOHTO_BEAST_IDS.every((id) => owned.has(id)) &&
    owned.has(249) &&
    owned.has(250)
  );
};

export const createKeldeo = (): Pokemon =>
  mk(647, 'keldeo', '케르디오', ['물', '격투'], [91, 72, 90, 129, 90, 108], ['secretsword', 'hpump', 'ib', 'cm'], '🦄', {
    formLabel: '환상 · 테라스탈 가능',
    gk: 'TERA',
    tt: '물',
    sc: 1.08,
    dm: 'dot-n',
  });

export const isSwordsOfJusticeMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (SWORDS_OF_JUSTICE_IDS as readonly number[]).includes(cid) || cid === KELDEO_ID;
};

export const hasSwordsOfJusticeSynergy = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  return SWORDS_OF_JUSTICE_IDS.every((id) => owned.has(id));
};

export const FORCES_INCARNATE_IDS = [641, 642, 645] as const;
export const FORCES_THERIAN_IDS = [10019, 10020, 10021, 10249] as const;
export const FORCES_CANONICAL_IDS = [641, 642, 645, 905] as const;

export const createEnamorusTherian = (): Pokemon =>
  mk(
    10249,
    'enamorus-therian',
    '러브로스',
    ['페어리', '비행'],
    [74, 115, 110, 135, 100, 46],
    ['moonblast', 'hr', 'ep', 'cm'],
    '🩷',
    {
      formLabel: '영물폼',
      gk: 'TERA',
      tt: '페어리',
      sc: 1.4,
      dm: 'dot-f',
    }
  );

export const isForcesOfNatureMon = (mon: Pokemon | null | undefined): boolean => {
  if (!mon) return false;
  const cid = getCanonicalSpeciesId(mon.id);
  return (FORCES_CANONICAL_IDS as readonly number[]).includes(cid);
};

export const hasAllTherianForcesSynergy = (team: Pokemon[]): boolean => {
  const ids = new Set(team.map((m) => m.id));
  return FORCES_THERIAN_IDS.every((id) => ids.has(id));
};

export const hasForcesIncarnateTrio = (team: Pokemon[]): boolean => {
  const owned = getPartySpeciesIdSet(team);
  const hasTrio = FORCES_INCARNATE_IDS.every((id) => owned.has(id));
  if (!hasTrio) return false;
  return !hasAllTherianForcesSynergy(team);
};

export const transformForceMonToTherian = (mon: Pokemon): Pokemon => {
  const cid = getCanonicalSpeciesId(mon.id);
  const therianId =
    cid === 641 ? 10019 : cid === 642 ? 10020 : cid === 645 ? 10021 : null;
  if (!therianId) return mon;
  const next = LOW_LEGENDARY_FACTORIES[therianId]();
  if (mon.shiny) next.shiny = true;
  return next;
};

export const createMew = (): Pokemon =>
  mk(
    MEW_ID,
    'mew',
    '뮤',
    ['에스퍼'],
    [100, 100, 100, 100, 100, 100],
    ['psystrike', 'rec', 'tbolt', 'cm'],
    '✨',
    {
      formLabel: '환상 · 테라스탈 가능',
      gk: 'TERA',
      tt: '에스퍼',
      sc: 0.98,
      dm: 'dot-f',
    }
  );

export const createMewCompanion = (partner?: Pokemon): Pokemon => {
  const mew = mk(
    MEW_ID,
    'mew',
    '뮤',
    ['에스퍼'],
    [100, 100, 100, 100, 100, 100],
    ['psystrike', 'rec', 'tbolt', 'cm'],
    '✨',
    {
      formLabel: '전설의 새 동행',
      sc: 0.92,
      dm: 'dot-f',
    }
  );
  if (partner) {
    mew.stg = { ...partner.stg };
  }
  return mew;
};

export const getRegiAssistStabMove = (regi: Pokemon): Move => {
  const cid = getCanonicalSpeciesId(regi.id);
  const preferredKey =
    cid === 377
      ? 'se'
      : cid === 378
        ? 'ib'
        : cid === 379
          ? 'ih'
          : cid === 894
            ? 'thundercage'
            : 'dragonenergy';
  const base =
    MOVES[preferredKey] ??
    regi.mv.find((mv) => mv.cat !== '변화' && regi.tp.includes(mv.type)) ??
    regi.mv[0];
  return { ...base, cp: base.pp };
};

const LOW_LEGENDARY_GROUP_MEMBERS: Record<number, number[]> = {
  1: [1001, 1002, 1003, 1004],
  2: [641, 645, 642],
  3: [144, 146, 145],
  4: [377, 378, 379],
  5: [895, 894],
  6: [892, 10191],
  7: [385, 490, 251],
  8: [243, 244, 245],
  9: [638, 639, 640],
};

export const SYNERGY_SPECIES_BUCKETS: ReadonlyArray<readonly number[]> = [
  [486, 377, 378, 379, 894, 895],
  [144, 145, 146, 150, 151],
  [1001, 1002, 1003, 1004],
  [716, 717],
  [380, 381],
  [646, 643, 644],
  [483, 484, 487, 493],
  [888, 889],
  [385, 490, 251],
  [641, 642, 645, 905],
  [382, 383, 384],
  [488, 491],
  [243, 244, 245, 249, 250],
  [638, 639, 640, 647],
];

const hasSynergyBiasForGroup = (
  memberIds: readonly number[],
  owned: Set<number>
): boolean =>
  SYNERGY_SPECIES_BUCKETS.some(
    (bucket) =>
      bucket.some((id) => owned.has(id)) &&
      memberIds.some((rawId) => {
        const cid = getCanonicalSpeciesId(rawId);
        return bucket.includes(cid) && !owned.has(cid);
      })
  );

const pickWeightedLegendaryGroupId = (
  poolIds: number[],
  groupMembersMap: Record<number, number[]>,
  owned: Set<number>
): number => {
  if (poolIds.length <= 1) return poolIds[0];
  const weights = poolIds.map((gid) =>
    hasSynergyBiasForGroup(groupMembersMap[gid] ?? [], owned) ? 2 : 1
  );
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let roll = pickRandomIndex(totalWeight);
  for (let i = 0; i < poolIds.length; i++) {
    roll -= weights[i];
    if (roll < 0) return poolIds[i];
  }
  return poolIds[0];
};

export const getSynergyActiveSpeciesIds = (team: Pokemon[]): Set<number> => {
  const owned = getPartySpeciesIdSet(team);
  const boostedIds = new Set<number>();
  const addAll = (ids: readonly number[]) => {
    for (const id of ids) boostedIds.add(id);
  };

  if (hasFullRegiParty(team)) {
    addAll([486, 377, 378, 379, 894, 895]);
  }
  if (hasAllLegendaryBirds(team)) {
    addAll([144, 145, 146, 150, 151]);
  }
  if (hasAllRuinousQuartet(team)) {
    addAll([1001, 1002, 1003, 1004]);
  }
  if (hasXerneasYveltalSynergy(team)) {
    addAll([716, 717]);
  }
  if (owned.has(380) && owned.has(381)) {
    addAll([380, 381]);
  }
  if (
    owned.has(646) &&
    (owned.has(643) ||
      owned.has(644) ||
      team.some((m) => getCanonicalSpeciesId(m.id) === 646 && Boolean(m.kyuremForm)))
  ) {
    addAll([646, 643, 644]);
  }
  if (
    ([483, 484, 487].filter((id) => owned.has(id)).length >= 2 && owned.has(493)) ||
    team.filter((m) => [10245, 10246, 10007].includes(m.id)).length >= 2
  ) {
    addAll([483, 484, 487, 493]);
  }
  if (hasZacianZamazentaSynergy(team)) {
    addAll([888, 889, ETERNATUS_ID]);
  }
  if (hasWishSeaForestSynergy(team)) {
    addAll([385, 490, 251]);
  }
  if (hasAllTherianForcesSynergy(team)) {
    addAll([641, 642, 645, 905]);
  }
  if (hasWeatherTrioSynergy(team)) {
    addAll([382, 383, 384]);
  }
  if (hasDarkraiCresseliaSynergy(team)) {
    addAll([CRESSELIA_ID, DARKRAI_ID]);
  }
  if (hasAllJohtoBeasts(team)) {
    addAll([243, 244, 245, 249, 250]);
  }
  if (hasSwordsOfJusticeSynergy(team)) {
    addAll([638, 639, 640, 647]);
  }
  return boostedIds;
};

export const syncLegendarySynergyHpBonus = (team: Pokemon[]): boolean => {
  const activeIds = getSynergyActiveSpeciesIds(team);
  let activatedNow = false;
  for (const mon of team) {
    const cid = getCanonicalSpeciesId(mon.id);
    if (activeIds.has(cid) && !mon.synergyHpBoosted) {
      mon.maxHp += 30;
      if (mon.hp > 0) mon.hp += 30;
      mon.synergyHpBoosted = true;
      activatedNow = true;
    }
  }
  return activatedNow;
};

// Legendary Pools (Green / Red / Korrina / Cynthia / Steven / Kukui)
export const createRandomLegendaryGroup = (
  excludeIds: number[] = [],
  partyTeam: Pokemon[] = []
): LegendaryGroup => {
  const owned = getPartySpeciesIdSet(partyTeam);
  const allIds = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const validIds = allIds.filter((gid) =>
    LOW_LEGENDARY_GROUP_MEMBERS[gid].some((id) => !owned.has(getCanonicalSpeciesId(id)))
  );
  const unexcluded = validIds.filter((gid) => !excludeIds.includes(gid));
  const poolIds = unexcluded.length > 0 ? unexcluded : validIds.length > 0 ? validIds : allIds;
  const chosenId = pickWeightedLegendaryGroupId(poolIds, LOW_LEGENDARY_GROUP_MEMBERS, owned);
  if (chosenId === 1) {
    return {
      id: 1,
      title: '팔데아 재앙의 사흉수',
      subtitle: '총지엔 · 파오젠 · 딩루 · 위유이 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[1001]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1002]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1003]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[1004]()),
      ],
    };
  }
  if (chosenId === 2) {
    return {
      id: 2,
      title: '하나지방 바람·대지·번개의 화신 (화신폼)',
      subtitle: '토네로스 · 랜드로스 · 볼트로스 (화신폼 · 3마리 모이면 러브로스 각성!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[641]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[645]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[642]()),
      ],
    };
  }
  if (chosenId === 3) {
    return {
      id: 3,
      title: '관동지방 전설의 새 트리오',
      subtitle: '프리져 · 파이어 · 썬더 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[144]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[146]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[145]()),
      ],
    };
  }
  if (chosenId === 4) {
    return {
      id: 4,
      title: '호연지방 태고의 삼거인',
      subtitle: '레지락 · 레지아이스 · 레지스틸 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[377]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[378]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[379]()),
      ],
    };
  }
  if (chosenId === 5) {
    return {
      id: 5,
      title: '가라르 왕관설원의 새로운 거인',
      subtitle: '레지드라고 · 레지에레키 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[895]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[894]()),
      ],
    };
  }
  if (chosenId === 6) {
    return {
      id: 6,
      title: '가라르 갑옷섬 무술의 전설 (우라오스)',
      subtitle: '우라오스 일격의 태세 · 우라오스 연격의 태세 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[892]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[10191]()),
      ],
    };
  }
  if (chosenId === 7) {
    return {
      id: 7,
      title: '시공과 별·바다의 환상 (지라치 · 마나피 · 세레비)',
      subtitle: '지라치(하늘의은총) · 마나피(반딧불) · 세레비 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[385]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[490]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[251]()),
      ],
    };
  }
  if (chosenId === 8) {
    return {
      id: 8,
      title: '성도지방 불탄탑의 삼신수 (라이코 · 엔테이 · 스이쿤)',
      subtitle: '라이코 · 엔테이 · 스이쿤 (3마리 모이면 칠색조·루기아 강림!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(LOW_LEGENDARY_FACTORIES[243]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[244]()),
        rollShiny(LOW_LEGENDARY_FACTORIES[245]()),
      ],
    };
  }
  return {
    id: 9,
    title: '하나지방 성검사 트리오 (코바르온 · 테라키온 · 비리디온)',
    subtitle: '코바르온 · 테라키온 · 비리디온 (3마리 모이면 케르디오 강림!) 중 1마리를 영입할 수 있습니다.',
    mons: [
      rollShiny(LOW_LEGENDARY_FACTORIES[638]()),
      rollShiny(LOW_LEGENDARY_FACTORIES[639]()),
      rollShiny(LOW_LEGENDARY_FACTORIES[640]()),
    ],
  };
};

// High-Tier Legendary Pools (After Cynthia & After N)
export const HIGH_LEGENDARY_FACTORIES: Record<number, () => Pokemon> = {
  // Group 1: 칼로스 전설 (제르네아스 · 이벨타르 · 지가르데 50%)
  716: () =>
    mk(716, 'xerneas', '제르네아스', ['페어리'], [126, 131, 95, 131, 98, 99], ['geomancy', 'moonblast', 'fbl', 'tbolt'], '🦌', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '페어리',
      sc: 1.46,
      dm: 'dot-n',
    }),
  717: () =>
    mk(717, 'yveltal', '이벨타르', ['악', '비행'], [126, 131, 95, 131, 98, 99], ['oblivionwing', 'dp', 'hw', 'suckerpunch'], '🦅', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.48,
      dm: 'dot-f',
    }),
  718: () =>
    mk(718, 'zygarde', '지가르데', ['드래곤', '땅'], [108, 100, 121, 81, 95, 95], ['thousandarrows', 'coreenforcer', 'es', 'dd'], '🧬', {
      formLabel: '특성 스웜체인지 (HP 50%↓ 변신)',
      swarmChange: true,
      sc: 1.43,
      dm: 'dot-h',
    }),
  10120: () => HIGH_LEGENDARY_FACTORIES[718](),

  // Group 2: 가라르 영웅 (자시안 · 자마젠타 - 1킬 후 검왕/방패왕 변신)
  888: () =>
    mk(888, 'zacian', '자시안', ['페어리'], [92, 120, 115, 80, 115, 138], ['behemothblade', 'playrough', 'cc', 'sd'], '⚔️', {
      formLabel: '1킬 후 검왕 변신',
      heroForm: 'ZACIAN',
      sc: 1.4,
      dm: 'dot-n',
    }),
  10188: () => HIGH_LEGENDARY_FACTORIES[888](),
  889: () =>
    mk(889, 'zamazenta', '자마젠타', ['격투'], [92, 120, 115, 80, 115, 138], ['behemothbash', 'irondefense', 'bodypress', 'cc'], '🛡️', {
      formLabel: '1킬 후 방패왕 변신',
      heroForm: 'ZAMAZENTA',
      sc: 1.4,
      dm: 'dot-h',
    }),
  10189: () => HIGH_LEGENDARY_FACTORIES[889](),

  // Group 3: 호연 초고대 전설 (가이오가 · 그란돈 · 레쿠쟈)
  382: () =>
    mk(382, 'kyogre', '가이오가', ['물'], [100, 100, 90, 150, 140, 90], ['originpulse', 'thnd', 'ib', 'cm'], '🐳', {
      formLabel: '원시회귀 가능',
      gk: 'PKYOGRE',
      sc: 1.48,
      dm: 'dot-f',
    }),
  10077: () => HIGH_LEGENDARY_FACTORIES[382](),
  383: () =>
    mk(383, 'groudon', '그란돈', ['땅'], [100, 150, 140, 100, 90, 90], ['precipiceblades', 'fb', 'se', 'sd'], '🌋', {
      formLabel: '원시회귀 가능',
      gk: 'PGROUDON',
      sc: 1.51,
      dm: 'dot-h',
    }),
  10078: () => HIGH_LEGENDARY_FACTORIES[383](),
  384: () =>
    mk(384, 'rayquaza', '레쿠쟈', ['드래곤', '비행'], [105, 150, 90, 150, 90, 95], ['dragonascent', 'dd', 'eq', 'es'], '🐉', {
      formLabel: '메가진화 가능',
      gk: 'MRAY',
      sc: 1.51,
      dm: 'dot-f',
    }),
  10079: () => HIGH_LEGENDARY_FACTORIES[384](),

  // Group 4: 라티아스 · 라티오스 (전용기 공명 메가진화)
  380: () =>
    mk(380, 'latias', '라티아스', ['드래곤', '에스퍼'], [80, 80, 90, 110, 130, 110], ['mistball', 'drp', 'cm', 'rec'], '💖', {
      formLabel: '전용기 3회 공명 메가진화',
      gk: 0,
      sc: 1.35,
      dm: 'dot-f',
    }),
  10062: () => HIGH_LEGENDARY_FACTORIES[380](),
  381: () =>
    mk(381, 'latios', '라티오스', ['드래곤', '에스퍼'], [80, 90, 80, 130, 110, 110], ['lusterpurge', 'dracometeor', 'au', 'rec'], '💙', {
      formLabel: '전용기 3회 공명 메가진화',
      gk: 0,
      sc: 1.38,
      dm: 'dot-f',
    }),
  10063: () => HIGH_LEGENDARY_FACTORIES[381](),

  // Group 5: 신오지방 시공의 전설 (펄기아 · 디아루가 · 기라티나 - 테라스탈)
  484: () =>
    mk(484, 'palkia', '펄기아', ['물', '드래곤'], [90, 120, 100, 150, 120, 100], ['spacialrend', 'hpump', 'tbolt', 'fl'], '🌊', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '물',
      sc: 1.46,
      dm: 'dot-n',
    }),
  483: () =>
    mk(483, 'dialga', '디아루가', ['강철', '드래곤'], [100, 120, 120, 150, 100, 90], ['roaroftime', 'fcan', 'ep', 'fl'], '⏳', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '강철',
      sc: 1.46,
      dm: 'dot-h',
    }),
  487: () =>
    mk(487, 'giratina', '기라티나', ['고스트', '드래곤'], [150, 100, 120, 100, 120, 90], ['hex', 'drp', 'wow', 'cm'], '👁️', {
      formLabel: '어나더폼',
      gk: 'TERA',
      tt: '고스트',
      sc: 1.48,
      dm: 'dot-h',
    }),

  // Group 6: 신오 거인과 화산·초승달의 전설 (레지기가스 · 히드런 · 크레세리아)
  486: () =>
    mk(486, 'regigigas', '레지기가스', ['노말'], [110, 160, 110, 80, 110, 100], ['crushgrip', 'eq', 'knockoff', 'icepunch'], '🗿', {
      formLabel: '슬로스타트 해제 · 테라스탈 가능',
      gk: 'TERA',
      tt: '노말',
      sc: 1.5,
      dm: 'dot-h',
      bonusHp: 54,
    }),
  485: () =>
    mk(485, 'heatran', '히드런', ['불꽃', '강철'], [91, 90, 106, 130, 106, 77], ['magmastorm', 'fcan', 'ep', 'stealthrock'], '🌋', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.38,
      dm: 'dot-h',
    }),
  488: () =>
    mk(488, 'cresselia', '크레세리아', ['에스퍼'], [120, 70, 120, 75, 130, 85], ['psy', 'moonblast', 'lunarblessing', 'cm'], '🌙', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '에스퍼',
      sc: 1.42,
      dm: 'dot-f',
    }),

  // Group 7: 하나지방 진실·이상·경계의 전설 (레시라무 · 제크로무 · 큐레무)
  643: () =>
    mk(643, 'reshiram', '레시라무', ['드래곤', '불꽃'], [100, 120, 100, 150, 120, 90], ['ffl', 'dracometeor', 'ep', 'roost'], '🔥', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.51,
      dm: 'dot-f',
    }),
  644: () =>
    mk(644, 'zekrom', '제크로무', ['드래곤', '전기'], [100, 150, 120, 120, 100, 90], ['fblt', 'ou', 'se', 'dd'], '⚡', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.51,
      dm: 'dot-f',
    }),
  646: () =>
    mk(646, 'kyurem', '큐레무', ['드래곤', '얼음'], [125, 130, 90, 130, 90, 95], ['glaciate', 'dracometeor', 'ep', 'freezedry'], '❄️', {
      formLabel: '테라스탈 · 합체 가능',
      gk: 'TERA',
      tt: '얼음',
      sc: 1.48,
      dm: 'dot-h',
    }),
  10022: () => HIGH_LEGENDARY_FACTORIES[646](),
  10023: () => HIGH_LEGENDARY_FACTORIES[646](),

  // Group 8: 신오 달과 꿈의 듀오 (크레세리아 · 다크라이)
  491: () =>
    mk(491, 'darkrai', '다크라이', ['악'], [70, 90, 90, 135, 90, 125], ['darkvoid', 'dp', 'fbl', 'np'], '🌑', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '악',
      sc: 1.38,
      dm: 'dot-f',
    }),

  // Group 9: 성도지방 바다와 무지개의 수호신 (루기아 · 칠색조)
  249: () =>
    mk(249, 'lugia', '루기아', ['에스퍼', '비행'], [106, 90, 130, 90, 154, 110], ['aeroblast', 'psy', 'roost', 'cm'], '🌊', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '비행',
      sc: 1.54,
      dm: 'dot-f',
    }),
  250: () =>
    mk(250, 'hooh', '칠색조', ['불꽃', '비행'], [106, 130, 90, 110, 154, 90], ['sacredfire', 'bravebird', 'eq', 'roost'], '🔥', {
      formLabel: '테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.54,
      dm: 'dot-f',
    }),
  // 시너지 전용(뽑기 제외) 초전설: 무한다이노
  890: () =>
    mk(890, 'eternatus', '무한다이노', ['독', '드래곤'], [140, 85, 95, 145, 95, 130], ['dynamaxcannon', 'sb', 'fl', 'rec'], '🟣', {
      formLabel: '무한다이포켓몬 · 무한다이맥스 가능',
      gk: 'EMAX',
      sc: 1.56,
      dm: 'dot-f',
    }),
  10190: () => HIGH_LEGENDARY_FACTORIES[890](),

  // Group 9: 팔데아 낙원의 고대와 미래 (코라이돈 · 미라이돈)
  1007: () =>
    mk(1007, 'koraidon', '코라이돈', ['격투', '드래곤'], [100, 135, 115, 85, 100, 135], ['collisioncourse', 'fb', 'ou', 'sd'], '🦖', {
      formLabel: '고대의 초전설 · 진홍빛고동 · 테라스탈 가능',
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.54,
      dm: 'dot-h',
    }),
  1008: () =>
    mk(1008, 'miraidon', '미라이돈', ['전기', '드래곤'], [100, 85, 100, 135, 115, 135], ['electrodrift', 'dracometeor', 'overheat', 'dg'], '⚡', {
      formLabel: '미래의 초전설 · 하드론엔진 · 테라스탈 가능',
      gk: 'TERA',
      tt: '전기',
      sc: 1.54,
      dm: 'dot-f',
    }),
};

export const createEternatus = (): Pokemon => HIGH_LEGENDARY_FACTORIES[890]();

export interface ArceusPlateInfo {
  type: PokemonType;
  plateName: string;
  spriteSlug: string;
  desc: string;
}

export const ARCEUS_PLATES: ArceusPlateInfo[] = [
  { type: '노말', plateName: '기본 (플레이트 미장착)', spriteSlug: 'arceus', desc: '태초의 창조신 기본 노말 타입' },
  { type: '불꽃', plateName: '불구슬플레이트', spriteSlug: 'arceus-fire', desc: '작열하는 불꽃을 두른 창조의 석판' },
  { type: '물', plateName: '물방울플레이트', spriteSlug: 'arceus-water', desc: '끝없는 바다의 기운이 깃든 석판' },
  { type: '풀', plateName: '초록플레이트', spriteSlug: 'arceus-grass', desc: '생명의 신록이 담긴 창조의 석판' },
  { type: '전기', plateName: '우뢰플레이트', spriteSlug: 'arceus-electric', desc: '천둥과 번개를 부르는 황금 석판' },
  { type: '얼음', plateName: '고드름플레이트', spriteSlug: 'arceus-ice', desc: '만년설의 냉기가 서린 창조의 석판' },
  { type: '격투', plateName: '주먹플레이트', spriteSlug: 'arceus-fighting', desc: '강인한 투지가 담긴 창조의 석판' },
  { type: '독', plateName: '맹독플레이트', spriteSlug: 'arceus-poison', desc: '치명적인 독안개가 감도는 석판' },
  { type: '땅', plateName: '대지플레이트', spriteSlug: 'arceus-ground', desc: '대륙을 뒤흔드는 대지의 석판' },
  { type: '비행', plateName: '푸른하늘플레이트', spriteSlug: 'arceus-flying', desc: '창공을 가르는 바람의 석판' },
  { type: '에스퍼', plateName: '이상한플레이트', spriteSlug: 'arceus-psychic', desc: '신비로운 초능력이 깃든 석판' },
  { type: '벌레', plateName: '비단벌레플레이트', spriteSlug: 'arceus-bug', desc: '숲의 생체 에너지가 담긴 석판' },
  { type: '바위', plateName: '암석플레이트', spriteSlug: 'arceus-rock', desc: '굳건한 태고의 암반이 깃든 석판' },
  { type: '고스트', plateName: '원령플레이트', spriteSlug: 'arceus-ghost', desc: '영혼의 이면과 맞닿은 석판' },
  { type: '드래곤', plateName: '용의플레이트', spriteSlug: 'arceus-dragon', desc: '용신의 초월적 힘이 담긴 석판' },
  { type: '악', plateName: '공포플레이트', spriteSlug: 'arceus-dark', desc: '칠흑의 어둠을 머금은 석판' },
  { type: '강철', plateName: '강철플레이트', spriteSlug: 'arceus-steel', desc: '강철의 견고함이 깃든 석판' },
  { type: '페어리', plateName: '정령플레이트', spriteSlug: 'arceus-fairy', desc: '신성한 별빛 요정의 힘이 담긴 석판' },
];

export const getArceusPlateInfo = (type: PokemonType): ArceusPlateInfo =>
  ARCEUS_PLATES.find((p) => p.type === type) ?? ARCEUS_PLATES[0];

export const createArceus = (): Pokemon =>
  mk(493, 'arceus', '아르세우스', ['노말'], [120, 120, 120, 120, 120, 120], ['judgment', 'es', 'eq', 'rec'], '☀️', {
    formLabel: '창조신 · 체력+150 · 멀티타입 플레이트',
    gk: 'PLATE',
    bonusHp: 150,
    sc: 1.54,
    dm: 'dot-n',
  });

export const ORIGIN_TRIO_FACTORIES: Record<number, () => Pokemon> = {
  10245: () =>
    mk(10245, 'dialga-origin', '디아루가(오리진폼)', ['강철', '드래곤'], [100, 100, 120, 150, 120, 90], ['roaroftime', 'fcan', 'ep', 'fl'], '⏳', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '강철',
      sc: 1.54,
      dm: 'dot-h',
    }),
  10246: () =>
    mk(10246, 'palkia-origin', '펄기아(오리진폼)', ['물', '드래곤'], [90, 100, 100, 150, 120, 120], ['spacialrend', 'hpump', 'tbolt', 'fl'], '🌊', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '물',
      sc: 1.54,
      dm: 'dot-n',
    }),
  10007: () =>
    mk(10007, 'giratina-origin', '기라티나(오리진폼)', ['고스트', '드래곤'], [150, 120, 100, 120, 100, 90], ['drp', 'dd', 'phantomforce', 'wow'], '👁️', {
      formLabel: '오리진폼 · 테라스탈 가능',
      gk: 'TERA',
      tt: '고스트',
      sc: 1.52,
      dm: 'dot-f',
    }),
};

export const transformToOriginForm = (mon: Pokemon): Pokemon => {
  const canonical = getCanonicalSpeciesId(mon.id);
  const originId =
    canonical === 483 ? 10245 : canonical === 484 ? 10246 : canonical === 487 ? 10007 : null;
  if (!originId) return mon;
  const originMon = ORIGIN_TRIO_FACTORIES[originId]();
  if (mon.shiny) originMon.shiny = true;
  return originMon;
};

export const CREATION_TRIO_IDS = [483, 484, 487] as const;

const HIGH_LEGENDARY_GROUP_MEMBERS: Record<number, number[]> = {
  1: [716, 717, 718],
  2: [888, 889],
  3: [382, 383, 384],
  4: [380, 381],
  5: [484, 483, 487],
  6: [486, 485],
  7: [643, 644, 646],
  8: [488, 491],
  9: [1007, 1008],
};

export const createHighLegendaryGroup = (
  excludeIds: number[] = [],
  partyTeam: Pokemon[] = []
): LegendaryGroup => {
  const owned = getPartySpeciesIdSet(partyTeam);
  const allIds = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const validIds = allIds.filter((gid) =>
    HIGH_LEGENDARY_GROUP_MEMBERS[gid].some((id) => !owned.has(getCanonicalSpeciesId(id)))
  );
  const unexcluded = validIds.filter((gid) => !excludeIds.includes(gid));
  const poolIds = unexcluded.length > 0 ? unexcluded : validIds.length > 0 ? validIds : allIds;
  const chosenId = pickWeightedLegendaryGroupId(poolIds, HIGH_LEGENDARY_GROUP_MEMBERS, owned);
  if (chosenId === 1) {
    return {
      id: 1,
      title: '칼로스 생과 사·질서의 전설',
      subtitle: '제르네아스 · 이벨타르(테라스탈) · 지가르데(특성 스웜체인지) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[716]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[717]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[718]()),
      ],
    };
  }
  if (chosenId === 2) {
    return {
      id: 2,
      title: '가라르 전설의 영웅 듀오',
      subtitle: '자시안 · 자마젠타 (배틀 중 1킬 달성 시 검왕·방패왕으로 변신!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[888]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[889]()),
      ],
    };
  }
  if (chosenId === 3) {
    return {
      id: 3,
      title: '호연 초고대의 삼신',
      subtitle: '가이오가 · 그란돈(원시회귀) · 레쿠쟈(메가진화) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[382]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[383]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[384]()),
      ],
    };
  }
  if (chosenId === 4) {
    return {
      id: 4,
      title: '호연 무한의 남매 포켓몬',
      subtitle: '라티아스 · 라티오스 (전용기 3회 공명 시 메가진화) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[380]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[381]()),
      ],
    };
  }
  if (chosenId === 5) {
    return {
      id: 5,
      title: '신오지방 시공의 전설 (어나더폼)',
      subtitle: '펄기아 · 디아루가 · 기라티나 (테라스탈 기믹) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[484]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[483]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[487]()),
      ],
    };
  }
  if (chosenId === 6) {
    return {
      id: 6,
      title: '신오 대지의 거인과 화산의 전설',
      subtitle: '레지기가스(슬로스타트 해제) · 히드런 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[486]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[485]()),
      ],
    };
  }
  if (chosenId === 7) {
    return {
      id: 7,
      title: '하나지방 진실과 이상·경계의 전설',
      subtitle: '레시라무 · 제크로무 · 큐레무 (유전자쐐기 합체 시 화이트/블랙 큐레무!) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[643]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[644]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[646]()),
      ],
    };
  }
  if (chosenId === 8) {
    return {
      id: 8,
      title: '신오 만월과 신월·악몽의 전설 (크레세리아 · 다크라이)',
      subtitle: '크레세리아(초승달의기도) · 다크라이(다크홀) 중 1마리를 영입할 수 있습니다.',
      mons: [
        rollShiny(HIGH_LEGENDARY_FACTORIES[488]()),
        rollShiny(HIGH_LEGENDARY_FACTORIES[491]()),
      ],
    };
  }
  return {
    id: 9,
    title: '팔데아 낙원의 고대와 미래 (코라이돈 · 미라이돈)',
    subtitle: '코라이돈(액셀브레이크 · 진홍빛고동) · 미라이돈(이라이트닝 · 하드론엔진) 중 1마리를 영입할 수 있습니다.',
    mons: [
      rollShiny(HIGH_LEGENDARY_FACTORIES[1007]()),
      rollShiny(HIGH_LEGENDARY_FACTORIES[1008]()),
    ],
  };
};

export const STARTER_NEW_FACTORIES: Record<number, () => Pokemon> = {
  730: () =>
    mk(730, 'primarina', '누리레느', ['물', '페어리'], [80, 74, 74, 126, 116, 60], ['sparklingaria', 'moonblast', 'hypervoice', 'surf'], '🧜‍♀️', {
      gk: 'TERA',
      tt: '페어리',
      sc: 1.06,
      dm: 'dot-f',
    }),
  911: () =>
    mk(911, 'skeledirge', '라우드본', ['불꽃', '고스트'], [104, 75, 100, 110, 75, 66], ['torchsong', 'shb', 'fl', 'rec'], '🐊', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.12,
      dm: 'dot-h',
    }),
  547: () =>
    mk(547, 'whimsicott', '엘풍', ['풀', '페어리'], [60, 67, 85, 77, 75, 116], ['moonblast', 'eb', 'ls', 'twave'], '🐑', {
      gk: 'TERA',
      tt: '풀',
      sc: 0.92,
      dm: 'dot-f',
    }),
  428: () =>
    mk(428, 'lopunny', '이어롭', ['노말'], [65, 76, 84, 54, 96, 105], ['returnmove', 'highjumpkick', 'fakeout', 'icepunch'], '🐰', {
      gk: 'MLOP',
      sc: 1.02,
      dm: 'dot-n',
    }),
  450: () =>
    mk(450, 'hippowdon', '하마돈', ['땅'], [108, 112, 118, 68, 72, 47], ['eq', 'se', 'stealthrock', 'rec'], '🦛', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.12,
      dm: 'dot-h',
    }),
  681: () =>
    mk(681, 'aegislash', '킬가르도', ['강철', '고스트'], [60, 50, 140, 50, 140, 60], ['fcan', 'shb', 'kingsshield', 'sacredsword'], '⚔️', {
      gk: 'TERA',
      tt: '고스트',
      sc: 1.0,
      dm: 'dot-f',
    }),
  257: () =>
    mk(257, 'blaziken', '번치코', ['불꽃', '격투'], [80, 120, 70, 110, 70, 80], ['blazekick', 'cc', 'sd', 'protect'], '🐓', {
      gk: 'MBLAZ',
      sc: 1.08,
      dm: 'dot-n',
    }),
  748: () =>
    mk(748, 'toxapex', '더시마사리', ['독', '물'], [50, 63, 152, 53, 142, 35], ['sc', 'tox', 'rec', 'banefulbunker'], '🪸', {
      gk: 'TERA',
      tt: '물',
      sc: 0.96,
      dm: 'dot-h',
    }),
};

// Famous Gen 1-8 Pokémon + 7 Normal Mega Evolutions
export const FAMOUS_GEN_MON_FACTORIES: Record<number, () => Pokemon> = {
  // 7 Normal Pokémon with Mega Evolution
  248: () =>
    mk(248, 'tyranitar', '마기라스', ['바위', '악'], [100, 134, 110, 95, 100, 61], ['cn', 'se', 'eq', 'dd'], '🦖', {
      gk: 'MTY',
      sc: 1.12,
      dm: 'dot-h',
    }),
  376: () =>
    mk(376, 'metagross', '메타그로스', ['강철', '에스퍼'], [80, 135, 130, 95, 90, 70], ['meteormash', 'zh', 'eq', 'bulletpunch'], '🦾', {
      gk: 'MMETA',
      sc: 1.14,
      dm: 'dot-f',
    }),
  94: () =>
    mk(94, 'gengar', '팬텀', ['고스트', '독'], [60, 65, 60, 130, 75, 110], ['shb', 'sb', 'fbl', 'wow'], '👻', {
      gk: 'MGENG',
      sc: 1.02,
      dm: 'dot-f',
    }),
  448: () =>
    mk(448, 'lucario', '루카리오', ['격투', '강철'], [70, 110, 70, 115, 70, 90], ['cc', 'au', 'bulletpunch', 'sd'], '🐺', {
      gk: 'MLUC',
      sc: 1.02,
      dm: 'dot-n',
    }),
  282: () =>
    mk(282, 'gardevoir', '가디안', ['에스퍼', '페어리'], [68, 65, 65, 125, 115, 80], ['hypervoice', 'moonblast', 'psy', 'cm'], '👗', {
      gk: 'MGARD',
      sc: 1.04,
      dm: 'dot-f',
    }),
  445: () =>
    mk(445, 'garchomp', '한카리아스', ['드래곤', '땅'], [108, 130, 95, 80, 85, 102], ['dc', 'eq', 'ih', 'sd'], '🦈', {
      gk: 'MGARCH',
      sc: 1.14,
      dm: 'dot-n',
    }),

  // Gen 1 Classics
  34: () =>
    mk(34, 'nidoking', '니드킹', ['독', '땅'], [81, 102, 77, 85, 75, 85], ['ep', 'sb', 'ib', 'tbolt'], '🦏', {
      gk: 'TERA',
      tt: '독',
      sc: 1.08,
      dm: 'dot-n',
    }),
  68: () =>
    mk(68, 'machamp', '괴력몬', ['격투'], [90, 130, 80, 65, 85, 55], ['cc', 'rockslide', 'icepunch', 'bulletpunch'], '💪', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.08,
      dm: 'dot-h',
    }),
  121: () =>
    mk(121, 'starmie', '아쿠스타', ['물', '에스퍼'], [60, 75, 85, 100, 85, 115], ['hpump', 'psy', 'ib', 'tbolt'], '⭐', {
      gk: 'TERA',
      tt: '에스퍼',
      sc: 1.0,
      dm: 'dot-f',
    }),
  130: () =>
    mk(130, 'gyarados', '갸라도스', ['물', '비행'], [95, 125, 79, 60, 100, 81], ['wf', 'eq', 'cn', 'dd'], '🐉', {
      gk: 'TERA',
      tt: '물',
      sc: 1.12,
      dm: 'dot-f',
    }),
  135: () =>
    mk(135, 'jolteon', '쥬피썬더', ['전기'], [65, 65, 60, 110, 95, 130], ['tbolt', 'shb', 'twave', 'qa'], '⚡', {
      gk: 'TERA',
      tt: '전기',
      sc: 0.96,
      dm: 'dot-n',
    }),
  142: () =>
    mk(142, 'aerodactyl', '프테라', ['바위', '비행'], [80, 105, 65, 60, 75, 130], ['rockslide', 'eq', 'aerialace', 'stealthrock'], '🦖', {
      gk: 'TERA',
      tt: '바위',
      sc: 1.1,
      dm: 'dot-f',
    }),

  // Gen 2 Classics
  181: () =>
    mk(181, 'ampharos', '전룡', ['전기'], [90, 75, 85, 115, 90, 55], ['tbolt', 'drp', 'fbl', 'twave'], '💡', {
      gk: 'TERA',
      tt: '전기',
      sc: 1.04,
      dm: 'dot-n',
    }),
  184: () =>
    mk(184, 'azumarill', '마릴리', ['물', '페어리'], [100, 50, 80, 60, 80, 50], ['playrough', 'ab', 'aj', 'bulkup'], '💧', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.95,
      dm: 'dot-n',
    }),
  196: () =>
    mk(196, 'espeon', '에브이', ['에스퍼'], [65, 65, 60, 130, 95, 110], ['psy', 'dg', 'shb', 'cm'], '🔮', {
      gk: 'TERA',
      tt: '에스퍼',
      sc: 0.96,
      dm: 'dot-n',
    }),
  197: () =>
    mk(197, 'umbreon', '블래키', ['악'], [95, 65, 110, 60, 130, 65], ['dp', 'tox', 'protect', 'rec'], '🌙', {
      gk: 'TERA',
      tt: '독',
      sc: 0.96,
      dm: 'dot-n',
    }),
  212: () =>
    mk(212, 'scizor', '핫삼', ['벌레', '강철'], [70, 130, 100, 55, 80, 65], ['bulletpunch', 'knockoff', 'cc', 'sd'], '🦞', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.05,
      dm: 'dot-n',
    }),
  214: () =>
    mk(214, 'heracross', '헤라크로스', ['벌레', '격투'], [80, 125, 75, 40, 95, 85], ['mh2', 'cc', 'knockoff', 'sd'], '🪲', {
      gk: 'TERA',
      tt: '벌레',
      sc: 1.04,
      dm: 'dot-n',
    }),
  230: () =>
    mk(230, 'kingdra', '킹드라', ['물', '드래곤'], [75, 95, 95, 95, 95, 85], ['hpump', 'dracometeor', 'ib', 'dd'], '🐉', {
      gk: 'TERA',
      tt: '물',
      sc: 1.08,
      dm: 'dot-f',
    }),
  242: () =>
    mk(242, 'blissey', '해피너스', ['노말'], [255, 10, 10, 75, 135, 55], ['fl', 'ib', 'tox', 'rec'], '🥚', {
      gk: 'TERA',
      tt: '페어리',
      sc: 1.06,
      dm: 'dot-h',
    }),

  // Gen 3 Classics
  260: () =>
    mk(260, 'swampert', '대짱이', ['물', '땅'], [100, 110, 90, 85, 90, 60], ['eq', 'wf', 'icepunch', 'stealthrock'], '🐸', {
      gk: 'TERA',
      tt: '물',
      sc: 1.08,
      dm: 'dot-h',
    }),
  286: () =>
    mk(286, 'breloom', '버섯모', ['풀', '격투'], [60, 130, 80, 60, 60, 70], ['mp', 'lb2', 'rockslide', 'slp'], '🍄', {
      gk: 'TERA',
      tt: '격투',
      sc: 0.98,
      dm: 'dot-n',
    }),
  306: () =>
    mk(306, 'aggron', '보스로라', ['강철', '바위'], [70, 110, 180, 60, 60, 50], ['ih', 'se', 'eq', 'bodypress'], '🛡️', {
      gk: 'TERA',
      tt: '바위',
      sc: 1.12,
      dm: 'dot-h',
    }),
  330: () =>
    mk(330, 'flygon', '플라이곤', ['땅', '드래곤'], [80, 100, 80, 80, 80, 100], ['eq', 'dc', 'rockslide', 'dd'], '🦟', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.08,
      dm: 'dot-f',
    }),
  359: () =>
    mk(359, 'absol', '앱솔', ['악'], [65, 130, 60, 75, 60, 75], ['suckerpunch', 'knockoff', 'playrough', 'sd'], '🐺', {
      gk: 'TERA',
      tt: '악',
      sc: 1.02,
      dm: 'dot-n',
    }),
  373: () =>
    mk(373, 'salamence', '보만다', ['드래곤', '비행'], [95, 135, 80, 110, 80, 100], ['ou', 'eq', 'fl', 'dd'], '🐉', {
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.14,
      dm: 'dot-f',
    }),

  // Gen 4 Classics
  389: () =>
    mk(389, 'torterra', '토대부기', ['풀', '땅'], [95, 109, 105, 75, 85, 56], ['eq', 'powerwhip', 'rockslide', 'ss'], '🐢', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.14,
      dm: 'dot-h',
    }),
  395: () =>
    mk(395, 'empoleon', '엠페르트', ['물', '강철'], [84, 86, 88, 111, 101, 60], ['sc', 'fcan', 'ib', 'stealthrock'], '🐧', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.06,
      dm: 'dot-n',
    }),
  398: () =>
    mk(398, 'staraptor', '찌르호크', ['노말', '비행'], [85, 120, 70, 50, 60, 100], ['bravebird', 'cc', 'qa', 'roost'], '🦅', {
      gk: 'TERA',
      tt: '비행',
      sc: 1.04,
      dm: 'dot-f',
    }),
  405: () =>
    mk(405, 'luxray', '렌트라', ['전기'], [80, 120, 79, 95, 79, 70], ['wildcharge', 'cn', 'icepunch', 'es'], '🦁', {
      gk: 'TERA',
      tt: '전기',
      sc: 1.04,
      dm: 'dot-n',
    }),
  461: () =>
    mk(461, 'weavile', '포푸니라', ['악', '얼음'], [70, 120, 65, 45, 85, 125], ['iciclecrash', 'knockoff', 'iceshard', 'sd'], '❄️', {
      gk: 'TERA',
      tt: '얼음',
      sc: 1.0,
      dm: 'dot-n',
    }),
  466: () =>
    mk(466, 'electivire', '에레키블', ['전기'], [75, 123, 67, 95, 85, 95], ['plasmafists', 'icepunch', 'eq', 'fl'], '⚡', {
      gk: 'TERA',
      tt: '전기',
      sc: 1.1,
      dm: 'dot-h',
    }),
  472: () =>
    mk(472, 'gliscor', '글라이온', ['땅', '비행'], [75, 95, 125, 45, 75, 95], ['eq', 'knockoff', 'tox', 'protect'], '🦇', {
      gk: 'TERA',
      tt: '물',
      sc: 1.04,
      dm: 'dot-f',
    }),
  475: () =>
    mk(475, 'gallade', '엘레이드', ['에스퍼', '격투'], [68, 125, 65, 65, 115, 80], ['sacredsword', 'zh', 'lb2', 'sd'], '⚔️', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.06,
      dm: 'dot-n',
    }),

  // Gen 5 Classics
  497: () =>
    mk(497, 'serperior', '샤로다', ['풀'], [75, 75, 95, 75, 95, 113], ['leafstorm', 'gd', 'drp', 'ls'], '🐍', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.12,
      dm: 'dot-n',
    }),
  530: () =>
    mk(530, 'excadrill', '몰드류', ['땅', '강철'], [110, 135, 60, 50, 65, 88], ['eq', 'ih', 'rockslide', 'sd'], '⛏️', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.02,
      dm: 'dot-n',
    }),
  609: () =>
    mk(609, 'chandelure', '샹델라', ['고스트', '불꽃'], [60, 55, 90, 145, 90, 80], ['fl', 'shb', 'eb', 'cm'], '🕯️', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.04,
      dm: 'dot-f',
    }),
  612: () =>
    mk(612, 'haxorus', '액스라이즈', ['드래곤'], [76, 147, 90, 60, 70, 97], ['ou', 'eq', 'poisonjab', 'dd'], '🪓', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.12,
      dm: 'dot-n',
    }),
  625: () =>
    mk(625, 'bisharp', '절각참', ['악', '강철'], [65, 125, 100, 60, 70, 70], ['suckerpunch', 'ih', 'knockoff', 'sd'], '♟️', {
      gk: 'TERA',
      tt: '악',
      sc: 1.02,
      dm: 'dot-n',
    }),
  635: () =>
    mk(635, 'hydreigon', '삼삼드래', ['악', '드래곤'], [92, 105, 90, 125, 90, 98], ['dracometeor', 'dp', 'fl', 'np'], '🐲', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.16,
      dm: 'dot-f',
    }),
  637: () =>
    mk(637, 'volcarona', '불카모스', ['벌레', '불꽃'], [85, 60, 65, 135, 105, 100], ['fl', 'bugbuzz', 'gd', 'np'], '🦋', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.12,
      dm: 'dot-f',
    }),

  // Gen 6 Classics
  652: () =>
    mk(652, 'chesnaught', '브리가론', ['풀', '격투'], [88, 107, 122, 74, 75, 64], ['powerwhip', 'bodypress', 'eq', 'ls'], '🛡️', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.1,
      dm: 'dot-h',
    }),
  655: () =>
    mk(655, 'delphox', '마폭시', ['불꽃', '에스퍼'], [75, 69, 72, 114, 100, 104], ['fl', 'psy', 'dg', 'cm'], '🦊', {
      gk: 'TERA',
      tt: '에스퍼',
      sc: 1.04,
      dm: 'dot-n',
    }),
  663: () =>
    mk(663, 'talonflame', '파이어로', ['불꽃', '비행'], [78, 81, 71, 74, 69, 126], ['bravebird', 'fb', 'wow', 'roost'], '🦅', {
      gk: 'TERA',
      tt: '비행',
      sc: 1.06,
      dm: 'dot-f',
    }),
  685: () =>
    mk(685, 'slurpuff', '나루림', ['페어리'], [82, 80, 86, 85, 75, 72], ['playrough', 'dg', 'fl', 'cm'], '🍰', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.94,
      dm: 'dot-n',
    }),
  700: () =>
    mk(700, 'sylveon', '님피아', ['페어리'], [95, 65, 65, 110, 130, 60], ['hypervoice', 'shb', 'cm', 'protect'], '🎀', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.96,
      dm: 'dot-n',
    }),
  701: () =>
    mk(701, 'hawlucha', '루차불', ['격투', '비행'], [78, 92, 75, 74, 63, 118], ['cc', 'bravebird', 'se', 'sd'], '🦅', {
      gk: 'TERA',
      tt: '비행',
      sc: 1.02,
      dm: 'dot-f',
    }),
  706: () =>
    mk(706, 'goodra', '미끄래곤', ['드래곤'], [90, 100, 70, 110, 150, 80], ['dracometeor', 'fl', 'tbolt', 'ib'], '🐌', {
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.12,
      dm: 'dot-h',
    }),

  // Gen 7 Classics
  724: () =>
    mk(724, 'decidueye', '모크나이퍼', ['풀', '고스트'], [78, 107, 75, 100, 100, 70], ['lb2', 'shadowclaw', 'bravebird', 'sd'], '🦉', {
      gk: 'TERA',
      tt: '고스트',
      sc: 1.08,
      dm: 'dot-n',
    }),
  727: () =>
    mk(727, 'incineroar', '어흥염', ['불꽃', '악'], [95, 115, 90, 80, 90, 60], ['darkestlariat', 'fb', 'fakeout', 'wow'], '🐯', {
      gk: 'TERA',
      tt: '악',
      sc: 1.12,
      dm: 'dot-h',
    }),
  745: () =>
    mk(745, 'lycanroc', '루가루암', ['바위'], [75, 115, 65, 55, 65, 112], ['se', 'cc', 'cn', 'sd'], '🐺', {
      gk: 'TERA',
      tt: '바위',
      sc: 1.02,
      dm: 'dot-n',
    }),
  768: () =>
    mk(768, 'golisopod', '갑주무사', ['벌레', '물'], [75, 125, 140, 60, 90, 40], ['ab', 'mh2', 'aj', 'suckerpunch'], '🪲', {
      gk: 'TERA',
      tt: '물',
      sc: 1.14,
      dm: 'dot-h',
    }),
  784: () =>
    mk(784, 'kommoo', '짜랑고우거', ['드래곤', '격투'], [75, 110, 125, 100, 105, 85], ['cc', 'dc', 'poisonjab', 'dd'], '🐉', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.12,
      dm: 'dot-n',
    }),

  // Gen 8 Classics
  812: () =>
    mk(812, 'rillaboom', '고릴타', ['풀'], [100, 125, 90, 60, 70, 85], ['drumbeating', 'knockoff', 'eq', 'sd'], '🥁', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.1,
      dm: 'dot-h',
    }),
  815: () =>
    mk(815, 'cinderace', '에이스번', ['불꽃'], [80, 116, 75, 65, 75, 119], ['pyroball', 'cc', 'suckerpunch', 'bulkup'], '⚽', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.04,
      dm: 'dot-n',
    }),
  818: () =>
    mk(818, 'inteleon', '인텔리레온', ['물'], [70, 85, 65, 125, 65, 120], ['snipeshot', 'ib', 'dp', 'np'], '🔫', {
      gk: 'TERA',
      tt: '물',
      sc: 1.05,
      dm: 'dot-n',
    }),
  823: () =>
    mk(823, 'corviknight', '아머까오', ['비행', '강철'], [98, 87, 105, 53, 85, 67], ['bravebird', 'bodypress', 'irondefense', 'roost'], '🦅', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.12,
      dm: 'dot-f',
    }),
  849: () =>
    mk(849, 'toxtricity', '스트린더', ['전기', '독'], [75, 98, 70, 114, 70, 75], ['tbolt', 'sb', 'hypervoice', 'shiftgear'], '🎸', {
      gk: 'TERA',
      tt: '노말',
      sc: 1.08,
      dm: 'dot-n',
    }),
  861: () =>
    mk(861, 'grimmsnarl', '오롱털', ['악', '페어리'], [95, 120, 65, 95, 75, 60], ['playrough', 'suckerpunch', 'rfl', 'lsc'], '👹', {
      gk: 'TERA',
      tt: '악',
      sc: 1.08,
      dm: 'dot-n',
    }),
  865: () =>
    mk(865, 'sirfetchd', '창파나이트', ['격투'], [62, 135, 95, 68, 82, 65], ['cc', 'lb2', 'bravebird', 'sd'], '🦆', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.0,
      dm: 'dot-n',
    }),
  869: () =>
    mk(869, 'alcremie', '마휘핑', ['페어리'], [65, 60, 75, 110, 121, 64], ['dg', 'psy', 'rec', 'cm'], '🍰', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.94,
      dm: 'dot-n',
    }),
  882: () =>
    mk(882, 'dracovish', '어래곤', ['물', '드래곤'], [90, 90, 100, 70, 80, 75], ['wf', 'ou', 'cn', 'eq'], '🦕', {
      gk: 'TERA',
      tt: '물',
      sc: 1.12,
      dm: 'dot-h',
    }),
  884: () =>
    mk(884, 'duraludon', '두랄루돈', ['강철', '드래곤'], [70, 95, 115, 120, 50, 85], ['dracometeor', 'fcan', 'tbolt', 'stealthrock'], '🏢', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.12,
      dm: 'dot-h',
    }),
  887: () =>
    mk(887, 'dragapult', '드래펄트', ['드래곤', '고스트'], [88, 120, 75, 100, 75, 142], ['dragondarts', 'shb', 'fl', 'dd'], '🛸', {
      gk: 'TERA',
      tt: '드래곤',
      sc: 1.12,
      dm: 'dot-f',
    }),
  778: () =>
    mk(778, 'mimikyu', '따라큐', ['고스트', '페어리'], [55, 90, 80, 50, 105, 96], ['playrough', 'shadowclaw', 'suckerpunch', 'sd'], '🎃', {
      gk: 'TERA',
      tt: '고스트',
      sc: 0.92,
      dm: 'dot-n',
    }),
};

export const POKEMON_GEN_BY_ID: Record<number, number> = {
  // Gen 1
  3: 1, 6: 1, 9: 1, 18: 1, 25: 1, 34: 1, 53: 1, 59: 1, 65: 1, 67: 1, 68: 1, 94: 1, 103: 1, 121: 1, 130: 1, 131: 1, 135: 1, 142: 1, 143: 1, 149: 1,
  // Gen 2
  181: 2, 184: 2, 196: 2, 197: 2, 212: 2, 214: 2, 230: 2, 242: 2, 248: 2,
  // Gen 3
  254: 3, 257: 3, 260: 3, 282: 3, 286: 3, 302: 3, 306: 3, 330: 3, 350: 3, 359: 3, 373: 3, 376: 3,
  // Gen 4
  389: 4, 392: 4, 395: 4, 398: 4, 405: 4, 407: 4, 423: 4, 428: 4, 442: 4, 445: 4, 448: 4, 450: 4, 461: 4, 464: 4, 466: 4, 468: 4, 472: 4, 475: 4,
  // Gen 5
  497: 5, 530: 5, 547: 5, 565: 5, 569: 5, 571: 5, 584: 5, 601: 5, 609: 5, 612: 5, 625: 5, 635: 5, 637: 5,
  // Gen 6
  652: 6, 655: 6, 658: 6, 663: 6, 671: 6, 681: 6, 685: 6, 700: 6, 701: 6, 706: 6, 715: 6,
  // Gen 7
  724: 7, 727: 7, 730: 7, 745: 7, 748: 7, 768: 7, 778: 7, 784: 7,
  // Gen 8
  812: 8, 815: 8, 818: 8, 823: 8, 849: 8, 861: 8, 865: 8, 869: 8, 882: 8, 884: 8, 887: 8, 890: 8,
  // Gen 9
  911: 9, 1007: 9, 1008: 9,
};

export const createMewtwo = (): Pokemon =>
  mk(150, 'mewtwo', '뮤츠', ['에스퍼'], [106, 110, 90, 154, 90, 130], ['psystrike', 'cc', 'shb', 'ib'], '🧬', {
    formLabel: '유전자 포켓몬 · 메가진화 X · Y 선택',
    gk: 'MEWTWO_MEGA',
    tt: '에스퍼',
    sc: 1.5,
    dm: 'dot-f',
  });

export const PUNK_SPIRIT_ID = 10143;

export const createPunkSpirit = (): Pokemon =>
  mk(PUNK_SPIRIT_ID, 'snorlax-punk', '펑크스피릿', ['노말'], [160, 110, 65, 65, 110, 30], ['chigichigi'], '🤘', {
    formLabel: '에딧 전용 · 공격 노력치 1000 · 속도 노력치 1000',
    gk: 'TERA',
    tt: '노말',
    sc: 1.12,
    dm: 'dot-h',
    ev: { atk: 1000, spe: 1000 },
    customSpriteUrl: '/assets/snorlax_punk_spirit.png',
  });

export const createSpecialBattleBondGreninja = (): Pokemon =>
  unlockGreninjaBattleBond(createPlayerTeam()[1]);

export interface LegendaryEditEntry {
  id: number;
  category: 'HIGH' | 'LOW' | 'ORIGIN' | 'MYTHICAL' | 'SPECIAL' | 'NORMAL';
  badge: string;
  create: () => Pokemon;
}

export const LEGENDARY_EDIT_CATALOG: LegendaryEditEntry[] = [
  // 에딧 전용 스페셜
  { id: PUNK_SPIRIT_ID, category: 'SPECIAL', badge: '스페셜 · 에딧전용', create: createPunkSpirit },
  { id: 658, category: 'SPECIAL', badge: '스페셜 · 유대변화', create: createSpecialBattleBondGreninja },
  // 창조신 & 시공 오리진
  { id: 493, category: 'MYTHICAL', badge: '창조신', create: createArceus },
  { id: 151, category: 'MYTHICAL', badge: '환상 · 공명', create: createMew },
  { id: 10245, category: 'ORIGIN', badge: '오리진폼', create: () => ORIGIN_TRIO_FACTORIES[10245]() },
  { id: 10246, category: 'ORIGIN', badge: '오리진폼', create: () => ORIGIN_TRIO_FACTORIES[10246]() },
  { id: 10007, category: 'ORIGIN', badge: '오리진폼', create: () => ORIGIN_TRIO_FACTORIES[10007]() },
  // 초전설
  { id: 150, category: 'HIGH', badge: '메가X·Y', create: createMewtwo },
  { id: 382, category: 'HIGH', badge: '원시회귀', create: () => HIGH_LEGENDARY_FACTORIES[382]() },
  { id: 383, category: 'HIGH', badge: '원시회귀', create: () => HIGH_LEGENDARY_FACTORIES[383]() },
  { id: 384, category: 'HIGH', badge: '메가진화', create: () => HIGH_LEGENDARY_FACTORIES[384]() },
  { id: 483, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[483]() },
  { id: 484, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[484]() },
  { id: 487, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[487]() },
  { id: 643, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[643]() },
  { id: 644, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[644]() },
  { id: 646, category: 'HIGH', badge: '합체가능', create: () => HIGH_LEGENDARY_FACTORIES[646]() },
  { id: 716, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[716]() },
  { id: 717, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[717]() },
  { id: 718, category: 'HIGH', badge: '100%변신', create: () => HIGH_LEGENDARY_FACTORIES[718]() },
  { id: 888, category: 'HIGH', badge: '검왕각성', create: () => HIGH_LEGENDARY_FACTORIES[888]() },
  { id: 889, category: 'HIGH', badge: '방패왕각성', create: () => HIGH_LEGENDARY_FACTORIES[889]() },
  { id: 890, category: 'HIGH', badge: '무한다이맥스', create: () => HIGH_LEGENDARY_FACTORIES[890]() },
  { id: 486, category: 'HIGH', badge: '레지시너지', create: () => HIGH_LEGENDARY_FACTORIES[486]() },
  { id: 485, category: 'LOW', badge: '준전설', create: () => HIGH_LEGENDARY_FACTORIES[485]() },
  { id: 488, category: 'LOW', badge: '준전설', create: () => HIGH_LEGENDARY_FACTORIES[488]() },
  { id: 380, category: 'HIGH', badge: '공명메가', create: () => HIGH_LEGENDARY_FACTORIES[380]() },
  { id: 381, category: 'HIGH', badge: '공명메가', create: () => HIGH_LEGENDARY_FACTORIES[381]() },
  { id: 249, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[249]() },
  { id: 250, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[250]() },
  { id: 1007, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[1007]() },
  { id: 1008, category: 'HIGH', badge: '초전설', create: () => HIGH_LEGENDARY_FACTORIES[1008]() },
  { id: 491, category: 'MYTHICAL', badge: '환상', create: () => HIGH_LEGENDARY_FACTORIES[491]() },
  // 팔데아 사흉수
  { id: 1001, category: 'LOW', badge: '사흉수', create: () => LOW_LEGENDARY_FACTORIES[1001]() },
  { id: 1002, category: 'LOW', badge: '사흉수', create: () => LOW_LEGENDARY_FACTORIES[1002]() },
  { id: 1003, category: 'LOW', badge: '사흉수', create: () => LOW_LEGENDARY_FACTORIES[1003]() },
  { id: 1004, category: 'LOW', badge: '사흉수', create: () => LOW_LEGENDARY_FACTORIES[1004]() },
  // 태고의 레지 시리즈
  { id: 377, category: 'LOW', badge: '레지시리즈', create: () => LOW_LEGENDARY_FACTORIES[377]() },
  { id: 378, category: 'LOW', badge: '레지시리즈', create: () => LOW_LEGENDARY_FACTORIES[378]() },
  { id: 379, category: 'LOW', badge: '레지시리즈', create: () => LOW_LEGENDARY_FACTORIES[379]() },
  { id: 894, category: 'LOW', badge: '레지시리즈', create: () => LOW_LEGENDARY_FACTORIES[894]() },
  { id: 895, category: 'LOW', badge: '레지시리즈', create: () => LOW_LEGENDARY_FACTORIES[895]() },
  // 로스 시리즈 화신폼 & 영물폼 · 관동 전설의 새 · 우라오스 · 환상
  { id: 641, category: 'LOW', badge: '화신폼', create: () => LOW_LEGENDARY_FACTORIES[641]() },
  { id: 642, category: 'LOW', badge: '화신폼', create: () => LOW_LEGENDARY_FACTORIES[642]() },
  { id: 645, category: 'LOW', badge: '화신폼', create: () => LOW_LEGENDARY_FACTORIES[645]() },
  { id: 10019, category: 'LOW', badge: '영물폼', create: () => LOW_LEGENDARY_FACTORIES[10019]() },
  { id: 10020, category: 'LOW', badge: '영물폼', create: () => LOW_LEGENDARY_FACTORIES[10020]() },
  { id: 10021, category: 'LOW', badge: '영물폼', create: () => LOW_LEGENDARY_FACTORIES[10021]() },
  { id: 10249, category: 'LOW', badge: '영물폼', create: createEnamorusTherian },
  { id: 144, category: 'LOW', badge: '준전설', create: () => LOW_LEGENDARY_FACTORIES[144]() },
  { id: 145, category: 'LOW', badge: '준전설', create: () => LOW_LEGENDARY_FACTORIES[145]() },
  { id: 146, category: 'LOW', badge: '준전설', create: () => LOW_LEGENDARY_FACTORIES[146]() },
  { id: 243, category: 'LOW', badge: '삼신수', create: () => LOW_LEGENDARY_FACTORIES[243]() },
  { id: 244, category: 'LOW', badge: '삼신수', create: () => LOW_LEGENDARY_FACTORIES[244]() },
  { id: 245, category: 'LOW', badge: '삼신수', create: () => LOW_LEGENDARY_FACTORIES[245]() },
  { id: 638, category: 'LOW', badge: '성검사', create: () => LOW_LEGENDARY_FACTORIES[638]() },
  { id: 639, category: 'LOW', badge: '성검사', create: () => LOW_LEGENDARY_FACTORIES[639]() },
  { id: 640, category: 'LOW', badge: '성검사', create: () => LOW_LEGENDARY_FACTORIES[640]() },
  { id: 892, category: 'LOW', badge: '일격', create: () => LOW_LEGENDARY_FACTORIES[892]() },
  { id: 10191, category: 'LOW', badge: '연격', create: () => LOW_LEGENDARY_FACTORIES[10191]() },
  { id: 647, category: 'MYTHICAL', badge: '환상 · 케르디오', create: createKeldeo },
  { id: 385, category: 'MYTHICAL', badge: '환상', create: () => LOW_LEGENDARY_FACTORIES[385]() },
  { id: 490, category: 'MYTHICAL', badge: '환상', create: () => LOW_LEGENDARY_FACTORIES[490]() },
  { id: 251, category: 'MYTHICAL', badge: '환상', create: () => LOW_LEGENDARY_FACTORIES[251]() },
  // 일반 포켓몬 (기본 파티 에이스 + 스타터/인기 포켓몬)
  { id: 25, category: 'NORMAL', badge: '일반 · 파트너', create: () => createPlayerTeam()[0] },
  { id: 658, category: 'NORMAL', badge: '일반 · 변환자재', create: () => createPlayerTeam()[1] },
  { id: 6, category: 'NORMAL', badge: '메가진화Y', create: () => createPlayerTeam()[2] },
  { id: 392, category: 'NORMAL', badge: '일반', create: () => createPlayerTeam()[3] },
  { id: 149, category: 'NORMAL', badge: '메가진화', create: () => createPlayerTeam()[4] },
  { id: 254, category: 'NORMAL', badge: '메가진화', create: () => createPlayerTeam()[5] },
  ...Object.entries(STARTER_NEW_FACTORIES).map(([idStr, factory]): LegendaryEditEntry => {
    const sample = factory();
    return {
      id: Number(idStr),
      category: 'NORMAL',
      badge: sample.gk && sample.gk !== 'TERA' ? '메가진화' : '일반',
      create: factory,
    };
  }),
  ...Object.entries(FAMOUS_GEN_MON_FACTORIES).map(([idStr, factory]): LegendaryEditEntry => {
    const sample = factory();
    return {
      id: Number(idStr),
      category: 'NORMAL',
      badge: sample.gk && sample.gk !== 'TERA' ? '메가진화' : '일반',
      create: factory,
    };
  }),
];

// Map to reset any evolved/terastallized Pokemon back to its clean base template for the next stage
const BASE_MON_FACTORIES: Record<number, () => Pokemon> = {
  ...LOW_LEGENDARY_FACTORIES,
  ...HIGH_LEGENDARY_FACTORIES,
  ...ORIGIN_TRIO_FACTORIES,
  ...STARTER_NEW_FACTORIES,
  ...FAMOUS_GEN_MON_FACTORIES,
  905: createEnamorusTherian,
  10249: createEnamorusTherian,
  10088: () => STARTER_NEW_FACTORIES[428](),
  10049: () => FAMOUS_GEN_MON_FACTORIES[248](),
  10076: () => FAMOUS_GEN_MON_FACTORIES[376](),
  10038: () => FAMOUS_GEN_MON_FACTORIES[94](),
  10059: () => FAMOUS_GEN_MON_FACTORIES[448](),
  10050: () => STARTER_NEW_FACTORIES[257](),
  10058: () => FAMOUS_GEN_MON_FACTORIES[445](),
  10051: () => FAMOUS_GEN_MON_FACTORIES[282](),
  150: createMewtwo,
  10043: createMewtwo,
  10044: createMewtwo,
  151: createMew,
  493: createArceus,
  647: createKeldeo,
  [PUNK_SPIRIT_ID]: createPunkSpirit,
  25: () => createPlayerTeam()[0],
  658: () => createPlayerTeam()[1],
  10117: () => createPlayerTeam()[1],
  6: () => createPlayerTeam()[2],
  10035: () => createPlayerTeam()[2],
  392: () => createPlayerTeam()[3],
  149: () => createPlayerTeam()[4],
  10281: () => createPlayerTeam()[4],
  254: () => createPlayerTeam()[5],
  10065: () => createPlayerTeam()[5],
};

export const resetPokemonForBattle = (mon: Pokemon): Pokemon => {
  const wasShiny = Boolean(mon.shiny);
  const wasSynergyHpBoosted = Boolean(mon.synergyHpBoosted);
  const wasBondUnlocked =
    (mon.id === 658 || mon.id === 10117) &&
    Boolean(mon.sawyerBondUpgraded || mon.battleBond || mon.abilityId === 'battle_bond');
  const factory = BASE_MON_FACTORIES[mon.id];
  if (factory) {
    const baseFresh = factory();
    if (wasShiny) baseFresh.shiny = true;
    const fresh = wasBondUnlocked ? unlockGreninjaBattleBond(baseFresh) : baseFresh;
    if (wasSynergyHpBoosted) {
      fresh.maxHp += 30;
      fresh.hp += 30;
      fresh.synergyHpBoosted = true;
    }
    return fresh;
  }
  return {
    ...mon,
    shiny: wasShiny || undefined,
    regiSynergyApplied: false,
    ruinousSynergyApplied: false,
    plateType: undefined,
    tp: [...mon.ot],
    tera: 0,
    ash: 0,
    ashBondHpApplied: false,
    battleBondEnduredUsed: false,
    mY: 0,
    mD: 0,
    mS: 0,
    mLop: 0,
    mX: 0,
    mG: 0,
    mTy: 0,
    mMeta: 0,
    mGeng: 0,
    mLuc: 0,
    mBlaz: 0,
    mGard: 0,
    mB: 0,
    mMX: 0,
    mMY: 0,
    canReviveDarkTera: false,
    canReviveMegaLucario: false,
    canReviveShinyMegaMetagross: false,
    ashWaterVeilHits: 0,
    ashWaterVeilSurge: 0,
    ashWaterVeilBlocking: false,
    heroTransformed: false,
    zygarde100: false,
    berserkZygarde: false,
    canReviveBerserk100: false,
    berserkPerfect: false,
    berserkRootShieldHits: 0,
    primal: false,
    mRay: false,
    mLati: false,
    emax: false,
    ruinousHpBoosted: mon.ruinousHpBoosted,
    synergyHpBoosted: mon.synergyHpBoosted,
    kyuremForm: undefined,
    fusedPartner: undefined,
    copiedAbility: undefined,
    disguiseBroken: false,
    flashFireBoosted: false,
    liberoUsed: false,
    entryBoostDone: false,
    bladeForm: false,
    protectKind: 0,
    protectConsecutive: 0,
    illusionTarget: undefined,
    customSpriteUrl: mon.customSpriteUrl,
    ev: mon.ev ? { ...mon.ev } : undefined,
    hp: mon.maxHp,
    stg: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    eva: 0,
    sts: 0,
    slp: 0,
    tox: 0,
    cf: 0,
    seed: 0,
    ouc: 0,
    turnsOnField: 0,
    taunt: 0,
    cursed: 0,
    knocked: false,
    roosted: false,
    chargingMove: null,
    mv: mon.mv.map((m) => ({ ...m, cp: m.pp })),
  };
};

export const resetTeamForBattle = (team: Pokemon[]): Pokemon[] => {
  const out: Pokemon[] = [];
  for (const m of team) {
    out.push(resetPokemonForBattle(m));
    if (m.fusedPartner) {
      out.push(resetPokemonForBattle(m.fusedPartner));
    }
  }
  syncRuinousPartyBonus(out);
  syncLegendarySynergyHpBonus(out);
  return out;
};

export const createBattleBondGreninjaBase = (): Pokemon =>
  mk(658, 'greninja', '개굴닌자', ['물', '악'], [72, 95, 67, 103, 71, 122], ['wsh', 'hpump', 'dp', 'ib'], '🐸', {
    abilityId: 'protean',
    formLabel: '특성 변환자재',
    gk: 'TERA',
    tt: '물',
    sc: 0.96,
    dm: 'dot-n',
    ev: { atk: 24, spa: 134, spe: 94 },
  });

export const createPlayerTeam = (): Pokemon[] => [
  mk(25, 'pikachu', '피카츄', ['전기'], [35, 55, 40, 50, 50, 90], ['vt', 'surf', 'playrough', 'fakeout'], '⚡', { lb: 1, gk: 'TERA', tt: '전기', sc: 0.78, dm: 'dot-e' }),
  createBattleBondGreninjaBase(),
  mk(6, 'charizard', '리자몽', ['불꽃', '비행'], [78, 84, 78, 109, 85, 100], ['fl', 'as', 'solarbeam', 'dd'], '🔥', { gk: 'MY', sc: 1.15, dm: 'dot-f' }),
  mk(392, 'infernape', '초염몽', ['불꽃', '격투'], [76, 104, 71, 104, 71, 108], ['fb', 'cc', 'mp', 'sd'], '🐒', { gk: 'TERA', tt: '불꽃', sc: 0.98, dm: 'dot-n' }),
  mk(149, 'dragonite', '망나뇽', ['드래곤', '비행'], [91, 134, 95, 100, 100, 80], ['dd', 'ou', 'eq', 'es'], '🐲', { gk: 'MD', ms: 1, sc: 1.1, dm: 'dot-f' }),
  mk(254, 'sceptile', '나무킹', ['풀'], [70, 85, 65, 105, 85, 120], ['leafstorm', 'drp', 'fbl', 'gd'], '🦎', { gk: 'MS', sc: 1.05, dm: 'dot-n' }),
];

export const createSawyerBattlePlayerTeam = (preTeam?: Pokemon[]): Pokemon[] => {
  const existingGreninja = preTeam?.find((m) => m.id === 658 || m.id === 10117);
  const talonflame = FAMOUS_GEN_MON_FACTORIES[663]();
  const pikachu = createPlayerTeam()[0];
  const greninja = createPlayerTeam()[1];
  if (existingGreninja?.shiny) {
    greninja.shiny = true;
  }
  return [talonflame, pikachu, greninja];
};

export const createSawyerTeam = (): Pokemon[] => [
  mk(681, 'aegislash', '킬가르도', ['강철', '고스트'], [60, 50, 140, 50, 140, 60], ['kingsshield', 'ih', 'shadowclaw', 'sacredsword'], '⚔️', { sc: 1.04, dm: 'dot-f' }),
  mk(373, 'salamence', '보만다', ['드래곤', '비행'], [95, 135, 80, 110, 80, 100], ['dc', 'eq', 'fl', 'dd'], '🐉', { sc: 1.14, dm: 'dot-f' }),
  mk(685, 'slurpuff', '나루림', ['페어리'], [82, 80, 86, 85, 75, 72], ['playrough', 'dg', 'fl', 'cm'], '🍰', { sc: 0.94, dm: 'dot-n' }),
  mk(254, 'sceptile', '나무킹', ['풀'], [70, 85, 65, 105, 85, 120], ['lb2', 'leafstorm', 'drp', 'ls'], '🦎', { canReviveMegaSceptile: true, sc: 1.08, dm: 'dot-n' }),
];

export const createGreenTeam = (): Pokemon[] => [
  mk(18, 'pidgeot', '피죤투', ['노말', '비행'], [83, 80, 75, 70, 70, 101], ['hr', 'hw', 'qa', 'roost'], '🦅', { sc: 1.05, dm: 'dot-f' }),
  mk(59, 'arcanine', '윈디', ['불꽃'], [90, 110, 80, 100, 80, 95], ['fb', 'es', 'cc', 'wow'], '🐕', { sc: 1.06, dm: 'dot-n' }),
  mk(103, 'exeggutor', '나시', ['풀', '에스퍼'], [95, 95, 85, 125, 75, 55], ['leafstorm', 'psy', 'slp', 'ls'], '🌴', { sc: 1.04 }),
  mk(464, 'rhyperior', '거대코뿌리', ['땅', '바위'], [115, 140, 130, 55, 55, 40], ['eq', 'se', 'icepunch', 'stealthrock'], '🦏', { sc: 1.1 }),
  mk(65, 'alakazam', '후딘', ['에스퍼'], [55, 50, 45, 135, 95, 120], ['psy', 'shb', 'fbl', 'np'], '🥄', { sc: 0.96, dm: 'dot-n' }),
  mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'au', 'dp', 'ss'], '🐢', { cMB: 1, sc: 1.04 }),
];

export const createRedTeam = (): Pokemon[] => [
  mk(25, 'pikachu', '피카츄', ['전기'], [35, 55, 40, 50, 50, 90], ['vt', 'surf', 'playrough', 'fakeout'], '⚡', { lb: 1, sc: 0.78, dm: 'dot-e' }),
  mk(3, 'venusaur', '이상해꽃', ['풀', '독'], [80, 82, 83, 100, 100, 80], ['gd', 'sb', 'ep', 'slp'], '🌺', { sc: 1.08 }),
  mk(9, 'blastoise', '거북왕', ['물'], [79, 83, 100, 85, 105, 78], ['hpump', 'ib', 'dp', 'ss'], '🐢', { sc: 1.04 }),
  mk(131, 'lapras', '라프라스', ['물', '얼음'], [130, 85, 80, 85, 95, 60], ['surf', 'freezedry', 'tbolt', 'iceshard'], '🦕', { sc: 1.08 }),
  mk(143, 'snorlax', '잠만보', ['노말'], [160, 110, 65, 65, 110, 30], ['bs', 'cn', 'eq', 'cu'], '😴', { sc: 1.1 }),
  mk(6, 'charizard', '리자몽', ['불꽃', '비행'], [78, 84, 78, 109, 85, 100], ['fb', 'dc', 'eq', 'dd'], '🔥', { cMX: 1, sc: 1.15, dm: 'dot-f' }),
];

export const createKorrinaTeam = (): Pokemon[] => [
  mk(475, 'gallade', '엘레이드', ['에스퍼', '격투'], [68, 125, 65, 65, 115, 80], ['sacredsword', 'zh', 'ns', 'sd'], '⚔️', { sc: 1.04, dm: 'dot-n' }),
  mk(740, 'crabominable', '모단단게', ['격투', '얼음'], [97, 132, 77, 62, 67, 43], ['icehammer', 'drainpunch', 'eq', 'rockslide'], '🦀', { sc: 1.12, dm: 'dot-h' }),
  mk(701, 'hawlucha', '루차불', ['격투', '비행'], [78, 92, 75, 74, 63, 118], ['highjumpkick', 'bravebird', 'sd', 'roost'], '🦅', { sc: 1.0, dm: 'dot-n' }),
  mk(308, 'medicham', '요가램', ['격투', '에스퍼'], [60, 60, 75, 60, 75, 80], ['highjumpkick', 'zh', 'icepunch', 'bulletpunch'], '🧘', { sc: 1.0, dm: 'dot-n' }),
  mk(652, 'chesnaught', '브리가론', ['풀', '격투'], [88, 107, 122, 74, 75, 64], ['lb2', 'cc', 'eq', 'ls'], '🛡️', { sc: 1.12, dm: 'dot-h' }),
  mk(448, 'lucario', '루카리오', ['격투', '강철'], [70, 110, 70, 115, 70, 90], ['cc', 'au', 'bulletpunch', 'sd'], '🐺', { canReviveMegaLucario: true, sc: 1.04, dm: 'dot-n' }),
];

export const createCynthiaTeam = (): Pokemon[] => [
  mk(442, 'spiritomb', '화강돌', ['고스트', '악'], [50, 92, 108, 92, 108, 35], ['wow', 'hex', 'suckerpunch', 'cm'], '👻', { sc: 0.92 }),
  mk(407, 'roserade', '로즈레이드', ['풀', '독'], [60, 70, 65, 125, 105, 90], ['leafstorm', 'sb', 'shb', 'slp'], '🌹', { sc: 0.9, dm: 'dot-n' }),
  mk(423, 'gastrodon-east', '트리토돈', ['물', '땅'], [111, 83, 68, 92, 82, 39], ['sc', 'ep', 'ib', 'rec'], '🐚', { sc: 0.96 }),
  mk(468, 'togekiss', '토게키스', ['페어리', '비행'], [85, 50, 95, 120, 115, 80], ['as', 'dg', 'hw', 'twave'], '🕊️', { sc: 0.98, dm: 'dot-f', sg: 1 }),
  mk(350, 'milotic', '밀로틱', ['물'], [95, 60, 79, 100, 125, 81], ['sc', 'ib', 'tox', 'rec'], '🐍', { sc: 1.08, dm: 'dot-n' }),
  mk(445, 'garchomp', '한카리아스', ['드래곤', '땅'], [108, 130, 95, 80, 85, 102], ['dc', 'eq', 'ih', 'sd'], '🦈', { cMG: 1, sc: 1.14, dm: 'dot-n' }),
];

export const createStevenTeam = (): Pokemon[] => [
  mk(346, 'cradily', '릴리요', ['바위', '풀'], [86, 81, 97, 81, 107, 43], ['gd', 'rockslide', 'tox', 'rec'], '🌿', { sc: 1.08, dm: 'dot-h' }),
  mk(567, 'archeops', '아케오스', ['바위', '비행'], [75, 140, 65, 112, 65, 110], ['rockslide', 'aerialace', 'eq', 'knockoff'], '🦖', { sc: 1.12, dm: 'dot-f' }),
  mk(142, 'aerodactyl', '프테라', ['바위', '비행'], [80, 105, 65, 60, 75, 130], ['rockslide', 'eq', 'aerialace', 'ih'], '🦕', { sc: 1.1, dm: 'dot-f' }),
  mk(306, 'aggron', '보스로라', ['강철', '바위'], [70, 110, 180, 60, 60, 50], ['ih', 'se', 'eq', 'bodypress'], '🦏', { sc: 1.14, dm: 'dot-h' }),
  mk(208, 'steelix', '강철톤', ['강철', '땅'], [75, 85, 200, 55, 65, 30], ['eq', 'ih', 'se', 'bodypress'], '🐍', { sc: 1.16, dm: 'dot-h' }),
  mk(376, 'metagross', '메타그로스', ['강철', '에스퍼'], [80, 135, 130, 95, 90, 70], ['zh', 'meteormash', 'ih', 'rfl'], '🦾', { shiny: true, canReviveShinyMegaMetagross: true, sc: 1.14, dm: 'dot-f' }),
];

export const createKukuiTeam = (): Pokemon[] => [
  mk(10152, 'lycanroc-dusk', '루가루암(황혼)', ['바위'], [75, 117, 65, 55, 65, 110], ['accelerock', 'se', 'cc', 'cn'], '🐺', {
    formLabel: '황혼의 모습',
    sc: 1.04,
    dm: 'dot-n',
  }),
  mk(10104, 'ninetales-alola', '알로라 나인테일', ['얼음', '페어리'], [73, 67, 75, 81, 100, 109], ['blz', 'moonblast', 'freezedry', 'auroraveil'], '🦊', {
    formLabel: '알로라의 모습',
    sc: 1.04,
    dm: 'dot-n',
  }),
  mk(730, 'primarina', '누리레느', ['물', '페어리'], [80, 74, 74, 126, 116, 60], ['sparklingaria', 'moonblast', 'hypervoice', 'surf'], '🧜‍♀️', {
    sc: 1.06,
    dm: 'dot-n',
  }),
  mk(462, 'magnezone', '자포코일', ['전기', '강철'], [70, 70, 115, 130, 90, 60], ['tbolt', 'fcan', 'twave', 'lsc'], '🛸', {
    sc: 1.08,
    dm: 'dot-f',
  }),
  mk(727, 'incineroar', '어흥염', ['불꽃', '악'], [95, 115, 90, 80, 90, 60], ['darkestlariat', 'fb', 'cc', 'fakeout'], '🐯', {
    gk: 'TERA',
    tt: '악',
    canReviveDarkTera: true,
    sc: 1.12,
    dm: 'dot-h',
  }),
  mk(785, 'tapukoko', '카푸꼬꼬꼭', ['전기', '페어리'], [70, 115, 85, 95, 75, 130], ['tbolt', 'wildcharge', 'dg', 'bravebird'], '⚡', {
    formLabel: '멜레멜레의 수호신',
    sc: 1.12,
    dm: 'dot-f',
  }),
];

export const createNTeam = (): Pokemon[] => [
  mk(584, 'vanilluxe', '배바닐라', ['얼음'], [71, 95, 85, 110, 95, 79], ['blz', 'freezedry', 'fcan', 'auroraveil'], '🍦', { sc: 0.94, dm: 'dot-f' }),
  mk(601, 'klinklang', '기기기어르', ['강철'], [60, 100, 115, 70, 85, 90], ['gg', 'shiftgear', 'wildcharge', 'bs'], '⚙️', { sc: 1.0, dm: 'dot-f' }),
  mk(571, 'zoroark', '조로아크', ['악'], [60, 105, 60, 120, 60, 105], ['dp', 'fl', 'fbl', 'np'], '🦊', { sc: 1.02, dm: 'dot-n' }),
  mk(646, 'kyurem', '큐레무', ['드래곤', '얼음'], [125, 130, 90, 130, 90, 95], ['glaciate', 'dracometeor', 'ep', 'freezedry'], '❄️', { sc: 1.5, dm: 'dot-f' }),
  mk(644, 'zekrom', '제크로무', ['드래곤', '전기'], [100, 150, 120, 120, 100, 90], ['fblt', 'ou', 'se', 'dd'], '⚡', { sc: 1.53, dm: 'dot-f' }),
  mk(643, 'reshiram', '레시라무', ['드래곤', '불꽃'], [100, 120, 100, 150, 120, 90], ['ffl', 'dracometeor', 'ep', 'roost'], '🔥', { sc: 1.53, dm: 'dot-f' }),
];

export const createGiovanniTeam = (): Pokemon[] => [
  mk(53, 'persian', '페르시온', ['노말'], [65, 70, 60, 65, 65, 115], ['fakeout', 'hypervoice', 'dp', 'np'], '😼', { sc: 0.96, dm: 'dot-n' }),
  mk(67, 'machoke', '근육몬', ['격투'], [80, 100, 70, 50, 60, 45], ['cc', 'eq', 'knockoff', 'bulkup'], '💪', { shadow: true, formLabel: '그림자', sc: 1.02, dm: 'dot-h' }),
  mk(144, 'articuno', '프리져', ['얼음', '비행'], [90, 85, 100, 95, 125, 85], ['freezedry', 'hr', 'roost', 'cm'], '❄️', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(146, 'moltres', '파이어', ['불꽃', '비행'], [90, 100, 90, 125, 85, 90], ['fl', 'hr', 'roost', 'wow'], '🔥', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(145, 'zapdos', '썬더', ['전기', '비행'], [90, 90, 85, 125, 90, 100], ['tbolt', 'hr', 'hw', 'roost'], '⚡', { shadow: true, formLabel: '그림자', sc: 1.4, dm: 'dot-f' }),
  mk(150, 'mewtwo', '뮤츠', ['에스퍼'], [106, 110, 90, 154, 90, 130], ['psystrike', 'cc', 'shb', 'ib'], '🧬', { cMMX: true, canReviveMMY: true, sc: 1.5, dm: 'dot-f' }),
];

export const createLysandreTeam = (): Pokemon[] => [
  mk(671, 'florges', '플라제스', ['페어리'], [78, 65, 68, 112, 154, 75], ['moonblast', 'eb', 'psy', 'rec'], '🌺', { sc: 1.0, dm: 'dot-f' }),
  mk(569, 'garbodor', '더스트나', ['독'], [80, 95, 82, 60, 82, 75], ['gunkshot', 'sb', 'fbl', 'tox'], '🗑️', { sc: 1.08, dm: 'dot-h' }),
  mk(302, 'sableye', '깜까미', ['악', '고스트'], [50, 75, 75, 65, 65, 50], ['knockoff', 'shadowclaw', 'wow', 'rec'], '💎', { sc: 0.92, dm: 'dot-n' }),
  mk(715, 'noivern', '음번', ['비행', '드래곤'], [85, 70, 80, 97, 80, 123], ['dracometeor', 'hr', 'fl', 'roost'], '🦇', { sc: 1.12, dm: 'dot-f' }),
];

export const createBerserkZygarde = (): Pokemon => {
  const mon = mk(718, 'zygarde', '폭주 지가르데', ['드래곤', '땅'], [108, 120, 121, 105, 95, 105], ['powerwhip', 'thousandarrows', 'coreenforcer', 'eq'], '🐉', {
    formLabel: 'XYZ 폭주 상태',
    sc: 1.56,
    dm: 'dot-f',
  });
  mon.maxHp = 401;
  mon.hp = 401;
  mon.berserkZygarde = true;
  mon.canReviveBerserk100 = true;
  return mon;
};

export const STAGES: Record<StageId, StageMeta> = {
  GREEN: {
    id: 'GREEN',
    location: '상록시티 체육관',
    trainerTitle: '트레이너 그린',
    trainerName: '트레이너 그린',
    subLabel: 'KANTO RIVAL',
    quote: '"최강의 트레이너가 누군지 보여주지!"',
    tag: 'GREEN | 덤벼보라고!',
    leadName: '피죤투',
    arenaClass: 'green',
    vsClass: 'vs-green',
    trainerSprites: [
      '/sprites/trainers/blue_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/blue.png',
      'https://play.pokemonshowdown.com/sprites/trainers/blue-gen3champion.png',
    ],
  },
  RED: {
    id: 'RED',
    location: '은빛산 정상',
    trainerTitle: '트레이너 레드',
    trainerName: '트레이너 레드',
    subLabel: 'MT. SILVER LEGEND',
    quote: '"...... ......"',
    tag: 'RED | ...... ......',
    leadName: '피카츄',
    arenaClass: '',
    vsClass: 'vs-red',
    trainerSprites: [
      '/sprites/trainers/red_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red.png',
      'https://play.pokemonshowdown.com/sprites/trainers/red-gen2.png',
    ],
  },
  KORRINA: {
    id: 'KORRINA',
    location: '샤라시티 체육관 · 계승의 탑',
    trainerTitle: '관장 코르니',
    trainerName: '관장 코르니',
    subLabel: 'SHALOUR GYM · MEGA SUCCESSOR',
    quote: '"전력 전개 레볼루션! 메가진화의 유대를 보여주겠어!"',
    tag: 'KORRINA | 전력 전개 레볼루션!!',
    leadName: '엘레이드',
    arenaClass: 'korrina',
    vsClass: 'vs-korrina',
    trainerSprites: [
      '/sprites/trainers/korrina_ani.png',
      'https://play.pokemonshowdown.com/sprites/trainers/korrina.png',
      'https://play.pokemonshowdown.com/sprites/trainers/korrina-masters.png',
    ],
  },
  SAWYER: {
    id: 'SAWYER',
    location: '미르시티 · 칼로스리그 준결승',
    trainerTitle: '라이벌 승태',
    trainerName: '트레이너 승태',
    subLabel: 'KALOS LEAGUE SEMIFINAL · MEGA SCEPTILE',
    quote: '"철저히 분석한 전략으로 지우 씨를 넘어서겠어요!"',
    tag: 'SAWYER | 칼로스리그 준결승!',
    leadName: '킬가르도',
    arenaClass: 'sawyer',
    vsClass: 'vs-sawyer',
    trainerSprites: [
      '/sprites/trainers/sawyer_ani.png',
      'https://play.pokemonshowdown.com/sprites/trainers/sawyer.png',
    ],
  },
  CYNTHIA: {
    id: 'CYNTHIA',
    location: '신오지방리그',
    trainerTitle: '챔피언 난천',
    trainerName: '챔피언 난천',
    subLabel: 'SINNOH CHAMPION',
    quote: '"눈을 뗄 수 없는 승부가 되겠네!"',
    tag: 'CYNTHIA | 전력을 다해 덤벼봐!',
    leadName: '화강돌',
    arenaClass: 'kalos',
    vsClass: 'vs-cynthia',
    trainerSprites: [
      '/sprites/trainers/cynthia_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/cynthia.png',
      'https://play.pokemonshowdown.com/sprites/trainers/cynthia-gen4.png',
    ],
  },
  STEVEN: {
    id: 'STEVEN',
    location: '호연 포켓몬리그 · 그랜드홀',
    trainerTitle: '챔피언 성호',
    trainerName: '챔피언 성호',
    subLabel: 'HOENN CHAMPION',
    quote: '"결국 제일 강하고 멋진 건 나와 포켓몬이지. 전력으로 상대해 주마!"',
    tag: 'STEVEN | 강철과 암석의 정점을 보여주마!',
    leadName: '릴리요',
    arenaClass: 'steven',
    vsClass: 'vs-steven',
    trainerSprites: [
      '/sprites/trainers/steven_b2w2.gif',
      'https://play.pokemonshowdown.com/sprites/trainers/steven.png',
      'https://play.pokemonshowdown.com/sprites/trainers/steven-masters.png',
    ],
  },
  KUKUI: {
    id: 'KUKUI',
    location: '알로라 · 마하나마운틴 스타디움',
    trainerTitle: '쿠쿠이 박사',
    trainerName: '쿠쿠이 박사',
    subLabel: 'ALOLA CHAMPION EXHIBITION',
    quote: '"전력을 다해 부딪쳐 봐! 그게 알로라의 포켓몬 승부다!"',
    tag: 'KUKUI | 전력으로 맞붙어 보자고!',
    leadName: '루가루암(황혼)',
    arenaClass: 'alola',
    vsClass: 'vs-kukui',
    trainerSprites: [
      '/sprites/trainers/kukui_ani.png',
      'https://play.pokemonshowdown.com/sprites/trainers/kukui.png',
      'https://play.pokemonshowdown.com/sprites/trainers/kukui-masters.png',
      'https://play.pokemonshowdown.com/sprites/trainers/royalmask.png',
    ],
  },
  N: {
    id: 'N',
    location: 'N의 성 · 옥좌의 방',
    trainerTitle: '플라스마단 N',
    trainerName: '트레이너 N',
    subLabel: 'KING OF TEAM PLASMA',
    quote: '"진실과 이상, 너의 각오를 보여줘!"',
    tag: 'N | 네 포켓몬의 목소리, 들려줘!',
    leadName: '배바닐라',
    arenaClass: 'ncastle',
    vsClass: 'vs-n',
    trainerSprites: [
      '/sprites/trainers/n_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/n.png',
      'https://play.pokemonshowdown.com/sprites/trainers/n-masters.png',
    ],
  },
  GIOVANNI: {
    id: 'GIOVANNI',
    location: '로켓단 빌딩 · 최상층',
    trainerTitle: '로켓단 보스 비주기',
    trainerName: '보스 비주기',
    subLabel: 'TEAM ROCKET TOP FLOOR',
    quote: '"진정한 힘과 공포가 무엇인지 똑똑히 보여주마!"',
    tag: 'GIOVANNI | 로켓단 최상층에서 심판을 내려주마!',
    leadName: '페르시온',
    arenaClass: 'rocket',
    vsClass: 'vs-giovanni',
    trainerSprites: [
      '/sprites/trainers/giovanni_b2w2.png',
      'https://play.pokemonshowdown.com/sprites/trainers/giovanni.png',
      'https://play.pokemonshowdown.com/sprites/trainers/giovanni-lgpe.png',
    ],
  },
  LYSANDRE: {
    id: 'LYSANDRE',
    location: '칼로스지방 · 어두워진 칼로스 타워',
    trainerTitle: '플레어단 보스 플라드리 박사',
    trainerName: '플라드리 박사',
    subLabel: 'KALOS CRISIS · TEAM FLARE',
    quote: '"검붉은 하늘 아래, 아름다운 세계를 향한 심판을 내리겠다!"',
    tag: 'LYSANDRE | 검붉은 하늘 아래 칼로스 타워의 결전!',
    leadName: '플라제스',
    arenaClass: 'flare',
    vsClass: 'vs-flare',
    trainerSprites: [
      '/sprites/trainers/lysandre_ani.png',
      '/sprites/trainers/lysandre.png',
      'https://play.pokemonshowdown.com/sprites/trainers/lysandre.png',
      'https://play.pokemonshowdown.com/sprites/trainers/lysandre-masters.png',
    ],
  },
  DUMMY: {
    id: 'DUMMY',
    location: '트레이닝 필드',
    trainerTitle: '훈련용 허수아비 더미',
    trainerName: '훈련용 허수아비',
    subLabel: 'FREE PRACTICE · TARGET DUMMY',
    quote: '"기술 위력과 시너지 효과를 마음껏 시험해 보세요!"',
    tag: 'TRAINING | 불멸 허수아비 더미',
    leadName: '훈련용 허수아비',
    arenaClass: 'dummy',
    vsClass: 'vs-green',
    trainerSprites: [],
  },
};

export const createDummyTeam = (): Pokemon[] => {
  const dummy = mk(
    99999,
    'dummy-scarecrow',
    '훈련용 허수아비',
    ['노말'],
    [100, 10, 100, 10, 100, 1],
    ['protect'],
    '🌾',
      {
        formLabel: '불멸 훈련용 더미',
        sc: 1.18,
        dm: 'dot-n',
        bonusHp: 0,
      }
    );
  dummy.maxHp = 1;
  dummy.hp = 1;
  dummy.isDummy = true;
  dummy.mv = [
    {
      name: '묵묵히 버티기',
      type: '노말',
      cat: '변화',
      power: 0,
      acc: 999,
      pp: 99,
      cp: 99,
    },
  ];
  return [dummy];
};

export const createEnemyTeam = (stage: StageId): Pokemon[] => {
  switch (stage) {
    case 'GREEN':
      return createGreenTeam();
    case 'RED':
      return createRedTeam();
    case 'KORRINA':
      return createKorrinaTeam();
    case 'SAWYER':
      return createSawyerTeam();
    case 'CYNTHIA':
      return createCynthiaTeam();
    case 'STEVEN':
      return createStevenTeam();
    case 'KUKUI':
      return createKukuiTeam();
    case 'N':
      return createNTeam();
    case 'GIOVANNI':
      return createGiovanniTeam();
    case 'LYSANDRE':
      return createLysandreTeam();
    case 'DUMMY':
      return createDummyTeam();
  }
};

// All Normal Pokémon appearing in Single Battle (Player Starters + Trainer Normal Teams)
export const SINGLE_NORMAL_MON_POOL: Array<() => Pokemon> = [
  ...createPlayerTeam().map((m) => {
    const id = m.id;
    return () => createPlayerTeam().find((p) => p.id === id)!;
  }),
  () =>
    mk(18, 'pidgeot', '피죤투', ['노말', '비행'], [83, 80, 75, 70, 70, 101], ['hr', 'hw', 'qa', 'roost'], '🦅', {
      gk: 'TERA',
      tt: '비행',
      sc: 1.05,
      dm: 'dot-f',
    }),
  () =>
    mk(59, 'arcanine', '윈디', ['불꽃'], [90, 110, 80, 100, 80, 95], ['fb', 'es', 'cc', 'wow'], '🐕', {
      gk: 'TERA',
      tt: '불꽃',
      sc: 1.06,
      dm: 'dot-n',
    }),
  () =>
    mk(103, 'exeggutor', '나시', ['풀', '에스퍼'], [95, 95, 85, 125, 75, 55], ['leafstorm', 'psy', 'slp', 'ls'], '🌴', {
      gk: 'TERA',
      tt: '풀',
      sc: 1.04,
    }),
  () =>
    mk(464, 'rhyperior', '거대코뿌리', ['땅', '바위'], [115, 140, 130, 55, 55, 40], ['eq', 'se', 'icepunch', 'stealthrock'], '🦏', {
      gk: 'TERA',
      tt: '땅',
      sc: 1.1,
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
      tt: '노말',
      sc: 1.1,
    }),
  () =>
    mk(442, 'spiritomb', '화강돌', ['고스트', '악'], [50, 92, 108, 92, 108, 35], ['wow', 'hex', 'suckerpunch', 'cm'], '👻', {
      gk: 'TERA',
      tt: '고스트',
      sc: 0.92,
    }),
  () =>
    mk(407, 'roserade', '로즈레이드', ['풀', '독'], [60, 70, 65, 125, 105, 90], ['leafstorm', 'sb', 'shb', 'slp'], '🌹', {
      gk: 'TERA',
      tt: '풀',
      sc: 0.9,
      dm: 'dot-n',
    }),
  () =>
    mk(423, 'gastrodon-east', '트리토돈', ['물', '땅'], [111, 83, 68, 92, 82, 39], ['sc', 'ep', 'ib', 'rec'], '🐚', {
      gk: 'TERA',
      tt: '땅',
      sc: 0.96,
    }),
  () =>
    mk(468, 'togekiss', '토게키스', ['페어리', '비행'], [85, 50, 95, 120, 115, 80], ['as', 'dg', 'hw', 'twave'], '🕊️', {
      gk: 'TERA',
      tt: '페어리',
      sc: 0.98,
      dm: 'dot-f',
      sg: 1,
    }),
  () =>
    mk(350, 'milotic', '밀로틱', ['물'], [95, 60, 79, 100, 125, 81], ['sc', 'ib', 'tox', 'rec'], '🐍', {
      gk: 'TERA',
      tt: '물',
      sc: 1.08,
      dm: 'dot-n',
    }),
  () => FAMOUS_GEN_MON_FACTORIES[445](),
  () =>
    mk(584, 'vanilluxe', '배바닐라', ['얼음'], [71, 95, 85, 110, 95, 79], ['blz', 'freezedry', 'fcan', 'auroraveil'], '🍦', {
      gk: 'TERA',
      tt: '얼음',
      sc: 0.94,
      dm: 'dot-f',
    }),
  () =>
    mk(565, 'carracosta', '늑골라', ['물', '바위'], [74, 108, 133, 83, 65, 32], ['ss', 'ab', 'se', 'aj'], '🐢', {
      gk: 'TERA',
      tt: '물',
      sc: 1.02,
    }),
  () =>
    mk(601, 'klinklang', '기기기어르', ['강철'], [60, 100, 115, 70, 85, 90], ['gg', 'shiftgear', 'wildcharge', 'bs'], '⚙️', {
      gk: 'TERA',
      tt: '강철',
      sc: 1.0,
      dm: 'dot-f',
    }),
  () =>
    mk(571, 'zoroark', '조로아크', ['악'], [60, 105, 60, 120, 60, 105], ['dp', 'fl', 'fbl', 'np'], '🦊', {
      gk: 'TERA',
      tt: '악',
      sc: 1.02,
      dm: 'dot-n',
    }),
  () =>
    mk(53, 'persian', '페르시온', ['노말'], [65, 70, 60, 65, 65, 115], ['fakeout', 'hypervoice', 'dp', 'np'], '😼', {
      gk: 'TERA',
      tt: '노말',
      sc: 0.96,
      dm: 'dot-n',
    }),
  () =>
    mk(67, 'machoke', '근육몬', ['격투'], [80, 100, 70, 50, 60, 45], ['cc', 'eq', 'knockoff', 'bulkup'], '💪', {
      gk: 'TERA',
      tt: '격투',
      sc: 1.02,
      dm: 'dot-h',
    }),
  STARTER_NEW_FACTORIES[730],
  STARTER_NEW_FACTORIES[911],
  STARTER_NEW_FACTORIES[547],
  STARTER_NEW_FACTORIES[428],
  STARTER_NEW_FACTORIES[450],
  STARTER_NEW_FACTORIES[681],
  STARTER_NEW_FACTORIES[257],
  STARTER_NEW_FACTORIES[748],
  FAMOUS_GEN_MON_FACTORIES[248],
  FAMOUS_GEN_MON_FACTORIES[376],
  FAMOUS_GEN_MON_FACTORIES[94],
  FAMOUS_GEN_MON_FACTORIES[448],
  FAMOUS_GEN_MON_FACTORIES[282],
  FAMOUS_GEN_MON_FACTORIES[34],
  FAMOUS_GEN_MON_FACTORIES[68],
  FAMOUS_GEN_MON_FACTORIES[121],
  FAMOUS_GEN_MON_FACTORIES[130],
  FAMOUS_GEN_MON_FACTORIES[135],
  FAMOUS_GEN_MON_FACTORIES[142],
  FAMOUS_GEN_MON_FACTORIES[181],
  FAMOUS_GEN_MON_FACTORIES[184],
  FAMOUS_GEN_MON_FACTORIES[196],
  FAMOUS_GEN_MON_FACTORIES[197],
  FAMOUS_GEN_MON_FACTORIES[212],
  FAMOUS_GEN_MON_FACTORIES[214],
  FAMOUS_GEN_MON_FACTORIES[230],
  FAMOUS_GEN_MON_FACTORIES[242],
  FAMOUS_GEN_MON_FACTORIES[260],
  FAMOUS_GEN_MON_FACTORIES[286],
  FAMOUS_GEN_MON_FACTORIES[306],
  FAMOUS_GEN_MON_FACTORIES[330],
  FAMOUS_GEN_MON_FACTORIES[359],
  FAMOUS_GEN_MON_FACTORIES[373],
  FAMOUS_GEN_MON_FACTORIES[389],
  FAMOUS_GEN_MON_FACTORIES[395],
  FAMOUS_GEN_MON_FACTORIES[398],
  FAMOUS_GEN_MON_FACTORIES[405],
  FAMOUS_GEN_MON_FACTORIES[461],
  FAMOUS_GEN_MON_FACTORIES[466],
  FAMOUS_GEN_MON_FACTORIES[472],
  FAMOUS_GEN_MON_FACTORIES[475],
  FAMOUS_GEN_MON_FACTORIES[497],
  FAMOUS_GEN_MON_FACTORIES[530],
  FAMOUS_GEN_MON_FACTORIES[609],
  FAMOUS_GEN_MON_FACTORIES[612],
  FAMOUS_GEN_MON_FACTORIES[625],
  FAMOUS_GEN_MON_FACTORIES[635],
  FAMOUS_GEN_MON_FACTORIES[637],
  FAMOUS_GEN_MON_FACTORIES[652],
  FAMOUS_GEN_MON_FACTORIES[655],
  FAMOUS_GEN_MON_FACTORIES[663],
  FAMOUS_GEN_MON_FACTORIES[685],
  FAMOUS_GEN_MON_FACTORIES[700],
  FAMOUS_GEN_MON_FACTORIES[701],
  FAMOUS_GEN_MON_FACTORIES[706],
  FAMOUS_GEN_MON_FACTORIES[724],
  FAMOUS_GEN_MON_FACTORIES[727],
  FAMOUS_GEN_MON_FACTORIES[745],
  FAMOUS_GEN_MON_FACTORIES[768],
  FAMOUS_GEN_MON_FACTORIES[784],
  FAMOUS_GEN_MON_FACTORIES[812],
  FAMOUS_GEN_MON_FACTORIES[815],
  FAMOUS_GEN_MON_FACTORIES[818],
  FAMOUS_GEN_MON_FACTORIES[823],
  FAMOUS_GEN_MON_FACTORIES[849],
  FAMOUS_GEN_MON_FACTORIES[861],
  FAMOUS_GEN_MON_FACTORIES[865],
  FAMOUS_GEN_MON_FACTORIES[869],
  FAMOUS_GEN_MON_FACTORIES[882],
  FAMOUS_GEN_MON_FACTORIES[884],
  FAMOUS_GEN_MON_FACTORIES[887],
  FAMOUS_GEN_MON_FACTORIES[778],
];
