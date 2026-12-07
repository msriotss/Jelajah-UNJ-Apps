import type { Lokasi } from '../types';
import { MAP_IMAGE_HEIGHT, MAP_IMAGE_WIDTH } from './geo';

/**
 * Transformasi affine 6 parameter (kuadrat terkecil) dari koordinat geografis (lat, lng)
 * ke koordinat ruang Peta Ilustrasi (mapX, mapY) pada viewBox 1129 x 1361.
 *
 * Titik kontrol diambil secara dinamis dari daftar lokasi yang memenuhi seluruh syarat:
 * 1) koordinatVerified === true
 * 2) lat !== null && lng !== null
 * 3) mapX dan mapY valid (bernilai hingga)
 *
 * Catatan: Pada data bawaan awal, seluruh lat/lng masih null sehingga daftar titik kontrol
 * berasal dari kalibrasi Admin (Info > Admin > Kalibrasi Titik atau tab Peta > Admin Kalibrasi).
 * Minimal dibutuhkan 3 titik kontrol yang tidak segaris (non-kolinear).
 */
export interface ControlPoint {
  id: string;
  nama: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
}

export interface AffineMatrix {
  // mapX = ax * lng + bx * lat + tx
  ax: number;
  bx: number;
  tx: number;
  // mapY = ay * lng + by * lat + ty
  ay: number;
  by: number;
  ty: number;
  controlPointIds: string[];
  metersPerMapUnit: number;
}

export interface ControlPointValidation {
  valid: boolean;
  points: ControlPoint[];
  reason: string | null;
}

export interface MapProjectionResult {
  x: number;
  y: number;
  rawX: number;
  rawY: number;
  clamped: boolean;
  edgeAngleDeg: number;
}

export function extractControlPoints(locations: Lokasi[]): ControlPoint[] {
  return locations
    .filter(
      (lok): lok is Lokasi & { lat: number; lng: number } =>
        lok.koordinatVerified &&
        lok.lat !== null &&
        lok.lng !== null &&
        Number.isFinite(lok.lat) &&
        Number.isFinite(lok.lng) &&
        Number.isFinite(lok.mapX) &&
        Number.isFinite(lok.mapY),
    )
    .map((lok) => ({
      id: lok.id,
      nama: lok.nama,
      lat: lok.lat,
      lng: lok.lng,
      mapX: lok.mapX,
      mapY: lok.mapY,
    }));
}

function areThreePointsNonCollinear(p1: ControlPoint, p2: ControlPoint, p3: ControlPoint): boolean {
  // Luas dua kali segitiga pada ruang (lng, lat) dan ruang (mapX, mapY)
  const geoArea2 = Math.abs(
    (p2.lng - p1.lng) * (p3.lat - p1.lat) - (p3.lng - p1.lng) * (p2.lat - p1.lat),
  );
  const mapArea2 = Math.abs(
    (p2.mapX - p1.mapX) * (p3.mapY - p1.mapY) - (p3.mapX - p1.mapX) * (p2.mapY - p1.mapY),
  );
  return geoArea2 > 1e-10 && mapArea2 > 200;
}

export function validateControlPoints(points: ControlPoint[]): ControlPointValidation {
  if (points.length < 3) {
    return {
      valid: false,
      points,
      reason: 'Kalibrasi peta belum lengkap',
    };
  }

  let hasNonCollinearTriple = false;
  for (let i = 0; i < points.length && !hasNonCollinearTriple; i += 1) {
    for (let j = i + 1; j < points.length && !hasNonCollinearTriple; j += 1) {
      for (let k = j + 1; k < points.length; k += 1) {
        if (areThreePointsNonCollinear(points[i], points[j], points[k])) {
          hasNonCollinearTriple = true;
          break;
        }
      }
    }
  }

  if (!hasNonCollinearTriple) {
    return {
      valid: false,
      points,
      reason: 'Kalibrasi peta belum lengkap (minimal 3 titik tidak boleh segaris)',
    };
  }

  return {
    valid: true,
    points,
    reason: null,
  };
}

function solve3x3(matrix: number[][], rhs: number[]): [number, number, number] | null {
  // Eliminasi Gauss dengan partial pivoting
  const A = matrix.map((row, idx) => [...row, rhs[idx]]);
  for (let col = 0; col < 3; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < 3; r += 1) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(A[pivotRow][col]) < 1e-14) {
      return null;
    }
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }
    const pivot = A[col][col];
    for (let c = col; c < 4; c += 1) {
      A[col][c] /= pivot;
    }
    for (let r = 0; r < 3; r += 1) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c < 4; c += 1) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }
  return [A[0][3], A[1][3], A[2][3]];
}

