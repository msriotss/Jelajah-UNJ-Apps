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
  alias: string[];
  kategori: Kategori;
  subKategori: string | null;
  zona: Zona;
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

export type AvatarAccentId = 'green' | 'gold' | 'cream' | 'sage' | 'crimson';

export interface UserProfile {
  onboardingDone: boolean;
  companion: CompanionId;
  outfit: OutfitId;
  accentColor?: AvatarAccentId;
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
  mapX?: number;
  mapY?: number;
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
