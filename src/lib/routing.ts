import type { Lokasi, WalkEdge, WalkGraph, WalkNode } from '../types';

export interface PolylinePoint {
  x: number;
  y: number;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface RouteCalculationResult {
  ok: boolean;
  points: PolylinePoint[];
  latLngPoints: LatLngPoint[];
  distanceMeters: number | null;
  distanceMapUnits: number;
  estimatedSeconds: number | null;
  source: 'osrm-foot' | 'campus-graph' | 'none';
  errorMessage?: string;
}

export interface WalkGraphValidation {
  valid: boolean;
  isolatedNodeIds: string[];
  danglingEdgesCount: number;
}

export const WALK_SPEED_MPS = 1.3;
export const MAX_CAMPUS_RADIUS_METERS = 1500;

export function getNodeCoords(node: WalkNode): { x: number; y: number } {
  return {
    x: typeof node.mapX === 'number' ? node.mapX : (node.x ?? 0),
    y: typeof node.mapY === 'number' ? node.mapY : (node.y ?? 0),
  };
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function getLatLngPolylineMeters(points: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceMeters(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng,
    );
  }
  return total;
}

export function getPolylineLength(points: PolylinePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

export function samplePolylineAtDistance(
  points: PolylinePoint[],
  distance: number,
): { x: number; y: number; facingLeft: boolean; angleRad: number } {
  if (points.length === 0) {
    return { x: 0, y: 0, facingLeft: false, angleRad: 0 };
  }
  if (points.length === 1) {
    return { x: points[0].x, y: points[0].y, facingLeft: false, angleRad: 0 };
  }

  let remaining = Math.max(0, distance);
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1e-6) continue;

    if (remaining <= segLen || i === points.length - 1) {
      const t = Math.min(1, Math.max(0, remaining / segLen));
      return {
        x: a.x + dx * t,
        y: a.y + dy * t,
        facingLeft: dx < -0.5,
        angleRad: Math.atan2(dy, dx),
      };
    }
    remaining -= segLen;
  }

  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  return {
    x: last.x,
    y: last.y,
    facingLeft: last.x - prev.x < -0.5,
    angleRad: Math.atan2(last.y - prev.y, last.x - prev.x),
  };
}

export function sampleLatLngPolylineAtMeters(
  points: LatLngPoint[],
  meters: number,
): { lat: number; lng: number; facingLeft: boolean } {
  if (points.length === 0) {
    return { lat: 0, lng: 0, facingLeft: false };
  }
  if (points.length === 1) {
    return { lat: points[0].lat, lng: points[0].lng, facingLeft: false };
  }

  let remaining = Math.max(0, meters);
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const segMeters = haversineDistanceMeters(a.lat, a.lng, b.lat, b.lng);
    if (segMeters < 1e-4) continue;

    if (remaining <= segMeters || i === points.length - 1) {
      const t = Math.min(1, Math.max(0, remaining / segMeters));
      return {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
        facingLeft: b.lng < a.lng - 1e-7,
      };
    }
    remaining -= segMeters;
  }

  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  return {
    lat: last.lat,
    lng: last.lng,
    facingLeft: last.lng < prev.lng - 1e-7,
  };
}

export function validateWalkGraph(graph: WalkGraph): WalkGraphValidation {
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const degree = new Map<string, number>();
  for (const id of nodeIds) {
    degree.set(id, 0);
  }

  let danglingEdgesCount = 0;
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to) || edge.from === edge.to) {
      danglingEdgesCount += 1;
      continue;
    }
    degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
    degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
  }

  const isolatedNodeIds = Array.from(degree.entries())
    .filter(([, deg]) => deg === 0)
    .map(([id]) => id);

  return {
    valid: graph.nodes.length > 0 && isolatedNodeIds.length === 0 && danglingEdgesCount === 0,
    isolatedNodeIds,
    danglingEdgesCount,
  };
}

export function findNearestGraphNode(
  graph: WalkGraph,
  x: number,
  y: number,
  requireLatLng = false,
): WalkNode | null {
  let bestNode: WalkNode | null = null;
  let bestDist = Infinity;

  for (const node of graph.nodes) {
    if (requireLatLng && (node.lat === null || node.lng === null)) {
      continue;
    }
    const coords = getNodeCoords(node);
    const dist = Math.hypot(coords.x - x, coords.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      bestNode = node;
    }
  }
  return bestNode;
}

