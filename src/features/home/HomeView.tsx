import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  Crosshair,
  Droplets,
  Heart,
  HelpCircle,
  Landmark,
  Lightbulb,
  Map as MapIcon,
  MapPin,
  Navigation,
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
  formatDistanceId,
  haversineDistanceMeters,
} from '../../lib/routing';
import { getAllBubbleNotesWithLocation } from '../../lib/search';
import { KomaSanMailboxIcon, MasjidIcon } from '../../components/CustomIcons';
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
  icon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'musala', label: 'Cari musala', icon: MasjidIcon },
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
  iconBadgeClass: string;
  layoutClass: string;
}[] = [
  {
    id: 'perpustakaan-unj',
    icon: BookOpen,
    iconBadgeClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'gedung-rektorat',
    icon: Landmark,
    iconBadgeClass: 'bg-[var(--teal)] text-[var(--text-on-teal)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'sfd-tower-a-ft',
    icon: Building2,
    iconBadgeClass: 'bg-[var(--hijau)] text-[var(--text-on-hijau)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'plaza-unj',
    icon: Trees,
    iconBadgeClass: 'bg-[var(--taman)] text-[#0A331A]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-6',
  },
  {
    id: 'teater-terbuka',
    icon: Compass,
    iconBadgeClass: 'bg-[var(--merah)] text-[var(--text-on-merah)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 sm:col-span-2 lg:col-span-6',
  },
];

