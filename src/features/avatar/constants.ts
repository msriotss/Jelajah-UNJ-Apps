import type { AvatarAccentId, CompanionId, HairVariantId, OutfitId } from '../../types';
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
    karakter: 'Si teliti berambut hitam berantakan dan bermata amber yang hafal jalan pintas Kampus A.',
    warnaAksenVar: 'var(--teal)',
  },
  jeje: {
    id: 'jeje',
    nama: 'Jeje',
    karakter: 'Si ceria berpita hijau dan bermata hijau yang semangat nemenin keliling fakultas & kantin.',
    warnaAksenVar: 'var(--hijau)',
  },
};

export interface HairVariantMeta {
  id: HairVariantId;
  label: string;
  deskripsi: string;
}

export const HAIR_VARIANTS: Record<CompanionId, HairVariantMeta[]> = {
  uno: [
    { id: 1, label: 'Messy Fluffy', deskripsi: 'Rambut hitam berantakan khas Uno' },
    { id: 2, label: 'Belah Tengah', deskripsi: 'Gaya curtain hair rapi' },
    { id: 3, label: 'Shaggy Fluffy', deskripsi: 'Bervolume & sedikit acak' },
  ],
  jeje: [
    { id: 1, label: 'Panjang Gelombang', deskripsi: 'Rambut panjang bergelombang + pita hijau' },
    { id: 2, label: 'Cepol Dua (Buns)', deskripsi: 'Twin buns imut + poni samping' },
    { id: 3, label: 'Bob Pendek', deskripsi: 'Potongan pendek segar + pita hijau' },
  ],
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
    deskripsi: 'Jas hijau kebanggaan kampus dengan emblem UNJ',
    warnaUtama: ALMET_UTAMA,
    warnaAksen: ALMET_KERAH,
    cardBgHex: '#E2EFE3',
    hillHex: '#79B87E',
  },
  {
    id: 'hoodie',
    nama: 'Hoodie Santai',
    shortNama: 'Hoodie',
    deskripsi: 'Hoodie kuning Uno / hijau cozy Jeje',
    warnaUtama: '#FFE184',
    warnaAksen: '#2D6B49',
    cardBgHex: '#FAF7ED',
    hillHex: '#79B87E',
  },
  {
    id: 'kaus',
    nama: 'Gaya Kasual',
    shortNama: 'Kasual',
    deskripsi: 'Polo cerah Uno / Overall kotak Jeje',
    warnaUtama: '#FFF0A8',
    warnaAksen: '#3B6D4E',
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
