import assert from 'node:assert/strict';
import test from 'node:test';
import type { GpsPosition } from '../../types';
import {
  computeArrivalRadiusMeters,
  evaluateArrivalState,
  evaluateOffRouteState,
  shouldRejectGpsFix,
  smoothGpsCoordinate,
} from './gpsService';

function makeFix(overrides: Partial<GpsPosition> = {}): GpsPosition {
  return {
    lat: -6.1945,
    lng: 106.8785,
    accuracy: 10,
    speed: 1.2,
    heading: 90,
    timestamp: 1_700_000_000_000,
    ...overrides,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('shouldRejectGpsFix menolak lompatan > 8 m/s dan akurasi > 3x ambang lemah', () => {
  const prev = makeFix({ lat: -6.1945, lng: 106.8785, timestamp: 10_000 });

  // Berpindah ~55 meter dalam 1 detik (~55 m/s > 8 m/s) -> ditolak
  const jumpFix = makeFix({ lat: -6.194, lng: 106.8785, accuracy: 8, timestamp: 11_000 });
  const jumpResult = shouldRejectGpsFix(prev, jumpFix, 50);
  assert.equal(jumpResult.reject, true);
  assert.equal(jumpResult.reason, 'jump');

  // Akurasi 180m dengan ambang 50m (180 > 150) -> ditolak
  const inaccurateFix = makeFix({ accuracy: 180, timestamp: 15_000 });
  const accResult = shouldRejectGpsFix(prev, inaccurateFix, 50);
  assert.equal(accResult.reject, true);
  assert.equal(accResult.reason, 'too-inaccurate');

  // Berjalan normal ~1.3 m/s dengan akurasi 12m -> diterima
  const walkFix = makeFix({ lat: -6.19448, lng: 106.8785, accuracy: 12, timestamp: 12_000 });
  const walkResult = shouldRejectGpsFix(prev, walkFix, 50);
  assert.equal(walkResult.reject, false);
  assert.equal(walkResult.reason, null);
});

test('smoothGpsCoordinate mendukung level mati, ringan, dan sedang', () => {
  const h1 = makeFix({ lat: -6.1946, lng: 106.8784, accuracy: 10 });
  const h2 = makeFix({ lat: -6.1945, lng: 106.8785, accuracy: 10 });
  const next = makeFix({ lat: -6.1942, lng: 106.8788, accuracy: 10 });

  const raw = smoothGpsCoordinate([h1, h2], next, 'mati');
  assert.equal(raw.lat, next.lat);
  assert.equal(raw.lng, next.lng);

  const light = smoothGpsCoordinate([h1, h2], next, 'ringan');
  assert.ok(light.lat > h2.lat && light.lat < next.lat);
  assert.ok(light.lng > h2.lng && light.lng < next.lng);

  const medium = smoothGpsCoordinate([h1, h2], next, 'sedang');
  assert.ok(medium.lat > h2.lat && medium.lat < next.lat);
  assert.ok(medium.lng > h2.lng && medium.lng < next.lng);
});

test('evaluateOffRouteState butuh 3 pembacaan berturut-turut, melewatkan sinyal lemah, dan mematuhi debounce 10 detik', () => {
  // 1 & 2 belum memicu hitung ulang
  const step1 = evaluateOffRouteState({
    consecutiveCount: 0,
    distanceMeters: 42,
    thresholdMeters: 30,
    isWeakSignal: false,
    lastRecalcAtMs: 0,
    nowMs: 20_000,
  });
  assert.equal(step1.nextCount, 1);
  assert.equal(step1.shouldRecalculate, false);

  const step2 = evaluateOffRouteState({
    consecutiveCount: step1.nextCount,
    distanceMeters: 45,
    thresholdMeters: 30,
    isWeakSignal: false,
    lastRecalcAtMs: 0,
    nowMs: 22_000,
  });
  assert.equal(step2.nextCount, 2);
  assert.equal(step2.shouldRecalculate, false);

  // Saat sinyal lemah, hitungan tidak naik dan tidak hitung ulang
  const weakStep = evaluateOffRouteState({
    consecutiveCount: step2.nextCount,
    distanceMeters: 50,
    thresholdMeters: 30,
    isWeakSignal: true,
    lastRecalcAtMs: 0,
    nowMs: 23_000,
  });
  assert.equal(weakStep.nextCount, 2);
  assert.equal(weakStep.shouldRecalculate, false);

  // Dalam masa debounce 10 detik, belum boleh hitung ulang meski sudah >= 3
  const debouncedStep = evaluateOffRouteState({
    consecutiveCount: 2,
    distanceMeters: 45,
    thresholdMeters: 30,
    isWeakSignal: false,
    lastRecalcAtMs: 18_000,
    nowMs: 24_000,
  });
  assert.equal(debouncedStep.nextCount, 3);
  assert.equal(debouncedStep.shouldRecalculate, false);

  // Setelah >= 3 dan melewati debounce 10 detik -> hitung ulang & reset hitungan
  const step3 = evaluateOffRouteState({
    consecutiveCount: step2.nextCount,
    distanceMeters: 46,
    thresholdMeters: 30,
    isWeakSignal: false,
    lastRecalcAtMs: 0,
    nowMs: 24_000,
  });
  assert.equal(step3.shouldRecalculate, true);
  assert.equal(step3.nextCount, 0);
});

test('computeArrivalRadiusMeters dan evaluateArrivalState memakai radius adaptif 15..30m dan butuh 3 titik valid', () => {
  assert.equal(computeArrivalRadiusMeters(8), 15);
  assert.equal(computeArrivalRadiusMeters(22), 22);
  assert.equal(computeArrivalRadiusMeters(65), 30);

  const a1 = evaluateArrivalState({ consecutiveCount: 0, distanceToTargetMeters: 18, accuracyMeters: 22 });
  assert.equal(a1.arrived, false);
  assert.equal(a1.nextCount, 1);

  const a2 = evaluateArrivalState({ consecutiveCount: a1.nextCount, distanceToTargetMeters: 17, accuracyMeters: 22 });
  assert.equal(a2.arrived, false);
  assert.equal(a2.nextCount, 2);

  const a3 = evaluateArrivalState({ consecutiveCount: a2.nextCount, distanceToTargetMeters: 15, accuracyMeters: 22 });
  assert.equal(a3.arrived, true);
  assert.equal(a3.nextCount, 3);
  assert.equal(a3.radiusMeters, 22);
});

test('pasangan warna tokens.css mode terang dan gelap memenuhi kontras teks WCAG AA >= 4.5:1', () => {
  const lightPairs: Array<[string, string, string]> = [
    ['light text-primary on bg-canvas', '#0b3b3e', '#fffbeb'],
    ['light text-primary on bg-surface', '#0b3b3e', '#fff4cf'],
    ['light text-secondary on bg-canvas', '#4b6a6c', '#fffbeb'],
    ['light text-on-teal on teal', '#fffdf5', '#00646a'],
    ['light text-on-kuning on kuning', '#0b3b3e', '#ffdb00'],
    ['light text-on-merah on merah', '#fffdf5', '#d9202f'],
    ['light text-on-hijau on hijau', '#fffdf5', '#2f7d4f'],
  ];

  const darkPairs: Array<[string, string, string]> = [
    ['dark text-primary on bg-canvas', '#fff4cf', '#051a1c'],
    ['dark text-primary on bg-surface', '#fff4cf', '#0b2f32'],
    ['dark text-secondary on bg-canvas', '#a9c4c2', '#051a1c'],
    ['dark text-on-teal on teal', '#051a1c', '#3fb6bc'],
    ['dark text-on-kuning on kuning', '#0b3b3e', '#ffdb00'],
    ['dark text-merah on bg-surface', '#ff8a93', '#0b2f32'],
    ['dark text-hijau on bg-surface', '#5bd18c', '#0b2f32'],
  ];

  for (const [label, fg, bg] of [...lightPairs, ...darkPairs]) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(
      ratio >= 4.5,
      `Kontras "${label}" (${fg} vs ${bg}) hanya ${ratio.toFixed(2)}:1 (< 4.5:1)`,
    );
  }
});