const MINI_MAP_SPOTS = [
  { id: 'sfd-tower-a-ft', shortLabel: 'FT / SFD', x: 108, y: 62, fill: '#E7B98A' },
  { id: 'gedung-rektorat', shortLabel: 'Rektorat', x: 192, y: 112, fill: '#F5EFD6' },
  { id: 'perpustakaan-unj', shortLabel: 'Perpustakaan', x: 266, y: 74, fill: '#DDD2BD' },
  { id: 'gedung-daksinapati-fip', shortLabel: 'FIP', x: 326, y: 128, fill: '#E3B4B8' },
  { id: 'gedung-k', shortLabel: 'Gedung K', x: 52, y: 118, fill: '#B8C9D9' },
] as const;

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
  const [spotlightId, setSpotlightId] = useState<string>('perpustakaan-unj');
  const companionMeta = COMPANIONS[profile.companion];
  const currentDialogue = DIALOGUE_LINES[dialogueStep % DIALOGUE_LINES.length];

  const hasLiveGpsPosition =
    (gps.status === 'active' || gps.status === 'weak' || gps.status === 'simulating') &&
    gps.position !== null;

  const spotlightLokasi = useMemo(
    () =>
      locations.find((l) => l.id === spotlightId) ??
      locations.find((l) => l.id === 'perpustakaan-unj') ??
      locations[0],
    [locations, spotlightId],
  );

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

  const featuredItems = useMemo(() => {
    const picked: {
      lokasi: Lokasi;
      icon: typeof Building2;
      iconBadgeClass: string;
      layoutClass: string;
    }[] = [];

    for (const slot of RECOMMENDATION_SLOTS) {
      const found = locations.find((l) => l.id === slot.id);
      if (found) {
        picked.push({
          lokasi: found,
          icon: slot.icon,
          iconBadgeClass: slot.iconBadgeClass,
          layoutClass: slot.layoutClass,
        });
      }
    }
    return picked;
  }, [locations]);

  const affineInfo = useMemo(() => computeAffineTransform(locations), [locations]);
  const [osrmFnbDistances, setOsrmFnbDistances] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!hasLiveGpsPosition || !gps.position) {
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
  }, [fnbLocations, gps.position, hasLiveGpsPosition, walkGraph]);

  const sortedFnb = useMemo(() => {
    if (!hasLiveGpsPosition || !gps.position) {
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
  }, [affineInfo.matrix, fnbLocations, gps.position, hasLiveGpsPosition, osrmFnbDistances, walkGraph]);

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

  const distanceUnit = gps.settings.distanceUnit;

  const heroCategoryChips: {
    id: string;
    label: string;
    icon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
    onClick: () => void;
  }[] = [
    {
      id: 'gedung',
      label: 'Gedung',
      icon: Building2,
      onClick: () => onGoToPeta({ query: '', kategori: 'gedung' }),
    },
    {
      id: 'fakultas',
      label: 'Fakultas',
      icon: Landmark,
      onClick: () => onGoToPeta({ query: 'fakultas', kategori: 'gedung' }),
    },
    {
      id: 'kantin',
      label: 'Kantin',
      icon: Coffee,
      onClick: () => onGoToPeta({ query: '', kategori: 'fnb' }),
    },
    {
      id: 'musala',
      label: 'Musala',
      icon: MasjidIcon,
      onClick: () => onGoToPeta({ query: '', kategori: 'semua', noteKategori: 'musala' }),
    },
    {
      id: 'fasilitas',
      label: 'Fasilitas',
      icon: Compass,
      onClick: () => onGoToPeta({ query: '', kategori: 'fasilitas' }),
    },
    {
      id: 'favorit',
      label: favoriteLocations.length > 0 ? `Favorit (${favoriteLocations.length})` : 'Peta Kampus',
      icon: favoriteLocations.length > 0 ? Heart : MapIcon,
      onClick: () => {
        if (favoriteLocations.length > 0) {
          onGoToPeta({ lokasiId: favoriteLocations[0].id, kategori: 'semua' });
        } else {
          onGoToPeta({ query: '', kategori: 'semua' });
        }
      },
    },
  ];

  const isGpsRunning =
    gps.status === 'active' ||
    gps.status === 'weak' ||
    gps.status === 'lost' ||
    gps.status === 'out-of-campus' ||
    gps.status === 'simulating';

  return (
    <div className="space-y-6">
      {/* Hero 2-Kolom Modern: Kiri Pencarian & Chip Emas, Kanan Peta Kampus A */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="unj-card-lg rounded-[28px] bg-[var(--bg-surface)] p-5 sm:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Kolom Kiri */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isGpsRunning) {
                      gps.stopGps();
                    } else {
                      gps.requestStartGps();
                    }
                  }}
                  className={`min-h-[38px] px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-[var(--shadow-soft)] transition-all cursor-pointer ${
                    gps.status === 'active'
                      ? 'bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                      : gps.status === 'simulating' ||
                          gps.status === 'weak' ||
                          gps.status === 'out-of-campus'
                        ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                        : gps.status === 'lost'
                          ? 'bg-[var(--merah)] text-[var(--text-on-merah)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <Crosshair className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                  <span>
                    {gps.status === 'active'
                      ? 'GPS Aktif'
                      : gps.status === 'weak'
                        ? 'Sinyal GPS Lemah'
                        : gps.status === 'lost'
                          ? 'Sinyal GPS Hilang'
                          : gps.status === 'simulating'
                            ? 'Simulasi Aktif'
                            : gps.status === 'requesting'
                              ? 'Mencari GPS...'
                              : 'Lokasi Saya'}
                  </span>
                </button>

                {recentSearches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onGoToPeta({ query: recentSearches[0], kategori: 'semua' })}
                    className="min-h-[38px] px-3.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 max-w-[200px] shadow-[var(--shadow-soft)] transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                    <span className="truncate">{recentSearches[0]}</span>
                  </button>
                )}
              </div>

              <div>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[var(--text-primary)] leading-[1.08] tracking-tight">
                  Jelajah Kampus UNJ!
                </h1>
                <p className="text-sm sm:text-[15px] font-medium text-[var(--text-secondary)] mt-2.5 max-w-md leading-relaxed">
                  Eksplorasi setiap sudut Kampus A Universitas Negeri Jakarta dengan mudah &amp; seru.
                </p>
              </div>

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
                placeholder="Cari gedung, fakultas, atau fasilitas..."
              />

              <div className="flex flex-wrap gap-2" aria-label="Menu cepat Jelajah UNJ">
                {heroCategoryChips.map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <motion.button
                      key={chip.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={chip.onClick}
                      className="min-h-[40px] px-4 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold shadow-[var(--shadow-soft)] hover:brightness-95 transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                      <span>{chip.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Baris Pendamping Interaktif */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <CompanionAvatar
                  companion={profile.companion}
                  outfit={profile.outfit}
                  accentColor={profile.accentColor}
                  almetPreset={profile.almetPreset}
                  almetOpenMode={profile.almetOpenMode}
                  hasLanyard={profile.hasLanyard}
                  expression={currentDialogue.exp}
                  pose={currentDialogue.pose}
                  showBackdrop
                  interactive
                  onInteract={() => setDialogueStep((prev) => prev + 1)}
                  size={60}
                  alt={`Ketuk ${companionMeta.nama} untuk menyapa`}
                />
                <button
                  type="button"
                  onClick={() => setDialogueStep((prev) => prev + 1)}
                  className="text-left min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 shadow-[var(--shadow-soft)] hover:bg-[var(--bg-surface-soft)] transition-colors"
                >
                  <span className="text-[12px] font-bold text-[var(--teal)] block">
                    {companionMeta.nama} menyapa:
                  </span>
                  <span className="text-[14px] font-medium text-[var(--text-primary)] block leading-snug">
                    “{currentDialogue.line(companionMeta.nama)}”
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('karakter')}
                className="min-h-[40px] px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--teal)] hover:bg-[var(--bg-surface-soft)] shadow-[var(--shadow-soft)] whitespace-nowrap shrink-0 transition-colors"
              >
                Ganti gaya
              </button>
            </div>
          </div>

          {/* Kolom Kanan: Kartu Pratinjau Peta Mini Kampus A */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[300px] rounded-[24px] border border-[var(--border-subtle)] bg-[var(--sage)] p-4 sm:p-5 flex flex-col justify-between overflow-hidden shadow-[var(--shadow-soft)]">
              <div className="relative z-10 flex items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight">
                  Universitas Negeri Jakarta (UNJ)
                </h2>
                <button
                  type="button"
                  onClick={() => onGoToPeta({ query: '', kategori: 'semua' })}
                  className="min-h-[36px] px-3.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 text-[13px] font-bold text-[var(--text-primary)] hover:bg-[var(--kuning)] hover:text-[#0A331A] shadow-[var(--shadow-soft)] transition-colors whitespace-nowrap shrink-0"
                >
                  Buka Peta Penuh
                </button>
              </div>

              <svg
                viewBox="0 0 400 185"
                role="img"
                aria-label="Ilustrasi peta ringkas Kampus A UNJ"
                className="w-full h-44 sm:h-48 my-1 select-none"
              >
                <path
                  d="M28 148 Q120 98 205 128 T378 88"
                  fill="none"
                  stroke="#FAF7ED"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M145 32 Q165 102 224 166"
                  fill="none"
                  stroke="#FAF7ED"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <circle cx="48" cy="48" r="14" fill="#79B87E" stroke="rgba(10,51,26,0.22)" strokeWidth="1.5" />
                <circle cx="352" cy="42" r="15" fill="#79B87E" stroke="rgba(10,51,26,0.22)" strokeWidth="1.5" />
                <circle cx="155" cy="154" r="11" fill="#79B87E" stroke="rgba(10,51,26,0.22)" strokeWidth="1.5" />
                <circle cx="294" cy="152" r="12" fill="#79B87E" stroke="rgba(10,51,26,0.22)" strokeWidth="1.5" />

                {MINI_MAP_SPOTS.map((spot) => {
                  const isSpotActive = spotlightLokasi?.id === spot.id;
                  return (
                    <g
                      key={spot.id}
                      onClick={() => setSpotlightId(spot.id)}
                      className="cursor-pointer"
                    >
                      <polygon
                        points={`${spot.x - 30},${spot.y + 10} ${spot.x},${spot.y - 10} ${spot.x + 30},${spot.y + 10} ${spot.x},${spot.y + 28}`}
                        fill={spot.fill}
                        stroke={isSpotActive ? '#134E2B' : 'rgba(10,51,26,0.28)'}
                        strokeWidth={isSpotActive ? '2.2' : '1.4'}
                        strokeLinejoin="round"
                      />
                      <rect
                        x={spot.x - 25}
                        y={spot.y - 26}
                        width="50"
                        height="17"
                        rx="8.5"
                        fill={isSpotActive ? '#134E2B' : '#FFFDF8'}
                        stroke="rgba(10,51,26,0.16)"
                        strokeWidth="1"
                      />
                      <text
                        x={spot.x}
                        y={spot.y - 14.5}
                        textAnchor="middle"
                        fill={isSpotActive ? '#F4C842' : '#0A331A'}
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                      >
                        {spot.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {spotlightLokasi && (
                <div className="relative z-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md p-3.5 shadow-[var(--shadow-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-2xl bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                        {spotlightLokasi.nama}
                      </div>
                      <div className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
                        {ZONA_LABELS[spotlightLokasi.zona]}
                        {spotlightLokasi.bubbleNotes.length > 0
                          ? ` · ${spotlightLokasi.bubbleNotes.length} info fasilitas`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onGoToPeta({ lokasiId: spotlightLokasi.id, kategori: 'semua' })}
                    className="unj-btn-primary min-h-[42px] px-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Navigation className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>Rute ke Sini</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {gps.errorMessage && (
          <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-4 py-2.5 text-[13px] font-bold text-[var(--text-on-kuning)] shadow-[var(--shadow-soft)]">
            {gps.errorMessage}
          </div>
        )}
      </motion.section>

      {/* Kartu Horizontal "Lagi Laper?" */}
      <section className="unj-card rounded-3xl bg-[var(--bg-surface-soft)] p-5 space-y-3.5">
        <button
          type="button"
          onClick={() => onGoToPeta({ query: '', kategori: 'fnb', sortNearest: true })}
          className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Lagi Laper?
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                {hasAnyFnbDistance
                  ? 'Diurutkan dari Kantin & Kafe terdekat lewat jalur jalan'
                  : hasLiveGpsPosition
                    ? 'Menunggu kalibrasi koordinat untuk urut jarak (saat ini urut alfabet)'
                    : 'Lihat daftar Kantin & Kafe di Kampus A'}
              </p>
            </div>
          </div>
          <span className="w-10 h-10 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--teal)] shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0">
            <ArrowRight className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
          </span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {sortedFnb.slice(0, 5).map(({ lok, distanceMeters }) => (
            <button
              key={lok.id}
              type="button"
              onClick={() => onGoToPeta({ lokasiId: lok.id, kategori: 'fnb', sortNearest: true })}
              className="unj-btn min-h-[40px] px-4 rounded-full bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <span>{lok.nama}</span>
              {distanceMeters !== null && (
                <span className="text-[var(--teal)] font-bold tabular-nums">
                  · {formatDistanceId(distanceMeters, distanceUnit)}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Rekomendasi Lokasi */}
      <section aria-label="Rekomendasi lokasi UNJ" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Rekomendasi Lokasi
            </h2>
            <p className="text-[13px] font-medium text-[var(--text-secondary)]">
              Gedung populer dan fasilitas utama Kampus A Rawamangun
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToPeta({ query: '', kategori: 'semua' })}
            className="text-[13px] font-bold text-[var(--teal)] inline-flex items-center gap-1 hover:underline shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-stretch gap-3.5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-12 sm:overflow-visible">
          {featuredItems.map((item) => {
            const { lokasi: lok, icon: Icon, iconBadgeClass, layoutClass } = item;

            return (
              <motion.button
                key={lok.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => onGoToPeta({ lokasiId: lok.id, kategori: 'semua' })}
                className={`unj-btn p-4 sm:p-5 rounded-3xl bg-[var(--bg-surface)] text-left flex flex-col justify-between gap-4 shrink-0 ${layoutClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-11 h-11 rounded-2xl shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0 ${iconBadgeClass}`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span className="text-[12px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">
                    {ZONA_LABELS[lok.zona]}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                      {lok.nama}
                    </div>
                    <div className="text-[13px] font-medium text-[var(--text-secondary)] truncate mt-0.5">
                      {KATEGORI_BADGE[lok.kategori]}
                      {lok.bubbleNotes.length > 0
                        ? ` · ${lok.bubbleNotes.length} info fasilitas`
                        : ''}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-9 h-9 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" strokeWidth={2.25} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Grid 2 Kolom Bawah */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-5">
          {/* Pencarian Fasilitas Cepat */}
          <section
            aria-label="Cari fasilitas cepat"
            className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Cari Fasilitas di Dalam Gedung
              </h2>
              <span className="text-[12px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)]">
                Bubble Notes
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
                    className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Icon
                      className="w-4 h-4 text-[var(--teal)]"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <span>{chip.label}</span>
                    <span className="text-[13px] font-semibold text-[var(--text-secondary)] tabular-nums">
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kartu Kotak Saran Koma-san */}
          <section className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Ada Saran atau Info Keliru?
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                Mahasiswa, tamu, dan pihak eksternal bisa kirim masukan anonim lewat Kotak Pos
                Koma-san.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('koma-san')}
                className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold inline-flex items-center gap-2"
              >
                <KomaSanMailboxIcon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                <span>Buka Kotak Koma-san</span>
              </button>
            </div>
            <div className="shrink-0">
              <KomaSanMascot size={78} interactive />
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Tips Hari Ini */}
        <div className="lg:col-span-6">
          {randomTip ? (
            <section
              aria-label="Tips Hari Ini"
              className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)] flex items-center justify-center">
                    <Lightbulb className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Tips Hari Ini
                  </h2>
                </div>
                <span className="text-[12px] font-semibold text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-2.5 py-0.5 rounded-full border border-[var(--border-subtle)]">
                  Bubble Notes
                </span>
              </div>

              {(() => {
                const catMeta = BUBBLE_CATEGORY_META[randomTip.note.kategori];
                const CatIcon = catMeta.icon;
                return (
                  <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                        <CatIcon
                          className="w-4 h-4 text-[var(--teal)]"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                        <span>{catMeta.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--text-secondary)]">
                        {randomTip.note.diverifikasi ? (
                          <>
                            <CheckCircle2
                              className="w-4 h-4 text-[var(--text-hijau)]"
                              strokeWidth={2.25}
                              aria-hidden="true"
                            />
                            <span>Diverifikasi</span>
                          </>
                        ) : (
                          <>
                            <HelpCircle
                              className="w-4 h-4 text-[var(--text-secondary)]"
                              strokeWidth={2.25}
                              aria-hidden="true"
                            />
                            <span>Belum diverifikasi</span>
                          </>
                        )}
                      </span>
                    </div>

                    <p className="font-display text-lg font-bold text-[var(--text-primary)] leading-snug">
                      “{randomTip.note.teks}”
                    </p>

                    <div className="text-[13px] text-[var(--text-secondary)]">
                      <span className="font-bold text-[var(--teal)]">
                        {randomTip.lokasi.nama}
                      </span>
                      {randomTip.note.sumber === 'tim' && !randomTip.note.diverifikasi && (
                        <span> · Info dari tim, belum dicek per tower</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onGoToPeta({ lokasiId: randomTip.lokasi.id })}
                      className="unj-btn-primary w-full min-h-[44px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-sm font-bold"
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
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Bantu Lengkapi Info Gedung
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Belum ada catatan fasilitas tambahan yang diverifikasi. Tahu letak musala, toilet,
                atau lift di gedung tertentu? Kirim lewat Koma-san!
              </p>
              <button
                type="button"
                onClick={() => onNavigate('koma-san')}
                className="unj-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[var(--kuning)] text-[#0A331A] text-sm font-bold"
              >
                <KomaSanMailboxIcon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                <span>Kirim ke Koma-san</span>
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
