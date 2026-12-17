import type {
  MultiSavedGameData,
  MultiSaveSlotMap,
  SavedGameData,
  SaveSlotId,
  SaveSlotMap,
  StageId,
} from '../types/battle';

export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

const SAVE_SLOTS_KEY = 'poke_rpg_battle_saves_v2';
const LEGACY_SAVE_KEY = 'poke_rpg_battle_save_v1';
const MULTI_SAVE_SLOTS_KEY = 'poke_rpg_multi_saves_v1';
const IDB_NAME = 'poke_rpg_permanent_save_db';
const IDB_STORE = 'saves';
const IDB_SLOTS_KEY = 'manual_checkpoints_v2';
const IDB_MULTI_SLOTS_KEY = 'multi_checkpoints_v1';
const LEGACY_IDB_KEY = 'manual_checkpoint_v1';
const VALID_STAGES: StageId[] = ['GREEN', 'RED', 'KORRINA', 'SAWYER', 'CYNTHIA', 'STEVEN', 'KUKUI', 'N', 'GIOVANNI', 'LYSANDRE', 'DUMMY'];

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null;
}

export function validateSavedGameData(parsed: unknown): SavedGameData | null {
  return validateAndNormalizeSave(parsed);
}

function validateAndNormalizeSave(parsed: unknown): SavedGameData | null {
  if (!isRecord(parsed)) return null;
  if (parsed.version !== 1 || typeof parsed.savedAt !== 'number') return null;

  const snap = parsed.snap;
  if (!isRecord(snap)) return null;
  if (!VALID_STAGES.includes(snap.stage as StageId)) return null;
  if (!Array.isArray(snap.pt) || snap.pt.length === 0) return null;
  if (!Array.isArray(snap.et) || snap.et.length === 0) return null;
  if (
    typeof snap.pi !== 'number' ||
    snap.pi < 0 ||
    snap.pi >= snap.pt.length ||
    typeof snap.ei !== 'number' ||
    snap.ei < 0 ||
    snap.ei >= snap.et.length
  ) {
    return null;
  }

  const cloned = JSON.parse(JSON.stringify(parsed)) as SavedGameData;
  cloned.snap.busy = false;
  cloned.snap.gArm = false;
  return cloned;
}

function validateAndNormalizeSlots(raw: unknown): SaveSlotMap {
  if (!isRecord(raw)) return {};
  const result: SaveSlotMap = {};
  for (const id of SAVE_SLOT_IDS) {
    const candidate = raw[String(id)] ?? raw[id as unknown as string];
    const normalized = validateAndNormalizeSave(candidate);
    if (normalized) {
      normalized.slot = id;
      result[id] = normalized;
    }
  }
  return result;
}

function openSaveDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        resolve(null);
        return;
      }
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeSlotsToIdb(slots: SaveSlotMap): Promise<void> {
  const db = await openSaveDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(slots, IDB_SLOTS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB write errors
  } finally {
    db.close();
  }
}

