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
    id: 'gedung-rektorat',
    icon: Landmark,
    iconBadgeClass: 'bg-[var(--teal)] text-[var(--text-on-teal)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-4',
  },
  {
    id: 'perpustakaan-unj',
    icon: BookOpen,
    iconBadgeClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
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
    iconBadgeClass: 'bg-[var(--taman)] text-[var(--teal-tua)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 lg:col-span-6',
  },
  {
    id: 'teater-terbuka',
    icon: Compass,
    iconBadgeClass: 'bg-[var(--merah)] text-[var(--text-on-merah)]',
    layoutClass: 'min-w-[220px] sm:min-w-0 sm:col-span-2 lg:col-span-6',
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

  const hasLiveGpsPosition =
    (gps.status === 'active' || gps.status === 'weak' || gps.status === 'simulating') &&
    gps.position !== null;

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

  // Grid ikon kotak 2x3 (6 pintasan utama)
  const quickMenuTiles: {
    id: string;
    label: string;
    sublabel?: string;
    icon: typeof Building2;
    badgeClass: string;
    onClick: () => void;
  }[] = [
    {
      id: 'gedung',
      label: 'Gedung & Fakultas',
      icon: Building2,
      badgeClass: 'bg-[var(--teal)] text-[var(--text-on-teal)]',
      onClick: () => onGoToPeta({ query: '', kategori: 'gedung' }),
    },
    {
      id: 'kantin',
      label: 'Kantin & Kafe',
      icon: Coffee,
      badgeClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
      onClick: () => onGoToPeta({ query: '', kategori: 'fnb' }),
    },
    {
      id: 'fasilitas',
      label: 'Fasilitas',
      icon: Compass,
      badgeClass: 'bg-[var(--hijau)] text-[var(--text-on-hijau)]',
      onClick: () => onGoToPeta({ query: '', kategori: 'fasilitas' }),
    },
    {
      id: 'peta',
      label: 'Peta',
      icon: MapIcon,
      badgeClass: 'bg-[var(--air)] text-[var(--teal-tua)]',
      onClick: () => onGoToPeta({ query: '', kategori: 'semua' }),
    },
    {
      id: 'favorit',
      label: 'Favorit',
      sublabel: favoriteLocations.length > 0 ? `${favoriteLocations.length} lokasi` : undefined,
      icon: Heart,
      badgeClass: 'bg-[var(--merah)] text-[var(--text-on-merah)]',
      onClick: () => {
        if (favoriteLocations.length > 0) {
          onGoToPeta({ lokasiId: favoriteLocations[0].id, kategori: 'semua' });
        } else {
          onGoToPeta({ query: '', kategori: 'semua' });
        }
      },
    },
    {
      id: 'terakhir',
      label: 'Terakhir Dicari',
      sublabel: recentSearches.length > 0 ? recentSearches[0] : undefined,
      icon: Clock,
      badgeClass: 'bg-[var(--bg-surface-soft)] text-[var(--text-primary)]',
      onClick: () => {
        if (recentSearches.length > 0) {
          onGoToPeta({ query: recentSearches[0], kategori: 'semua' });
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
      {/* Kartu Hero Unggulan dengan Bingkai Jahitan Kuning */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="hero-stitched unj-card-lg relative rounded-[24px] overflow-hidden bg-[var(--bg-surface)] p-5 sm:p-7"
      >
        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between gap-4">
            {/* Kiri: Status GPS, Sapaan & Gelembung Dialog */}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isGpsRunning) {
                      gps.stopGps();
                    } else {
                      gps.requestStartGps();
                    }
                  }}
                  className={`unj-btn min-h-[38px] px-3.5 rounded-xl text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    gps.status === 'active'
                      ? 'bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                      : gps.status === 'simulating' ||
                          gps.status === 'weak' ||
                          gps.status === 'out-of-campus'
                        ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                        : gps.status === 'lost'
                          ? 'bg-[var(--merah)] text-[var(--text-on-merah)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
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
              </div>

              <div>
                <h1 className="hand-drawn-wobble font-display text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight">
                  Halo, Mau ke Mana?
                </h1>
                <p className="text-sm sm:text-base font-semibold text-[var(--text-secondary)] mt-0.5">
                  Panduan Kampus A Universitas Negeri Jakarta
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDialogueStep((prev) => prev + 1)}
                  className="unj-btn rounded-2xl bg-[var(--bg-canvas)] px-3.5 py-2 text-left"
                >
                  <span className="text-[13px] font-bold text-[var(--teal)] mr-1.5">
                    {companionMeta.nama}:
                  </span>
                  <span className="font-hand text-base text-[var(--text-primary)] inline-block -rotate-[0.6deg]">
                    “{currentDialogue.line(companionMeta.nama)}”
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('karakter')}
                  className="min-h-[38px] px-2 text-[13px] font-bold text-[var(--teal)] hover:underline whitespace-nowrap"
                >
                  Ganti gaya →
                </button>
              </div>
            </div>

            {/* Kanan: Pendamping Interaktif */}
            <div className="shrink-0 flex flex-col items-center">
              <CompanionAvatar
                companion={profile.companion}
                outfit={profile.outfit}
                accentColor={profile.accentColor}
                almetPreset={profile.almetPreset}
                almetOpenMode={profile.almetOpenMode}
                hasLanyard={profile.hasLanyard}
                expression={currentDialogue.exp}
                pose={currentDialogue.pose}
                showBackdrop={false}
                interactive
                handDrawn
                onInteract={() => setDialogueStep((prev) => prev + 1)}
                size={122}
                alt={`Ketuk ${companionMeta.nama} untuk menyapa`}
                className="sm:w-[138px] sm:h-[138px]"
              />
            </div>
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
            placeholder="Cari gedung, fasilitas, atau lokasi..."
          />
        </div>

        {gps.errorMessage && (
          <div className="relative z-10 mt-3 rounded-2xl border-2 border-[var(--border-card)] bg-[var(--kuning)] px-3.5 py-2 text-[13px] font-bold text-[var(--text-on-kuning)]">
            {gps.errorMessage}
          </div>
        )}
      </motion.section>

      {/* Grid Pintasan Ikon Kotak 2x3 */}
      <section aria-label="Menu cepat Jelajah UNJ">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {quickMenuTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <motion.button
                key={tile.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={tile.onClick}
                className="unj-btn min-h-[104px] rounded-2xl bg-[var(--bg-surface)] p-3.5 flex flex-col items-center justify-center gap-2 text-center"
              >
                <span
                  className={`w-11 h-11 rounded-xl border-2 border-[var(--border-card)] flex items-center justify-center shrink-0 ${tile.badgeClass}`}
                >
                  <Icon className="w-6 h-6" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div className="min-w-0 max-w-full">
                  <span className="text-[13px] font-bold text-[var(--text-primary)] leading-tight block truncate">
                    {tile.label}
                  </span>
                  {tile.sublabel && (
                    <span className="text-[13px] text-[var(--text-secondary)] block truncate">
                      {tile.sublabel}
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Kartu Horizontal "Lagi Laper?" */}
      <section className="unj-card rounded-3xl bg-[var(--bg-surface-soft)] p-4 sm:p-5 space-y-3">
        <button
          type="button"
          onClick={() => onGoToPeta({ query: '', kategori: 'fnb', sortNearest: true })}
          className="w-full text-left flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl border-2 border-[var(--border-card)] bg-[var(--kuning)] text-[var(--text-on-kuning)] flex items-center justify-center shrink-0">
              <Utensils className="w-6 h-6" strokeWidth={2.25} aria-hidden="true" />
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
          <span className="w-10 h-10 rounded-xl border-2 border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--teal)] flex items-center justify-center shrink-0">
            <ArrowRight className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
          </span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {sortedFnb.slice(0, 5).map(({ lok, distanceMeters }) => (
            <button
              key={lok.id}
              type="button"
              onClick={() => onGoToPeta({ lokasiId: lok.id, kategori: 'fnb', sortNearest: true })}
              className="unj-btn min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <span>{lok.nama}</span>
              {distanceMeters !== null && (
                <span className="text-[var(--teal)] tabular-nums">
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
              Rekomendasi
            </h2>
            <p className="text-[13px] font-semibold text-[var(--text-secondary)]">
              Lokasi pilihan di Kampus A Rawamangun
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
                className={`unj-btn p-4 rounded-3xl bg-[var(--bg-surface)] text-left flex flex-col justify-between gap-4 shrink-0 ${layoutClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-11 h-11 rounded-xl border-2 border-[var(--border-card)] flex items-center justify-center shrink-0 ${iconBadgeClass}`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-bold text-[var(--text-secondary)]">
                    {ZONA_LABELS[lok.zona]}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                      {lok.nama}
                    </div>
                    <div className="text-[13px] font-semibold text-[var(--text-secondary)] truncate mt-0.5">
                      {KATEGORI_BADGE[lok.kategori]}
                      {lok.bubbleNotes.length > 0
                        ? ` · ${lok.bubbleNotes.length} info fasilitas`
                        : ''}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-9 h-9 rounded-xl border-2 border-[var(--border-card)] bg-[var(--teal)] text-[var(--text-on-teal)] flex items-center justify-center shrink-0"
                  >
                    <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Grid 2 Kolom Bawah: Fasilitas Dalam Gedung + Tips & Koma-san */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-5">
          {/* Pencarian Fasilitas Cepat */}
          <section
            aria-label="Cari fasilitas cepat"
            className="unj-card rounded-3xl bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Cari Fasilitas di Dalam Gedung
              </h2>
              <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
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
                    className="unj-btn min-h-[44px] px-4 rounded-xl bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Icon
                      className="w-5 h-5 text-[var(--teal)]"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <span>{chip.label}</span>
                    <span className="text-[13px] font-bold text-[var(--text-secondary)] tabular-nums">
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kartu Kotak Saran Koma-san */}
          <section className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 flex items-center justify-between gap-3">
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
                className="unj-btn min-h-[44px] px-4 rounded-xl bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold inline-flex items-center gap-2"
              >
                <KomaSanMailboxIcon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                <span>Buka Kotak Koma-san</span>
              </button>
            </div>
            <div className="shrink-0">
              <KomaSanMascot size={78} interactive handDrawn />
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Tips Hari Ini */}
        <div className="lg:col-span-6">
          {randomTip ? (
            <section
              aria-label="Tips Hari Ini"
              className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-xl border-2 border-[var(--border-card)] bg-[var(--kuning)] text-[var(--text-on-kuning)] flex items-center justify-center">
                    <Lightbulb className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Tips Hari Ini
                  </h2>
                </div>
                <span className="text-[13px] font-bold text-[var(--text-secondary)]">
                  Bubble Notes
                </span>
              </div>

              {(() => {
                const catMeta = BUBBLE_CATEGORY_META[randomTip.note.kategori];
                const CatIcon = catMeta.icon;
                return (
                  <div className="space-y-2.5 rounded-2xl border-2 border-[var(--border-card)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold">
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                        <CatIcon
                          className="w-5 h-5 text-[var(--teal)]"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                        <span>{catMeta.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[13px] text-[var(--text-secondary)]">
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

                    <p className="font-hand text-xl text-[var(--text-primary)] leading-snug -rotate-[0.6deg]">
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
                      className="unj-btn-primary w-full min-h-[44px] px-4 rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] text-sm font-bold"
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
                className="unj-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[var(--kuning)] text-[var(--text-on-kuning)] text-sm font-bold"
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
