import type {
  EnemyScreens,
  Move,
  Pokemon,
  PokemonType,
  StatusCondition,
  TerrainState,
  WeatherState,
  WeatherType,
} from '../types/battle';
import { CH, hasDarkraiCresseliaSynergy } from './pokemonData';

export type AbilityId =
  | 'chlorophyll'
  | 'solar_power'
  | 'tough_claws'
  | 'drought'
  | 'torrent'
  | 'mega_launcher'
  | 'keen_eye'
  | 'lightning_rod'
  | 'technician'
  | 'intimidate'
  | 'magic_guard'
  | 'no_guard'
  | 'cursed_body'
  | 'water_absorb'
  | 'thick_fat'
  | 'multiscale'
  | 'sand_stream'
  | 'overgrow'
  | 'speed_boost'
  | 'trace'
  | 'prankster'
  | 'competitive'
  | 'clear_body'
  | 'iron_fist'
  | 'natural_cure'
  | 'storm_drain'
  | 'limber'
  | 'scrappy'
  | 'infiltrator'
  | 'rough_skin'
  | 'sand_force'
  | 'inner_focus'
  | 'solid_rock'
  | 'serene_grace'
  | 'sturdy'
  | 'aftermath'
  | 'illusion'
  | 'snow_warning'
  | 'battle_bond'
  | 'flower_veil'
  | 'stance_change'
  | 'liquid_voice'
  | 'regenerator'
  | 'disguise'
  | 'grassy_surge'
  | 'electric_surge'
  | 'libero'
  | 'sniper'
  | 'mirror_armor'
  | 'unaware'
  | 'pressure'
  | 'steadfast'
  | 'insomnia'
  | 'levitate'
  | 'synchronize'
  | 'hydration'
  | 'bad_dreams'
  | 'multitype'
  | 'victory_star'
  | 'justified'
  | 'download'
  | 'volt_absorb'
  | 'leaf_guard'
  | 'transistor'
  | 'dragons_maw'
  | 'flash_fire'
  | 'turboblaze'
  | 'teravolt'
  | 'drizzle'
  | 'primordial_sea'
  | 'desolate_land'
  | 'air_lock'
  | 'delta_stream'
  | 'fairy_aura'
  | 'dark_aura'
  | 'power_construct'
  | 'intrepid_sword'
  | 'dauntless_shield'
  | 'unseen_fist'
  | 'tablets_of_ruin'
  | 'sword_of_ruin'
  | 'vessel_of_ruin'
  | 'beads_of_ruin'
  | 'aura_break'
  | 'adaptability'
  | 'pixilate'
  | 'shadow_tag'
  | 'huge_power'
  | 'guts'
  | 'sheer_force'
  | 'protean'
  | 'sweet_veil'
  | 'orichalcum_pulse'
  | 'hadron_engine';

export interface AbilityDef {
  name: string;
  desc: string;
}

