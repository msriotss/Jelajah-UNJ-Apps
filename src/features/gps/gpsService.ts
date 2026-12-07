import { UNJ_CAMPUS_A_CENTER } from '../../lib/geo';
import { loadGpsCampusConfig } from '../../lib/firebase';
import {
  DEFAULT_GPS_CAMPUS_CONFIG,
  DEFAULT_GPS_SETTINGS,
  readGpsSettings,
  readLocalGpsCampusConfig,
  sanitizeGpsCampusConfig,
  sanitizeGpsSettings,
  writeGpsSettings,
} from '../../lib/storage';
import {
  WALK_SPEED_MPS,
  getLatLngPolylineMeters,
  haversineDistanceMeters,
  sampleLatLngPolylineAtMeters,
  type LatLngPoint,
} from '../../lib/routing';
import type {
  GpsCampusConfig,
  GpsPermissionState,
  GpsPosition,
  GpsSettings,
  GpsSmoothingLevel,
  GpsStatus,
} from '../../types';

export interface GpsSnapshot {
  status: GpsStatus;
  position: GpsPosition | null;
  distanceFromCampusMeters: number | null;
  isWeakSignal: boolean;
  isMoving: boolean;
  facing: 'left' | 'right';
  compassHeading: number | null;
  errorMessage: string | null;
  permissionState: GpsPermissionState;
  lastUpdateAt: number | null;
  updateCount: number;
  rejectedCount: number;
  recoveredRecently: boolean;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  isSimulating: boolean;
  simulationKind: 'none' | 'point' | 'route' | 'weak-signal';
  simulationSpeedMultiplier: 1 | 2;
  settings: GpsSettings;
  campusConfig: GpsCampusConfig;
}

export function computeSpeedBetweenSamples(
  prev: { lat: number; lng: number; timestamp: number },
  next: { lat: number; lng: number; timestamp: number },
): number {
  const dtSeconds = (next.timestamp - prev.timestamp) / 1000;
  if (dtSeconds <= 0.1) return 0;
  const dist = haversineDistanceMeters(prev.lat, prev.lng, next.lat, next.lng);
  return dist / dtSeconds;
}

export function shouldRejectGpsFix(
  prev: GpsPosition | null,
  next: GpsPosition,
  weakThresholdMeters: number,
): { reject: boolean; reason: 'jump' | 'too-inaccurate' | null } {
  if (next.accuracy > weakThresholdMeters * 3) {
    return { reject: true, reason: 'too-inaccurate' };
  }
  if (prev) {
    const dtSec = (next.timestamp - prev.timestamp) / 1000;
    if (dtSec >= 0.3 && dtSec <= 20) {
      const speed = computeSpeedBetweenSamples(prev, next);
      if (speed > 8) {
        return { reject: true, reason: 'jump' };
      }
    }
  }
  return { reject: false, reason: null };
}

export function smoothGpsCoordinate(
  history: GpsPosition[],
  next: GpsPosition,
  level: GpsSmoothingLevel,
): { lat: number; lng: number } {
  if (level === 'mati' || history.length === 0) {
    return { lat: next.lat, lng: next.lng };
  }

  if (level === 'ringan') {
    const recent = [...history.slice(-2), next];
    const baseWeights = recent.length === 3 ? [0.2, 0.3, 0.5] : [0.35, 0.65];
    let weightSum = 0;
    let latSum = 0;
    let lngSum = 0;

    recent.forEach((sample, idx) => {
      const accFactor = 1 / Math.max(5, sample.accuracy);
      const w = (baseWeights[idx] ?? 0.5) * accFactor;
      weightSum += w;
      latSum += sample.lat * w;
      lngSum += sample.lng * w;
    });

    if (weightSum <= 0) return { lat: next.lat, lng: next.lng };
    return { lat: latSum / weightSum, lng: lngSum / weightSum };
  }

  // 'sedang' -> 1D Kalman-like blending terhadap titik terakhir
  const prev = history[history.length - 1];
  const gain = Math.min(0.55, Math.max(0.18, 1 / (1 + next.accuracy / 18)));
  return {
    lat: prev.lat + gain * (next.lat - prev.lat),
    lng: prev.lng + gain * (next.lng - prev.lng),
  };
}

