import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, FolderOpen, LogOut, Play, RotateCcw, Sparkles } from 'lucide-react';
import { STAGES } from '../data/pokemonData';
import type { SaveSlotId, SaveSlotMap } from '../types/battle';
import { formatSavedTime, getMostRecentSlot } from '../utils/saveGame';

interface StartAuthModalProps {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  cloudSlots: SaveSlotMap;
  localSlots: SaveSlotMap;
  canCancel?: boolean;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onResumeCloudSlot: (slot: SaveSlotId) => void;
  onSyncLocalToCloudAndResume?: () => void;
  onResumeLocalSlot: (slot: SaveSlotId) => void;
  onOpenLocalLoadModal: () => void;
  onStartFresh: () => void;
  onCancel?: () => void;
}

const GoogleMark: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.12A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.26A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.55.38-2.26V6.62H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.38l4.01-3.12Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.78c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.26 6.62l4.01 3.12C6.22 6.89 8.87 4.78 12 4.78Z"
    />
  </svg>
);

export const StartAuthModal: React.FC<StartAuthModalProps> = ({
  user,
  authReady,
  authBusy,
  authError,
  cloudSlots,
  localSlots,
  canCancel = false,
  onGoogleLogin,
  onGoogleLogout,
  onResumeCloudSlot,
  onSyncLocalToCloudAndResume,
  onResumeLocalSlot,
  onOpenLocalLoadModal,
  onStartFresh,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<'google' | 'local'>('google');

  const latestCloud = getMostRecentSlot(cloudSlots);
  const latestLocal = getMostRecentSlot(localSlots);
  const cloudMeta = latestCloud ? STAGES[latestCloud.data.snap.stage] : null;
  const localMeta = latestLocal ? STAGES[latestLocal.data.snap.stage] : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-auth-title"
    >
      <div className="w-full max-w-[540px] my-auto rounded-2xl border-2 border-sky-400/60 bg-[#111727] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Hero Header */}
        <div className="px-5 py-4 bg-[linear-gradient(135deg,#0f172a,#172554)] border-b border-slate-700/80 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-black tracking-widest text-sky-300 uppercase">
              POKÉMON CHAMPION EDITION
            </div>
            <h1 id="start-auth-title" className="text-lg sm:text-xl font-black text-white mt-0.5">
              모험 시작 · 저장 데이터 연동
            </h1>
          </div>
          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer shrink-0"
            >
              닫기
            </button>
          )}
        </div>

        {/* Two Tabs: Google Login (default) & Guest / Local */}
        <div className="grid grid-cols-2 bg-[#0b101d] border-b border-slate-700/80 p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('google')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'google'
                ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] border border-sky-300/60'
                : 'bg-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <Cloud className="w-4 h-4 shrink-0" />
            Google 계정 로그인
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'local'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_4px_14px_rgba(16,185,129,0.28)] border border-emerald-300/60'
                : 'bg-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            <FolderOpen className="w-4 h-4 shrink-0" />
            게스트 / 로컬 시작
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-5 space-y-4">
          {activeTab === 'google' ? (
            <>
              {!authReady || authBusy ? (
                <div className="rounded-xl border border-sky-500/40 bg-sky-950/35 px-4 py-6 text-center space-y-3">
                  <div className="w-8 h-8 mx-auto rounded-full border-4 border-sky-400 border-t-transparent animate-spin" />
                  <div className="text-sm font-black text-sky-200">
                    {authBusy
                      ? 'Google 계정 로그인 및 저장 데이터를 불러오는 중...'
                      : '계정 연결 상태를 확인하는 중...'}
                  </div>
                </div>
              ) : !user ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-700/80 bg-[#161f35] p-4 space-y-2">
                    <div className="text-sm font-black text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
                      로그인만 하면 즉시 이어하기!
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Google 계정으로 로그인하면 클라우드에 저장된 배틀 진행 상황과 파티 데이터를 불러와{' '}
                      <span className="text-sky-300 font-bold">별도 절차 없이 바로 이어하기</span>가 시작됩니다.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onGoogleLogin}
                    disabled={authBusy}
                    className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.99] text-slate-900 font-black text-sm sm:text-base flex items-center justify-center gap-3 shadow-[0_8px_24px_rgba(255,255,255,0.14)] cursor-pointer transition-all disabled:opacity-50"
                  >
                    <GoogleMark />
                    Google 계정으로 로그인
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="rounded-xl border border-sky-400/50 bg-[#152038] p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || 'Google 프로필'}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full border-2 border-sky-400/70 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-sky-600 border-2 border-sky-300 flex items-center justify-center font-black text-white shrink-0">
                          {(user.displayName || user.email || 'G')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white truncate">
                          {user.displayName || 'Google 트레이너'}
                        </div>
                        <div className="text-xs text-sky-200/80 truncate">{user.email}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onGoogleLogout}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      로그아웃
                    </button>
                  </div>

                  {latestCloud && cloudMeta ? (
                    <div className="rounded-xl border border-emerald-400/55 bg-[#122624] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-emerald-300">
                          ☁️ 클라우드 최근 저장 데이터 (슬롯 {latestCloud.slot})
                        </span>
                        <span className="text-[11px] font-bold text-slate-300">
                          {formatSavedTime(latestCloud.data.savedAt)}
                        </span>
                      </div>
                      <div className="text-sm font-black text-white">
                        {cloudMeta.location} · VS {cloudMeta.trainerTitle}
                      </div>
                      <button
                        type="button"
                        onClick={() => onResumeCloudSlot(latestCloud.slot)}
                        className="w-full py-3 px-4 rounded-xl bg-[linear-gradient(90deg,#059669,#0d9488)] hover:brightness-110 border border-emerald-300/70 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Play className="w-4 h-4" />
                        저장된 데이터로 바로 이어하기
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-700 bg-[#161e32] p-4 space-y-3">
                      <div className="text-xs font-bold text-slate-300">
                        이 Google 계정에는 아직 클라우드에 저장된 모험 기록이 없습니다.
                      </div>
                      {latestLocal && onSyncLocalToCloudAndResume && (
                        <button
                          type="button"
                          onClick={onSyncLocalToCloudAndResume}
                          className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(90deg,#0284c7,#2563eb)] hover:brightness-110 border border-sky-300/60 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all"
                        >
                          <Cloud className="w-4 h-4" />
                          이 기기의 로컬 저장 데이터 계정 동기화 후 이어하기
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onStartFresh}
                        className="w-full py-3 px-4 rounded-xl bg-[linear-gradient(90deg,#be123c,#dc2626)] hover:brightness-110 border border-rose-300/60 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <RotateCcw className="w-4 h-4" />
                        새 모험 시작하기 (파티 선택)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {authError && (
                <div className="rounded-xl border border-rose-500/70 bg-rose-950/55 px-3.5 py-2.5 text-xs font-bold text-rose-200">
                  {authError}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3.5">
              {latestLocal && localMeta ? (
                <div className="rounded-xl border border-emerald-400/55 bg-[#122624] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-emerald-300">
                      💾 이 기기 최근 저장 데이터 (슬롯 {latestLocal.slot})
                    </span>
                    <span className="text-[11px] font-bold text-slate-300">
                      {formatSavedTime(latestLocal.data.savedAt)}
                    </span>
                  </div>
                  <div className="text-sm font-black text-white">
                    {localMeta.location} · VS {localMeta.trainerTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onResumeLocalSlot(latestLocal.slot)}
                      className="py-2.5 px-3 rounded-xl bg-[linear-gradient(90deg,#059669,#0d9488)] hover:brightness-110 border border-emerald-300/70 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Play className="w-4 h-4" />
                      바로 이어하기
                    </button>
                    <button
                      type="button"
                      onClick={onOpenLocalLoadModal}
                      className="py-2.5 px-3 rounded-xl bg-[#182640] hover:bg-[#1f3154] border border-sky-400/55 text-sky-100 text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                    >
                      <FolderOpen className="w-4 h-4" />
                      슬롯 선택하기
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#151c2e] p-4 text-xs font-semibold text-slate-300">
                  이 브라우저에 저장된 로컬 데이터가 없습니다. 아래 버튼으로 스타터 파티를 구성하고 모험을 시작하세요!
                </div>
              )}

              <button
                type="button"
                onClick={onStartFresh}
                className="w-full py-3 px-4 rounded-xl bg-[linear-gradient(90deg,#be123c,#dc2626)] hover:brightness-110 border border-rose-300/60 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                처음부터 새 모험 시작 (파티 선택)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