export const ABILITY_DEFS: Record<AbilityId, AbilityDef> = {
  chlorophyll: { name: '엽록소', desc: '쾌청일 때 스피드가 2배가 된다.' },
  solar_power: { name: '선파워', desc: '쾌청일 때 특수공격이 1.5배가 되지만 매 턴 HP가 1/8 줄어든다.' },
  tough_claws: { name: '단단한발톱', desc: '직접 접촉 공격의 위력이 1.3배가 된다.' },
  drought: { name: '가뭄', desc: '등장 시 5턴 동안 날씨를 쾌청으로 만든다.' },
  torrent: { name: '급류', desc: 'HP가 1/3 이하일 때 물 타입 기술의 위력이 1.5배가 된다.' },
  mega_launcher: { name: '메가런처', desc: '파동 기술(파동탄·용의파동·악의파동·근원의파동)의 위력이 1.5배가 된다.' },
  keen_eye: { name: '날카로운눈', desc: '명중률이 떨어지지 않으며 기술 명중률이 1.1배 보정된다.' },
  lightning_rod: { name: '피뢰침', desc: '전기 타입 기술을 무효화하고 특수공격을 1단계 올린다.' },
  technician: { name: '테크니션', desc: '위력 60 이하 기술의 위력이 1.5배가 된다.' },
  intimidate: { name: '위협', desc: '등장 시 상대의 공격을 1단계 떨어뜨린다.' },
  magic_guard: { name: '매직가드', desc: '직접 공격 이외의 날씨·상태이상·스텔스록·반동 데미지를 받지 않는다.' },
  no_guard: { name: '노가드', desc: '서로의 모든 공격이 반드시 명중한다.' },
  cursed_body: { name: '저주받은바디', desc: '피격 시 30% 확률로 상대의 공격/특공 중 주력 랭크를 1단계 낮춘다.' },
  water_absorb: { name: '저수', desc: '물 타입 공격을 무효화하고 최대 HP의 1/4을 회복한다.' },
  thick_fat: { name: '두꺼운지방', desc: '불꽃·얼음 타입 기술로 받는 데미지가 절반이 된다.' },
  multiscale: { name: '멀티스케일', desc: 'HP가 가득 차 있을 때 받는 공격 데미지가 절반이 된다.' },
  sand_stream: { name: '모래날림', desc: '등장 시 5턴 동안 모래바람을 일으킨다.' },
  overgrow: { name: '심록', desc: 'HP가 1/3 이하일 때 풀 타입 기술의 위력이 1.5배가 된다.' },
  speed_boost: { name: '가속', desc: '매 턴이 끝날 때마다 스피드가 1단계 오른다.' },
  trace: { name: '트레이스', desc: '등장 시 상대의 특성을 자신의 특성으로 복사한다.' },
  prankster: { name: '짓궂은마음', desc: '변화 기술의 우선도가 +1 된다 (악 타입에게는 변화기 무효).' },
  competitive: { name: '승기', desc: '상대 기술·특성으로 능력치가 떨어지면 특수공격이 2단계 오른다.' },
  clear_body: { name: '클리어바디', desc: '상대의 기술이나 특성으로 능력치가 떨어지지 않는다.' },
  iron_fist: { name: '철주먹', desc: '펀치 기술(마하펀치·냉동펀치·코멧펀치·불릿펀치·플라즈마피스트)의 위력이 1.2배가 된다.' },
  natural_cure: { name: '자연회복', desc: '교체하여 들어갈 때 자신의 상태이상이 모두 회복된다.' },
  storm_drain: { name: '마중물', desc: '물 타입 기술을 무효화하고 특수공격을 1단계 올린다.' },
  limber: { name: '유연', desc: '마비 상태가 되지 않는다.' },
  scrappy: { name: '배짱', desc: '고스트 타입에게 노말·격투 기술이 1배로 명중하며 위협에 면역이다.' },
  infiltrator: { name: '틈새포착', desc: '상대의 빛의장막·리플렉터 효과를 무시하고 공격한다.' },
  rough_skin: { name: '까칠한피부', desc: '직접 접촉 공격을 받으면 상대에게 최대 HP의 1/8 데미지를 준다.' },
  sand_force: { name: '모래의힘', desc: '모래바람일 때 바위·땅·강철 타입 기술 위력이 1.3배가 된다.' },
  inner_focus: { name: '정신력', desc: '풀죽지 않으며 상대의 위협 특성을 막아낸다.' },
  solid_rock: { name: '하드록', desc: '약점에 찔렸을 때 받는 데미지가 0.75배로 경감된다.' },
  serene_grace: { name: '하늘의은총', desc: '기술의 추가 효과 발동 확률이 2배가 된다.' },
  sturdy: { name: '옹골참', desc: 'HP가 가득 차 있을 때 일격에 쓰러지는 공격을 HP 1로 버틴다.' },
  aftermath: { name: '유폭', desc: '직접 접촉 공격으로 기절하면 상대에게 최대 HP의 1/4 데미지를 준다.' },
  illusion: { name: '일루전', desc: '파티의 다른 포켓몬으로 위장해 등장하며 직접 공격을 받으면 정체를 드러낸다.' },
  snow_warning: { name: '눈퍼뜨리기', desc: '등장 시 5턴 동안 싸라기눈을 내리게 한다.' },
  battle_bond: { name: '유대변화', desc: '상대를 쓰러뜨리면 지우개굴닌자로 유대변화한다.' },
  flower_veil: { name: '플라워베일', desc: '풀 타입일 때 상대에 의한 상태이상과 능력치 하락을 막아낸다.' },
  stance_change: { name: '배틀스위치', desc: '공격기 사용 시 블레이드폼으로, 킹실드 사용 시 실드폼으로 바뀐다.' },
  liquid_voice: { name: '촉촉보이스', desc: '노말 타입 소리 기술이 물 타입으로 변해 발동된다.' },
  regenerator: { name: '재생력', desc: '교체되어 뒤로 물러날 때 최대 HP의 1/3을 회복한다.' },
  disguise: { name: '탈', desc: '배틀 중 1번, 상대의 직접 공격 데미지를 완전히 막아낸다 (최대 HP 1/8 반동).' },
  grassy_surge: { name: '그래스메이커', desc: '등장 시 5턴 동안 그래스필드를 전개한다 (풀 1.3배 · 매 턴 1/16 회복).' },
  electric_surge: { name: '일렉트릭메이커', desc: '등장 시 5턴 동안 일렉트릭필드를 전개한다 (전기 1.3배 · 잠듦 면역).' },
  libero: { name: '리베로', desc: '기술을 사용하기 직전 자신의 타입을 그 기술의 타입으로 바꾼다.' },
  sniper: { name: '스나이퍼', desc: '급소에 맞혔을 때 데미지 배율이 2.25배로 증가한다.' },
  mirror_armor: { name: '미러아머', desc: '상대로부터 받는 능력치 하락 효과를 상대에게 그대로 되돌려준다.' },
  unaware: { name: '천진', desc: '공격과 방어 계산 시 상대의 랭크 상승·하락을 무시한다.' },
  pressure: { name: '프레셔', desc: '상대가 사용하는 기술의 PP를 추가로 1 더 소모시킨다.' },
  steadfast: { name: '불굴의마음', desc: '풀죽을 때마다 스피드가 1단계 오른다.' },
  insomnia: { name: '불면', desc: '잠듦 상태에 걸리지 않는다.' },
  levitate: { name: '부유', desc: '땅 타입 공격과 스텔스록에 면역이 된다.' },
  synchronize: { name: '싱크로', desc: '화상·독·마비 상태이상에 걸리면 상대에게도 같은 상태이상을 건다.' },
  hydration: { name: '촉촉바디', desc: '비 또는 시작의바다 날씨일 때 턴 종료 시 상태이상이 회복된다.' },
  bad_dreams: { name: '나이트메어', desc: '턴 종료 시 잠들어 있는 상대의 HP를 최대 HP의 1/8만큼 깎는다.' },
  multitype: { name: '멀티타입', desc: '플레이트에 맞춰 자신의 타입과 심판의뭉치 타입을 자유롭게 바꾼다.' },
  victory_star: { name: '승리의별', desc: '자신의 기술 명중률이 1.1배 올라간다.' },
  justified: { name: '정의의마음', desc: '악 타입 공격을 받으면 공격이 1단계 오른다.' },
  download: { name: '다운로드', desc: '등장 시 상대의 방어/특방을 비교해 공격 또는 특수공격을 1단계 올린다.' },
  volt_absorb: { name: '축전', desc: '전기 타입 공격을 무효화하고 최대 HP의 1/4을 회복한다.' },
  leaf_guard: { name: '리프가드', desc: '쾌청 날씨일 때 상태이상에 걸리지 않는다.' },
  transistor: { name: '트랜지스터', desc: '전기 타입 기술의 위력이 1.3배 증가한다.' },
  dragons_maw: { name: '용의턱', desc: '드래곤 타입 기술의 위력이 1.5배 증가한다.' },
  flash_fire: { name: '타오르는불꽃', desc: '불꽃 타입 공격을 무효화하고 자신의 불꽃 타입 위력을 1.5배 강화한다.' },
  turboblaze: { name: '터보블레이즈', desc: '상대의 방어계 특성 효과를 무시하고 공격한다.' },
  teravolt: { name: '테라볼티지', desc: '상대의 방어계 특성 효과를 무시하고 공격한다.' },
  drizzle: { name: '잔비', desc: '등장 시 5턴 동안 비를 내리게 한다.' },
  primordial_sea: { name: '시작의바다', desc: '원시회귀 시 시작의바다를 펼쳐 불꽃 공격을 무효화한다.' },
  desolate_land: { name: '끝의대지', desc: '원시회귀 시 끝의대지를 펼쳐 물 공격을 증발시킨다.' },
  air_lock: { name: '에어록', desc: '필드에 있는 동안 모든 날씨의 효과를 무효화한다.' },
  delta_stream: { name: '델타스트림', desc: '메가진화 시 델타스트림을 펼쳐 비행 타입 약점을 제거한다.' },
  fairy_aura: { name: '페어리오라', desc: '양측의 페어리 타입 기술 위력이 1.33배가 된다.' },
  dark_aura: { name: '다크오라', desc: '양측의 악 타입 기술 위력이 1.33배가 된다.' },
  power_construct: { name: '스웜체인지', desc: 'HP가 50% 이하가 되면 지가르데 100%폼으로 변신한다.' },
  intrepid_sword: { name: '불요의검', desc: '첫 등장 시 공격이 1단계 오르며, 1킬 달성 시 검왕으로 각성한다.' },
  dauntless_shield: { name: '불굴의방패', desc: '첫 등장 시 방어가 1단계 오르며, 1킬 달성 시 방패왕으로 각성한다.' },
  unseen_fist: { name: '보이지않는주먹', desc: '직접 접촉 공격이 상대의 방어·킹실드·토치카를 관통한다.' },
  tablets_of_ruin: { name: '재앙의목간', desc: '상대 포켓몬의 공격 수치를 0.75배로 낮춘다.' },
  sword_of_ruin: { name: '재앙의검', desc: '상대 포켓몬의 방어 수치를 0.75배로 낮춘다.' },
  vessel_of_ruin: { name: '재앙의그릇', desc: '상대 포켓몬의 특수공격 수치를 0.75배로 낮춘다.' },
  beads_of_ruin: { name: '재앙의구슬', desc: '상대 포켓몬의 특수방어 수치를 0.75배로 낮춘다.' },
  aura_break: { name: '오라브레이크', desc: '필드의 오라 효과를 역전시켜 페어리·악 위력을 낮춘다.' },
  adaptability: { name: '적응력', desc: '자신과 같은 타입 기술의 자속 보정이 1.5배에서 2배로 증가한다.' },
  pixilate: { name: '페어리스킨', desc: '노말 타입 공격 기술이 페어리 타입으로 변하고 위력이 1.2배 오른다.' },
  shadow_tag: { name: '그림자밟기', desc: '상대의 도주를 봉쇄하고 자신의 공격 위력을 1.15배 높인다.' },
  huge_power: { name: '천하장사', desc: '물리 공격의 실제 공격 수치가 2배가 된다.' },
  guts: { name: '근성', desc: '상태이상일 때 공격이 1.5배가 되며 화상에 의한 공격 하락을 무시한다.' },
  sheer_force: { name: '우격다짐', desc: '추가 효과가 있는 공격 기술의 위력이 1.3배 오른다.' },
  protean: { name: '변환자재', desc: '기술을 사용하기 직전 자신의 타입을 사용하는 기술과 같은 타입으로 바꾼다.' },
  sweet_veil: { name: '스위트베일', desc: '달콤한 베일로 감싸 잠듦 상태에 걸리지 않는다.' },
  orichalcum_pulse: { name: '진홍빛고동', desc: '등장 시 5턴 동안 날씨를 쾌청으로 만들고 쾌청일 때 공격이 1.33배가 된다.' },
  hadron_engine: { name: '하드론엔진', desc: '등장 시 5턴 동안 일렉트릭필드를 전개하고 일렉트릭필드일 때 특수공격이 1.33배가 된다.' },
};

