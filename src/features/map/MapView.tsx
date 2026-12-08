import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpDown,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coffee,
  Compass,
  Crosshair,
  Download,
  Droplets,
  GitBranch,
  Heart,
  Info,
  Layers,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Navigation,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BubbleNote,
  BubbleNoteKategori,
  CalibratedPoint,
  GpsStatus,
  KampusId,
  Kategori,
  Lokasi,
  MapMode,
  UserProfile,
  WalkGraph,
} from '../../types';
import { INITIAL_WALK_GRAPH, ZONA_LABELS } from '../../lib/geo';
import { computeAffineTransform, latLngToMapXY, mapXYToLatLng } from '../../lib/geoToMap';
import {
  WALK_SPEED_MPS,
  computeIllustratedRoute,
  fetchRealMapRoute,
  findNearestPointOnLatLngPolyline,
  findNearestPointOnMapPolyline,
  formatDistanceId,
  getLatLngPolylineMeters,
  getPolylineLength,
  haversineDistanceMeters,
  sampleLatLngPolylineAtMeters,
  samplePolylineAtDistance,
  type LatLngPoint,
  type PolylinePoint,
  type RouteCalculationResult,
  validateWalkGraph,
} from '../../lib/routing';
import { saveCalibratedLocation } from '../../lib/firebase';
import { sanitizeWalkGraph } from '../../lib/storage';
import { getHighlightParts, searchLocationsRanked } from '../../lib/search';
import { MasjidIcon } from '../../components/CustomIcons';
import { EmptyState } from '../../components/EmptyState';
import { evaluateArrivalState, evaluateOffRouteState } from '../gps/gpsService';
import { usePrefersReducedMotion, type UseCampusGpsResult } from '../gps/useCampusGps';
import { SearchBar } from '../search/SearchBar';
import { IllustratedMap, type IllustratedWalkerState } from './IllustratedMap';
import { RealMap, type RealWalkerState } from './RealMap';
import { RoutePanel, type StartSourceType } from './RoutePanel';
import { LocationDetailSheet } from '../notes/LocationDetailSheet';

interface MapViewProps {
  locations: Lokasi[];
  walkGraph: WalkGraph;
  onUpdateWalkGraph: (next: WalkGraph) => Promise<{ synced: boolean }>;
  profile: UserProfile;
  query: string;
  onQueryChange: (q: string) => void;
  kategori: Kategori | 'semua';
  onKategoriChange: (k: Kategori | 'semua') => void;
  noteKategori?: BubbleNoteKategori | 'semua';
  onNoteKategoriChange?: (k: BubbleNoteKategori | 'semua') => void;
  mapMode: MapMode;
  onMapModeChange: (mode: MapMode) => void;
  selectedLokasiId: string | null;
  onSelectLokasiId: (id: string | null) => void;
  detailOpen: boolean;
  onDetailOpenChange: (open: boolean) => void;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  recentSearches: string[];
  onRecordRecentSearch: (term: string) => void;
  onOpenKomaSanSuggestion: (lokasi?: Lokasi) => void;
  onReportWrongNote: (lokasi: Lokasi, note: BubbleNote) => void;
  onSuggestFacilityInfo: (lokasi: Lokasi, jenis: 'saran' | 'koreksi') => void;
  adminUnlocked: boolean;
  onCalibrateLocation: (lokasiId: string, point: CalibratedPoint) => void;
  onImportLocationsJson: (raw: unknown) => Promise<{ count: number; synced: boolean }>;
  gps: UseCampusGpsResult;
  sortNearestFnb?: boolean;
  isActiveTab: boolean;
  onBackHome?: () => void;
  simulatePickMode?: boolean;
  onFinishSimulatePick?: () => void;
}

const KAMPUS_TABS: { id: KampusId; label: string }[] = [
  { id: 'A', label: 'Kampus A' },
  { id: 'B', label: 'Kampus B' },
  { id: 'D', label: 'Kampus D' },
  { id: 'E', label: 'Kampus E' },
];

const KATEGORI_TABS: { id: Kategori | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'gedung', label: 'Gedung & Fakultas' },
  { id: 'fnb', label: 'Kantin & Kafe' },
  { id: 'fasilitas', label: 'Fasilitas' },
];

const FACILITY_QUICK_CHIPS: {
  id: BubbleNoteKategori;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'musala', label: 'Cari musala', shortLabel: 'Musala', icon: MasjidIcon },
  { id: 'toilet', label: 'Cari toilet', shortLabel: 'Toilet', icon: Droplets },
  { id: 'lift', label: 'Cari lift', shortLabel: 'Lift', icon: ArrowUpDown },
];

const KATEGORI_LABEL_MAP: Record<Kategori, string> = {
  gedung: 'Gedung & Fakultas',
  fnb: 'Kantin & Kafe',
  fasilitas: 'Fasilitas',
};

const ILLUSTRATED_WALK_UNITS_PER_SEC = 90;

function getMarkerColor(kategori: Kategori, isSelected: boolean): string {
  if (isSelected) return '#C92030';
  switch (kategori) {
    case 'gedung':
      return '#134E2B';
    case 'fnb':
      return '#F4C842';
    case 'fasilitas':
      return '#2E7D4B';
  }
}

function KategoriIcon({ kategori }: { kategori: Kategori }) {
  switch (kategori) {
    case 'gedung':
      return <Building2 className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />;
    case 'fnb':
      return <Coffee className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />;
    case 'fasilitas':
      return <Compass className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />;
  }
}