export function evaluateOffRouteState(params: {
  consecutiveCount: number;
  distanceMeters: number;
  thresholdMeters: number;
  isWeakSignal: boolean;
  lastRecalcAtMs: number;
  nowMs: number;
  debounceMs?: number;
}): { nextCount: number; shouldRecalculate: boolean } {
  const {
    consecutiveCount,
    distanceMeters,
    thresholdMeters,
    isWeakSignal,
    lastRecalcAtMs,
    nowMs,
    debounceMs = 10000,
  } = params;

  if (isWeakSignal) {
    return { nextCount: consecutiveCount, shouldRecalculate: false };
  }
  if (distanceMeters <= thresholdMeters) {
    return { nextCount: 0, shouldRecalculate: false };
  }
  const nextCount = consecutiveCount + 1;
  const shouldRecalculate = nextCount >= 3 && nowMs - lastRecalcAtMs >= debounceMs;
  return {
    nextCount: shouldRecalculate ? 0 : nextCount,
    shouldRecalculate,
  };
}

export function computeArrivalRadiusMeters(accuracyMeters: number, minArrivalMeters = 15): number {
  const clampedMin = Math.max(15, minArrivalMeters);
  return Math.max(clampedMin, Math.min(accuracyMeters, 30));
}

export function evaluateArrivalState(params: {
  consecutiveCount: number;
  distanceToTargetMeters: number;
  accuracyMeters: number;
  minArrivalMeters?: number;
}): { nextCount: number; arrived: boolean; radiusMeters: number } {
  const radiusMeters = computeArrivalRadiusMeters(
    params.accuracyMeters,
    params.minArrivalMeters ?? 15,
  );
  if (params.distanceToTargetMeters > radiusMeters) {
    return { nextCount: 0, arrived: false, radiusMeters };
  }
  const nextCount = params.consecutiveCount + 1;
  return {
    nextCount,
    arrived: nextCount >= 3,
    radiusMeters,
  };
}

export function headingToCardinalId(headingDeg: number | null): string {
  if (headingDeg === null || !Number.isFinite(headingDeg)) return '—';
  const normalized = ((headingDeg % 360) + 360) % 360;
  const dirs = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  const idx = Math.round(normalized / 45) % 8;
  return dirs[idx];
}

function getWatchOptions(settings: GpsSettings, isStationaryLong: boolean): PositionOptions {
  const baseMaxAge =
    settings.mode === 'akurat' ? 2000 : settings.mode === 'seimbang' ? 5000 : 12000;
  return {
    enableHighAccuracy: settings.mode !== 'hemat-baterai',
    maximumAge: isStationaryLong ? Math.max(baseMaxAge, 15000) : baseMaxAge,
    timeout: 15000,
  };
}

class CampusGpsService {
  private listeners = new Set<(snap: GpsSnapshot) => void>();
  private state: GpsSnapshot;

  private watchId: number | null = null;
  private movingTimer: number | null = null;
  private lostSignalTimer: number | null = null;
  private recoveryTimer: number | null = null;
  private simIntervalId: number | null = null;
  private weakSimTimerId: number | null = null;

  private rawHistory: GpsPosition[] = [];
  private lastAcceptedRaw: GpsPosition | null = null;
  private lastStepPos: GpsPosition | null = null;
  private lastMovedAtMs = Date.now();
  private stationaryModeActive = false;
  private wasTrackingBeforeHide = false;
  private wakeLockSentinel: { release: () => Promise<void> } | null = null;
  private orientationAttached = false;

  // Simulasi rute in-memory (TIDAK pernah disimpan di localStorage)
  private simRoutePoints: LatLngPoint[] = [];
  private simRouteTotalMeters = 0;
  private simRouteProgressMeters = 0;
  private simWeakBackupAccuracy: number | null = null;

