import { useEffect, useState } from 'react';
import { gpsService, type GpsSnapshot } from './gpsService';
import type { GpsCampusConfig, GpsSettings, GpsStatus } from '../../types';
import type { LatLngPoint } from '../../lib/routing';

export type { GpsStatus };

export interface UseCampusGpsResult extends GpsSnapshot {
  requestStartGps: () => void;
  confirmPermission: () => void;
  declinePermission: () => void;
  stopGps: () => void;
  updateSettings: (patch: Partial<GpsSettings>) => void;
  resetSettings: () => void;
  setCampusConfig: (cfg: GpsCampusConfig) => void;
  startSimulatedPoint: (lat: number, lng: number, accuracy?: number) => void;
  startSimulatedRouteWalk: (routePoints: LatLngPoint[], speedMultiplier?: 1 | 2) => void;
  setSimulationSpeedMultiplier: (mult: 1 | 2) => void;
  triggerWeakSignalSimulation: () => void;
  stopSimulation: () => void;
  requestCompassPermissionIfNeeded: () => Promise<boolean>;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

const boundActions = {
  requestStartGps: () => gpsService.requestStartGps(),
  confirmPermission: () => gpsService.confirmPermission(),
  declinePermission: () => gpsService.declinePermission(),
  stopGps: () => gpsService.stopGps(),
  updateSettings: (patch: Partial<GpsSettings>) => gpsService.updateSettings(patch),
  resetSettings: () => gpsService.resetSettings(),
  setCampusConfig: (cfg: GpsCampusConfig) => gpsService.setCampusConfig(cfg),
  startSimulatedPoint: (lat: number, lng: number, accuracy?: number) =>
    gpsService.startSimulatedPoint(lat, lng, accuracy),
  startSimulatedRouteWalk: (routePoints: LatLngPoint[], speedMultiplier?: 1 | 2) =>
    gpsService.startSimulatedRouteWalk(routePoints, speedMultiplier),
  setSimulationSpeedMultiplier: (mult: 1 | 2) => gpsService.setSimulationSpeedMultiplier(mult),
  triggerWeakSignalSimulation: () => gpsService.triggerWeakSignalSimulation(),
  stopSimulation: () => gpsService.stopSimulation(),
  requestCompassPermissionIfNeeded: () => gpsService.requestCompassPermissionIfNeeded(),
};

export function useCampusGps(): UseCampusGpsResult {
  const [snapshot, setSnapshot] = useState<GpsSnapshot>(() => gpsService.getSnapshot());

  useEffect(() => {
    return gpsService.subscribe(setSnapshot);
  }, []);

  return {
    ...snapshot,
    ...boundActions,
  };
}

export const useGps = useCampusGps;
