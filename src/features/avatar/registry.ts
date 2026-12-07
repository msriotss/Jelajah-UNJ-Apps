import type { AlmetPresetId } from '../../types';

/**
 * Pusat pengaturan warna jas almamater UNJ agar mudah disesuaikan
 * bila ada pembaruan warna resmi kampus.
 */
export const ALMET_UTAMA = '#134E2B';
export const ALMET_KERAH = '#F4C842';
export const ALMET_LIST = '#0A331A';

export const AVATAR_INK = '#0A331A';
export const CHEEK_FILL = '#F4A7A0';
export const TSHIRT_INNER = '#FFFDF8';

export interface AlmetPresetMeta {
  id: AlmetPresetId;
  label: string;
  utama: string;
  kerah: string;
  list: string;
  swatchPrimary: string;
  swatchSecondary: string;
}

export const ALMET_PRESETS: Record<AlmetPresetId, AlmetPresetMeta> = {
  teal: {
    id: 'teal',
    label: 'Hijau UNJ',
    utama: ALMET_UTAMA,
    kerah: ALMET_UTAMA,
    list: ALMET_LIST,
    swatchPrimary: ALMET_UTAMA,
    swatchSecondary: ALMET_UTAMA,
  },
  kuning: {
    id: 'kuning',
    label: 'Kuning',
    utama: ALMET_KERAH,
    kerah: ALMET_UTAMA,
    list: ALMET_LIST,
    swatchPrimary: ALMET_KERAH,
    swatchSecondary: ALMET_KERAH,
  },
  'teal-kuning': {
    id: 'teal-kuning',
    label: 'Hijau & Kuning',
    utama: ALMET_UTAMA,
    kerah: ALMET_KERAH,
    list: ALMET_LIST,
    swatchPrimary: ALMET_UTAMA,
    swatchSecondary: ALMET_KERAH,
  },
};

export function getAlmetPresetMeta(id?: AlmetPresetId): AlmetPresetMeta {
  if (id && id in ALMET_PRESETS) {
    return ALMET_PRESETS[id];
  }
  return ALMET_PRESETS.teal;
}
