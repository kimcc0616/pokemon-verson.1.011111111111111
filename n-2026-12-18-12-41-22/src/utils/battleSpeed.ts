export type BattleSpeed = 1 | 2 | 2.5;

export const BATTLE_SPEED_OPTIONS: readonly BattleSpeed[] = [1, 2, 2.5];

const STORAGE_KEY = 'kukui_battle_speed';

let currentBattleSpeed: BattleSpeed = 1;
const listeners = new Set<(speed: BattleSpeed) => void>();

function normalizeBattleSpeed(raw: unknown): BattleSpeed {
  const num = Number(raw);
  if (num === 2 || num === 2.5) return num;
  return 1;
}

function applyCssBattleSpeed(speed: BattleSpeed): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--battle-speed', String(speed));
  }
}

if (typeof window !== 'undefined') {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      currentBattleSpeed = normalizeBattleSpeed(saved);
    }
  } catch {
    // ignore storage errors
  }
  applyCssBattleSpeed(currentBattleSpeed);
}

export function getBattleSpeed(): BattleSpeed {
  return currentBattleSpeed;
}

export function setBattleSpeed(speed: BattleSpeed): BattleSpeed {
  const next = normalizeBattleSpeed(speed);
  currentBattleSpeed = next;
  applyCssBattleSpeed(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  }
  listeners.forEach((cb) => cb(next));
  return next;
}

export function cycleBattleSpeed(): BattleSpeed {
  const idx = BATTLE_SPEED_OPTIONS.indexOf(currentBattleSpeed);
  const next = BATTLE_SPEED_OPTIONS[(idx + 1) % BATTLE_SPEED_OPTIONS.length];
  return setBattleSpeed(next);
}

export function subscribeBattleSpeed(cb: (speed: BattleSpeed) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function scaleMs(ms: number): number {
  if (ms <= 0) return 0;
  return Math.max(8, Math.round(ms / currentBattleSpeed));
}

export function waitBattle(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, scaleMs(ms));
  });
}
