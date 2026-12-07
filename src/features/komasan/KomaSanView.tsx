import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Download,
  ExternalLink,
  Inbox,
  MessageSquareHeart,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  KomaSanEntry,
  KomaSanKategori,
  KomaSanPeran,
  KomaSanStatus,
  Lokasi,
  UserProfile,
} from '../../types';
import {
  deleteKomaSanEntry,
  listKomaSanEntries,
  submitKomaSanEntry,
  syncPendingKomaSanEntries,
  updateKomaSanEntry,
} from '../../lib/firebase';
import {
  readKomaSanDraft,
  readKomaSanRateLimit,
  writeKomaSanDraft,
  writeKomaSanRateLimit,
} from '../../lib/storage';
import { EmptyState } from '../../components/EmptyState';
import { LocationListSkeleton } from '../../components/Skeleton';
import { CompanionAvatar, type AvatarExpression } from '../avatar/CompanionAvatar';
import { KomaSanMascot } from './KomaSanMascot';
import {
  KOMASAN_KATEGORI_LABELS,
  KOMASAN_MAX_CHARS,
  KOMASAN_MIN_CHARS,
  KOMASAN_STATUS_LABELS,
  buildKomaSanCsv,
  checkKomaSanRateLimit,
  validateKomaSanSubmission,
} from './komasanUtils';

export interface KomaSanPreset {
  kategori: KomaSanKategori;
  lokasiId?: string;
  lokasiNama?: string;
  catatanId?: string;
  catatanTeks?: string;
  pesan?: string;
  key: number;
}

interface KomaSanViewProps {
  locations: Lokasi[];
  profile: UserProfile;
  preset?: KomaSanPreset | null;
  adminUnlocked?: boolean;
  onEntriesUpdated?: (entries: KomaSanEntry[]) => void;
  onOpenNoteEditor?: (lokasiId: string, noteId: string | null) => void;
}

const PERAN_OPTIONS: { id: KomaSanPeran; label: string }[] = [
  { id: 'mahasiswa', label: 'Mahasiswa UNJ' },
  { id: 'pengunjung', label: 'Pengunjung / Tamu' },
  { id: 'eksternal', label: 'Pihak Eksternal' },
];

const KATEGORI_OPTIONS: { id: KomaSanKategori; label: string }[] = [
  { id: 'saran', label: 'Saran' },
  { id: 'kritik', label: 'Kritik' },
  { id: 'koreksi', label: 'Laporan Info Keliru' },
  { id: 'ide-fitur', label: 'Ide Fitur' },
  { id: 'lainnya', label: 'Lainnya' },
];

const RATING_OPTIONS: { score: number; label: string; exp: AvatarExpression }[] = [
  { score: 1, label: 'Sedih', exp: 'sedih' },
  { score: 2, label: 'Bingung', exp: 'bingung' },
  { score: 3, label: 'Ngantuk', exp: 'ngantuk' },
  { score: 4, label: 'Senang', exp: 'senang' },
  { score: 5, label: 'Semangat', exp: 'semangat' },
];

