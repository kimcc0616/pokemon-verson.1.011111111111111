import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  MultiSavedGameData,
  MultiSaveSlotMap,
  SavedGameData,
  SaveSlotId,
  SaveSlotMap,
} from '../types/battle';
import {
  SAVE_SLOT_IDS,
  validateMultiSavedGameData,
  validateSavedGameData,
} from './saveGame';

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeAuthUser(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

interface FirestoreSaveSlotDoc {
  ownerId: string;
  slot: number;
  version: number;
  savedAt: number;
  stage: string;
  dialogue: string;
  logs: string[];
  seenLowGroups: number[];
  seenHighGroups: number[];
  pendingDraftJson: string;
  snapJson: string;
}

export async function loadSaveSlotsFromFirestore(userId: string): Promise<SaveSlotMap> {
  const path = `users/${userId}/saveSlots`;
  try {
    const snap = await getDocs(collection(db, 'users', userId, 'saveSlots'));
    const slots: SaveSlotMap = {};
    snap.forEach((d) => {
      const idNum = Number(d.id);
      if (!SAVE_SLOT_IDS.includes(idNum as SaveSlotId)) return;
      const raw = d.data() as Partial<FirestoreSaveSlotDoc>;
      if (typeof raw.snapJson !== 'string') return;
      try {
        const parsedSnap = JSON.parse(raw.snapJson);
        const parsedDraft =
          typeof raw.pendingDraftJson === 'string' && raw.pendingDraftJson.length > 0
            ? JSON.parse(raw.pendingDraftJson)
            : null;
        const candidate: SavedGameData = {
          version: Number(raw.version ?? 1),
          savedAt: Number(raw.savedAt ?? Date.now()),
          slot: idNum as SaveSlotId,
          snap: parsedSnap,
          dialogue: typeof raw.dialogue === 'string' ? raw.dialogue : '',
          logs: Array.isArray(raw.logs) ? raw.logs.map(String) : [],
          seenLowGroups: Array.isArray(raw.seenLowGroups)
            ? raw.seenLowGroups.map(Number)
            : [],
          seenHighGroups: Array.isArray(raw.seenHighGroups)
            ? raw.seenHighGroups.map(Number)
            : [],
          pendingDraft: parsedDraft,
        };
        const normalized = validateSavedGameData(candidate);
        if (normalized) {
          normalized.slot = idNum as SaveSlotId;
          slots[idNum as SaveSlotId] = normalized;
        }
      } catch {
        // Skip malformed document payload
      }
    });
    return slots;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function writeSaveSlotToFirestore(
  userId: string,
  slot: SaveSlotId,
  data: SavedGameData
): Promise<void> {
  const path = `users/${userId}/saveSlots/${slot}`;
  const sanitizedSnap = JSON.parse(
    JSON.stringify({
      ...data.snap,
      busy: false,
      gArm: false,
    })
  );
  const payload: FirestoreSaveSlotDoc = {
    ownerId: userId,
    slot,
    version: 1,
    savedAt: data.savedAt || Date.now(),
    stage: String(sanitizedSnap.stage),
    dialogue: (data.dialogue || '').slice(0, 1000),
    logs: (data.logs || []).slice(-80),
    seenLowGroups: (data.seenLowGroups || []).slice(0, 20),
    seenHighGroups: (data.seenHighGroups || []).slice(0, 20),
    pendingDraftJson: data.pendingDraft ? JSON.stringify(data.pendingDraft) : '',
    snapJson: JSON.stringify(sanitizedSnap),
  };
  try {
    await setDoc(doc(db, 'users', userId, 'saveSlots', String(slot)), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSaveSlotFromFirestore(
  userId: string,
  slot: SaveSlotId
): Promise<void> {
  const path = `users/${userId}/saveSlots/${slot}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'saveSlots', String(slot)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

interface FirestoreMultiSaveSlotDoc {
  ownerId: string;
  slot: number;
  version: number;
  savedAt: number;
  p1Name: string;
  p2Name: string;
  p1SetupJson: string;
  p2SetupJson: string;
  dialogue: string;
  logs: string[];
  snapJson: string;
}

export async function loadMultiSaveSlotsFromFirestore(
  userId: string
): Promise<MultiSaveSlotMap> {
  const path = `users/${userId}/multiSaveSlots`;
  try {
    const snap = await getDocs(collection(db, 'users', userId, 'multiSaveSlots'));
    const slots: MultiSaveSlotMap = {};
    snap.forEach((d) => {
      const idNum = Number(d.id);
      if (!SAVE_SLOT_IDS.includes(idNum as SaveSlotId)) return;
      const raw = d.data() as Partial<FirestoreMultiSaveSlotDoc>;
      if (
        typeof raw.snapJson !== 'string' ||
        typeof raw.p1SetupJson !== 'string' ||
        typeof raw.p2SetupJson !== 'string'
      ) {
        return;
      }
      try {
        const parsedSnap = JSON.parse(raw.snapJson);
        const parsedP1 = JSON.parse(raw.p1SetupJson);
        const parsedP2 = JSON.parse(raw.p2SetupJson);
        const candidate: MultiSavedGameData = {
          version: Number(raw.version ?? 1),
          savedAt: Number(raw.savedAt ?? Date.now()),
          slot: idNum as SaveSlotId,
          p1Setup: parsedP1,
          p2Setup: parsedP2,
          snap: parsedSnap,
          dialogue: typeof raw.dialogue === 'string' ? raw.dialogue : '',
          logs: Array.isArray(raw.logs) ? raw.logs.map(String) : [],
        };
        const normalized = validateMultiSavedGameData(candidate);
        if (normalized) {
          normalized.slot = idNum as SaveSlotId;
          slots[idNum as SaveSlotId] = normalized;
        }
      } catch {
        // Skip malformed document payload
      }
    });
    return slots;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function writeMultiSaveSlotToFirestore(
  userId: string,
  slot: SaveSlotId,
  data: MultiSavedGameData
): Promise<void> {
  const path = `users/${userId}/multiSaveSlots/${slot}`;
  const sanitizedSnap = JSON.parse(
    JSON.stringify({
      ...data.snap,
      busy: false,
      gArm1: false,
      gArm2: false,
    })
  );
  const payload: FirestoreMultiSaveSlotDoc = {
    ownerId: userId,
    slot,
    version: 1,
    savedAt: data.savedAt || Date.now(),
    p1Name: (data.p1Setup.name || 'P1').slice(0, 80),
    p2Name: (data.p2Setup.name || 'P2').slice(0, 80),
    p1SetupJson: JSON.stringify(data.p1Setup),
    p2SetupJson: JSON.stringify(data.p2Setup),
    dialogue: (data.dialogue || '').slice(0, 1000),
    logs: (data.logs || []).slice(-80),
    snapJson: JSON.stringify(sanitizedSnap),
  };
  try {
    await setDoc(doc(db, 'users', userId, 'multiSaveSlots', String(slot)), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMultiSaveSlotFromFirestore(
  userId: string,
  slot: SaveSlotId
): Promise<void> {
  const path = `users/${userId}/multiSaveSlots/${slot}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'multiSaveSlots', String(slot)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
