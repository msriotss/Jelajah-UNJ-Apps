import type { Lokasi, WalkGraph, Zona } from '../types';
import rawLocations from '../data/locations.json';
import rawWalkGraph from '../data/walkGraph.json';

export const MAP_IMAGE_WIDTH = 1024;
export const MAP_IMAGE_HEIGHT = 1536;

// Pusat awal Peta Nyata: UNJ Kampus A Rawamangun, Jakarta Timur
export const UNJ_CAMPUS_A_CENTER: [number, number] = [-6.1945, 106.8788];
export const UNJ_CAMPUS_A_DEFAULT_ZOOM = 17;

export const INITIAL_LOCATIONS: Lokasi[] = rawLocations as Lokasi[];
export const INITIAL_WALK_GRAPH: WalkGraph = rawWalkGraph as WalkGraph;

export const ZONA_LABELS: Record<Zona, string> = {
  utara: 'Zona Utara (Jalan Pemuda)',
  tengah: 'Zona Tengah',
  selatan: 'Zona Selatan (Jalan Rawamangun)',
  timur: 'Zona Timur',
  barat: 'Zona Barat',
};

export function percentToMapXY(xPercent: number, yPercent: number): { mapX: number; mapY: number } {
  const clampedX = Math.min(100, Math.max(0, xPercent));
  const clampedY = Math.min(100, Math.max(0, yPercent));
  return {
    mapX: Math.round((clampedX / 100) * MAP_IMAGE_WIDTH),
    mapY: Math.round((clampedY / 100) * MAP_IMAGE_HEIGHT),
  };
}

export function mapXYToPercent(mapX: number, mapY: number): { xPercent: number; yPercent: number } {
  const xPercent = Math.round(Math.min(100, Math.max(0, (mapX / MAP_IMAGE_WIDTH) * 100)) * 10) / 10;
  const yPercent = Math.round(Math.min(100, Math.max(0, (mapY / MAP_IMAGE_HEIGHT) * 100)) * 10) / 10;
  return { xPercent, yPercent };
}

export function hasVerifiedCoordinates(lokasi: Lokasi): boolean {
  return lokasi.lat !== null && lokasi.lng !== null && lokasi.koordinatVerified;
}