export function findNearestGraphNodeByLatLng(
  graph: WalkGraph,
  lat: number,
  lng: number,
): WalkNode | null {
  let bestNode: WalkNode | null = null;
  let bestDist = Infinity;

  for (const node of graph.nodes) {
    if (node.lat === null || node.lng === null) continue;
    const dist = haversineDistanceMeters(lat, lng, node.lat, node.lng);
    if (dist < bestDist) {
      bestDist = dist;
      bestNode = node;
    }
  }
  return bestNode;
}

export function findShortestGraphPath(
  graph: WalkGraph,
  startNodeId: string,
  endNodeId: string,
): WalkNode[] | null {
  if (graph.nodes.length === 0 || graph.edges.length === 0) {
    return null;
  }
  const nodeMap = new Map<string, WalkNode>();
  for (const node of graph.nodes) {
    nodeMap.set(node.id, node);
  }
  if (!nodeMap.has(startNodeId) || !nodeMap.has(endNodeId)) {
    return null;
  }

  const adj = new Map<string, { to: string; weight: number }[]>();
  for (const id of nodeMap.keys()) {
    adj.set(id, []);
  }

  for (const edge of graph.edges as WalkEdge[]) {
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) continue;
    const ca = getNodeCoords(a);
    const cb = getNodeCoords(b);
    const weight =
      edge.jarakMeter !== null && edge.jarakMeter > 0
        ? edge.jarakMeter
        : Math.hypot(cb.x - ca.x, cb.y - ca.y);
    adj.get(a.id)?.push({ to: b.id, weight });
    adj.get(b.id)?.push({ to: a.id, weight });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(nodeMap.keys());

  for (const id of unvisited) {
    dist.set(id, Infinity);
    prev.set(id, null);
  }
  dist.set(startNodeId, 0);

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < smallest) {
        smallest = d;
        currentId = id;
      }
    }

    if (currentId === null || smallest === Infinity) {
      break;
    }
    if (currentId === endNodeId) {
      break;
    }

    unvisited.delete(currentId);
    const neighbors = adj.get(currentId) ?? [];
    for (const { to, weight } of neighbors) {
      if (!unvisited.has(to)) continue;
      const alt = smallest + weight;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prev.set(to, currentId);
      }
    }
  }

  if ((dist.get(endNodeId) ?? Infinity) === Infinity) {
    return null;
  }

  const pathIds: string[] = [];
  let cursor: string | null = endNodeId;
  while (cursor) {
    pathIds.unshift(cursor);
    cursor = prev.get(cursor) ?? null;
  }

  return pathIds
    .map((id) => nodeMap.get(id))
    .filter((n): n is WalkNode => n !== undefined);
}

export function computeIllustratedRoute(
  graph: WalkGraph,
  startPoint: PolylinePoint,
  target: Lokasi,
  metersPerMapUnit: number | null,
): RouteCalculationResult {
  if (graph.nodes.length === 0 || graph.edges.length === 0 || !target.entranceNode) {
    return {
      ok: false,
      points: [],
      latLngPoints: [],
      distanceMeters: null,
      distanceMapUnits: 0,
      estimatedSeconds: null,
      source: 'none',
      errorMessage: 'Jalur peta ilustrasi belum lengkap. Coba pindah ke Peta Nyata.',
    };
  }

  const nearestStart = findNearestGraphNode(graph, startPoint.x, startPoint.y);
  if (!nearestStart) {
    return {
      ok: false,
      points: [],
      latLngPoints: [],
      distanceMeters: null,
      distanceMapUnits: 0,
      estimatedSeconds: null,
      source: 'none',
      errorMessage: 'Jalur peta ilustrasi belum lengkap. Coba pindah ke Peta Nyata.',
    };
  }

  const nodePath = findShortestGraphPath(graph, nearestStart.id, target.entranceNode);
  if (!nodePath || nodePath.length === 0) {
    return {
      ok: false,
      points: [],
      latLngPoints: [],
      distanceMeters: null,
      distanceMapUnits: 0,
      estimatedSeconds: null,
      source: 'none',
      errorMessage: 'Jalur peta ilustrasi belum lengkap. Coba pindah ke Peta Nyata.',
    };
  }

  const points: PolylinePoint[] = [];
  const firstNodeCoords = getNodeCoords(nodePath[0]);
  if (Math.hypot(firstNodeCoords.x - startPoint.x, firstNodeCoords.y - startPoint.y) > 2) {
    points.push({ x: startPoint.x, y: startPoint.y });
  }
  for (const node of nodePath) {
    points.push(getNodeCoords(node));
  }

  const distanceMapUnits = getPolylineLength(points);
  const hasScale = metersPerMapUnit !== null && metersPerMapUnit > 0;
  const distanceMeters = hasScale ? Math.round(distanceMapUnits * metersPerMapUnit) : null;
  const estimatedSeconds =
    distanceMeters !== null ? Math.max(10, Math.round(distanceMeters / WALK_SPEED_MPS)) : null;

  return {
    ok: true,
    points,
    latLngPoints: [],
    distanceMeters,
    distanceMapUnits,
    estimatedSeconds,
    source: 'campus-graph',
  };
}