  constructor() {
    const settings =
      typeof window !== 'undefined' ? readGpsSettings() : { ...DEFAULT_GPS_SETTINGS };
    const campusConfig =
      typeof window !== 'undefined'
        ? readLocalGpsCampusConfig()
        : { ...DEFAULT_GPS_CAMPUS_CONFIG };

    const supported =
      typeof navigator !== 'undefined' && 'geolocation' in navigator;

    this.state = {
      status: 'idle',
      position: null,
      distanceFromCampusMeters: null,
      isWeakSignal: false,
      isMoving: false,
      facing: 'right',
      compassHeading: null,
      errorMessage: null,
      permissionState: supported ? 'prompt' : 'unsupported',
      lastUpdateAt: null,
      updateCount: 0,
      rejectedCount: 0,
      recoveredRecently: false,
      wakeLockActive: false,
      wakeLockSupported:
        typeof navigator !== 'undefined' && 'wakeLock' in navigator,
      isSimulating: false,
      simulationKind: 'none',
      simulationSpeedMultiplier: 1,
      settings,
      campusConfig,
    };

    if (typeof window !== 'undefined') {
      this.initPermissionsListener();
      this.initVisibilityListener();
      void this.refreshCampusConfig();
    }
  }

  public getSnapshot(): GpsSnapshot {
    return this.state;
  }