function getGpsStatusChipMeta(
  status: GpsStatus,
  isWeakSignal: boolean,
): { label: string; className: string } {
  if (status === 'simulating') {
    return {
      label: 'Simulasi',
      className: 'border border-dashed border-[var(--border-subtle)] bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'lost') {
    return {
      label: 'Hilang',
      className: 'border border-[var(--border-subtle)] bg-[var(--merah)] text-[var(--text-on-merah)] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'weak' || (status === 'active' && isWeakSignal)) {
    return {
      label: 'Lemah',
      className: 'border border-[var(--border-subtle)] bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'active') {
    return {
      label: 'Aktif',
      className: 'border border-[var(--border-subtle)] bg-[var(--hijau)] text-[var(--text-on-hijau)] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'requesting' || status === 'prompting') {
    return {
      label: 'Mencari',
      className: 'border border-[var(--border-subtle)] bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'out-of-campus') {
    return {
      label: 'Luar Kampus',
      className: 'border border-[var(--border-subtle)] bg-[var(--krem-tua)] text-[var(--text-primary)] shadow-[var(--shadow-soft)]',
    };
  }
  if (status === 'denied' || status === 'unavailable' || status === 'timeout') {
    return {
      label: 'GPS Bermasalah',
      className: 'border border-[var(--border-subtle)] bg-[var(--merah)] text-[var(--text-on-merah)] shadow-[var(--shadow-soft)]',
    };
  }
  return {
    label: 'Mati',
    className: 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[var(--shadow-soft)]',
  };
}

export function MapView({
  locations,
  walkGraph,
  onUpdateWalkGraph,
  profile,
  query,
  onQueryChange,
  kategori,
  onKategoriChange,
  noteKategori = 'semua',
  onNoteKategoriChange,
  mapMode,
  onMapModeChange,
  selectedLokasiId,
  onSelectLokasiId,
  detailOpen,
  onDetailOpenChange,
  favoriteIds,
  onToggleFavorite,
  recentSearches,
  onRecordRecentSearch,
  onOpenKomaSanSuggestion,
  onReportWrongNote,
  onSuggestFacilityInfo,
  adminUnlocked,
  onCalibrateLocation,
  onImportLocationsJson,
  gps,
  sortNearestFnb = false,
  isActiveTab,
  onBackHome,
  simulatePickMode = false,
  onFinishSimulatePick,
}: MapViewProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [kampus, setKampus] = useState<KampusId>('A');
  const [subKategori, setSubKategori] = useState<string | 'semua'>('semua');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [legendOpen, setLegendOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Admin Kalibrasi & Edit Jalur
  const [calibrationActive, setCalibrationActive] = useState(false);
  const [editGraphActive, setEditGraphActive] = useState(false);
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [calibrationTargetId, setCalibrationTargetId] = useState<string>(
    () => locations[0]?.id ?? '',
  );
  const [undoSnapshot, setUndoSnapshot] = useState<{
    lokasiId: string;
    lat: number | null;
    lng: number | null;
    koordinatVerified: boolean;
    mapX: number;
    mapY: number;
    xPercent?: number;
    yPercent?: number;
  } | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editKategori, setEditKategori] = useState<Kategori>('gedung');
  const [editDeskripsi, setEditDeskripsi] = useState('');
  const [editFoto, setEditFoto] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const importGraphInputRef = useRef<HTMLInputElement>(null);

  // State Rute, GPS Start & Animasi Jalan
  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);
  const [startSource, setStartSource] = useState<StartSourceType>(null);
  const [tapPickMode, setTapPickMode] = useState(false);
  const [routeResult, setRouteResult] = useState<RouteCalculationResult | null>(null);
  const [isComputingRoute, setIsComputingRoute] = useState(false);
  const [isLiveGuiding, setIsLiveGuiding] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewPaused, setPreviewPaused] = useState(false);
  const [previewSpeed, setPreviewSpeed] = useState<1 | 2>(1);
  const [cameraFollowEnabled, setCameraFollowEnabled] = useState(false);
  const [illustratedWalker, setIllustratedWalker] = useState<IllustratedWalkerState | null>(null);
  const [realWalker, setRealWalker] = useState<RealWalkerState | null>(null);
  const [arrivedMessage, setArrivedMessage] = useState<string | null>(null);
  const [recalcTick, setRecalcTick] = useState(0);
  const [frozenGpsStart, setFrozenGpsStart] = useState<LatLngPoint | null>(null);

  const previewRafRef = useRef<number | null>(null);
  const previewDistRef = useRef<number>(0);
  const previewPhaseRef = useRef<number>(0);
  const previewLastTimeRef = useRef<number>(0);
  const cheerTimerRef = useRef<number | null>(null);
  const offRouteCountRef = useRef<number>(0);
  const lastRecalcAtRef = useRef<number>(0);
  const arrivalCountRef = useRef<number>(0);

  const hasLiveGpsFix =
    gps.position !== null &&
    (gps.status === 'active' || gps.status === 'weak' || gps.status === 'simulating');
  const isLostSignal = gps.status === 'lost';
  const showGpsMarkerOnMap = gps.position !== null && (hasLiveGpsFix || isLostSignal);

  const cancelAnimationAndTimers = useCallback(() => {
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    if (cheerTimerRef.current !== null) {
      window.clearTimeout(cheerTimerRef.current);
      cheerTimerRef.current = null;
    }
  }, []);

  const handleFinishRoute = useCallback(() => {
    cancelAnimationAndTimers();
    offRouteCountRef.current = 0;
    arrivalCountRef.current = 0;
    setFrozenGpsStart(null);
    setRouteTargetId(null);
    setTapPickMode(false);
    setRouteResult(null);
    setIsComputingRoute(false);
    setIsLiveGuiding(false);
    setIsPreviewing(false);
    setPreviewPaused(false);
    setCameraFollowEnabled(false);
    setIllustratedWalker(null);
    setRealWalker(null);
    setArrivedMessage(null);
    if (!gps.isSimulating) {
      gps.stopGps();
    }
  }, [cancelAnimationAndTimers, gps]);

  // Bersihkan animasi saat tab Peta ditutup atau komponen unmount
  useEffect(() => {
    if (!isActiveTab) {
      cancelAnimationAndTimers();
      setIsPreviewing(false);
      setIsLiveGuiding(false);
      setTapPickMode(false);
      setIllustratedWalker(null);
      setRealWalker(null);
    }
  }, [cancelAnimationAndTimers, isActiveTab]);

  useEffect(() => {
    return () => {
      cancelAnimationAndTimers();
    };
  }, [cancelAnimationAndTimers]);

  useEffect(() => {
    if (!adminUnlocked) {
      setCalibrationActive(false);
      setEditGraphActive(false);
      setSelectedGraphNodeId(null);
    }
  }, [adminUnlocked]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 150);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (kategori !== 'fasilitas') {
      setSubKategori('semua');
    }
  }, [kategori]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  // Transformasi affine dari titik terverifikasi untuk Peta Ilustrasi
  const affineInfo = useMemo(() => computeAffineTransform(locations), [locations]);

  const rawGpsProjection = useMemo(() => {
    if (!showGpsMarkerOnMap || !gps.position || !affineInfo.matrix) {
      return null;
    }
    return latLngToMapXY(gps.position.lat, gps.position.lng, affineInfo.matrix);
  }, [affineInfo.matrix, gps.position, showGpsMarkerOnMap]);

  // Snap ke jalur rute (<= 15m) & hitung sisa jarak + ETA langsung
  const liveProgress = useMemo(() => {
    if (!isLiveGuiding || !routeResult?.ok || !gps.position) {
      return {
        snappedLatLng: null as LatLngPoint | null,
        snappedMapPoint: null as PolylinePoint | null,
        remainingMeters: null as number | null,
        remainingSeconds: null as number | null,
        offRouteMeters: 0,
      };
    }

    if (routeResult.latLngPoints.length >= 2) {
      const nearest = findNearestPointOnLatLngPolyline(routeResult.latLngPoints, {
        lat: gps.position.lat,
        lng: gps.position.lng,
      });
      const snappedLatLng =
        gps.settings.snapToRoute && nearest.distanceMeters <= 15 ? nearest.point : null;
      const snappedMapPoint =
        snappedLatLng && affineInfo.matrix
          ? latLngToMapXY(snappedLatLng.lat, snappedLatLng.lng, affineInfo.matrix)
          : null;
      const remainingMeters = Math.round(nearest.remainingMeters);
      return {
        snappedLatLng,
        snappedMapPoint: snappedMapPoint ? { x: snappedMapPoint.x, y: snappedMapPoint.y } : null,
        remainingMeters,
        remainingSeconds: Math.max(5, Math.round(remainingMeters / WALK_SPEED_MPS)),
        offRouteMeters: nearest.distanceMeters,
      };
    }

    if (routeResult.points.length >= 2 && rawGpsProjection && !rawGpsProjection.clamped) {
      const nearestMap = findNearestPointOnMapPolyline(
        routeResult.points,
        { x: rawGpsProjection.x, y: rawGpsProjection.y },
        affineInfo.matrix?.metersPerMapUnit ?? null,
      );
      const snappedMapPoint =
        gps.settings.snapToRoute &&
        nearestMap.distanceMeters !== null &&
        nearestMap.distanceMeters <= 15
          ? nearestMap.point
          : null;
      const remainingMeters =
        nearestMap.remainingMeters !== null ? Math.round(nearestMap.remainingMeters) : null;
      return {
        snappedLatLng: null,
        snappedMapPoint,
        remainingMeters,
        remainingSeconds:
          remainingMeters !== null
            ? Math.max(5, Math.round(remainingMeters / WALK_SPEED_MPS))
            : null,
        offRouteMeters: nearestMap.distanceMeters ?? 0,
      };
    }

    return {
      snappedLatLng: null,
      snappedMapPoint: null,
      remainingMeters: null,
      remainingSeconds: null,
      offRouteMeters: 0,
    };
  }, [
    affineInfo.matrix,
    gps.position,
    gps.settings.snapToRoute,
    isLiveGuiding,
    rawGpsProjection,
    routeResult,
  ]);

  const displayedGpsPosition = useMemo(() => {
    if (!gps.position) return null;
    if (liveProgress.snappedLatLng) {
      return {
        ...gps.position,
        lat: liveProgress.snappedLatLng.lat,
        lng: liveProgress.snappedLatLng.lng,
      };
    }
    return gps.position;
  }, [gps.position, liveProgress.snappedLatLng]);

  const displayedGpsProjection = useMemo(() => {
    if (!rawGpsProjection) return null;
    if (liveProgress.snappedMapPoint && !rawGpsProjection.clamped) {
      return {
        ...rawGpsProjection,
        x: liveProgress.snappedMapPoint.x,
        y: liveProgress.snappedMapPoint.y,
      };
    }
    return rawGpsProjection;
  }, [liveProgress.snappedMapPoint, rawGpsProjection]);

  // Otomatis pakai GPS sebagai startSource jika baru aktif saat panel rute terbuka
  useEffect(() => {
    if (
      hasLiveGpsFix &&
      routeTargetId &&
      (!startSource || startSource.type === 'substitute-halte')
    ) {
      setStartSource({ type: 'gps' });
    }
  }, [hasLiveGpsFix, routeTargetId, startSource]);

  const fasilitasSubChips = useMemo(() => {
    const set = new Set<string>();
    locations.forEach((lok) => {
      if (lok.kategori === 'fasilitas' && lok.subKategori) {
        set.add(lok.subKategori);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [locations]);

  const rankedResults = useMemo(
    () =>
      searchLocationsRanked(locations, {
        query: debouncedQuery,
        kategori,
        subKategori,
        noteKategori,
      }),
    [locations, debouncedQuery, kategori, subKategori, noteKategori],
  );

  // Hitung jarak ke setiap lokasi bila GPS aktif dan titik bisa dipetakan
  const distanceById = useMemo(() => {
    const map = new Map<string, number>();
    if (!hasLiveGpsFix || !gps.position) return map;

    for (const lok of locations) {
      if (lok.lat !== null && lok.lng !== null) {
        map.set(
          lok.id,
          Math.round(
            haversineDistanceMeters(gps.position.lat, gps.position.lng, lok.lat, lok.lng),
          ),
        );
      } else if (affineInfo.matrix && rawGpsProjection && !rawGpsProjection.clamped) {
        const res = computeIllustratedRoute(
          walkGraph,
          { x: rawGpsProjection.x, y: rawGpsProjection.y },
          lok,
          affineInfo.matrix.metersPerMapUnit,
        );
        if (res.ok && res.distanceMeters !== null) {
          map.set(lok.id, res.distanceMeters);
        }
      }
    }
    return map;
  }, [affineInfo.matrix, gps.position, hasLiveGpsFix, locations, rawGpsProjection, walkGraph]);

  const visibleLocations = useMemo(() => {
    const list = rankedResults.map((r) => r.lokasi);
    if (sortNearestFnb && kategori === 'fnb' && distanceById.size > 0 && !debouncedQuery.trim()) {
      return [...list].sort((a, b) => {
        const da = distanceById.get(a.id) ?? Number.POSITIVE_INFINITY;
        const db = distanceById.get(b.id) ?? Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return a.nama.localeCompare(b.nama, 'id');
      });
    }
    return list;
  }, [debouncedQuery, distanceById, kategori, rankedResults, sortNearestFnb]);

  const favoriteLocations = useMemo(
    () => locations.filter((l) => favoriteIds.includes(l.id)),
    [locations, favoriteIds],
  );

  const selectedLokasi = useMemo(
    () => locations.find((item) => item.id === selectedLokasiId) ?? null,
    [locations, selectedLokasiId],
  );

  const routeTargetLokasi = useMemo(
    () => locations.find((item) => item.id === routeTargetId) ?? null,
    [locations, routeTargetId],
  );

  const verifiedCount = useMemo(
    () => locations.filter((l) => l.lat !== null && l.lng !== null && l.koordinatVerified).length,
    [locations],
  );

  const calibrationTarget = useMemo(
    () => locations.find((l) => l.id === calibrationTargetId) ?? locations[0] ?? null,
    [locations, calibrationTargetId],
  );

  useEffect(() => {
    if (!calibrationTarget) return;
    setEditNama(calibrationTarget.nama);
    setEditUnit(calibrationTarget.fakultasUnit ?? '');
    setEditKategori(calibrationTarget.kategori);
    setEditDeskripsi(calibrationTarget.deskripsi ?? '');
    setEditFoto(calibrationTarget.foto ?? '');
  }, [calibrationTarget]);

  // Kunci koordinat awal GPS saat memulai rute agar OSRM tidak terpanggil ulang tiap detik
  useEffect(() => {
    if (startSource?.type !== 'gps') {
      setFrozenGpsStart(null);
      return;
    }
    if (gps.position && (!frozenGpsStart || recalcTick > 0)) {
      setFrozenGpsStart({ lat: gps.position.lat, lng: gps.position.lng });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startSource?.type, recalcTick, gps.position !== null]);

  // Tentukan titik awal aktual dalam koordinat Peta Ilustrasi & Peta Nyata
  const resolvedStart = useMemo<{
    mapPoint: PolylinePoint | null;
    latLng: LatLngPoint | null;
    errorHint?: string;
  }>(() => {
    if (!startSource) {
      return { mapPoint: null, latLng: null };
    }
    if (startSource.type === 'gps') {
      const originLatLng =
        frozenGpsStart ??
        (gps.position ? { lat: gps.position.lat, lng: gps.position.lng } : null);
      if (!originLatLng || (!hasLiveGpsFix && !isLostSignal)) {
        return {
          mapPoint: null,
          latLng: null,
          errorHint: gps.errorMessage ?? 'Menunggu sinyal GPS...',
        };
      }
      const projected = affineInfo.matrix
        ? latLngToMapXY(originLatLng.lat, originLatLng.lng, affineInfo.matrix)
        : null;
      return {
        mapPoint: projected ? { x: projected.x, y: projected.y } : null,
        latLng: originLatLng,
        errorHint: !affineInfo.validation.valid
          ? 'Kalibrasi peta belum lengkap untuk memetakan posisi GPS ke Peta Ilustrasi'
          : undefined,
      };
    }
    if (startSource.type === 'substitute-halte') {
      const halte =
        locations.find((l) => l.id === 'halte-unj-9') ??
        locations.find((l) => l.id === 'fip') ??
        locations[0];
      return {
        mapPoint: halte ? { x: halte.mapX, y: halte.mapY } : null,
        latLng:
          halte && halte.lat !== null && halte.lng !== null
            ? { lat: halte.lat, lng: halte.lng }
            : null,
      };
    }
    if (startSource.type === 'manual-building') {
      const b = locations.find((l) => l.id === startSource.lokasiId);
      return {
        mapPoint: b ? { x: b.mapX, y: b.mapY } : null,
        latLng: b && b.lat !== null && b.lng !== null ? { lat: b.lat, lng: b.lng } : null,
      };
    }
    if (startSource.type === 'manual-tap') {
      return {
        mapPoint:
          typeof startSource.mapX === 'number' && typeof startSource.mapY === 'number'
            ? { x: startSource.mapX, y: startSource.mapY }
            : null,
        latLng:
          typeof startSource.lat === 'number' && typeof startSource.lng === 'number'
            ? { lat: startSource.lat, lng: startSource.lng }
            : null,
      };
    }
    return { mapPoint: null, latLng: null };
  }, [
    affineInfo.matrix,
    affineInfo.validation.valid,
    frozenGpsStart,
    gps.errorMessage,
    gps.position,
    hasLiveGpsFix,
    isLostSignal,
    locations,
    startSource,
  ]);

  // Hitung rute otomatis tiap kali target, startSource, mode peta, atau walkGraph berubah
  useEffect(() => {
    if (!routeTargetLokasi || !startSource) {
      setRouteResult(null);
      setIsComputingRoute(false);
      return;
    }

    let cancelled = false;

    if (mapMode === 'ilustrasi') {
      if (!resolvedStart.mapPoint) {
        setRouteResult({
          ok: false,
          points: [],
          latLngPoints: [],
          distanceMeters: null,
          distanceMapUnits: 0,
          estimatedSeconds: null,
          source: 'none',
          errorMessage:
            resolvedStart.errorHint ??
            'Titik awal belum tersedia di Peta Ilustrasi. Pilih gedung awal atau ketuk di peta.',
        });
        setIsComputingRoute(false);
        return;
      }

      const res = computeIllustratedRoute(
        walkGraph,
        resolvedStart.mapPoint,
        routeTargetLokasi,
        affineInfo.matrix?.metersPerMapUnit ?? null,
      );
      setRouteResult(res);
      setIsComputingRoute(false);
      return;
    }

    // Mode Peta Nyata
    if (routeTargetLokasi.lat === null || routeTargetLokasi.lng === null) {
      setRouteResult({
        ok: false,
        points: [],
        latLngPoints: [],
        distanceMeters: null,
        distanceMapUnits: 0,
        estimatedSeconds: null,
        source: 'none',
        errorMessage: 'Titik lokasi ini belum dikalibrasi',
      });
      setIsComputingRoute(false);
      return;
    }

    if (!resolvedStart.latLng) {
      setRouteResult({
        ok: false,
        points: [],
        latLngPoints: [],
        distanceMeters: null,
        distanceMapUnits: 0,
        estimatedSeconds: null,
        source: 'none',
        errorMessage:
          startSource.type === 'manual-building' || startSource.type === 'substitute-halte'
            ? 'Titik awal ini belum memiliki koordinat Peta Nyata yang terkalibrasi. Gunakan GPS, ketuk di Peta Nyata, atau pindah ke Peta Ilustrasi.'
            : 'Titik awal GPS belum tersedia.',
      });
      setIsComputingRoute(false);
      return;
    }

    setIsComputingRoute(true);
    fetchRealMapRoute(resolvedStart.latLng, routeTargetLokasi, walkGraph).then((res) => {
      if (!cancelled) {
        setRouteResult(res);
        setIsComputingRoute(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    affineInfo.matrix?.metersPerMapUnit,
    mapMode,
    resolvedStart,
    routeTargetLokasi,
    startSource,
    walkGraph,
  ]);

  // Trigger ketibaan (pose sorak 2 detik + getar ringan + buka Bubble Notes gedung tujuan)
  const triggerArrivalCelebration = useCallback(
    (
      target: Lokasi,
      lastPos: { x?: number; y?: number; lat?: number; lng?: number; facing?: 'left' | 'right' },
    ) => {
      cancelAnimationAndTimers();
      setIsPreviewing(false);
      setIsLiveGuiding(false);
      const msg = `Sudah sampai di ${target.nama}!`;
      setArrivedMessage(msg);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([140, 80, 140]);
        } catch {
          // Abaikan bila diblokir
        }
      }

      if (typeof lastPos.x === 'number' && typeof lastPos.y === 'number') {
        setIllustratedWalker({
          x: lastPos.x,
          y: lastPos.y,
          pose: 'sorak',
          facing: lastPos.facing ?? 'right',
          walkPhase: 0,
          speechText: msg,
        });
      }
      if (typeof lastPos.lat === 'number' && typeof lastPos.lng === 'number') {
        setRealWalker({
          lat: lastPos.lat,
          lng: lastPos.lng,
          pose: 'sorak',
          facing: lastPos.facing ?? 'right',
          speechText: msg,
        });
      }

      cheerTimerRef.current = window.setTimeout(() => {
        setIllustratedWalker(null);
        setRealWalker(null);
        onSelectLokasiId(target.id);
        onDetailOpenChange(true);
        setCameraFollowEnabled(false);
        gps.stopGps();
      }, 2000);
    },
    [cancelAnimationAndTimers, gps, onDetailOpenChange, onSelectLokasiId],
  );

  // Evaluasi keluar jalur (off-route > ambang 3x berturut-turut, jeda min 10 dtk, lewati saat sinyal lemah)
  useEffect(() => {
    if (
      !isLiveGuiding ||
      !routeResult?.ok ||
      !gps.position ||
      !routeTargetLokasi ||
      arrivedMessage ||
      startSource?.type !== 'gps'
    ) {
      return;
    }

    const res = evaluateOffRouteState({
      consecutiveCount: offRouteCountRef.current,
      distanceMeters: liveProgress.offRouteMeters,
      thresholdMeters: gps.campusConfig.offRouteThresholdMeters,
      isWeakSignal: gps.isWeakSignal || gps.status === 'lost',
      lastRecalcAtMs: lastRecalcAtRef.current,
      nowMs: Date.now(),
      debounceMs: 10000,
    });
    offRouteCountRef.current = res.nextCount;

    if (res.shouldRecalculate) {
      lastRecalcAtRef.current = Date.now();
      setFrozenGpsStart({ lat: gps.position.lat, lng: gps.position.lng });
      setRecalcTick((c) => c + 1);
      setToastMsg('Rute dihitung ulang');
    }
  }, [
    arrivedMessage,
    gps.campusConfig.offRouteThresholdMeters,
    gps.isWeakSignal,
    gps.position,
    gps.status,
    gps.updateCount,
    isLiveGuiding,
    liveProgress.offRouteMeters,
    routeResult?.ok,
    routeTargetLokasi,
    startSource?.type,
  ]);

  // Cek ketibaan saat mode Live GPS aktif (3 perbaikan posisi berturut-turut dalam radius adaptif)
  useEffect(() => {
    if (!isLiveGuiding || !routeTargetLokasi || arrivedMessage) return;

    if (hasLiveGpsFix && gps.position) {
      let distToTargetMeters: number | null = null;
      if (routeTargetLokasi.lat !== null && routeTargetLokasi.lng !== null) {
        distToTargetMeters = haversineDistanceMeters(
          gps.position.lat,
          gps.position.lng,
          routeTargetLokasi.lat,
          routeTargetLokasi.lng,
        );
      } else if (
        rawGpsProjection &&
        !rawGpsProjection.clamped &&
        affineInfo.matrix?.metersPerMapUnit
      ) {
        const endPt =
          routeResult?.ok && routeResult.points.length > 0
            ? routeResult.points[routeResult.points.length - 1]
            : { x: routeTargetLokasi.mapX, y: routeTargetLokasi.mapY };
        const distUnits = Math.hypot(rawGpsProjection.x - endPt.x, rawGpsProjection.y - endPt.y);
        distToTargetMeters = distUnits * affineInfo.matrix.metersPerMapUnit;
      }

      if (distToTargetMeters === null) return;

      const evalRes = evaluateArrivalState({
        consecutiveCount: arrivalCountRef.current,
        distanceToTargetMeters: distToTargetMeters,
        accuracyMeters: gps.position.accuracy,
        minArrivalMeters: gps.campusConfig.arrivalRadiusMeters,
      });
      arrivalCountRef.current = evalRes.nextCount;

      if (evalRes.arrived) {
        const endPt =
          routeResult?.ok && routeResult.points.length > 0
            ? routeResult.points[routeResult.points.length - 1]
            : { x: routeTargetLokasi.mapX, y: routeTargetLokasi.mapY };
        triggerArrivalCelebration(routeTargetLokasi, {
          lat: routeTargetLokasi.lat ?? gps.position.lat,
          lng: routeTargetLokasi.lng ?? gps.position.lng,
          x: endPt.x,
          y: endPt.y,
          facing: gps.facing,
        });
      }
    }
  }, [
    affineInfo.matrix?.metersPerMapUnit,
    arrivedMessage,
    gps.campusConfig.arrivalRadiusMeters,
    gps.facing,
    gps.position,
    gps.updateCount,
    hasLiveGpsFix,
    isLiveGuiding,
    rawGpsProjection,
    routeResult,
    routeTargetLokasi,
    triggerArrivalCelebration,
  ]);

  // Loop animasi Pratinjau Rute dengan requestAnimationFrame berbasis jarak
  useEffect(() => {
    if (!isPreviewing || !routeResult?.ok || !routeTargetLokasi) {
      return;
    }
    if (previewPaused) {
      if (previewRafRef.current !== null) {
        window.cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
      setIllustratedWalker((prev) => (prev ? { ...prev, pose: 'diam' } : prev));
      setRealWalker((prev) => (prev ? { ...prev, pose: 'diam' } : prev));
      return;
    }

    const totalLen =
      mapMode === 'ilustrasi'
        ? getPolylineLength(routeResult.points)
        : getLatLngPolylineMeters(routeResult.latLngPoints);

    if (totalLen <= 1) {
      return;
    }

    previewLastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - previewLastTimeRef.current) / 1000);
      previewLastTimeRef.current = now;

      const speed =
        mapMode === 'ilustrasi'
          ? ILLUSTRATED_WALK_UNITS_PER_SEC * previewSpeed
          : Math.max(12, totalLen / 10) * previewSpeed;

      previewDistRef.current = Math.min(totalLen, previewDistRef.current + speed * dtSec);
      previewPhaseRef.current = (previewPhaseRef.current + (dtSec * previewSpeed) / 0.6) % 1;

      if (mapMode === 'ilustrasi') {
        const sample = samplePolylineAtDistance(routeResult.points, previewDistRef.current);
        setIllustratedWalker({
          x: sample.x,
          y: sample.y,
          pose: 'jalan',
          facing: sample.facingLeft ? 'left' : 'right',
          walkPhase: previewPhaseRef.current,
        });
        if (previewDistRef.current >= totalLen) {
          triggerArrivalCelebration(routeTargetLokasi, {
            x: sample.x,
            y: sample.y,
            facing: sample.facingLeft ? 'left' : 'right',
          });
          return;
        }
      } else {
        const sample = sampleLatLngPolylineAtMeters(
          routeResult.latLngPoints,
          previewDistRef.current,
        );
        setRealWalker({
          lat: sample.lat,
          lng: sample.lng,
          pose: 'jalan',
          facing: sample.facingLeft ? 'left' : 'right',
        });
        if (previewDistRef.current >= totalLen) {
          triggerArrivalCelebration(routeTargetLokasi, {
            lat: sample.lat,
            lng: sample.lng,
            facing: sample.facingLeft ? 'left' : 'right',
          });
          return;
        }
      }

      previewRafRef.current = window.requestAnimationFrame(tick);
    };

    previewRafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (previewRafRef.current !== null) {
        window.cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
    };
  }, [
    isPreviewing,
    mapMode,
    previewPaused,
    previewSpeed,
    routeResult,
    routeTargetLokasi,
    triggerArrivalCelebration,
  ]);

  const handleOpenRouteForLokasi = (lokasi: Lokasi) => {
    cancelAnimationAndTimers();
    offRouteCountRef.current = 0;
    arrivalCountRef.current = 0;
    setArrivedMessage(null);
    setIllustratedWalker(null);
    setRealWalker(null);
    setIsPreviewing(false);
    setIsLiveGuiding(false);
    setRouteTargetId(lokasi.id);
    setTapPickMode(false);
    if (hasLiveGpsFix && gps.position) {
      setFrozenGpsStart({ lat: gps.position.lat, lng: gps.position.lng });
      setStartSource({ type: 'gps' });
    } else {
      setStartSource(null);
      if (gps.status === 'idle') {
        gps.requestStartGps();
      }
    }
  };

  const handleStartPreview = () => {
    if (!routeResult?.ok || !routeTargetLokasi) return;
    cancelAnimationAndTimers();
    setArrivedMessage(null);
    setIsLiveGuiding(false);
    previewDistRef.current = 0;
    previewPhaseRef.current = 0;
    setPreviewPaused(false);
    setIsPreviewing(true);
    setCameraFollowEnabled(gps.settings.followCamera);
  };

  const handleRestartPreview = () => {
    previewDistRef.current = 0;
    previewPhaseRef.current = 0;
    setArrivedMessage(null);
    setPreviewPaused(false);
    setIsPreviewing(true);
    setCameraFollowEnabled(gps.settings.followCamera);
  };

  const handleStartLiveGuidance = () => {
    if (!hasLiveGpsFix) {
      gps.requestStartGps();
      return;
    }
    offRouteCountRef.current = 0;
    arrivalCountRef.current = 0;
    setIsPreviewing(false);
    setArrivedMessage(null);
    setIllustratedWalker(null);
    setRealWalker(null);
    setIsLiveGuiding(true);
    setCameraFollowEnabled(gps.settings.followCamera);
  };

  const handleMapMarkerClick = (lokasi: Lokasi) => {
    if (calibrationActive) {
      setCalibrationTargetId(lokasi.id);
      onSelectLokasiId(lokasi.id);
      return;
    }
    if (selectedLokasiId === lokasi.id) {
      onDetailOpenChange(true);
    } else {
      onSelectLokasiId(lokasi.id);
      onDetailOpenChange(false);
    }
  };

  const handlePickFromListOrSearch = (lokasi: Lokasi, savedTerm?: string) => {
    if (savedTerm && savedTerm.trim().length > 0) {
      onRecordRecentSearch(savedTerm.trim());
    }
    if (calibrationActive) {
      setCalibrationTargetId(lokasi.id);
      onSelectLokasiId(lokasi.id);
      return;
    }
    onSelectLokasiId(lokasi.id);
    onDetailOpenChange(true);
  };

  const handleRealMapCalibrationPick = async (lat: number, lng: number) => {
    if (!calibrationTarget) return;
    setUndoSnapshot({
      lokasiId: calibrationTarget.id,
      lat: calibrationTarget.lat,
      lng: calibrationTarget.lng,
      koordinatVerified: calibrationTarget.koordinatVerified,
      mapX: calibrationTarget.mapX,
      mapY: calibrationTarget.mapY,
    });
    try {
      const { point, synced } = await saveCalibratedLocation(calibrationTarget.id, lat, lng, {
        koordinatVerified: true,
      });
      onCalibrateLocation(calibrationTarget.id, point);
      setToastMsg(
        `${calibrationTarget.nama}: ${point.lat?.toFixed(6)}, ${point.lng?.toFixed(6)}${
          synced ? ' · tersinkron' : ' · lokal'
        }`,
      );
    } catch {
      setToastMsg('Gagal menyinkronkan kalibrasi ke Firestore. Pastikan masuk sebagai Admin.');
    }
  };

  const handleIllustrationCalibration = async (
    lokasiId: string,
    mapX: number,
    mapY: number,
    xPercent?: number,
    yPercent?: number,
  ) => {
    const lok = locations.find((l) => l.id === lokasiId);
    if (!lok) return;
    setUndoSnapshot({
      lokasiId: lok.id,
      lat: lok.lat,
      lng: lok.lng,
      koordinatVerified: lok.koordinatVerified,
      mapX: lok.mapX,
      mapY: lok.mapY,
      xPercent: lok.xPercent,
      yPercent: lok.yPercent,
    });
    try {
      const { point } = await saveCalibratedLocation(lok.id, lok.lat, lok.lng, {
        koordinatVerified: lok.koordinatVerified,
        mapX,
        mapY,
        xPercent,
        yPercent,
      });
      onCalibrateLocation(lok.id, point);
      setToastMsg(
        `${lok.nama} dipindahkan ke (${typeof xPercent === 'number' ? `${xPercent}%` : mapX}, ${
          typeof yPercent === 'number' ? `${yPercent}%` : mapY
        })`,
      );
    } catch {
      setToastMsg('Gagal menyinkronkan posisi ke Firestore. Pastikan masuk sebagai Admin.');
    }
  };

  const handleSaveCalibrationMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calibrationTarget) return;
    setSavingMeta(true);
    try {
      const { point, synced } = await saveCalibratedLocation(
        calibrationTarget.id,
        calibrationTarget.lat,
        calibrationTarget.lng,
        {
          koordinatVerified: calibrationTarget.koordinatVerified,
          mapX: calibrationTarget.mapX,
          mapY: calibrationTarget.mapY,
          xPercent: calibrationTarget.xPercent,
          yPercent: calibrationTarget.yPercent,
          nama: editNama.trim() || calibrationTarget.nama,
          fakultasUnit: editUnit.trim() || null,
          kategori: editKategori,
          deskripsi: editDeskripsi.trim() || null,
          foto: editFoto.trim() || null,
        },
      );
      onCalibrateLocation(calibrationTarget.id, point);
      setToastMsg(
        `Info ${point.nama ?? calibrationTarget.nama} diperbarui${
          synced ? ' · tersinkron ke database' : ' · tersimpan lokal'
        }`,
      );
    } catch {
      setToastMsg('Gagal menyimpan info gedung ke Firestore. Pastikan masuk sebagai Admin.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleUndoCalibration = async () => {
    if (!undoSnapshot) return;
    try {
      const { point } = await saveCalibratedLocation(
        undoSnapshot.lokasiId,
        undoSnapshot.lat,
        undoSnapshot.lng,
        {
          koordinatVerified: undoSnapshot.koordinatVerified,
          mapX: undoSnapshot.mapX,
          mapY: undoSnapshot.mapY,
          xPercent: undoSnapshot.xPercent,
          yPercent: undoSnapshot.yPercent,
        },
      );
      onCalibrateLocation(undoSnapshot.lokasiId, point);
      setUndoSnapshot(null);
      setToastMsg('Perubahan kalibrasi terakhir dibatalkan');
    } catch {
      setToastMsg('Gagal membatalkan kalibrasi di Firestore.');
    }
  };

  const handleExportLocationsJson = () => {
    const blob = new Blob([JSON.stringify(locations, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'locations.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToastMsg('locations.json berhasil diekspor');
  };

  const handleImportLocationsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const { count, synced } = await onImportLocationsJson(parsed);
      if (count === 0) {
        setToastMsg('Format JSON tidak memiliki lokasi yang valid');
      } else {
        setToastMsg(
          `${count} lokasi berhasil diimpor${synced ? ' · tersinkron' : ' · tersimpan lokal'}`,
        );
      }
    } catch {
      setToastMsg('File JSON gagal dibaca');
    }
  };

  // Handler Edit Jalur (WalkGraph) Admin
  const graphValidation = useMemo(() => validateWalkGraph(walkGraph), [walkGraph]);

  const handleGraphAddNode = async (x: number, y: number) => {
    const newId = `n-custom-${Date.now().toString(36)}`;
    const nextNodes = [
      ...walkGraph.nodes,
      { id: newId, x, y, mapX: x, mapY: y, lat: null, lng: null },
    ];
    const nextEdges = selectedGraphNodeId
      ? [...walkGraph.edges, { from: selectedGraphNodeId, to: newId, jarakMeter: null }]
      : walkGraph.edges;
    const nextGraph: WalkGraph = { nodes: nextNodes, edges: nextEdges };
    try {
      await onUpdateWalkGraph(nextGraph);
      setSelectedGraphNodeId(newId);
      setToastMsg(`Simpul baru ditambahkan di (${x}, ${y})`);
    } catch {
      setToastMsg('Gagal menyinkronkan graf jalur ke Firestore. Pastikan masuk sebagai Admin.');
    }
  };

  const handleGraphMoveNode = async (id: string, x: number, y: number) => {
    const nextGraph: WalkGraph = {
      ...walkGraph,
      nodes: walkGraph.nodes.map((n) => (n.id === id ? { ...n, x, y, mapX: x, mapY: y } : n)),
    };
    try {
      await onUpdateWalkGraph(nextGraph);
    } catch {
      setToastMsg('Gagal memindahkan simpul di Firestore.');
    }
  };

  const handleGraphToggleEdge = async (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const exists = walkGraph.edges.some(
      (e) => (e.from === fromId && e.to === toId) || (e.from === toId && e.to === fromId),
    );
    const nextEdges = exists
      ? walkGraph.edges.filter(
          (e) => !((e.from === fromId && e.to === toId) || (e.from === toId && e.to === fromId)),
        )
      : [...walkGraph.edges, { from: fromId, to: toId, jarakMeter: null }];
    try {
      await onUpdateWalkGraph({ ...walkGraph, edges: nextEdges });
      setToastMsg(exists ? 'Sisi jalur dihapus' : 'Sisi jalur ditambahkan');
    } catch {
      setToastMsg('Gagal memperbarui sisi jalur di Firestore.');
    }
  };

  const handleGraphDeleteSelectedNode = async () => {
    if (!selectedGraphNodeId) return;
    const nextGraph: WalkGraph = {
      nodes: walkGraph.nodes.filter((n) => n.id !== selectedGraphNodeId),
      edges: walkGraph.edges.filter(
        (e) => e.from !== selectedGraphNodeId && e.to !== selectedGraphNodeId,
      ),
    };
    try {
      await onUpdateWalkGraph(nextGraph);
      setSelectedGraphNodeId(null);
      setToastMsg('Simpul dan sisi terhubung dihapus');
    } catch {
      setToastMsg('Gagal menghapus simpul di Firestore.');
    }
  };

  const handleExportWalkGraphJson = () => {
    const blob = new Blob([JSON.stringify(walkGraph, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'walkGraph.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToastMsg('walkGraph.json berhasil diekspor');
  };

  const handleImportWalkGraphFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = sanitizeWalkGraph(JSON.parse(await file.text()));
      if (!parsed || parsed.nodes.length === 0) {
        setToastMsg('Format JSON graf jalur tidak valid');
        return;
      }
      const { synced } = await onUpdateWalkGraph(parsed);
      setSelectedGraphNodeId(null);
      setToastMsg(
        `Graf ${parsed.nodes.length} simpul diimpor${synced ? ' · tersinkron' : ' · lokal'}`,
      );
    } catch {
      setToastMsg('File JSON graf gagal dibaca');
    }
  };

  const hideBubbleDuringNavigation = Boolean(isPreviewing || isLiveGuiding);
  const statusChip = getGpsStatusChipMeta(gps.status, gps.isWeakSignal);
  const effectiveTapPick = tapPickMode || simulatePickMode;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Kembali ke Beranda"
              className="unj-btn min-h-[44px] min-w-[44px] w-11 h-11 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
            </button>
          )}
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Peta Kampus UNJ
            </h1>
            {kampus === 'A' && (
              <p className="text-[13px] font-semibold text-[var(--text-secondary)] tabular-nums">
                Menampilkan {visibleLocations.length} dari {locations.length} lokasi Kampus A
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {kampus === 'A' && (
            <>
              <span
                aria-label={`Status GPS: ${statusChip.label}`}
                className={`px-3 py-1.5 rounded-full text-[13px] font-bold whitespace-nowrap ${statusChip.className}`}
              >
                GPS: {statusChip.label}
              </span>

              <button
                type="button"
                onClick={() => onMapModeChange(mapMode === 'ilustrasi' ? 'nyata' : 'ilustrasi')}
                aria-label="Ganti lapisan peta"
                className="unj-btn min-h-[44px] min-w-[44px] px-3.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Layers className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
                <span className="hidden sm:inline">
                  {mapMode === 'ilustrasi' ? 'Ilustrasi' : 'Nyata'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (
                    gps.status === 'active' ||
                    gps.status === 'weak' ||
                    gps.status === 'lost' ||
                    gps.status === 'out-of-campus' ||
                    gps.status === 'simulating'
                  ) {
                    gps.stopGps();
                    setToastMsg('Pemantauan GPS dihentikan');
                  } else {
                    gps.requestStartGps();
                  }
                }}
                className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  hasLiveGpsFix
                    ? 'unj-btn bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                    : gps.status === 'out-of-campus'
                      ? 'unj-btn bg-[var(--kuning)] text-[#0A331A]'
                      : 'unj-btn-primary bg-[var(--teal)] text-[var(--text-on-teal)]'
                }`}
              >
                <Crosshair className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>
                  {gps.isSimulating
                    ? 'Matikan Simulasi'
                    : hasLiveGpsFix || gps.status === 'lost'
                      ? 'GPS Aktif'
                      : gps.status === 'requesting'
                        ? 'Mencari GPS...'
                        : 'Lokasi Saya'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {simulatePickMode && (
        <div className="unj-card rounded-2xl bg-[var(--kuning)] px-4 py-2.5 flex items-center justify-between gap-2 text-[13px] font-bold text-[#0A331A]">
          <span>Mode pilih simulasi aktif: ketuk titik di peta untuk menempatkan posisi uji.</span>
          {onFinishSimulatePick && (
            <button
              type="button"
              onClick={onFinishSimulatePick}
              className="unj-btn min-h-[36px] px-3 rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-bold shrink-0"
            >
              Batal
            </button>
          )}
        </div>
      )}

      {/* Baris chip kampus horizontal */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5"
        role="tablist"
        aria-label="Pilih kampus UNJ"
      >
        {KAMPUS_TABS.map((item) => {
          const active = kampus === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setKampus(item.id)}
              className={`unj-btn min-h-[42px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[var(--kuning)] text-[#0A331A]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {kampus !== 'A' ? (
        <EmptyState
          companion={profile.companion}
          outfit={profile.outfit}
          judul={`Kampus ${kampus} Segera Hadir!`}
          pesan={`Saat ini panduan lokasi baru tersedia untuk Kampus A (Rawamangun). Data Kampus ${kampus} akan segera menyusul!`}
          aksiLabel="Kembali ke Kampus A"
          onAksi={() => setKampus('A')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-7">
              <SearchBar
                value={query}
                onChange={onQueryChange}
                locations={locations}
                companion={profile.companion}
                outfit={profile.outfit}
                accentColor={profile.accentColor}
                kategoriFilter={kategori}
                subKategoriFilter={subKategori}
                noteKategoriFilter={noteKategori}
                recentSearches={recentSearches}
                favorites={favoriteLocations}
                onSelectLokasi={handlePickFromListOrSearch}
                onSelectRecentTerm={(term) => onQueryChange(term)}
                onOpenKomaSanSuggestion={() => onOpenKomaSanSuggestion()}
                onSubmitQuery={(q) => {
                  if (q) onRecordRecentSearch(q);
                }}
                integratedSubmit
              />
            </div>

            {/* Saklar 2 mode peta */}
            <div
              className="lg:col-span-5 grid grid-cols-2 gap-1.5 p-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-soft)]"
              role="group"
              aria-label="Mode tampilan peta"
            >
              {(
                [
                  { id: 'ilustrasi', label: 'Peta Ilustrasi', icon: MapIcon },
                  { id: 'nyata', label: 'Peta Nyata', icon: MapPin },
                ] as const
              ).map((modeItem) => {
                const active = mapMode === modeItem.id;
                const Icon = modeItem.icon;
                return (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => onMapModeChange(modeItem.id)}
                    aria-pressed={active}
                    className={`min-h-[42px] px-3 rounded-full text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--teal)] text-[var(--text-on-teal)] shadow-[var(--shadow-soft)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                    <span>{modeItem.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Kategori & Cepat Fasilitas Dalam Gedung */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {KATEGORI_TABS.map((tab) => {
                const active = kategori === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onKategoriChange(tab.id)}
                    aria-pressed={active}
                    className={`unj-btn min-h-[42px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {onNoteKategoriChange && (
              <div
                className="flex items-center gap-2 overflow-x-auto pb-0.5"
                role="group"
                aria-label="Filter fasilitas di dalam gedung"
              >
                {FACILITY_QUICK_CHIPS.map((chip) => {
                  const Icon = chip.icon;
                  const active = noteKategori === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => onNoteKategoriChange(active ? 'semua' : chip.id)}
                      aria-pressed={active}
                      className={`unj-btn min-h-[40px] px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--kuning)] text-[#0A331A]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sub-chip Fasilitas */}
          {kategori === 'fasilitas' && fasilitasSubChips.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSubKategori('semua')}
                aria-pressed={subKategori === 'semua'}
                className={`unj-btn min-h-[40px] px-3.5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 ${
                  subKategori === 'semua'
                    ? 'bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                Semua Fasilitas
              </button>
              {fasilitasSubChips.map((sub) => {
                const active = subKategori === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubKategori(sub)}
                    aria-pressed={active}
                    className={`unj-btn min-h-[40px] px-3.5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          )}

          {/* Panel Mode Admin "Kalibrasi" & "Edit Jalur" */}
          {adminUnlocked && (
            <section
              aria-label="Mode Admin Kalibrasi dan Edit Jalur"
              className="unj-card rounded-2xl bg-[var(--bg-surface)] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[var(--text-primary)]">
                    <ShieldCheck className="w-5 h-5 text-[var(--text-merah)]" strokeWidth={2.25} aria-hidden="true" />
                    <span>Admin Peta &amp; Jalur</span>
                  </div>
                  <p className="text-[13px] font-bold text-[var(--text-secondary)] tabular-nums">
                    {verifiedCount}/{locations.length} terverifikasi · {walkGraph.nodes.length}{' '}
                    simpul jalur
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCalibrationActive((prev) => !prev);
                      setEditGraphActive(false);
                    }}
                    aria-pressed={calibrationActive}
                    className={`unj-btn min-h-[40px] px-3.5 rounded-full text-[13px] font-bold ${
                      calibrationActive
                        ? 'bg-[var(--merah)] text-[var(--text-on-merah)]'
                        : 'bg-[var(--kuning)] text-[#0A331A]'
                    }`}
                  >
                    {calibrationActive ? 'Matikan Kalibrasi' : 'Kalibrasi Titik'}
                  </button>

                  {mapMode === 'ilustrasi' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditGraphActive((prev) => !prev);
                        setCalibrationActive(false);
                        setSelectedGraphNodeId(null);
                      }}
                      aria-pressed={editGraphActive}
                      className={`unj-btn min-h-[40px] px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 ${
                        editGraphActive
                          ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                      }`}
                    >
                      <GitBranch className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>{editGraphActive ? 'Selesai Edit Jalur' : 'Edit Jalur'}</span>
                    </button>
                  )}
                </div>
              </div>

              {calibrationActive && (
                <div className="space-y-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
                  {mapMode === 'nyata' ? (
                    <>
                      <label
                        htmlFor="map-calibration-target"
                        className="block text-[13px] font-bold text-[var(--text-primary)]"
                      >
                        Pilih lokasi, lalu ketuk peta atau seret penanda:
                      </label>
                      <select
                        id="map-calibration-target"
                        value={calibrationTarget?.id ?? ''}
                        onChange={(e) => {
                          setCalibrationTargetId(e.target.value);
                          onSelectLokasiId(e.target.value);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-semibold text-[var(--text-primary)]"
                      >
                        {locations.map((lok) => {
                          const ok = lok.lat !== null && lok.lng !== null && lok.koordinatVerified;
                          return (
                            <option key={lok.id} value={lok.id}>
                              {lok.nama} {ok ? '(terverifikasi)' : '(belum)'}
                            </option>
                          );
                        })}
                      </select>
                      {calibrationTarget && (
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                          Koordinat:{' '}
                          {calibrationTarget.lat !== null && calibrationTarget.lng !== null
                            ? `${calibrationTarget.lat.toFixed(6)}, ${calibrationTarget.lng.toFixed(6)}`
                            : 'Belum diatur'}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                          Seret pin di denah untuk ubah posisi relatif (%)
                          {calibrationTarget
                            ? ` · ${calibrationTarget.nama} (${
                                typeof calibrationTarget.xPercent === 'number'
                                  ? `${calibrationTarget.xPercent}%, ${calibrationTarget.yPercent}%`
                                  : `${calibrationTarget.mapX}, ${calibrationTarget.mapY}`
                              })`
                            : ''}
                        </span>
                        <label className="inline-flex items-center gap-2 text-[13px] font-bold text-[var(--text-primary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={snapToGrid}
                            onChange={(e) => setSnapToGrid(e.target.checked)}
                            className="w-4 h-4 accent-[var(--teal)]"
                          />
                          <span>Snap grid halus</span>
                        </label>
                      </div>

                      {calibrationTarget && (
                        <form
                          onSubmit={handleSaveCalibrationMetadata}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                        >
                          <div>
                            <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                              Pilih Gedung
                            </label>
                            <select
                              value={calibrationTarget.id}
                              onChange={(e) => {
                                setCalibrationTargetId(e.target.value);
                                onSelectLokasiId(e.target.value);
                              }}
                              className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
                            >
                              {locations.map((lok) => (
                                <option key={lok.id} value={lok.id}>
                                  {lok.nama}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                              Kategori
                            </label>
                            <select
                              value={editKategori}
                              onChange={(e) => setEditKategori(e.target.value as Kategori)}
                              className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
                            >
                              <option value="gedung">Gedung &amp; Fakultas</option>
                              <option value="fnb">Kantin &amp; Kafe</option>
                              <option value="fasilitas">Fasilitas</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                              Nama Gedung
                            </label>
                            <input
                              type="text"
                              value={editNama}
                              onChange={(e) => setEditNama(e.target.value)}
                              maxLength={120}
                              className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                            />
                          </div>

                          <div>
                            <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                              Fakultas atau Unit
                            </label>
                            <input
                              type="text"
                              value={editUnit}
                              onChange={(e) => setEditUnit(e.target.value)}
                              maxLength={140}
                              placeholder="Mis. Fakultas Teknik"
                              className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                              Deskripsi Singkat
                            </label>
                            <input
                              type="text"
                              value={editDeskripsi}
                              onChange={(e) => setEditDeskripsi(e.target.value)}
                              maxLength={500}
                              className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                            />
                          </div>

                          <div className="sm:col-span-2 flex flex-wrap items-end gap-2">
                            <div className="flex-1 min-w-[200px]">
                              <label className="block text-[12px] font-bold text-[var(--text-secondary)] mb-1">
                                URL Foto Gedung (opsional)
                              </label>
                              <input
                                type="text"
                                value={editFoto}
                                onChange={(e) => setEditFoto(e.target.value)}
                                maxLength={600}
                                placeholder="https://..."
                                className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={savingMeta}
                              className="unj-btn-primary min-h-[38px] px-4 rounded-xl bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold disabled:opacity-60"
                            >
                              {savingMeta ? 'Menyimpan...' : 'Simpan Info Gedung'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {undoSnapshot && (
                      <button
                        type="button"
                        onClick={handleUndoCalibration}
                        className="unj-btn min-h-[40px] px-3.5 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                        <span>Batalkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportLocationsJson}
                      className="unj-btn min-h-[40px] px-3.5 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Ekspor JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="unj-btn min-h-[40px] px-3.5 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Impor JSON</span>
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportLocationsFile}
                      className="hidden"
                      aria-label="Impor file JSON lokasi"
                    />
                  </div>
                </div>
              )}

              {editGraphActive && mapMode === 'ilustrasi' && (
                <div className="space-y-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
                  <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-snug">
                    Ketuk jalan untuk tambah simpul, seret simpul untuk geser, atau ketuk dua
                    simpul berurutan untuk pasang/hapus jalur penghubung.
                  </p>

                  {!graphValidation.valid && (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--merah)] px-3 py-2 text-[13px] font-bold text-[var(--text-on-merah)]">
                      Peringatan graf: {graphValidation.isolatedNodeIds.length} simpul terisolasi
                      (belum tersambung ke jalan).
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedGraphNodeId && (
                      <button
                        type="button"
                        onClick={handleGraphDeleteSelectedNode}
                        className="unj-btn min-h-[40px] px-3 rounded-xl bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                        <span>Hapus Simpul ({selectedGraphNodeId})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportWalkGraphJson}
                      className="unj-btn min-h-[40px] px-3 rounded-xl bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Ekspor walkGraph.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importGraphInputRef.current?.click()}
                      className="unj-btn min-h-[40px] px-3 rounded-xl bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Impor walkGraph.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onUpdateWalkGraph(INITIAL_WALK_GRAPH);
                          setSelectedGraphNodeId(null);
                          setToastMsg('Graf jalur dikembalikan ke bawaan');
                        } catch {
                          setToastMsg('Gagal menyinkronkan graf bawaan ke Firestore.');
                        }
                      }}
                      className="unj-btn min-h-[40px] px-3 rounded-xl bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Reset Graf</span>
                    </button>
                    <input
                      ref={importGraphInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportWalkGraphFile}
                      className="hidden"
                      aria-label="Impor file JSON graf jalur"
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Kolom Kiri (Desktop): Peta, Panel Rute, & Legenda */}
            <div className="lg:col-span-7 space-y-3">
              {/* Area Peta (~60% tinggi layar) */}
              {mapMode === 'ilustrasi' ? (
                <IllustratedMap
                  allLocations={locations}
                  visibleLocations={visibleLocations}
                  selectedLokasiId={
                    calibrationActive ? calibrationTarget?.id ?? null : selectedLokasiId
                  }
                  onSelectLokasi={handleMapMarkerClick}
                  onOpenDetail={() => onDetailOpenChange(true)}
                  onOpenKomaSan={(lok) => onSuggestFacilityInfo(lok, 'saran')}
                  onClearSelection={() => onSelectLokasiId(null)}
                  companion={profile.companion}
                  outfit={profile.outfit}
                  hairVariant={profile.hairVariant ?? 1}
                  accentColor={profile.accentColor}
                  almetPreset={profile.almetPreset}
                  almetOpenMode={profile.almetOpenMode}
                  hasLanyard={profile.hasLanyard}
                  calibrationMode={calibrationActive}
                  snapToGrid={snapToGrid}
                  onCalibrateIllustration={handleIllustrationCalibration}
                  routePoints={routeResult?.ok ? routeResult.points : null}
                  routeStartPoint={resolvedStart.mapPoint}
                  routeTargetLokasi={routeTargetLokasi}
                  walkerState={illustratedWalker}
                  gpsActiveOnMap={showGpsMarkerOnMap}
                  gpsAffineValid={affineInfo.validation.valid}
                  gpsProjection={displayedGpsProjection}
                  gpsAccuracyMeters={displayedGpsPosition?.accuracy ?? null}
                  metersPerMapUnit={affineInfo.matrix?.metersPerMapUnit ?? null}
                  isWeakSignal={gps.isWeakSignal}
                  isLostSignal={isLostSignal}
                  gpsMoving={gps.isMoving}
                  gpsFacing={gps.facing}
                  showAccuracyCircle={gps.settings.showAccuracyCircle}
                  tapPickMode={effectiveTapPick}
                  simulatePickMode={simulatePickMode}
                  onTapPickMapPoint={(x, y) => {
                    if (simulatePickMode) {
                      if (affineInfo.matrix) {
                        const geo = mapXYToLatLng(x, y, affineInfo.matrix);
                        if (geo) {
                          gps.startSimulatedPoint(geo.lat, geo.lng, 8);
                          onFinishSimulatePick?.();
                          setToastMsg('Titik simulasi GPS ditempatkan');
                          return;
                        }
                      }
                      onMapModeChange('nyata');
                      setToastMsg('Kalibrasi Peta Ilustrasi belum cukup — ketuk titik di Peta Nyata');
                      return;
                    }
                    setStartSource({ type: 'manual-tap', mapX: x, mapY: y });
                    setTapPickMode(false);
                    setToastMsg(`Titik awal diatur pada (${x}, ${y})`);
                  }}
                  cameraFollowEnabled={cameraFollowEnabled}
                  onCameraFollowBreak={() => setCameraFollowEnabled(false)}
                  onEnableCameraFollow={() => setCameraFollowEnabled(true)}
                  reducedMotion={reducedMotion}
                  hideBubbleSpeech={hideBubbleDuringNavigation}
                  editGraphMode={editGraphActive}
                  walkGraph={walkGraph}
                  selectedGraphNodeId={selectedGraphNodeId}
                  onGraphAddNode={handleGraphAddNode}
                  onGraphMoveNode={handleGraphMoveNode}
                  onGraphSelectNode={setSelectedGraphNodeId}
                  onGraphToggleEdge={handleGraphToggleEdge}
                />
              ) : (
                <RealMap
                  allLocations={locations}
                  visibleLocations={visibleLocations}
                  selectedLokasiId={
                    calibrationActive ? calibrationTarget?.id ?? null : selectedLokasiId
                  }
                  onSelectLokasi={handleMapMarkerClick}
                  onOpenDetail={() => onDetailOpenChange(true)}
                  onOpenKomaSan={(lok) => onSuggestFacilityInfo(lok, 'saran')}
                  onClearSelection={() => onSelectLokasiId(null)}
                  companion={profile.companion}
                  outfit={profile.outfit}
                  hairVariant={profile.hairVariant ?? 1}
                  accentColor={profile.accentColor}
                  almetPreset={profile.almetPreset}
                  almetOpenMode={profile.almetOpenMode}
                  hasLanyard={profile.hasLanyard}
                  isActive={isActiveTab && mapMode === 'nyata'}
                  calibrationMode={calibrationActive}
                  onCalibrationPick={handleRealMapCalibrationPick}
                  gpsPosition={showGpsMarkerOnMap ? displayedGpsPosition : null}
                  isWeakSignal={gps.isWeakSignal}
                  isLostSignal={isLostSignal}
                  showAccuracyCircle={gps.settings.showAccuracyCircle}
                  gpsMoving={gps.isMoving}
                  gpsFacing={gps.facing}
                  routeLatLngPoints={routeResult?.ok ? routeResult.latLngPoints : null}
                  routeStartLatLng={resolvedStart.latLng}
                  routeTargetLokasi={routeTargetLokasi}
                  walkerState={realWalker}
                  tapPickMode={effectiveTapPick}
                  simulatePickMode={simulatePickMode}
                  onTapPickLatLng={(lat, lng) => {
                    if (simulatePickMode) {
                      gps.startSimulatedPoint(lat, lng, 8);
                      onFinishSimulatePick?.();
                      setToastMsg('Titik simulasi GPS ditempatkan');
                      return;
                    }
                    setStartSource({ type: 'manual-tap', lat, lng });
                    setTapPickMode(false);
                    setToastMsg('Titik awal dipilih dari Peta Nyata');
                  }}
                  cameraFollowEnabled={cameraFollowEnabled}
                  onCameraFollowBreak={() => setCameraFollowEnabled(false)}
                  onEnableCameraFollow={() => setCameraFollowEnabled(true)}
                  reducedMotion={reducedMotion}
                  hideBubbleSpeech={hideBubbleDuringNavigation}
                />
              )}

              {/* Panel Rute di bawah peta saat "Antar Aku ke Sini" aktif */}
              {routeTargetLokasi && (
                <RoutePanel
                  targetLokasi={routeTargetLokasi}
                  allLocations={locations}
                  mapMode={mapMode}
                  gpsStatus={gps.status}
                  gpsDistanceFromCampus={gps.distanceFromCampusMeters}
                  gpsErrorMessage={gps.errorMessage}
                  isWeakSignal={gps.isWeakSignal}
                  distanceUnit={gps.settings.distanceUnit}
                  remainingDistanceMeters={liveProgress.remainingMeters}
                  remainingSeconds={liveProgress.remainingSeconds}
                  startSource={startSource}
                  tapPickMode={tapPickMode}
                  routeResult={routeResult}
                  isComputingRoute={isComputingRoute}
                  isLiveGuiding={isLiveGuiding}
                  isPreviewing={isPreviewing}
                  previewPaused={previewPaused}
                  previewSpeed={previewSpeed}
                  arrivedMessage={arrivedMessage}
                  onRequestGps={gps.requestStartGps}
                  onUseSubstituteHalte={() => {
                    setStartSource({ type: 'substitute-halte' });
                    setToastMsg('Titik awal pengganti: Gerbang Rawamangun (FIP)');
                  }}
                  onSelectManualBuilding={(lokasiId) => {
                    setStartSource({ type: 'manual-building', lokasiId });
                  }}
                  onToggleTapPickMode={() => setTapPickMode((prev) => !prev)}
                  onStartLiveGuidance={handleStartLiveGuidance}
                  onStartPreview={handleStartPreview}
                  onTogglePreviewPause={() => setPreviewPaused((prev) => !prev)}
                  onRestartPreview={handleRestartPreview}
                  onChangePreviewSpeed={setPreviewSpeed}
                  onSwitchToRealMap={() => onMapModeChange('nyata')}
                  onFinishRoute={handleFinishRoute}
                />
              )}

              {/* Legenda kecil yang bisa dilipat */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[var(--shadow-soft)]">
                <button
                  type="button"
                  onClick={() => setLegendOpen((prev) => !prev)}
                  aria-expanded={legendOpen}
                  className="w-full min-h-[36px] flex items-center justify-between text-[13px] font-bold text-[var(--text-secondary)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
                    <span>Legenda Penanda Peta</span>
                  </span>
                  {legendOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {legendOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 mt-2 border-t border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3.5 h-3.5 rounded-full bg-[var(--teal)] border border-[var(--border-subtle)]" aria-hidden="true" />
                          Gedung &amp; Fakultas
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3.5 h-3.5 rounded-full bg-[var(--kuning)] border border-[var(--border-subtle)]" aria-hidden="true" />
                          Kantin &amp; Kafe
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3.5 h-3.5 rounded-full bg-[var(--hijau)] border border-[var(--border-subtle)]" aria-hidden="true" />
                          Fasilitas
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3.5 h-3.5 rounded-full bg-[var(--merah)] border border-[var(--border-subtle)]" aria-hidden="true" />
                          Terpilih
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-4 h-1.5 rounded-full bg-[var(--merah)]" aria-hidden="true" />
                          Rute Jalan
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-dashed border-[var(--border-card)]"
                            aria-hidden="true"
                          />
                          Posisi perkiraan
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Kolom Kanan (Desktop): Kartu Terpilih & Daftar Lokasi */}
            <div className="lg:col-span-5 space-y-3">
              {/* Kartu Lokasi Terpilih */}
              <AnimatePresence mode="wait">
                {selectedLokasi && !routeTargetLokasi && (
                  <motion.section
                    key={selectedLokasi.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.18 }}
                    aria-label="Kartu lokasi terpilih"
                    className="unj-card rounded-3xl bg-[var(--bg-surface)] p-4 space-y-3"
                  >
                    {selectedLokasi.foto && selectedLokasi.foto.trim().length > 0 && (
                      <img
                        src={selectedLokasi.foto.trim()}
                        alt={`Foto ${selectedLokasi.nama}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-36 object-cover rounded-2xl border border-[var(--border-subtle)]"
                      />
                    )}

                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: getMarkerColor(selectedLokasi.kategori, false),
                          color: selectedLokasi.kategori === 'fnb' ? '#0A331A' : '#FFFDF8',
                        }}
                      >
                        <KategoriIcon kategori={selectedLokasi.kategori} />
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-display text-base font-bold text-[var(--text-primary)] leading-snug truncate">
                          {selectedLokasi.nama}
                        </div>

                        {selectedLokasi.fakultasUnit && (
                          <div className="text-[13px] font-bold text-[var(--teal)] truncate">
                            {selectedLokasi.fakultasUnit}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                          <span className="font-semibold">
                            {KATEGORI_LABEL_MAP[selectedLokasi.kategori]}
                          </span>
                          <span>·</span>
                          <span>{ZONA_LABELS[selectedLokasi.zona]}</span>
                          {distanceById.has(selectedLokasi.id) && (
                            <span className="font-bold text-[var(--teal)] tabular-nums">
                              · {formatDistanceId(distanceById.get(selectedLokasi.id) ?? 0, gps.settings.distanceUnit)}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDetailOpenChange(true)}
                        aria-label={`Buka detail ${selectedLokasi.nama}`}
                        className="unj-btn w-10 h-10 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center shrink-0"
                      >
                        <ChevronRight className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                      </button>
                    </div>

                    {selectedLokasi.deskripsi && (
                      <p className="text-[13px] text-[var(--text-primary)] leading-relaxed bg-[var(--bg-canvas)] rounded-2xl px-3.5 py-2.5 border border-[var(--border-subtle)]">
                        {selectedLokasi.deskripsi}
                      </p>
                    )}

                    {selectedLokasi.bubbleNotes.length > 0 && (
                      <p className="truncate bg-[var(--bg-canvas)] rounded-2xl px-3.5 py-2 border border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--teal)]">
                        Catatan fasilitas: “{selectedLokasi.bubbleNotes[0].teks}”
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenRouteForLokasi(selectedLokasi)}
                        className="unj-btn-primary min-h-[46px] px-3 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Navigation className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                        <span>Antar Aku ke Sini</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDetailOpenChange(true)}
                        className="unj-btn min-h-[46px] px-3 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Info className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                        <span>Detail Gedung</span>
                      </button>
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Daftar Lokasi */}
              <section
                aria-label="Daftar lokasi kampus"
                className="space-y-2.5 lg:max-h-[560px] lg:overflow-y-auto lg:pr-1"
              >
                {visibleLocations.length === 0 ? (
                  <EmptyState
                    companion={profile.companion}
                    outfit={profile.outfit}
                    judul={
                      noteKategori !== 'semua'
                        ? `Belum ada catatan ${FACILITY_QUICK_CHIPS.find((c) => c.id === noteKategori)?.shortLabel.toLowerCase() ?? noteKategori}`
                        : 'Belum ketemu. Coba kata lain ya'
                    }
                    pesan={
                      noteKategori !== 'semua'
                        ? 'Belum ada lokasi yang memiliki info fasilitas ini. Bantu lengkapi lewat Koma-san!'
                        : 'Kata kunci atau filter belum cocok dengan lokasi mana pun.'
                    }
                    aksiLabel={
                      noteKategori !== 'semua'
                        ? 'Tampilkan semua lokasi'
                        : 'Tempat ini belum ada? Kasih tahu Koma-san'
                    }
                    onAksi={() => {
                      if (noteKategori !== 'semua' && onNoteKategoriChange) {
                        onNoteKategoriChange('semua');
                      } else {
                        onOpenKomaSanSuggestion();
                      }
                    }}
                  />
                ) : (
                  visibleLocations.map((lokasi) => {
                    const isSelected = lokasi.id === selectedLokasiId;
                    const isFav = favoriteIds.includes(lokasi.id);
                    const pinColor = getMarkerColor(lokasi.kategori, isSelected);
                    const parts = getHighlightParts(lokasi.nama, debouncedQuery);
                    const distM = distanceById.get(lokasi.id);
                    const matchingNotes =
                      noteKategori !== 'semua'
                        ? lokasi.bubbleNotes.filter((n) => n.kategori === noteKategori)
                        : [];

                    return (
                      <button
                        key={lokasi.id}
                        type="button"
                        onClick={() => handlePickFromListOrSearch(lokasi, debouncedQuery)}
                        className={`unj-btn w-full min-h-[64px] rounded-2xl p-3.5 text-left flex items-center gap-3 ${
                          isSelected
                            ? 'bg-[var(--kuning)] text-[#0A331A]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-11 h-11 rounded-xl shadow-[var(--shadow-soft)] flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: pinColor,
                            color: !isSelected && lokasi.kategori === 'fnb' ? '#0A331A' : '#FFFDF8',
                          }}
                        >
                          <KategoriIcon kategori={lokasi.kategori} />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div
                            className={`font-display text-sm sm:text-base font-bold truncate ${
                              isSelected ? 'text-[#0A331A]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {parts.map((part, idx) =>
                              part.matched ? (
                                <mark
                                  key={idx}
                                  className="bg-[var(--kuning)] text-[#0A331A] rounded px-1"
                                >
                                  {part.text}
                                </mark>
                              ) : (
                                <span key={idx}>{part.text}</span>
                              ),
                            )}
                          </div>
                          <div
                            className={`text-[13px] truncate ${
                              isSelected ? 'text-[#0A331A]/85' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {ZONA_LABELS[lokasi.zona]}
                            {distM !== undefined
                              ? ` · ${formatDistanceId(distM, gps.settings.distanceUnit)}`
                              : ''}
                            {lokasi.subKategori ? ` · ${lokasi.subKategori}` : ''}
                            {matchingNotes.length > 0
                              ? ` · ${matchingNotes.map((n) => n.lantai ?? 'Area luar').join(', ')}`
                              : lokasi.bubbleNotes.length > 0
                                ? ` · ${lokasi.bubbleNotes.length} info`
                                : ''}
                          </div>
                        </div>

                        <div
                          className={`shrink-0 flex items-center gap-1.5 ${
                            isSelected ? 'text-[#0A331A]' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {lokasi.bubbleNotes.length > 0 && (
                            <MessageSquare
                              className="w-4 h-4"
                              strokeWidth={2.25}
                              aria-label="Memiliki info fasilitas"
                            />
                          )}
                          {isFav && (
                            <Heart
                              className="w-4 h-4 text-[var(--text-merah)] fill-current"
                              strokeWidth={2.25}
                              aria-label="Lokasi favorit"
                            />
                          )}
                          <MapPin className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })
                )}
              </section>
            </div>
          </div>

          <LocationDetailSheet
            lokasi={detailOpen ? selectedLokasi : null}
            companion={profile.companion}
            outfit={profile.outfit}
            hairVariant={profile.hairVariant ?? 1}
            isFavorite={selectedLokasi ? favoriteIds.includes(selectedLokasi.id) : false}
            onToggleFavorite={onToggleFavorite}
            onStartRoute={(lok) => {
              onDetailOpenChange(false);
              handleOpenRouteForLokasi(lok);
            }}
            onReportWrongNote={(lok, note) => {
              onDetailOpenChange(false);
              onReportWrongNote(lok, note);
            }}
            onSuggestFacilityInfo={(lok, jenis) => {
              onDetailOpenChange(false);
              onSuggestFacilityInfo(lok, jenis);
            }}
            onClose={() => onDetailOpenChange(false)}
          />
        </>
      )}

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="unj-card fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[420px] w-[calc(100%-2rem)] rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] px-4 py-2.5 text-[13px] font-bold text-center"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
