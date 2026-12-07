import assert from 'node:assert/strict';
import test from 'node:test';
import rawLocations from '../data/locations.json';
import rawWalkGraph from '../data/walkGraph.json';
import type { Lokasi, WalkGraph } from '../types';
import { computeAffineTransform, latLngToMapXY } from './geoToMap';
import {
  computeIllustratedRoute,
  findShortestGraphPath,
  getPolylineLength,
  sampleLatLngPolylineAtMeters,
  samplePolylineAtDistance,
  validateWalkGraph,
} from './routing';

const locations = rawLocations as Lokasi[];
const walkGraph = rawWalkGraph as WalkGraph;

test('graf walkGraph bawaan tidak memiliki simpul terisolasi atau sisi menggantung', () => {
  const validation = validateWalkGraph(walkGraph);
  assert.equal(validation.valid, true);
  assert.deepEqual(validation.isolatedNodeIds, []);
  assert.equal(validation.danglingEdgesCount, 0);
});

test('setiap entranceNode yang terisi di locations.json merujuk ke simpul graf yang ada', () => {
  const nodeIds = new Set(walkGraph.nodes.map((n) => n.id));
  for (const lok of locations) {
    if (lok.entranceNode !== null) {
      assert.ok(
        nodeIds.has(lok.entranceNode),
        `Lokasi ${lok.id} memiliki entranceNode "${lok.entranceNode}" yang tidak ada di walkGraph.json`,
      );
    }
  }
});

test('perhitungan rute peta ilustrasi mengikuti jalan graf dari Halte ke SFD Tower A', () => {
  const halte = locations.find((l) => l.id === 'halte-unj-rawamangun');
  const sfdA = locations.find((l) => l.id === 'sfd-tower-a-ft');
  assert.ok(halte && sfdA);

  const route = computeIllustratedRoute(
    walkGraph,
    { x: halte.mapX, y: halte.mapY },
    sfdA,
    null,
  );
  assert.equal(route.ok, true);
  assert.equal(route.source, 'campus-graph');
  assert.ok(route.points.length >= 4);
  assert.ok(route.distanceMapUnits > 100);
});

test('lokasi dengan entranceNode null jujur mengembalikan error rute belum lengkap', () => {
  const gedungK = locations.find((l) => l.id === 'gedung-k');
  assert.ok(gedungK);
  assert.equal(gedungK.entranceNode, null);

  const route = computeIllustratedRoute(walkGraph, { x: 408, y: 445 }, gedungK, null);
  assert.equal(route.ok, false);
  assert.equal(route.points.length, 0);
  assert.ok(route.errorMessage?.includes('belum lengkap'));
});

test('sampling posisi karakter sepanjang polyline jarak berurutan akurat', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
  ];
  assert.equal(getPolylineLength(pts), 200);

  const midFirst = samplePolylineAtDistance(pts, 50);
  assert.equal(Math.round(midFirst.x), 50);
  assert.equal(Math.round(midFirst.y), 0);
  assert.equal(midFirst.facingLeft, false);

  const midSecond = samplePolylineAtDistance(pts, 150);
  assert.equal(Math.round(midSecond.x), 100);
  assert.equal(Math.round(midSecond.y), 50);
});

test('sampling rute Peta Nyata menginterpolasi lat/lng dan arah hadap kiri/kanan', () => {
  const pts = [
    { lat: -6.194, lng: 106.879 },
    { lat: -6.194, lng: 106.878 },
  ];
  const mid = sampleLatLngPolylineAtMeters(pts, 40);
  assert.ok(mid.lng < 106.879 && mid.lng > 106.878);
  assert.equal(mid.facingLeft, true);
});

test('transformasi affine menolak kurang dari 3 titik atau titik segaris dan menerima 3 titik non-kolinear', () => {
  const uncalibrated = computeAffineTransform(locations);
  assert.equal(uncalibrated.matrix, null);
  assert.equal(uncalibrated.validation.valid, false);

  // Buat 3 titik kolinear -> wajib ditolak
  const collinearLocs = locations.map((l, idx) => {
    if (idx < 3) {
      return {
        ...l,
        lat: -6.194 + idx * 0.001,
        lng: 106.878 + idx * 0.001,
        mapX: 200 + idx * 100,
        mapY: 400 + idx * 100,
        koordinatVerified: true,
      };
    }
    return l;
  });
  assert.equal(computeAffineTransform(collinearLocs).matrix, null);

  // Buat 3 titik non-kolinear terverifikasi -> valid dan akurat
  const validLocs = locations.map((l, idx) => {
    if (idx === 0) {
      return { ...l, lat: -6.193, lng: 106.877, mapX: 200, mapY: 300, koordinatVerified: true };
    }
    if (idx === 1) {
      return { ...l, lat: -6.193, lng: 106.881, mapX: 900, mapY: 300, koordinatVerified: true };
    }
    if (idx === 2) {
      return { ...l, lat: -6.197, lng: 106.877, mapX: 200, mapY: 1100, koordinatVerified: true };
    }
    return l;
  });

  const { matrix, validation } = computeAffineTransform(validLocs);
  assert.equal(validation.valid, true);
  assert.ok(matrix);
  assert.ok(matrix.metersPerMapUnit > 0);

  const projected = latLngToMapXY(-6.195, 106.879, matrix);
  assert.equal(projected.clamped, false);
  assert.ok(Math.abs(projected.x - 550) < 2);
  assert.ok(Math.abs(projected.y - 700) < 2);

  // Uji clamp di luar batas peta
  const outside = latLngToMapXY(-6.18, 106.92, matrix);
  assert.equal(outside.clamped, true);
});

test('Dijkstra mengembalikan null bila graf kosong atau node terputus', () => {
  const disconnectedGraph: WalkGraph = {
    nodes: [
      { id: 'a', mapX: 0, mapY: 0, lat: null, lng: null },
      { id: 'b', mapX: 100, mapY: 0, lat: null, lng: null },
    ],
    edges: [],
  };
  assert.equal(findShortestGraphPath(disconnectedGraph, 'a', 'b'), null);
});