  public subscribe(listener: (snap: GpsSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private patchState(partial: Partial<GpsSnapshot>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  public async refreshCampusConfig(): Promise<GpsCampusConfig> {
    try {
      const loaded = await loadGpsCampusConfig();
      this.patchState({ campusConfig: loaded });
      return loaded;
    } catch {
      return this.state.campusConfig;
    }
  }

  public setCampusConfig(nextConfig: GpsCampusConfig): void {
    this.patchState({ campusConfig: sanitizeGpsCampusConfig(nextConfig) });
  }

  public updateSettings(patch: Partial<GpsSettings>): void {
    const next = sanitizeGpsSettings({ ...this.state.settings, ...patch });
    writeGpsSettings(next);
    const modeChanged =
      next.mode !== this.state.settings.mode ||
      next.minDistanceMeters !== this.state.settings.minDistanceMeters;
    const wakeChanged = next.wakeLock !== this.state.settings.wakeLock;
    const compassChanged = next.compassHeading !== this.state.settings.compassHeading;

    const isWeakSignal =
      this.state.position !== null &&
      this.state.position.accuracy > next.weakThresholdMeters;

    this.patchState({
      settings: next,
      isWeakSignal,
    });

    if (wakeChanged) {
      if (next.wakeLock && this.isTrackingActive()) {
        void this.acquireWakeLock();
      } else {
        void this.releaseWakeLock();
      }
    }

    if (compassChanged) {
      if (next.compassHeading && this.isTrackingActive()) {
        this.attachCompassListener();
      } else {
        this.detachCompassListener();
      }
    }

    if (modeChanged && this.watchId !== null) {
      this.restartWatchInternal();
    }
  }

  public resetSettings(): void {
    const reset = {
      ...DEFAULT_GPS_SETTINGS,
      weakThresholdMeters:
        this.state.campusConfig.defaultWeakThresholdMeters ||
        DEFAULT_GPS_SETTINGS.weakThresholdMeters,
    };
    this.updateSettings(reset);
  }

  public isTrackingActive(): boolean {
    return (
      this.state.status === 'active' ||
      this.state.status === 'weak' ||
      this.state.status === 'lost' ||
      this.state.status === 'requesting' ||
      this.state.status === 'simulating'
    );
  }

  public requestStartGps(): void {
    if (this.state.isSimulating) {
      return;
    }
    if (
      this.state.status === 'active' ||
      this.state.status === 'weak' ||
      this.state.status === 'requesting' ||
      this.state.status === 'out-of-campus'
    ) {
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.patchState({
        status: 'unavailable',
        permissionState: 'unsupported',
        errorMessage:
          'Perangkat atau peramban ini tidak mendukung GPS. Pilih titik awal manual di bawah.',
      });
      return;
    }
    if (this.state.permissionState === 'granted') {
      this.startWatch();
      return;
    }
    this.patchState({ status: 'prompting', errorMessage: null });
  }

  public confirmPermission(): void {
    this.startWatch();
  }

  public declinePermission(): void {
    this.stopGps();
  }

  public stopGps(): void {
    this.clearWatchInternal();
    this.stopSimulationInternal();
    this.detachCompassListener();
    void this.releaseWakeLock();
    this.rawHistory = [];
    this.lastAcceptedRaw = null;
    this.lastStepPos = null;
    this.stationaryModeActive = false;
    this.wasTrackingBeforeHide = false;

    this.patchState({
      status: 'idle',
      position: null,
      distanceFromCampusMeters: null,
      isWeakSignal: false,
      isMoving: false,
      errorMessage: null,
      recoveredRecently: false,
      isSimulating: false,
      simulationKind: 'none',
    });
  }

  public startWatch(): void {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.patchState({
        status: 'unavailable',
        permissionState: 'unsupported',
        errorMessage:
          'Perangkat atau peramban ini tidak mendukung GPS. Pilih titik awal manual di bawah.',
      });
      return;
    }

    this.stopSimulationInternal();
    this.clearWatchInternal();
    this.lastMovedAtMs = Date.now();
    this.stationaryModeActive = false;

    this.patchState({
      status: 'requesting',
      errorMessage: null,
      isSimulating: false,
      simulationKind: 'none',
    });

    if (this.state.settings.wakeLock) {
      void this.acquireWakeLock();
    }
    if (this.state.settings.compassHeading) {
      this.attachCompassListener();
    }

    this.restartWatchInternal();
  }

  private restartWatchInternal(): void {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.resetLostSignalTimer();

    this.watchId = navigator.geolocation.watchPosition(
      (geo) => this.handleRealPosition(geo),
      (err) => this.handleWatchError(err),
      getWatchOptions(this.state.settings, this.stationaryModeActive),
    );
  }

  private handleRealPosition(geo: GeolocationPosition): void {
    if (this.state.isSimulating) return;

    const nowMs = Date.now();
    const rawPos: GpsPosition = {
      lat: geo.coords.latitude,
      lng: geo.coords.longitude,
      accuracy: geo.coords.accuracy ?? 999,
      speed: typeof geo.coords.speed === 'number' ? geo.coords.speed : null,
      heading: typeof geo.coords.heading === 'number' ? geo.coords.heading : null,
      timestamp: geo.timestamp || nowMs,
      rawLat: geo.coords.latitude,
      rawLng: geo.coords.longitude,
    };

    const rejection = shouldRejectGpsFix(
      this.lastAcceptedRaw,
      rawPos,
      this.state.settings.weakThresholdMeters,
    );

    if (rejection.reject) {
      this.patchState({
        rejectedCount: this.state.rejectedCount + 1,
        ...(rejection.reason === 'too-inaccurate'
          ? {
              isWeakSignal: true,
              status: this.state.status === 'idle' ? 'weak' : this.state.status,
            }
          : {}),
      });
      return;
    }

    const wasLost = this.state.status === 'lost';
    this.lastAcceptedRaw = rawPos;
    this.resetLostSignalTimer();

    const smoothed = smoothGpsCoordinate(
      this.rawHistory,
      rawPos,
      this.state.settings.smoothing,
    );
    this.rawHistory = [...this.rawHistory.slice(-9), rawPos];

    const finalPos: GpsPosition = {
      ...rawPos,
      lat: smoothed.lat,
      lng: smoothed.lng,
    };

    this.applyValidPosition(finalPos, false, wasLost);
  }

  private applyValidPosition(
    pos: GpsPosition,
    fromSimulation: boolean,
    wasLost = false,
  ): void {
    const centerLat = this.state.campusConfig.centerLat || UNJ_CAMPUS_A_CENTER[0];
    const centerLng = this.state.campusConfig.centerLng || UNJ_CAMPUS_A_CENTER[1];
    const radius = this.state.campusConfig.campusRadiusMeters || 1500;

    const distFromCampus = Math.round(
      haversineDistanceMeters(pos.lat, pos.lng, centerLat, centerLng),
    );
    const isWeak = pos.accuracy > this.state.settings.weakThresholdMeters;

    if (!fromSimulation && distFromCampus > radius) {
      this.patchState({
        position: pos,
        distanceFromCampusMeters: distFromCampus,
        isWeakSignal: isWeak,
        status: 'out-of-campus',
        errorMessage: 'Kamu belum di area kampus',
        isMoving: false,
        lastUpdateAt: Date.now(),
        updateCount: this.state.updateCount + 1,
      });
      return;
    }

    let nextFacing = this.state.facing;
    let nextMoving = this.state.isMoving;

    const prev = this.lastStepPos;
    if (isWeak) {
      nextMoving = false;
    } else if (prev) {
      const movedMeters = haversineDistanceMeters(prev.lat, prev.lng, pos.lat, pos.lng);
      if (movedMeters >= this.state.settings.minDistanceMeters) {
        if (Math.abs(pos.lng - prev.lng) > 1e-7) {
          nextFacing = pos.lng < prev.lng ? 'left' : 'right';
        }
        this.lastStepPos = pos;
        this.lastMovedAtMs = Date.now();
        nextMoving = true;

        if (this.stationaryModeActive && !fromSimulation) {
          this.stationaryModeActive = false;
          this.restartWatchInternal();
        }

        if (this.movingTimer !== null) {
          window.clearTimeout(this.movingTimer);
        }
        this.movingTimer = window.setTimeout(() => {
          this.patchState({ isMoving: false });
        }, 1400);
      } else if (!fromSimulation && Date.now() - this.lastMovedAtMs > 30000) {
        if (!this.stationaryModeActive) {
          this.stationaryModeActive = true;
          this.restartWatchInternal();
        }
      }
    } else {
      this.lastStepPos = pos;
      this.lastMovedAtMs = Date.now();
    }

    if (wasLost) {
      if (this.recoveryTimer !== null) window.clearTimeout(this.recoveryTimer);
      this.recoveryTimer = window.setTimeout(() => {
        this.patchState({ recoveredRecently: false });
      }, 450);
    }

    this.patchState({
      status: fromSimulation ? 'simulating' : isWeak ? 'weak' : 'active',
      position: pos,
      distanceFromCampusMeters: distFromCampus,
      isWeakSignal: isWeak,
      isMoving: nextMoving,
      facing: nextFacing,
      errorMessage: null,
      lastUpdateAt: Date.now(),
      updateCount: this.state.updateCount + 1,
      recoveredRecently: wasLost,
    });
  }

  private handleWatchError(err: GeolocationPositionError): void {
    this.clearWatchInternal();
    void this.releaseWakeLock();

    if (err.code === err.PERMISSION_DENIED) {
      this.patchState({
        status: 'denied',
        permissionState: 'denied',
        errorMessage:
          'Izin lokasi ditolak. Ikuti panduan pengaktifan izin atau pilih titik awal manual.',
      });
    } else if (err.code === err.TIMEOUT) {
      this.patchState({
        status: 'timeout',
        errorMessage:
          'Waktu pencarian sinyal GPS habis. Coba lagi atau pilih titik awal manual.',
      });
    } else {
      this.patchState({
        status: 'unavailable',
        errorMessage:
          'Sinyal GPS tidak tersedia saat ini. Kamu bisa memilih titik awal manual.',
      });
    }
  }

  private resetLostSignalTimer(): void {
    if (this.lostSignalTimer !== null) {
      window.clearTimeout(this.lostSignalTimer);
    }
    this.lostSignalTimer = window.setTimeout(() => {
      if (
        !this.state.isSimulating &&
        (this.state.status === 'active' ||
          this.state.status === 'weak' ||
          this.state.status === 'requesting')
      ) {
        this.patchState({
          status: 'lost',
          isMoving: false,
          errorMessage: 'Sinyal GPS hilang lebih dari 15 detik',
        });
      }
    }, 15000);
  }

  private clearWatchInternal(): void {
    if (
      this.watchId !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    if (this.movingTimer !== null) {
      window.clearTimeout(this.movingTimer);
      this.movingTimer = null;
    }
    if (this.lostSignalTimer !== null) {
      window.clearTimeout(this.lostSignalTimer);
      this.lostSignalTimer = null;
    }
  }

  // --- SIMULASI TES LAPANGAN (TIDAK DISIMPAN PERSISTEN) ---

  public startSimulatedPoint(lat: number, lng: number, accuracy = 8): void {
    this.clearWatchInternal();
    this.stopSimulationInternal();
    const pos: GpsPosition = {
      lat,
      lng,
      accuracy,
      speed: 0,
      heading: this.state.compassHeading,
      timestamp: Date.now(),
      rawLat: lat,
      rawLng: lng,
    };
    this.patchState({
      isSimulating: true,
      simulationKind: 'point',
      status: 'simulating',
      errorMessage: null,
    });
    this.applyValidPosition(pos, true);
  }

  public startSimulatedRouteWalk(
    routePoints: LatLngPoint[],
    speedMultiplier: 1 | 2 = 1,
  ): void {
    if (routePoints.length < 2) return;
    this.clearWatchInternal();
    this.stopSimulationInternal();

    this.simRoutePoints = routePoints;
    this.simRouteTotalMeters = getLatLngPolylineMeters(routePoints);
    this.simRouteProgressMeters = 0;

    this.patchState({
      isSimulating: true,
      simulationKind: 'route',
      simulationSpeedMultiplier: speedMultiplier,
      status: 'simulating',
      errorMessage: null,
    });

    const tick = () => {
      const stepMeters = WALK_SPEED_MPS * this.state.simulationSpeedMultiplier * 0.8;
      this.simRouteProgressMeters = Math.min(
        this.simRouteTotalMeters,
        this.simRouteProgressMeters + stepMeters,
      );
      const sample = sampleLatLngPolylineAtMeters(
        this.simRoutePoints,
        this.simRouteProgressMeters,
      );

      // Derau acak 5–20m agar menguji smoothing & ketahanan jalur secara realistis
      const noiseMeters = 5 + Math.random() * 15;
      const angle = Math.random() * Math.PI * 2;
      const dLat = (Math.cos(angle) * noiseMeters) / 111320;
      const dLng =
        (Math.sin(angle) * noiseMeters) /
        (111320 * Math.cos((sample.lat * Math.PI) / 180));

      const accuracy =
        this.state.simulationKind === 'weak-signal' ? 80 : Math.round(6 + Math.random() * 10);

      const pos: GpsPosition = {
        lat: sample.lat + dLat,
        lng: sample.lng + dLng,
        accuracy,
        speed: WALK_SPEED_MPS * this.state.simulationSpeedMultiplier,
        heading: sample.facingLeft ? 270 : 90,
        timestamp: Date.now(),
        rawLat: sample.lat + dLat,
        rawLng: sample.lng + dLng,
      };
      this.applyValidPosition(pos, true);

      if (this.simRouteProgressMeters >= this.simRouteTotalMeters && this.simIntervalId !== null) {
        window.clearInterval(this.simIntervalId);
        this.simIntervalId = null;
      }
    };

    tick();
    this.simIntervalId = window.setInterval(tick, 800);
  }

  public setSimulationSpeedMultiplier(mult: 1 | 2): void {
    this.patchState({ simulationSpeedMultiplier: mult });
  }

  public triggerWeakSignalSimulation(): void {
    const basePos = this.state.position ?? {
      lat: this.state.campusConfig.centerLat,
      lng: this.state.campusConfig.centerLng,
      accuracy: 10,
      speed: 0,
      heading: null,
      timestamp: Date.now(),
    };
    this.simWeakBackupAccuracy = basePos.accuracy;
    if (this.weakSimTimerId !== null) {
      window.clearTimeout(this.weakSimTimerId);
    }

    const nextKind =
      this.state.simulationKind === 'route' ? 'weak-signal' : 'weak-signal';
    this.patchState({
      isSimulating: true,
      simulationKind: nextKind,
      status: 'simulating',
      isWeakSignal: true,
      position: { ...basePos, accuracy: 80, timestamp: Date.now() },
    });

    this.weakSimTimerId = window.setTimeout(() => {
      const restoredAcc = this.simWeakBackupAccuracy ?? 10;
      const current = this.state.position;
      if (current && this.state.isSimulating) {
        this.patchState({
          simulationKind: this.simRoutePoints.length >= 2 ? 'route' : 'point',
          isWeakSignal: restoredAcc > this.state.settings.weakThresholdMeters,
          position: { ...current, accuracy: restoredAcc, timestamp: Date.now() },
        });
      }
      this.weakSimTimerId = null;
    }, 10000);
  }

  public stopSimulation(): void {
    this.stopSimulationInternal();
    this.stopGps();
  }

  private stopSimulationInternal(): void {
    if (this.simIntervalId !== null) {
      window.clearInterval(this.simIntervalId);
      this.simIntervalId = null;
    }
    if (this.weakSimTimerId !== null) {
      window.clearTimeout(this.weakSimTimerId);
      this.weakSimTimerId = null;
    }
    this.simRoutePoints = [];
    this.simRouteProgressMeters = 0;
  }

  // --- KOMPAS & WAKE LOCK ---

  public async requestCompassPermissionIfNeeded(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DevOrient && typeof DevOrient.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        if (res === 'granted') {
          this.attachCompassListener();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }
    this.attachCompassListener();
    return true;
  }

  private onDeviceOrientation = (ev: DeviceOrientationEvent) => {
    const webkitHeading = (ev as unknown as { webkitCompassHeading?: number })
      .webkitCompassHeading;
    let heading: number | null = null;
    if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
      heading = Math.round(webkitHeading);
    } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
      heading = Math.round((360 - ev.alpha) % 360);
    }
    if (heading !== null && heading !== this.state.compassHeading) {
      this.patchState({ compassHeading: heading });
    }
  };

  private attachCompassListener(): void {
    if (typeof window === 'undefined' || this.orientationAttached) return;
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    this.orientationAttached = true;
  }

  private detachCompassListener(): void {
    if (typeof window === 'undefined' || !this.orientationAttached) return;
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    this.orientationAttached = false;
  }

  private async acquireWakeLock(): Promise<void> {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) {
      this.patchState({ wakeLockSupported: false, wakeLockActive: false });
      return;
    }
    try {
      this.wakeLockSentinel = await nav.wakeLock.request('screen');
      this.patchState({ wakeLockActive: true, wakeLockSupported: true });
    } catch {
      this.patchState({ wakeLockActive: false });
    }
  }

