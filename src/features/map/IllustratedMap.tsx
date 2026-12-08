import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Coffee, Compass, LocateFixed, Minus, Navigation, Plus } from 'lucide-react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  HairVariantId,
  Kategori,
  Lokasi,
  OutfitId,
  WalkGraph,
} from '../../types';
import {
  MAP_IMAGE_HEIGHT,
  MAP_IMAGE_WIDTH,
  mapXYToPercent,
  percentToMapXY,
} from '../../lib/geo';
import type { MapProjectionResult } from '../../lib/geoToMap';
import { getNodeCoords, type PolylinePoint, validateWalkGraph } from '../../lib/routing';
import { type AvatarPose, ChibiAvatar } from '../avatar/CompanionAvatar';
import { MapBubbleSpeech, type CharacterAnchorPoint } from '../notes/MapBubbleSpeech';

export interface IllustratedWalkerState {
  x: number;
  y: number;
  pose: AvatarPose;
  facing: 'left' | 'right';
  walkPhase: number;
  speechText?: string;
}

interface IllustratedMapProps {
  allLocations: Lokasi[];
  visibleLocations: Lokasi[];
  selectedLokasiId: string | null;
  onSelectLokasi: (lokasi: Lokasi) => void;
  onOpenDetail: (lokasi: Lokasi) => void;
  onOpenKomaSan: (lokasi: Lokasi) => void;
  onClearSelection: () => void;
  companion: CompanionId;
  outfit: OutfitId;
  hairVariant?: HairVariantId;
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  calibrationMode?: boolean;
  snapToGrid?: boolean;
  onCalibrateIllustration?: (
    lokasiId: string,
    mapX: number,
    mapY: number,
    xPercent: number,
    yPercent: number,
  ) => void;
  routePoints?: PolylinePoint[] | null;
  routeStartPoint?: PolylinePoint | null;
  routeTargetLokasi?: Lokasi | null;
  walkerState?: IllustratedWalkerState | null;
  gpsActiveOnMap?: boolean;
  gpsAffineValid?: boolean;
  gpsProjection?: MapProjectionResult | null;
  gpsAccuracyMeters?: number | null;
  metersPerMapUnit?: number | null;
  isWeakSignal?: boolean;
  isLostSignal?: boolean;
  gpsMoving?: boolean;
  gpsFacing?: 'left' | 'right';
  showAccuracyCircle?: boolean;
  tapPickMode?: boolean;
  simulatePickMode?: boolean;
  onTapPickMapPoint?: (x: number, y: number) => void;
  cameraFollowEnabled?: boolean;
  onCameraFollowBreak?: () => void;
  onEnableCameraFollow?: () => void;
  reducedMotion?: boolean;
  hideBubbleSpeech?: boolean;
  // Admin Edit Jalur
  editGraphMode?: boolean;
  walkGraph?: WalkGraph;
  selectedGraphNodeId?: string | null;
  onGraphAddNode?: (x: number, y: number) => void;
  onGraphMoveNode?: (id: string, x: number, y: number) => void;
  onGraphSelectNode?: (id: string | null) => void;
  onGraphToggleEdge?: (fromId: string, toId: string) => void;
  heightClassName?: string;
}

