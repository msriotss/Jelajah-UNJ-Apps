import {
  ArrowUpDown,
  DoorOpen,
  Droplets,
  Info,
  MoonStar,
  PlugZap,
  Utensils,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import type { BubbleNote, BubbleNoteKategori } from '../../types';

export interface BubbleCategoryMeta {
  id: BubbleNoteKategori;
  label: string;
  icon: LucideIcon;
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeBgClass: string;
  dotColor: string;
}

export const BUBBLE_CATEGORY_META: Record<BubbleNoteKategori, BubbleCategoryMeta> = {
  musala: {
    id: 'musala',
    label: 'Musala',
    icon: MoonStar,
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
    borderClass: 'border-emerald-300 dark:border-emerald-700',
    textClass: 'text-emerald-900 dark:text-emerald-100',
    badgeBgClass: 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200',
    dotColor: '#10B981',
  },
  toilet: {
    id: 'toilet',
    label: 'Toilet',
    icon: Droplets,
    bgClass: 'bg-sky-50 dark:bg-sky-950/50',
    borderClass: 'border-sky-300 dark:border-sky-700',
    textClass: 'text-sky-900 dark:text-sky-100',
    badgeBgClass: 'bg-sky-100 dark:bg-sky-900/70 text-sky-800 dark:text-sky-200',
    dotColor: '#0EA5E9',
  },
  lift: {
    id: 'lift',
    label: 'Lift',
    icon: ArrowUpDown,
    bgClass: 'bg-purple-50 dark:bg-purple-950/50',
    borderClass: 'border-purple-300 dark:border-purple-700',
    textClass: 'text-purple-900 dark:text-purple-100',
    badgeBgClass: 'bg-purple-100 dark:bg-purple-900/70 text-purple-800 dark:text-purple-200',
    dotColor: '#A855F7',
  },
  kantin: {
    id: 'kantin',
    label: 'Kantin',
    icon: Utensils,
    bgClass: 'bg-orange-50 dark:bg-orange-950/50',
    borderClass: 'border-orange-300 dark:border-orange-700',
    textClass: 'text-orange-900 dark:text-orange-100',
    badgeBgClass: 'bg-orange-100 dark:bg-orange-900/70 text-orange-800 dark:text-orange-200',
    dotColor: '#F97316',
  },
  ruang: {
    id: 'ruang',
    label: 'Ruang',
    icon: DoorOpen,
    bgClass: 'bg-pink-50 dark:bg-pink-950/50',
    borderClass: 'border-pink-300 dark:border-pink-700',
    textClass: 'text-pink-900 dark:text-pink-100',
    badgeBgClass: 'bg-pink-100 dark:bg-pink-900/70 text-pink-800 dark:text-pink-200',
    dotColor: '#EC4899',
  },
  wifi: {
    id: 'wifi',
    label: 'Wi-Fi',
    icon: Wifi,
    bgClass: 'bg-cyan-50 dark:bg-cyan-950/50',
    borderClass: 'border-cyan-300 dark:border-cyan-700',
    textClass: 'text-cyan-900 dark:text-cyan-100',
    badgeBgClass: 'bg-cyan-100 dark:bg-cyan-900/70 text-cyan-800 dark:text-cyan-200',
    dotColor: '#06B6D4',
  },
  colokan: {
    id: 'colokan',
    label: 'Colokan',
    icon: PlugZap,
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
    borderClass: 'border-amber-300 dark:border-amber-700',
    textClass: 'text-amber-950 dark:text-amber-100',
    badgeBgClass: 'bg-amber-100 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200',
    dotColor: '#EAB308',
  },
  lainnya: {
    id: 'lainnya',
    label: 'Lainnya',
    icon: Info,
    bgClass: 'bg-slate-100 dark:bg-slate-800/80',
    borderClass: 'border-slate-300 dark:border-slate-600',
    textClass: 'text-slate-900 dark:text-slate-100',
    badgeBgClass: 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200',
    dotColor: '#64748B',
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
