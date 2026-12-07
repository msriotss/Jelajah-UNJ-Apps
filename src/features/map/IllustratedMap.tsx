import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Minus, Navigation, Plus } from 'lucide-react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  Kategori,
  Lokasi,
  OutfitId,
  WalkGraph,
} from '../../types';
import { MAP_IMAGE_HEIGHT, MAP_IMAGE_WIDTH } from '../../lib/geo';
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
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  calibrationMode?: boolean;
  snapToGrid?: boolean;
  onCalibrateIllustration?: (lokasiId: string, mapX: number, mapY: number) => void;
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
const MAX_SCALE = 3;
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

function getBlockDimensions(lokasi: Lokasi): { w: number; h: number; isLarge: boolean } {
  const name = lokasi.nama.toLowerCase();
  if (name.includes('lapangan') || name.includes('plaza'))
    return { w: 120, h: 64, isLarge: true };
  if (name.includes('perpustakaan')) return { w: 118, h: 52, isLarge: true };
  if (name.includes('sfd') || name.includes('dewi sartika') || name.includes('kartini'))
    return { w: 108, h: 52, isLarge: true };
  if (name.includes('ki hajar') || name.includes('bung hatta') || name.includes('fakultas teknik'))
    return { w: 112, h: 48, isLarge: true };
  if (name.includes('rektorat') || name.includes('latief') || name.includes('fmipa'))
    return { w: 94, h: 48, isLarge: true };
  if (name.includes('teater')) return { w: 88, h: 54, isLarge: true };
  return { w: 76, h: 40, isLarge: false };
}