interface TransformState {
  scale: number;
  x: number;
  y: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DEFAULT_TRANSFORM: TransformState = { scale: 1, x: 0, y: 0 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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

function MarkerKategoriGlyph({ kategori, size = 11 }: { kategori: Kategori; size?: number }) {
  switch (kategori) {
    case 'gedung':
      return <Building2 size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'fnb':
      return <Coffee size={size} strokeWidth={2.5} aria-hidden="true" />;
    case 'fasilitas':
      return <Compass size={size} strokeWidth={2.5} aria-hidden="true" />;
  }
}

function getLocationPercent(lokasi: Lokasi): { xPercent: number; yPercent: number } {
  if (
    typeof lokasi.xPercent === 'number' &&
    Number.isFinite(lokasi.xPercent) &&
    typeof lokasi.yPercent === 'number' &&
    Number.isFinite(lokasi.yPercent)
  ) {
    return { xPercent: lokasi.xPercent, yPercent: lokasi.yPercent };
  }
  return mapXYToPercent(lokasi.mapX, lokasi.mapY);
}

export function IllustratedMap({
  allLocations,
  visibleLocations,
  selectedLokasiId,
  onSelectLokasi,
  onOpenDetail,
  onOpenKomaSan,
  onClearSelection,
  companion,
  outfit,
  hairVariant = 1,
  accentColor,
  almetPreset,
  almetOpenMode,
  hasLanyard,
  calibrationMode = false,
  snapToGrid = true,
  onCalibrateIllustration,
  routePoints,
  routeStartPoint,
  routeTargetLokasi,
  walkerState,
  gpsActiveOnMap = false,
  gpsAffineValid = false,
  gpsProjection = null,
  gpsAccuracyMeters = null,
  metersPerMapUnit = null,
  isWeakSignal = false,
  isLostSignal = false,
  gpsMoving = false,
  gpsFacing = 'right',
  showAccuracyCircle = true,
  tapPickMode = false,
  simulatePickMode = false,
  onTapPickMapPoint,
  cameraFollowEnabled = false,
  onCameraFollowBreak,
  onEnableCameraFollow,
  reducedMotion = false,
  hideBubbleSpeech = false,
  editGraphMode = false,
  walkGraph,
  selectedGraphNodeId = null,
  onGraphAddNode,
  onGraphMoveNode,
  onGraphSelectNode,
  onGraphToggleEdge,
  heightClassName = 'h-[62vh] min-h-[420px] max-h-[600px]',
}: IllustratedMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<TransformState>(DEFAULT_TRANSFORM);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    x: number;
    y: number;
    tx: number;
    ty: number;
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number; midX: number; midY: number } | null>(
    null,
  );
  const buildingDragRef = useRef<{
    lokasiId: string;
    startClientX: number;
    startClientY: number;
    origMapX: number;
    origMapY: number;
    moved: boolean;
  } | null>(null);
  const nodeDragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const [viewportSize, setViewportSize] = useState<{ vw: number; vh: number }>({
    vw: 680,
    vh: 520,
  });
  const [zoomUi, setZoomUi] = useState(1);
  const [hoveredLokasiId, setHoveredLokasiId] = useState<string | null>(null);
  const [anchorPoint, setAnchorPoint] = useState<CharacterAnchorPoint | null>(null);
  const [dragOverride, setDragOverride] = useState<{
    id: string;
    mapX: number;
    mapY: number;
    xPercent: number;
    yPercent: number;
  } | null>(null);
  const [nodeDragOverride, setNodeDragOverride] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  // Hitung dimensi stage pas (fit-contain) di dalam viewport
  const stageLayout = useMemo(() => {
    const { vw, vh } = viewportSize;
    const baseScale = vw > 0 && vh > 0 ? Math.min(vw / MAP_IMAGE_WIDTH, vh / MAP_IMAGE_HEIGHT) : 1;
    const baseW = MAP_IMAGE_WIDTH * baseScale;
    const baseH = MAP_IMAGE_HEIGHT * baseScale;
    const baseOffsetX = (vw - baseW) / 2;
    const baseOffsetY = (vh - baseH) / 2;
    return { vw, vh, baseScale, baseW, baseH, baseOffsetX, baseOffsetY };
  }, [viewportSize]);

  const stageLayoutRef = useRef(stageLayout);
  stageLayoutRef.current = stageLayout;

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const updateSize = () => {
      const rect = vp.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ vw: rect.width, vh: rect.height });
      }
    };
    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(vp);
    return () => observer.disconnect();
  }, []);

  const visibleIdSet = useMemo(
    () => new Set(visibleLocations.map((l) => l.id)),
    [visibleLocations],
  );

  const selectedLokasi = useMemo(
    () => allLocations.find((l) => l.id === selectedLokasiId) ?? null,
    [allLocations, selectedLokasiId],
  );

  const graphValidation = useMemo(
    () => (editGraphMode && walkGraph ? validateWalkGraph(walkGraph) : null),
    [editGraphMode, walkGraph],
  );

  const charCoords = useMemo(() => {
    if (!selectedLokasi) return null;
    const { xPercent, yPercent } = getLocationPercent(selectedLokasi);
    const pt = percentToMapXY(xPercent, yPercent);
    const placeLeft = pt.mapX > MAP_IMAGE_WIDTH - 160;
    return {
      x: placeLeft ? Math.max(70, pt.mapX - 42) : pt.mapX + 38,
      y: Math.max(95, pt.mapY + 8),
    };
  }, [selectedLokasi]);

  const recomputeAnchor = useCallback(() => {
    const vp = viewportRef.current;
    if (
      !vp ||
      !charCoords ||
      !selectedLokasi ||
      calibrationMode ||
      editGraphMode ||
      hideBubbleSpeech
    ) {
      setAnchorPoint(null);
      return;
    }
    const { vw, vh, baseScale, baseOffsetX, baseOffsetY } = stageLayoutRef.current;
    if (vw === 0 || vh === 0) return;

    const t = transformRef.current;
    const txX = charCoords.x * t.scale + t.x;
    const txY = charCoords.y * t.scale + t.y;

    const pxX = baseOffsetX + txX * baseScale;
    const pxY = baseOffsetY + txY * baseScale;

    let aboveCount = 0;
    let belowCount = 0;
    for (const lok of visibleLocations) {
      if (lok.id === selectedLokasi.id) continue;
      if (Math.abs(lok.mapX - charCoords.x) < 150) {
        if (lok.mapY < charCoords.y && charCoords.y - lok.mapY < 200) {
          aboveCount += 1;
        } else if (lok.mapY > charCoords.y && lok.mapY - charCoords.y < 200) {
          belowCount += 1;
        }
      }
    }

    const preferBelow = pxY < 195 ? true : pxY > vh - 190 ? false : aboveCount > belowCount;

    setAnchorPoint({
      x: pxX,
      y: pxY,
      width: vw,
      height: vh,
      preferBelow,
    });
  }, [calibrationMode, charCoords, editGraphMode, hideBubbleSpeech, selectedLokasi, visibleLocations]);

  useEffect(() => {
    recomputeAnchor();
  }, [recomputeAnchor, viewportSize]);

  const applyTransformToDom = useCallback(
    (next: TransformState) => {
      transformRef.current = next;
      const { baseScale, baseOffsetX, baseOffsetY } = stageLayoutRef.current;
      if (stageRef.current) {
        const pxX = baseOffsetX + next.x * baseScale;
        const pxY = baseOffsetY + next.y * baseScale;
        stageRef.current.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0) scale(${next.scale.toFixed(3)})`;
      }
      setZoomUi((prev) => {
        const prevThreshold = Math.round(prev * 6);
        const nextThreshold = Math.round(next.scale * 6);
        if (prevThreshold !== nextThreshold || Math.abs(prev - next.scale) >= 0.06) {
          return Number(next.scale.toFixed(2));
        }
        return prev;
      });
      if (selectedLokasiId && !hideBubbleSpeech) {
        recomputeAnchor();
      }
    },
    [hideBubbleSpeech, recomputeAnchor, selectedLokasiId],
  );

  // Pastikan transform CSS stage tersinkron setiap kali ukuran viewport berubah
  useEffect(() => {
    applyTransformToDom(transformRef.current);
  }, [applyTransformToDom, stageLayout]);

  // Fokus otomatis ke titik saat lokasi dipilih dari kolom pencarian / kartu
  const focusLocation = useCallback(
    (lok: Lokasi, targetScale?: number) => {
      const { xPercent, yPercent } = getLocationPercent(lok);
      const pt = percentToMapXY(xPercent, yPercent);
      const current = transformRef.current;
      const nextScale = targetScale ?? Math.max(current.scale, 1.35);
      const nextX = clamp(
        MAP_IMAGE_WIDTH / 2 - pt.mapX * nextScale,
        MAP_IMAGE_WIDTH * (1 - nextScale) - 120,
        120,
      );
      const nextY = clamp(
        MAP_IMAGE_HEIGHT / 2 - pt.mapY * nextScale,
        MAP_IMAGE_HEIGHT * (1 - nextScale) - 120,
        120,
      );
      applyTransformToDom({ scale: nextScale, x: nextX, y: nextY });
    },
    [applyTransformToDom],
  );

  // Fokus halus saat kamera mengikuti karakter berjalan atau posisi GPS
  const focusPoint = useMemo(() => {
    if (walkerState) return { x: walkerState.x, y: walkerState.y };
    if (gpsActiveOnMap && gpsAffineValid && gpsProjection) {
      return { x: gpsProjection.x, y: gpsProjection.y };
    }
    return null;
  }, [gpsActiveOnMap, gpsAffineValid, gpsProjection, walkerState]);

  useEffect(() => {
    if (!cameraFollowEnabled || !focusPoint) return;
    const current = transformRef.current;
    const targetScale = Math.max(current.scale, 1.45);
    const targetX = clamp(
      MAP_IMAGE_WIDTH / 2 - focusPoint.x * targetScale,
      MAP_IMAGE_WIDTH * (1 - targetScale) - 80,
      80,
    );
    const targetY = clamp(
      MAP_IMAGE_HEIGHT / 2 - focusPoint.y * targetScale,
      MAP_IMAGE_HEIGHT * (1 - targetScale) - 80,
      80,
    );
    const lerp = reducedMotion ? 1 : 0.25;
    applyTransformToDom({
      scale: current.scale + (targetScale - current.scale) * lerp,
      x: current.x + (targetX - current.x) * lerp,
      y: current.y + (targetY - current.y) * lerp,
    });
  }, [applyTransformToDom, cameraFollowEnabled, focusPoint, reducedMotion]);

  const clientToMapCoords = useCallback((clientX: number, clientY: number): PolylinePoint | null => {
    const vp = viewportRef.current;
    if (!vp) return null;
    const rect = vp.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const { baseScale, baseOffsetX, baseOffsetY } = stageLayoutRef.current;
    const vbX = (clientX - rect.left - baseOffsetX) / baseScale;
    const vbY = (clientY - rect.top - baseOffsetY) / baseScale;
    const t = transformRef.current;
    return {
      x: clamp(Math.round((vbX - t.x) / t.scale), 16, MAP_IMAGE_WIDTH - 16),
      y: clamp(Math.round((vbY - t.y) / t.scale), 16, MAP_IMAGE_HEIGHT - 16),
    };
  }, []);

  const zoomByFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const vp = viewportRef.current;
      const current = transformRef.current;
      const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
      if (!vp || Math.abs(nextScale - current.scale) < 0.001) {
        return;
      }

      const rect = vp.getBoundingClientRect();
      const { baseScale, baseOffsetX, baseOffsetY } = stageLayoutRef.current;
      const cx =
        clientX !== undefined
          ? (clientX - rect.left - baseOffsetX) / baseScale
          : MAP_IMAGE_WIDTH / 2;
      const cy =
        clientY !== undefined
          ? (clientY - rect.top - baseOffsetY) / baseScale
          : MAP_IMAGE_HEIGHT / 2;

      const ratio = nextScale / current.scale;
      const nextX = cx - (cx - current.x) * ratio;
      const nextY = cy - (cy - current.y) * ratio;

      applyTransformToDom({ scale: nextScale, x: nextX, y: nextY });
    },
    [applyTransformToDom],
  );

  const handleReset = useCallback(() => {
    applyTransformToDom(DEFAULT_TRANSFORM);
  }, [applyTransformToDom]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      zoomByFactor(factor, e.clientX, e.clientY);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomByFactor]);

  const handleStartBuildingDrag = useCallback(
    (lokasi: Lokasi, e: React.PointerEvent<HTMLButtonElement>) => {
      if (!calibrationMode) return;
      e.stopPropagation();
      viewportRef.current?.setPointerCapture(e.pointerId);
      const pct = getLocationPercent(lokasi);
      const pt = percentToMapXY(pct.xPercent, pct.yPercent);
      buildingDragRef.current = {
        lokasiId: lokasi.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origMapX: pt.mapX,
        origMapY: pt.mapY,
        moved: false,
      };
      onSelectLokasi(lokasi);
    },
    [calibrationMode, onSelectLokasi],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    if (target.closest('[data-graph-node="true"]') || target.closest('[data-map-control="true"]')) {
      return;
    }
    if (!editGraphMode && !tapPickMode && target.closest('[data-map-pin="true"]')) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        tx: transformRef.current.x,
        ty: transformRef.current.y,
        moved: false,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = {
        dist,
        scale: transformRef.current.scale,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { baseScale } = stageLayoutRef.current;
    if (baseScale <= 0) return;

    if (nodeDragRef.current && editGraphMode) {
      const nd = nodeDragRef.current;
      const dxPx = e.clientX - nd.startClientX;
      const dyPx = e.clientY - nd.startClientY;
      if (Math.hypot(dxPx, dyPx) > 3) {
        nd.moved = true;
      }
      const scaleFactor = baseScale * transformRef.current.scale;
      let nextX = clamp(nd.origX + dxPx / scaleFactor, 16, MAP_IMAGE_WIDTH - 16);
      let nextY = clamp(nd.origY + dyPx / scaleFactor, 16, MAP_IMAGE_HEIGHT - 16);
      if (snapToGrid) {
        nextX = Math.round(nextX / 5) * 5;
        nextY = Math.round(nextY / 5) * 5;
      } else {
        nextX = Math.round(nextX);
        nextY = Math.round(nextY);
      }
      setNodeDragOverride({ id: nd.nodeId, x: nextX, y: nextY });
      return;
    }

    if (buildingDragRef.current && calibrationMode) {
      const b = buildingDragRef.current;
      const dxPx = e.clientX - b.startClientX;
      const dyPx = e.clientY - b.startClientY;
      if (Math.hypot(dxPx, dyPx) > 3) {
        b.moved = true;
      }
      const scaleFactor = baseScale * transformRef.current.scale;
      let nextX = clamp(b.origMapX + dxPx / scaleFactor, 20, MAP_IMAGE_WIDTH - 20);
      let nextY = clamp(b.origMapY + dyPx / scaleFactor, 20, MAP_IMAGE_HEIGHT - 20);
      if (snapToGrid) {
        nextX = Math.round(nextX / 4) * 4;
        nextY = Math.round(nextY / 4) * 4;
      } else {
        nextX = Math.round(nextX);
        nextY = Math.round(nextY);
      }
      const pct = mapXYToPercent(nextX, nextY);
      setDragOverride({
        id: b.lokasiId,
        mapX: nextX,
        mapY: nextY,
        xPercent: pct.xPercent,
        yPercent: pct.yPercent,
      });
      return;
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 5) {
        dragStartRef.current.moved = true;
        if (cameraFollowEnabled) {
          onCameraFollowBreak?.();
        }
      }
      applyTransformToDom({
        scale: transformRef.current.scale,
        x: dragStartRef.current.tx + dx / baseScale,
        y: dragStartRef.current.ty + dy / baseScale,
      });
    } else if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartRef.current.dist > 0) {
        const ratio = dist / pinchStartRef.current.dist;
        const targetScale = clamp(pinchStartRef.current.scale * ratio, MIN_SCALE, MAX_SCALE);
        const factor = targetScale / transformRef.current.scale;
        zoomByFactor(factor, pinchStartRef.current.midX, pinchStartRef.current.midY);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current) {
      const nd = nodeDragRef.current;
      nodeDragRef.current = null;
      if (nd.moved && nodeDragOverride && nodeDragOverride.id === nd.nodeId && onGraphMoveNode) {
        onGraphMoveNode(nd.nodeId, nodeDragOverride.x, nodeDragOverride.y);
      } else if (!nd.moved) {
        if (selectedGraphNodeId && selectedGraphNodeId !== nd.nodeId && onGraphToggleEdge) {
          onGraphToggleEdge(selectedGraphNodeId, nd.nodeId);
          onGraphSelectNode?.(nd.nodeId);
        } else {
          onGraphSelectNode?.(selectedGraphNodeId === nd.nodeId ? null : nd.nodeId);
        }
      }
      setNodeDragOverride(null);
      return;
    }

    if (buildingDragRef.current) {
      const b = buildingDragRef.current;
      buildingDragRef.current = null;
      if (b.moved && dragOverride && dragOverride.id === b.lokasiId && onCalibrateIllustration) {
        onCalibrateIllustration(
          b.lokasiId,
          dragOverride.mapX,
          dragOverride.mapY,
          dragOverride.xPercent,
          dragOverride.yPercent,
        );
      }
      setDragOverride(null);
      return;
    }

    const wasSingleEmptyTap =
      pointersRef.current.size === 1 && dragStartRef.current && !dragStartRef.current.moved;

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        tx: transformRef.current.x,
        ty: transformRef.current.y,
        moved: true,
      };
    } else if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      if (wasSingleEmptyTap) {
        if (tapPickMode && onTapPickMapPoint) {
          const coords = clientToMapCoords(e.clientX, e.clientY);
          if (coords) {
            onTapPickMapPoint(coords.x, coords.y);
          }
          return;
        }
        if (editGraphMode && onGraphAddNode) {
          const coords = clientToMapCoords(e.clientX, e.clientY);
          if (coords) {
            onGraphAddNode(
              snapToGrid ? Math.round(coords.x / 5) * 5 : coords.x,
              snapToGrid ? Math.round(coords.y / 5) * 5 : coords.y,
            );
          }
          return;
        }
        if (selectedLokasiId) {
          onClearSelection();
        }
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 65;
    const current = transformRef.current;
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        applyTransformToDom({ ...current, y: current.y + step });
        break;
      case 'ArrowDown':
        e.preventDefault();
        applyTransformToDom({ ...current, y: current.y - step });
        break;
      case 'ArrowLeft':
        e.preventDefault();
        applyTransformToDom({ ...current, x: current.x + step });
        break;
      case 'ArrowRight':
        e.preventDefault();
        applyTransformToDom({ ...current, x: current.x - step });
        break;
      case '+':
      case '=':
        e.preventDefault();
        zoomByFactor(1.22);
        break;
      case '-':
      case '_':
        e.preventDefault();
        zoomByFactor(0.82);
        break;
    }
  };

  const polylineAttr = useMemo(() => {
    if (!routePoints || routePoints.length < 2) return '';
    return routePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }, [routePoints]);

  const gpsAccuracyRadiusPx = useMemo(() => {
    if (!gpsAccuracyMeters || !metersPerMapUnit || metersPerMapUnit <= 0) {
      return 22;
    }
    return clamp(gpsAccuracyMeters / metersPerMapUnit, 14, 72);
  }, [gpsAccuracyMeters, metersPerMapUnit]);

  const graphNodeMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    if (!walkGraph) return m;
    for (const n of walkGraph.nodes) {
      if (nodeDragOverride && nodeDragOverride.id === n.id) {
        m.set(n.id, { x: nodeDragOverride.x, y: nodeDragOverride.y });
      } else {
        m.set(n.id, getNodeCoords(n));
      }
    }
    return m;
  }, [nodeDragOverride, walkGraph]);

  const routeEndPoint =
    routePoints && routePoints.length > 0 ? routePoints[routePoints.length - 1] : null;
  const activeAvatarOnMap = Boolean(
    walkerState || (gpsActiveOnMap && gpsAffineValid && gpsProjection),
  );

  // Jaga ukuran pin proporsional dan tidak berdesakan saat zoom in
  const markerCounterScale = clamp(1 / Math.pow(zoomUi, 0.72), 0.34, 1);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Kanvas peta denah interaktif Kampus A UNJ. Geser untuk menelusuri dan tekan plus atau minus untuk memperbesar."
      className="relative rounded-[24px] unj-card bg-[#136629] overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
    >
      {/* Banner status di atas peta */}
      {tapPickMode && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
          {simulatePickMode
            ? 'Ketuk titik di denah untuk menempatkan posisi simulasi GPS'
            : 'Ketuk titik jalan atau area di denah untuk menentukan posisi awalmu'}
        </div>
      )}

      {!tapPickMode && isLostSignal && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--merah)] px-3 py-2 text-[13px] font-bold text-[var(--text-on-merah)] text-center shadow-[var(--shadow-card)]">
          Sinyalnya hilang, aku tunggu ya
        </div>
      )}

      {!tapPickMode && !isLostSignal && gpsActiveOnMap && !gpsAffineValid && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] shadow-[var(--shadow-card)]">
          Kalibrasi peta belum lengkap — titik GPS belum bisa dipetakan di Denah Kampus (perlu
          minimal 3 lokasi terverifikasi di Peta Nyata).
        </div>
      )}

      {!tapPickMode && !isLostSignal && gpsActiveOnMap && gpsAffineValid && isWeakSignal && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
          Sinyal GPS lemah — animasi jalan otomatis dijeda sementara
        </div>
      )}

      {/* Viewport Pan & Zoom Peta Denah */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={(e) => {
          const target = e.target as Element;
          if (target.closest('[data-map-pin="true"]') || target.closest('[data-map-control="true"]')) {
            return;
          }
          zoomByFactor(transformRef.current.scale >= 2.2 ? 0.6 : 1.45, e.clientX, e.clientY);
        }}
        className={`relative w-full ${heightClassName} overflow-hidden touch-none select-none ${
          tapPickMode || editGraphMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Stage terikat persis ke ukuran denah asli agar koordinat persentase X/Y terkunci rapi */}
        <div
          ref={stageRef}
          style={{
            width: `${stageLayout.baseW}px`,
            height: `${stageLayout.baseH}px`,
            transformOrigin: '0 0',
          }}
          className="relative will-change-transform"
        >
          {/* 1. Lapisan Gambar Denah Asli (tanpa distorsi / perubahan warna bangunan) */}
          <img
            src="/assets/aistudio/UNJ_Campus_Illustrated_Map_30c61720.png"
            alt="Denah Kampus A Universitas Negeri Jakarta Rawamangun"
            draggable={false}
            className="w-full h-full block object-fill select-none pointer-events-none"
          />

          {/* 2. Lapisan SVG overlay untuk jalur rute, graph jalan kaki admin, GPS, dan karakter berjalan */}
          <svg
            viewBox={`0 0 ${MAP_IMAGE_WIDTH} ${MAP_IMAGE_HEIGHT}`}
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            {/* Lapisan Edit Jalur Admin */}
            {editGraphMode && walkGraph && (
              <g className="pointer-events-auto">
                {walkGraph.edges.map((edge, idx) => {
                  const a = graphNodeMap.get(edge.from);
                  const b = graphNodeMap.get(edge.to);
                  if (!a || !b) return null;
                  const highlight =
                    selectedGraphNodeId === edge.from || selectedGraphNodeId === edge.to;
                  return (
                    <line
                      key={`${edge.from}-${edge.to}-${idx}`}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={highlight ? '#C92030' : '#0A331A'}
                      strokeWidth={highlight ? 5 : 3.5}
                      strokeLinecap="round"
                      strokeOpacity={0.88}
                    />
                  );
                })}

                {walkGraph.nodes.map((node) => {
                  const coords = graphNodeMap.get(node.id) ?? getNodeCoords(node);
                  const isSelectedNode = selectedGraphNodeId === node.id;
                  const isIsolated = graphValidation?.isolatedNodeIds.includes(node.id);
                  return (
                    <g
                      key={node.id}
                      data-graph-node="true"
                      transform={`translate(${coords.x}, ${coords.y})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        viewportRef.current?.setPointerCapture(e.pointerId);
                        nodeDragRef.current = {
                          nodeId: node.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: coords.x,
                          origY: coords.y,
                          moved: false,
                        };
                      }}
                      className="cursor-pointer"
                    >
                      <circle cx="0" cy="0" r="18" fill="transparent" />
                      <circle
                        cx="0"
                        cy="0"
                        r={isSelectedNode ? 10 : 7}
                        fill={isSelectedNode || isIsolated ? '#C92030' : '#F4C842'}
                        stroke="#0A331A"
                        strokeWidth="2.5"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Garis rute jalan kaki (#C92030 dashed rounded) */}
            {polylineAttr && (
              <g>
                <polyline
                  points={polylineAttr}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.92}
                />
                <polyline
                  points={polylineAttr}
                  fill="none"
                  stroke="#C92030"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="11 7"
                  className={!reducedMotion ? 'route-polyline-animated' : undefined}
                />
                {routeStartPoint && (
                  <circle
                    cx={routeStartPoint.x}
                    cy={routeStartPoint.y}
                    r="8"
                    fill="#134E2B"
                    stroke="#FFFDF8"
                    strokeWidth="2.5"
                  />
                )}
                {routeEndPoint && (
                  <g transform={`translate(${routeEndPoint.x}, ${routeEndPoint.y})`}>
                    <circle cx="0" cy="0" r="10" fill="#C92030" stroke="#FFFDF8" strokeWidth="2.5" />
                    <circle cx="0" cy="0" r="4" fill="#F4C842" />
                  </g>
                )}
              </g>
            )}

            {/* Lingkaran akurasi GPS / Panah luar batas */}
            {gpsActiveOnMap && gpsAffineValid && gpsProjection && (
              <g>
                {showAccuracyCircle && !gpsProjection.clamped && (
                  <circle
                    cx={gpsProjection.x}
                    cy={gpsProjection.y}
                    r={gpsAccuracyRadiusPx}
                    fill="#134E2B"
                    fillOpacity={0.16}
                    stroke="#134E2B"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                )}
                {gpsProjection.clamped && (
                  <g
                    transform={`translate(${gpsProjection.x}, ${gpsProjection.y}) rotate(${gpsProjection.edgeAngleDeg})`}
                  >
                    <circle cx="0" cy="0" r="14" fill="#134E2B" stroke="#FFFDF8" strokeWidth="2.5" />
                    <path d="M -3 -5 L 7 0 L -3 5 Z" fill="#F4C842" />
                  </g>
                )}
              </g>
            )}

            {/* Karakter pendamping berjalan / GPS / menatap gedung terpilih */}
            {!calibrationMode && !editGraphMode && walkerState ? (
              <ChibiAvatar
                mode="svg-group"
                companion={companion}
                outfit={outfit}
                hairVariant={hairVariant}
                accentColor={accentColor}
                almetPreset={almetPreset}
                almetOpenMode={almetOpenMode}
                hasLanyard={hasLanyard}
                pose={walkerState.pose}
                facing={walkerState.facing}
                walkPhase={walkerState.walkPhase}
                reducedMotion={reducedMotion}
                expression={
                  walkerState.pose === 'sorak'
                    ? 'ceria'
                    : isLostSignal
                      ? 'bingung'
                      : 'senang'
                }
                x={walkerState.x}
                y={walkerState.y}
                scale={0.62}
                speechText={
                  isLostSignal ? 'Sinyalnya hilang, aku tunggu ya' : walkerState.speechText
                }
              />
            ) : !calibrationMode &&
              !editGraphMode &&
              gpsActiveOnMap &&
              gpsAffineValid &&
              gpsProjection &&
              !gpsProjection.clamped ? (
              <g
                style={{
                  transform: `translate(${gpsProjection.x}px, ${gpsProjection.y}px)`,
                  transition: reducedMotion ? undefined : 'transform 400ms ease-out',
                }}
              >
                <ChibiAvatar
                  mode="svg-group"
                  companion={companion}
                  outfit={outfit}
                  hairVariant={hairVariant}
                  accentColor={accentColor}
                  almetPreset={almetPreset}
                  almetOpenMode={almetOpenMode}
                  hasLanyard={hasLanyard}
                  pose={gpsMoving && !reducedMotion && !isWeakSignal && !isLostSignal ? 'jalan' : 'diam'}
                  facing={gpsFacing}
                  reducedMotion={reducedMotion}
                  expression={isLostSignal ? 'bingung' : 'ceria'}
                  x={0}
                  y={0}
                  scale={0.6}
                  speechText={
                    isLostSignal ? 'Sinyalnya hilang, aku tunggu ya' : 'Posisimu di sini'
                  }
                />
              </g>
            ) : (
              !calibrationMode &&
              !editGraphMode &&
              !hideBubbleSpeech &&
              selectedLokasi &&
              charCoords && (
                <ChibiAvatar
                  mode="svg-group"
                  companion={companion}
                  outfit={outfit}
                  hairVariant={hairVariant}
                  accentColor={accentColor}
                  almetPreset={almetPreset}
                  almetOpenMode={almetOpenMode}
                  hasLanyard={hasLanyard}
                  pose="diam"
                  reducedMotion={reducedMotion}
                  expression={selectedLokasi.bubbleNotes.length > 0 ? 'ceria' : 'bingung'}
                  x={charCoords.x}
                  y={charCoords.y}
                  scale={0.58}
                />
              )
            )}
          </svg>

          {/* 3. Lapisan Pin Interaktif berbasis Koordinat Persentase (xPercent, yPercent) */}
          <div className="absolute inset-0 pointer-events-none">
            {allLocations.map((lokasi) => {
              const isVisible = visibleIdSet.has(lokasi.id);
              const isSelected =
                lokasi.id === selectedLokasiId || lokasi.id === routeTargetLokasi?.id;
              const isHovered = lokasi.id === hoveredLokasiId;
              const pct =
                dragOverride && dragOverride.id === lokasi.id
                  ? { xPercent: dragOverride.xPercent, yPercent: dragOverride.yPercent }
                  : getLocationPercent(lokasi);

              const bg = getMarkerColor(lokasi.kategori, isSelected);
              const isYellowPin = !isSelected && lokasi.kategori === 'fnb';
              const showCompactLabel =
                isSelected ||
                isHovered ||
                calibrationMode ||
                (isVisible && visibleLocations.length <= 4);
              const disabledPin = editGraphMode || tapPickMode;

              return (
                <button
                  key={lokasi.id}
                  type="button"
                  data-map-pin="true"
                  disabled={disabledPin}
                  aria-label={`${lokasi.nama}${lokasi.fakultasUnit ? ` — ${lokasi.fakultasUnit}` : ''}${!isVisible ? ' (di luar filter)' : ''}`}
                  aria-pressed={isSelected}
                  onPointerEnter={() => setHoveredLokasiId(lokasi.id)}
                  onPointerLeave={() =>
                    setHoveredLokasiId((curr) => (curr === lokasi.id ? null : curr))
                  }
                  onPointerDown={(e) => {
                    if (calibrationMode) {
                      handleStartBuildingDrag(lokasi, e);
                    }
                  }}
                  onClick={(e) => {
                    if (disabledPin) return;
                    e.stopPropagation();
                    onSelectLokasi(lokasi);
                    if (!calibrationMode && zoomUi < 1.35) {
                      focusLocation(lokasi, 1.45);
                    }
                  }}
                  style={{
                    left: `${pct.xPercent}%`,
                    top: `${pct.yPercent}%`,
                    transform: `translate(-50%, -50%) scale(${markerCounterScale})`,
                    zIndex: isSelected ? 25 : isHovered ? 20 : isVisible ? 10 : 5,
                  }}
                  className={`group absolute pointer-events-auto focus:outline-none ${
                    calibrationMode ? 'cursor-move' : 'cursor-pointer'
                  } ${isVisible || isSelected ? 'opacity-100' : 'opacity-25'} transition-opacity duration-150`}
                >
                  {/* Area sentuh tetap memadai tanpa membuat ikon pin tampak penuh/sesak */}
                  <span className="relative flex items-center justify-center w-8 h-8">
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-[#C92030]/35 animate-ping"
                      />
                    )}
                    <span
                      style={{
                        backgroundColor: bg,
                        color: isYellowPin ? '#0A331A' : '#FFFDF8',
                      }}
                      className={`relative flex items-center justify-center rounded-full border-2 shadow-[0_2px_6px_rgba(10,51,26,0.35)] transition-transform duration-150 group-hover:scale-110 ${
                        isSelected
                          ? 'w-7 h-7 border-[#FFFDF8] ring-2 ring-[#C92030]/60 scale-110'
                          : 'w-[22px] h-[22px] border-[#FFFDF8]'
                      }`}
                    >
                      <MarkerKategoriGlyph
                        kategori={lokasi.kategori}
                        size={isSelected ? 13 : 11}
                      />
                    </span>

                    {showCompactLabel && (
                      <span
                        className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-[0_3px_10px_rgba(10,51,26,0.22)] border ${
                          isSelected
                            ? 'bg-[#0A331A] text-[#F4C842] border-[#F4C842]'
                            : 'bg-[#FFFDF8]/95 text-[#0A331A] border-[#134E2B]/25'
                        }`}
                      >
                        {lokasi.nama}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {!calibrationMode && !editGraphMode && !hideBubbleSpeech && !tapPickMode && (
        <MapBubbleSpeech
          lokasi={selectedLokasi}
          companion={companion}
          outfit={outfit}
          hairVariant={hairVariant}
          almetPreset={almetPreset}
          almetOpenMode={almetOpenMode}
          hasLanyard={hasLanyard}
          anchor={anchorPoint}
          onOpenDetail={onOpenDetail}
          onOpenKomaSan={onOpenKomaSan}
          onDismiss={onClearSelection}
        />
      )}

      {/* Kontrol Bulat Peta */}
      <div
        data-map-control="true"
        className="absolute right-3 bottom-3 flex flex-col gap-2 z-20"
      >
        {activeAvatarOnMap && !cameraFollowEnabled && onEnableCameraFollow && (
          <button
            type="button"
            onClick={onEnableCameraFollow}
            aria-label="Ikuti karakter"
            className="unj-btn-primary min-h-[44px] px-3.5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold flex items-center justify-center gap-1.5"
          >
            <Navigation className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
            <span>Ikuti Aku</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset zoom dan pusatkan denah"
          className="unj-btn min-h-[42px] min-w-[42px] w-[42px] h-[42px] rounded-full bg-[var(--bg-surface)] text-[var(--teal)] flex items-center justify-center self-end"
        >
          <LocateFixed className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1.28)}
          aria-label="Perbesar denah (Zoom In)"
          className="unj-btn min-h-[42px] min-w-[42px] w-[42px] h-[42px] rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center self-end"
        >
          <Plus className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(0.78)}
          aria-label="Perkecil denah (Zoom Out)"
          className="unj-btn min-h-[42px] min-w-[42px] w-[42px] h-[42px] rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center self-end"
        >
          <Minus className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>

      {/* Info skala ringkas */}
      <div className="font-display absolute left-3 bottom-3 z-20 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-1 text-[13px] font-bold text-[var(--text-primary)] tabular-nums pointer-events-none shadow-[var(--shadow-soft)]">
        {Math.round(zoomUi * 100)}%
      </div>
    </div>
  );
}
