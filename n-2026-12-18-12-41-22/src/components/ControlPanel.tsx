import React, { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import {
  calcTypeEffectivenessWithAbility,
  getEffectiveMoveType,
  getEffectiveWeatherType,
} from '../data/abilities';
import { NORMAL_MEGA_CONFIGS, TC, TERA_THEME, isNormalMegaKind } from '../data/pokemonData';
import type {
  BattleBag,
  MenuView,
  Pokemon,
  ProtagonistMeta,
  StageId,
  WeatherState,
} from '../types/battle';
import { MultiProtagonistSprite } from './MultiProtagonistSprite';
import { PokemonDetailModal } from './PokemonDetailModal';

interface MultiVictoryControls {
  winnerSlot: 1 | 2;
  winnerName: string;
  onRerollDraft: () => void;
  onRematchSameTeam: () => void;
  onBackToSingle: () => void;
}

interface ControlPanelProps {
  dialogue: string;
  logs: string[];
  menuView: MenuView;
  busy: boolean;
  over: boolean;
  forcedSwitch: boolean;
  stage: StageId;
  playerMon: Pokemon;
  enemyMon?: Pokemon | null;
  weather?: WeatherState | null;
  isMewSuperEffective?: boolean;
  playerTeam: Pokemon[];
  playerIdx: number;
  bag: BattleBag;
  gimmickUsed: boolean;
  gimmickLabel: string;
  gimmickArmed: boolean;
  arceusPlateClaimed?: boolean;
  playerReviveLocked?: boolean;
  onSelectMenu: (view: MenuView) => void;
  onToggleGimmick: () => void;
  onUseMove: (idx: number) => void;
  onSwitchPokemon: (idx: number, forced: boolean) => void;
  onUseBag: (item: 'mr' | 'fr' | 'fh') => void;
  onTryRun: () => void;
  onRetryStage: (stage: StageId) => void;
  onRestartAll: () => void;
  onPlayNewGamePlus: () => void;
  hasSavedGame?: boolean;
  onLoadSavedGame?: () => void;
  multiVictory?: MultiVictoryControls;
  activeTurnBadge?: { slot: 1 | 2; name: string; character?: ProtagonistMeta };
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  dialogue,
  logs,
  menuView,
  busy,
  over,
  forcedSwitch,
  stage,
  playerMon,
  enemyMon = null,
  weather = null,
  isMewSuperEffective = false,
  playerTeam,
  playerIdx,
  bag,
  gimmickUsed,
  gimmickLabel,
  gimmickArmed,
  arceusPlateClaimed,
  playerReviveLocked = false,
  onSelectMenu,
  onToggleGimmick,
  onUseMove,
  onSwitchPokemon,
  onUseBag,
  onTryRun,
  onRetryStage,
  onRestartAll,
  onPlayNewGamePlus,
  hasSavedGame,
  onLoadSavedGame,
  multiVictory,
  activeTurnBadge,
}) => {
  const logRef = useRef<HTMLDivElement>(null);
  const [detailIdx, setDetailIdx] = useState<number | null>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  const renderGimmickButton = () => {
    if (playerMon.heroForm) {
      if (playerMon.heroTransformed) {
        return (
          <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-amber-400/70 bg-[linear-gradient(90deg,#3b0764,#1e3a8a)] text-amber-200 text-xs font-black flex justify-between items-center">
            <span className="truncate">
              {playerMon.heroForm === 'ZACIAN'
                ? '⚔️ 검왕 자시안 각성 완료!'
                : '🛡️ 방패왕 자마젠타 각성 완료!'}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-amber-300/40 shrink-0 ml-2">
              각성 상태
            </span>
          </div>
        );
      }
      return (
        <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-sky-400/60 bg-[linear-gradient(90deg,#0f172a,#1e3a8a)] text-sky-100 text-xs font-black flex justify-between items-center">
          <span className="truncate">
            {playerMon.heroForm === 'ZACIAN'
              ? '⚔️ 특성 불요의검 (1킬 달성 시 검왕 변신)'
              : '🛡️ 특성 불굴의방패 (1킬 달성 시 방패왕 변신)'}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-sky-300/40 shrink-0 ml-2">
            자동 발동
          </span>
        </div>
      );
    }

    if (playerMon.swarmChange) {
      if (playerMon.zygarde100) {
        return (
          <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-emerald-400/80 bg-[linear-gradient(90deg,#022c22,#065f46)] text-emerald-200 text-xs font-black flex justify-between items-center">
            <span className="truncate">🧬 퍼펙트 지가르데(100%폼) 각성 완료!</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-emerald-300/40 shrink-0 ml-2">
              각성 상태
            </span>
          </div>
        );
      }
      return (
        <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-emerald-400/60 bg-[linear-gradient(90deg,#06221c,#064e3b)] text-emerald-100 text-xs font-black flex justify-between items-center">
          <span className="truncate">🧬 특성 스웜체인지 (HP 50% 이하 시 100%폼 변신)</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-emerald-300/40 shrink-0 ml-2">
            자동 발동
          </span>
        </div>
      );
    }

    if (playerMon.battleBond) {
      if (playerMon.ash) {
        return (
          <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-cyan-400/80 bg-[linear-gradient(90deg,#082f49,#7f1d1d)] text-cyan-100 text-xs font-black flex justify-between items-center">
            <span className="truncate">🐸 지우개굴닌자 유대변화 각성 완료!</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-cyan-300/40 shrink-0 ml-2">
              각성 상태
            </span>
          </div>
        );
      }
      return (
        <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-sky-400/60 bg-[linear-gradient(90deg,#0c1e3a,#1e3a8a)] text-sky-100 text-xs font-black flex justify-between items-center">
          <span className="truncate">💧 특성 유대변화 (1킬 달성 시 지우개굴닌자 변신)</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-sky-300/40 shrink-0 ml-2">
            자동 발동
          </span>
        </div>
      );
    }

    if (
      playerMon.id === 380 ||
      playerMon.id === 10062 ||
      playerMon.id === 381 ||
      playerMon.id === 10063
    ) {
      const isLatias = playerMon.id === 380 || playerMon.id === 10062;
      if (playerMon.mLati) {
        return (
          <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-fuchsia-400/80 bg-[linear-gradient(90deg,#500724,#1e3a8a)] text-pink-100 text-xs font-black flex justify-between items-center">
            <span className="truncate">
              {isLatias
                ? '💖 메가라티아스 전용기 공명 각성 완료!'
                : '💙 메가라티오스 전용기 공명 각성 완료!'}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-fuchsia-300/40 shrink-0 ml-2">
              각성 상태
            </span>
          </div>
        );
      }
      return (
        <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-pink-400/60 bg-[linear-gradient(90deg,#3b0764,#1e3a8a)] text-pink-100 text-xs font-black flex justify-between items-center">
          <span className="truncate">
            ✨ 전용기 공명 (미스트볼·라스트퍼지 3회 사용 시 메가진화)
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-pink-300/40 shrink-0 ml-2">
            자동 발동
          </span>
        </div>
      );
    }

    const isTraining = stage === 'DUMMY';
    const isAlreadyTransformed = Boolean(
      playerMon.tera ||
        playerMon.mY ||
        playerMon.mD ||
        playerMon.mS ||
        playerMon.mLop ||
        playerMon.mTy ||
        playerMon.mMeta ||
        playerMon.mGeng ||
        playerMon.mLuc ||
        playerMon.mBlaz ||
        playerMon.mGard ||
        playerMon.mX ||
        playerMon.mG ||
        playerMon.mB ||
        playerMon.mMX ||
        playerMon.mMY ||
        playerMon.primal ||
        playerMon.mRay ||
        playerMon.emax ||
        playerMon.kyuremForm
    );

    if (isTraining && isAlreadyTransformed) {
      return (
        <div className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-emerald-400/75 bg-[linear-gradient(90deg,#052e16,#14532d)] text-emerald-100 text-xs font-black flex justify-between items-center">
          <span className="truncate">✨ {playerMon.nm} 각성 완료! (훈련장 · 다른 포켓몬도 기믹 가능)</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-emerald-300/40 shrink-0 ml-2">
            무제한
          </span>
        </div>
      );
    }

    const canReuseArceusPlate =
      playerMon.gk === 'PLATE' && (!gimmickUsed || Boolean(arceusPlateClaimed) || isTraining);

    if (!isTraining && gimmickUsed && !canReuseArceusPlate) {
      return (
        <button
          type="button"
          disabled
          className="w-full mb-2 px-3 py-2 rounded-[9px] border-2 border-slate-600 bg-slate-800 text-slate-400 text-xs font-black cursor-not-allowed flex justify-between items-center"
        >
          <span className="truncate">🔒 기믹 사용 완료 ({gimmickLabel})</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-white/20 shrink-0 ml-2">
            사용 불가
          </span>
        </button>
      );
    }

    const hasReshiram = playerTeam.some((m) => m.id === 643);
    const hasZekrom = playerTeam.some((m) => m.id === 644);
    const isKyuremCanFuse =
      playerMon.id === 646 && !playerMon.kyuremForm && (hasReshiram || hasZekrom);

    if (!playerMon.gk && !isKyuremCanFuse) return null;

    let styleClass =
      'border-sky-400 bg-[linear-gradient(90deg,#0f294a,#173a6b)] text-sky-100';
    let label = '';
    let actionWord = '누르면 변신';

    let buttonStyle: React.CSSProperties | undefined;

    if (isKyuremCanFuse) {
      styleClass =
        'border-cyan-300 bg-[linear-gradient(90deg,#1e1b4b,#0e7490,#7c2d12)] text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]';
      label = '🧬 합체 (유전자쐐기 · 화이트/블랙 큐레무)';
      actionWord = '대상 선택';
    } else if (playerMon.gk === 'TERA') {
      const teraType = playerMon.tt || playerMon.tp[0] || '노말';
      const theme = TERA_THEME[teraType];
      styleClass = 'text-white';
      buttonStyle = {
        borderColor: gimmickArmed ? '#ffffff' : theme.primary,
        background: `linear-gradient(90deg, ${theme.darkBg}, ${theme.secondary})`,
        boxShadow: gimmickArmed ? `0 0 16px ${theme.primary}` : undefined,
      };
      label = `💎 테라스탈 (${teraType} 타입)`;
    } else if (playerMon.gk === 'BOND') {
      label = '✨ 유대변화 (지우개굴닌자)';
    } else if (playerMon.gk === 'MY') {
      styleClass =
        'border-orange-500 bg-[linear-gradient(90deg,#431407,#7c2d12)] text-orange-100';
      label = '🔥 메가진화 (메가리자몽Y)';
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'MD') {
      styleClass =
        'border-indigo-400 bg-[linear-gradient(90deg,#1e1b4b,#312e81)] text-indigo-100';
      label = '🐉 메가진화 (메가망나뇽)';
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'MS') {
      styleClass =
        'border-green-400 bg-[linear-gradient(90deg,#052e16,#14532d)] text-green-100';
      label = '🌿 메가진화 (메가나무킹)';
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'MLOP') {
      styleClass =
        'border-pink-400 bg-[linear-gradient(90deg,#500724,#831843)] text-pink-100';
      label = '🐰 메가진화 (메가이어롭)';
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'MGARD') {
      styleClass =
        'border-pink-300 bg-[linear-gradient(90deg,#500724,#9d174d,#064e3b)] text-pink-50 shadow-[0_0_12px_rgba(244,114,182,0.45)]';
      label = '💖 메가진화 (메가가디안 · 페어리스킨)';
      actionWord = '누르면 진화';
    } else if (isNormalMegaKind(playerMon.gk)) {
      const mCfg = NORMAL_MEGA_CONFIGS[playerMon.gk];
      styleClass =
        'border-fuchsia-400 bg-[linear-gradient(90deg,#3b0764,#701a75)] text-fuchsia-100';
      label = `🧬 메가진화 (${mCfg.megaName})`;
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'PKYOGRE') {
      styleClass =
        'border-cyan-400 bg-[linear-gradient(90deg,#082f49,#0369a1)] text-cyan-100';
      label = '🌊 원시회귀 (원시가이오가)';
      actionWord = '누르면 회귀';
    } else if (playerMon.gk === 'PGROUDON') {
      styleClass =
        'border-red-500 bg-[linear-gradient(90deg,#450a0a,#b91c1c)] text-red-100';
      label = '🌋 원시회귀 (원시그란돈)';
      actionWord = '누르면 회귀';
    } else if (playerMon.gk === 'MRAY') {
      styleClass =
        'border-lime-400 bg-[linear-gradient(90deg,#052e16,#15803d)] text-lime-100';
      label = '🐉 메가진화 (메가레쿠쟈)';
      actionWord = '누르면 진화';
    } else if (playerMon.gk === 'EMAX') {
      styleClass =
        'border-fuchsia-400 bg-[linear-gradient(90deg,#2e0536,#7e1145,#1e0b3b)] text-fuchsia-100 shadow-[0_0_12px_rgba(232,121,249,0.42)]';
      label = '🌌 무한다이맥스 (무한다이맥스 무한다이노)';
      actionWord = '누르면 극대각성';
    } else if (playerMon.gk === 'MEWTWO_MEGA') {
      styleClass =
        'border-purple-400 bg-[linear-gradient(90deg,#2e1065,#4c1d95,#1e1b4b)] text-purple-100 shadow-[0_0_12px_rgba(168,85,247,0.38)]';
      label = '🧬 메가진화 (메가뮤츠 X · Y 선택)';
      actionWord = 'X · Y 선택';
    } else if (playerMon.gk === 'PLATE') {
      const curPlate = playerMon.plateType;
      const plateTheme = curPlate ? TERA_THEME[curPlate] : null;
      if (plateTheme) {
        styleClass = 'text-white shadow-[0_0_12px_rgba(250,204,21,0.35)]';
        buttonStyle = {
          borderColor: plateTheme.primary,
          background: `linear-gradient(90deg, ${plateTheme.darkBg}, ${plateTheme.secondary})`,
        };
      } else {
        styleClass =
          'border-amber-300 bg-[linear-gradient(90deg,#422006,#78350f,#1e1b4b)] text-amber-100 shadow-[0_0_12px_rgba(250,204,21,0.3)]';
      }
      label = curPlate
        ? `✨ 멀티타입 · 플레이트 변경 (현재: ${curPlate})`
        : '✨ 멀티타입 · 플레이트 선택 (타입 & 심판의뭉치)';
      actionWord = arceusPlateClaimed ? '계속 변경 가능' : '플레이트 선택';
    }

    return (
      <button
        type="button"
        onClick={onToggleGimmick}
        style={buttonStyle}
        className={`w-full mb-2 px-3 py-2 rounded-[9px] border-2 text-[13px] font-black cursor-pointer flex justify-between items-center transition-all ${styleClass} ${
          gimmickArmed
            ? '!border-white !text-white shadow-[0_0_14px_rgba(56,189,248,0.85)]'
            : 'hover:brightness-110'
        }`}
      >
        <span className="truncate">{label}</span>
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/35 border border-white/30 shrink-0 ml-2">
          {gimmickArmed ? 'ON · 기술 선택' : actionWord}
        </span>
      </button>
    );
  };

  const renderMenuContent = () => {
    if (over) {
      if (multiVictory) {
        return (
          <div className="flex flex-col gap-2 flex-1">
            <div className="text-center py-1 px-2 rounded-lg bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-black">
              🏆 P{multiVictory.winnerSlot} {multiVictory.winnerName} 승리!
            </div>
            <button
              type="button"
              onClick={multiVictory.onRerollDraft}
              className="flex-1 min-h-[42px] rounded-[10px] border-2 border-amber-400 bg-amber-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              🎲 포켓몬 다시 뽑기 (새 룰렛)
            </button>
            <button
              type="button"
              onClick={multiVictory.onRematchSameTeam}
              className="flex-1 min-h-[42px] rounded-[10px] border-2 border-sky-400 bg-sky-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              ⚔️ 같은 파티로 다시 싸우기
            </button>
            <button
              type="button"
              onClick={multiVictory.onBackToSingle}
              className="flex-1 min-h-[38px] rounded-[10px] border-2 border-slate-500 bg-slate-700 hover:brightness-110 text-white text-[13px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              싱글 모드로 돌아가기
            </button>
          </div>
        );
      }
      if (stage === 'GREEN') {
        return (
          <div className="flex flex-col gap-2 flex-1">
            <button
              type="button"
              onClick={() => onRetryStage('GREEN')}
              className="flex-1 min-h-[48px] rounded-[10px] border-2 border-red-400 bg-red-600 hover:brightness-110 text-white text-[15px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              다시 도전하기
            </button>
            {hasSavedGame && onLoadSavedGame && (
              <button
                type="button"
                onClick={onLoadSavedGame}
                className="flex-1 min-h-[42px] rounded-[10px] border-2 border-emerald-400 bg-emerald-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
              >
                ▶ 마지막 저장 지점 이어하기
              </button>
            )}
            <button
              type="button"
              onClick={onRestartAll}
              className="flex-1 min-h-[42px] rounded-[10px] border-2 border-blue-400 bg-blue-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              처음부터 다시하기
            </button>
          </div>
        );
      }

      const wonChampion = stage === 'LYSANDRE' && playerTeam.some((m) => m.hp > 0);
      if (wonChampion) {
        return (
          <div className="flex flex-col gap-2 flex-1">
            <button
              type="button"
              onClick={onPlayNewGamePlus}
              className="flex-1 min-h-[40px] rounded-[10px] border-2 border-amber-400 bg-amber-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              이 파티로 2회차 시작 (그린전부터)
            </button>
            <button
              type="button"
              onClick={() => onRetryStage('LYSANDRE')}
              className="flex-1 min-h-[40px] rounded-[10px] border-2 border-orange-400 bg-orange-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              이 파티로 플라드리 박사와 다시 싸우기
            </button>
            <button
              type="button"
              onClick={onRestartAll}
              className="flex-1 min-h-[38px] rounded-[10px] border-2 border-blue-400 bg-blue-600 hover:brightness-110 text-white text-[13px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              처음부터 다시하기 (초기 파티)
            </button>
          </div>
        );
      }

      const retryLabel =
        stage === 'LYSANDRE'
          ? '플라드리 박사에게 다시 도전'
          : stage === 'GIOVANNI'
            ? '비주기에게 다시 도전'
            : stage === 'N'
              ? 'N에게 다시 도전'
              : stage === 'KUKUI'
                ? '쿠쿠이 박사에게 다시 도전'
                : stage === 'STEVEN'
                  ? '챔피언 성호에게 다시 도전'
                  : stage === 'CYNTHIA'
                    ? '난천에게 다시 도전'
                    : stage === 'KORRINA'
                      ? '관장 코르니에게 다시 도전'
                      : stage === 'SAWYER'
                        ? '승태에게 다시 도전 (칼로스리그 준결승)'
                        : '트레이너 레드에게 다시 도전';

      return (
        <div className="flex flex-col gap-2 flex-1">
          <button
            type="button"
            onClick={() => onRetryStage(stage)}
            className="flex-1 min-h-[44px] rounded-[10px] border-2 border-red-400 bg-red-600 hover:brightness-110 text-white text-[15px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
          >
            {retryLabel}
          </button>
          {hasSavedGame && onLoadSavedGame && (
            <button
              type="button"
              onClick={onLoadSavedGame}
              className="flex-1 min-h-[40px] rounded-[10px] border-2 border-emerald-400 bg-emerald-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
            >
              ▶ 마지막 저장 지점 이어하기
            </button>
          )}
          <button
            type="button"
            onClick={onRestartAll}
            className="flex-1 min-h-[40px] rounded-[10px] border-2 border-blue-400 bg-blue-600 hover:brightness-110 text-white text-[14px] font-extrabold cursor-pointer transition-transform active:scale-[0.99]"
          >
            처음부터 다시하기 (그린전)
          </button>
        </div>
      );
    }

    if (busy && !forcedSwitch) {
      return (
        <div className="flex-1 flex items-center justify-center text-sm font-bold text-slate-400">
          배틀 진행 중...
        </div>
      );
    }

    if (forcedSwitch || menuView === 'SWITCH') {
      return (
        <>
          <div className="grid grid-cols-2 gap-1.5 flex-1">
            {playerTeam.map((m, i) => {
              const disabled = m.hp <= 0 || i === playerIdx;
              const suffix =
                i === playerIdx ? '(중)' : m.hp <= 0 ? '(기절)' : '';
              return (
                <div
                  key={`${m.id}-${i}`}
                  className="flex items-stretch gap-1 min-h-[44px]"
                >
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSwitchPokemon(i, forcedSwitch)}
                    className="flex-1 min-w-0 flex justify-between items-center bg-[#1e263b] border-2 border-[#3f4b70] rounded-lg text-white px-2 py-2 cursor-pointer text-xs font-bold hover:not-disabled:border-green-400 hover:not-disabled:bg-[#25304a] disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span className="truncate pr-1">
                      {m.nm}
                      {suffix}
                    </span>
                    <span className="font-num shrink-0 text-[11px] text-slate-300">
                      {m.hp}/{m.maxHp}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailIdx(i);
                    }}
                    className="px-2 rounded-lg bg-[#182238] hover:bg-sky-600/35 border-2 border-[#3f4b70] hover:border-sky-400 text-sky-200 text-[11px] font-black cursor-pointer flex items-center gap-0.5 shrink-0 transition-colors"
                    title={`${m.nm} 상세정보 보기`}
                    aria-label={`${m.nm} 상세정보`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>상세</span>
                  </button>
                </div>
              );
            })}
          </div>
          {!forcedSwitch && (
            <button
              type="button"
              onClick={() => onSelectMenu('MAIN')}
              className="mt-2 bg-slate-700 hover:bg-slate-600 border-none text-white rounded-md py-2 text-xs font-bold cursor-pointer"
            >
              뒤로
            </button>
          )}
        </>
      );
    }

    if (menuView === 'FIGHT') {
      const isTraining = stage === 'DUMMY';
      const isTaunted = Boolean(playerMon.taunt && playerMon.taunt > 0);
      const lockedCharge = playerMon.chargingMove;
      const evalDefender: Pokemon | null =
        enemyMon && enemyMon.hp > 0 ? enemyMon : null;
      const wType = evalDefender
        ? getEffectiveWeatherType(weather, playerMon, evalDefender)
        : undefined;
      return (
        <>
          {renderGimmickButton()}
          <div className="grid grid-cols-2 gap-2 flex-1">
            {playerMon.mv.map((m, i) => {
              const blockedByTaunt = isTaunted && m.cat === '변화';
              const blockedByCharge = Boolean(lockedCharge && lockedCharge !== m.name);
              const disabled = (!isTraining && m.cp <= 0) || blockedByTaunt || blockedByCharge;
              const eff =
                evalDefender && m.cat !== '변화'
                  ? calcTypeEffectivenessWithAbility(
                      m,
                      playerMon,
                      evalDefender,
                      wType,
                      Boolean(isMewSuperEffective)
                    )
                  : null;
              const effBorderClass =
                eff === null || disabled
                  ? 'border-[#414e73] hover:not-disabled:border-blue-300'
                  : eff === 0
                    ? 'move-btn-eff-immune'
                    : eff >= 2
                      ? 'move-btn-eff-super'
                      : eff > 0 && eff < 1
                        ? 'move-btn-eff-resist'
                        : 'border-[#414e73] hover:not-disabled:border-blue-300';
              return (
                <button
                  key={`${m.name}-${i}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => onUseMove(i)}
                  className={`bg-[#1e263b] border-2 rounded-[10px] text-white px-2.5 py-2 cursor-pointer text-left flex flex-col justify-between hover:not-disabled:bg-[#26314d] disabled:opacity-40 disabled:cursor-not-allowed min-h-[54px] transition-shadow ${effBorderClass}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-extrabold truncate">{m.name}</span>
                    {blockedByTaunt ? (
                      <span className="text-[10px] font-bold text-rose-300 shrink-0">도발됨</span>
                    ) : lockedCharge === m.name ? (
                      <span className="text-[10px] font-bold text-amber-300 shrink-0">충전완료</span>
                    ) : null}
                  </div>
                  <div className="flex justify-between items-center text-[11px] mt-1 text-slate-300">
                    {(() => {
                      const effType = getEffectiveMoveType(m, playerMon);
                      const isPixilated = effType !== m.type && effType === '페어리';
                      return (
                        <span
                          className="px-1.5 py-[2px] rounded font-extrabold text-white text-[10px] inline-flex items-center gap-1"
                          style={{ backgroundColor: TC[effType] }}
                        >
                          <span>
                            {effType}·{m.cat}
                            {m.power > 0 ? ` ${m.power}` : ''}
                          </span>
                          {isPixilated && (
                            <span className="px-1 rounded bg-white/25 text-[9px] text-white">
                              페어리스킨
                            </span>
                          )}
                        </span>
                      );
                    })()}
                    <span className="font-num">
                      {isTraining ? 'PP ∞' : `PP ${m.cp}/${m.pp}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onSelectMenu('MAIN')}
            className="mt-2 bg-slate-700 hover:bg-slate-600 border-none text-white rounded-md py-2 text-xs font-bold cursor-pointer"
          >
            뒤로
          </button>
        </>
      );
    }

    if (menuView === 'BAG') {
      return (
        <>
          <div className="flex flex-col gap-1.5 flex-1">
            <button
              type="button"
              disabled={bag.mr <= 0 || playerReviveLocked}
              onClick={() => onUseBag('mr')}
              className="flex justify-between items-center bg-[#1e263b] border-2 border-[#3f4b70] rounded-lg text-white px-3 py-2 cursor-pointer text-[13px] font-bold hover:not-disabled:border-amber-400 hover:not-disabled:bg-[#25304a] disabled:opacity-45 disabled:cursor-not-allowed min-h-[40px]"
            >
              <span>
                {playerReviveLocked
                  ? '🔒 기력의덩어리 (메가뮤츠 Y 봉인 · 부활 불가)'
                  : '기력의덩어리 (기절 부활 · HP 100%)'}
              </span>
              <span className="font-num">x{bag.mr}</span>
            </button>
            <button
              type="button"
              disabled={bag.fr <= 0}
              onClick={() => onUseBag('fr')}
              className="flex justify-between items-center bg-[#1e263b] border-2 border-[#3f4b70] rounded-lg text-white px-3 py-2 cursor-pointer text-[13px] font-bold hover:not-disabled:border-emerald-400 hover:not-disabled:bg-[#25304a] disabled:opacity-45 disabled:cursor-not-allowed min-h-[40px]"
            >
              <span>풀회복약 (HP 100% + 상태이상 회복)</span>
              <span className="font-num">x{bag.fr}</span>
            </button>
            <button
              type="button"
              disabled={bag.fh <= 0}
              onClick={() => onUseBag('fh')}
              className="flex justify-between items-center bg-[#1e263b] border-2 border-[#3f4b70] rounded-lg text-white px-3 py-2 cursor-pointer text-[13px] font-bold hover:not-disabled:border-sky-400 hover:not-disabled:bg-[#25304a] disabled:opacity-45 disabled:cursor-not-allowed min-h-[40px]"
            >
              <span>만병통치제 (상태이상 회복)</span>
              <span className="font-num">x{bag.fh}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onSelectMenu('MAIN')}
            className="mt-2 bg-slate-700 hover:bg-slate-600 border-none text-white rounded-md py-2 text-xs font-bold cursor-pointer"
          >
            뒤로
          </button>
        </>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-2 flex-1">
        <button
          type="button"
          onClick={() => onSelectMenu('FIGHT')}
          className="rounded-[10px] border-2 border-red-400 bg-red-600 text-[15px] font-extrabold text-white cursor-pointer flex items-center justify-center p-2 hover:brightness-110 hover:-translate-y-[1px] transition-all min-h-[48px]"
        >
          싸운다
        </button>
        <button
          type="button"
          onClick={() => onSelectMenu('BAG')}
          className="rounded-[10px] border-2 border-amber-400 bg-amber-600 text-[15px] font-extrabold text-white cursor-pointer flex items-center justify-center p-2 hover:brightness-110 hover:-translate-y-[1px] transition-all min-h-[48px]"
        >
          가방
        </button>
        <button
          type="button"
          onClick={() => onSelectMenu('SWITCH')}
          className="rounded-[10px] border-2 border-green-400 bg-green-600 text-[15px] font-extrabold text-white cursor-pointer flex items-center justify-center p-2 hover:brightness-110 hover:-translate-y-[1px] transition-all min-h-[48px]"
        >
          포켓몬
        </button>
        <button
          type="button"
          onClick={onTryRun}
          className="rounded-[10px] border-2 border-blue-400 bg-blue-600 text-[15px] font-extrabold text-white cursor-pointer flex items-center justify-center p-2 hover:brightness-110 hover:-translate-y-[1px] transition-all min-h-[48px]"
        >
          도망간다
        </button>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.12fr_1fr] gap-3 p-3.5 bg-[#1a2030] border-t-[3px] border-[#2e3754] min-h-[245px]">
      <div className="bg-[#101522] border-[3px] border-[#495782] rounded-xl p-3 flex flex-col justify-between">
        <div>
          {activeTurnBadge && (
            <div
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-[11px] font-black mb-1.5 border ${
                activeTurnBadge.slot === 1
                  ? 'bg-sky-600/25 border-sky-400/60 text-sky-200'
                  : 'bg-rose-600/25 border-rose-400/60 text-rose-200'
              }`}
            >
              {activeTurnBadge.character && (
                <MultiProtagonistSprite
                  character={activeTurnBadge.character}
                  className="w-7 h-7 shrink-0"
                />
              )}
              <span>PLAYER {activeTurnBadge.slot}</span>
              <span>·</span>
              <span>{activeTurnBadge.name} 화면</span>
            </div>
          )}
          <div className="text-base font-bold leading-relaxed min-h-[50px] text-slate-100">
            {dialogue}
          </div>
        </div>
        <div
          ref={logRef}
          className="mt-2 pt-2 border-t border-[#26304a] max-h-[115px] overflow-y-auto text-xs text-slate-400 leading-relaxed space-y-0.5"
        >
          {logs.map((entry, idx) => (
            <div key={idx}>• {entry}</div>
          ))}
        </div>
      </div>

      <div className="bg-[#101522] border-[3px] border-[#495782] rounded-xl p-3 flex flex-col">
        {renderMenuContent()}
      </div>
      {detailIdx !== null && (
        <PokemonDetailModal
          team={playerTeam}
          initialIndex={detailIdx}
          activeIdx={playerIdx}
          onClose={() => setDetailIdx(null)}
        />
      )}
    </div>
  );
};
