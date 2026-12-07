import type {
  BubbleNote,
  BubbleNoteKategori,
  CalibratedPoint,
  KomaSanDraft,
  KomaSanEntry,
  KomaSanKategori,
  KomaSanStatus,
  MapMode,
  ThemeMode,
  UserProfile,
  WalkEdge,
  WalkGraph,
  WalkNode,
} from '../types';

export const STORAGE_KEYS = {
  PROFILE: 'jelajahunj:profile',
  THEME: 'jelajahunj:theme',
  KOMASAN: 'jelajahunj:komasan',
  KOMASAN_DRAFT: 'jelajahunj:komasanDraft',
  KOMASAN_RATE_LIMIT: 'jelajahunj:komasanRateLimit',
  FAVORITES: 'jelajahunj:favorites',
  RECENT_SEARCHES: 'jelajahunj:recentSearches',
  MAP_MODE: 'jelajahunj:mapMode',
  CALIBRATION: 'jelajahunj:calibration',
  NOTES: 'jelajahunj:notes',
  WALK_GRAPH: 'jelajahunj:walkGraph',
  ADMIN_UNLOCKED: 'jelajahunj:adminUnlocked',
  ADMIN_PIN_FAILS: 'jelajahunj:adminPinFails',
  ADMIN_LOCK_UNTIL: 'jelajahunj:adminLockUntil',
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  onboardingDone: false,
  companion: 'uno',
  outfit: 'almamater',
  accentColor: 'green',
  updatedAt: new Date(0).toISOString(),
};

export function readProfile(): UserProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (!raw) {
      return DEFAULT_PROFILE;
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const accentColor =
      parsed.accentColor === 'gold' ||
      parsed.accentColor === 'cream' ||
      parsed.accentColor === 'sage' ||
      parsed.accentColor === 'crimson' ||
      parsed.accentColor === 'green'
        ? parsed.accentColor
        : 'green';
    return {
      onboardingDone: Boolean(parsed.onboardingDone),
      companion: parsed.companion === 'jeje' ? 'jeje' : 'uno',
      outfit:
        parsed.outfit === 'kaus' ||
        parsed.outfit === 'hoodie' ||
        parsed.outfit === 'kemeja' ||
        parsed.outfit === 'almamater'
          ? parsed.outfit
          : 'almamater',
      accentColor,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function writeProfile(profile: UserProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // Abaikan jika penyimpanan browser penuh atau dibatasi
  }
}

export function readInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function writeTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function normalizeKomaSanKategori(raw: unknown): KomaSanKategori {
  if (
    raw === 'saran' ||
    raw === 'kritik' ||
    raw === 'koreksi' ||
    raw === 'ide-fitur' ||
    raw === 'fasilitas' ||
    raw === 'lainnya'
  ) {
    return raw;
  }
  return 'saran';
}

export function normalizeKomaSanStatus(raw: unknown): KomaSanStatus {
  if (raw === 'dibaca' || raw === 'ditindaklanjuti') {
    return raw;
  }
  return 'baru';
}

export function normalizeKomaSanEntry(raw: Partial<KomaSanEntry> & { id: string }): KomaSanEntry {
  const anonim = raw.anonim !== undefined ? Boolean(raw.anonim) : raw.nama === null;
  return {
    id: raw.id,
    nama: !anonim && typeof raw.nama === 'string' && raw.nama.trim() ? raw.nama.trim() : null,
    kontak:
      !anonim && typeof raw.kontak === 'string' && raw.kontak.trim() ? raw.kontak.trim() : null,
    anonim,
    peran:
      raw.peran === 'pengunjung' || raw.peran === 'eksternal' ? raw.peran : 'mahasiswa',
    kategori: normalizeKomaSanKategori(raw.kategori),
    lokasiId:
      typeof raw.lokasiId === 'string' && raw.lokasiId.trim() ? raw.lokasiId.trim() : null,
    lokasiTerkait:
      typeof raw.lokasiTerkait === 'string' && raw.lokasiTerkait.trim()
        ? raw.lokasiTerkait.trim()
        : null,
    catatanId:
      typeof raw.catatanId === 'string' && raw.catatanId.trim() ? raw.catatanId.trim() : null,
    pesan: typeof raw.pesan === 'string' ? raw.pesan : '',
    rating:
      typeof raw.rating === 'number' && raw.rating >= 1 && raw.rating <= 5
        ? Math.round(raw.rating)
        : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    synced: Boolean(raw.synced),
    status: normalizeKomaSanStatus(raw.status),
    catatanAdmin:
      typeof raw.catatanAdmin === 'string' && raw.catatanAdmin.trim()
        ? raw.catatanAdmin.trim()
        : null,
  };
}

export function readLocalKomaSan(): KomaSanEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.KOMASAN);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Partial<KomaSanEntry> & { id: string } =>
        Boolean(item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'),
      )
      .map((item) => normalizeKomaSanEntry(item));
  } catch {
    return [];
  }
}

