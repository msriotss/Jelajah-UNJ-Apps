import assert from 'node:assert/strict';
import test from 'node:test';
import type { KomaSanEntry } from '../../types';
import {
  buildKomaSanCsv,
  checkKomaSanRateLimit,
  stripHtmlTags,
  validateKomaSanSubmission,
} from './komasanUtils';

test('stripHtmlTags membersihkan tag HTML berbahaya', () => {
  assert.equal(stripHtmlTags('<b>Halo</b> <script>alert(1)</script> UNJ'), 'Halo alert(1) UNJ');
});

test('validateKomaSanSubmission menolak honeypot, teks terlalu pendek, dan karakter berulang', () => {
  const bot = validateKomaSanSubmission({ pesan: 'Pesan valid cukup panjang', honeypot: 'spam' });
  assert.equal(bot.ok, false);

  const shortMsg = validateKomaSanSubmission({ pesan: 'pendek' });
  assert.equal(shortMsg.ok, false);

  const repeated = validateKomaSanSubmission({ pesan: 'Tolong cek aaaaaaaa sekarang!' });
  assert.equal(repeated.ok, false);

  const valid = validateKomaSanSubmission({ pesan: 'Musala SFD Tower A lantai 6 sudah bersih.' });
  assert.equal(valid.ok, true);
});

test('checkKomaSanRateLimit membatasi maksimal 3 kiriman per 10 menit', () => {
  const now = 1_700_000_000_000;
  const under = checkKomaSanRateLimit([now - 60_000, now - 120_000], now);
  assert.equal(under.allowed, true);

  const over = checkKomaSanRateLimit([now - 30_000, now - 60_000, now - 90_000], now);
  assert.equal(over.allowed, false);
  assert.ok(over.waitSeconds > 0);
});

test('buildKomaSanCsv melakukan escaping RFC-4180 dengan benar', () => {
  const sample: KomaSanEntry[] = [
    {
      id: 'k-1',
      nama: null,
      kontak: null,
      anonim: true,
      peran: 'mahasiswa',
      kategori: 'koreksi',
      lokasiId: 'gd-dewi-sartika',
      lokasiTerkait: 'Gd. Dewi Sartika',
      catatanId: 'n-1',
      pesan: 'Info "Lantai 2", kurang tepat\nMohon dicek',
      rating: null,
      createdAt: '2026-12-06T10:00:00.000Z',
      synced: true,
      status: 'baru',
      catatanAdmin: 'Sudah dijadwalkan cek',
    },
  ];

  const csv = buildKomaSanCsv(sample);
  assert.ok(csv.includes('"Info ""Lantai 2"", kurang tepat\nMohon dicek"'));
  assert.ok(csv.includes('"Anonim"'));
  assert.ok(csv.includes('"Gd. Dewi Sartika"'));
});
