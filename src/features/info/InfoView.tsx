import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  LogOut,
  MapPin,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { BubbleNote, CalibratedPoint, Lokasi, ThemeMode } from '../../types';
import { isFirebaseConfigured, saveCalibratedLocation } from '../../lib/firebase';
import { readAdminLockoutState, writeAdminLockoutState } from '../../lib/storage';
import { RealMap } from '../map/RealMap';
import { AdminNotesPanel, type AdminNoteFocusRequest } from '../notes/AdminNotesPanel';

interface InfoViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResetOnboarding: () => void;
  locations: Lokasi[];
  adminUnlocked: boolean;
  onAdminUnlockChange: (unlocked: boolean) => void;
  onLocationCalibrated: (lokasiId: string, point: CalibratedPoint) => void;
  onNotesUpdated: (lokasiId: string, notes: BubbleNote[]) => void;
  onBulkNotesImported: (notesMap: Record<string, BubbleNote[]>) => void;
  noteFocusRequest?: AdminNoteFocusRequest | null;
}

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

const KEUNGGULAN = [
  {
    nomor: '01',
    bgClass: 'bg-[#1B5E3B] text-white',
    teks: 'Memudahkan pengunjung UNJ menemukan gedung dan fakultas dengan cara fun lewat karakter pendamping yang bisa dikustomisasi.',
  },
  {
    nomor: '02',
    bgClass: 'bg-[#F4C430] text-[#132A1E]',
    teks: 'Setiap lokasi punya info fasilitas di dalam gedung.',
  },
  {
    nomor: '03',
    bgClass: 'bg-[#9E2A2B] text-white',
    teks: 'Koma-san sebagai wadah kritik dan saran.',
  },
];

