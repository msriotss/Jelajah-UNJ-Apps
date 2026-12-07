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

test('contoh pencarian wajib berhasil (alias & salah ketik)', () => {
  const cases: Array<[string, string]> = [
    ['sfd', 'SFD'],
    ['perpus', 'Perpustakaan UNJ'],
    ['fmpa', 'FMIPA'],
    ['kanbir', 'Kantin Biru'],
    ['gds', 'Gedung Dewi Sartika'],
    ['khd', 'Gedung Ki Hajar Dewantara'],
    ['mesjid', 'Masjid'],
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
  const results = searchLocationsRanked(locations, { query: 'Kantin' });
  assert.equal(results[0]?.lokasi.nama, 'Kantin');
});

test('sorotan bagian teks yang cocok', () => {
  const parts = getHighlightParts('Kantin Biru', 'kantin biru');
  assert.deepEqual(parts, [
    { text: 'Kantin ', matched: false },
    { text: 'Biru', matched: true },
  ]);
});
