import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  BubbleNote,
  BubbleNoteKategori,
  CalibratedPoint,
  GpsCampusConfig,
  Kategori,
  KomaSanEntry,
  KomaSanStatus,
  WalkGraph,
} from '../types';
import {
  DEFAULT_GPS_CAMPUS_CONFIG,
  normalizeKomaSanEntry,
  readCalibratedLocations,
  readLocalBubbleNotes,
  readLocalGpsCampusConfig,
  readLocalKomaSan,
  readLocalWalkGraph,
  sanitizeGpsCampusConfig,
  sanitizeWalkGraph,
  writeCalibratedLocations,
  writeLocalBubbleNotes,
  writeLocalGpsCampusConfig,
  writeLocalKomaSan,
  writeLocalWalkGraph,
} from './storage';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'satriogame12@gmail.com';
const VALID_DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig?.apiKey &&
      firebaseConfig?.projectId &&
      firebaseConfig?.appId &&
      firebaseConfig?.firestoreDatabaseId,
  );
}

const app: FirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth: Auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getFirebaseProjectInfo(): {
  projectId: string;
  databaseId: string;
} {
  return {
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) {
    return false;
  }
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function getFirestoreInstance(): Firestore | null {
  return isFirebaseConfigured() ? db : null;
}

function toIsoTimestamp(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

function clampOptionalId(id: string | null | undefined): string | null {
  if (typeof id !== 'string') return null;
  const trimmed = id.trim();
  if (!trimmed || !VALID_DOC_ID_REGEX.test(trimmed)) return null;
  return trimmed;
}

function clampOptionalStr(val: string | null | undefined, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function isOnlineBrowser(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export type SubmitKomaSanInput = Omit<
  KomaSanEntry,
  'id' | 'createdAt' | 'synced' | 'status' | 'catatanAdmin'
>;

export async function submitKomaSanEntry(input: SubmitKomaSanInput): Promise<KomaSanEntry> {
  const nowIso = new Date().toISOString();
  const cleanPesan = input.pesan.trim().slice(0, 500);
  const cleanNama = input.anonim ? null : clampOptionalStr(input.nama, 60);
  const cleanKontak = input.anonim ? null : clampOptionalStr(input.kontak, 80);
  const cleanLokasiId = clampOptionalId(input.lokasiId);
  const cleanLokasiTerkait = clampOptionalStr(input.lokasiTerkait, 120);
  const cleanCatatanId = clampOptionalId(input.catatanId);

  const localBase = {
    nama: cleanNama,
    kontak: cleanKontak,
    anonim: Boolean(input.anonim),
    peran: input.peran,
    kategori: input.kategori,
    lokasiId: cleanLokasiId,
    lokasiTerkait: cleanLokasiTerkait,
    catatanId: cleanCatatanId,
    pesan: cleanPesan,
    rating: null,
    status: 'baru' as KomaSanStatus,
    catatanAdmin: null,
    createdAt: nowIso,
  };

  const user = auth.currentUser;
  if (user && user.emailVerified && isOnlineBrowser()) {
    const path = 'komasan';
    try {
      const docRef = await addDoc(collection(db, path), {
        authorUid: user.uid,
        nama: cleanNama,
        kontak: cleanKontak,
        anonim: Boolean(input.anonim),
        peran: input.peran,
        kategori: input.kategori,
        lokasiId: cleanLokasiId,
        lokasiTerkait: cleanLokasiTerkait,
        catatanId: cleanCatatanId,
        pesan: cleanPesan,
        rating: null,
        status: 'baru',
        catatanAdmin: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const entry: KomaSanEntry = {
        ...localBase,
        id: docRef.id,
        synced: true,
      };
      const existing = readLocalKomaSan();
      writeLocalKomaSan([entry, ...existing]);
      return entry;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const localEntry: KomaSanEntry = {
    ...localBase,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    synced: false,
  };
  const existing = readLocalKomaSan();
  writeLocalKomaSan([localEntry, ...existing]);
  return localEntry;
}

export async function syncPendingKomaSanEntries(): Promise<{ syncedCount: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isOnlineBrowser()) {
    return { syncedCount: 0 };
  }

  const localEntries = readLocalKomaSan();
  const pending = localEntries.filter((e) => !e.synced);
  if (pending.length === 0) {
    return { syncedCount: 0 };
  }

  let syncedCount = 0;
  const updatedLocal = [...localEntries];

  for (const item of pending) {
    const cleanPesan = item.pesan.trim().slice(0, 500);
    if (cleanPesan.length < 10) continue;

    try {
      const docRef = await addDoc(collection(db, 'komasan'), {
        authorUid: user.uid,
        nama: item.anonim ? null : clampOptionalStr(item.nama, 60),
        kontak: item.anonim ? null : clampOptionalStr(item.kontak, 80),
        anonim: Boolean(item.anonim),
        peran: item.peran,
        kategori: item.kategori,
        lokasiId: clampOptionalId(item.lokasiId),
        lokasiTerkait: clampOptionalStr(item.lokasiTerkait, 120),
        catatanId: clampOptionalId(item.catatanId),
        pesan: cleanPesan,
        rating: null,
        status: 'baru',
        catatanAdmin: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const idx = updatedLocal.findIndex((e) => e.id === item.id);
      if (idx !== -1) {
        updatedLocal[idx] = { ...item, id: docRef.id, synced: true };
        syncedCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'komasan');
    }
  }

  if (syncedCount > 0) {
    writeLocalKomaSan(updatedLocal);
  }
  return { syncedCount };
}

export async function listKomaSanEntries(isAdminUser = false): Promise<KomaSanEntry[]> {
  const localEntries = readLocalKomaSan();
  const user = auth.currentUser;

  if (!user || !user.emailVerified || !isOnlineBrowser()) {
    return localEntries;
  }

  const path = 'komasan';
  try {
    await syncPendingKomaSanEntries();
    const freshLocal = readLocalKomaSan();
    const q = isAdminUser
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
      : query(collection(db, path), where('authorUid', '==', user.uid), limit(50));

    const snapshot = await getDocs(q);
    const remoteEntries: KomaSanEntry[] = snapshot.docs
      .map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return normalizeKomaSanEntry({
          ...(data as Partial<KomaSanEntry>),
          createdAt: toIsoTimestamp(data.createdAt),
          id: docSnap.id,
          synced: true,
        });
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unsyncedLocal = freshLocal.filter((item) => !item.synced);
    const merged = [...unsyncedLocal, ...remoteEntries];
    writeLocalKomaSan(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateKomaSanEntry(
  id: string,
  patch: { status?: KomaSanStatus; catatanAdmin?: string | null },
): Promise<{ synced: boolean }> {
  const cleanNote =
    patch.catatanAdmin !== undefined
      ? clampOptionalStr(patch.catatanAdmin, 300)
      : undefined;

  const localEntries = readLocalKomaSan();
  const nextLocal = localEntries.map((item) =>
    item.id === id
      ? {
          ...item,
          ...(patch.status !== undefined ? { status: patch.status } : {}),
          ...(cleanNote !== undefined ? { catatanAdmin: cleanNote } : {}),
        }
      : item,
  );
  writeLocalKomaSan(nextLocal);

  const user = auth.currentUser;
  if (user && user.emailVerified && !id.startsWith('local-') && VALID_DOC_ID_REGEX.test(id)) {
    const path = `komasan/${id}`;
    try {
      await updateDoc(doc(db, 'komasan', id), {
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(cleanNote !== undefined ? { catatanAdmin: cleanNote } : {}),
        updatedAt: serverTimestamp(),
      });
      return { synced: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return { synced: false };
}

export async function deleteKomaSanEntry(id: string): Promise<{ synced: boolean }> {
  const localEntries = readLocalKomaSan();
  const nextLocal = localEntries.filter((item) => item.id !== id);
  writeLocalKomaSan(nextLocal);

  const user = auth.currentUser;
  if (user && user.emailVerified && !id.startsWith('local-') && VALID_DOC_ID_REGEX.test(id)) {
    const path = `komasan/${id}`;
    try {
      await deleteDoc(doc(db, 'komasan', id));
      return { synced: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
  return { synced: false };
}

export async function saveCalibratedLocation(
  lokasiId: string,
  lat: number | null,
  lng: number | null,
  options?: {
    koordinatVerified?: boolean;
    xPercent?: number;
    yPercent?: number;
    mapX?: number;
    mapY?: number;
    nama?: string;
    fakultasUnit?: string | null;
    deskripsi?: string | null;
    kategori?: Kategori;
    subKategori?: string | null;
    foto?: string | null;
  },
): Promise<{ point: CalibratedPoint; synced: boolean }> {
  const currentLocal = readCalibratedLocations();
  const prev = currentLocal[lokasiId];
  const resolvedXPercent =
    options?.xPercent !== undefined ? Number(options.xPercent.toFixed(1)) : prev?.xPercent;
  const resolvedYPercent =
    options?.yPercent !== undefined ? Number(options.yPercent.toFixed(1)) : prev?.yPercent;
  const resolvedMapX = options?.mapX !== undefined ? Math.round(options.mapX) : prev?.mapX;
  const resolvedMapY = options?.mapY !== undefined ? Math.round(options.mapY) : prev?.mapY;
  const resolvedVerified =
    options?.koordinatVerified !== undefined
      ? options.koordinatVerified
      : prev?.koordinatVerified ?? (lat !== null && lng !== null);

  const resolvedNama =
    options?.nama !== undefined ? options.nama.trim().slice(0, 120) : prev?.nama;
  const resolvedUnit =
    options?.fakultasUnit !== undefined
      ? clampOptionalStr(options.fakultasUnit, 140)
      : prev?.fakultasUnit;
  const resolvedDeskripsi =
    options?.deskripsi !== undefined ? clampOptionalStr(options.deskripsi, 500) : prev?.deskripsi;
  const resolvedKategori = options?.kategori !== undefined ? options.kategori : prev?.kategori;
  const resolvedSubKategori =
    options?.subKategori !== undefined
      ? clampOptionalStr(options.subKategori, 80)
      : prev?.subKategori;
  const resolvedFoto =
    options?.foto !== undefined ? clampOptionalStr(options.foto, 600) : prev?.foto;

  const point: CalibratedPoint = {
    lat: lat !== null ? Number(lat.toFixed(6)) : null,
    lng: lng !== null ? Number(lng.toFixed(6)) : null,
    koordinatVerified: resolvedVerified,
    ...(typeof resolvedXPercent === 'number' ? { xPercent: resolvedXPercent } : {}),
    ...(typeof resolvedYPercent === 'number' ? { yPercent: resolvedYPercent } : {}),
    ...(typeof resolvedMapX === 'number' ? { mapX: resolvedMapX } : {}),
    ...(typeof resolvedMapY === 'number' ? { mapY: resolvedMapY } : {}),
    ...(resolvedNama ? { nama: resolvedNama } : {}),
    ...(resolvedUnit !== undefined ? { fakultasUnit: resolvedUnit } : {}),
    ...(resolvedDeskripsi !== undefined ? { deskripsi: resolvedDeskripsi } : {}),
    ...(resolvedKategori ? { kategori: resolvedKategori } : {}),
    ...(resolvedSubKategori !== undefined ? { subKategori: resolvedSubKategori } : {}),
    ...(resolvedFoto !== undefined ? { foto: resolvedFoto } : {}),
    updatedAt: new Date().toISOString(),
  };

  writeCalibratedLocations({
    ...currentLocal,
    [lokasiId]: point,
  });

  const user = auth.currentUser;
  if (user && user.emailVerified && VALID_DOC_ID_REGEX.test(lokasiId)) {
    const path = `calibrated_locations/${lokasiId}`;
    try {
      const firestorePayload: Record<string, unknown> = {
        lat: point.lat,
        lng: point.lng,
        koordinatVerified: point.koordinatVerified,
        updatedAt: serverTimestamp(),
      };
      if (typeof point.xPercent === 'number') firestorePayload.xPercent = point.xPercent;
      if (typeof point.yPercent === 'number') firestorePayload.yPercent = point.yPercent;
      if (typeof point.mapX === 'number') firestorePayload.mapX = point.mapX;
      if (typeof point.mapY === 'number') firestorePayload.mapY = point.mapY;
      if (point.nama) firestorePayload.nama = point.nama;
      if (point.fakultasUnit !== undefined) firestorePayload.fakultasUnit = point.fakultasUnit;
      if (point.deskripsi !== undefined) firestorePayload.deskripsi = point.deskripsi;
      if (point.kategori) firestorePayload.kategori = point.kategori;
      if (point.subKategori !== undefined) firestorePayload.subKategori = point.subKategori;
      if (point.foto !== undefined) firestorePayload.foto = point.foto;

      await setDoc(doc(db, 'calibrated_locations', lokasiId), firestorePayload, { merge: true });
      return { point, synced: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return { point, synced: false };
}

export async function saveBulkCalibratedLocations(
  calibrationMap: Record<string, CalibratedPoint>,
): Promise<{ synced: boolean }> {
  const currentLocal = readCalibratedLocations();
  const merged = { ...currentLocal, ...calibrationMap };
  writeCalibratedLocations(merged);

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: false };
  }

  const path = 'calibrated_locations';
  try {
    await Promise.all(
      Object.entries(calibrationMap)
        .filter(([lokasiId]) => VALID_DOC_ID_REGEX.test(lokasiId))
        .map(([lokasiId, point]) => {
          const payload: Record<string, unknown> = {
            lat: point.lat,
            lng: point.lng,
            koordinatVerified: point.koordinatVerified,
            updatedAt: serverTimestamp(),
          };
          if (typeof point.xPercent === 'number') payload.xPercent = point.xPercent;
          if (typeof point.yPercent === 'number') payload.yPercent = point.yPercent;
          if (typeof point.mapX === 'number') payload.mapX = point.mapX;
          if (typeof point.mapY === 'number') payload.mapY = point.mapY;
          if (point.nama) payload.nama = point.nama;
          if (point.fakultasUnit !== undefined) payload.fakultasUnit = point.fakultasUnit;
          if (point.deskripsi !== undefined) payload.deskripsi = point.deskripsi;
          if (point.kategori) payload.kategori = point.kategori;
          if (point.subKategori !== undefined) payload.subKategori = point.subKategori;
          if (point.foto !== undefined) payload.foto = point.foto;
          return setDoc(doc(db, 'calibrated_locations', lokasiId), payload, { merge: true });
        }),
    );
    return { synced: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCalibratedLocations(): Promise<Record<string, CalibratedPoint>> {
  const localMap = readCalibratedLocations();
  if (!isOnlineBrowser()) {
    return localMap;
  }

  const path = 'calibrated_locations';
  try {
    const snapshot = await getDocs(query(collection(db, path), limit(100)));
    const merged: Record<string, CalibratedPoint> = { ...localMap };
    snapshot.docs.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      merged[docSnap.id] = {
        lat: typeof data.lat === 'number' ? data.lat : null,
        lng: typeof data.lng === 'number' ? data.lng : null,
        koordinatVerified: Boolean(data.koordinatVerified),
        ...(typeof data.xPercent === 'number' ? { xPercent: data.xPercent } : {}),
        ...(typeof data.yPercent === 'number' ? { yPercent: data.yPercent } : {}),
        ...(typeof data.mapX === 'number' ? { mapX: data.mapX } : {}),
        ...(typeof data.mapY === 'number' ? { mapY: data.mapY } : {}),
        ...(typeof data.nama === 'string' && data.nama.trim() ? { nama: data.nama } : {}),
        ...(data.fakultasUnit !== undefined
          ? { fakultasUnit: typeof data.fakultasUnit === 'string' ? data.fakultasUnit : null }
          : {}),
        ...(data.deskripsi !== undefined
          ? { deskripsi: typeof data.deskripsi === 'string' ? data.deskripsi : null }
          : {}),
        ...(data.kategori === 'gedung' || data.kategori === 'fnb' || data.kategori === 'fasilitas'
          ? { kategori: data.kategori }
          : {}),
        ...(data.subKategori !== undefined
          ? { subKategori: typeof data.subKategori === 'string' ? data.subKategori : null }
          : {}),
        ...(data.foto !== undefined
          ? { foto: typeof data.foto === 'string' ? data.foto : null }
          : {}),
        updatedAt: toIsoTimestamp(data.updatedAt),
      };
    });
    writeCalibratedLocations(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllBubbleNotes(): Promise<Record<string, BubbleNote[]>> {
  const localNotes = readLocalBubbleNotes();
  if (!isOnlineBrowser()) {
    return localNotes;
  }

  const path = 'bubbleNotes';
  try {
    const snapshot = await getDocs(query(collection(db, path), limit(100)));
    const merged: Record<string, BubbleNote[]> = { ...localNotes };
    snapshot.docs.forEach((docSnap) => {
      const data = docSnap.data() as { notes?: unknown };
      if (Array.isArray(data.notes)) {
        const cleaned = data.notes
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const n = item as Partial<BubbleNote>;
            const teks = typeof n.teks === 'string' ? n.teks.trim().slice(0, 120) : '';
            if (!teks) return null;
            return {
              id: typeof n.id === 'string' && n.id ? n.id : `note-${Date.now()}`,
              kategori: (n.kategori as BubbleNoteKategori) ?? 'lainnya',
              teks,
              lantai: typeof n.lantai === 'string' && n.lantai.trim() ? n.lantai.trim() : null,
              sumber: n.sumber === 'pengguna' ? 'pengguna' : 'tim',
              diverifikasi: Boolean(n.diverifikasi),
              updatedAt: toIsoTimestamp(n.updatedAt),
            } satisfies BubbleNote;
          })
          .filter((item): item is BubbleNote => item !== null);
        merged[docSnap.id] = cleaned;
      }
    });
    writeLocalBubbleNotes(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBubbleNotesForLocation(
  lokasiId: string,
  notes: BubbleNote[],
): Promise<{ synced: boolean }> {
  const boundedNotes = notes.slice(0, 50).map((n) => ({
    ...n,
    teks: n.teks.trim().slice(0, 120),
  }));

  const currentLocal = readLocalBubbleNotes();
  const nextLocal = {
    ...currentLocal,
    [lokasiId]: boundedNotes,
  };
  writeLocalBubbleNotes(nextLocal);

  const user = auth.currentUser;
  if (user && user.emailVerified && VALID_DOC_ID_REGEX.test(lokasiId)) {
    const path = `bubbleNotes/${lokasiId}`;
    try {
      await setDoc(doc(db, 'bubbleNotes', lokasiId), {
        notes: boundedNotes,
        updatedAt: serverTimestamp(),
      });
      return { synced: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  return { synced: false };
}

export async function importAllBubbleNotes(
  notesMap: Record<string, BubbleNote[]>,
): Promise<{ synced: boolean }> {
  const boundedMap: Record<string, BubbleNote[]> = {};
  for (const [lokasiId, list] of Object.entries(notesMap)) {
    if (!VALID_DOC_ID_REGEX.test(lokasiId)) continue;
    boundedMap[lokasiId] = list.slice(0, 50).map((n) => ({
      ...n,
      teks: n.teks.trim().slice(0, 120),
    }));
  }

  const currentLocal = readLocalBubbleNotes();
  const mergedLocal = { ...currentLocal, ...boundedMap };
  writeLocalBubbleNotes(mergedLocal);

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: false };
  }

  const path = 'bubbleNotes';
  try {
    await Promise.all(
      Object.entries(boundedMap).map(([lokasiId, notes]) =>
        setDoc(doc(db, 'bubbleNotes', lokasiId), {
          notes,
          updatedAt: serverTimestamp(),
        }),
      ),
    );
    return { synced: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWalkGraph(graph: WalkGraph): Promise<{ synced: boolean }> {
  const boundedNodes = graph.nodes.slice(0, 300);
  const boundedEdges = graph.edges.slice(0, 600);
  const boundedGraph: WalkGraph = { nodes: boundedNodes, edges: boundedEdges };

  writeLocalWalkGraph(boundedGraph);

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: false };
  }

  const path = 'config/walkGraph';
  try {
    await setDoc(doc(db, 'config', 'walkGraph'), {
      nodes: boundedNodes,
      edges: boundedEdges,
      updatedAt: serverTimestamp(),
    });
    return { synced: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadWalkGraph(fallback: WalkGraph): Promise<WalkGraph> {
  const local = readLocalWalkGraph();
  if (!isOnlineBrowser()) {
    return local ?? fallback;
  }

  const isCurrentMapGraph = (graph: WalkGraph | null): graph is WalkGraph =>
    Boolean(graph && graph.nodes.length > 0 && graph.nodes.some((n) => (n.mapY ?? 0) > 1050));

  const path = 'config/walkGraph';
  try {
    const walkDoc = await getDoc(doc(db, 'config', 'walkGraph'));
    if (walkDoc.exists()) {
      const sanitized = sanitizeWalkGraph(walkDoc.data());
      if (isCurrentMapGraph(sanitized)) {
        writeLocalWalkGraph(sanitized);
        return sanitized;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  return isCurrentMapGraph(local) ? local : fallback;
}

export async function loadGpsCampusConfig(): Promise<GpsCampusConfig> {
  const local = readLocalGpsCampusConfig();
  if (!isOnlineBrowser()) {
    return local ?? { ...DEFAULT_GPS_CAMPUS_CONFIG };
  }

  const path = 'konfigurasi/gps';
  try {
    const gpsDoc = await getDoc(doc(db, 'konfigurasi', 'gps'));
    if (gpsDoc.exists()) {
      const raw = gpsDoc.data() as Record<string, unknown>;
      const sanitized = sanitizeGpsCampusConfig({
        ...raw,
        updatedAt: toIsoTimestamp(raw.updatedAt),
      });
      writeLocalGpsCampusConfig(sanitized);
      return sanitized;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  return local;
}

export async function saveGpsCampusConfig(
  config: GpsCampusConfig,
): Promise<{ config: GpsCampusConfig; synced: boolean }> {
  const clean = sanitizeGpsCampusConfig({
    ...config,
    updatedAt: new Date().toISOString(),
  });
  writeLocalGpsCampusConfig(clean);

  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { config: clean, synced: false };
  }

  const path = 'konfigurasi/gps';
  try {
    await setDoc(doc(db, 'konfigurasi', 'gps'), {
      centerLat: clean.centerLat,
      centerLng: clean.centerLng,
      campusRadiusMeters: clean.campusRadiusMeters,
      defaultWeakThresholdMeters: clean.defaultWeakThresholdMeters,
      offRouteThresholdMeters: clean.offRouteThresholdMeters,
      arrivalRadiusMeters: clean.arrivalRadiusMeters,
      updatedAt: serverTimestamp(),
    });
    return { config: clean, synced: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
