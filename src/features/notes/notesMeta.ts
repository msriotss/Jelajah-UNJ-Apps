import type { ComponentType } from 'react';
import {
  ArrowUpDown,
  DoorOpen,
  Droplets,
  Info,
  PlugZap,
  Utensils,
  Wifi,
} from 'lucide-react';
import { MasjidIcon } from '../../components/CustomIcons';
import type { BubbleNote, BubbleNoteKategori } from '../../types';

export type BubbleCategoryIcon = ComponentType<{
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

export interface BubbleCategoryMeta {
  id: BubbleNoteKategori;
  label: string;
  icon: BubbleCategoryIcon;
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeBgClass: string;
}

export const BUBBLE_CATEGORY_META: Record<BubbleNoteKategori, BubbleCategoryMeta> = {
  musala: {
    id: 'musala',
    label: 'Musala',
    icon: MasjidIcon,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--hijau)] text-[var(--text-on-hijau)]',
  },
  toilet: {
    id: 'toilet',
    label: 'Toilet',
    icon: Droplets,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--air)] text-[var(--teal-tua)]',
  },
  lift: {
    id: 'lift',
    label: 'Lift',
    icon: ArrowUpDown,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--teal)] text-[var(--text-on-teal)]',
  },
  kantin: {
    id: 'kantin',
    label: 'Kantin',
    icon: Utensils,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
  },
  ruang: {
    id: 'ruang',
    label: 'Ruang',
    icon: DoorOpen,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--merah)] text-[var(--text-on-merah)]',
  },
  wifi: {
    id: 'wifi',
    label: 'Wi-Fi',
    icon: Wifi,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--air)] text-[var(--teal-tua)]',
  },
  colokan: {
    id: 'colokan',
    label: 'Colokan',
    icon: PlugZap,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
  },
  lainnya: {
    id: 'lainnya',
    label: 'Lainnya',
    icon: Info,
    bgClass: 'bg-[var(--bg-canvas)]',
    borderClass: 'border-[var(--border-card)]',
    textClass: 'text-[var(--text-primary)]',
    badgeBgClass: 'bg-[var(--bg-surface-soft)] text-[var(--text-primary)]',
  },
};

export const BUBBLE_CATEGORY_LIST: BubbleCategoryMeta[] = [
  BUBBLE_CATEGORY_META.musala,
  BUBBLE_CATEGORY_META.toilet,
  BUBBLE_CATEGORY_META.lift,
  BUBBLE_CATEGORY_META.kantin,
  BUBBLE_CATEGORY_META.ruang,
  BUBBLE_CATEGORY_META.wifi,
  BUBBLE_CATEGORY_META.colokan,
  BUBBLE_CATEGORY_META.lainnya,
];

export const FLOOR_SUGGESTIONS = [
  'Lantai dasar',
  'Lantai 1',
  'Lantai 2',
  'Lantai 3',
  'Lantai 4',
  'Lantai 5',
  'Lantai 6',
  'Lantai 7',
  'Lantai 8',
];

export function formatFloorLabel(lantai: string | null): string {
  const trimmed = lantai?.trim() ?? '';
  if (!trimmed) {
    return 'Area luar';
  }
  if (/^\d+$/.test(trimmed)) {
    return `Lantai ${trimmed}`;
  }
  return trimmed;
}

export function getFloorRank(lantai: string | null): number {
  const trimmed = lantai?.trim().toLowerCase() ?? '';
  if (!trimmed || trimmed === 'area luar') {
    return -999;
  }
  if (trimmed.includes('dasar') || trimmed === 'gf' || trimmed === 'ground') {
    return 0;
  }
  if (trimmed.includes('basement') || /^b\d+$/.test(trimmed)) {
    const numMatch = trimmed.match(/\d+/);
    return numMatch ? -Number(numMatch[0]) : -1;
  }
  const match = trimmed.match(/-?\d+/);
  if (match) {
    return Number(match[0]);
  }
  return -500;
}

export interface FloorGroup {
  floorLabel: string;
  rank: number;
  notes: BubbleNote[];
}

export function groupBubbleNotesByFloor(notes: BubbleNote[]): FloorGroup[] {
  const groupsMap = new Map<string, FloorGroup>();

  for (const note of notes) {
    const floorLabel = formatFloorLabel(note.lantai);
    const rank = getFloorRank(note.lantai);
    const existing = groupsMap.get(floorLabel);
    if (existing) {
      existing.notes.push(note);
    } else {
      groupsMap.set(floorLabel, {
        floorLabel,
        rank,
        notes: [note],
      });
    }
  }

  return Array.from(groupsMap.values()).sort((a, b) => {
    if (b.rank !== a.rank) {
      return b.rank - a.rank;
    }
    return a.floorLabel.localeCompare(b.floorLabel, 'id');
  });
}

export function formatRelativeTimeId(isoDate: string, nowMs = Date.now()): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) {
    return 'baru saja';
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSeconds < 60) {
    return 'baru saja';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} menit lalu`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} jam lalu`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays} hari lalu`;
  }
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) {
    return `${diffWeeks} minggu lalu`;
  }
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) {
    return `${diffMonths} bulan lalu`;
  }
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears} tahun lalu`;
}