async function readSlotsFromIdb(): Promise<SaveSlotMap> {
  const db = await openSaveDb();
  if (!db) return {};
  try {
    const rawV2 = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_SLOTS_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    const parsedV2 = validateAndNormalizeSlots(rawV2);
    if (hasAnySavedSlot(parsedV2)) {
      return parsedV2;
    }

    const rawLegacy = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(LEGACY_IDB_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    const legacy = validateAndNormalizeSave(rawLegacy);
    if (legacy) {
      legacy.slot = 1;
      return { 1: legacy };
    }
    return {};
  } catch {
    return {};
  } finally {
    db.close();
  }
}

export function hasAnySavedSlot(slots: SaveSlotMap): boolean {
  return SAVE_SLOT_IDS.some((id) => Boolean(slots[id]));
}

export function getMostRecentSlot(
  slots: SaveSlotMap
): { slot: SaveSlotId; data: SavedGameData } | null {
  let best: { slot: SaveSlotId; data: SavedGameData } | null = null;
  for (const id of SAVE_SLOT_IDS) {
    const data = slots[id];
    if (data && (!best || data.savedAt > best.data.savedAt)) {
      best = { slot: id, data };
    }
  }
  return best;
}

export function loadAllSaveSlots(): SaveSlotMap {
  try {
    const rawV2 = window.localStorage.getItem(SAVE_SLOTS_KEY);
    if (rawV2) {
      const slots = validateAndNormalizeSlots(JSON.parse(rawV2));
      if (hasAnySavedSlot(slots)) return slots;
    }

    const rawLegacy = window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (rawLegacy) {
      const legacy = validateAndNormalizeSave(JSON.parse(rawLegacy));
      if (legacy) {
        legacy.slot = 1;
        const migrated: SaveSlotMap = { 1: legacy };
        try {
          window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(migrated));
        } catch {
          // Ignore mirror error
        }
        return migrated;
      }
    }
    return {};
  } catch {
    return {};
  }
}

export async function loadAllSaveSlotsBackup(): Promise<SaveSlotMap> {
  const local = loadAllSaveSlots();
  if (hasAnySavedSlot(local)) return local;

  const fromIdb = await readSlotsFromIdb();
  if (hasAnySavedSlot(fromIdb)) {
    try {
      window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(fromIdb));
    } catch {
      // Ignore localStorage mirror error
    }
  }
  return fromIdb;
}