export async function fetchRealMapRoute(
  start: LatLngPoint,
  target: Lokasi,
  graph: WalkGraph,
): Promise<RouteCalculationResult> {
  if (target.lat === null || target.lng === null) {
    return {
      ok: false,
      points: [],
      latLngPoints: [],
      distanceMeters: null,
      distanceMapUnits: 0,
      estimatedSeconds: null,
      source: 'none',
      errorMessage: 'Titik lokasi ini belum dikalibrasi',
    };
  }

  // 1) Layanan routing pejalan kaki OpenStreetMap (timeout 8 detik)
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${start.lng},${start.lat};${target.lng},${target.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) {
      const json = (await res.json()) as {
        code?: string;
        routes?: {
          geometry?: {
            coordinates?: [number, number][];
          };
          distance?: number;
        }[];
      };
      const coords = json.routes?.[0]?.geometry?.coordinates;
      if (json.code === 'Ok' && Array.isArray(coords) && coords.length >= 2) {
        const latLngPoints: LatLngPoint[] = coords.map(([lng, lat]) => ({ lat, lng }));
        const distanceMeters = Math.round(getLatLngPolylineMeters(latLngPoints));
        const estimatedSeconds = Math.max(10, Math.round(distanceMeters / WALK_SPEED_MPS));
        return {
          ok: true,
          points: [],
          latLngPoints,
          distanceMeters,
          distanceMapUnits: 0,
          estimatedSeconds,
          source: 'osrm-foot',
        };
      }
    }
  } catch {
    // Lanjut ke graf jalur kampus sebagai cadangan
  } finally {
    window.clearTimeout(timeoutId);
  }

  // 2) Cadangan: graf jalur kampus bila memiliki koordinat lat/lng dan entranceNode terhubung
  if (target.entranceNode) {
    const startNode = findNearestGraphNodeByLatLng(graph, start.lat, start.lng);
    if (startNode) {
      const pathNodes = findShortestGraphPath(graph, startNode.id, target.entranceNode);
      if (
        pathNodes &&
        pathNodes.length > 0 &&
        pathNodes.every((n) => n.lat !== null && n.lng !== null)
      ) {
        const latLngPoints: LatLngPoint[] = [
          start,
          ...pathNodes.map((n) => ({ lat: n.lat as number, lng: n.lng as number })),
          { lat: target.lat, lng: target.lng },
        ];
        const distanceMeters = Math.round(getLatLngPolylineMeters(latLngPoints));
        const estimatedSeconds = Math.max(10, Math.round(distanceMeters / WALK_SPEED_MPS));
        return {
          ok: true,
          points: [],
          latLngPoints,
          distanceMeters,
          distanceMapUnits: 0,
          estimatedSeconds,
          source: 'campus-graph',
        };
      }
    }
  }

  // 3) Jika keduanya gagal, tampilkan pesan jujur dan jangan gambar garis lurus
  return {
    ok: false,
    points: [],
    latLngPoints: [],
    distanceMeters: null,
    distanceMapUnits: 0,
    estimatedSeconds: null,
    source: 'none',
    errorMessage: 'Rute belum tersedia',
  };
}