export const SPECIES_ABILITY_MAP: Record<number, AbilityId> = {
  3: 'chlorophyll',
  6: 'solar_power',
  10034: 'tough_claws',
  10035: 'drought',
  9: 'torrent',
  10036: 'mega_launcher',
  18: 'keen_eye',
  25: 'lightning_rod',
  53: 'technician',
  59: 'intimidate',
  65: 'magic_guard',
  67: 'no_guard',
  94: 'cursed_body',
  103: 'chlorophyll',
  130: 'intimidate',
  131: 'water_absorb',
  143: 'thick_fat',
  10143: 'scrappy',
  144: 'pressure',
  145: 'pressure',
  146: 'pressure',
  149: 'multiscale',
  10281: 'multiscale',
  150: 'pressure',
  10043: 'steadfast',
  10044: 'insomnia',
  151: 'synchronize',
  212: 'technician',
  243: 'pressure',
  244: 'pressure',
  245: 'pressure',
  248: 'sand_stream',
  249: 'multiscale',
  250: 'regenerator',
  251: 'natural_cure',
  254: 'overgrow',
  10065: 'lightning_rod',
  257: 'speed_boost',
  282: 'trace',
  302: 'prankster',
  350: 'competitive',
  376: 'clear_body',
  377: 'clear_body',
  378: 'clear_body',
  379: 'clear_body',
  380: 'levitate',
  10062: 'levitate',
  381: 'levitate',
  10063: 'levitate',
  382: 'drizzle',
  10077: 'primordial_sea',
  383: 'drought',
  10078: 'desolate_land',
  384: 'air_lock',
  10079: 'delta_stream',
  385: 'serene_grace',
  386: 'pressure',
  392: 'iron_fist',
  407: 'natural_cure',
  423: 'storm_drain',
  428: 'limber',
  10088: 'scrappy',
  442: 'infiltrator',
  445: 'rough_skin',
  10058: 'sand_force',
  448: 'inner_focus',
  450: 'sand_stream',
  464: 'solid_rock',
  468: 'serene_grace',
  483: 'pressure',
  10245: 'pressure',
  484: 'pressure',
  10246: 'pressure',
  485: 'flash_fire',
  486: 'clear_body',
  487: 'pressure',
  10007: 'levitate',
  488: 'levitate',
  490: 'hydration',
  491: 'bad_dreams',
  493: 'multitype',
  494: 'victory_star',
  547: 'prankster',
  565: 'sturdy',
  569: 'aftermath',
  571: 'illusion',
  584: 'snow_warning',
  601: 'clear_body',
  638: 'justified',
  639: 'justified',
  640: 'justified',
  643: 'turboblaze',
  644: 'teravolt',
  646: 'pressure',
  10022: 'teravolt',
  10023: 'turboblaze',
  647: 'justified',
  649: 'download',
  658: 'protean',
  10117: 'battle_bond',
  671: 'flower_veil',
  681: 'stance_change',
  685: 'sweet_veil',
  715: 'infiltrator',
  716: 'fairy_aura',
  717: 'dark_aura',
  718: 'power_construct',
  10120: 'power_construct',
  719: 'clear_body',
  730: 'liquid_voice',
  748: 'regenerator',
  778: 'disguise',
  802: 'technician',
  807: 'volt_absorb',
  812: 'grassy_surge',
  815: 'libero',
  818: 'sniper',
  823: 'mirror_armor',
  887: 'clear_body',
  888: 'intrepid_sword',
  10188: 'intrepid_sword',
  889: 'dauntless_shield',
  10189: 'dauntless_shield',
  892: 'unseen_fist',
  10191: 'unseen_fist',
  893: 'leaf_guard',
  894: 'transistor',
  895: 'dragons_maw',
  911: 'unaware',
  1001: 'tablets_of_ruin',
  1002: 'sword_of_ruin',
  1003: 'vessel_of_ruin',
  1004: 'beads_of_ruin',
  10006: 'serene_grace',
  10019: 'regenerator',
  10020: 'volt_absorb',
  10021: 'intimidate',
  641: 'prankster',
  642: 'prankster',
  645: 'sheer_force',
  905: 'serene_grace',
  10249: 'clear_body',
  // 7 New Mega Forms
  10049: 'sand_stream', // 메가마기라스
  10076: 'tough_claws', // 메가메타그로스
  10038: 'shadow_tag',  // 메가팬텀
  10059: 'adaptability', // 메가루카리오
  10050: 'speed_boost', // 메가번치코
  10051: 'pixilate',    // 메가가디안
  // Famous Gen 1-8 Pokémon
  34: 'sheer_force',    // 니드킹
  68: 'no_guard',       // 괴력몬
  121: 'natural_cure',  // 아쿠스타
  135: 'volt_absorb',   // 쥬피썬더
  142: 'tough_claws',   // 프테라
  181: 'clear_body',    // 전룡
  184: 'huge_power',    // 마릴리
  196: 'synchronize',   // 에브이
  197: 'synchronize',   // 블래키
  208: 'sheer_force',   // 강철톤
  214: 'guts',          // 헤라크로스
  230: 'sniper',        // 킹드라
  242: 'serene_grace',  // 해피너스
  260: 'torrent',       // 대짱이
  286: 'technician',    // 버섯모
  306: 'sturdy',        // 보스로라
  308: 'huge_power',    // 요가램
  330: 'levitate',      // 플라이곤
  346: 'storm_drain',   // 릴리요
  359: 'justified',     // 앱솔
  373: 'intimidate',    // 보만다
  389: 'overgrow',      // 토대부기
  395: 'competitive',   // 엠페르트
  398: 'intimidate',    // 찌르호크
  405: 'guts',          // 렌트라
  461: 'inner_focus',   // 포푸니라
  466: 'iron_fist',     // 에레키블
  472: 'sand_force',    // 글라이온
  475: 'justified',     // 엘레이드
  497: 'overgrow',      // 샤로다
  530: 'sand_force',    // 몰드류
  567: 'tough_claws',   // 아케오스
  609: 'flash_fire',    // 샹델라
  612: 'turboblaze',    // 액스라이즈
  625: 'inner_focus',   // 절각참
  635: 'levitate',      // 삼삼드래
  637: 'flash_fire',    // 불카모스
  652: 'overgrow',      // 브리가론
  655: 'flash_fire',    // 마폭시
  663: 'keen_eye',      // 파이어로
  700: 'pixilate',      // 님피아
  701: 'unseen_fist',   // 루차불
  706: 'hydration',     // 미끄래곤
  724: 'overgrow',      // 모크나이퍼
  727: 'intimidate',    // 어흥염
  740: 'iron_fist',     // 모단단게
  745: 'tough_claws',   // 루가루암
  768: 'tough_claws',   // 갑주무사
  784: 'sound' in ABILITY_DEFS ? 'clear_body' : 'clear_body', // 짜랑고우거
  849: 'transistor',    // 스트린더
  861: 'prankster',     // 오롱털
  865: 'scrappy',       // 창파나이트
  869: 'flower_veil',   // 마휘핑
  882: 'strong' in ABILITY_DEFS ? 'clear_body' : 'water_absorb', // 어래곤
  884: 'sturdy',        // 두랄루돈
  10152: 'tough_claws', // 루가루암(황혼)
  10104: 'snow_warning',// 알로라 나인테일
  462: 'sturdy',        // 자포코일
  785: 'electric_surge',// 카푸꼬꼬꼭
  890: 'pressure',      // 무한다이노
  10190: 'pressure',    // 무한다이맥스 무한다이노
  1007: 'orichalcum_pulse', // 코라이돈
  1008: 'hadron_engine',    // 미라이돈
};