export function computeAffineTransform(locations: Lokasi[]): {
  matrix: AffineMatrix | null;
  validation: ControlPointValidation;
} {
  const rawPoints = extractControlPoints(locations);
  const validation = validateControlPoints(rawPoints);
  if (!validation.valid) {
    return { matrix: null, validation };
  }

  const pts = validation.points;
  const n = pts.length;

  // Normal equation: (M^T M) p = M^T b dengan baris [lng, lat, 1]
  // Pusatkan koordinat sekitar rata-rata agar stabil secara numerik
  const meanLng = pts.reduce((sum, p) => sum + p.lng, 0) / n;
  const meanLat = pts.reduce((sum, p) => sum + p.lat, 0) / n;

  const ATA = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const ATx = [0, 0, 0];
  const ATy = [0, 0, 0];

  for (const p of pts) {
    const u = p.lng - meanLng;
    const v = p.lat - meanLat;
    const row = [u, v, 1];
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        ATA[i][j] += row[i] * row[j];
      }
      ATx[i] += row[i] * p.mapX;
      ATy[i] += row[i] * p.mapY;
    }
  }

  const solX = solve3x3(ATA, ATx);
  const solY = solve3x3(ATA, ATy);
  if (!solX || !solY) {
    return {
      matrix: null,
      validation: {
        valid: false,
        points: pts,
        reason: 'Kalibrasi peta belum lengkap',
      },
    };
  }

  // Konversi kembali dari terpusat (u = lng - meanLng, v = lat - meanLat)
  const [ax, bx, txCentered] = solX;
  const [ay, by, tyCentered] = solY;
  const tx = txCentered - ax * meanLng - bx * meanLat;
  const ty = tyCentered - ay * meanLng - by * meanLat;

  // Hitung rasio meter per satuan peta rata-rata di titik kontrol
  const cosLat = Math.cos((meanLat * Math.PI) / 180);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;
  // Panjang 1 satuan peta dalam meter berdasarkan invers skala Jacobian
  const det = ax * by - bx * ay;
  let metersPerMapUnit = 0;
  if (Math.abs(det) > 1e-12) {
    const invLngX = by / det;
    const invLatX = -ay / det;
    const invLngY = -bx / det;
    const invLatY = ax / det;
    const scaleX = Math.hypot(invLngX * metersPerDegLng, invLatX * metersPerDegLat);
    const scaleY = Math.hypot(invLngY * metersPerDegLng, invLatY * metersPerDegLat);
    metersPerMapUnit = (scaleX + scaleY) / 2;
  }

  return {
    matrix: {
      ax,
      bx,
      tx,
      ay,
      by,
      ty,
      controlPointIds: pts.map((p) => p.id),
      metersPerMapUnit,
    },
    validation,
  };
}

export function latLngToMapXY(
  lat: number,
  lng: number,
  matrix: AffineMatrix,
): MapProjectionResult {
  const rawX = matrix.ax * lng + matrix.bx * lat + matrix.tx;
  const rawY = matrix.ay * lng + matrix.by * lat + matrix.ty;

  const pad = 26;
  const clampedX = Math.min(MAP_IMAGE_WIDTH - pad, Math.max(pad, rawX));
  const clampedY = Math.min(MAP_IMAGE_HEIGHT - pad, Math.max(pad, rawY));
  const clamped =
    rawX < pad || rawX > MAP_IMAGE_WIDTH - pad || rawY < pad || rawY > MAP_IMAGE_HEIGHT - pad;

  const edgeAngleDeg = clamped
    ? (Math.atan2(rawY - clampedY, rawX - clampedX) * 180) / Math.PI
    : 0;

  return {
    x: clampedX,
    y: clampedY,
    rawX,
    rawY,
    clamped,
    edgeAngleDeg,
  };
}

export function mapXYToLatLng(
  mapX: number,
  mapY: number,
  matrix: AffineMatrix,
): { lat: number; lng: number } | null {
  const det = matrix.ax * matrix.by - matrix.bx * matrix.ay;
  if (Math.abs(det) <= 1e-12) {
    return null;
  }
  const dx = mapX - matrix.tx;
  const dy = mapY - matrix.ty;
  const lng = (matrix.by * dx - matrix.bx * dy) / det;
  const lat = (-matrix.ay * dx + matrix.ax * dy) / det;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}
