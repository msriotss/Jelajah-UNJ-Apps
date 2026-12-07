import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import type {
  BubbleNote,
  BubbleNoteKategori,
  CalibratedPoint,
  GpsCampusConfig,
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

interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function getFirebaseEnvConfig(): FirebaseEnvConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? '';
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '';
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '';
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '';
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '';
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? '';

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseEnvConfig() !== null;
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;

export function getFirestoreInstance(): Firestore | null {
  const config = getFirebaseEnvConfig();
  if (!config) {
    return null;
  }
  try {
    if (!cachedApp) {
      cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    }
    if (!cachedDb) {
      cachedDb = getFirestore(cachedApp);
    }
    return cachedDb;
  } catch {
    return null;
  }
}

export type SubmitKomaSanInput = Omit<
  KomaSanEntry,
  'id' | 'createdAt' | 'synced' | 'status' | 'catatanAdmin'
>;

export async function submitKomaSanEntry(input: SubmitKomaSanInput): Promise<KomaSanEntry> {
  const createdAt = new Date().toISOString();
  const payload = {
    nama: input.anonim ? null : input.nama,
    kontak: input.anonim ? null : input.kontak,
    anonim: input.anonim,
    peran: input.peran,
    kategori: input.kategori,
    lokasiId: input.lokasiId,
    lokasiTerkait: input.lokasiTerkait,
    catatanId: input.catatanId,
    pesan: input.pesan,
    rating: input.rating,
    status: 'baru' as KomaSanStatus,
    catatanAdmin: null,
    createdAt,
  };

  const db = getFirestoreInstance();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (db && isOnline) {
    try {
      const docRef = await addDoc(collection(db, 'komasan'), payload);
      const entry: KomaSanEntry = {
        ...payload,
        id: docRef.id,
        synced: true,
      };
      const existing = readLocalKomaSan();
      writeLocalKomaSan([entry, ...existing]);
      return entry;
    } catch {
      // Jatuh ke antrean lokal jika Firestore gagal dijangkau
    }
  }

  const localEntry: KomaSanEntry = {
    ...payload,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    synced: false,
  };
  const existing = readLocalKomaSan();
  writeLocalKomaSan([localEntry, ...existing]);
  return localEntry;
}

export async function syncPendingKomaSanEntries(): Promise<{ syncedCount: number }> {
  const db = getFirestoreInstance();
  if (!db || (typeof navigator !== 'undefined' && !navigator.onLine)) {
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
    try {
      const docRef = await addDoc(collection(db, 'komasan'), {
        nama: item.anonim ? null : item.nama,
        kontak: item.anonim ? null : item.kontak,
        anonim: item.anonim,
        peran: item.peran,
        kategori: item.kategori,
        lokasiId: item.lokasiId,
        lokasiTerkait: item.lokasiTerkait,
        catatanId: item.catatanId,
        pesan: item.pesan,
        rating: item.rating,
        status: item.status,
        catatanAdmin: item.catatanAdmin,
        createdAt: item.createdAt,
      });
      const idx = updatedLocal.findIndex((e) => e.id === item.id);
      if (idx !== -1) {
        updatedLocal[idx] = { ...item, id: docRef.id, synced: true };
        syncedCount += 1;
      }
    } catch {
      // Tetap biarkan dalam antrean jika koneksi kembali terputus
    }
  }

  if (syncedCount > 0) {
    writeLocalKomaSan(updatedLocal);
  }
  return { syncedCount };
}

export async function listKomaSanEntries(): Promise<KomaSanEntry[]> {
  const localEntries = readLocalKomaSan();
  const db = getFirestoreInstance();

  if (!db) {
    return localEntries;
  }

  try {
    await syncPendingKomaSanEntries();
    const freshLocal = readLocalKomaSan();
    const q = query(collection(db, 'komasan'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const remoteEntries: KomaSanEntry[] = snapshot.docs.map((docSnap) =>
      normalizeKomaSanEntry({
        ...(docSnap.data() as Partial<KomaSanEntry>),
        id: docSnap.id,
        synced: true,
      }),
    );

    const unsyncedLocal = freshLocal.filter((item) => !item.synced);
    const merged = [...unsyncedLocal, ...remoteEntries];
    writeLocalKomaSan(merged);
    return merged;
  } catch {
    return localEntries;
  }
}

export async function updateKomaSanEntry(
  id: string,
  patch: { status?: KomaSanStatus; catatanAdmin?: string | null },
): Promise<{ synced: boolean }> {
  const localEntries = readLocalKomaSan();
  const nextLocal = localEntries.map((item) =>
    item.id === id
      ? {
          ...item,
          ...(patch.status !== undefined ? { status: patch.status } : {}),
          ...(patch.catatanAdmin !== undefined ? { catatanAdmin: patch.catatanAdmin } : {}),
        }
      : item,
  );
  writeLocalKomaSan(nextLocal);

  const db = getFirestoreInstance();
  if (db && !id.startsWith('local-')) {
    try {
      await updateDoc(doc(db, 'komasan', id), patch);
      return { synced: true };
    } catch {
      // Mode lokal fallback
    }
  }
  return { synced: false };
}

export async function deleteKomaSanEntry(id: string): Promise<{ synced: boolean }> {
  const localEntries = readLocalKomaSan();
  const nextLocal = localEntries.filter((item) => item.id !== id);
  writeLocalKomaSan(nextLocal);

  const db = getFirestoreInstance();
  if (db && !id.startsWith('local-')) {
    try {
      await deleteDoc(doc(db, 'komasan', id));
      return { synced: true };
    } catch {
      // Mode lokal fallback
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
    mapX?: number;
    mapY?: number;
  },
): Promise<{ point: CalibratedPoint; synced: boolean }> {
  const currentLocal = readCalibratedLocations();
  const prev = currentLocal[lokasiId];
  const point: CalibratedPoint = {
    lat: lat !== null ? Number(lat.toFixed(6)) : null,
    lng: lng !== null ? Number(lng.toFixed(6)) : null,
    koordinatVerified:
      options?.koordinatVerified !== undefined
        ? options.koordinatVerified
        : lat !== null && lng !== null,
    mapX: options?.mapX !== undefined ? Math.round(options.mapX) : prev?.mapX,
    mapY: options?.mapY !== undefined ? Math.round(options.mapY) : prev?.mapY,
    updatedAt: new Date().toISOString(),
  };

  writeCalibratedLocations({
    ...currentLocal,
    [lokasiId]: point,
  });

  const db = getFirestoreInstance();
  if (db) {
    try {
      await setDoc(doc(db, 'calibrated_locations', lokasiId), point, { merge: true });
      return { point, synced: true };
    } catch {
      // Jatuh ke mode lokal bila penulisan Firestore gagal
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

  const db = getFirestoreInstance();
  if (!db) {
    return { synced: false };
  }

  try {
    await Promise.all(
      Object.entries(calibrationMap).map(([lokasiId, point]) =>
        setDoc(doc(db, 'calibrated_locations', lokasiId), point, { merge: true }),
      ),
    );
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

export async function loadCalibratedLocations(): Promise<Record<string, CalibratedPoint>> {
  const localMap = readCalibratedLocations();
  const db = getFirestoreInstance();
  if (!db) {
    return localMap;
  }

  try {
    const snapshot = await getDocs(collection(db, 'calibrated_locations'));
    const merged: Record<string, CalibratedPoint> = { ...localMap };
    snapshot.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<CalibratedPoint>;
      merged[docSnap.id] = {
        lat: typeof data.lat === 'number' ? data.lat : null,
        lng: typeof data.lng === 'number' ? data.lng : null,
        koordinatVerified: Boolean(data.koordinatVerified),
        ...(typeof data.mapX === 'number' ? { mapX: data.mapX } : {}),
        ...(typeof data.mapY === 'number' ? { mapY: data.mapY } : {}),
        updatedAt:
          typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      };
    });
    writeCalibratedLocations(merged);
    return merged;
  } catch {
    return localMap;
  }
}

export async function loadAllBubbleNotes(): Promise<Record<string, BubbleNote[]>> {
  const localNotes = readLocalBubbleNotes();
  const db = getFirestoreInstance();
  if (!db) {
    return localNotes;
  }

  try {
    const snapshot = await getDocs(collection(db, 'bubbleNotes'));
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
              updatedAt:
                typeof n.updatedAt === 'string' ? n.updatedAt : new Date().toISOString(),
            } satisfies BubbleNote;
          })
          .filter((item): item is BubbleNote => item !== null);
        merged[docSnap.id] = cleaned;
      }
    });
    writeLocalBubbleNotes(merged);
    return merged;
  } catch {
    return localNotes;
  }
}