export function KomaSanView({
  locations,
  profile,
  preset,
  adminUnlocked = false,
  onEntriesUpdated,
  onOpenNoteEditor,
}: KomaSanViewProps) {
  const [entries, setEntries] = useState<KomaSanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state dengan auto-restore draft lokal
  const [initialDraft] = useState(() => readKomaSanDraft());
  const [peran, setPeran] = useState<KomaSanPeran>(initialDraft?.peran ?? 'mahasiswa');
  const [kategori, setKategori] = useState<KomaSanKategori>(
    preset?.kategori ?? initialDraft?.kategori ?? 'saran',
  );
  const [selectedLokasiId, setSelectedLokasiId] = useState<string>(
    preset?.lokasiId ?? initialDraft?.lokasiId ?? '',
  );
  const [lokasiFilterQuery, setLokasiFilterQuery] = useState('');
  const [catatanId, setCatatanId] = useState<string | null>(
    preset?.catatanId ?? initialDraft?.catatanId ?? null,
  );
  const [catatanPreview, setCatatanPreview] = useState<string | null>(
    preset?.catatanTeks ?? null,
  );
  const [pesan, setPesan] = useState(preset?.pesan ?? initialDraft?.pesan ?? '');
  const [rating, setRating] = useState<number | null>(initialDraft?.rating ?? null);
  const [anonim, setAnonim] = useState<boolean>(initialDraft?.anonim ?? true);
  const [nama, setNama] = useState(initialDraft?.nama ?? '');
  const [kontak, setKontak] = useState(initialDraft?.kontak ?? '');
  const [honeypot, setHoneypot] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [submittedEntry, setSubmittedEntry] = useState<KomaSanEntry | null>(null);

  // Admin Inbox filters & editing state
  const [adminStatusFilter, setAdminStatusFilter] = useState<KomaSanStatus | 'semua'>('semua');
  const [adminKategoriFilter, setAdminKategoriFilter] = useState<KomaSanKategori | 'semua'>('semua');
  const [adminSearch, setAdminSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [adminNoteDrafts, setAdminNoteDrafts] = useState<Record<string, string>>({});

  // Sync preset saat dipicu dari Bubble Notes ("Info ini keliru?")
  useEffect(() => {
    if (!preset) return;
    setKategori(preset.kategori);
    if (preset.lokasiId) {
      setSelectedLokasiId(preset.lokasiId);
    } else if (preset.lokasiNama) {
      const matched = locations.find((l) => l.nama === preset.lokasiNama);
      setSelectedLokasiId(matched?.id ?? '');
    }
    setCatatanId(preset.catatanId ?? null);
    setCatatanPreview(preset.catatanTeks ?? null);
    if (preset.pesan !== undefined) {
      setPesan(preset.pesan);
    }
    setSubmittedEntry(null);
    setFormError(null);
  }, [preset, locations]);

  // Simpan draft otomatis ke localStorage
  useEffect(() => {
    const selectedLok = locations.find((l) => l.id === selectedLokasiId);
    writeKomaSanDraft({
      kategori,
      peran,
      lokasiId: selectedLokasiId || null,
      lokasiTerkait: selectedLok?.nama ?? null,
      catatanId,
      pesan,
      rating,
      anonim,
      nama,
      kontak,
      updatedAt: new Date().toISOString(),
    });
  }, [anonim, catatanId, kategori, kontak, locations, nama, peran, pesan, rating, selectedLokasiId]);

  const updateEntriesState = (next: KomaSanEntry[]) => {
    setEntries(next);
    onEntriesUpdated?.(next);
  };

  useEffect(() => {
    let active = true;
    listKomaSanEntries()
      .then((data) => {
        if (active) {
          updateEntriesState(data);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    const handleOnline = () => {
      syncPendingKomaSanEntries().then(({ syncedCount }) => {
        if (syncedCount > 0) {
          listKomaSanEntries().then((fresh) => {
            if (active) updateEntriesState(fresh);
          });
        }
      });
    };

    window.addEventListener('online', handleOnline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const filteredLocations = useMemo(() => {
    const q = lokasiFilterQuery.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (l) =>
        l.nama.toLowerCase().includes(q) ||
        l.alias.some((a) => a.toLowerCase().includes(q)),
    );
  }, [locations, lokasiFilterQuery]);

  const pendingSyncCount = useMemo(
    () => entries.filter((e) => !e.synced).length,
    [entries],
  );

  const unreadCount = useMemo(
    () => entries.filter((e) => e.status === 'baru').length,
    [entries],
  );

  const averageRating = useMemo(() => {
    const rated = entries.filter((e) => typeof e.rating === 'number');
    if (rated.length === 0) return null;
    const total = rated.reduce((sum, e) => sum + (e.rating ?? 0), 0);
    return (total / rated.length).toFixed(1);
  }, [entries]);

  const adminFilteredEntries = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      if (adminStatusFilter !== 'semua' && entry.status !== adminStatusFilter) return false;
      if (adminKategoriFilter !== 'semua' && entry.kategori !== adminKategoriFilter) return false;
      if (q) {
        const haystack = [
          entry.pesan,
          entry.lokasiTerkait ?? '',
          entry.nama ?? 'anonim',
          entry.catatanAdmin ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [adminKategoriFilter, adminSearch, adminStatusFilter, entries]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validation = validateKomaSanSubmission({ pesan, honeypot });
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    const rateHistory = readKomaSanRateLimit();
    const rateCheck = checkKomaSanRateLimit(rateHistory, Date.now());
    if (!rateCheck.allowed) {
      const waitMin = Math.ceil(rateCheck.waitSeconds / 60);
      setFormError(
        `Kamu sudah mengirim 3 masukan dalam 10 menit terakhir. Tunggu sekitar ${waitMin} menit lagi ya.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const chosenLokasi = locations.find((l) => l.id === selectedLokasiId) ?? null;
      const created = await submitKomaSanEntry({
        nama: anonim ? null : nama.trim() || null,
        kontak: anonim ? null : kontak.trim() || null,
        anonim,
        peran,
        kategori,
        lokasiId: chosenLokasi?.id ?? null,
        lokasiTerkait: chosenLokasi?.nama ?? null,
        catatanId,
        pesan: validation.cleanPesan,
        rating,
      });

      writeKomaSanRateLimit([...rateCheck.recentTimestamps, Date.now()]);
      writeKomaSanDraft(null);
      updateEntriesState([created, ...entries]);
      setSubmittedEntry(created);
      setPesan('');
      setSelectedLokasiId('');
      setLokasiFilterQuery('');
      setCatatanId(null);
      setCatatanPreview(null);
      setRating(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: KomaSanStatus) => {
    const next = entries.map((e) => (e.id === id ? { ...e, status } : e));
    updateEntriesState(next);
    await updateKomaSanEntry(id, { status });
  };

  const handleSaveAdminNote = async (id: string) => {
    const text = (adminNoteDrafts[id] ?? '').trim() || null;
    const next = entries.map((e) => (e.id === id ? { ...e, catatanAdmin: text } : e));
    updateEntriesState(next);
    await updateKomaSanEntry(id, { catatanAdmin: text });
  };

  const handleDeleteEntry = async (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    updateEntriesState(next);
    setConfirmDeleteId(null);
    await deleteKomaSanEntry(id);
  };

  const handleExportCsv = () => {
    const csvContent = buildKomaSanCsv(adminFilteredEntries);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `komasan-masukan-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Kotak Pos Koma-san */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="unj-card rounded-3xl bg-gradient-to-br from-[#FFF8E1] via-[#FFFFFF] to-[#E5EFE3] dark:from-[#1D3528] dark:via-[#13241B] dark:to-[#183024] p-5 flex flex-col sm:flex-row sm:items-center gap-4"
      >
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <KomaSanMascot size={78} waving />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                Koma-san
              </h1>
              <span className="text-xs font-bold text-[#1B5E3B] dark:text-[#F4C430]">
                · Kotak Masukan &amp; Saran UNJ
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mt-1">
              Sampaikan saran fitur, kritik, laporan info gedung keliru, atau ide baru untuk bantu
              Jelajah UNJ semakin akurat.
            </p>
          </div>
        </div>

        {pendingSyncCount > 0 && (
          <div className="shrink-0 inline-flex items-center gap-2 rounded-2xl border border-[#E09F3E]/50 bg-[#FFF8E1] dark:bg-[#2F2815] px-3.5 py-2 text-xs font-bold text-[#132A1E] dark:text-[#F4C430]">
            <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Menunggu koneksi ({pendingSyncCount})</span>
          </div>
        )}
      </motion.section>

      <div className={`grid grid-cols-1 ${adminUnlocked ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto'} gap-6 items-start`}>
        {/* Kolom Form / Layar Terima Kasih */}
        <div className={adminUnlocked ? 'lg:col-span-5' : 'w-full'}>
          <AnimatePresence mode="wait">
            {submittedEntry ? (
              <motion.section
                key="celebration"
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="unj-card rounded-3xl bg-[var(--bg-surface)] p-6 text-center space-y-4"
              >
                <div className="flex items-center justify-center gap-3">
                  <motion.div
                    initial={{ scale: 0.8, rotate: -6 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                  >
                    <CompanionAvatar
                      companion={profile.companion}
                      outfit={profile.outfit}
                      expression="semangat"
                      pose="sorak"
                      size={88}
                    />
                  </motion.div>
                  <KomaSanMascot size={82} waving />
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B5E3B] dark:text-[#48BFA8]">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Surat masuk ke Koma-san!</span>
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                    Terima kasih atas masukanmu!
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                    {submittedEntry.synced
                      ? 'Masukanmu sudah tersimpan dan siap ditinjau oleh tim Jelajah UNJ.'
                      : 'Sedang mode offline — masukanmu masuk antrean dan otomatis terkirim saat koneksi kembali.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSubmittedEntry(null)}
                  className="unj-btn min-h-[46px] px-6 rounded-2xl bg-[#1B5E3B] text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#14492D]"
                >
                  <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim masukan lagi</span>
                </button>
              </motion.section>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleSubmit}
                className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-5"
              >
                {/* Honeypot anti-bot tersembunyi */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="komasan-website">Biarkan kosong</label>
                  <input
                    id="komasan-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {/* Kutipan catatan bila berasal dari "Info ini keliru?" */}
                {catatanPreview && (
                  <div className="rounded-2xl border border-[#9E2A2B]/30 bg-[#9E2A2B]/8 dark:bg-[#9E2A2B]/20 p-3.5 text-xs space-y-1">
                    <div className="font-bold text-[#9E2A2B] dark:text-[#FCA5A5]">
                      Melaporkan info keliru:
                    </div>
                    <p className="font-semibold text-[var(--text-primary)]">“{catatanPreview}”</p>
                  </div>
                )}

                {/* Peran Pengirim */}
                <div>
                  <label
                    htmlFor="komasan-peran"
                    className="block font-display text-xs font-bold text-[var(--text-primary)] mb-2"
                  >
                    Kamu siapa?
                  </label>
                  <div id="komasan-peran" className="grid grid-cols-3 gap-2">
                    {PERAN_OPTIONS.map((item) => {
                      const active = peran === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPeran(item.id)}
                          aria-pressed={active}
                          className={`unj-btn min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap truncate ${
                            active
                              ? 'bg-[#1B5E3B] text-white'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5 Jenis Masukan */}
                <div>
                  <label
                    htmlFor="komasan-kategori"
                    className="block font-display text-xs font-bold text-[var(--text-primary)] mb-2"
                  >
                    Jenis masukan
                  </label>
                  <div id="komasan-kategori" className="flex flex-wrap gap-2">
                    {KATEGORI_OPTIONS.map((item) => {
                      const active = kategori === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setKategori(item.id)}
                          aria-pressed={active}
                          className={`unj-btn min-h-[42px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap ${
                            active
                              ? 'bg-[#F4C430] text-[#132A1E]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pemilih Lokasi Bisa Dicari */}
                <div className="space-y-2">
                  <label
                    htmlFor="komasan-lokasi-filter"
                    className="block font-display text-xs font-bold text-[var(--text-primary)]"
                  >
                    Lokasi terkait (opsional)
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="komasan-lokasi-filter"
                      type="text"
                      value={lokasiFilterQuery}
                      onChange={(e) => setLokasiFilterQuery(e.target.value)}
                      placeholder="Filter nama gedung (cth: SFD, Perpustakaan)..."
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#1B5E3B] focus:outline-none"
                    />
                  </div>
                  <select
                    id="komasan-lokasi"
                    aria-label="Pilih lokasi terkait"
                    value={selectedLokasiId}
                    onChange={(e) => setSelectedLokasiId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none"
                  >
                    <option value="">Umum / Bukan gedung tertentu</option>
                    {filteredLocations.map((lok) => (
                      <option key={lok.id} value={lok.id}>
                        {lok.nama}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pesan 10 - 500 karakter */}
                <div>
                  <label
                    htmlFor="komasan-pesan"
                    className="block font-display text-xs font-bold text-[var(--text-primary)] mb-1.5"
                  >
                    Masukan atau saran ({KOMASAN_MIN_CHARS}–{KOMASAN_MAX_CHARS} karakter)
                  </label>
                  <textarea
                    id="komasan-pesan"
                    rows={4}
                    maxLength={KOMASAN_MAX_CHARS}
                    required
                    value={pesan}
                    onChange={(e) => setPesan(e.target.value)}
                    placeholder="Tulis saran fitur, kritik, atau info fasilitas yang perlu diperbaiki..."
                    className="w-full p-3.5 rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#1B5E3B] focus:outline-none"
                  />
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                    <span>Draft tersimpan otomatis di perangkat</span>
                    <span>
                      {pesan.trim().length}/{KOMASAN_MAX_CHARS}
                    </span>
                  </div>
                </div>

                {/* Rating 1-5 dengan Ekspresi Pendamping */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-display text-xs font-bold text-[var(--text-primary)]">
                      Penilaian pengalamanmu (opsional)
                    </span>
                    {rating !== null && (
                      <button
                        type="button"
                        onClick={() => setRating(null)}
                        className="text-[11px] font-semibold text-[var(--text-muted)] underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Rating 1 sampai 5">
                    {RATING_OPTIONS.map((opt) => {
                      const active = rating === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => setRating(opt.score)}
                          aria-pressed={active}
                          className={`min-h-[68px] p-1.5 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all ${
                            active
                              ? 'border-[#1B5E3B] bg-[#FFF8E1] dark:bg-[#2B4E3A] shadow-sm scale-[1.03]'
                              : 'border-[var(--border-neutral)] bg-[var(--bg-canvas)] opacity-80 hover:opacity-100'
                          }`}
                        >
                          <CompanionAvatar
                            companion={profile.companion}
                            outfit={profile.outfit}
                            expression={opt.exp}
                            size={34}
                            showBackdrop={false}
                          />
                          <span className="text-[10px] font-bold text-[var(--text-primary)] leading-none">
                            {opt.score} · {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Saklar Kirim Anonim & Privasi */}
                <div className="rounded-2xl bg-[var(--bg-sage)]/45 dark:bg-[var(--bg-sage)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-xs font-bold text-[var(--text-primary)]">
                        Kirim anonim
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Kalau anonim aktif, nama dan kontak tidak dikirim atau disimpan.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={anonim}
                      aria-label="Kirim anonim"
                      onClick={() => setAnonim((prev) => !prev)}
                      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                        anonim ? 'bg-[#1B5E3B]' : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          anonim ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {!anonim && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div>
                        <label
                          htmlFor="komasan-nama"
                          className="block text-[11px] font-bold text-[var(--text-primary)] mb-1"
                        >
                          Nama (opsional)
                        </label>
                        <input
                          id="komasan-nama"
                          type="text"
                          maxLength={60}
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          placeholder="Nama panggilanmu"
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="komasan-kontak"
                          className="block text-[11px] font-bold text-[var(--text-primary)] mb-1"
                        >
                          Email / WhatsApp (opsional)
                        </label>
                        <input
                          id="komasan-kontak"
                          type="text"
                          maxLength={80}
                          value={kontak}
                          onChange={(e) => setKontak(e.target.value)}
                          placeholder="Untuk dihubungi tim"
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#9E2A2B]/40 bg-[#9E2A2B]/10 px-3.5 py-2.5 text-xs font-bold text-[#9E2A2B] dark:text-[#FCA5A5]"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="unj-btn w-full min-h-[48px] px-5 rounded-2xl bg-[#1B5E3B] text-white font-display font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#14492D] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3B]"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Mengirim ke Koma-san...' : 'Kirim ke Koma-san'}</span>
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Kolom Admin Inbox (hanya muncul saat Admin dibuka) */}
        {adminUnlocked && (
          <section
            aria-label="Kotak Masuk Admin Koma-san"
            className="lg:col-span-7 space-y-4"
          >
            <div className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-xl bg-[#1B5E3B]/10 text-[#1B5E3B] dark:text-[#F4C430] flex items-center justify-center">
                    <Inbox className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                      <span>Kotak Masuk Admin</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#9E2A2B] text-white text-[11px] font-bold tabular-nums">
                          {unreadCount} baru
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Kelola laporan, status tindak lanjut, dan ekspor ke CSV.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={adminFilteredEntries.length === 0}
                  className="unj-btn min-h-[40px] px-3.5 rounded-xl bg-[#F4C430] text-[#132A1E] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </div>

              {/* Ringkasan Statistik */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-neutral)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Total Masukan
                  </div>
                  <div className="font-display text-xl font-extrabold text-[var(--text-primary)] tabular-nums mt-0.5">
                    {entries.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-neutral)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Perlu Dibaca
                  </div>
                  <div className="font-display text-xl font-extrabold text-[#9E2A2B] dark:text-[#FCA5A5] tabular-nums mt-0.5">
                    {unreadCount}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-neutral)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Rata-rata Rating
                  </div>
                  <div className="font-display text-xl font-extrabold text-[#1B5E3B] dark:text-[#F4C430] tabular-nums mt-0.5">
                    {averageRating ? `${averageRating}/5` : 'Belum ada'}
                  </div>
                </div>
              </div>

              {/* Filter & Cari */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder="Cari isi masukan / lokasi..."
                  aria-label="Cari masukan di kotak masuk admin"
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none"
                />
                <select
                  aria-label="Filter status masukan"
                  value={adminStatusFilter}
                  onChange={(e) =>
                    setAdminStatusFilter(e.target.value as KomaSanStatus | 'semua')
                  }
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="semua">Semua Status</option>
                  <option value="baru">Baru</option>
                  <option value="dibaca">Dibaca</option>
                  <option value="ditindaklanjuti">Ditindaklanjuti</option>
                </select>
                <select
                  aria-label="Filter kategori masukan"
                  value={adminKategoriFilter}
                  onChange={(e) =>
                    setAdminKategoriFilter(e.target.value as KomaSanKategori | 'semua')
                  }
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="semua">Semua Kategori</option>
                  {KATEGORI_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <LocationListSkeleton />
            ) : adminFilteredEntries.length === 0 ? (
              <EmptyState
                companion={profile.companion}
                outfit={profile.outfit}
                judul="Kotak masuk kosong"
                pesan="Belum ada masukan yang cocok dengan filter saat ini."
              />
            ) : (
              <div className="space-y-3">
                {adminFilteredEntries.map((entry) => {
                  const confirmingDelete = confirmDeleteId === entry.id;
                  const draftAdminNote = adminNoteDrafts[entry.id] ?? entry.catatanAdmin ?? '';
                  return (
                    <article
                      key={entry.id}
                      className="unj-card rounded-2xl bg-[var(--bg-surface)] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-bold text-[var(--text-primary)]">
                            {entry.anonim ? 'Anonim' : entry.nama ?? 'Tanpa nama'}
                          </span>
                          <span>·</span>
                          <span className="capitalize">{entry.peran}</span>
                          <span>·</span>
                          <span className="font-bold text-[#1B5E3B] dark:text-[#F4C430]">
                            {KOMASAN_KATEGORI_LABELS[entry.kategori]}
                          </span>
                          {entry.rating && (
                            <>
                              <span>·</span>
                              <span className="tabular-nums font-bold">
                                Rating {entry.rating}/5
                              </span>
                            </>
                          )}
                          {!entry.synced && (
                            <>
                              <span>·</span>
                              <span className="text-[#E09F3E] font-bold">Menunggu koneksi</span>
                            </>
                          )}
                        </div>

                        <span className="text-[11px] tabular-nums">
                          {new Date(entry.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      {entry.lokasiTerkait && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#9E2A2B] dark:text-[#F4C430]">
                            Lokasi: {entry.lokasiTerkait}
                          </span>
                          {entry.lokasiId && onOpenNoteEditor && (
                            <button
                              type="button"
                              onClick={() => onOpenNoteEditor(entry.lokasiId!, entry.catatanId)}
                              className="inline-flex items-center gap-1 font-bold text-[#1B5E3B] dark:text-[#48BFA8] hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Buka catatan</span>
                            </button>
                          )}
                        </div>
                      )}

                      <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                        {entry.pesan}
                      </p>

                      {!entry.anonim && entry.kontak && (
                        <p className="text-xs text-[var(--text-secondary)]">
                          Kontak: <span className="font-semibold">{entry.kontak}</span>
                        </p>
                      )}

                      {/* Kontrol Status, Catatan Admin, dan Hapus */}
                      <div className="pt-2 border-t border-[var(--border-neutral)] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {(['baru', 'dibaca', 'ditindaklanjuti'] as KomaSanStatus[]).map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleStatusChange(entry.id, st)}
                                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                                    entry.status === st
                                      ? st === 'ditindaklanjuti'
                                        ? 'bg-[#1B5E3B] text-white border-[#1B5E3B]'
                                        : st === 'dibaca'
                                          ? 'bg-[#F4C430] text-[#132A1E] border-[#F4C430]'
                                          : 'bg-[#9E2A2B] text-white border-[#9E2A2B]'
                                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-neutral)]'
                                  }`}
                                >
                                  {KOMASAN_STATUS_LABELS[st]}
                                </button>
                              ),
                            )}
                          </div>

                          {!confirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              className="min-h-[32px] px-2.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(entry.id)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-[#9E2A2B] text-white text-[11px] font-bold"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[32px] px-2 rounded-lg border border-[var(--border-neutral)] text-[11px]"
                              >
                                Batal
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={draftAdminNote}
                            onChange={(e) =>
                              setAdminNoteDrafts((prev) => ({
                                ...prev,
                                [entry.id]: e.target.value,
                              }))
                            }
                            placeholder="Tambah catatan tindak lanjut admin..."
                            className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAdminNote(entry.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#1B5E3B] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Simpan</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {!adminUnlocked && (
        <div className="max-w-3xl mx-auto rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] px-4 py-3 flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="w-4 h-4 text-[#1B5E3B] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
          <span>
            Kotak masuk pengelola hanya terlihat saat Mode Admin dibuka lewat tab{' '}
            <strong className="text-[var(--text-primary)]">Info</strong>.
          </span>
        </div>
      )}
    </div>
  );
}