export function writeSaveSlot(slot: SaveSlotId, data: SavedGameData): boolean {
  try {
    const current = loadAllSaveSlots();
    const sanitized: SavedGameData = JSON.parse(
      JSON.stringify({
        ...data,
        version: 1,
        slot,
        savedAt: Date.now(),
        logs: data.logs.slice(-80),
        snap: {
          ...data.snap,
          busy: false,
          gArm: false,
        },
      })
    );
    const next: SaveSlotMap = {
      ...current,
      [slot]: sanitized,
    };
    window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(next));
    void writeSlotsToIdb(next);
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function clearSaveSlot(slot: SaveSlotId): SaveSlotMap {
  const current = loadAllSaveSlots();
  const next: SaveSlotMap = { ...current };
  delete next[slot];
  try {
    if (hasAnySavedSlot(next)) {
      window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(SAVE_SLOTS_KEY);
      window.localStorage.removeItem(LEGACY_SAVE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  void writeSlotsToIdb(next);
  return next;
}

export function validateMultiSavedGameData(parsed: unknown): MultiSavedGameData | null {
  if (!isRecord(parsed)) return null;
  if (parsed.version !== 1 || typeof parsed.savedAt !== 'number') return null;

  const p1Setup = parsed.p1Setup;
  const p2Setup = parsed.p2Setup;
  if (!isRecord(p1Setup) || !isRecord(p2Setup)) return null;
  if (typeof p1Setup.name !== 'string' || typeof p2Setup.name !== 'string') return null;
  if (!Array.isArray(p1Setup.draft) || !Array.isArray(p2Setup.draft)) return null;

  const snap = parsed.snap;
  if (!isRecord(snap)) return null;
  if (!Array.isArray(snap.t1) || snap.t1.length === 0) return null;
  if (!Array.isArray(snap.t2) || snap.t2.length === 0) return null;
  if (
    typeof snap.i1 !== 'number' ||
    snap.i1 < 0 ||
    snap.i1 >= snap.t1.length ||
    typeof snap.i2 !== 'number' ||
    snap.i2 < 0 ||
    snap.i2 >= snap.t2.length
  ) {
    return null;
  }
  if (snap.perspective !== 1 && snap.perspective !== 2) return null;

  const cloned = JSON.parse(JSON.stringify(parsed)) as MultiSavedGameData;
  cloned.snap.busy = false;
  cloned.snap.gArm1 = false;
  cloned.snap.gArm2 = false;
  return cloned;
}

function validateAndNormalizeMultiSlots(raw: unknown): MultiSaveSlotMap {
  if (!isRecord(raw)) return {};
  const result: MultiSaveSlotMap = {};
  for (const id of SAVE_SLOT_IDS) {
    const candidate = raw[String(id)] ?? raw[id as unknown as string];
    const normalized = validateMultiSavedGameData(candidate);
    if (normalized) {
      normalized.slot = id;
      result[id] = normalized;
    }
  }
  return result;
}

async function writeMultiSlotsToIdb(slots: MultiSaveSlotMap): Promise<void> {
  const db = await openSaveDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(slots, IDB_MULTI_SLOTS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB write errors
  } finally {
    db.close();
  }
}

async function readMultiSlotsFromIdb(): Promise<MultiSaveSlotMap> {
  const db = await openSaveDb();
  if (!db) return {};
  try {
    const raw = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_MULTI_SLOTS_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return validateAndNormalizeMultiSlots(raw);
  } catch {
    return {};
  } finally {
    db.close();
  }
}

export function hasAnyMultiSavedSlot(slots: MultiSaveSlotMap): boolean {
  return SAVE_SLOT_IDS.some((id) => Boolean(slots[id]));
}

export function getMostRecentMultiSlot(
  slots: MultiSaveSlotMap
): { slot: SaveSlotId; data: MultiSavedGameData } | null {
  let best: { slot: SaveSlotId; data: MultiSavedGameData } | null = null;
  for (const id of SAVE_SLOT_IDS) {
    const data = slots[id];
    if (data && (!best || data.savedAt > best.data.savedAt)) {
      best = { slot: id, data };
    }
  }
  return best;
}

export function loadAllMultiSaveSlots(): MultiSaveSlotMap {
  try {
    const raw = window.localStorage.getItem(MULTI_SAVE_SLOTS_KEY);
    if (!raw) return {};
    return validateAndNormalizeMultiSlots(JSON.parse(raw));
  } catch {
    return {};
  }
}

export async function loadAllMultiSaveSlotsBackup(): Promise<MultiSaveSlotMap> {
  const local = loadAllMultiSaveSlots();
  if (hasAnyMultiSavedSlot(local)) return local;

  const fromIdb = await readMultiSlotsFromIdb();
  if (hasAnyMultiSavedSlot(fromIdb)) {
    try {
      window.localStorage.setItem(MULTI_SAVE_SLOTS_KEY, JSON.stringify(fromIdb));
    } catch {
      // Ignore localStorage mirror error
    }
  }
  return fromIdb;
}

export function writeMultiSaveSlot(slot: SaveSlotId, data: MultiSavedGameData): boolean {
  try {
    const current = loadAllMultiSaveSlots();
    const sanitized: MultiSavedGameData = JSON.parse(
      JSON.stringify({
        ...data,
        version: 1,
        slot,
        savedAt: Date.now(),
        logs: data.logs.slice(-80),
        snap: {
          ...data.snap,
          busy: false,
          gArm1: false,
          gArm2: false,
        },
      })
    );
    const next: MultiSaveSlotMap = {
      ...current,
      [slot]: sanitized,
    };
    window.localStorage.setItem(MULTI_SAVE_SLOTS_KEY, JSON.stringify(next));
    void writeMultiSlotsToIdb(next);
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function clearMultiSaveSlot(slot: SaveSlotId): MultiSaveSlotMap {
  const current = loadAllMultiSaveSlots();
  const next: MultiSaveSlotMap = { ...current };
  delete next[slot];
  try {
    if (hasAnyMultiSavedSlot(next)) {
      window.localStorage.setItem(MULTI_SAVE_SLOTS_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(MULTI_SAVE_SLOTS_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  void writeMultiSlotsToIdb(next);
  return next;
}

export function formatSavedTime(timestamp: number): string {
  try {
    const d = new Date(timestamp);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}.${m}.${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}
