import assert from 'node:assert/strict';
import test from 'node:test';
import rawLocations from '../data/locations.json';
import type { Lokasi } from '../types';
import {
  getHighlightParts,
  normalizeSearchText,
  searchLocationsRanked,
  stripNoiseWords,
} from './search';

const locations = rawLocations as Lokasi[];

test('normalisasi dan pengabaian kata gedung/fakultas/kantin', () => {
  assert.equal(normalizeSearchText('  Gedung  Dewi Sartika! '), 'gedung dewi sartika');
  assert.equal(stripNoiseWords('gedung dewi sartika'), 'dewi sartika');
  assert.equal(stripNoiseWords('kantin'), 'kantin');
});

test('contoh pencarian wajib berhasil (alias, fakultas/unit, & salah ketik)', () => {
  const cases: Array<[string, string]> = [
    ['pustikom', 'PUSTIKOM'],
    ['perpus', 'UPT Perpustakaan'],
    ['fmpa', 'FMIPA'],
    ['gds', 'Dewi Sartika'],
    ['khd', 'Ki Hajar Dewantara'],
    ['mesjid', 'Masjid'],
    ['teknik', 'FT'],
  ];

  for (const [query, expectedPrefix] of cases) {
    const results = searchLocationsRanked(locations, { query });
    assert.ok(results.length > 0, `Query "${query}" seharusnya mengembalikan hasil`);
    assert.ok(
      results.some((r) => r.lokasi.nama.includes(expectedPrefix)),
      `Query "${query}" seharusnya menemukan lokasi mengandung "${expectedPrefix}"`,
    );
  }
});

test('peringkat menempatkan cocok persis di atas mengandung kata kunci', () => {
  const results = searchLocationsRanked(locations, { query: 'FIP' });
  assert.equal(results[0]?.lokasi.nama, 'FIP');
});

test('sorotan bagian teks yang cocok', () => {
  const parts = getHighlightParts('Gd. Dewi Sartika', 'dewi sartika');
  assert.deepEqual(parts, [
    { text: 'Gd. ', matched: false },
    { text: 'Dewi Sartika', matched: true },
  ]);
});