export const BREAKABLE_ABILITIES = new Set<AbilityId>([
  'thick_fat',
  'multiscale',
  'solid_rock',
  'sturdy',
  'levitate',
  'water_absorb',
  'volt_absorb',
  'flash_fire',
  'storm_drain',
  'lightning_rod',
  'disguise',
  'clear_body',
  'inner_focus',
  'mirror_armor',
  'unaware',
  'limber',
  'insomnia',
  'flower_veil',
  'leaf_guard',
  'sweet_veil',
]);

export function resolvePokemonAbilityId(mon: Pokemon): AbilityId {
  if (mon.berserkZygarde) return 'aura_break';
  if (mon.copiedAbility && mon.copiedAbility in ABILITY_DEFS) {
    return mon.copiedAbility as AbilityId;
  }
  if (mon.id === 10117 || mon.battleBond || mon.sawyerBondUpgraded) {
    return 'battle_bond';
  }
  if (mon.id === 658 && mon.abilityId && mon.abilityId in ABILITY_DEFS) {
    return mon.abilityId as AbilityId;
  }
  if (mon.abilityId && mon.abilityId in ABILITY_DEFS) {
    // Allow form overrides to always win over stale abilityId
    const formMapped = SPECIES_ABILITY_MAP[mon.id];
    return formMapped ?? (mon.abilityId as AbilityId);
  }
  return SPECIES_ABILITY_MAP[mon.id] ?? 'clear_body';
}