const StaticCampusEnvironment = memo(function StaticCampusEnvironment() {
  return (
    <g>
      {/* Latar langit peta kertas datar + bingkai luar krem berbingkai garis spidol */}
      <rect x="0" y="0" width={MAP_IMAGE_WIDTH} height={MAP_IMAGE_HEIGHT} fill="var(--air)" />
      <rect
        x="16"
        y="16"
        width={MAP_IMAGE_WIDTH - 32}
        height={MAP_IMAGE_HEIGHT - 32}
        rx="32"
        fill="var(--krem)"
        stroke="var(--border-card)"
        strokeWidth="6"
      />
      <rect
        x="28"
        y="28"
        width={MAP_IMAGE_WIDTH - 56}
        height={MAP_IMAGE_HEIGHT - 56}
        rx="24"
        fill="var(--air)"
        stroke="var(--border-card)"
        strokeWidth="3"
      />

      {/* Awan datar gaya spidol di langit atas */}
      <g fill="var(--bg-surface-alt)" stroke="var(--border-card)" strokeWidth="2.5">
        <g transform="translate(190, 125)">
          <circle cx="0" cy="0" r="30" stroke="none" />
          <circle cx="34" cy="-8" r="36" stroke="none" />
          <circle cx="70" cy="2" r="26" stroke="none" />
          <rect x="-26" y="0" width="120" height="30" rx="15" />
        </g>
        <g transform="translate(560, 105)">
          <circle cx="0" cy="0" r="25" stroke="none" />
          <circle cx="30" cy="-6" r="31" stroke="none" />
          <circle cx="58" cy="4" r="23" stroke="none" />
          <rect x="-22" y="2" width="102" height="26" rx="13" />
        </g>
        <g transform="translate(880, 130)">
          <circle cx="0" cy="0" r="28" stroke="none" />
          <circle cx="34" cy="-10" r="34" stroke="none" />
          <circle cx="66" cy="2" r="24" stroke="none" />
          <rect x="-24" y="0" width="112" height="28" rx="14" />
        </g>
      </g>

      {/* Area taman hijau Kampus A datar */}
      <rect
        x="58"
        y="328"
        width="1014"
        height="822"
        rx="32"
        fill="var(--taman)"
        stroke="var(--border-card)"
        strokeWidth="4"
      />
      <ellipse cx="315" cy="580" rx="115" ry="70" fill="#2E7D4B" opacity="0.22" />
      <ellipse cx="860" cy="640" rx="135" ry="85" fill="#2E7D4B" opacity="0.2" />
      <ellipse cx="645" cy="840" rx="110" ry="64" fill="#2E7D4B" opacity="0.22" />

      {/* Kolam taman kampus (datar, outline spidol) */}
      <g transform="translate(658, 842)">
        <ellipse
          cx="0"
          cy="0"
          rx="54"
          ry="32"
          fill="var(--air)"
          stroke="var(--border-card)"
          strokeWidth="3.5"
        />
        <ellipse cx="-10" cy="-6" rx="22" ry="8" fill="#FFFFFF" opacity="0.45" />
      </g>

      {/* Jalan internal sejajar 100% dengan graf jalan kaki */}
      <g
        fill="none"
        stroke="var(--jalan-peta)"
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 155 445 H 556 V 490 H 925 V 555" />
        <path d="M 408 288 V 935" />
        <path d="M 556 288 V 490 H 572 V 738" />
        <path d="M 215 445 V 1198" />
        <path d="M 746 490 V 738 H 772 V 1198" />
        <path d="M 215 738 H 772" />
        <path d="M 408 660 L 446 688 L 491 702 L 536 688 L 572 660" />
        <path d="M 215 935 H 772" />
        <path d="M 532 738 V 1198" />
        <path d="M 485 935 V 1198" />
      </g>
      <g
        fill="none"
        stroke="#F4C842"
        strokeWidth="3"
        strokeDasharray="12 10"
        strokeLinecap="round"
      >
        <path d="M 155 445 H 556 V 490 H 925" />
        <path d="M 408 288 V 935" />
        <path d="M 556 288 V 490 H 572 V 738" />
        <path d="M 215 445 V 1165" />
        <path d="M 215 738 H 772" />
        <path d="M 215 935 H 772" />
        <path d="M 532 738 V 1165" />
        <path d="M 772 738 V 1165" />
      </g>

      {/* Rumpun pohon datar bergaris spidol */}
      <g>
        {[
          { x: 108, y: 392, r: 24, c: '#2E7D4B' },
          { x: 132, y: 416, r: 18, c: '#79B87E' },
          { x: 96, y: 632, r: 26, c: '#2E7D4B' },
          { x: 1005, y: 404, r: 28, c: '#2E7D4B' },
          { x: 1022, y: 444, r: 21, c: '#79B87E' },
          { x: 995, y: 684, r: 26, c: '#2E7D4B' },
          { x: 966, y: 988, r: 25, c: '#2E7D4B' },
          { x: 108, y: 970, r: 25, c: '#79B87E' },
          { x: 315, y: 1055, r: 22, c: '#2E7D4B' },
          { x: 865, y: 1068, r: 23, c: '#2E7D4B' },
        ].map((t, idx) => (
          <g key={idx} transform={`translate(${t.x}, ${t.y})`}>
            <ellipse cx="0" cy={t.r * 0.7} rx={t.r * 0.72} ry={t.r * 0.3} fill="#0A331A" opacity="0.18" />
            <circle cx="0" cy="0" r={t.r} fill={t.c} stroke="#0A331A" strokeWidth="2.5" />
          </g>
        ))}
      </g>

      {/* Jalan Pemuda (Atas) */}
      <rect
        x="28"
        y="255"
        width={MAP_IMAGE_WIDTH - 56}
        height="66"
        fill="var(--krem-tua)"
        stroke="var(--border-card)"
        strokeWidth="3"
      />
      <line
        x1="36"
        y1="264"
        x2={MAP_IMAGE_WIDTH - 36}
        y2="264"
        stroke="#F4C842"
        strokeWidth="4"
        strokeDasharray="16 12"
      />
      <line
        x1="36"
        y1="312"
        x2={MAP_IMAGE_WIDTH - 36}
        y2="312"
        stroke="#F4C842"
        strokeWidth="4"
        strokeDasharray="16 12"
      />
      <text
        x="480"
        y="297"
        textAnchor="middle"
        fill="var(--label-biru)"
        fontSize="28"
        fontWeight="700"
        fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
      >
        Jalan Pemuda
      </text>

      {/* Jalan Rawamangun (Bawah) */}
      <rect
        x="28"
        y="1165"
        width={MAP_IMAGE_WIDTH - 56}
        height="66"
        fill="var(--krem-tua)"
        stroke="var(--border-card)"
        strokeWidth="3"
      />
      <line
        x1="36"
        y1="1174"
        x2={MAP_IMAGE_WIDTH - 36}
        y2="1174"
        stroke="#F4C842"
        strokeWidth="4"
        strokeDasharray="16 12"
      />
      <line
        x1="36"
        y1="1222"
        x2={MAP_IMAGE_WIDTH - 36}
        y2="1222"
        stroke="#F4C842"
        strokeWidth="4"
        strokeDasharray="16 12"
      />
      <text
        x="560"
        y="1207"
        textAnchor="middle"
        fill="var(--label-biru)"
        fontSize="28"
        fontWeight="700"
        fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
      >
        Jalan Rawamangun
      </text>

      {/* Kompas U */}
      <g transform="translate(1015, 1275)">
        <circle cx="0" cy="0" r="46" fill="var(--krem)" stroke="var(--border-card)" strokeWidth="3.5" />
        <path
          d="M 0 -34 L 9 -8 L 34 0 L 9 8 L 0 34 L -9 8 L -34 0 L -9 -8 Z"
          fill="#F4C842"
          stroke="#0A331A"
          strokeWidth="2"
        />
        <path d="M 0 -32 L 10 4 L 0 -4 L -10 4 Z" fill="#C92030" stroke="#0A331A" strokeWidth="1.8" />
        <text
          x="0"
          y="33"
          textAnchor="middle"
          fill="var(--label-biru)"
          fontSize="21"
          fontWeight="700"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
        >
          U
        </text>
      </g>
    </g>
  );
});

