import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronDown, ChevronUp, MapPinOff, Navigation } from 'lucide-react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  GpsPosition,
  HairVariantId,
  Kategori,
  Lokasi,
  OutfitId,
} from '../../types';
import { UNJ_CAMPUS_A_CENTER, UNJ_CAMPUS_A_DEFAULT_ZOOM } from '../../lib/geo';
import type { LatLngPoint } from '../../lib/routing';
import { type AvatarPose, buildCompanionMarkerSvg } from '../avatar/CompanionAvatar';
import { MapBubbleSpeech } from '../notes/MapBubbleSpeech';

export interface RealWalkerState {
  lat: number;
  lng: number;
  pose: AvatarPose;
  facing: 'left' | 'right';
  speechText?: string;
}

interface RealMapProps {
  allLocations: Lokasi[];
  visibleLocations: Lokasi[];
  selectedLokasiId: string | null;
  onSelectLokasi?: (lokasi: Lokasi) => void;
  onOpenDetail?: (lokasi: Lokasi) => void;
  onOpenKomaSan?: (lokasi: Lokasi) => void;
  onClearSelection?: () => void;
  companion?: CompanionId;
  outfit?: OutfitId;
  hairVariant?: HairVariantId;
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  isActive?: boolean;
  calibrationMode?: boolean;
  onCalibrationPick?: (lat: number, lng: number) => void;
  gpsPosition?: GpsPosition | null;
  isWeakSignal?: boolean;
  isLostSignal?: boolean;
  showAccuracyCircle?: boolean;
  gpsMoving?: boolean;
  gpsFacing?: 'left' | 'right';
  routeLatLngPoints?: LatLngPoint[] | null;
  routeStartLatLng?: LatLngPoint | null;
  routeTargetLokasi?: Lokasi | null;
  walkerState?: RealWalkerState | null;
  tapPickMode?: boolean;
  simulatePickMode?: boolean;
  onTapPickLatLng?: (lat: number, lng: number) => void;
  cameraFollowEnabled?: boolean;
  onCameraFollowBreak?: () => void;
  onEnableCameraFollow?: () => void;
  reducedMotion?: boolean;
  hideBubbleSpeech?: boolean;
  heightClassName?: string;
}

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

function getCategoryIconSvg(kategori: Kategori, isYellowBg: boolean): string {
  const strokeColor = isYellowBg ? '#0A331A' : '#FFFDF8';
  switch (kategori) {
    case 'gedung':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 22v-4h4v4"/></svg>`;
    case 'fnb':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>`;
    case 'fasilitas':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function createColoredDivIcon(
  lokasi: Lokasi,
  color: string,
  isSelected: boolean,
  isVisible: boolean,
  showZoomLabel: boolean,
): L.DivIcon {
  const size = isSelected ? 34 : 28;
  const ringBorder = lokasi.koordinatVerified
    ? '2px solid rgba(10, 51, 26, 0.85)'
    : '2px dashed rgba(10, 51, 26, 0.75)';
  const opacity = isVisible || isSelected ? 1 : 0.35;
  const isYellowBg = !isSelected && lokasi.kategori === 'fnb';
  const labelHtml =
    showZoomLabel || isSelected
      ? `<div style="position:absolute;top:-30px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#FFFDF8;color:#0A331A;border:1px solid rgba(19,78,43,0.16);font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;padding:2px 10px;border-radius:9999px;box-shadow:0 4px 12px rgba(10,51,26,0.12);pointer-events:none;">${escapeHtml(
          lokasi.nama,
        )}</div>`
      : '';

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="position:relative;width:${size}px;height:${size}px;opacity:${opacity};">
      ${labelHtml}
      <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${ringBorder};box-shadow:0 4px 10px rgba(10,51,26,0.22);display:flex;align-items:center;justify-content:center;">
        ${getCategoryIconSvg(lokasi.kategori, isYellowBg)}
      </div>
    </div>`,
  });
}

