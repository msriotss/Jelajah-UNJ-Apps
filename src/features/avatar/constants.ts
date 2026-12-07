import type { AvatarAccentId, CompanionId, OutfitId } from '../../types';
import { ALMET_KERAH, ALMET_UTAMA } from './registry';

export interface CompanionMeta {
  id: CompanionId;
  nama: string;
  karakter: string;
  warnaAksenVar: string;
}

export const COMPANIONS: Record<CompanionId, CompanionMeta> = {
  uno: {
    id: 'uno',
    nama: 'Uno',
    karakter: 'Si teliti yang suka nyatet jalan pintas kampus dan spot teduh.',
    warnaAksenVar: 'var(--teal)',
  },
  jeje: {
    id: 'jeje',
    nama: 'Jeje',
    karakter: 'Si ceria yang semangat nemenin keliling fakultas dan cari kantin.',
    warnaAksenVar: 'var(--merah)',
  },
};

export interface OutfitMeta {
  id: OutfitId;
  nama: string;
  shortNama: string;
  deskripsi: string;
  warnaUtama: string;
  warnaAksen: string;
  cardBgHex: string;
  hillHex: string;
}

export const OUTFITS: OutfitMeta[] = [
  {
    id: 'almamater',
    nama: 'Almamater UNJ',
    shortNama: 'Almamater',
    deskripsi: 'Jas hijau kebanggaan kampus dengan opsi warna & buka tutup',
    warnaUtama: ALMET_UTAMA,
    warnaAksen: ALMET_KERAH,
    cardBgHex: '#E2EFE3',
    hillHex: '#79B87E',
  },
  {
    id: 'hoodie',
    nama: 'Hoodie Santai',
    shortNama: 'Hoodie',
    deskripsi: 'Nyaman buat jalan seharian keliling kampus',
    warnaUtama: '#F4C842',
    warnaAksen: '#134E2B',
    cardBgHex: '#FAF7ED',
    hillHex: '#79B87E',
  },
  {
    id: 'kaus',
    nama: 'Kaus Kampus',
    shortNama: 'Kaus',
    deskripsi: 'Kaus sage & langit yang adem',
    warnaUtama: '#90C8D4',
    warnaAksen: '#0A331A',
    cardBgHex: '#F5EFD6',
    hillHex: '#79B87E',
  },
  {
    id: 'kemeja',
    nama: 'Kemeja Rapi',
    shortNama: 'Kemeja',
    deskripsi: 'Siap presentasi dan kuliah',
    warnaUtama: '#FFFDF8',
    warnaAksen: '#134E2B',
    cardBgHex: '#FAF7ED',
    hillHex: '#79B87E',
  },
];

export interface AvatarAccentMeta {
  id: AvatarAccentId;
  label: string;
  swatchHex: string;
  backdropHex: string;
  ringHex: string;
  needsDarkCheck: boolean;
}

export const AVATAR_ACCENTS: AvatarAccentMeta[] = [
  {
    id: 'teal',
    label: 'Hijau UNJ',
    swatchHex: '#134E2B',
    backdropHex: '#E2EFE3',
    ringHex: '#0A331A',
    needsDarkCheck: false,
  },
  {
    id: 'kuning',
    label: 'Kuning Emas',
    swatchHex: '#F4C842',
    backdropHex: '#FAF7ED',
    ringHex: '#0A331A',
    needsDarkCheck: true,
  },
  {
    id: 'krem',
    label: 'Krem Ivory',
    swatchHex: '#F5EFD6',
    backdropHex: '#FAF7ED',
    ringHex: '#0A331A',
    needsDarkCheck: true,
  },
  {
    id: 'hijau',
    label: 'Hijau Daun',
    swatchHex: '#2E7D4B',
    backdropHex: '#E2EFE3',
    ringHex: '#0A331A',
    needsDarkCheck: false,
  },
  {
    id: 'merah',
    label: 'Merah Bendera',
    swatchHex: '#C92030',
    backdropHex: '#FAF7ED',
    ringHex: '#0A331A',
    needsDarkCheck: false,
  },
];

export function getAvatarAccentMeta(id?: AvatarAccentId): AvatarAccentMeta {
  return AVATAR_ACCENTS.find((item) => item.id === id) ?? AVATAR_ACCENTS[0];
}