export async function saveBubbleNotesForLocation(
  lokasiId: string,
  notes: BubbleNote[],
): Promise<{ synced: boolean }> {
  const currentLocal = readLocalBubbleNotes();
  const nextLocal = {
    ...currentLocal,
    [lokasiId]: notes,
  };
  writeLocalBubbleNotes(nextLocal);

  const db = getFirestoreInstance();
  if (db) {
    try {
      await setDoc(doc(db, 'bubbleNotes', lokasiId), {
        notes,
        updatedAt: new Date().toISOString(),
      });
      return { synced: true };
    } catch {
      // Jatuh ke mode lokal jika Firestore gagal
    }
  }
  return { synced: false };
}

export async function importAllBubbleNotes(
  notesMap: Record<string, BubbleNote[]>,
): Promise<{ synced: boolean }> {
  const currentLocal = readLocalBubbleNotes();
  const mergedLocal = { ...currentLocal, ...notesMap };
  writeLocalBubbleNotes(mergedLocal);

  const db = getFirestoreInstance();
  if (!db) {
    return { synced: false };
  }

  try {
    const entries = Object.entries(notesMap);
    await Promise.all(
      entries.map(([lokasiId, notes]) =>
        setDoc(doc(db, 'bubbleNotes', lokasiId), {
          notes,
          updatedAt: new Date().toISOString(),
        }),
      ),
    );
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

export async function saveWalkGraph(graph: WalkGraph): Promise<{ synced: boolean }> {
  writeLocalWalkGraph(graph);
  const db = getFirestoreInstance();
  if (!db) {
    return { synced: false };
  }
  try {
    await setDoc(doc(db, 'config', 'walkGraph'), {
      nodes: graph.nodes,
      edges: graph.edges,
      updatedAt: new Date().toISOString(),
    });
    return { synced: true };
  } catch {
    return { synced: false };
  }
}

export async function loadWalkGraph(fallback: WalkGraph): Promise<WalkGraph> {
  const local = readLocalWalkGraph();
  const db = getFirestoreInstance();
  if (!db) {
    return local ?? fallback;
  }
  try {
    const snapshot = await getDocs(collection(db, 'config'));
    const walkDoc = snapshot.docs.find((d) => d.id === 'walkGraph');
    if (walkDoc) {
      const sanitized = sanitizeWalkGraph(walkDoc.data());
      if (sanitized && sanitized.nodes.length > 0) {
        writeLocalWalkGraph(sanitized);
        return sanitized;
      }
    }
  } catch {
    // Gunakan lokal atau fallback
  }
  return local ?? fallback;
}

export async function loadGpsCampusConfig(): Promise<GpsCampusConfig> {
  const local = readLocalGpsCampusConfig();
  const db = getFirestoreInstance();
  if (!db) {
    return local ?? { ...DEFAULT_GPS_CAMPUS_CONFIG };
  }
  try {
    const snapshot = await getDocs(collection(db, 'konfigurasi'));
    const gpsDoc = snapshot.docs.find((d) => d.id === 'gps');
    if (gpsDoc) {
      const sanitized = sanitizeGpsCampusConfig(gpsDoc.data());
      writeLocalGpsCampusConfig(sanitized);
      return sanitized;
    }
  } catch {
    // Fallback ke localStorage jika Firestore gagal dijangkau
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

  const db = getFirestoreInstance();
  if (!db) {
    return { config: clean, synced: false };
  }
  try {
    await setDoc(doc(db, 'konfigurasi', 'gps'), clean, { merge: true });
    return { config: clean, synced: true };
  } catch {
    return { config: clean, synced: false };
  }
}