  private async releaseWakeLock(): Promise<void> {
    if (!this.wakeLockSentinel) {
      if (this.state.wakeLockActive) {
        this.patchState({ wakeLockActive: false });
      }
      return;
    }
    try {
      await this.wakeLockSentinel.release();
    } catch {
      // Abaikan
    } finally {
      this.wakeLockSentinel = null;
      this.patchState({ wakeLockActive: false });
    }
  }

  private initPermissionsListener(): void {
    if (
      typeof navigator === 'undefined' ||
      !navigator.permissions ||
      typeof navigator.permissions.query !== 'function'
    ) {
      return;
    }
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((permStatus) => {
        const update = () => {
          const mapped: GpsPermissionState =
            permStatus.state === 'granted'
              ? 'granted'
              : permStatus.state === 'denied'
                ? 'denied'
                : 'prompt';
          this.patchState({ permissionState: mapped });
        };
        update();
        permStatus.onchange = update;
      })
      .catch(() => {
        // Beberapa peramban tidak mendukung permissions.query untuk geolocation
      });
  }

  private initVisibilityListener(): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.watchId !== null) {
          this.wasTrackingBeforeHide = true;
          this.clearWatchInternal();
          void this.releaseWakeLock();
        }
      } else if (this.wasTrackingBeforeHide && !this.state.isSimulating) {
        this.wasTrackingBeforeHide = false;
        this.startWatch();
      }
    });
  }
}

export const gpsService = new CampusGpsService();