export function writeLocalKomaSan(entries: KomaSanEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.KOMASAN, JSON.stringify(entries));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function readKomaSanDraft(): KomaSanDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.KOMASAN_DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KomaSanDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      kategori: normalizeKomaSanKategori(parsed.kategori),
      peran:
        parsed.peran === 'pengunjung' || parsed.peran === 'eksternal'
          ? parsed.peran
          : 'mahasiswa',
      lokasiId: typeof parsed.lokasiId === 'string' ? parsed.lokasiId : null,
      lokasiTerkait: typeof parsed.lokasiTerkait === 'string' ? parsed.lokasiTerkait : null,
      catatanId: typeof parsed.catatanId === 'string' ? parsed.catatanId : null,
      pesan: typeof parsed.pesan === 'string' ? parsed.pesan : '',
      rating:
        typeof parsed.rating === 'number' && parsed.rating >= 1 && parsed.rating <= 5
          ? Math.round(parsed.rating)
          : null,
      anonim: parsed.anonim !== undefined ? Boolean(parsed.anonim) : true,
      nama: typeof parsed.nama === 'string' ? parsed.nama : '',
      kontak: typeof parsed.kontak === 'string' ? parsed.kontak : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeKomaSanDraft(draft: KomaSanDraft | null): void {
  try {
    if (!draft) {
      window.localStorage.removeItem(STORAGE_KEYS.KOMASAN_DRAFT);
    } else {
      window.localStorage.setItem(STORAGE_KEYS.KOMASAN_DRAFT, JSON.stringify(draft));
    }
  } catch {
    // Abaikan
  }
}

export function readKomaSanRateLimit(): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.KOMASAN_RATE_LIMIT);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

export function writeKomaSanRateLimit(timestamps: number[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.KOMASAN_RATE_LIMIT, JSON.stringify(timestamps));
  } catch {
    // Abaikan
  }
}

export function readAdminSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEYS.ADMIN_UNLOCKED) === '1';
  } catch {
    return false;
  }
}

export function writeAdminSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(STORAGE_KEYS.ADMIN_UNLOCKED, '1');
    } else {
      window.sessionStorage.removeItem(STORAGE_KEYS.ADMIN_UNLOCKED);
    }
  } catch {
    // Abaikan
  }
}

export function readAdminLockoutState(): { failedAttempts: number; lockUntilMs: number } {
  try {
    const fails = Number(window.sessionStorage.getItem(STORAGE_KEYS.ADMIN_PIN_FAILS) ?? '0');
    const until = Number(window.sessionStorage.getItem(STORAGE_KEYS.ADMIN_LOCK_UNTIL) ?? '0');
    return {
      failedAttempts: Number.isFinite(fails) ? fails : 0,
      lockUntilMs: Number.isFinite(until) ? until : 0,
    };
  } catch {
    return { failedAttempts: 0, lockUntilMs: 0 };
  }
}

export function writeAdminLockoutState(failedAttempts: number, lockUntilMs: number): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEYS.ADMIN_PIN_FAILS, String(failedAttempts));
    window.sessionStorage.setItem(STORAGE_KEYS.ADMIN_LOCK_UNTIL, String(lockUntilMs));
  } catch {
    // Abaikan
  }
}

export function readFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FAVORITES);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(ids));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function writeRecentSearches(terms: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(terms.slice(0, 5)));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function readMapMode(): MapMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.MAP_MODE);
    return raw === 'nyata' ? 'nyata' : 'ilustrasi';
  } catch {
    return 'ilustrasi';
  }
}