function createCompanionDivIcon(
  companion: CompanionId,
  outfit: OutfitId,
  pose: AvatarPose,
  facing: 'left' | 'right',
  speechText?: string,
  accentColor?: AvatarAccentId,
  almetPreset?: AlmetPresetId,
  almetOpenMode?: AlmetOpenMode,
  hairVariant?: HairVariantId,
): L.DivIcon {
  const size = 44;
  const svg = buildCompanionMarkerSvg(companion, outfit, {
    pose,
    facing,
    size,
    hairVariant,
    accentColor,
    almetPreset,
    almetOpenMode,
  });
  const bubbleHtml = speechText
    ? `<div style="position:absolute;bottom:48px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#FFFDF8;color:#0A331A;border:1px solid rgba(19,78,43,0.18);font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;padding:3px 11px;border-radius:9999px;box-shadow:0 6px 18px rgba(10,51,26,0.14);pointer-events:none;">${escapeHtml(
        speechText.slice(0, 36),
      )}</div>`
    : '';

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="position:relative;width:${size}px;height:${size}px;">${bubbleHtml}${svg}</div>`,
  });
}

export function RealMap({
  allLocations,
  visibleLocations,
  selectedLokasiId,
  onSelectLokasi,
  onOpenDetail,
  onOpenKomaSan,
  onClearSelection,
  companion = 'uno',
  outfit = 'almamater',
  hairVariant = 1,
  accentColor,
  almetPreset,
  almetOpenMode,
  hasLanyard,
  isActive = true,
  calibrationMode = false,
  onCalibrationPick,
  gpsPosition = null,
  isWeakSignal = false,
  isLostSignal = false,
  showAccuracyCircle = true,
  gpsMoving = false,
  gpsFacing = 'right',
  routeLatLngPoints = null,
  routeStartLatLng = null,
  routeTargetLokasi = null,
  walkerState = null,
  tapPickMode = false,
  simulatePickMode = false,
  onTapPickLatLng,
  cameraFollowEnabled = false,
  onCameraFollowBreak,
  onEnableCameraFollow,
  reducedMotion = false,
  hideBubbleSpeech = false,
  heightClassName = 'h-[58vh] min-h-[380px] max-h-[540px]',
}: RealMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const gpsCircleRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const previewMarkerRef = useRef<L.Marker | null>(null);
  const gpsAnimFrameRef = useRef<number | null>(null);
  const lastGpsLatLngRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastPanAtRef = useRef<number>(0);

  const onSelectRef = useRef(onSelectLokasi);
  const onClearSelectionRef = useRef(onClearSelection);
  const onCalibrationPickRef = useRef(onCalibrationPick);
  const calibrationModeRef = useRef(calibrationMode);
  const tapPickModeRef = useRef(tapPickMode);
  const onTapPickRef = useRef(onTapPickLatLng);
  const cameraFollowRef = useRef(cameraFollowEnabled);
  const onCameraFollowBreakRef = useRef(onCameraFollowBreak);

  const [zoomLevel, setZoomLevel] = useState(UNJ_CAMPUS_A_DEFAULT_ZOOM);
  const [uncalibratedListOpen, setUncalibratedListOpen] = useState(false);

  onSelectRef.current = onSelectLokasi;
  onClearSelectionRef.current = onClearSelection;
  onCalibrationPickRef.current = onCalibrationPick;
  calibrationModeRef.current = calibrationMode;
  tapPickModeRef.current = tapPickMode;
  onTapPickRef.current = onTapPickLatLng;
  cameraFollowRef.current = cameraFollowEnabled;
  onCameraFollowBreakRef.current = onCameraFollowBreak;

  const visibleIdSet = useMemo(
    () => new Set(visibleLocations.map((l) => l.id)),
    [visibleLocations],
  );

  const uncalibratedLocations = useMemo(
    () => visibleLocations.filter((l) => l.lat === null || l.lng === null),
    [visibleLocations],
  );

  const hasAnyCalibrated = allLocations.some((l) => l.lat !== null && l.lng !== null);
  const selectedLokasi = useMemo(
    () => allLocations.find((l) => l.id === selectedLokasiId) ?? null,
    [allLocations, selectedLokasiId],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) {
      return;
    }

    const map = L.map(el, {
      center: UNJ_CAMPUS_A_CENTER,
      zoom: UNJ_CAMPUS_A_DEFAULT_ZOOM,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    map.on('dragstart', () => {
      if (cameraFollowRef.current) {
        onCameraFollowBreakRef.current?.();
      }
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (tapPickModeRef.current && onTapPickRef.current) {
        onTapPickRef.current(e.latlng.lat, e.latlng.lng);
      } else if (calibrationModeRef.current && onCalibrationPickRef.current) {
        onCalibrationPickRef.current(e.latlng.lat, e.latlng.lng);
      } else if (!calibrationModeRef.current && onClearSelectionRef.current) {
        onClearSelectionRef.current();
      }
    });

    mapRef.current = map;
    routeLayerRef.current = routeGroup;
    markerLayerRef.current = markerGroup;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(el);

    return () => {
      if (gpsAnimFrameRef.current !== null) {
        window.cancelAnimationFrame(gpsAnimFrameRef.current);
      }
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
      gpsCircleRef.current = null;
      userMarkerRef.current = null;
      previewMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isActive || !mapRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isActive]);

  // Render marker lokasi kampus
  useEffect(() => {
    const layer = markerLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) {
      return;
    }

    layer.clearLayers();

    const calibratedAll = allLocations.filter(
      (lokasi): lokasi is Lokasi & { lat: number; lng: number } =>
        lokasi.lat !== null && lokasi.lng !== null,
    );

    const showZoomLabel = zoomLevel >= 18;

    calibratedAll.forEach((lokasi) => {
      const isSelected =
        lokasi.id === selectedLokasiId || lokasi.id === routeTargetLokasi?.id;
      const isVisible = visibleIdSet.has(lokasi.id);
      const color = getMarkerColor(lokasi.kategori, isSelected);
      const draggable = calibrationMode && isSelected;

      const marker = L.marker([lokasi.lat, lokasi.lng], {
        icon: createColoredDivIcon(lokasi, color, isSelected, isVisible, showZoomLabel),
        title: lokasi.nama,
        draggable,
      });

      marker.on('click', () => {
        if (!tapPickModeRef.current) {
          onSelectRef.current?.(lokasi);
        }
      });

      if (draggable) {
        marker.on('dragend', () => {
          const latlng = marker.getLatLng();
          onCalibrationPickRef.current?.(latlng.lat, latlng.lng);
        });
      }

      marker.addTo(layer);

      if (
        isSelected &&
        !calibrationModeRef.current &&
        !routeLatLngPoints &&
        !cameraFollowRef.current
      ) {
        map.panTo([lokasi.lat, lokasi.lng], { animate: !reducedMotion });
      }
    });
  }, [
    allLocations,
    visibleIdSet,
    selectedLokasiId,
    routeTargetLokasi?.id,
    routeLatLngPoints,
    zoomLevel,
    calibrationMode,
    reducedMotion,
  ]);

  // Render rute jalan kaki (#C92030 dashed 6px + pin awal & tujuan)
  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    const map = mapRef.current;
    if (!routeLayer || !map) return;

    routeLayer.clearLayers();
    if (!routeLatLngPoints || routeLatLngPoints.length < 2) {
      return;
    }

    const latLngTuple = routeLatLngPoints.map((p) => [p.lat, p.lng] as [number, number]);

    L.polyline(latLngTuple, {
      color: '#FFFFFF',
      weight: 10,
      opacity: 0.8,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    const mainLine = L.polyline(latLngTuple, {
      color: '#C92030',
      weight: 6,
      opacity: 0.96,
      dashArray: '14, 8',
      lineCap: 'round',
      lineJoin: 'round',
      className: !reducedMotion ? 'route-polyline-animated' : undefined,
    }).addTo(routeLayer);

    const startCoord = routeStartLatLng ?? routeLatLngPoints[0];
    L.circleMarker([startCoord.lat, startCoord.lng], {
      radius: 8,
      color: '#0A331A',
      weight: 2.5,
      fillColor: '#134E2B',
      fillOpacity: 1,
    }).addTo(routeLayer);

    const endCoord = routeLatLngPoints[routeLatLngPoints.length - 1];
    L.circleMarker([endCoord.lat, endCoord.lng], {
      radius: 9,
      color: '#0A331A',
      weight: 2.5,
      fillColor: '#C92030',
      fillOpacity: 1,
    }).addTo(routeLayer);

    if (!walkerState && !cameraFollowEnabled) {
      map.fitBounds(mainLine.getBounds(), { padding: [46, 46], maxZoom: 18 });
    }
  }, [routeLatLngPoints, routeStartLatLng, reducedMotion, walkerState, cameraFollowEnabled]);

  // Render & interpolasi marker GPS pengguna (ease-out 400ms)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!gpsPosition || walkerState) {
      if (gpsCircleRef.current) {
        gpsCircleRef.current.remove();
        gpsCircleRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      lastGpsLatLngRef.current = null;
      return;
    }

    if (showAccuracyCircle) {
      if (!gpsCircleRef.current) {
        gpsCircleRef.current = L.circle([gpsPosition.lat, gpsPosition.lng], {
          radius: gpsPosition.accuracy,
          color: '#134E2B',
          weight: 2,
          fillColor: '#134E2B',
          fillOpacity: 0.13,
        }).addTo(map);
      } else {
        gpsCircleRef.current.setLatLng([gpsPosition.lat, gpsPosition.lng]);
        gpsCircleRef.current.setRadius(gpsPosition.accuracy);
      }
    } else if (gpsCircleRef.current) {
      gpsCircleRef.current.remove();
      gpsCircleRef.current = null;
    }

    const pose: AvatarPose =
      gpsMoving && !reducedMotion && !isWeakSignal && !isLostSignal ? 'jalan' : 'diam';
    const icon = createCompanionDivIcon(
      companion,
      outfit,
      pose,
      gpsFacing,
      isLostSignal
        ? 'Sinyalnya hilang, aku tunggu ya'
        : isWeakSignal
          ? 'Sinyal GPS lemah'
          : undefined,
      accentColor,
      almetPreset,
      almetOpenMode,
      hairVariant,
    );

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker([gpsPosition.lat, gpsPosition.lng], {
        icon,
        zIndexOffset: 900,
      }).addTo(map);
      lastGpsLatLngRef.current = { lat: gpsPosition.lat, lng: gpsPosition.lng };
      return;
    }

    userMarkerRef.current.setIcon(icon);
    const prev = lastGpsLatLngRef.current ?? { lat: gpsPosition.lat, lng: gpsPosition.lng };
    lastGpsLatLngRef.current = { lat: gpsPosition.lat, lng: gpsPosition.lng };

    if (reducedMotion) {
      userMarkerRef.current.setLatLng([gpsPosition.lat, gpsPosition.lng]);
      return;
    }

    if (gpsAnimFrameRef.current !== null) {
      window.cancelAnimationFrame(gpsAnimFrameRef.current);
    }
    const startTime = performance.now();
    const duration = 400;
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out
      userMarkerRef.current?.setLatLng([
        prev.lat + (gpsPosition.lat - prev.lat) * eased,
        prev.lng + (gpsPosition.lng - prev.lng) * eased,
      ]);
      if (progress < 1) {
        gpsAnimFrameRef.current = window.requestAnimationFrame(step);
      } else {
        gpsAnimFrameRef.current = null;
      }
    };
    gpsAnimFrameRef.current = window.requestAnimationFrame(step);
  }, [
    accentColor,
    almetOpenMode,
    almetPreset,
    companion,
    gpsFacing,
    gpsMoving,
    gpsPosition,
    hairVariant,
    isLostSignal,
    isWeakSignal,
    outfit,
    reducedMotion,
    showAccuracyCircle,
    walkerState,
  ]);

  // Render marker karakter berjalan dalam mode pratinjau/panduan rute
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!walkerState) {
      if (previewMarkerRef.current) {
        previewMarkerRef.current.remove();
        previewMarkerRef.current = null;
      }
      return;
    }

    const icon = createCompanionDivIcon(
      companion,
      outfit,
      walkerState.pose,
      walkerState.facing,
      isLostSignal ? 'Sinyalnya hilang, aku tunggu ya' : walkerState.speechText,
      accentColor,
      almetPreset,
      almetOpenMode,
      hairVariant,
    );

    if (!previewMarkerRef.current) {
      previewMarkerRef.current = L.marker([walkerState.lat, walkerState.lng], {
        icon,
        zIndexOffset: 1000,
      }).addTo(map);
    } else {
      previewMarkerRef.current.setLatLng([walkerState.lat, walkerState.lng]);
      previewMarkerRef.current.setIcon(icon);
    }
  }, [
    accentColor,
    almetOpenMode,
    almetPreset,
    companion,
    hairVariant,
    isLostSignal,
    outfit,
    walkerState,
  ]);

  // Kamera lembut mengikuti posisi GPS atau walker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraFollowEnabled) return;
    const target = walkerState
      ? { lat: walkerState.lat, lng: walkerState.lng }
      : gpsPosition
        ? { lat: gpsPosition.lat, lng: gpsPosition.lng }
        : null;
    if (!target) return;

    const now = Date.now();
    if (now - lastPanAtRef.current < 300) return;
    lastPanAtRef.current = now;
    map.panTo([target.lat, target.lng], { animate: !reducedMotion, duration: 0.3 });
  }, [cameraFollowEnabled, gpsPosition, reducedMotion, walkerState]);

  const activeAvatarOnMap = Boolean(walkerState || gpsPosition);

  return (
    <div className="space-y-2.5">
      {!hasAnyCalibrated && !calibrationMode && !tapPickMode && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3.5 py-2.5 text-[13px] font-bold text-[#0A331A] shadow-[var(--shadow-soft)]">
          Titik peta nyata belum dikalibrasi. Admin bisa mengisinya di Info &gt; Admin atau langsung
          pada tab Peta saat mode Admin aktif.
        </div>
      )}

      <div
        className={`relative rounded-[24px] unj-card overflow-hidden bg-[var(--air)] ${
          calibrationMode || tapPickMode ? 'cursor-crosshair' : ''
        }`}
      >
        {tapPickMode && (
          <div className="absolute top-2.5 left-12 right-2.5 z-[500] rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
            {simulatePickMode
              ? 'Ketuk lokasi di Peta Nyata untuk titik awal simulasi GPS'
              : 'Ketuk lokasi di Peta Nyata untuk menentukan titik awalmu'}
          </div>
        )}

        {!tapPickMode && isLostSignal && gpsPosition && (
          <div className="absolute top-2.5 left-12 right-2.5 z-[500] rounded-2xl border border-[var(--border-subtle)] bg-[var(--merah)] px-3 py-2 text-[13px] font-bold text-[var(--text-on-merah)] text-center shadow-[var(--shadow-card)]">
            Sinyalnya hilang, aku tunggu ya
          </div>
        )}

        {!tapPickMode && !isLostSignal && isWeakSignal && gpsPosition && (
          <div className="absolute top-2.5 left-12 right-2.5 z-[500] rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
            Sinyal GPS lemah (akurasi {Math.round(gpsPosition.accuracy)} m) — animasi jalan
            otomatis dijeda
          </div>
        )}

        <div
          ref={containerRef}
          className={`w-full ${heightClassName} z-0`}
          aria-label="Peta nyata OpenStreetMap Kampus A UNJ"
        />

        {activeAvatarOnMap && !cameraFollowEnabled && onEnableCameraFollow && (
          <button
            type="button"
            onClick={onEnableCameraFollow}
            className="unj-btn-primary absolute right-2.5 bottom-7 z-[500] min-h-[44px] px-3.5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold flex items-center gap-1.5"
          >
            <Navigation className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
            <span>Ikuti Aku</span>
          </button>
        )}

        {!calibrationMode &&
          !hideBubbleSpeech &&
          !tapPickMode &&
          selectedLokasi &&
          onOpenDetail &&
          onOpenKomaSan &&
          onClearSelection && (
            <MapBubbleSpeech
              lokasi={selectedLokasi}
              companion={companion}
              outfit={outfit}
              hairVariant={hairVariant}
              almetPreset={almetPreset}
              almetOpenMode={almetOpenMode}
              hasLanyard={hasLanyard}
              anchor={null}
              showInlineAvatar
              onOpenDetail={onOpenDetail}
              onOpenKomaSan={onOpenKomaSan}
              onDismiss={onClearSelection}
            />
          )}
      </div>

      {/* Daftar kecil lokasi yang belum punya titik di peta nyata */}
      {!calibrationMode && uncalibratedLocations.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[var(--shadow-soft)]">
          <button
            type="button"
            onClick={() => setUncalibratedListOpen((prev) => !prev)}
            aria-expanded={uncalibratedListOpen}
            className="w-full min-h-[36px] flex items-center justify-between gap-2 text-[13px] font-bold text-[var(--text-secondary)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <MapPinOff className="w-4 h-4 text-[var(--text-merah)]" strokeWidth={2.25} aria-hidden="true" />
              <span>
                Belum punya titik di peta nyata ({uncalibratedLocations.length})
              </span>
            </span>
            {uncalibratedListOpen ? (
              <ChevronUp className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            )}
          </button>

          {uncalibratedListOpen && (
            <div className="mt-2 flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
              {uncalibratedLocations.map((lok) => (
                <button
                  key={lok.id}
                  type="button"
                  onClick={() => onSelectLokasi?.(lok)}
                  className={`min-h-[36px] px-3.5 rounded-full border text-[13px] font-bold transition-colors ${
                    lok.id === selectedLokasiId
                      ? 'border-transparent bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]'
                  }`}
                >
                  {lok.nama}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
