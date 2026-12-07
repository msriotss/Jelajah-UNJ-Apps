import assert from 'node:assert/strict';
import test from 'node:test';
import type { BubbleNote } from '../../types';
import {
  formatFloorLabel,
  formatRelativeTimeId,
  groupBubbleNotesByFloor,
} from './notesMeta';

test('formatFloorLabel menormalkan lantai dan Area luar', () => {
  assert.equal(formatFloorLabel(null), 'Area luar');
  assert.equal(formatFloorLabel(''), 'Area luar');
  assert.equal(formatFloorLabel('6'), 'Lantai 6');
  assert.equal(formatFloorLabel('Lantai dasar'), 'Lantai dasar');
});

test('groupBubbleNotesByFloor mengurutkan lantai tertinggi ke terendah lalu Area luar', () => {
  const sample: BubbleNote[] = [
    {
      id: '1',
      kategori: 'lainnya',
      teks: 'Area parkir luar',
      lantai: null,
      sumber: 'tim',
      diverifikasi: false,
      updatedAt: '2026-12-06T00:00:00.000Z',
    },
    {
      id: '2',
      kategori: 'toilet',
      teks: 'Toilet lantai dasar',
      lantai: 'Lantai dasar',
      sumber: 'tim',
      diverifikasi: true,
      updatedAt: '2026-12-06T00:00:00.000Z',
    },
    {
      id: '3',
      kategori: 'musala',
      teks: 'Di SFD lantai 6 ada musala',
      lantai: 'Lantai 6',
      sumber: 'tim',
      diverifikasi: false,
      updatedAt: '2026-12-06T00:00:00.000Z',
    },
    {
      id: '4',
      kategori: 'wifi',
      teks: 'Wi-Fi di lantai 3',
      lantai: 'Lantai 3',
      sumber: 'tim',
      diverifikasi: true,
      updatedAt: '2026-12-06T00:00:00.000Z',
    },
  ];

  const groups = groupBubbleNotesByFloor(sample);
  assert.deepEqual(
    groups.map((g) => g.floorLabel),
    ['Lantai 6', 'Lantai 3', 'Lantai dasar', 'Area luar'],
  );
});

test('formatRelativeTimeId menghasilkan tanggal relatif bahasa Indonesia', () => {
  const base = Date.parse('2026-12-06T12:00:00.000Z');
  assert.equal(formatRelativeTimeId('2026-12-06T11:59:30.000Z', base), 'baru saja');
  assert.equal(formatRelativeTimeId('2026-12-03T12:00:00.000Z', base), '3 hari lalu');
});