export function getPokemonAbilityDef(mon: Pokemon): AbilityDef {
  return ABILITY_DEFS[resolvePokemonAbilityId(mon)];
}

export function isAirLockActive(a?: Pokemon | null, b?: Pokemon | null): boolean {
  return Boolean(
    (a && a.hp > 0 && resolvePokemonAbilityId(a) === 'air_lock') ||
      (b && b.hp > 0 && resolvePokemonAbilityId(b) === 'air_lock')
  );
}

export function getEffectiveWeatherType(
  weather: WeatherState | null | undefined,
  a?: Pokemon | null,
  b?: Pokemon | null
): WeatherType | undefined {
  if (!weather) return undefined;
  if (isAirLockActive(a, b)) return undefined;
  return weather.type;
}

export function getEffectiveMoveType(move: Move, attacker: Pokemon): PokemonType {
  const atkAb = resolvePokemonAbilityId(attacker);
  if (atkAb === 'liquid_voice' && move.sound && move.cat !== '변화') {
    return '물';
  }
  if (atkAb === 'pixilate' && move.type === '노말' && move.cat !== '변화') {
    return '페어리';
  }
  return move.type;
}

export function getEffectiveMoveAcc(
  move: Move,
  attacker: Pokemon,
  attackerTeam?: Pokemon[]
): number {
  const isPrimalKyogre = Boolean(attacker.primal) || attacker.id === 10077;
  if (move.name === '근원의파동' && isPrimalKyogre) {
    return Math.max(move.acc, 95);
  }
  const isPrimalGroudon = Boolean(attacker.primal) || attacker.id === 10078;
  if (move.name === '단애의칼' && isPrimalGroudon) {
    return Math.max(move.acc, 95);
  }
  if (
    move.name === '다크홀' &&
    attackerTeam &&
    hasDarkraiCresseliaSynergy(attackerTeam)
  ) {
    return Math.max(move.acc, 95);
  }
  return move.acc;
}

