import type { Lokasi, WalkGraph, Zona } from '../types';
import rawLocations from '../data/locations.json';
import rawWalkGraph from '../data/walkGraph.json';

export const MAP_IMAGE_WIDTH = 1129;
export const MAP_IMAGE_HEIGHT = 1361;

// Pusat awal Peta Nyata: UNJ Kampus A Rawamangun, Jakarta Timur (sesuai kesepakatan tim)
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

// TODO: isi dari survei — koordinat batas kampus dan kalkulasi rute nyata akan diaktifkan di prompt rute
export const CAMPUS_BOUNDS_LAT_LNG: null = null;

export function hasVerifiedCoordinates(lokasi: Lokasi): boolean {
  return lokasi.lat !== null && lokasi.lng !== null && lokasi.koordinatVerified;
}
