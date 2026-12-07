import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Building2,
  CheckCircle2,
  Coffee,
  Compass,
  Crosshair,
  Droplets,
  HelpCircle,
  Landmark,
  Lightbulb,
  Map as MapIcon,
  MessageSquareHeart,
  MoonStar,
  Sparkles,
  Trees,
  Utensils,
} from 'lucide-react';
import type {
  BubbleNoteKategori,
  Kategori,
  Lokasi,
  RouteTab,
  UserProfile,
  WalkGraph,
} from '../../types';
import { ZONA_LABELS } from '../../lib/geo';
import { computeAffineTransform, latLngToMapXY } from '../../lib/geoToMap';
import {
  computeIllustratedRoute,
  fetchRealMapRoute,
  haversineDistanceMeters,
} from '../../lib/routing';
import { getAllBubbleNotesWithLocation } from '../../lib/search';
import { BUBBLE_CATEGORY_META } from '../notes/notesMeta';
import {
  CompanionAvatar,
  type AvatarExpression,
  type AvatarPose,
} from '../avatar/CompanionAvatar';
import { COMPANIONS } from '../avatar/constants';
import { KomaSanMascot } from '../komasan/KomaSanMascot';
import type { UseCampusGpsResult } from '../gps/useCampusGps';
import { SearchBar } from '../search/SearchBar';

interface HomeViewProps {
  profile: UserProfile;
  locations: Lokasi[];
  walkGraph: WalkGraph;
  gps: UseCampusGpsResult;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  recentSearches: string[];
  favoriteIds: string[];
  onRecordRecentSearch: (term: string) => void;
  onGoToPeta: (options?: {
    query?: string;
    kategori?: Kategori | 'semua';
    noteKategori?: BubbleNoteKategori | 'semua';
    lokasiId?: string;
    sortNearest?: boolean;
  }) => void;
  onOpenKomaSanSuggestion: () => void;
  onNavigate: (tab: RouteTab) => void;
}

const DIALOGUE_LINES: {
  exp: AvatarExpression;
  pose: AvatarPose;
  line: (nama: string) => string;
}[] = [
  { exp: 'semangat', pose: 'sapa', line: (nama) => `Mau ke mana bareng ${nama}?` },
  { exp: 'kedip', pose: 'baca', line: () => 'Siap nemenin keliling Kampus A!' },
  { exp: 'senang', pose: 'sorak', line: () => 'Coba ketik sfd, perpus, gds, atau khd!' },
  { exp: 'bingung', pose: 'santai', line: () => 'Ketuk aku kalau butuh panduan cepat!' },
];

const FACILITY_QUICK_CHIPS: {
  id: 'musala' | 'toilet' | 'lift';
  label: string;
  icon: typeof MoonStar;
}[] = [
  { id: 'musala', label: 'Cari musala', icon: MoonStar },
  { id: 'toilet', label: 'Cari toilet', icon: Droplets },
  { id: 'lift', label: 'Cari lift', icon: ArrowUpDown },
];

const KATEGORI_BADGE: Record<Kategori, string> = {
  gedung: 'Gedung & Fakultas',
  fnb: 'Kantin & Kafe',
  fasilitas: 'Fasilitas',
};