export function isDefenderAbilityBroken(attacker: Pokemon, defenderAb: AbilityId): boolean {
  const atkAb = resolvePokemonAbilityId(attacker);
  if (atkAb === 'turboblaze' || atkAb === 'teravolt') {
    return BREAKABLE_ABILITIES.has(defenderAb);
  }
  return false;
}

export function calcTypeEffectivenessWithAbility(
  move: Move,
  attacker: Pokemon,
  defender: Pokemon,
  wType?: WeatherType,
  forceSuperEffective = false
): number {
  const effType = getEffectiveMoveType(move, attacker);
  const atkAb = resolvePokemonAbilityId(attacker);
  const defAbRaw = resolvePokemonAbilityId(defender);
  const defBroken = isDefenderAbilityBroken(attacker, defAbRaw);
  const defAb = defBroken ? null : defAbRaw;

  if (defAb === 'levitate' && effType === '땅' && !move.hitFly) {
    return forceSuperEffective ? 2 : 0;
  }

  const types = defender.roosted
    ? defender.tp.filter((t) => t !== '비행')
    : defender.tp;
  if (types.length === 0) return forceSuperEffective ? 2 : 1;

  const rawEf = types.reduce((acc, t) => {
    let mult = move.freezeDry && t === '물' ? 2 : (CH[effType]?.[t] ?? 1);
    if (move.hitFly && t === '비행' && mult === 0) {
      mult = 1;
    }
    if (atkAb === 'scrappy' && t === '고스트' && (effType === '노말' || effType === '격투')) {
      mult = 1;
    }
    if (wType === 'DELTA' && t === '비행' && mult > 1) {
      mult = 1;
    }
    return acc * mult;
  }, 1);

  return forceSuperEffective ? Math.max(2, rawEf) : rawEf;
}

export const stageMod = (s: number): number =>
  s >= 0 ? (2 + s) / 2 : 2 / (2 - s);

export function getEffectiveSpeed(
  mon: Pokemon,
  weather: WeatherState | null | undefined,
  opponent?: Pokemon | null
): number {
  const ab = resolvePokemonAbilityId(mon);
  const wType = getEffectiveWeatherType(weather, mon, opponent);
  let spe = mon.st.spe * stageMod(mon.stg.spe);
  if (mon.sts === 'PAR') spe *= 0.5;
  if (ab === 'chlorophyll' && (wType === 'SUN' || wType === 'SUN_EX')) spe *= 2;
  return spe;
}

export function canInflictStatus(
  target: Pokemon,
  status: Exclude<StatusCondition, 0>,
  weather: WeatherState | null | undefined,
  attacker?: Pokemon | null,
  terrain?: TerrainState | null
): { ok: boolean; reason?: string } {
  if (target.sts) return { ok: false };
  if (status === 'BRN' && target.tp.includes('불꽃')) return { ok: false };
  if (status === 'PAR' && target.tp.includes('전기')) return { ok: false };
  if ((status === 'PSN' || status === 'TOX') && (target.tp.includes('독') || target.tp.includes('강철'))) {
    return { ok: false };
  }
  if (status === 'FRZ' && target.tp.includes('얼음')) return { ok: false };
  if (terrain?.type === 'ELECTRIC' && status === 'SLP') {
    return { ok: false, reason: '일렉트릭필드의 전기 자극으로 잠들지 않는다!' };
  }

  const ab = resolvePokemonAbilityId(target);
  const broken = attacker ? isDefenderAbilityBroken(attacker, ab) : false;
  if (!broken) {
    if (ab === 'limber' && status === 'PAR') {
      return { ok: false, reason: `${target.nm}의 유연 특성으로 마비에 걸리지 않는다!` };
    }
    if (ab === 'insomnia' && status === 'SLP') {
      return { ok: false, reason: `${target.nm}의 불면 특성으로 잠들지 않는다!` };
    }
    if (ab === 'sweet_veil' && status === 'SLP') {
      return { ok: false, reason: `${target.nm}의 스위트베일 특성으로 잠들지 않는다!` };
    }
    if (ab === 'flower_veil' && target.tp.includes('풀')) {
      return { ok: false, reason: `${target.nm}의 플라워베일로 상태이상을 막아냈다!` };
    }
    const wType = getEffectiveWeatherType(weather, target, attacker);
    if (ab === 'leaf_guard' && (wType === 'SUN' || wType === 'SUN_EX')) {
      return { ok: false, reason: `${target.nm}의 리프가드로 상태이상을 막아냈다!` };
    }
  }
  return { ok: true };
}

