import type { KomaSanEntry, KomaSanKategori, KomaSanStatus } from '../../types';

export const KOMASAN_MIN_CHARS = 10;
export const KOMASAN_MAX_CHARS = 500;
export const KOMASAN_RATE_LIMIT_MAX = 3;
export const KOMASAN_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 menit

export const KOMASAN_KATEGORI_LABELS: Record<KomaSanKategori, string> = {
  saran: 'Saran',
  kritik: 'Kritik',
  koreksi: 'Laporan Info Keliru',
  'ide-fitur': 'Ide Fitur',
  fasilitas: 'Info Fasilitas',
  lainnya: 'Lainnya',
};

export const KOMASAN_STATUS_LABELS: Record<KomaSanStatus, string> = {
  baru: 'Baru',
  dibaca: 'Dibaca',
  ditindaklanjuti: 'Ditindaklanjuti',
};

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasExcessiveRepeatedChars(text: string): boolean {
  // Menolak pengulangan karakter yang sama >= 6 kali berturut-turut (misal "aaaaaa" atau "!!!!!!")
  return /(.)\1{5,}/i.test(text);
}

export function checkKomaSanRateLimit(
  timestamps: number[],
  nowMs = Date.now(),
): { allowed: boolean; recentTimestamps: number[]; waitSeconds: number } {
  const cutoff = nowMs - KOMASAN_RATE_LIMIT_WINDOW_MS;
  const recent = timestamps.filter((ts) => ts > cutoff && ts <= nowMs).sort((a, b) => a - b);

  if (recent.length >= KOMASAN_RATE_LIMIT_MAX) {
    const oldestInWindow = recent[0];
    const waitMs = Math.max(1000, oldestInWindow + KOMASAN_RATE_LIMIT_WINDOW_MS - nowMs);
    return {
      allowed: false,
      recentTimestamps: recent,
      waitSeconds: Math.ceil(waitMs / 1000),
    };
  }

  return {
    allowed: true,
    recentTimestamps: recent,
    waitSeconds: 0,
  };
}

export function validateKomaSanSubmission(input: {
  pesan: string;
  honeypot?: string;
}): { ok: true; cleanPesan: string } | { ok: false; error: string } {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, error: 'Pengiriman ditolak oleh filter keamanan.' };
  }

  const cleanPesan = stripHtmlTags(input.pesan);

  if (cleanPesan.length < KOMASAN_MIN_CHARS) {
    return {
      ok: false,
      error: `Masukan minimal ${KOMASAN_MIN_CHARS} karakter agar tim mudah memahami pesanmu.`,
    };
  }

  if (cleanPesan.length > KOMASAN_MAX_CHARS) {
    return {
      ok: false,
      error: `Masukan maksimal ${KOMASAN_MAX_CHARS} karakter.`,
    };
  }

  if (hasExcessiveRepeatedChars(cleanPesan)) {
    return {
      ok: false,
      error: 'Pesan terdeteksi berisi karakter berulang berlebihan. Tulis masukan yang jelas ya.',
    };
  }

  return { ok: true, cleanPesan };
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const str = String(value);
  // Mitigasi formula injection CSV sekaligus escape tanda kutip ganda sesuai RFC-4180
  const safeStr = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safeStr.replace(/"/g, '""')}"`;
}

export function buildKomaSanCsv(entries: KomaSanEntry[]): string {
  const headers = [
    'ID',
    'Tanggal',
    'Status',
    'Kategori',
    'Rating',
    'Lokasi',
    'CatatanID',
    'Pengirim',
    'Peran',
    'Kontak',
    'Pesan',
    'CatatanAdmin',
  ];

  const rows = entries.map((entry) =>
    [
      entry.id,
      entry.createdAt,
      KOMASAN_STATUS_LABELS[entry.status],
      KOMASAN_KATEGORI_LABELS[entry.kategori],
      entry.rating ?? '',
      entry.lokasiTerkait ?? 'Umum',
      entry.catatanId ?? '',
      entry.anonim ? 'Anonim' : entry.nama ?? 'Anonim',
      entry.peran,
      entry.anonim ? '' : entry.kontak ?? '',
      entry.pesan,
      entry.catatanAdmin ?? '',
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  return [headers.map((h) => escapeCsvCell(h)).join(','), ...rows].join('\r\n');
}