const RECOMMENDATION_SLOTS: {
  id: string;
  icon: typeof Building2;
  frameClass: string;
  surfaceClass: string;
  iconWrapClass: string;
  layoutClass: string;
}[] = [
  {
    id: 'gedung-rektorat',
    icon: Landmark,
    frameClass: 'rounded-[32px_14px_32px_32px]',
    surfaceClass:
      'bg-gradient-to-br from-[#FFFDF7] to-[#E9F2E4] dark:from-[#172A1F] dark:to-[#1E3527]',
    iconWrapClass: 'bg-[#2E5A44] text-white dark:bg-[#F7CA52] dark:text-[#26221C]',
    layoutClass: 'min-w-[215px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'perpustakaan-unj',
    icon: BookOpen,
    frameClass: 'rounded-[28px]',
    surfaceClass:
      'bg-gradient-to-br from-[#FFF9E6] to-[#F7ECBE] dark:from-[#262213] dark:to-[#1B2B1E]',
    iconWrapClass: 'bg-[#F7CA52] text-[#26221C]',
    layoutClass: 'min-w-[225px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'sfd-tower-a-ft',
    icon: Building2,
    frameClass: 'rounded-[36px_14px_36px_14px]',
    surfaceClass:
      'bg-gradient-to-br from-[#F4FAF6] to-[#DCEEE2] dark:from-[#16291F] dark:to-[#1F382B]',
    iconWrapClass: 'bg-[#3C8C74] text-white',
    layoutClass: 'min-w-[225px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'plaza-unj',
    icon: Trees,
    frameClass: 'rounded-[28px_28px_38px_12px]',
    surfaceClass:
      'bg-gradient-to-br from-[#FAF6EA] to-[#ECE4CF] dark:from-[#222419] dark:to-[#1A291F]',
    iconWrapClass: 'bg-[#2E5A44] text-[#F7CA52]',
    layoutClass: 'min-w-[215px] sm:min-w-0 lg:col-span-5',
  },
  {
    id: 'teater-terbuka',
    icon: Sparkles,
    frameClass: 'rounded-[14px_32px_28px_32px]',
    surfaceClass:
      'bg-gradient-to-br from-[#FDF1EC] to-[#F5E0D7] dark:from-[#2A1D1B] dark:to-[#1E2822]',
    iconWrapClass: 'bg-[#C34A42] text-white',
    layoutClass: 'min-w-[235px] sm:min-w-0 sm:col-span-2 lg:col-span-7',
  },
];