export function writeMapMode(mode: MapMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.MAP_MODE, mode);
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function readCalibratedLocations(): Record<string, CalibratedPoint> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CALIBRATION);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, Partial<CalibratedPoint>>;
    if (!parsed || typeof parsed !== 'object') {
      return {};
    }
    const clean: Record<string, CalibratedPoint> = {};
    for (const [id, item] of Object.entries(parsed)) {
      if (!item || typeof item !== 'object') continue;
      clean[id] = {
        lat: typeof item.lat === 'number' ? item.lat : null,
        lng: typeof item.lng === 'number' ? item.lng : null,
        koordinatVerified: Boolean(item.koordinatVerified),
        ...(typeof item.mapX === 'number' ? { mapX: item.mapX } : {}),
        ...(typeof item.mapY === 'number' ? { mapY: item.mapY } : {}),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeCalibratedLocations(map: Record<string, CalibratedPoint>): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.CALIBRATION, JSON.stringify(map));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

const VALID_NOTE_KATEGORI = new Set<BubbleNoteKategori>([
  'musala',
  'toilet',
  'lift',
  'kantin',
  'ruang',
  'wifi',
  'colokan',
  'lainnya',
]);

export function sanitizeBubbleNote(raw: unknown): BubbleNote | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Partial<BubbleNote>;
  const teks = typeof obj.teks === 'string' ? obj.teks.trim().slice(0, 120) : '';
  if (!teks) {
    return null;
  }
  const kategori: BubbleNoteKategori =
    obj.kategori && VALID_NOTE_KATEGORI.has(obj.kategori) ? obj.kategori : 'lainnya';
  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kategori,
    teks,
    lantai:
      typeof obj.lantai === 'string' && obj.lantai.trim() ? obj.lantai.trim() : null,
    sumber: obj.sumber === 'pengguna' ? 'pengguna' : 'tim',
    diverifikasi: Boolean(obj.diverifikasi),
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt
        : new Date().toISOString(),
  };
}

export function readLocalBubbleNotes(): Record<string, BubbleNote[]> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.NOTES);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return {};
    }
    const result: Record<string, BubbleNote[]> = {};
    for (const [lokasiId, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        result[lokasiId] = list
          .map((item) => sanitizeBubbleNote(item))
          .filter((item): item is BubbleNote => item !== null);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function writeLocalBubbleNotes(notesMap: Record<string, BubbleNote[]>): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notesMap));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}

export function sanitizeWalkGraph(raw: unknown): WalkGraph | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { nodes?: unknown; edges?: unknown };
  if (!Array.isArray(obj.nodes) || !Array.isArray(obj.edges)) return null;

  const nodes: WalkNode[] = [];
  for (const item of obj.nodes) {
    if (!item || typeof item !== 'object') continue;
    const n = item as Partial<WalkNode>;
    const id = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : '';
    const mapX = typeof n.mapX === 'number' ? n.mapX : typeof n.x === 'number' ? n.x : NaN;
    const mapY = typeof n.mapY === 'number' ? n.mapY : typeof n.y === 'number' ? n.y : NaN;
    if (!id || !Number.isFinite(mapX) || !Number.isFinite(mapY)) continue;
    nodes.push({
      id,
      x: Math.round(mapX),
      y: Math.round(mapY),
      mapX: Math.round(mapX),
      mapY: Math.round(mapY),
      lat: typeof n.lat === 'number' ? n.lat : null,
      lng: typeof n.lng === 'number' ? n.lng : null,
    });
  }

  const edges: WalkEdge[] = [];
  for (const item of obj.edges) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<WalkEdge>;
    if (typeof e.from !== 'string' || typeof e.to !== 'string') continue;
    edges.push({
      from: e.from,
      to: e.to,
      jarakMeter: typeof e.jarakMeter === 'number' ? e.jarakMeter : null,
    });
  }

  return { nodes, edges };
}

export function readLocalWalkGraph(): WalkGraph | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.WALK_GRAPH);
    if (!raw) return null;
    return sanitizeWalkGraph(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLocalWalkGraph(graph: WalkGraph): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.WALK_GRAPH, JSON.stringify(graph));
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
}