export function formatWalkingTimeId(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} detik`;
  }
  const mins = Math.round(seconds / 60);
  return `${mins} menit`;
}

export function formatDistanceId(meters: number, unit: 'otomatis' | 'meter' = 'otomatis'): string {
  const rounded = Math.max(0, Math.round(meters));
  if (unit === 'otomatis' && rounded >= 1000) {
    const km = (rounded / 1000).toFixed(1).replace('.', ',');
    return `${km} km`;
  }
  return `${rounded} m`;
}

export function findNearestPointOnLatLngPolyline(
  points: LatLngPoint[],
  target: LatLngPoint,
): {
  point: LatLngPoint;
  distanceMeters: number;
  segmentIndex: number;
  remainingMeters: number;
} {
  if (points.length === 0) {
    return { point: target, distanceMeters: Infinity, segmentIndex: 0, remainingMeters: 0 };
  }
  if (points.length === 1) {
    return {
      point: points[0],
      distanceMeters: haversineDistanceMeters(target.lat, target.lng, points[0].lat, points[0].lng),
      segmentIndex: 0,
      remainingMeters: 0,
    };
  }

  // Proyeksi equirectangular lokal sekitar titik target (sangat akurat dalam radius beberapa km)
  const cosLat = Math.cos((target.lat * Math.PI) / 180);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;

  let bestDist = Infinity;
  let bestPoint: LatLngPoint = points[0];
  let bestSeg = 0;
  let bestT = 0;

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const ax = (a.lng - target.lng) * metersPerDegLng;
    const ay = (a.lat - target.lat) * metersPerDegLat;
    const bx = (b.lng - target.lng) * metersPerDegLng;
    const by = (b.lat - target.lat) * metersPerDegLat;

    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 1e-8 ? Math.min(1, Math.max(0, -(ax * abx + ay * aby) / lenSq)) : 0;

    const projX = ax + t * abx;
    const projY = ay + t * aby;
    const dist = Math.hypot(projX, projY);

    if (dist < bestDist) {
      bestDist = dist;
      bestSeg = i - 1;
      bestT = t;
      bestPoint = {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      };
    }
  }

  let remainingMeters = haversineDistanceMeters(
    bestPoint.lat,
    bestPoint.lng,
    points[bestSeg + 1].lat,
    points[bestSeg + 1].lng,
  );
  for (let i = bestSeg + 2; i < points.length; i += 1) {
    remainingMeters += haversineDistanceMeters(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng,
    );
  }
  if (bestT >= 1 && bestSeg + 1 === points.length - 1) {
    remainingMeters = 0;
  }

  return {
    point: bestPoint,
    distanceMeters: bestDist,
    segmentIndex: bestSeg,
    remainingMeters,
  };
}

export function findNearestPointOnMapPolyline(
  points: PolylinePoint[],
  target: PolylinePoint,
  metersPerMapUnit: number | null,
): {
  point: PolylinePoint;
  distanceMapUnits: number;
  distanceMeters: number | null;
  segmentIndex: number;
  remainingMapUnits: number;
  remainingMeters: number | null;
} {
  if (points.length === 0) {
    return {
      point: target,
      distanceMapUnits: Infinity,
      distanceMeters: null,
      segmentIndex: 0,
      remainingMapUnits: 0,
      remainingMeters: null,
    };
  }
  if (points.length === 1) {
    const dist = Math.hypot(target.x - points[0].x, target.y - points[0].y);
    return {
      point: points[0],
      distanceMapUnits: dist,
      distanceMeters: metersPerMapUnit ? dist * metersPerMapUnit : null,
      segmentIndex: 0,
      remainingMapUnits: 0,
      remainingMeters: 0,
    };
  }

  let bestDist = Infinity;
  let bestPoint = points[0];
  let bestSeg = 0;

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    const t =
      lenSq > 1e-8
        ? Math.min(1, Math.max(0, ((target.x - a.x) * abx + (target.y - a.y) * aby) / lenSq))
        : 0;
    const px = a.x + t * abx;
    const py = a.y + t * aby;
    const dist = Math.hypot(target.x - px, target.y - py);
    if (dist < bestDist) {
      bestDist = dist;
      bestSeg = i - 1;
      bestPoint = { x: px, y: py };
    }
  }

  let remainingMapUnits = Math.hypot(
    points[bestSeg + 1].x - bestPoint.x,
    points[bestSeg + 1].y - bestPoint.y,
  );
  for (let i = bestSeg + 2; i < points.length; i += 1) {
    remainingMapUnits += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }

  const hasScale = metersPerMapUnit !== null && metersPerMapUnit > 0;
  return {
    point: bestPoint,
    distanceMapUnits: bestDist,
    distanceMeters: hasScale ? bestDist * metersPerMapUnit : null,
    segmentIndex: bestSeg,
    remainingMapUnits,
    remainingMeters: hasScale ? remainingMapUnits * metersPerMapUnit : null,
  };
}