export function InfoView({
  theme,
  onToggleTheme,
  onResetOnboarding,
  locations,
  adminUnlocked,
  onAdminUnlockChange,
  onLocationCalibrated,
  onNotesUpdated,
  onBulkNotesImported,
  noteFocusRequest,
}: InfoViewProps) {
  const [pinInput, setPinInput] = useState('');
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);
  const [lockState, setLockState] = useState(() => readAdminLockoutState());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [calibrationTargetId, setCalibrationTargetId] = useState<string>(
    () => locations[0]?.id ?? '',
  );
  const [calibrationStatus, setCalibrationStatus] = useState<string | null>(null);

  const firebaseReady = isFirebaseConfigured();
  const configuredPin = import.meta.env.VITE_ADMIN_PIN?.trim() ?? '';

  const remainingLockSeconds = Math.max(
    0,
    Math.ceil((lockState.lockUntilMs - nowMs) / 1000),
  );
  const isLockedOut = remainingLockSeconds > 0;

  useEffect(() => {
    if (!isLockedOut) return;
    const timer = window.setInterval(() => {
      const curr = Date.now();
      setNowMs(curr);
      if (curr >= lockState.lockUntilMs) {
        const cleared = { failedAttempts: 0, lockUntilMs: 0 };
        setLockState(cleared);
        writeAdminLockoutState(0, 0);
        setAdminFeedback(null);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isLockedOut, lockState.lockUntilMs]);

  const calibrationTarget = useMemo(
    () => locations.find((l) => l.id === calibrationTargetId) ?? locations[0] ?? null,
    [locations, calibrationTargetId],
  );

  const calibratedCount = useMemo(
    () => locations.filter((l) => l.lat !== null && l.lng !== null && l.koordinatVerified).length,
    [locations],
  );

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut) return;

    if (!configuredPin) {
      setAdminFeedback('PIN admin belum dikonfigurasi pada environment.');
      return;
    }
    if (pinInput === configuredPin) {
      writeAdminLockoutState(0, 0);
      setLockState({ failedAttempts: 0, lockUntilMs: 0 });
      onAdminUnlockChange(true);
      setPinInput('');
      setAdminFeedback(null);
    } else {
      const nextFails = lockState.failedAttempts + 1;
      if (nextFails >= MAX_PIN_ATTEMPTS) {
        const until = Date.now() + LOCKOUT_DURATION_MS;
        writeAdminLockoutState(nextFails, until);
        setLockState({ failedAttempts: nextFails, lockUntilMs: until });
        setNowMs(Date.now());
        setAdminFeedback(
          'Terlalu banyak percobaan gagal (5 kali). Form dikunci selama 30 detik.',
        );
      } else {
        writeAdminLockoutState(nextFails, 0);
        setLockState({ failedAttempts: nextFails, lockUntilMs: 0 });
        setAdminFeedback(
          `PIN tidak sesuai. Sisa percobaan: ${MAX_PIN_ATTEMPTS - nextFails} kali.`,
        );
      }
    }
  };

  const handleCalibrationPick = async (lat: number, lng: number) => {
    if (!calibrationTarget) return;
    setCalibrationStatus('Menyimpan koordinat...');
    const { point, synced } = await saveCalibratedLocation(calibrationTarget.id, lat, lng, {
      koordinatVerified: true,
    });
    onLocationCalibrated(calibrationTarget.id, point);
    setCalibrationStatus(
      `${calibrationTarget.nama} terkalibrasi (${point.lat?.toFixed(6)}, ${point.lng?.toFixed(6)})${
        synced ? ' · tersinkron' : ' · tersimpan lokal'
      }`,
    );
  };

  const handleExportLocationsJson = () => {
    const jsonString = JSON.stringify(locations, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'locations.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="unj-card relative rounded-3xl bg-gradient-to-br from-[#FFF8E1] via-[#FFFFFF] to-[#E5EFE3] dark:from-[#1D3528] dark:via-[#13241B] dark:to-[#183024] p-6 overflow-hidden"
      >
        <div>
          <div className="text-xs font-bold text-[#1B5E3B] dark:text-[#F4C430]">
            Panduan Kampus A UNJ
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mt-0.5">
            Jelajah UNJ
          </h1>
          <p className="text-sm font-semibold text-[var(--text-secondary)] mt-0.5">
            Cari gedung jadi lebih seru bareng Uno &amp; Jeje
          </p>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <motion.section
          aria-label="Keunggulan Jelajah UNJ"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.04 }}
          className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3.5"
        >
          <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            Kenapa Jelajah UNJ?
          </h2>
          <ol className="space-y-3">
            {KEUNGGULAN.map((item) => (
              <li
                key={item.nomor}
                className="flex items-start gap-3 text-sm text-[var(--text-secondary)]"
              >
                <span
                  className={`font-retro min-w-[30px] h-7 px-2 rounded-xl ${item.bgClass} text-xs font-bold flex items-center justify-center shrink-0 mt-0.5`}
                >
                  {item.nomor}
                </span>
                <span className="leading-relaxed text-[var(--text-primary)]">{item.teks}</span>
              </li>
            ))}
          </ol>
        </motion.section>

        <motion.section
          aria-label="Pengaturan aplikasi"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08 }}
          className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
        >
          <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            Pengaturan
          </h2>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onToggleTheme}
            className="unj-btn w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-canvas)] flex items-center justify-between text-sm font-bold text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#F4C430]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-[#E09F3E]" aria-hidden="true" />
              )}
              <span>Tema Tampilan</span>
            </span>
            <span className="text-xs font-bold text-[#1B5E3B] dark:text-[#F4C430]">
              {theme === 'dark' ? 'Gelap' : 'Terang'}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onResetOnboarding}
            className="unj-btn w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-canvas)] flex items-center justify-between text-sm font-bold text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <RotateCcw className="w-4 h-4 text-[#1B5E3B] dark:text-[#48BFA8]" aria-hidden="true" />
              <span>Ulangi Perkenalan</span>
            </span>
            <span className="text-xs text-[var(--text-muted)]">3 langkah</span>
          </motion.button>
        </motion.section>
      </div>

      {/* Mode Admin */}
      <motion.section
        aria-label="Mode Admin"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.12 }}
        className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1B5E3B] dark:text-[#F4C430]" aria-hidden="true" />
            <span>Panel Pengelola (Admin)</span>
          </h2>
          {adminUnlocked && (
            <button
              type="button"
              onClick={() => {
                onAdminUnlockChange(false);
                setCalibrationOpen(false);
              }}
              className="unj-btn min-h-[38px] px-3.5 rounded-xl bg-[#9E2A2B] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar Admin</span>
            </button>
          )}
        </div>

        {!firebaseReady && (
          <div className="rounded-2xl border border-[#F4C430] bg-[#FFF8E1] dark:bg-[#2F2815] px-3.5 py-2.5 text-xs font-semibold text-[#132A1E] dark:text-[#F4C430]">
            Mode lokal: data disimpan di perangkat ini (Firebase belum dikonfigurasi)
          </div>
        )}

        {!adminUnlocked ? (
          <form onSubmit={handleAdminSubmit} className="space-y-3">
            <label
              htmlFor="admin-pin-input"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Masukkan PIN admin untuk membuka pengelola Bubble Notes, Kotak Masuk Koma-san, dan
              kalibrasi peta.
            </label>
            <div className="flex items-center gap-2 max-w-md">
              <div className="relative flex-1">
                <Lock
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-pin-input"
                  type="password"
                  disabled={isLockedOut}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN Admin"
                  autoComplete="off"
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none disabled:opacity-50"
                />
              </div>
              <button
                type="submit"
                disabled={isLockedOut}
                className="unj-btn min-h-[44px] px-5 rounded-xl bg-[#1B5E3B] text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isLockedOut ? `Tunggu ${remainingLockSeconds}d` : 'Masuk'}
              </button>
            </div>
            {(adminFeedback || isLockedOut) && (
              <p role="alert" className="text-xs font-bold text-[#9E2A2B] dark:text-[#FCA5A5]">
                {isLockedOut
                  ? `Terlalu banyak percobaan salah. Coba lagi dalam ${remainingLockSeconds} detik.`
                  : adminFeedback}
              </p>
            )}
          </form>
        ) : (
          <div className="space-y-4">
            <AdminNotesPanel
              locations={locations}
              onNotesUpdated={onNotesUpdated}
              onBulkNotesImported={onBulkNotesImported}
              focusRequest={noteFocusRequest}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-cream)] border border-[var(--border-neutral)] p-3.5">
              <div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Kalibrasi Titik Peta Nyata
                </div>
                <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {calibratedCount} dari {locations.length} lokasi terkalibrasi
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalibrationOpen((prev) => !prev)}
                className="unj-btn min-h-[40px] px-3.5 rounded-xl bg-[#F4C430] text-[#132A1E] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{calibrationOpen ? 'Tutup Kalibrasi' : 'Kalibrasi Titik'}</span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {calibrationOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] p-3.5">
                    <div>
                      <label
                        htmlFor="calibration-select"
                        className="block text-xs font-bold text-[var(--text-primary)] mb-1"
                      >
                        1. Pilih lokasi yang akan dikalibrasi
                      </label>
                      <select
                        id="calibration-select"
                        value={calibrationTarget?.id ?? ''}
                        onChange={(e) => setCalibrationTargetId(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:border-[#1B5E3B] focus:outline-none"
                      >
                        {locations.map((lok) => {
                          const calibrated =
                            lok.lat !== null && lok.lng !== null && lok.koordinatVerified;
                          return (
                            <option key={lok.id} value={lok.id}>
                              {lok.nama} {calibrated ? '(terkalibrasi)' : '(belum)'}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {calibrationTarget && (
                      <div className="flex items-center justify-between text-xs px-1">
                        <span className="text-[var(--text-secondary)]">
                          2. Ketuk peta untuk menandai titik:
                        </span>
                        {calibrationTarget.koordinatVerified && (
                          <span className="inline-flex items-center gap-1 font-bold text-[#1B5E3B] dark:text-[#48BFA8]">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            terkalibrasi
                          </span>
                        )}
                      </div>
                    )}

                    <RealMap
                      allLocations={locations}
                      visibleLocations={locations}
                      selectedLokasiId={calibrationTarget?.id ?? null}
                      onSelectLokasi={(lok) => setCalibrationTargetId(lok.id)}
                      isActive={calibrationOpen}
                      calibrationMode
                      onCalibrationPick={handleCalibrationPick}
                      heightClassName="h-[280px]"
                    />

                    {calibrationStatus && (
                      <p
                        role="status"
                        className="text-xs font-bold text-[#1B5E3B] dark:text-[#48BFA8]"
                      >
                        {calibrationStatus}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleExportLocationsJson}
                      className="unj-btn w-full min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Ekspor locations.json</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </motion.section>

      <footer className="text-center text-xs text-[var(--text-muted)] space-y-1 pb-2">
        <p className="font-bold text-[var(--text-secondary)]">Jelajah UNJ · Kampus A Rawamangun</p>
        <p>Data peta: OpenStreetMap contributors. Peta ilustrasi: PKKMB FEB UNJ 2026</p>
      </footer>
    </div>
  );
}