export function HomeView({
  profile,
  locations,
  walkGraph,
  gps,
  searchQuery,
  onSearchQueryChange,
  recentSearches,
  favoriteIds,
  onRecordRecentSearch,
  onGoToPeta,
  onOpenKomaSanSuggestion,
  onNavigate,
}: HomeViewProps) {
  const [dialogueStep, setDialogueStep] = useState(0);
  const companionMeta = COMPANIONS[profile.companion];
  const currentDialogue = DIALOGUE_LINES[dialogueStep % DIALOGUE_LINES.length];

  const allNotes = useMemo(() => getAllBubbleNotesWithLocation(locations), [locations]);
  const favoriteLocations = useMemo(
    () => locations.filter((l) => favoriteIds.includes(l.id)),
    [locations, favoriteIds],
  );

  const fnbLocations = useMemo(
    () =>
      locations
        .filter((l) => l.kategori === 'fnb')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [locations],
  );

  // Rekomendasi lokasi nyata Kampus A tanpa gambar gedung
  const featuredItems = useMemo(() => {
    const picked: {
      lokasi: Lokasi;
      icon: typeof Building2;
      frameClass: string;
      surfaceClass: string;
      iconWrapClass: string;
      layoutClass: string;
    }[] = [];

    for (const slot of RECOMMENDATION_SLOTS) {
      const found = locations.find((l) => l.id === slot.id);
      if (found) {
        picked.push({
          lokasi: found,
          icon: slot.icon,
          frameClass: slot.frameClass,
          surfaceClass: slot.surfaceClass,
          iconWrapClass: slot.iconWrapClass,
          layoutClass: slot.layoutClass,
        });
      }
    }
    return picked;
  }, [locations]);

  const affineInfo = useMemo(() => computeAffineTransform(locations), [locations]);
  const [osrmFnbDistances, setOsrmFnbDistances] = useState<Record<string, number>>({});

  useEffect(() => {
    if (gps.status !== 'active' || !gps.position) {
      setOsrmFnbDistances({});
      return;
    }
    const calibratedFnb = fnbLocations.filter((l) => l.lat !== null && l.lng !== null);
    if (calibratedFnb.length === 0) {
      return;
    }

    let cancelled = false;
    const origin = { lat: gps.position.lat, lng: gps.position.lng };

    Promise.all(
      calibratedFnb.map(async (lok) => {
        const res = await fetchRealMapRoute(origin, lok, walkGraph);
        if (res.ok && res.distanceMeters !== null) {
          return [lok.id, res.distanceMeters] as const;
        }
        return [
          lok.id,
          Math.round(
            haversineDistanceMeters(origin.lat, origin.lng, lok.lat as number, lok.lng as number),
          ),
        ] as const;
      }),
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, number> = {};
      for (const [id, meters] of pairs) {
        next[id] = meters;
      }
      setOsrmFnbDistances(next);
    });

    return () => {
      cancelled = true;
    };
  }, [fnbLocations, gps.position, gps.status, walkGraph]);

  const sortedFnb = useMemo(() => {
    if (gps.status !== 'active' || !gps.position) {
      return fnbLocations.map((lok) => ({ lok, distanceMeters: null as number | null }));
    }

    const gpsProj =
      affineInfo.matrix !== null
        ? latLngToMapXY(gps.position.lat, gps.position.lng, affineInfo.matrix)
        : null;

    const withDist = fnbLocations.map((lok) => {
      let distanceMeters: number | null = osrmFnbDistances[lok.id] ?? null;

      if (distanceMeters === null && affineInfo.matrix && gpsProj && !gpsProj.clamped) {
        const routeRes = computeIllustratedRoute(
          walkGraph,
          { x: gpsProj.x, y: gpsProj.y },
          lok,
          affineInfo.matrix.metersPerMapUnit,
        );
        if (routeRes.ok && routeRes.distanceMeters !== null) {
          distanceMeters = routeRes.distanceMeters;
        }
      }

      if (distanceMeters === null && lok.lat !== null && lok.lng !== null) {
        distanceMeters = Math.round(
          haversineDistanceMeters(gps.position!.lat, gps.position!.lng, lok.lat, lok.lng),
        );
      }

      return { lok, distanceMeters };
    });

    return withDist.sort((a, b) => {
      if (a.distanceMeters !== null && b.distanceMeters !== null) {
        return a.distanceMeters - b.distanceMeters;
      }
      if (a.distanceMeters !== null) return -1;
      if (b.distanceMeters !== null) return 1;
      return a.lok.nama.localeCompare(b.lok.nama, 'id');
    });
  }, [affineInfo.matrix, fnbLocations, gps.position, gps.status, osrmFnbDistances, walkGraph]);

  const hasAnyFnbDistance = sortedFnb.some((item) => item.distanceMeters !== null);

  const [randomSeed] = useState(() => Math.random());
  const randomTip = useMemo(() => {
    if (allNotes.length === 0) {
      return null;
    }
    const index = Math.floor(randomSeed * allNotes.length);
    return allNotes[index] ?? allNotes[0];
  }, [allNotes, randomSeed]);

  const facilityCounts = useMemo(() => {
    const counts: Record<'musala' | 'toilet' | 'lift', number> = {
      musala: 0,
      toilet: 0,
      lift: 0,
    };
    for (const lok of locations) {
      if (lok.bubbleNotes.some((n) => n.kategori === 'musala')) counts.musala += 1;
      if (lok.bubbleNotes.some((n) => n.kategori === 'toilet')) counts.toilet += 1;
      if (lok.bubbleNotes.some((n) => n.kategori === 'lift')) counts.lift += 1;
    }
    return counts;
  }, [locations]);

  const quickMenuTiles: {
    id: string;
    label: string;
    icon: typeof Building2;
    tileBg: string;
    iconBg: string;
    onClick: () => void;
  }[] = [
    {
      id: 'gedung',
      label: 'Gedung',
      icon: Building2,
      tileBg: 'bg-[#E9F1E4] dark:bg-[#1B3325]',
      iconBg: 'text-[#2E5A44] dark:text-[#8CD2A9]',
      onClick: () => onGoToPeta({ query: '', kategori: 'gedung' }),
    },
    {
      id: 'fasilitas',
      label: 'Fasilitas',
      icon: Compass,
      tileBg: 'bg-[#FDF2D2] dark:bg-[#2F2815]',
      iconBg: 'text-[#D69229] dark:text-[#F7CA52]',
      onClick: () => onGoToPeta({ query: '', kategori: 'fasilitas' }),
    },
    {
      id: 'kantin',
      label: 'Kantin',
      icon: Coffee,
      tileBg: 'bg-[#F8F1DE] dark:bg-[#2A2418]',
      iconBg: 'text-[#B57B27] dark:text-[#F7CA52]',
      onClick: () => onGoToPeta({ query: '', kategori: 'fnb' }),
    },
    {
      id: 'peta',
      label: 'Peta',
      icon: MapIcon,
      tileBg: 'bg-[#E5EFE4] dark:bg-[#193023]',
      iconBg: 'text-[#2E5A44] dark:text-[#8CD2A9]',
      onClick: () => onGoToPeta({ query: '', kategori: 'semua' }),
    },
    {
      id: 'musala',
      label: 'Cari Musala',
      icon: MoonStar,
      tileBg: 'bg-[#ECEEE2] dark:bg-[#1E2E23]',
      iconBg: 'text-[#3C8C74] dark:text-[#6EE7B7]',
      onClick: () => onGoToPeta({ query: '', kategori: 'semua', noteKategori: 'musala' }),
    },
    {
      id: 'koma-san',
      label: 'Koma-san',
      icon: MessageSquareHeart,
      tileBg: 'bg-[#F7ECE6] dark:bg-[#2E1F1E]',
      iconBg: 'text-[#C34A42] dark:text-[#FCA5A5]',
      onClick: () => onNavigate('koma-san'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner Estetik + Chibi Interaktif */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="unj-card relative rounded-[32px] overflow-hidden bg-gradient-to-b from-[#FDF8E7] via-[#F6F1DC] to-[#DCEBD5] dark:from-[#16281E] dark:via-[#14241B] dark:to-[#1E392A] p-5 sm:p-7"
      >

        {/* Gelombang bukit sage lembut di bagian bawah hero */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 170"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-36 sm:h-40 opacity-85 dark:opacity-35"
        >
          <path d="M0 95 Q190 40 390 88 T800 66 V170 H0 Z" fill="#CEE2C8" />
          <path d="M0 120 Q240 80 510 118 T800 98 V170 H0 Z" fill="#B7D4B0" />
        </svg>

        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between gap-4">
            {/* Kiri: Sapaan ramah & tombol GPS */}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (gps.status === 'active' || gps.status === 'out-of-campus') {
                      gps.stopGps();
                    } else {
                      gps.requestStartGps();
                    }
                  }}
                  className={`unj-btn min-h-[36px] px-3.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    gps.status === 'active'
                      ? 'bg-[#2E5A44] text-white'
                      : gps.status === 'out-of-campus'
                        ? 'bg-[#F7CA52] text-[#26221C]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {gps.status === 'active'
                      ? 'GPS Aktif'
                      : gps.status === 'requesting'
                        ? 'Mencari GPS...'
                        : 'Lokasi Saya'}
                  </span>
                </button>
              </div>

              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight leading-tight">
                  Halo!
                </h1>
                <p className="text-sm sm:text-base font-medium text-[var(--text-secondary)] mt-0.5">
                  Selamat datang di Jelajah UNJ
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setDialogueStep((prev) => prev + 1)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[var(--bg-surface)]/92 backdrop-blur-xs border border-[var(--border-neutral)] px-3.5 py-2 text-left shadow-xs hover:border-[var(--border-soft)] transition-colors"
                >
                  <span className="text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52]">
                    {companionMeta.nama}:
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    “{currentDialogue.line(companionMeta.nama)}”
                  </span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => onNavigate('karakter')}
                  className="min-h-[34px] px-2.5 text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52] hover:underline whitespace-nowrap"
                >
                  Ganti gaya →
                </button>
              </div>
            </div>

            {/* Kanan: Chibi pendamping interaktif (ketuk untuk sapa & ganti ekspresi!) */}
            <div className="shrink-0 flex flex-col items-center">
              <CompanionAvatar
                companion={profile.companion}
                outfit={profile.outfit}
                accentColor={profile.accentColor}
                expression={currentDialogue.exp}
                pose={currentDialogue.pose}
                showBackdrop={false}
                interactive
                onInteract={() => setDialogueStep((prev) => prev + 1)}
                size={124}
                alt={`Ketuk ${companionMeta.nama} untuk menyapa`}
                className="sm:w-[140px] sm:h-[140px] drop-shadow-sm"
              />
            </div>
          </div>

          {/* Search bar kapsul putih dengan tombol panah bulat hijau di dalam */}
          <SearchBar
            value={searchQuery}
            onChange={onSearchQueryChange}
            locations={locations}
            companion={profile.companion}
            outfit={profile.outfit}
            accentColor={profile.accentColor}
            recentSearches={recentSearches}
            favorites={favoriteLocations}
            onSelectLokasi={(lokasi, savedTerm) => {
              if (savedTerm) {
                onRecordRecentSearch(savedTerm);
              }
              onGoToPeta({ lokasiId: lokasi.id, kategori: 'semua' });
            }}
            onSelectRecentTerm={(term) => {
              onSearchQueryChange(term);
            }}
            onOpenKomaSanSuggestion={onOpenKomaSanSuggestion}
            onSubmitQuery={(q) => {
              if (q) onRecordRecentSearch(q);
              onGoToPeta({ query: q, kategori: 'semua' });
            }}
            integratedSubmit
            placeholder="Cari gedung, fasilitas, atau lokasi..."
          />
        </div>

        {gps.errorMessage && (
          <div className="relative z-10 mt-3 rounded-2xl border border-[#F7CA52] bg-[#FFF8E1] dark:bg-[#2F2815] px-3.5 py-2 text-xs font-semibold text-[#26221C] dark:text-[#F7CA52]">
            {gps.errorMessage}
          </div>
        )}
      </motion.section>

      {/* Grid Menu 6 Tile (3x2 Mobile, 6-Kolom Desktop) */}
      <section aria-label="Menu cepat Jelajah UNJ">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {quickMenuTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <motion.button
                key={tile.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={tile.onClick}
                className={`unj-btn min-h-[92px] rounded-3xl p-3 flex flex-col items-center justify-center gap-2 text-center ${tile.tileBg}`}
              >
                <span className="w-10 h-10 rounded-2xl bg-[var(--bg-surface)]/90 flex items-center justify-center shadow-xs">
                  <Icon className={`w-5 h-5 ${tile.iconBg}`} aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold text-[var(--text-primary)] leading-tight whitespace-nowrap">
                  {tile.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Rekomendasi (Tanpa gambar gedung, fokus ikon & info ringkas) */}
      <section aria-label="Rekomendasi lokasi UNJ" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Rekomendasi
            </h2>
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Lokasi pilihan di Kampus A Rawamangun
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToPeta({ query: '', kategori: 'semua' })}
            className="text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52] inline-flex items-center gap-1 hover:underline shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-stretch gap-3.5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-12 sm:overflow-visible">
          {featuredItems.map((item) => {
            const { lokasi: lok, icon: Icon, frameClass, surfaceClass, iconWrapClass, layoutClass } = item;

            return (
              <motion.button
                key={lok.id}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onGoToPeta({ lokasiId: lok.id, kategori: 'semua' })}
                className={`unj-btn p-4 text-left flex flex-col justify-between gap-4 shrink-0 ${surfaceClass} ${frameClass} ${layoutClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${iconWrapClass}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    {ZONA_LABELS[lok.zona]}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)] leading-snug">
                      {lok.nama}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--text-secondary)] truncate mt-0.5">
                      {KATEGORI_BADGE[lok.kategori]}
                      {lok.bubbleNotes.length > 0
                        ? ` · ${lok.bubbleNotes.length} info fasilitas`
                        : ''}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-9 h-9 rounded-full bg-[#2E5A44] text-white flex items-center justify-center shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Grid 2 Kolom Bawah: Fasilitas Dalam Gedung + Lagi Laper? & Tips/Koma-san */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Pencarian Fasilitas Cepat */}
          <section
            aria-label="Cari fasilitas cepat"
            className="unj-card rounded-3xl bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                Cari Fasilitas di Dalam Gedung
              </h2>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                Dari Bubble Notes
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {FACILITY_QUICK_CHIPS.map((chip) => {
                const Icon = chip.icon;
                const count = facilityCounts[chip.id];
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() =>
                      onGoToPeta({
                        query: '',
                        kategori: 'semua',
                        noteKategori: chip.id,
                      })
                    }
                    className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-sage)]/75 dark:bg-[var(--bg-sage)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Icon className="w-4 h-4 text-[#2E5A44] dark:text-[#F7CA52]" aria-hidden="true" />
                    <span>{chip.label}</span>
                    <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kartu Lagi Laper? */}
          <section className="unj-card rounded-3xl bg-gradient-to-r from-[#FFF6DA] to-[#FCEBB6] dark:from-[#2B2412] dark:to-[#1F2C20] p-4 sm:p-5 space-y-3">
            <button
              type="button"
              onClick={() => onGoToPeta({ query: '', kategori: 'fnb', sortNearest: true })}
              className="w-full text-left flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#F7CA52] text-[#26221C] flex items-center justify-center shrink-0 shadow-xs">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                    Lagi Laper?
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {hasAnyFnbDistance
                      ? 'Diurutkan dari Kantin & Kafe terdekat lewat jalur jalan'
                      : gps.status === 'active'
                        ? 'Menunggu kalibrasi koordinat untuk urut jarak (saat ini urut alfabet)'
                        : 'Lihat daftar Kantin & Kafe di Kampus A'}
                  </p>
                </div>
              </div>
              <span className="w-9 h-9 rounded-full bg-[var(--bg-surface)] text-[#2E5A44] dark:text-[#F7CA52] flex items-center justify-center shrink-0">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>

            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {sortedFnb.slice(0, 4).map(({ lok, distanceMeters }) => (
                <button
                  key={lok.id}
                  type="button"
                  onClick={() => onGoToPeta({ lokasiId: lok.id, kategori: 'fnb', sortNearest: true })}
                  className="unj-btn min-h-[38px] px-3.5 rounded-full bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <span>{lok.nama}</span>
                  {distanceMeters !== null && (
                    <span className="text-[#2E5A44] dark:text-[#F7CA52] tabular-nums">
                      · {distanceMeters} m
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Tips Hari Ini & Koma-san */}
        <div className="lg:col-span-5 space-y-5">
          {randomTip ? (
            <section
              aria-label="Tips Hari Ini"
              className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#F7CA52]/35 text-[#2E5A44] dark:text-[#F7CA52] flex items-center justify-center">
                    <Lightbulb className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                    Tips Hari Ini
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  Bubble Notes
                </span>
              </div>

              {(() => {
                const catMeta = BUBBLE_CATEGORY_META[randomTip.note.kategori];
                const CatIcon = catMeta.icon;
                return (
                  <div className="space-y-2.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-neutral)] p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                        <CatIcon className="w-3.5 h-3.5 text-[#2E5A44] dark:text-[#F7CA52]" aria-hidden="true" />
                        <span>{catMeta.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                        {randomTip.note.diverifikasi ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2E5A44] dark:text-[#4EC4A9]" aria-hidden="true" />
                            <span>Diverifikasi</span>
                          </>
                        ) : (
                          <>
                            <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                            <span>Belum diverifikasi</span>
                          </>
                        )}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                      “{randomTip.note.teks}”
                    </p>

                    <div className="text-xs text-[var(--text-secondary)]">
                      <span className="font-bold text-[#2E5A44] dark:text-[#F7CA52]">
                        {randomTip.lokasi.nama}
                      </span>
                      {randomTip.note.sumber === 'tim' && !randomTip.note.diverifikasi && (
                        <span> · Info dari tim, belum dicek per tower</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onGoToPeta({ lokasiId: randomTip.lokasi.id })}
                      className="unj-btn w-full min-h-[42px] px-4 rounded-full bg-[#2E5A44] text-white text-xs font-bold hover:bg-[#224634]"
                    >
                      Lihat lokasi di Peta
                    </button>
                  </div>
                );
              })()}
            </section>
          ) : (
            <section
              aria-label="Ajak kontribusi info kampus"
              className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                Bantu Lengkapi Info Gedung
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Belum ada catatan fasilitas tambahan yang diverifikasi. Tahu letak musala, toilet,
                atau lift di gedung tertentu? Kirim lewat Koma-san!
              </p>
              <button
                type="button"
                onClick={() => onNavigate('koma-san')}
                className="unj-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full bg-[#F7CA52] text-[#26221C] text-xs font-bold"
              >
                <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
                <span>Kirim ke Koma-san</span>
              </button>
            </section>
          )}

          {/* Kartu Kontribusi Koma-san dengan Maskot Interaktif */}
          <section className="unj-card rounded-3xl bg-[var(--bg-sage)]/65 dark:bg-[var(--bg-sage)] p-5 flex items-center justify-between gap-3">
            <div className="space-y-2.5 min-w-0">
              <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                Ada Saran atau Info Keliru?
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Mahasiswa, tamu, dan pihak eksternal bisa kirim masukan anonim lewat Kotak Pos
                Koma-san.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('koma-san')}
                className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-surface)] text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52] inline-flex items-center gap-2"
              >
                <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
                <span>Buka Kotak Koma-san</span>
              </button>
            </div>
            <div className="shrink-0">
              <KomaSanMascot size={74} interactive />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