const InteractiveBuildingLayer = memo(function InteractiveBuildingLayer({
  allLocations,
  visibleIdSet,
  selectedLokasiId,
  routeTargetId,
  zoomUi,
  calibrationMode,
  editGraphMode,
  tapPickMode,
  dragOverride,
  onSelectLokasi,
  onStartBuildingDrag,
}: {
  allLocations: Lokasi[];
  visibleIdSet: Set<string>;
  selectedLokasiId: string | null;
  routeTargetId: string | null;
  zoomUi: number;
  calibrationMode: boolean;
  editGraphMode: boolean;
  tapPickMode: boolean;
  dragOverride: { id: string; mapX: number; mapY: number } | null;
  onSelectLokasi: (lokasi: Lokasi) => void;
  onStartBuildingDrag: (lokasi: Lokasi, e: React.PointerEvent<SVGGElement>) => void;
}) {
  const showSmallBlockLabels = zoomUi >= 1.25;
  const labelFontSize = clamp(13 + (zoomUi - 1) * 2.5, 13, 18);

  return (
    <g opacity={editGraphMode ? 0.52 : 1}>
      {allLocations.map((lokasi) => {
        const isVisible = visibleIdSet.has(lokasi.id);
        const isSelected = lokasi.id === selectedLokasiId || lokasi.id === routeTargetId;
        const pos =
          dragOverride && dragOverride.id === lokasi.id
            ? { x: dragOverride.mapX, y: dragOverride.mapY }
            : { x: lokasi.mapX, y: lokasi.mapY };
        const fill = getMarkerColor(lokasi.kategori, isSelected);
        const { w, h, isLarge } = getBlockDimensions(lokasi);
        const isLapangan = lokasi.subKategori === 'Lapangan' || lokasi.subKategori === 'Ruang terbuka';
        const isHalte = lokasi.subKategori === 'Halte';
        const isMasjid = lokasi.subKategori === 'Masjid';
        const showNameBelowBlock = isSelected || isLarge || showSmallBlockLabels;
        const opacity = isVisible || isSelected ? 1 : 0.28;

        return (
          <g
            key={lokasi.id}
            transform={`translate(${pos.x}, ${pos.y})`}
            opacity={opacity}
            pointerEvents={editGraphMode || tapPickMode ? 'none' : 'auto'}
            onPointerDown={(e) => {
              if (calibrationMode) {
                onStartBuildingDrag(lokasi, e);
              }
            }}
            onClick={(e) => {
              if (editGraphMode || tapPickMode) return;
              e.stopPropagation();
              onSelectLokasi(lokasi);
            }}
            onKeyDown={(e) => {
              if (editGraphMode || tapPickMode) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectLokasi(lokasi);
              }
            }}
            tabIndex={editGraphMode || tapPickMode ? -1 : 0}
            role="button"
            aria-label={`${lokasi.nama}${!isVisible ? ' (di luar filter)' : ''}`}
            className={`${calibrationMode ? 'cursor-move' : 'cursor-pointer'} focus:outline-none`}
          >
            {/* Area sentuh minimal >= 44px pada layar */}
            <circle cx="0" cy="0" r="62" fill="transparent" />

            {/* Bentuk bangunan / simbol khusus */}
            {isHalte ? (
              <g>
                <rect
                  x="-58"
                  y="-24"
                  width="116"
                  height="42"
                  rx="10"
                  fill={isSelected ? '#E2EFE3' : '#F4C842'}
                  stroke={isSelected ? '#C92030' : '#0A331A'}
                  strokeWidth={isSelected ? 4 : 3}
                />
                <rect
                  x="-46"
                  y="-16"
                  width="44"
                  height="26"
                  rx="6"
                  fill="#C92030"
                  stroke="#0A331A"
                  strokeWidth="2"
                />
                <text
                  x="-24"
                  y="2"
                  textAnchor="middle"
                  fill="#FFFDF8"
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                >
                  BUS
                </text>
                <text
                  x="25"
                  y="2"
                  textAnchor="middle"
                  fill="#0A331A"
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                >
                  HALTE
                </text>
              </g>
            ) : isMasjid ? (
              <g>
                <rect
                  x="-26"
                  y="-19"
                  width="52"
                  height="38"
                  rx="10"
                  fill={isSelected ? '#E2EFE3' : 'var(--krem)'}
                  stroke={isSelected ? '#C92030' : '#0A331A'}
                  strokeWidth={isSelected ? 4 : 3}
                />
                <path
                  d="M -12 9 V -2 Q 0 -14 12 -2 V 9 Z"
                  fill={isSelected ? '#C92030' : '#2E7D4B'}
                  stroke="#0A331A"
                  strokeWidth="2"
                />
                <circle cx="0" cy="-12" r="2.5" fill="#F4C842" />
              </g>
            ) : (
              <g>
                <rect
                  x={-w / 2}
                  y={-h / 2 + 4}
                  width={w}
                  height={h}
                  rx="12"
                  fill="#0A331A"
                  opacity="0.16"
                />
                <rect
                  x={-w / 2}
                  y={-h / 2}
                  width={w}
                  height={h}
                  rx="12"
                  fill={isSelected ? '#E2EFE3' : isLapangan ? 'var(--taman)' : 'var(--bg-surface-alt)'}
                  stroke={isSelected ? '#C92030' : '#0A331A'}
                  strokeWidth={isSelected ? 4 : 3}
                />
              </g>
            )}

            {/* Label nama di bawah gedung */}
            {showNameBelowBlock && !isHalte && (
              <text
                x="0"
                y={h / 2 + 18}
                textAnchor="middle"
                fill="var(--label-biru)"
                fontSize={labelFontSize}
                fontWeight="700"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
              >
                {lokasi.nama}
              </text>
            )}

            {/* Penanda titik kategori */}
            <g className={isSelected ? 'animate-bounce' : undefined}>
              <circle
                cx="0"
                cy={isHalte || isMasjid ? -22 : -h / 2 + 4}
                r={isSelected ? 16 : 12}
                fill={fill}
                stroke="#0A331A"
                strokeWidth="3"
              />
            </g>

            {/* Callout stiker mengambang di atas gedung terpilih */}
            {(isSelected || zoomUi >= 1.55) && (
              <g transform={`translate(0, ${isHalte || isMasjid ? -50 : -h / 2 - 26})`}>
                <rect
                  x={-(lokasi.nama.length * 4.7 + 18)}
                  y="-16"
                  width={lokasi.nama.length * 9.4 + 36}
                  height="28"
                  rx="10"
                  fill={isSelected ? '#E2EFE3' : '#0A331A'}
                  stroke={isSelected ? '#C92030' : '#F4C842'}
                  strokeWidth="2.5"
                />
                <text
                  x="0"
                  y="2"
                  textAnchor="middle"
                  fill={isSelected ? '#0A331A' : '#FFFDF8'}
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                >
                  {lokasi.nama}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
});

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
  heightClassName = 'h-[58vh] min-h-[380px] max-h-[540px]',
}: IllustratedMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const groupRef = useRef<SVGGElement>(null);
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

  const [zoomUi, setZoomUi] = useState(1);
  const [anchorPoint, setAnchorPoint] = useState<CharacterAnchorPoint | null>(null);
  const [dragOverride, setDragOverride] = useState<{
    id: string;
    mapX: number;
    mapY: number;
  } | null>(null);
  const [nodeDragOverride, setNodeDragOverride] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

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
    const placeLeft = selectedLokasi.mapX > MAP_IMAGE_WIDTH - 150;
    return {
      x: placeLeft ? Math.max(90, selectedLokasi.mapX - 48) : selectedLokasi.mapX + 44,
      y: Math.max(160, selectedLokasi.mapY + 8),
    };
  }, [selectedLokasi]);

  const recomputeAnchor = useCallback(() => {
    const svg = svgRef.current;
    if (
      !svg ||
      !charCoords ||
      !selectedLokasi ||
      calibrationMode ||
      editGraphMode ||
      hideBubbleSpeech
    ) {
      setAnchorPoint(null);
      return;
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgScaleToPx = Math.min(rect.width / MAP_IMAGE_WIDTH, rect.height / MAP_IMAGE_HEIGHT);
    const renderedW = MAP_IMAGE_WIDTH * svgScaleToPx;
    const renderedH = MAP_IMAGE_HEIGHT * svgScaleToPx;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const t = transformRef.current;
    const txX = charCoords.x * t.scale + t.x;
    const txY = charCoords.y * t.scale + t.y;

    const pxX = offsetX + txX * svgScaleToPx;
    const pxY = offsetY + txY * svgScaleToPx;

    let aboveCount = 0;
    let belowCount = 0;
    for (const lok of visibleLocations) {
      if (lok.id === selectedLokasi.id) continue;
      if (Math.abs(lok.mapX - charCoords.x) < 200) {
        if (lok.mapY < charCoords.y && charCoords.y - lok.mapY < 280) {
          aboveCount += 1;
        } else if (lok.mapY > charCoords.y && lok.mapY - charCoords.y < 280) {
          belowCount += 1;
        }
      }
    }

    const preferBelow =
      pxY < 195 ? true : pxY > rect.height - 190 ? false : aboveCount > belowCount;

    setAnchorPoint({
      x: pxX,
      y: pxY,
      width: rect.width,
      height: rect.height,
      preferBelow,
    });
  }, [calibrationMode, charCoords, editGraphMode, hideBubbleSpeech, selectedLokasi, visibleLocations]);

  useEffect(() => {
    recomputeAnchor();
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => recomputeAnchor());
    observer.observe(svg);
    return () => observer.disconnect();
  }, [recomputeAnchor]);

  const applyTransformToDom = useCallback(
    (next: TransformState) => {
      transformRef.current = next;
      if (groupRef.current) {
        groupRef.current.setAttribute(
          'transform',
          `translate(${next.x.toFixed(1)}, ${next.y.toFixed(1)}) scale(${next.scale.toFixed(3)})`,
        );
      }
      setZoomUi((prev) => {
        const prevThreshold = Math.round(prev * 5);
        const nextThreshold = Math.round(next.scale * 5);
        if (prevThreshold !== nextThreshold || Math.abs(prev - next.scale) >= 0.08) {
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

  // Kamera lembut mengikuti karakter berjalan atau posisi GPS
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
    const targetScale = Math.max(current.scale, 1.35);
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
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const svgScaleToPx = Math.min(rect.width / MAP_IMAGE_WIDTH, rect.height / MAP_IMAGE_HEIGHT);
    const renderedW = MAP_IMAGE_WIDTH * svgScaleToPx;
    const renderedH = MAP_IMAGE_HEIGHT * svgScaleToPx;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const vbX = (clientX - rect.left - offsetX) / svgScaleToPx;
    const vbY = (clientY - rect.top - offsetY) / svgScaleToPx;
    const t = transformRef.current;
    return {
      x: clamp(Math.round((vbX - t.x) / t.scale), 25, MAP_IMAGE_WIDTH - 25),
      y: clamp(Math.round((vbY - t.y) / t.scale), 25, MAP_IMAGE_HEIGHT - 25),
    };
  }, []);

  const zoomByFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const svg = svgRef.current;
      const current = transformRef.current;
      const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
      if (!svg || Math.abs(nextScale - current.scale) < 0.001) {
        return;
      }

      const rect = svg.getBoundingClientRect();
      const cx =
        clientX !== undefined
          ? ((clientX - rect.left) / rect.width) * MAP_IMAGE_WIDTH
          : MAP_IMAGE_WIDTH / 2;
      const cy =
        clientY !== undefined
          ? ((clientY - rect.top) / rect.height) * MAP_IMAGE_HEIGHT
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
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomByFactor(factor, e.clientX, e.clientY);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomByFactor]);

  const handleStartBuildingDrag = useCallback(
    (lokasi: Lokasi, e: React.PointerEvent<SVGGElement>) => {
      if (!calibrationMode) return;
      e.stopPropagation();
      svgRef.current?.setPointerCapture(e.pointerId);
      buildingDragRef.current = {
        lokasiId: lokasi.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origMapX: lokasi.mapX,
        origMapY: lokasi.mapY,
        moved: false,
      };
      onSelectLokasi(lokasi);
    },
    [calibrationMode, onSelectLokasi],
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    if (target.closest('[data-graph-node="true"]')) {
      return;
    }
    if (!editGraphMode && !tapPickMode && target.closest('[role="button"]')) {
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

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const svgScaleToPx = Math.min(rect.width / MAP_IMAGE_WIDTH, rect.height / MAP_IMAGE_HEIGHT);

    if (nodeDragRef.current && editGraphMode) {
      const nd = nodeDragRef.current;
      const dxPx = e.clientX - nd.startClientX;
      const dyPx = e.clientY - nd.startClientY;
      if (Math.hypot(dxPx, dyPx) > 3) {
        nd.moved = true;
      }
      const scaleFactor = svgScaleToPx * transformRef.current.scale;
      let nextX = clamp(nd.origX + dxPx / scaleFactor, 25, MAP_IMAGE_WIDTH - 25);
      let nextY = clamp(nd.origY + dyPx / scaleFactor, 25, MAP_IMAGE_HEIGHT - 25);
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
      const scaleFactor = svgScaleToPx * transformRef.current.scale;
      let nextX = clamp(b.origMapX + dxPx / scaleFactor, 40, MAP_IMAGE_WIDTH - 40);
      let nextY = clamp(b.origMapY + dyPx / scaleFactor, 40, MAP_IMAGE_HEIGHT - 40);
      if (snapToGrid) {
        nextX = Math.round(nextX / 5) * 5;
        nextY = Math.round(nextY / 5) * 5;
      } else {
        nextX = Math.round(nextX);
        nextY = Math.round(nextY);
      }
      setDragOverride({ id: b.lokasiId, mapX: nextX, mapY: nextY });
      return;
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const scaleX = MAP_IMAGE_WIDTH / rect.width;
    const scaleY = MAP_IMAGE_HEIGHT / rect.height;

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 6) {
        dragStartRef.current.moved = true;
        if (cameraFollowEnabled) {
          onCameraFollowBreak?.();
        }
      }
      applyTransformToDom({
        scale: transformRef.current.scale,
        x: dragStartRef.current.tx + dx * scaleX,
        y: dragStartRef.current.ty + dy * scaleY,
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

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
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
        onCalibrateIllustration(b.lokasiId, dragOverride.mapX, dragOverride.mapY);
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
        zoomByFactor(1.2);
        break;
      case '-':
      case '_':
        e.preventDefault();
        zoomByFactor(0.83);
        break;
    }
  };

  const polylineAttr = useMemo(() => {
    if (!routePoints || routePoints.length < 2) return '';
    return routePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }, [routePoints]);

  const gpsAccuracyRadiusPx = useMemo(() => {
    if (!gpsAccuracyMeters || !metersPerMapUnit || metersPerMapUnit <= 0) {
      return 28;
    }
    return clamp(gpsAccuracyMeters / metersPerMapUnit, 18, 95);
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

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Kanvas peta ilustrasi Kampus A UNJ. Gunakan panah untuk geser dan tombol plus atau minus untuk zoom."
      className="relative rounded-[24px] unj-card bg-[var(--air)] overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
    >
      {/* Banner status di atas peta */}
      {tapPickMode && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
          {simulatePickMode
            ? 'Ketuk titik di peta untuk menempatkan posisi simulasi GPS'
            : 'Ketuk titik jalan atau area di peta untuk menentukan posisi awalmu'}
        </div>
      )}

      {!tapPickMode && isLostSignal && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded-2xl border border-[var(--border-subtle)] bg-[var(--merah)] px-3 py-2 text-[13px] font-bold text-[var(--text-on-merah)] text-center shadow-[var(--shadow-card)]">
          Sinyalnya hilang, aku tunggu ya
        </div>
      )}

      {!tapPickMode && !isLostSignal && gpsActiveOnMap && !gpsAffineValid && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] shadow-[var(--shadow-card)]">
          Kalibrasi peta belum lengkap — titik GPS belum bisa dipetakan di Peta Ilustrasi (perlu
          minimal 3 lokasi terverifikasi di Peta Nyata).
        </div>
      )}

      {!tapPickMode && !isLostSignal && gpsActiveOnMap && gpsAffineValid && isWeakSignal && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3 py-2 text-[13px] font-bold text-[#0A331A] text-center shadow-[var(--shadow-card)]">
          Sinyal GPS lemah — animasi jalan otomatis dijeda sementara
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_IMAGE_WIDTH} ${MAP_IMAGE_HEIGHT}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`w-full ${heightClassName} block touch-none select-none ${
          tapPickMode || editGraphMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
        role="img"
        aria-label="Peta ilustrasi Kampus A UNJ Rawamangun"
      >
        <g ref={groupRef}>
          <StaticCampusEnvironment />

          <InteractiveBuildingLayer
            allLocations={allLocations}
            visibleIdSet={visibleIdSet}
            selectedLokasiId={selectedLokasiId}
            routeTargetId={routeTargetLokasi?.id ?? null}
            zoomUi={zoomUi}
            calibrationMode={calibrationMode}
            editGraphMode={editGraphMode}
            tapPickMode={tapPickMode}
            dragOverride={dragOverride}
            onSelectLokasi={onSelectLokasi}
            onStartBuildingDrag={handleStartBuildingDrag}
          />

          {/* Lapisan Edit Jalur Admin */}
          {editGraphMode && walkGraph && (
            <g>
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
                    stroke={highlight ? '#C92030' : '#134E2B'}
                    strokeWidth={highlight ? 6 : 4}
                    strokeLinecap="round"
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
                      svgRef.current?.setPointerCapture(e.pointerId);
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
                    <circle cx="0" cy="0" r="24" fill="transparent" />
                    <circle
                      cx="0"
                      cy="0"
                      r={isSelectedNode ? 13 : 9}
                      fill={isSelectedNode ? '#C92030' : isIsolated ? '#C92030' : '#F4C842'}
                      stroke="#0A331A"
                      strokeWidth="3"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Garis rute jalan kaki (#C92030 dashed rounded 6px) */}
          {polylineAttr && (
            <g className="pointer-events-none">
              <polyline
                points={polylineAttr}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="11"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={polylineAttr}
                fill="none"
                stroke="#C92030"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="14 8"
                className={!reducedMotion ? 'route-polyline-animated' : undefined}
              />
              {routeStartPoint && (
                <circle
                  cx={routeStartPoint.x}
                  cy={routeStartPoint.y}
                  r="10"
                  fill="#134E2B"
                  stroke="#0A331A"
                  strokeWidth="3"
                />
              )}
              {routeEndPoint && (
                <g transform={`translate(${routeEndPoint.x}, ${routeEndPoint.y})`}>
                  <circle cx="0" cy="0" r="12" fill="#C92030" stroke="#0A331A" strokeWidth="3" />
                  <circle cx="0" cy="0" r="4.5" fill="#F4C842" />
                </g>
              )}
            </g>
          )}

          {/* Lingkaran akurasi GPS / Panah luar batas */}
          {gpsActiveOnMap && gpsAffineValid && gpsProjection && (
            <g className="pointer-events-none">
              {showAccuracyCircle && !gpsProjection.clamped && (
                <circle
                  cx={gpsProjection.x}
                  cy={gpsProjection.y}
                  r={gpsAccuracyRadiusPx}
                  fill="#134E2B"
                  fillOpacity={0.14}
                  stroke="#134E2B"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              )}
              {gpsProjection.clamped && (
                <g
                  transform={`translate(${gpsProjection.x}, ${gpsProjection.y}) rotate(${gpsProjection.edgeAngleDeg})`}
                >
                  <circle cx="0" cy="0" r="18" fill="#134E2B" stroke="#0A331A" strokeWidth="3" />
                  <path d="M -4 -7 L 9 0 L -4 7 Z" fill="#F4C842" />
                </g>
              )}
            </g>
          )}

          {/* Karakter pendamping berjalan / berdiri di GPS / menatap gedung terpilih */}
          {!calibrationMode && !editGraphMode && walkerState ? (
            <ChibiAvatar
              mode="svg-group"
              companion={companion}
              outfit={outfit}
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
                  ? 'semangat'
                  : isLostSignal
                    ? 'bingung'
                    : 'senang'
              }
              x={walkerState.x}
              y={walkerState.y}
              scale={0.82}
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
                accentColor={accentColor}
                almetPreset={almetPreset}
                almetOpenMode={almetOpenMode}
                hasLanyard={hasLanyard}
                pose={gpsMoving && !reducedMotion && !isWeakSignal && !isLostSignal ? 'jalan' : 'diam'}
                facing={gpsFacing}
                reducedMotion={reducedMotion}
                expression={isLostSignal ? 'bingung' : 'semangat'}
                x={0}
                y={0}
                scale={0.8}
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
                accentColor={accentColor}
                almetPreset={almetPreset}
                almetOpenMode={almetOpenMode}
                hasLanyard={hasLanyard}
                pose="diam"
                reducedMotion={reducedMotion}
                expression={selectedLokasi.bubbleNotes.length > 0 ? 'semangat' : 'bingung'}
                x={charCoords.x}
                y={charCoords.y}
                scale={0.78}
              />
            )
          )}
        </g>
      </svg>

      {!calibrationMode && !editGraphMode && !hideBubbleSpeech && !tapPickMode && (
        <MapBubbleSpeech
          lokasi={selectedLokasi}
          companion={companion}
          outfit={outfit}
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
      <div className="absolute right-3 bottom-3 flex flex-col gap-2 z-10">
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
          aria-label="Pusatkan peta"
          className="unj-btn min-h-[44px] min-w-[44px] w-11 h-11 rounded-full bg-[var(--bg-surface)] text-[var(--teal)] flex items-center justify-center self-end"
        >
          <LocateFixed className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1.25)}
          aria-label="Perbesar peta"
          className="unj-btn min-h-[44px] min-w-[44px] w-11 h-11 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center self-end"
        >
          <Plus className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(0.8)}
          aria-label="Perkecil peta"
          className="unj-btn min-h-[44px] min-w-[44px] w-11 h-11 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center self-end"
        >
          <Minus className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>

      {/* Info skala ringkas */}
      <div className="font-display absolute left-3 bottom-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-1 text-[13px] font-bold text-[var(--text-primary)] tabular-nums pointer-events-none shadow-[var(--shadow-soft)]">
        {Math.round(zoomUi * 100)}%
      </div>
    </div>
  );
}
