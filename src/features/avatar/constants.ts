import type { AvatarAccentId, CompanionId, OutfitId } from '../../types';

export interface CompanionMeta {
  id: CompanionId;
  nama: string;
  karakter: string;
  warnaAksen: string;
}

export const COMPANIONS: Record<CompanionId, CompanionMeta> = {
  uno: {
    id: 'uno',
    nama: 'Uno',
    karakter: 'Si teliti yang suka nyatet jalan pintas kampus dan spot adem.',
    warnaAksen: '#2E5A44',
  },
  jeje: {
    id: 'jeje',
    nama: 'Jeje',
    karakter: 'Si ceria yang semangat nemenin keliling fakultas dan cari kantin.',
    warnaAksen: '#C34A42',
  },
};

export interface OutfitMeta {
  id: OutfitId;
  nama: string;
  shortNama: string;
  deskripsi: string;
  warnaUtama: string;
  warnaAksen: string;
  skyTop: string;
  skyBottom: string;
  hillColor: string;
}

export const OUTFITS: OutfitMeta[] = [
  {
    id: 'almamater',
    nama: 'Almamater UNJ',
    shortNama: 'Almamater',
    deskripsi: 'Jas hijau kebanggaan kampus',
    warnaUtama: '#2E5A44',
    warnaAksen: '#F7CA52',
    skyTop: '#DCEFD7',
    skyBottom: '#EEF6E8',
    hillColor: '#7EB37A',
  },
  {
    id: 'hoodie',
    nama: 'Hoodie Santai',
    shortNama: 'Hoodie',
    deskripsi: 'Nyaman buat jalan seharian',
    warnaUtama: '#F7CA52',
    warnaAksen: '#FFF8E6',
    skyTop: '#DDEBF6',
    skyBottom: '#F2F7EC',
    hillColor: '#8FC08A',
  },
  {
    id: 'kaus',
    nama: 'Kaus Kampus',
    shortNama: 'Kaus',
    deskripsi: 'Kaus biru langit yang adem',
    warnaUtama: '#5D9CEC',
    warnaAksen: '#F7CA52',
    skyTop: '#E7E4F5',
    skyBottom: '#FAF4E8',
    hillColor: '#9AC792',
  },
  {
    id: 'kemeja',
    nama: 'Kemeja Rapi',
    shortNama: 'Kemeja',
    deskripsi: 'Siap presentasi dan kuliah',
    warnaUtama: '#E6F2FA',
    warnaAksen: '#2E5A44',
    skyTop: '#F9E4DC',
    skyBottom: '#FDF7EA',
    hillColor: '#A2C598',
  },
];

export interface AvatarAccentMeta {
  id: AvatarAccentId;
  label: string;
  swatchHex: string;
  backdropHex: string;
  badgeHex: string;
  ringHex: string;
}

export const AVATAR_ACCENTS: AvatarAccentMeta[] = [
  {
    id: 'green',
    label: 'Hijau UNJ',
    swatchHex: '#2E5A44',
    backdropHex: '#DDECD7',
    badgeHex: '#2E5A44',
    ringHex: '#2E5A44',
  },
  {
    id: 'gold',
    label: 'Emas Hangat',
    swatchHex: '#F7CA52',
    backdropHex: '#FDF0C8',
    badgeHex: '#E09F3E',
    ringHex: '#D89E28',
  },
  {
    id: 'cream',
    label: 'Krem Lembut',
    swatchHex: '#FFF3D6',
    backdropHex: '#FFF7E4',
    badgeHex: '#C99A4E',
    ringHex: '#C99A4E',
  },
  {
    id: 'sage',
    label: 'Sage Sejuk',
    swatchHex: '#A8CBB7',
    backdropHex: '#E3F0E7',
    badgeHex: '#4E8C6F',
    ringHex: '#4E8C6F',
  },
  {
    id: 'crimson',
    label: 'Merah Terakota',
    swatchHex: '#C34A42',
    backdropHex: '#FCE6E2',
    badgeHex: '#C34A42',
    ringHex: '#C34A42',
  },
];

export function getAvatarAccentMeta(id?: AvatarAccentId): AvatarAccentMeta {
  return AVATAR_ACCENTS.find((item) => item.id === id) ?? AVATAR_ACCENTS[0];
}
