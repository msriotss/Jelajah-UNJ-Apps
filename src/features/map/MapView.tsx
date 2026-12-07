import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  MoonStar,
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
  KampusId,
  Kategori,
  Lokasi,
  MapMode,
  UserProfile,
  WalkGraph,
} from '../../types';
import { INITIAL_WALK_GRAPH, ZONA_LABELS } from '../../lib/geo';
import { computeAffineTransform, latLngToMapXY } from '../../lib/geoToMap';
import {
  computeIllustratedRoute,
  fetchRealMapRoute,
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
import { EmptyState } from '../../components/EmptyState';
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
  icon: typeof MoonStar;
}[] = [
  { id: 'musala', label: 'Cari musala', shortLabel: 'Musala', icon: MoonStar },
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
  if (isSelected) return '#C34A42';
  switch (kategori) {
    case 'gedung':
      return '#2E5A44';
    case 'fnb':
      return '#E09F3E';
    case 'fasilitas':
      return '#3C8C74';
  }
}

function KategoriIcon({ kategori }: { kategori: Kategori }) {
  switch (kategori) {
    case 'gedung':
      return <Building2 className="w-4 h-4" aria-hidden="true" />;
    case 'fnb':
      return <Coffee className="w-4 h-4" aria-hidden="true" />;
    case 'fasilitas':
      return <Compass className="w-4 h-4" aria-hidden="true" />;
  }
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
  } | null>(null);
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

  const previewRafRef = useRef<number | null>(null);
  const previewDistRef = useRef<number>(0);
  const previewPhaseRef = useRef<number>(0);
  const previewLastTimeRef = useRef<number>(0);
  const cheerTimerRef = useRef<number | null>(null);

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
    gps.stopGps();
  }, [cancelAnimationAndTimers, gps]);

  // Bersihkan animasi & watchPosition saat tab Peta ditutup atau komponen unmount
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

  const gpsProjection = useMemo(() => {
    if (gps.status !== 'active' || !gps.position || !affineInfo.matrix) {
      return null;
    }
    return latLngToMapXY(gps.position.lat, gps.position.lng, affineInfo.matrix);
  }, [affineInfo.matrix, gps.position, gps.status]);

  // Otomatis pakai GPS sebagai startSource jika baru aktif saat panel rute terbuka
  useEffect(() => {
    if (gps.status === 'active' && routeTargetId && (!startSource || startSource.type === 'substitute-halte')) {
      setStartSource({ type: 'gps' });
    }
  }, [gps.status, routeTargetId, startSource]);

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
    if (gps.status !== 'active' || !gps.position) return map;

    for (const lok of locations) {
      if (lok.lat !== null && lok.lng !== null) {
        map.set(
          lok.id,
          Math.round(haversineDistanceMeters(gps.position.lat, gps.position.lng, lok.lat, lok.lng)),
        );
      } else if (affineInfo.matrix && gpsProjection && !gpsProjection.clamped) {
        const res = computeIllustratedRoute(
          walkGraph,
          { x: gpsProjection.x, y: gpsProjection.y },
          lok,
          affineInfo.matrix.metersPerMapUnit,
        );
        if (res.ok && res.distanceMeters !== null) {
          map.set(lok.id, res.distanceMeters);
        }
      }
    }
    return map;
  }, [affineInfo.matrix, gps.position, gps.status, gpsProjection, locations, walkGraph]);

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
      if (gps.status !== 'active' || !gps.position) {
        return { mapPoint: null, latLng: null, errorHint: gps.errorMessage ?? 'Menunggu sinyal GPS...' };
      }
      return {
        mapPoint:
          gpsProjection && !gpsProjection.clamped
            ? { x: gpsProjection.x, y: gpsProjection.y }
            : gpsProjection
              ? { x: gpsProjection.x, y: gpsProjection.y }
              : null,
        latLng: { lat: gps.position.lat, lng: gps.position.lng },
        errorHint: !affineInfo.validation.valid
          ? 'Kalibrasi peta belum lengkap untuk memetakan posisi GPS ke Peta Ilustrasi'
          : undefined,
      };
    }
    if (startSource.type === 'substitute-halte') {
      const halte = locations.find((l) => l.id === 'halte-unj-rawamangun');
      return {
        mapPoint: halte ? { x: halte.mapX, y: halte.mapY } : null,
        latLng: halte && halte.lat !== null && halte.lng !== null ? { lat: halte.lat, lng: halte.lng } : null,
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
  }, [affineInfo.validation.valid, gps.errorMessage, gps.position, gps.status, gpsProjection, locations, startSource]);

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
  }, [affineInfo.matrix?.metersPerMapUnit, mapMode, resolvedStart, routeTargetLokasi, startSource, walkGraph]);

  // Trigger ketibaan (pose sorak 2 detik + tampilkan bubble notes)
  const triggerArrivalCelebration = useCallback(
    (target: Lokasi, lastPos: { x?: number; y?: number; lat?: number; lng?: number; facing?: 'left' | 'right' }) => {
      cancelAnimationAndTimers();
      setIsPreviewing(false);
      setIsLiveGuiding(false);
      const msg = `Sudah sampai di ${target.nama}!`;
      setArrivedMessage(msg);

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
        setCameraFollowEnabled(false);
        gps.stopGps();
      }, 2000);
    },
    [cancelAnimationAndTimers, gps, onSelectLokasiId],
  );

  // Cek ketibaan saat mode Live GPS aktif
  useEffect(() => {
    if (!isLiveGuiding || !routeTargetLokasi || arrivedMessage) return;

    if (gps.status === 'active' && gps.position) {
      if (routeTargetLokasi.lat !== null && routeTargetLokasi.lng !== null) {
        const dist = haversineDistanceMeters(
          gps.position.lat,
          gps.position.lng,
          routeTargetLokasi.lat,
          routeTargetLokasi.lng,
        );
        if (dist <= 18) {
          triggerArrivalCelebration(routeTargetLokasi, {
            lat: routeTargetLokasi.lat,
            lng: routeTargetLokasi.lng,
            x: routeTargetLokasi.mapX,
            y: routeTargetLokasi.mapY,
          });
          return;
        }
      }

      if (gpsProjection && !gpsProjection.clamped) {
        const endPt =
          routeResult?.ok && routeResult.points.length > 0
            ? routeResult.points[routeResult.points.length - 1]
            : { x: routeTargetLokasi.mapX, y: routeTargetLokasi.mapY };
        const distUnits = Math.hypot(gpsProjection.x - endPt.x, gpsProjection.y - endPt.y);
        if (distUnits <= 35) {
          triggerArrivalCelebration(routeTargetLokasi, {
            x: endPt.x,
            y: endPt.y,
          });
        }
      }
    }
  }, [arrivedMessage, gps.position, gps.status, gpsProjection, isLiveGuiding, routeResult, routeTargetLokasi, triggerArrivalCelebration]);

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
    setArrivedMessage(null);
    setIllustratedWalker(null);
    setRealWalker(null);
    setIsPreviewing(false);
    setIsLiveGuiding(false);
    setRouteTargetId(lokasi.id);
    setTapPickMode(false);
    if (gps.status === 'active') {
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
    setCameraFollowEnabled(true);
  };

  const handleRestartPreview = () => {
    previewDistRef.current = 0;
    previewPhaseRef.current = 0;
    setArrivedMessage(null);
    setPreviewPaused(false);
    setIsPreviewing(true);
    setCameraFollowEnabled(true);
  };

  const handleStartLiveGuidance = () => {
    if (gps.status !== 'active') {
      gps.requestStartGps();
      return;
    }
    setIsPreviewing(false);
    setArrivedMessage(null);
    setIllustratedWalker(null);
    setRealWalker(null);
    setIsLiveGuiding(true);
    setCameraFollowEnabled(true);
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
    const { point, synced } = await saveCalibratedLocation(calibrationTarget.id, lat, lng, {
      koordinatVerified: true,
    });
    onCalibrateLocation(calibrationTarget.id, point);
    setToastMsg(
      `${calibrationTarget.nama}: ${point.lat?.toFixed(6)}, ${point.lng?.toFixed(6)}${
        synced ? ' · tersinkron' : ' · lokal'
      }`,
    );
  };

  const handleIllustrationCalibration = async (lokasiId: string, mapX: number, mapY: number) => {
    const lok = locations.find((l) => l.id === lokasiId);
    if (!lok) return;
    setUndoSnapshot({
      lokasiId: lok.id,
      lat: lok.lat,
      lng: lok.lng,
      koordinatVerified: lok.koordinatVerified,
      mapX: lok.mapX,
      mapY: lok.mapY,
    });
    const { point } = await saveCalibratedLocation(lok.id, lok.lat, lok.lng, {
      koordinatVerified: lok.koordinatVerified,
      mapX,
      mapY,
    });
    onCalibrateLocation(lok.id, point);
    setToastMsg(`${lok.nama} dipindahkan ke (${mapX}, ${mapY})`);
  };

  const handleUndoCalibration = async () => {
    if (!undoSnapshot) return;
    const { point } = await saveCalibratedLocation(
      undoSnapshot.lokasiId,
      undoSnapshot.lat,
      undoSnapshot.lng,
      {
        koordinatVerified: undoSnapshot.koordinatVerified,
        mapX: undoSnapshot.mapX,
        mapY: undoSnapshot.mapY,
      },
    );
    onCalibrateLocation(undoSnapshot.lokasiId, point);
    setUndoSnapshot(null);
    setToastMsg('Perubahan kalibrasi terakhir dibatalkan');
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
    await onUpdateWalkGraph(nextGraph);
    setSelectedGraphNodeId(newId);
    setToastMsg(`Simpul baru ditambahkan di (${x}, ${y})`);
  };

  const handleGraphMoveNode = async (id: string, x: number, y: number) => {
    const nextGraph: WalkGraph = {
      ...walkGraph,
      nodes: walkGraph.nodes.map((n) => (n.id === id ? { ...n, x, y, mapX: x, mapY: y } : n)),
    };
    await onUpdateWalkGraph(nextGraph);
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
    await onUpdateWalkGraph({ ...walkGraph, edges: nextEdges });
    setToastMsg(exists ? 'Sisi jalur dihapus' : 'Sisi jalur ditambahkan');
  };

  const handleGraphDeleteSelectedNode = async () => {
    if (!selectedGraphNodeId) return;
    const nextGraph: WalkGraph = {
      nodes: walkGraph.nodes.filter((n) => n.id !== selectedGraphNodeId),
      edges: walkGraph.edges.filter(
        (e) => e.from !== selectedGraphNodeId && e.to !== selectedGraphNodeId,
      ),
    };
    await onUpdateWalkGraph(nextGraph);
    setSelectedGraphNodeId(null);
    setToastMsg('Simpul dan sisi terhubung dihapus');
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Kembali ke Beranda"
              className="unj-btn min-h-[42px] min-w-[42px] w-10 h-10 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-primary)]">
              Peta Kampus UNJ
            </h1>
            {kampus === 'A' && (
              <p className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                Menampilkan {visibleLocations.length} dari {locations.length} lokasi Kampus A
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {kampus === 'A' && (
            <>
              <button
                type="button"
                onClick={() => onMapModeChange(mapMode === 'ilustrasi' ? 'nyata' : 'ilustrasi')}
                aria-label="Ganti lapisan peta"
                className="unj-btn min-h-[42px] min-w-[42px] px-3 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Layers className="w-4 h-4 text-[#2E5A44] dark:text-[#F7CA52]" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {mapMode === 'ilustrasi' ? 'Ilustrasi' : 'Nyata'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (gps.status === 'active' || gps.status === 'out-of-campus') {
                    gps.stopGps();
                    setToastMsg('Pemantauan GPS dihentikan');
                  } else {
                    gps.requestStartGps();
                  }
                }}
                className={`unj-btn min-h-[42px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  gps.status === 'active'
                    ? 'bg-[#3C8C74] text-white'
                    : gps.status === 'out-of-campus'
                      ? 'bg-[#F7CA52] text-[#26221C]'
                      : 'bg-[#2E5A44] text-white'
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
            </>
          )}
        </div>
      </div>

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
              className={`relative min-h-[40px] px-4 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                active
                  ? 'border-[#2E5A44] text-[#26221C]'
                  : 'border-[var(--border-neutral)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-soft)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="kampusChipActive"
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-[#F7CA52] -z-10"
                />
              )}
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
              className="lg:col-span-5 grid grid-cols-2 gap-1.5 p-1.5 rounded-full border border-[var(--border-neutral)] bg-[var(--bg-surface)]"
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
                    className={`relative min-h-[40px] px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors z-10 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                      active ? 'text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mapModeActivePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        className="absolute inset-0 rounded-full bg-[#2E5A44] -z-10"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{modeItem.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Kategori & Cepat Fasilitas Dalam Gedung */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {KATEGORI_TABS.map((tab) => {
                const active = kategori === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onKategoriChange(tab.id)}
                    aria-pressed={active}
                    className={`unj-btn min-h-[40px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2E5A44] text-white'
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
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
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
                      className={`unj-btn min-h-[38px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#F4C430] text-[#132A1E]'
                          : 'bg-[var(--bg-cream)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sub-chip Fasilitas */}
          {kategori === 'fasilitas' && fasilitasSubChips.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSubKategori('semua')}
                aria-pressed={subKategori === 'semua'}
                className={`min-h-[38px] px-3 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  subKategori === 'semua'
                    ? 'border-[#1B5E3B] bg-[#2A9D8F] text-white'
                    : 'border-[var(--border-neutral)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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
                    className={`min-h-[38px] px-3 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-[#1B5E3B] bg-[#2A9D8F] text-white'
                        : 'border-[var(--border-neutral)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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
              className="unj-card rounded-2xl bg-[var(--bg-cream)] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[var(--text-primary)]">
                    <ShieldCheck className="w-4 h-4 text-[#9E2A2B]" aria-hidden="true" />
                    <span>Admin Peta &amp; Jalur</span>
                  </div>
                  <p className="text-[11px] font-bold text-[var(--text-secondary)] tabular-nums">
                    {verifiedCount}/{locations.length} terverifikasi · {walkGraph.nodes.length}{' '}
                    simpul jalur
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCalibrationActive((prev) => !prev);
                      setEditGraphActive(false);
                    }}
                    aria-pressed={calibrationActive}
                    className={`unj-btn min-h-[38px] px-3 rounded-xl text-xs font-bold ${
                      calibrationActive
                        ? 'bg-[#9E2A2B] text-white'
                        : 'bg-[#F4C430] text-[#132A1E]'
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
                      className={`unj-btn min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 ${
                        editGraphActive
                          ? 'bg-[#0284C7] text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{editGraphActive ? 'Selesai Edit Jalur' : 'Edit Jalur'}</span>
                    </button>
                  )}
                </div>
              </div>

              {calibrationActive && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--border-neutral)]">
                  {mapMode === 'nyata' ? (
                    <>
                      <label
                        htmlFor="map-calibration-target"
                        className="block text-[11px] font-bold text-[var(--text-primary)]"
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
                        className="w-full min-h-[40px] px-2.5 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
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
                        <div className="text-[11px] font-mono text-[var(--text-primary)] tabular-nums">
                          Koordinat:{' '}
                          {calibrationTarget.lat !== null && calibrationTarget.lng !== null
                            ? `${calibrationTarget.lat.toFixed(6)}, ${calibrationTarget.lng.toFixed(6)}`
                            : 'Belum diatur'}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                        Seret kotak gedung di peta untuk ubah posisi
                        {calibrationTarget
                          ? ` (${calibrationTarget.nama}: ${calibrationTarget.mapX}, ${calibrationTarget.mapY})`
                          : ''}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={snapToGrid}
                          onChange={(e) => setSnapToGrid(e.target.checked)}
                          className="w-4 h-4 accent-[#1B5E3B]"
                        />
                        <span>Snap grid 5 px</span>
                      </label>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {undoSnapshot && (
                      <button
                        type="button"
                        onClick={handleUndoCalibration}
                        className="unj-btn min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Batalkan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportLocationsJson}
                      className="unj-btn min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ekspor JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="unj-btn min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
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
                <div className="space-y-2.5 pt-2 border-t border-[var(--border-neutral)]">
                  <p className="text-[11px] font-semibold text-[var(--text-primary)] leading-snug">
                    Ketuk jalan untuk tambah simpul, seret simpul untuk geser, atau ketuk dua
                    simpul berurutan untuk pasang/hapus jalur penghubung.
                  </p>

                  {!graphValidation.valid && (
                    <div className="rounded-xl border border-[#9E2A2B] bg-[#FFE4E4] px-2.5 py-1.5 text-[11px] font-bold text-[#9E2A2B]">
                      Peringatan graf: {graphValidation.isolatedNodeIds.length} simpul terisolasi
                      (belum tersambung ke jalan).
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedGraphNodeId && (
                      <button
                        type="button"
                        onClick={handleGraphDeleteSelectedNode}
                        className="unj-btn min-h-[36px] px-2.5 rounded-xl bg-[#9E2A2B] text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hapus Simpul ({selectedGraphNodeId})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportWalkGraphJson}
                      className="tactile-btn min-h-[36px] px-2.5 rounded-[10px] bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ekspor walkGraph.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importGraphInputRef.current?.click()}
                      className="tactile-btn min-h-[36px] px-2.5 rounded-[10px] bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Impor walkGraph.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onUpdateWalkGraph(INITIAL_WALK_GRAPH);
                        setSelectedGraphNodeId(null);
                        setToastMsg('Graf jalur dikembalikan ke bawaan');
                      }}
                      className="tactile-btn min-h-[36px] px-2.5 rounded-[10px] bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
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
                  accentColor={profile.accentColor}
                  calibrationMode={calibrationActive}
                  snapToGrid={snapToGrid}
                  onCalibrateIllustration={handleIllustrationCalibration}
                  routePoints={routeResult?.ok ? routeResult.points : null}
                  routeStartPoint={resolvedStart.mapPoint}
                  routeTargetLokasi={routeTargetLokasi}
                  walkerState={illustratedWalker}
                  gpsActiveOnMap={gps.status === 'active'}
                  gpsAffineValid={affineInfo.validation.valid}
                  gpsProjection={gpsProjection}
                  gpsAccuracyMeters={gps.position?.accuracy ?? null}
                  metersPerMapUnit={affineInfo.matrix?.metersPerMapUnit ?? null}
                  isWeakSignal={gps.isWeakSignal}
                  tapPickMode={tapPickMode}
                  onTapPickMapPoint={(x, y) => {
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
                  accentColor={profile.accentColor}
                  isActive={isActiveTab && mapMode === 'nyata'}
                  calibrationMode={calibrationActive}
                  onCalibrationPick={handleRealMapCalibrationPick}
                  gpsPosition={gps.status === 'active' ? gps.position : null}
                  isWeakSignal={gps.isWeakSignal}
                  gpsMoving={gps.isMoving}
                  gpsFacing={gps.facing}
                  routeLatLngPoints={routeResult?.ok ? routeResult.latLngPoints : null}
                  routeStartLatLng={resolvedStart.latLng}
                  routeTargetLokasi={routeTargetLokasi}
                  walkerState={realWalker}
                  tapPickMode={tapPickMode}
                  onTapPickLatLng={(lat, lng) => {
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
                    setToastMsg('Titik awal pengganti: Halte UNJ & Rawamangun');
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
              <div className="rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] px-3.5 py-2">
                <button
                  type="button"
                  onClick={() => setLegendOpen((prev) => !prev)}
                  aria-expanded={legendOpen}
                  className="w-full min-h-[34px] flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#1B5E3B] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Legenda Penanda Peta</span>
                  </span>
                  {legendOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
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
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 mt-2 border-t border-[var(--border-neutral)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full bg-[#1B5E3B]" aria-hidden="true" />
                          Gedung &amp; Fakultas
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full bg-[#E09F3E]" aria-hidden="true" />
                          Kantin &amp; Kafe
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full bg-[#2A9D8F]" aria-hidden="true" />
                          Fasilitas
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full bg-[#9E2A2B]" aria-hidden="true" />
                          Terpilih
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-4 h-1 rounded-full bg-[#0284C7]" aria-hidden="true" />
                          Rute Jalan
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full border-2 border-dashed border-[#E09F3E]"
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
              {/* Kartu Lokasi Terpilih ala Floating Card Mockup */}
              <AnimatePresence mode="wait">
                {selectedLokasi && !routeTargetLokasi && (
                  <motion.section
                    key={selectedLokasi.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.18 }}
                    aria-label="Kartu lokasi terpilih"
                    className="unj-card rounded-[28px] bg-[var(--bg-surface)] p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                          selectedLokasi.kategori === 'fnb'
                            ? 'bg-[#FDF2D2] text-[#B57B27] dark:bg-[#2F2815] dark:text-[#F7CA52]'
                            : selectedLokasi.kategori === 'fasilitas'
                              ? 'bg-[#DCF0E6] text-[#2E5A44] dark:bg-[#193023] dark:text-[#6EE7B7]'
                              : 'bg-[#E9F1E4] text-[#2E5A44] dark:bg-[#1B3325] dark:text-[#8CD2A9]'
                        }`}
                      >
                        {selectedLokasi.kategori === 'fnb' ? (
                          <Coffee className="w-5 h-5" aria-hidden="true" />
                        ) : selectedLokasi.kategori === 'fasilitas' ? (
                          <Compass className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Building2 className="w-5 h-5" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-display text-base font-extrabold text-[var(--text-primary)] leading-snug truncate">
                          {selectedLokasi.nama}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                          <span className="font-bold text-[#2E5A44] dark:text-[#F7CA52]">
                            {KATEGORI_LABEL_MAP[selectedLokasi.kategori]}
                          </span>
                          <span>·</span>
                          <span>{ZONA_LABELS[selectedLokasi.zona]}</span>
                          {distanceById.has(selectedLokasi.id) && (
                            <span className="font-bold text-[#0369A1] dark:text-[#7DD3FC] tabular-nums">
                              · {distanceById.get(selectedLokasi.id)} m
                            </span>
                          )}
                          {selectedLokasi.lat !== null &&
                            selectedLokasi.lng !== null &&
                            !selectedLokasi.koordinatVerified && (
                              <span className="font-semibold text-[#C34A42] dark:text-[#FCA5A5]">
                                · Posisi perkiraan
                              </span>
                            )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDetailOpenChange(true)}
                        aria-label={`Buka detail ${selectedLokasi.nama}`}
                        className="w-9 h-9 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-neutral)] text-[var(--text-primary)] flex items-center justify-center shrink-0 hover:bg-[var(--bg-sage)]/50"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] truncate bg-[var(--bg-canvas)] rounded-2xl px-3.5 py-2 border border-[var(--border-neutral)]">
                      {selectedLokasi.bubbleNotes.length > 0
                        ? `“${selectedLokasi.bubbleNotes[0].teks}”`
                        : 'Belum ada info fasilitas di gedung ini.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenRouteForLokasi(selectedLokasi)}
                        className="unj-btn min-h-[44px] px-3 rounded-full bg-[#2E5A44] text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Antar Aku ke Sini</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDetailOpenChange(true)}
                        className="unj-btn min-h-[44px] px-3 rounded-full bg-[#F7CA52] text-[#26221C] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
                            ? 'bg-[#FFF8E1] dark:bg-[#2F2815] ring-2 ring-[#9E2A2B]/40'
                            : 'bg-[var(--bg-surface)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: pinColor }}
                        >
                          <KategoriIcon kategori={lokasi.kategori} />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                            {parts.map((part, idx) =>
                              part.matched ? (
                                <mark
                                  key={idx}
                                  className="bg-[#FFF8E1] text-[#9E2A2B] border border-[#F4C430] rounded px-0.5"
                                >
                                  {part.text}
                                </mark>
                              ) : (
                                <span key={idx}>{part.text}</span>
                              ),
                            )}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">
                            {ZONA_LABELS[lokasi.zona]}
                            {distM !== undefined ? ` · ${distM} m` : ''}
                            {lokasi.subKategori ? ` · ${lokasi.subKategori}` : ''}
                            {matchingNotes.length > 0
                              ? ` · ${matchingNotes.map((n) => n.lantai ?? 'Area luar').join(', ')}`
                              : lokasi.bubbleNotes.length > 0
                                ? ` · ${lokasi.bubbleNotes.length} info`
                                : ''}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5 text-[var(--text-muted)]">
                          {lokasi.bubbleNotes.length > 0 && (
                            <MessageSquare
                              className="w-4 h-4 text-[#E09F3E]"
                              aria-label="Memiliki info fasilitas"
                            />
                          )}
                          {isFav && (
                            <Heart
                              className="w-4 h-4 text-[#9E2A2B] fill-current"
                              aria-label="Lokasi favorit"
                            />
                          )}
                          <MapPin className="w-4 h-4" aria-hidden="true" />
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
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[420px] w-[calc(100%-2rem)] rounded-2xl border border-[#F4C430] bg-[#1B5E3B] text-white px-4 py-2.5 text-xs font-bold text-center shadow-xl"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
