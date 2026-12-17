import React, { useEffect } from 'react';
import {
  Cloud,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';

interface MenuModalProps {
  canSave: boolean;
  hasSavedGame: boolean;
  canEdit: boolean;
  wishingStars?: number;
  accountEmail?: string | null;
  inMultiBattle?: boolean;
  onOpenAccount: () => void;
  onSave: () => void;
  onLoad: () => void;
  onEdit: () => void;
  onOpenLegendaryShop?: () => void;
  onRestart: () => void;
  onMultiBattle: () => void;
  onOpenTrainerSelect: () => void;
  onClose: () => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  canSave,
  hasSavedGame,
  canEdit,
  wishingStars = 0,
  accountEmail,
  inMultiBattle = false,
  onOpenAccount,
  onSave,
  onLoad,
  onEdit,
  onOpenLegendaryShop,
  onRestart,
  onMultiBattle,
  onOpenTrainerSelect,
  onClose,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="게임 메뉴"
    >
      <div
        className="w-full max-w-[440px] bg-[#0f1628] border-2 border-slate-600/80 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#151e34] border-b border-slate-700/80 flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-white tracking-tight">
              {inMultiBattle ? '멀티 배틀 메뉴' : '배틀 메뉴'}
            </h2>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {inMultiBattle
                ? '멀티 저장 · 이어하기 · 새 룰렛 뽑기 · 싱글 모드 이동'
                : '저장 · 이어하기 · 파티 편집 · 트레이너 및 더미 선택'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="메뉴 닫기"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenTrainerSelect}
            className="sm:col-span-2 min-h-[52px] px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-110 border border-sky-300/60 text-white flex items-center justify-between gap-3 cursor-pointer transition-all shadow-[0_4px_14px_rgba(37,99,235,0.3)]"
          >
            <div className="flex items-center gap-3 text-left">
              <Users className="w-5 h-5 shrink-0 text-sky-200" />
              <div>
                <div className="text-sm font-black">트레이너 선택</div>
                <div className="text-[11px] text-sky-100/85 font-medium">
                  {inMultiBattle
                    ? '싱글 모드로 이동해 트레이너 및 더미 선택'
                    : '그린부터 플라드리, 훈련용 더미까지 바로 대결'}
                </div>
              </div>
            </div>
            <span className="text-xs font-black text-sky-100 shrink-0">열기</span>
          </button>

          <button
            type="button"
            disabled={!canSave}
            onClick={onSave}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#162b2d] hover:not-disabled:bg-[#1d3a3d] border border-emerald-500/55 text-emerald-100 flex items-center gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="w-4 h-4 shrink-0 text-emerald-300" />
            <div className="text-left">
              <div className="text-sm font-black">저장</div>
              <div className="text-[11px] text-emerald-200/75 font-medium">
                {inMultiBattle ? '멀티 슬롯에 현재 저장' : '슬롯에 현재 저장'}
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={!hasSavedGame}
            onClick={onLoad}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#162742] hover:not-disabled:bg-[#1e3559] border border-sky-400/55 text-sky-100 flex items-center gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Play className="w-4 h-4 shrink-0 text-sky-300" />
            <div className="text-left">
              <div className="text-sm font-black">이어하기</div>
              <div className="text-[11px] text-sky-200/75 font-medium">
                {hasSavedGame ? '저장된 배틀 불러오기' : '저장 데이터 없음'}
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={onEdit}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#342113] hover:not-disabled:bg-[#492f1b] border border-amber-500/60 text-amber-100 flex items-center gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
            <div className="text-left">
              <div className="text-sm font-black">에딧</div>
              <div className="text-[11px] text-amber-200/75 font-medium">
                {inMultiBattle ? '싱글 모드 전용' : '전설 파티 편성'}
              </div>
            </div>
          </button>

          {onOpenLegendaryShop && !inMultiBattle && (
            <button
              type="button"
              disabled={!canEdit}
              onClick={onOpenLegendaryShop}
              className="sm:col-span-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-700/80 to-fuchsia-700/80 hover:not-disabled:brightness-110 border border-amber-300/60 text-white flex items-center justify-between gap-3 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <div className="flex items-center gap-2.5 text-left">
                <span className="text-base shrink-0">⭐</span>
                <div>
                  <div className="text-sm font-black">소원의별 확정 영입 교환소</div>
                  <div className="text-[11px] text-amber-100/85 font-medium">
                    준전설 (⭐ 2개) · 초전설 (⭐ 4개) 확정 스카우트
                  </div>
                </div>
              </div>
              <span className="text-xs font-black text-amber-200 font-num shrink-0">
                보유 ⭐ {wishingStars}개
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#1e263b] hover:bg-[#2a3552] border border-slate-500/70 text-slate-100 flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4 shrink-0 text-slate-300" />
            <div className="text-left">
              <div className="text-sm font-black">
                {inMultiBattle ? '새 룰렛 뽑기' : '처음부터'}
              </div>
              <div className="text-[11px] text-slate-300/80 font-medium">
                {inMultiBattle ? '새 파티 룰렛 재추첨' : '새 파티로 시작'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onMultiBattle}
            className="sm:col-span-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-700 to-rose-700 hover:brightness-110 border border-rose-300/50 text-white flex items-center justify-between gap-3 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3 text-left">
              <Swords className="w-4 h-4 shrink-0 text-rose-200" />
              <div>
                <div className="text-sm font-black">
                  {inMultiBattle ? '싱글 모드로 돌아가기' : '멀티실전배틀'}
                </div>
                <div className="text-[11px] text-slate-100/85 font-medium">
                  {inMultiBattle
                    ? '멀티 배틀을 종료하고 싱글 배틀로 복귀'
                    : '2인 캐릭터 선택 · 랜덤 룰렛 실전 대전'}
                </div>
              </div>
            </div>
            <span className="text-xs font-black text-white/90 shrink-0">
              {inMultiBattle ? '복귀' : '입장'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="sm:col-span-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#141d33] hover:bg-[#1c2846] border border-sky-500/45 text-sky-100 flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 text-left min-w-0">
              <Cloud className="w-4 h-4 shrink-0 text-sky-300" />
              <div className="min-w-0">
                <div className="text-xs font-black">Google 계정 연동</div>
                <div className="text-[11px] text-slate-300/85 truncate">
                  {accountEmail ? `로그인됨: ${accountEmail}` : '로그인하여 클라우드 저장/이어하기'}
                </div>
              </div>
            </div>
            <span className="text-xs font-black text-sky-300 shrink-0">
              {accountEmail ? '관리' : '로그인'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
