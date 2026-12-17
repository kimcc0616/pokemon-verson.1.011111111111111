import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    return { hasError: true, message: raw };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Uncaught app error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#090d16] p-4 text-slate-100">
          <div className="max-w-md w-full rounded-2xl border-2 border-rose-500/60 bg-[#121827] p-6 shadow-2xl space-y-3 text-center">
            <h2 className="text-lg font-black text-rose-300">오류가 발생했습니다</h2>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              일시적인 동기화 또는 실행 오류가 발생했습니다. 페이지를 새로고침하면 정상적으로 이어할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-black cursor-pointer"
            >
              새로고침
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