export interface DamageCalcResult {
  dmg: number;
  ef: number;
  cr: boolean;
  msHit: boolean;
  solidRockHit: boolean;
  thickFatHit: boolean;
  sturdyTriggered: boolean;
}

export function computeDamageWithAbilities(params: {
  a: Pokemon;
  d: Pokemon;
  m: Move;
  weather: WeatherState | null | undefined;
  terrain: TerrainState | null | undefined;
  defScreens: EnemyScreens;
  ruinousComplete?: boolean;
  forceSuperEffective?: boolean;
}): DamageCalcResult {
  const { a, d, m, weather, terrain, defScreens, forceSuperEffective } = params;
  const wType = getEffectiveWeatherType(weather, a, d);
  const moveType = getEffectiveMoveType(m, a);
  const atkAb = resolvePokemonAbilityId(a);
  const defAbRaw = resolvePokemonAbilityId(d);
  const defBroken = isDefenderAbilityBroken(a, defAbRaw);
  const defAb = defBroken ? null : defAbRaw;

  const ef = calcTypeEffectivenessWithAbility(m, a, d, wType, Boolean(forceSuperEffective));
  if (m.halveHp) {
    return {
      dmg: ef > 0 ? Math.max(1, Math.floor(params.ruinousComplete ? (d.hp * 2) / 3 : d.hp / 2)) : 0,
      ef,
      cr: false,
      msHit: false,
      solidRockHit: false,
      thickFatHit: false,
      sturdyTriggered: false,
    };
  }

  if ((wType === 'RAIN' && moveType === '불꽃') || (wType === 'SUN_EX' && moveType === '물')) {
    return {
      dmg: 0,
      ef,
      cr: false,
      msHit: false,
      solidRockHit: false,
      thickFatHit: false,
      sturdyTriggered: false,
    };
  }

  const ph = m.cat === '물리';
  const defSidePhysical = ph || Boolean(m.useDef);
  const cr = m.ac ? true : Math.random() < (m.hc ? 1 / 8 : 1 / 24);

  // Unaware or ignoreTargetStages (e.g. Darkest Lariat) ignores foe's stat stages
  let as = defAb === 'unaware' ? 0 : m.bodyPress ? a.stg.def : ph ? a.stg.atk : a.stg.spa;
  let ds = atkAb === 'unaware' || m.ignoreTargetStages ? 0 : defSidePhysical ? d.stg.def : d.stg.spd;

  if (cr) {
    if (as < 0) as = 0;
    if (ds > 0) ds = 0;
  }

  let baseAtkStat = m.bodyPress
    ? a.st.def
    : (ph ? a.st.atk : a.st.spa) * (a.lb && a.id === 25 ? 2 : 1);
  if (ph && !m.bodyPress && atkAb === 'huge_power') {
    baseAtkStat *= 2;
  }
  if (ph && !m.bodyPress && atkAb === 'guts' && a.sts !== 0) {
    baseAtkStat *= 1.5;
  }
  if (ph && !m.bodyPress && atkAb === 'orichalcum_pulse' && (wType === 'SUN' || wType === 'SUN_EX')) {
    baseAtkStat *= 1.333;
  }
  if (!ph && !m.bodyPress && atkAb === 'hadron_engine' && terrain?.type === 'ELECTRIC') {
    baseAtkStat *= 1.333;
  }
  let baseDefStat = defSidePhysical ? d.st.def : d.st.spd;

  // Solar Power boosts SpA in Sun
  if (!ph && !m.bodyPress && atkAb === 'solar_power' && (wType === 'SUN' || wType === 'SUN_EX')) {
    baseAtkStat *= 1.5;
  }
  // Sandstorm SpD 1.5x boost for Rock types
  if (!defSidePhysical && wType === 'SAND' && d.tp.includes('바위')) {
    baseDefStat *= 1.5;
  }

  // Ruin abilities (Paldea Treasures)
  if (ph && defAb === 'tablets_of_ruin' && atkAb !== 'tablets_of_ruin') {
    baseAtkStat *= 0.75;
  }
  if (!ph && !m.bodyPress && defAb === 'vessel_of_ruin' && atkAb !== 'vessel_of_ruin') {
    baseAtkStat *= 0.75;
  }
  if (defSidePhysical && atkAb === 'sword_of_ruin' && defAb !== 'sword_of_ruin') {
    baseDefStat *= 0.75;
  }
  if (!defSidePhysical && atkAb === 'beads_of_ruin' && defAb !== 'beads_of_ruin') {
    baseDefStat *= 0.75;
  }

  const A = baseAtkStat * stageMod(as);
  const D = Math.max(1, baseDefStat * stageMod(ds));

  let pw =
    m.power *
    (m.hpScale ? Math.max(0.1, a.hp / a.maxHp) : 1) *
    (m.hex && d.sts !== 0 ? 2 : 1) *
    (m.knockOff && !d.knocked ? 1.5 : 1);

  // Ability power multipliers
  if (atkAb === 'tough_claws' && m.ct) pw *= 1.3;
  if (atkAb === 'technician' && m.power > 0 && m.power <= 60) pw *= 1.5;
  if (atkAb === 'iron_fist' && m.punch) pw *= 1.2;
  if (atkAb === 'mega_launcher' && m.pl) pw *= 1.5;
  if (atkAb === 'pixilate' && m.type === '노말' && m.cat !== '변화') pw *= 1.2;
  if (atkAb === 'shadow_tag') pw *= 1.15;
  if (atkAb === 'sheer_force' && m.ef) pw *= 1.3;
  if (atkAb === 'transistor' && moveType === '전기') pw *= 1.3;
  if (atkAb === 'dragons_maw' && moveType === '드래곤') pw *= 1.5;
  if (atkAb === 'overgrow' && moveType === '풀' && a.hp <= a.maxHp / 3) pw *= 1.5;
  if (atkAb === 'torrent' && moveType === '물' && a.hp <= a.maxHp / 3) pw *= 1.5;
  if (atkAb === 'flash_fire' && a.flashFireBoosted && moveType === '불꽃') pw *= 1.5;
  if (atkAb === 'sand_force' && wType === 'SAND' && (moveType === '바위' || moveType === '땅' || moveType === '강철')) {
    pw *= 1.3;
  }
  if (terrain?.type === 'GRASSY' && moveType === '풀') pw *= 1.3;
  if (terrain?.type === 'GRASSY' && m.name === '지진') pw *= 0.5;
  if (terrain?.type === 'ELECTRIC' && moveType === '전기') pw *= 1.3;
  if (m.superBoost && ef >= 2) pw *= 1.333;

  // Fairy Aura / Dark Aura / Aura Break
  const hasAuraBreak = atkAb === 'aura_break' || defAbRaw === 'aura_break';
  if (moveType === '페어리' && (atkAb === 'fairy_aura' || defAbRaw === 'fairy_aura')) {
    pw *= hasAuraBreak ? 0.75 : 1.33;
  }
  if (moveType === '악' && (atkAb === 'dark_aura' || defAbRaw === 'dark_aura')) {
    pw *= hasAuraBreak ? 0.75 : 1.33;
  }

  let b = Math.floor((22 * pw * (A / D)) / 50 + 2);
  if (cr) b = Math.floor(b * (atkAb === 'sniper' ? 2.25 : 1.5));
  b = Math.floor(b * (0.85 + Math.random() * 0.15));

  let st = 1;
  const io = a.ot.includes(moveType);
  const it = a.tera && a.tt === moveType;
  if (atkAb === 'adaptability') {
    if (it && io) st = 2.25;
    else if (it || io) st = 2;
  } else {
    if (it && io) st = 2;
    else if (it || io) st = 1.5;
  }

  let dmg = Math.floor(b * st * ef);

  if (wType === 'SUN' || wType === 'SUN_EX') {
    if (moveType === '불꽃') dmg = Math.floor(dmg * 1.5);
    else if (wType === 'SUN' && moveType === '물') dmg = Math.floor(dmg * 0.5);
  } else if ((wType === 'RAIN' || wType === 'RAIN_BASE') && moveType === '물') {
    dmg = Math.floor(dmg * 1.5);
  } else if (wType === 'RAIN_BASE' && moveType === '불꽃') {
    dmg = Math.floor(dmg * 0.5);
  }

  if (ph && a.sts === 'BRN' && atkAb !== 'guts') dmg = Math.floor(dmg * 0.5);
  if (!cr && atkAb !== 'infiltrator') {
    if (!ph && defScreens.ls > 0) dmg = Math.floor(dmg * 0.5);
    if (ph && defScreens.rf > 0) dmg = Math.floor(dmg * 0.5);
  }

  const thickFatHit = defAb === 'thick_fat' && (moveType === '불꽃' || moveType === '얼음') && ef > 0;
  if (thickFatHit) dmg = Math.floor(dmg * 0.5);

  const solidRockHit = defAb === 'solid_rock' && ef >= 2;
  if (solidRockHit) dmg = Math.floor(dmg * 0.75);

  const msHit = defAb === 'multiscale' && d.hp === d.maxHp && ef > 0;
  if (msHit) dmg = Math.floor(dmg * 0.5);

  if (ef > 0 && dmg < 1) dmg = 1;

  let sturdyTriggered = false;
  if (defAb === 'sturdy' && d.hp === d.maxHp && dmg >= d.hp && !m.mh && !m.h2 && !m.h3) {
    dmg = d.hp - 1;
    sturdyTriggered = true;
  }

  return { dmg, ef, cr, msHit, solidRockHit, thickFatHit, sturdyTriggered };
}
