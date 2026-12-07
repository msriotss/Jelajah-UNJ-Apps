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
    deskripsi: 'Jas kebanggaan kampus dengan opsi warna & buka tutup',
    warnaUtama: ALMET_UTAMA,
    warnaAksen: ALMET_KERAH,
    cardBgHex: '#FFF4CF',
    hillHex: '#7FB487',
  },
  {
    id: 'hoodie',
    nama: 'Hoodie Santai',
    shortNama: 'Hoodie',
    deskripsi: 'Nyaman buat jalan seharian',
    warnaUtama: '#FFDB00',
    warnaAksen: '#00646A',
    cardBgHex: '#FFFBEB',
    hillHex: '#7FB487',
  },
  {
    id: 'kaus',
    nama: 'Kaus Kampus',
    shortNama: 'Kaus',
    deskripsi: 'Kaus biru langit yang adem',
    warnaUtama: '#8CC7D6',
    warnaAksen: '#0B3B3E',
    cardBgHex: '#FFF4CF',
    hillHex: '#7FB487',
  },
  {
    id: 'kemeja',
    nama: 'Kemeja Rapi',
    shortNama: 'Kemeja',
    deskripsi: 'Siap presentasi dan kuliah',
    warnaUtama: '#FFFBEB',
    warnaAksen: '#00646A',
    cardBgHex: '#F6E6A8',
    hillHex: '#7FB487',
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
    label: 'Teal UNJ',
    swatchHex: '#00646A',
    backdropHex: '#FFF4CF',
    ringHex: '#0B3B3E',
    needsDarkCheck: false,
  },
  {
    id: 'kuning',
    label: 'Kuning Emas',
    swatchHex: '#FFDB00',
    backdropHex: '#FFFBEB',
    ringHex: '#0B3B3E',
    needsDarkCheck: true,
  },
  {
    id: 'krem',
    label: 'Krem Kertas',
    swatchHex: '#F6E6A8',
    backdropHex: '#FFFBEB',
    ringHex: '#0B3B3E',
    needsDarkCheck: true,
  },
  {
    id: 'hijau',
    label: 'Hijau Taman',
    swatchHex: '#2F7D4F',
    backdropHex: '#FFF4CF',
    ringHex: '#0B3B3E',
    needsDarkCheck: false,
  },
  {
    id: 'merah',
    label: 'Merah Bendera',
    swatchHex: '#D9202F',
    backdropHex: '#FFF4CF',
    ringHex: '#0B3B3E',
    needsDarkCheck: false,
  },
];

export function getAvatarAccentMeta(id?: AvatarAccentId): AvatarAccentMeta {
  return AVATAR_ACCENTS.find((item) => item.id === id) ?? AVATAR_ACCENTS[0];
}
