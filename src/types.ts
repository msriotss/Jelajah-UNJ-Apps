export type Kategori = 'gedung' | 'fnb' | 'fasilitas';

export type Zona = 'utara' | 'tengah' | 'selatan' | 'timur' | 'barat';

export type BubbleNoteKategori =
  | 'musala'
  | 'toilet'
  | 'lift'
  | 'kantin'
  | 'ruang'
  | 'wifi'
  | 'colokan'
  | 'lainnya';

export interface BubbleNote {
  id: string;
  kategori: BubbleNoteKategori;
  teks: string; // maks 120 karakter
  lantai: string | null;
  sumber: 'tim' | 'pengguna';
  diverifikasi: boolean;
  updatedAt: string;
}

export interface Lokasi {
  id: string;
  nama: string;
  fakultasUnit: string | null;
  alias: string[];
  kategori: Kategori;
  subKategori: string | null;
  zona: Zona;
  xPercent: number;
  yPercent: number;
  mapX: number;
  mapY: number;
  lat: number | null;
  lng: number | null;
  koordinatVerified: boolean;
  entranceNode: string | null;
  deskripsi: string | null;
  jamOperasional: string | null;
  fasilitas: string[];
  foto: string | null;
  bubbleNotes: BubbleNote[];
}

export type CompanionId = 'uno' | 'jeje';

export type OutfitId = 'almamater' | 'kaus' | 'hoodie' | 'kemeja';

export type AvatarAccentId = 'teal' | 'kuning' | 'krem' | 'hijau' | 'merah';

export type AlmetPresetId = 'teal' | 'kuning' | 'teal-kuning';

export type AlmetOpenMode = 'ditutup' | 'dibuka';

export type HairVariantId = 1 | 2 | 3;

export type AvatarExpression =
  | 'ceria'
  | 'datar'
  | 'marah'
  | 'nangis'
  | 'senang'
  | 'semangat'
  | 'bingung'
  | 'sedih'
  | 'ngantuk'
  | 'kedip';

export interface UserProfile {
  onboardingDone: boolean;
  companion: CompanionId;
  outfit: OutfitId;
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  hairVariant?: HairVariantId;
  expression?: AvatarExpression;
  updatedAt: string;
}

export type ThemeMode = 'light' | 'dark';

export type RouteTab = 'beranda' | 'peta' | 'karakter' | 'info' | 'koma-san';

export type KomaSanKategori =
  | 'saran'
  | 'kritik'
  | 'koreksi'
  | 'ide-fitur'
  | 'fasilitas'
  | 'lainnya';

export type KomaSanPeran = 'mahasiswa' | 'pengunjung' | 'eksternal';

export type KomaSanStatus = 'baru' | 'dibaca' | 'ditindaklanjuti';

export interface KomaSanEntry {
  id: string;
  nama: string | null;
  kontak: string | null;
  anonim: boolean;
  peran: KomaSanPeran;
  kategori: KomaSanKategori;
  lokasiId: string | null;
  lokasiTerkait: string | null;
  catatanId: string | null;
  pesan: string;
  rating: number | null; // 1..5
  createdAt: string;
  synced: boolean;
  status: KomaSanStatus;
  catatanAdmin: string | null;
}

export interface KomaSanDraft {
  kategori: KomaSanKategori;
  peran: KomaSanPeran;
  lokasiId: string | null;
  lokasiTerkait: string | null;
  catatanId: string | null;
  pesan: string;
  rating: number | null;
  anonim: boolean;
  nama: string;
  kontak: string;
  updatedAt: string;
}

export interface WalkNode {
  id: string;
  x?: number;
  y?: number;
  mapX: number;
  mapY: number;
  lat: number | null;
  lng: number | null;
}

export interface WalkEdge {
  from: string;
  to: string;
  jarakMeter: number | null;
}

export interface WalkGraph {
  nodes: WalkNode[];
  edges: WalkEdge[];
}

export type MapMode = 'ilustrasi' | 'nyata';

export type KampusId = 'A' | 'B' | 'D' | 'E';

export interface CalibratedPoint {
  lat: number | null;
  lng: number | null;
  koordinatVerified: boolean;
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
  updatedAt: string;
}

export interface SearchHighlightPart {
  text: string;
  matched: boolean;
}

export interface SearchResultItem {
  lokasi: Lokasi;
  score: number;
  matchedText: string | null;
}

export type GpsMode = 'akurat' | 'seimbang' | 'hemat-baterai';

export type GpsSmoothingLevel = 'mati' | 'ringan' | 'sedang';

export type GpsDistanceUnit = 'otomatis' | 'meter';

export type GpsStatus =
  | 'idle'
  | 'prompting'
  | 'requesting'
  | 'active'
  | 'weak'
  | 'lost'
  | 'out-of-campus'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'simulating';

export type GpsPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface GpsPosition {
  lat: number;
  lng: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
  timestamp: number;
  rawLat?: number;
  rawLng?: number;
}

export interface GpsSettings {
  mode: GpsMode;
  weakThresholdMeters: number; // 10..100, default 50
  minDistanceMeters: number; // 1..10, default 2
  smoothing: GpsSmoothingLevel;
  snapToRoute: boolean;
  followCamera: boolean;
  showAccuracyCircle: boolean;
  wakeLock: boolean;
  compassHeading: boolean;
  distanceUnit: GpsDistanceUnit;
}

export interface GpsCampusConfig {
  centerLat: number;
  centerLng: number;
  campusRadiusMeters: number;
  defaultWeakThresholdMeters: number;
  offRouteThresholdMeters: number;
  arrivalRadiusMeters: number;
  updatedAt: string;
}
