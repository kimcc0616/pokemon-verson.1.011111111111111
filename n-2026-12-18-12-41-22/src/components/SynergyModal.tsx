import React, { useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import {
  KELDEO_ID,
  MEW_ID,
  getCanonicalSpeciesId,
  hasAllJohtoBeasts,
  hasAllLegendaryBirds,
  hasAllRuinousQuartet,
  hasAllTherianForcesSynergy,
  hasDarkraiCresseliaSynergy,
  hasFullRegiParty,
  hasJohtoTowerSynergy,
  hasMewSuperEffectiveSynergy,
  hasSwordsOfJusticeSynergy,
  hasWeatherTrioSynergy,
  hasWishSeaForestSynergy,
  hasXerneasYveltalSynergy,
  hasZacianZamazentaSynergy,
} from '../data/pokemonData';
import type { Pokemon } from '../types/battle';

export interface SynergyTeamOption {
  id: string;
  label: string;
  team: Pokemon[];
}

interface SynergyModalProps {
  team: Pokemon[];
  teams?: SynergyTeamOption[];
  initialTeamId?: string;
  onClose: () => void;
}

interface SynergyMemberChip {
  id: number;
  name: string;
  optional?: boolean;
}

interface SynergyEntry {
  id: string;
  title: string;
  subtitle: string;
  accentBorder: string;
  accentBg: string;
  badgeText: string;
  active: boolean;
  progressText: string;
  members: SynergyMemberChip[];
  effects: string[];
}

export const SynergyModal: React.FC<SynergyModalProps> = ({
  team,
  teams,
  initialTeamId,
  onClose,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    () => initialTeamId ?? teams?.[0]?.id ?? 'default'
  );
  const activeTeam = useMemo(() => {
    if (!teams || teams.length === 0) return team;
    return teams.find((t) => t.id === selectedTeamId)?.team ?? teams[0].team;
  }, [team, teams, selectedTeamId]);

  const ownedCanonIds = useMemo(() => {
    const set = new Set<number>();
    for (const m of activeTeam) {
      set.add(getCanonicalSpeciesId(m.id));
    }
    return set;
  }, [activeTeam]);

  const synergies: SynergyEntry[] = useMemo(() => {
    const hasCount = (ids: number[]) => ids.filter((id) => ownedCanonIds.has(id)).length;

    const regiIds = [486, 377, 378, 379, 894, 895];
    const regiOwned = hasCount(regiIds);
    const regiActive = hasFullRegiParty(activeTeam);

    const birdIds = [144, 145, 146];
    const birdOwned = hasCount(birdIds);
    const birdsActive = hasAllLegendaryBirds(activeTeam);
    const mewSuperActive = hasMewSuperEffectiveSynergy(activeTeam);

    const ruinIds = [1001, 1002, 1003, 1004];
    const ruinOwned = hasCount(ruinIds);
    const ruinActive = hasAllRuinousQuartet(activeTeam);

    const xyActive = hasXerneasYveltalSynergy(activeTeam);
    const xyOwned = hasCount([716, 717]);

    const latiActive = ownedCanonIds.has(380) && ownedCanonIds.has(381);
    const latiOwned = hasCount([380, 381]);

    const hasKyurem = ownedCanonIds.has(646);
    const hasReshiram = ownedCanonIds.has(643);
    const hasZekrom = ownedCanonIds.has(644);
    const kyuremActive =
      hasKyurem &&
      (hasReshiram ||
        hasZekrom ||
        activeTeam.some((m) => getCanonicalSpeciesId(m.id) === 646 && Boolean(m.kyuremForm)));
    const kyuremOwned = (hasKyurem ? 1 : 0) + (hasReshiram || hasZekrom ? 1 : 0);

    const creationIds = [483, 484, 487];
    const creationOwned = hasCount(creationIds);
    const hasArceus = ownedCanonIds.has(493);
    const creationActive =
      (creationOwned >= 2 && hasArceus) ||
      activeTeam.filter((m) => [10245, 10246, 10007].includes(m.id)).length >= 2;

    const galarsActive = hasZacianZamazentaSynergy(activeTeam);
    const galarsOwned = hasCount([888, 889]);

    const wishActive = hasWishSeaForestSynergy(activeTeam);
    const wishOwned = hasCount([385, 490, 251]);

    const forcesActive = hasAllTherianForcesSynergy(activeTeam);
    const forcesOwned = hasCount([641, 642, 645, 905]);

    const weatherTrioActive = hasWeatherTrioSynergy(activeTeam);
    const weatherTrioOwned = hasCount([382, 383, 384]);

    const darkraiCresseliaActive = hasDarkraiCresseliaSynergy(activeTeam);
    const darkraiCresseliaOwned = hasCount([488, 491]);

    const johtoBeastsActive = hasAllJohtoBeasts(activeTeam);
    const johtoTowerFull = hasJohtoTowerSynergy(activeTeam);
    const johtoBeastsOwned = hasCount([243, 244, 245]);

    const swordsActive = hasSwordsOfJusticeSynergy(activeTeam);
    const swordsOwned = hasCount([638, 639, 640]);
    const hasKeldeo = ownedCanonIds.has(KELDEO_ID);

    return [
      {
        id: 'REGI',
        title: '고대의 기운 (레지시리즈)',
        subtitle: '레지기가스 + 5레지 전원 집합',
        accentBorder: 'border-amber-400/75',
        accentBg: 'from-amber-950/65 to-slate-900/90',
        badgeText: '레지 공명',
        active: regiActive,
        progressText: regiActive ? '발동 중' : `${regiOwned} / 6마리 보유`,
        members: [
          { id: 486, name: '레지기가스' },
          { id: 377, name: '레지락' },
          { id: 378, name: '레지아이스' },
          { id: 379, name: '레지스틸' },
          { id: 894, name: '레지에레키' },
          { id: 895, name: '레지드래고' },
        ],
        effects: [
          '6마리가 모두 모여 레지 공명 · 고대의 기운 발동 시 로마어와 타입 아우라 발현',
          '레지기가스 등장 시 공격 · 방어가 +3단계 상승 (슬로스타트 해제)',
          '레지기가스가 공격할 때 50% 확률로 5레지 중 1마리가 출현해 합동 공격',
        ],
      },
      {
        id: 'BIRDS_MEW',
        title: '모든 포켓몬의 유전자',
        subtitle: '프리져 · 썬더 · 파이어 3마리 모임',
        accentBorder: 'border-pink-400/75',
        accentBg: 'from-fuchsia-950/60 to-slate-900/90',
        badgeText: '모든 포켓몬의 유전자',
        active: birdsActive,
        progressText: birdsActive
          ? mewSuperActive
            ? '최대 공명 중 (뮤 상성 2배)'
            : '발동 중'
          : `${birdOwned} / 3마리 보유`,
        members: [
          { id: 144, name: '프리져' },
          { id: 145, name: '썬더' },
          { id: 146, name: '파이어' },
          { id: MEW_ID, name: '뮤', optional: true },
          { id: 150, name: '뮤츠', optional: true },
        ],
        effects: [
          '전설의 새 출전 시 앞쪽에 뮤가 부유하며 같은 기술로 추가 합동 공격',
          '싱글 최초 달성 시 뮤·뮤츠가 파티에 합류하며, 뮤츠는 메가진화 X/Y 선택 가능',
          '프리져·파이어·썬더·뮤츠가 모두 파티에 있으면(기절 포함) 뮤의 모든 기술이 효과가 굉장함',
        ],
      },
      {
        id: 'RUINOUS',
        title: '재앙의파편 (사흉수 공명)',
        subtitle: '팔데아의 재앙 포켓몬 4마리 집합',
        accentBorder: 'border-rose-500/75',
        accentBg: 'from-rose-950/65 to-zinc-950/95',
        badgeText: '재앙의파편',
        active: ruinActive,
        progressText: ruinActive ? '발동 중' : `${ruinOwned} / 4마리 보유`,
        members: [
          { id: 1001, name: '총지엔' },
          { id: 1002, name: '파오젠' },
          { id: 1003, name: '딩루' },
          { id: 1004, name: '위유이' },
        ],
        effects: [
          '사흉수 전원 최대 체력 +50 영구 강화',
          '전용기 카타스트로피가 상대 남은 HP의 2/3를 깎는 강력한 피해로 상승',
          '사흉수가 필드에 등장할 때마다 공격 · 특수공격 1랭크업 및 검붉은 재앙 배경으로 변화',
          '사흉수의 모든 기술 이펙트 색상이 검붉은 재앙 색채로 변화',
        ],
      },
      {
        id: 'XY_SYNERGY',
        title: '생명의 대칭 (제르네아스 × 이벨타르)',
        subtitle: '생명과 파괴의 칼로스 전설 공명',
        accentBorder: 'border-emerald-400/75',
        accentBg: 'from-emerald-950/55 via-slate-900/90 to-rose-950/55',
        badgeText: '생명 × 파괴',
        active: xyActive,
        progressText: xyActive ? '발동 중' : `${xyOwned} / 2마리 보유`,
        members: [
          { id: 716, name: '제르네아스' },
          { id: 717, name: '이벨타르' },
        ],
        effects: [
          '제르네아스가 상대 KO 시: 이벨타르가 날아와 전장을 3턴간 죽음의 대지 + 핏빛달로 변경',
          '핏빛달 날씨에서 제르네아스가 공격할 때마다 이벨타르가 위력 90 악 타입 특수기 「종말의구체」 지원',
          '이벨타르가 상대 KO 시: 제르네아스가 등장해 전장을 3턴간 세계수 + 생명의수렵으로 변경',
          '생명의수렵 날씨에서 이벨타르가 공격할 때마다 제르네아스가 이벨타르의 체력을 1/3 회복',
        ],
      },
      {
        id: 'LATI_PAIR',
        title: '공명 메가진화 (라티아스 × 라티오스)',
        subtitle: '무한 포켓몬의 남매 공명',
        accentBorder: 'border-sky-400/75',
        accentBg: 'from-sky-950/60 to-indigo-950/85',
        badgeText: '공명 메가',
        active: latiActive,
        progressText: latiActive ? '발동 중' : `${latiOwned} / 2마리 보유`,
        members: [
          { id: 380, name: '라티아스' },
          { id: 381, name: '라티오스' },
        ],
        effects: [
          '라티아스의 「미스트볼」 사용 시 라티오스가 등장해 「라스트퍼지」 합동 공격',
          '라티오스의 「라스트퍼지」 사용 시 라티아스가 체력 1/3 회복 지원',
          '미스트볼 · 라스트퍼지 누적 3회 사용 시 라티아스·라티오스 모두 자동 메가진화',
        ],
      },
      {
        id: 'KYUREM_FUSION',
        title: '유전자쐐기 합체 (큐레무 공명)',
        subtitle: '큐레무 + 레시라무 또는 제크로무',
        accentBorder: 'border-cyan-400/75',
        accentBg: 'from-cyan-950/60 to-slate-900/90',
        badgeText: '흡수 합체',
        active: kyuremActive,
        progressText: kyuremActive ? '합체 가능/완료' : `${kyuremOwned} / 2 조건`,
        members: [
          { id: 646, name: '큐레무' },
          { id: 643, name: '레시라무', optional: true },
          { id: 644, name: '제크로무', optional: true },
        ],
        effects: [
          '기믹 버튼으로 레시라무(화이트큐레무 · 콜드플레어) 또는 제크로무(블랙큐레무 · 프리즈볼트)와 합체',
          '합체 시 종족값 대폭 상승 및 체력 +120 증가',
        ],
      },
      {
        id: 'ARCEUS_TRIO',
        title: '시공 창조신 각성 (오리진폼 & 아르세우스)',
        subtitle: '디아루가 · 펄기아 · 기라티나 중 2마리 보유',
        accentBorder: 'border-yellow-400/75',
        accentBg: 'from-yellow-950/55 to-slate-900/90',
        badgeText: '창조신 이벤트',
        active: creationActive,
        progressText: creationActive ? '각성 완료' : `${creationOwned} / 2마리 (이벤트 조건)`,
        members: [
          { id: 483, name: '디아루가' },
          { id: 484, name: '펄기아' },
          { id: 487, name: '기라티나' },
          { id: 493, name: '아르세우스', optional: true },
        ],
        effects: [
          '싱글 모드에서 디아루가·펄기아·기라티나 중 2마리만 모이면 아르세우스 강림 이벤트 즉시 발동',
          '세 포켓몬이 모두 오리진폼으로 각성하며 멀티타입 아르세우스가 파티에 합류',
        ],
      },
      {
        id: 'GALAR_HEROES',
        title: '가라르 영웅 공명 (자시안 × 자마젠타)',
        subtitle: '전설의 검과 방패의 동시 집합',
        accentBorder: 'border-indigo-400/75',
        accentBg: 'from-indigo-950/60 via-slate-900/90 to-rose-950/55',
        badgeText: '영웅 각성',
        active: galarsActive,
        progressText: galarsActive ? '발동 중' : `${galarsOwned} / 2마리 보유`,
        members: [
          { id: 888, name: '자시안' },
          { id: 889, name: '자마젠타' },
          { id: 890, name: '무한다이노', optional: true },
        ],
        effects: [
          '상대 포켓몬을 쓰러뜨리지 않아도 즉시 검왕 자시안 · 방패왕 자마젠타로 각성',
          '자시안 또는 자마젠타가 필드에 등장할 때마다 공격 +1 · 방어 +1 랭크업',
          '자시안 · 자마젠타 집합 시 땅에서 재앙 기둥빔이 솟구치며 초전설 「무한다이노」 영입 이벤트 발동 (기믹: 무한다이맥스)',
        ],
      },
      {
        id: 'WISH_TRIO',
        title: '소원 · 바다 · 숲의 환상 (지라치 × 마나피 × 세레비)',
        subtitle: '세 환상의 포켓몬 수호 공명',
        accentBorder: 'border-teal-300/75',
        accentBg: 'from-teal-950/60 via-slate-900/90 to-amber-950/55',
        badgeText: '환상 수호',
        active: wishActive,
        progressText: wishActive ? '발동 중' : `${wishOwned} / 3마리 보유`,
        members: [
          { id: 385, name: '지라치' },
          { id: 490, name: '마나피' },
          { id: 251, name: '세레비' },
        ],
        effects: [
          '셋 중 필드에 나온 포켓몬이 기절 직전 체력을 1 남기고 버팀 (배틀당 1회)',
          '파티의 나머지 두 마리가 상대 트레이너를 향해 출현: 지라치는 「파멸의소원」, 마나피는 「파도타기」 사용',
          '세레비의 치유로 체력을 1 남긴 포켓몬의 최대 HP 2/3 회복',
        ],
      },
      {
        id: 'FORCES_THERIAN',
        title: '화신의 계약 (로스 사신 영물폼 각성)',
        subtitle: '토네로스 · 볼트로스 · 랜드로스 · 러브로스 영물폼 4마리 집합',
        accentBorder: 'border-emerald-400/75',
        accentBg: 'from-emerald-950/60 via-slate-900/90 to-pink-950/55',
        badgeText: '화신의 계약',
        active: forcesActive,
        progressText: forcesActive ? '발동 중' : `${forcesOwned} / 4마리 보유`,
        members: [
          { id: 641, name: '토네로스' },
          { id: 642, name: '볼트로스' },
          { id: 645, name: '랜드로스' },
          { id: 905, name: '러브로스' },
        ],
        effects: [
          '토네로스 · 볼트로스 · 랜드로스 화신폼 3마리가 모이면 모두 영물폼으로 변신하고 러브로스(영물폼) 영입 이벤트 발동',
          '영물폼 4마리가 모두 모이면 「화신의 계약」이 활성화되어 배틀 HUD 타입 옆에 표시됨',
          '로스 시리즈 출전 중 턴 종료 시 상대에게 상태이상·혼란이 없으면 100% 확률로 구름 소환 → 마비(거대 낙뢰) · 혼란(날카로운 거대 태풍) · 독(보라색 산성비) 부여',
        ],
      },
      {
        id: 'WEATHER_TRIO',
        title: '세계의 균형 (가이오가 × 그란돈 × 레쿠쟈)',
        subtitle: '호연 초전설 3마리 동시 집합',
        accentBorder: 'border-amber-400/80',
        accentBg: 'from-sky-950/60 via-slate-900/90 to-emerald-950/60',
        badgeText: '세계의 균형',
        active: weatherTrioActive,
        progressText: weatherTrioActive ? '발동 중' : `${weatherTrioOwned} / 3마리 보유`,
        members: [
          { id: 382, name: '가이오가' },
          { id: 383, name: '그란돈' },
          { id: 384, name: '레쿠쟈' },
        ],
        effects: [
          '발동 중 출전 포켓몬에 따라 전장 배경 자동 전환 (가이오가: 심해 · 그란돈: 화산지대 · 레쿠쟈: 천공 위)',
          '가이오가 또는 그란돈이 기술을 사용할 때마다 50% 확률로 레쿠쟈가 좌측 상단에서 별빛과 함께 출현',
          '레쿠쟈 주위를 공전하던 작은 운석 5개가 하나씩 왼쪽으로 회전한 뒤 직선으로 날아가 폭발하며 수증기와 별가루 생성',
          '전장이 행성 없는 검은 은하로 물들며 불타는 아우라를 두른 거대 운석이 낙하해 균열·노란 섬광 후 대폭발 피해',
        ],
      },
      {
        id: 'DARKRAI_CRESSELIA',
        title: '신월과 만월 (다크라이 × 크레세리아)',
        subtitle: '악몽의 신월과 초승달 수호의 공명',
        accentBorder: 'border-indigo-400/80',
        accentBg: 'from-indigo-950/70 via-slate-950/95 to-fuchsia-950/55',
        badgeText: '신월과 만월',
        active: darkraiCresseliaActive,
        progressText: darkraiCresseliaActive ? '발동 중' : `${darkraiCresseliaOwned} / 2마리 보유`,
        members: [
          { id: 488, name: '크레세리아' },
          { id: 491, name: '다크라이' },
        ],
        effects: [
          '다크라이가 상대를 잠듦(수면) 상태로 만들면 화면이 몽환적인 어두운 밤으로 변하고 초승달이 내려오며, 「초승달의기도」 기술 효과가 발동해 다크라이의 체력·상태이상을 회복',
          '크레세리아가 기술을 사용할 때마다 50% 확률로 다크라이가 텔레포트해 나와 배경을 검은 공허로 바꾼 뒤 「다크홀」을 시전해 상대를 잠듦 상태로 만듦',
          '필드 등장 시 크레세리아는 별빛과 초승달 아이콘, 다크라이는 검은 입자와 검은 눈 아이콘 발현',
        ],
      },
      {
        id: 'JOHTO_TOWER',
        title: '불탄탑의 공명 (삼신수 × 칠색조 · 루기아)',
        subtitle: '라이코 · 엔테이 · 스이쿤 3마리 모임',
        accentBorder: 'border-orange-400/80',
        accentBg: 'from-orange-950/65 via-slate-900/95 to-sky-950/65',
        badgeText: '삼신수 강림',
        active: johtoBeastsActive,
        progressText: johtoTowerFull
          ? '발동 중 (칠색조·루기아 합류)'
          : johtoBeastsActive
            ? '삼신수 모임!'
            : `${johtoBeastsOwned} / 3마리 보유`,
        members: [
          { id: 243, name: '라이코' },
          { id: 244, name: '엔테이' },
          { id: 245, name: '스이쿤' },
          { id: 250, name: '칠색조', optional: true },
          { id: 249, name: '루기아', optional: true },
        ],
        effects: [
          '준전설 뽑기에서 라이코 · 엔테이 · 스이쿤 3마리가 모두 파티에 모이면 시너지가 발동해 강림 연출 창이 열림',
          '왼쪽의 타오르는 불꽃 속 노란 칠색조 눈빛, 오른쪽의 회색 폭풍 속 푸른 루기아 눈빛이 빛난 뒤 칠색조와 루기아가 파티에 합류',
          '발동 중 출전 시 칠색조는 이글거리는 태양지대, 루기아는 폭풍우 치는 바닷가로 전장 배경 자동 전환',
          '칠색조와 루기아는 초전설 뽑기에서는 등장하지 않으며, 성도 삼신수 공명을 통해서만 영입 가능',
          '배틀 중 라이코 · 엔테이 · 스이쿤 3마리가 모두 쓰러졌을 때, 루기아와 칠색조의 힘으로 세 마리 중 1마리를 선택해 체력 100%로 부활 (배틀당 1회)',
        ],
      },
      {
        id: 'SWORDS_OF_JUSTICE',
        title: '성검사의 맹세 (코바르온 · 테라키온 · 비리디온 → 케르디오)',
        subtitle: '하나지방 성검사 트리오 집합',
        accentBorder: 'border-cyan-400/80',
        accentBg: 'from-cyan-950/65 via-slate-900/95 to-amber-950/45',
        badgeText: '성검사 공명',
        active: swordsActive,
        progressText:
          swordsActive && hasKeldeo
            ? '발동 중 (케르디오 합류)'
            : swordsActive
              ? '성검사 모임!'
              : `${swordsOwned} / 3마리 보유`,
        members: [
          { id: 638, name: '코바르온' },
          { id: 639, name: '테라키온' },
          { id: 640, name: '비리디온' },
          { id: KELDEO_ID, name: '케르디오', optional: true },
        ],
        effects: [
          '준전설 뽑기에서 코바르온 · 테라키온 · 비리디온 3마리가 모두 파티에 모이면 검의 빛이 화면을 가로로 가르며 영입 이벤트 창이 열림',
          '하늘에서 별이 내려와 회전하며 크게 자란 뒤 터지고, 별빛 파티클 속에서 환상의 포켓몬 「케르디오」를 파티에 영입할 수 있음',
          '발동 시 성검사 3마리와 케르디오 모두 최대 체력 +30 강화 효과 적용',
        ],
      },
    ];
  }, [ownedCanonIds, activeTeam]);

  const activeCount = synergies.filter((s) => s.active).length;

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[720px] max-h-[90vh] bg-[#0f1628] border-[3px] border-emerald-400/75 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#151e34] border-b border-slate-700/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-xs font-black shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
              파티 시너지 도감
            </span>
            <span className="text-xs font-bold text-slate-300 truncate">
              현재 발동 중: <strong className="text-emerald-300">{activeCount}개</strong> / 전체{' '}
              {synergies.length}종
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="시너지 창 닫기"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Multi-Team Tabs */}
        {teams && teams.length > 1 && (
          <div className="px-4 py-2 bg-[#101729] border-b border-slate-800 flex flex-wrap gap-2">
            {teams.map((opt) => {
              const selected = opt.id === (teams.find((t) => t.id === selectedTeamId)?.id ?? teams[0].id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedTeamId(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* List */}
        <div className="p-4 overflow-y-auto space-y-3">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-950/55 border border-emerald-400/50 text-xs font-bold text-emerald-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              시너지가 발동되면 해당 시너지에 속한 모든 전설·환상 포켓몬의 최대 체력이{' '}
              <strong className="text-amber-300">+30</strong> 추가 상승합니다!
            </span>
          </div>
          {synergies.map((syn) => (
            <div
              key={syn.id}
              className={`rounded-xl border-2 bg-gradient-to-br p-3.5 transition-all ${
                syn.active
                  ? `${syn.accentBorder} ${syn.accentBg} shadow-[0_0_20px_rgba(16,185,129,0.16)]`
                  : 'border-slate-700/80 from-slate-900/90 to-slate-950/95 opacity-85'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black text-white">{syn.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black ${
                        syn.id === 'WEATHER_TRIO' && syn.active
                          ? 'text-white bg-[linear-gradient(90deg,#ef4444,#f59e0b,#10b981,#0ea5e9,#8b5cf6,#ec4899)] border border-white/80 shadow-[0_0_10px_rgba(250,204,21,0.55)] [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                          : 'bg-slate-950/80 border border-slate-600/80 text-slate-200'
                      }`}
                    >
                      {syn.badgeText}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-slate-400 mt-0.5">{syn.subtitle}</p>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 ${
                    syn.active
                      ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                      : 'bg-slate-800/90 border border-slate-600/80 text-slate-300'
                  }`}
                >
                  {syn.active && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                  {syn.progressText}
                </span>
              </div>

              {/* Member status chips */}
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {syn.members.map((mb) => {
                  const owned = ownedCanonIds.has(mb.id);
                  return (
                    <div
                      key={mb.id}
                      className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-lg border text-[11px] font-bold ${
                        owned
                          ? 'bg-emerald-950/75 border-emerald-400/70 text-emerald-100'
                          : 'bg-slate-950/75 border-slate-700 text-slate-400'
                      }`}
                    >
                      <img
                        src={
                          mb.id === 716
                            ? 'https://play.pokemonshowdown.com/sprites/gen5ani/xerneas.gif'
                            : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mb.id}.png`
                        }
                        alt={mb.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (mb.id === 716 && !e.currentTarget.dataset.fallback) {
                            e.currentTarget.dataset.fallback = '1';
                            e.currentTarget.src =
                              'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/716-active.png';
                          }
                        }}
                        className={`w-6 h-6 object-contain [image-rendering:pixelated] ${owned ? '' : 'opacity-45 grayscale'}`}
                      />
                      <span>{mb.name}</span>
                      {mb.optional && (
                        <span className="text-[9px] text-amber-300/85 font-extrabold">(연계)</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Effect bullets */}
              <ul className="space-y-1 text-xs font-medium text-slate-200/95">
                {syn.effects.map((eff, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-emerald-400 font-black mt-0.5">•</span>
                    <span>{eff}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
