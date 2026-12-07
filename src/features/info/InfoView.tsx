import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Compass,
  Copy,
  Crosshair,
  Download,
  Lock,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  Sun,
  Wifi,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  BubbleNote,
  CalibratedPoint,
  GpsCampusConfig,
  GpsDistanceUnit,
  GpsMode,
  GpsSmoothingLevel,
  Lokasi,
  ThemeMode,
  WalkGraph,
} from '../../types';
import { INITIAL_LOCATIONS, UNJ_CAMPUS_A_CENTER } from '../../lib/geo';
import { computeAffineTransform, mapXYToLatLng } from '../../lib/geoToMap';
import { computeIllustratedRoute, type LatLngPoint } from '../../lib/routing';
import {
  getFirebaseProjectInfo,
  isFirebaseConfigured,
  saveCalibratedLocation,
  saveGpsCampusConfig,
} from '../../lib/firebase';
import { useFirebaseAuth } from '../../lib/FirebaseContext';
import {
  readAdminLockoutState,
  sanitizeGpsCampusConfig,
  writeAdminLockoutState,
} from '../../lib/storage';
import { headingToCardinalId } from '../gps/gpsService';
import type { UseCampusGpsResult } from '../gps/useCampusGps';
import { RealMap } from '../map/RealMap';
import { AdminNotesPanel, type AdminNoteFocusRequest } from '../notes/AdminNotesPanel';

interface InfoViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResetOnboarding: () => void;
  locations: Lokasi[];
  walkGraph: WalkGraph;
  gps: UseCampusGpsResult;
  adminUnlocked: boolean;
  onAdminUnlockChange: (unlocked: boolean) => void;
  onLocationCalibrated: (lokasiId: string, point: CalibratedPoint) => void;
  onNotesUpdated: (lokasiId: string, notes: BubbleNote[]) => void;
  onBulkNotesImported: (notesMap: Record<string, BubbleNote[]>) => void;
  noteFocusRequest?: AdminNoteFocusRequest | null;
  onStartMapSimulationPick?: () => void;
}

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

const KEUNGGULAN = [
  {
    nomor: '01',
    badgeClass: 'bg-[var(--teal)] text-[var(--text-on-teal)]',
    teks: 'Memudahkan pengunjung UNJ menemukan gedung dan fakultas dengan cara fun lewat karakter pendamping yang bisa dikustomisasi.',
  },
  {
    nomor: '02',
    badgeClass: 'bg-[var(--kuning)] text-[var(--text-on-kuning)]',
    teks: 'Setiap lokasi punya info fasilitas di dalam gedung.',
  },
  {
    nomor: '03',
    badgeClass: 'bg-[var(--merah)] text-[var(--text-on-merah)]',
    teks: 'Koma-san sebagai wadah kritik dan saran.',
  },
];

function buildSampleCampusWalkRoute(locations: Lokasi[], walkGraph: WalkGraph): LatLngPoint[] {
  const affine = computeAffineTransform(locations);
  const halte = locations.find((l) => l.id === 'halte-unj-rawamangun');
  const sfd = locations.find((l) => l.id === 'sfd-tower-a-ft') ?? locations[0];

  if (affine.matrix && halte && sfd) {
    const res = computeIllustratedRoute(
      walkGraph,
      { x: halte.mapX, y: halte.mapY },
      sfd,
      affine.matrix.metersPerMapUnit,
    );
    if (res.ok && res.points.length >= 2) {
      return res.points
        .map((pt) => mapXYToLatLng(pt.x, pt.y, affine.matrix!))
        .filter((pt): pt is LatLngPoint => pt !== null);
    }
  }

  // Fallback realistis menyusuri tepi Jl. Rawamangun Muka -> gerbang -> SFD
  const halteFallback = INITIAL_LOCATIONS.find((l) => l.id === 'halte-unj-rawamangun');
  const sfdFallback = INITIAL_LOCATIONS.find((l) => l.id === 'sfd-tower-a-ft');
  const startLat = halte?.lat ?? halteFallback?.lat ?? -6.19471;
  const startLng = halte?.lng ?? halteFallback?.lng ?? 106.87815;
  const endLat = sfd?.lat ?? sfdFallback?.lat ?? -6.19492;
  const endLng = sfd?.lng ?? sfdFallback?.lng ?? 106.87948;

  return [
    { lat: startLat, lng: startLng },
    { lat: (startLat + endLat) / 2 + 0.00018, lng: (startLng + endLng) / 2 },
    { lat: endLat, lng: endLng },
  ];
}

export function InfoView({
  theme,
  onToggleTheme,
  onResetOnboarding,
  locations,
  walkGraph,
  gps,
  adminUnlocked,
  onAdminUnlockChange,
  onLocationCalibrated,
  onNotesUpdated,
  onBulkNotesImported,
  noteFocusRequest,
  onStartMapSimulationPick,
}: InfoViewProps) {
  const [pinInput, setPinInput] = useState('');
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);
  const [lockState, setLockState] = useState(() => readAdminLockoutState());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [gpsSettingsOpen, setGpsSettingsOpen] = useState(true);
  const [gpsTestOpen, setGpsTestOpen] = useState(false);
  const [includeCoordsInDebug, setIncludeCoordsInDebug] = useState(false);
  const [debugCopiedMsg, setDebugCopiedMsg] = useState<string | null>(null);

  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [calibrationTargetId, setCalibrationTargetId] = useState<string>(
    () => locations[0]?.id ?? '',
  );
  const [calibrationStatus, setCalibrationStatus] = useState<string | null>(null);

  // Form konfigurasi GPS kampus admin (Firestore koleksi konfigurasi/gps)
  const [campusDraft, setCampusDraft] = useState<GpsCampusConfig>(() => gps.campusConfig);
  const [campusConfigStatus, setCampusConfigStatus] = useState<string | null>(null);
  const [savingCampusConfig, setSavingCampusConfig] = useState(false);

  useEffect(() => {
    setCampusDraft(gps.campusConfig);
  }, [gps.campusConfig]);

  useEffect(() => {
    if (!gpsTestOpen) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [gpsTestOpen]);

  useEffect(() => {
    if (!debugCopiedMsg) return;
    const t = window.setTimeout(() => setDebugCopiedMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [debugCopiedMsg]);

  const { user, isAdmin, authBusy, authError, signIn, signOut, clearAuthError } =
    useFirebaseAuth();
  const firebaseReady = isFirebaseConfigured();
  const firebaseProject = useMemo(() => getFirebaseProjectInfo(), []);
  const configuredPin = import.meta.env.VITE_ADMIN_PIN?.trim() ?? '';
  const isSecureCtx = typeof window === 'undefined' ? true : window.isSecureContext;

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
    try {
      const { point, synced } = await saveCalibratedLocation(calibrationTarget.id, lat, lng, {
        koordinatVerified: true,
      });
      onLocationCalibrated(calibrationTarget.id, point);
      setCalibrationStatus(
        `${calibrationTarget.nama} terkalibrasi (${point.lat?.toFixed(6)}, ${point.lng?.toFixed(6)})${
          synced ? ' · tersinkron ke Firestore' : ' · tersimpan lokal'
        }`,
      );
    } catch {
      setCalibrationStatus(
        'Gagal menyinkronkan ke Firestore. Pastikan kamu masuk dengan akun Admin Google.',
      );
    }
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

  const handleCopyDebugInfo = async () => {
    const payload = {
      waktu: new Date().toISOString(),
      https: isSecureCtx,
      izin: gps.permissionState,
      statusGps: gps.status,
      simulasiAktif: gps.isSimulating,
      sinyalLemah: gps.isWeakSignal,
      akurasiMeter: gps.position ? Math.round(gps.position.accuracy) : null,
      kecepatanMps: gps.position?.speed !== null && gps.position?.speed !== undefined ? Number(gps.position.speed.toFixed(2)) : null,
      arahKompas: gps.compassHeading,
      jarakKeKampusMeter: gps.distanceFromCampusMeters,
      pembaruanBerhasil: gps.updateCount,
      lompatanDitolak: gps.rejectedCount,
      wakeLockDidukung: gps.wakeLockSupported,
      koordinat:
        includeCoordsInDebug && gps.position
          ? `${gps.position.lat.toFixed(6)}, ${gps.position.lng.toFixed(6)}`
          : '[disembunyikan demi privasi]',
      pengaturan: gps.settings,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setDebugCopiedMsg('Info debug GPS berhasil disalin');
    } catch {
      setDebugCopiedMsg('Gagal mengakses papan klip di peramban ini');
    }
  };

  const handleSaveCampusGpsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCampusConfig(true);
    setCampusConfigStatus(null);
    const sanitized = sanitizeGpsCampusConfig(campusDraft);
    try {
      const { config, synced } = await saveGpsCampusConfig(sanitized);
      gps.setCampusConfig(config);
      setCampusDraft(config);
      setCampusConfigStatus(
        synced
          ? 'Konfigurasi GPS kampus tersimpan & tersinkron ke Firestore'
          : 'Konfigurasi GPS kampus tersimpan di perangkat ini',
      );
    } catch {
      setCampusConfigStatus(
        'Gagal menyimpan ke Firestore. Pastikan masuk dengan akun Google Admin.',
      );
    } finally {
      setSavingCampusConfig(false);
    }
  };

  const lastUpdateAgeSec =
    gps.lastUpdateAt !== null ? Math.max(0, Math.round((nowMs - gps.lastUpdateAt) / 1000)) : null;

  const accuracySignalMeta = (() => {
    const acc = gps.position?.accuracy;
    if (acc === undefined) {
      return { label: 'Belum ada data', barClass: 'bg-[var(--bg-surface-soft)]', widthPct: 10 };
    }
    if (acc <= 20) {
      return { label: 'Sinyal kuat', barClass: 'bg-[var(--hijau)]', widthPct: 92 };
    }
    if (acc <= gps.settings.weakThresholdMeters) {
      return { label: 'Cukup baik', barClass: 'bg-[var(--kuning)]', widthPct: 60 };
    }
    return { label: 'Sinyal lemah', barClass: 'bg-[var(--merah)]', widthPct: 28 };
  })();

  // Proyeksi mini-map SVG Kampus A (220 x 140)
  const miniMapDot = useMemo(() => {
    if (!gps.position) return null;
    const dLat = (gps.position.lat - gps.campusConfig.centerLat) * 111_320;
    const dLng =
      (gps.position.lng - gps.campusConfig.centerLng) *
      111_320 *
      Math.cos((gps.campusConfig.centerLat * Math.PI) / 180);
    const scalePxPerMeter = 48 / Math.max(200, gps.campusConfig.campusRadiusMeters);
    const x = Math.max(12, Math.min(208, 110 + dLng * scalePxPerMeter));
    const y = Math.max(12, Math.min(128, 70 - dLat * scalePxPerMeter));
    return { x, y };
  }, [gps.position, gps.campusConfig.centerLat, gps.campusConfig.centerLng, gps.campusConfig.campusRadiusMeters]);

  const isGpsRunning =
    gps.status === 'active' ||
    gps.status === 'weak' ||
    gps.status === 'lost' ||
    gps.status === 'out-of-campus' ||
    gps.status === 'simulating';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="unj-card relative rounded-3xl bg-[var(--bg-surface)] p-6 overflow-hidden"
      >
        <div>
          <div className="text-[13px] font-bold text-[var(--teal)]">
            Panduan Kampus A UNJ
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-0.5">
            Informasi &amp; Pengaturan
          </h1>
          <p className="text-sm font-medium text-[var(--text-secondary)] mt-0.5">
            Atur tampilan, kalibrasi GPS real-time, uji lapangan, dan mode pengelola.
          </p>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section
          aria-label="Keunggulan Jelajah UNJ"
          className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3.5"
        >
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Kenapa Jelajah UNJ?
          </h2>
          <ol className="space-y-3">
            {KEUNGGULAN.map((item) => (
              <li
                key={item.nomor}
                className="flex items-start gap-3 text-sm text-[var(--text-secondary)]"
              >
                <span
                  className={`font-display min-w-[34px] h-7 px-2 rounded-full shadow-[var(--shadow-soft)] ${item.badgeClass} text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5`}
                >
                  {item.nomor}
                </span>
                <span className="leading-relaxed text-[var(--text-primary)]">{item.teks}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-label="Pengaturan aplikasi"
          className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
        >
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Pengaturan Umum
          </h2>

          <button
            type="button"
            onClick={onToggleTheme}
            className="unj-btn w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-canvas)] flex items-center justify-between text-sm font-bold text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-[var(--kuning)]" strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <Sun className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
              )}
              <span>Tema Tampilan</span>
            </span>
            <span className="text-[13px] font-bold text-[var(--teal)]">
              {theme === 'dark' ? 'Gelap' : 'Terang'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetOnboarding}
            className="unj-btn w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-canvas)] flex items-center justify-between text-sm font-bold text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <RotateCcw className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
              <span>Ulangi Perkenalan</span>
            </span>
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">3 langkah</span>
          </button>
        </section>
      </div>

      {/* Pengaturan GPS Real-Time & Uji Lapangan */}
      <section
        aria-label="Pengaturan GPS dan Uji Lapangan"
        className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--kuning)] text-[var(--text-on-kuning)] flex items-center justify-center shadow-[var(--shadow-soft)]">
              <Sliders className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Pengaturan GPS
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Semua pengaturan berlaku langsung tanpa muat ulang. Posisi tidak pernah dikirim ke server.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGpsSettingsOpen((prev) => !prev)}
            className="unj-btn min-h-[40px] px-4 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)]"
          >
            {gpsSettingsOpen ? 'Sembunyikan' : 'Tampilkan'}
          </button>
        </div>

        {gpsSettingsOpen && (
          <div className="space-y-5 pt-3 border-t border-[var(--border-subtle)]">
            {/* Mode Daya & Akurasi */}
            <div className="space-y-2">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                Mode Akurasi &amp; Hemat Baterai
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'akurat', label: 'Akurat Tinggi', desc: 'Pembaruan 2 dtk · GPS aktif' },
                    { id: 'seimbang', label: 'Seimbang', desc: 'Pembaruan 5 dtk · Hemat daya' },
                    { id: 'hemat-baterai', label: 'Hemat Baterai', desc: 'Pembaruan 12 dtk · Tanpa high accuracy' },
                  ] as { id: GpsMode; label: string; desc: string }[]
                ).map((modeOpt) => {
                  const active = gps.settings.mode === modeOpt.id;
                  return (
                    <button
                      key={modeOpt.id}
                      type="button"
                      onClick={() => gps.updateSettings({ mode: modeOpt.id })}
                      aria-pressed={active}
                      className={`unj-btn min-h-[58px] p-3 rounded-2xl text-left ${
                        active
                          ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="text-[13px] font-bold">{modeOpt.label}</div>
                      <div
                        className={`text-[13px] ${
                          active ? 'text-[var(--text-on-teal)]/90' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {modeOpt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders: Ambang sinyal lemah & Jarak min update */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2 shadow-[var(--shadow-soft)]">
                <div className="flex items-center justify-between text-[13px] font-bold">
                  <label htmlFor="gps-weak-slider">Ambang sinyal lemah</label>
                  <span className="tabular-nums text-[var(--teal)]">
                    {gps.settings.weakThresholdMeters} m
                  </span>
                </div>
                <input
                  id="gps-weak-slider"
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={gps.settings.weakThresholdMeters}
                  onChange={(e) =>
                    gps.updateSettings({ weakThresholdMeters: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--teal)]"
                />
                <p className="text-[13px] text-[var(--text-secondary)]">
                  Animasi berjalan dijeda bila akurasi lebih buruk dari nilai ini.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2 shadow-[var(--shadow-soft)]">
                <div className="flex items-center justify-between text-[13px] font-bold">
                  <label htmlFor="gps-mindist-slider">Jarak minimum pembaruan</label>
                  <span className="tabular-nums text-[var(--teal)]">
                    {gps.settings.minDistanceMeters} m
                  </span>
                </div>
                <input
                  id="gps-mindist-slider"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={gps.settings.minDistanceMeters}
                  onChange={(e) =>
                    gps.updateSettings({ minDistanceMeters: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--teal)]"
                />
                <p className="text-[13px] text-[var(--text-secondary)]">
                  Abaikan getaran kecil saat berdiri di tempat.
                </p>
              </div>
            </div>

            {/* Tingkat Penghalusan & Satuan Jarak */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  Penghalusan posisi
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'mati', label: 'Mati' },
                      { id: 'ringan', label: 'Ringan' },
                      { id: 'sedang', label: 'Sedang' },
                    ] as { id: GpsSmoothingLevel; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => gps.updateSettings({ smoothing: opt.id })}
                      aria-pressed={gps.settings.smoothing === opt.id}
                      className={`unj-btn min-h-[42px] rounded-xl text-[13px] font-bold ${
                        gps.settings.smoothing === opt.id
                          ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">
                  Satuan jarak
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'otomatis', label: 'Otomatis (m / km)' },
                      { id: 'meter', label: 'Selalu meter' },
                    ] as { id: GpsDistanceUnit; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => gps.updateSettings({ distanceUnit: opt.id })}
                      aria-pressed={gps.settings.distanceUnit === opt.id}
                      className={`unj-btn min-h-[42px] px-2 rounded-xl text-[13px] font-bold ${
                        gps.settings.distanceUnit === opt.id
                          ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 5 Switch Kontrol Perilaku GPS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    key: 'snapToRoute',
                    label: 'Ikuti jalan rute otomatis',
                    desc: 'Tempelkan penanda ke jalur bila jarak <= 15 m',
                  },
                  {
                    key: 'followCamera',
                    label: 'Kamera ikuti posisi saya',
                    desc: 'Peta bergeser mengikuti gerakanmu',
                  },
                  {
                    key: 'showAccuracyCircle',
                    label: 'Tampilkan lingkaran akurasi',
                    desc: 'Radius perkiraan GPS pada peta',
                  },
                  {
                    key: 'wakeLock',
                    label: 'Jaga layar tetap menyala',
                    desc: gps.wakeLockSupported
                      ? 'Aktif saat panduan berjalan dimulai'
                      : 'Tidak didukung oleh peramban ini',
                  },
                  {
                    key: 'compassHeading',
                    label: 'Gunakan arah kompas perangkat',
                    desc: 'Tampilkan arah hadap pada uji GPS',
                  },
                ] as {
                  key:
                    | 'snapToRoute'
                    | 'followCamera'
                    | 'showAccuracyCircle'
                    | 'wakeLock'
                    | 'compassHeading';
                  label: string;
                  desc: string;
                }[]
              ).map((sw) => {
                const checked = gps.settings[sw.key];
                const disabled = sw.key === 'wakeLock' && !gps.wakeLockSupported;
                return (
                  <div
                    key={sw.key}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3 shadow-[var(--shadow-soft)]"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {sw.label}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">{sw.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      disabled={disabled}
                      onClick={async () => {
                        const nextVal = !checked;
                        if (sw.key === 'compassHeading' && nextVal) {
                          await gps.requestCompassPermissionIfNeeded();
                        }
                        gps.updateSettings({ [sw.key]: nextVal });
                      }}
                      className={`relative w-13 h-7 rounded-full border border-[var(--border-subtle)] transition-colors shrink-0 disabled:opacity-45 ${
                        checked ? 'bg-[var(--teal)]' : 'bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-[var(--kuning)] shadow-sm transition-transform ${
                          checked ? 'translate-x-6.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => gps.resetSettings()}
                className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>Reset ke Pengaturan Awal</span>
              </button>

              <button
                type="button"
                onClick={() => setGpsTestOpen((prev) => !prev)}
                className="unj-btn-primary min-h-[42px] px-4 rounded-full bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold inline-flex items-center gap-1.5"
              >
                <Activity className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>{gpsTestOpen ? 'Tutup Uji GPS & Simulasi' : 'Buka Uji GPS & Simulasi'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Sub-halaman Uji GPS Langsung & Mode Simulasi */}
        <AnimatePresence initial={false}>
          {gpsTestOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-4 mt-2 border-t border-[var(--border-subtle)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Uji GPS Langsung (Diagnostik)
                    </h3>
                    <p className="text-[13px] text-[var(--text-secondary)]">
                      Status izin: <strong className="text-[var(--text-primary)]">{gps.permissionState}</strong> ·{' '}
                      HTTPS: <strong className="text-[var(--text-primary)]">{isSecureCtx ? 'Aman' : 'Tidak aman'}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isGpsRunning) {
                        gps.stopGps();
                      } else {
                        gps.requestStartGps();
                      }
                    }}
                    className={`unj-btn-primary min-h-[42px] px-4 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 ${
                      isGpsRunning
                        ? 'bg-[var(--merah)] text-[var(--text-on-merah)]'
                        : 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>{isGpsRunning ? 'Hentikan GPS' : 'Mulai Uji GPS'}</span>
                  </button>
                </div>

                {!isSecureCtx && (
                  <div className="rounded-xl border border-[var(--merah)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[13px] font-bold text-[var(--text-merah)]">
                    GPS browser mewajibkan koneksi HTTPS (atau localhost saat pengembangan).
                  </div>
                )}

                {gps.permissionState === 'denied' && (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] p-3.5 text-[13px] text-[var(--text-on-kuning)] space-y-1 shadow-[var(--shadow-soft)]">
                    <div className="font-bold">Cara aktifkan ulang izin lokasi:</div>
                    <p>Chrome Android/Desktop: Ketuk ikon gembok di bilah alamat → Izin → Lokasi → Izinkan.</p>
                    <p>Safari iPhone: Pengaturan iOS → Privasi &amp; Keamanan → Layanan Lokasi → Safari.</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  {/* Pembacaan Angka Real-Time */}
                  <div className="md:col-span-7 grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 col-span-2 shadow-[var(--shadow-soft)]">
                      <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                        Koordinat (6 desimal)
                      </div>
                      <div className="font-display text-sm font-bold text-[var(--text-primary)] tabular-nums mt-0.5">
                        {gps.position
                          ? `${gps.position.lat.toFixed(6)}, ${gps.position.lng.toFixed(6)}`
                          : 'Belum menerima koordinat'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 col-span-2 space-y-1.5 shadow-[var(--shadow-soft)]">
                      <div className="flex items-center justify-between text-[13px] font-bold">
                        <span>Akurasi &amp; Kekuatan Sinyal</span>
                        <span className="tabular-nums">
                          {gps.position ? `± ${Math.round(gps.position.accuracy)} m` : '—'} · {accuracySignalMeta.label}
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className={`h-full ${accuracySignalMeta.barClass} transition-all`}
                          style={{ width: `${accuracySignalMeta.widthPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 shadow-[var(--shadow-soft)]">
                      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Kecepatan</div>
                      <div className="font-display text-sm font-bold tabular-nums mt-0.5">
                        {gps.position?.speed !== null && gps.position?.speed !== undefined
                          ? `${gps.position.speed.toFixed(2)} m/dtk`
                          : '0,00 m/dtk'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 shadow-[var(--shadow-soft)]">
                      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Arah Kompas</div>
                      <div className="font-display text-sm font-bold tabular-nums mt-0.5">
                        {gps.compassHeading !== null
                          ? `${gps.compassHeading}° (${headingToCardinalId(gps.compassHeading)})`
                          : 'Belum tersedia'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 shadow-[var(--shadow-soft)]">
                      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Pembaruan Terakhir</div>
                      <div className="font-display text-sm font-bold tabular-nums mt-0.5">
                        {lastUpdateAgeSec !== null ? `${lastUpdateAgeSec} dtk lalu` : 'Belum ada'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 shadow-[var(--shadow-soft)]">
                      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Paket Diterima / Ditolak</div>
                      <div className="font-display text-sm font-bold tabular-nums mt-0.5">
                        {gps.updateCount} masuk · {gps.rejectedCount} lompatan ditolak
                      </div>
                    </div>
                  </div>

                  {/* Mini-Map SVG Kampus A */}
                  <div className="md:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-col justify-between gap-2 shadow-[var(--shadow-soft)]">
                    <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center justify-between">
                      <span>Mini-Peta Kampus A</span>
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        {gps.distanceFromCampusMeters !== null
                          ? `${gps.distanceFromCampusMeters} m dr pusat`
                          : 'Menunggu posisi'}
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 220 140"
                      className="w-full h-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--air)]"
                      role="img"
                      aria-label="Peta mini posisi relatif terhadap pusat Kampus A"
                    >
                      <rect x="8" y="8" width="204" height="124" rx="14" fill="var(--krem)" stroke="var(--border-card)" strokeWidth="1.5" />
                      <circle cx="110" cy="70" r="48" fill="var(--taman)" fillOpacity="0.45" stroke="var(--border-card)" strokeDasharray="4 4" strokeWidth="1.5" />
                      <circle cx="110" cy="70" r="4" fill="var(--teal)" />
                      <text x="110" y="84" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">
                        Pusat Kampus A
                      </text>
                      {miniMapDot && (
                        <circle
                          cx={miniMapDot.x}
                          cy={miniMapDot.y}
                          r="7"
                          fill="var(--merah)"
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                        />
                      )}
                    </svg>
                    <p className="text-[13px] text-[var(--text-secondary)]">
                      Titik merah adalah posisimu relatif terhadap batas {gps.campusConfig.campusRadiusMeters} m.
                    </p>
                  </div>
                </div>

                {/* Salin Info Debug dengan Opt-in Privasi */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
                  <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeCoordsInDebug}
                      onChange={(e) => setIncludeCoordsInDebug(e.target.checked)}
                      className="w-4 h-4 accent-[var(--teal)]"
                    />
                    <span>Sertakan koordinat saya saat salin debug</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleCopyDebugInfo}
                    className="unj-btn min-h-[40px] px-4 rounded-full bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>Salin Info Debug</span>
                  </button>
                </div>

                {debugCopiedMsg && (
                  <p role="status" className="text-[13px] font-bold text-[var(--text-hijau)]">
                    {debugCopiedMsg}
                  </p>
                )}

                {/* Mode Simulasi Tes Lapangan (In-Memory) */}
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                        Mode Simulasi Tes Lapangan (Sementara)
                      </h4>
                      <p className="text-[13px] text-[var(--text-secondary)]">
                        Hanya tersimpan di memori sementara dan otomatis hilang saat halaman dimuat ulang.
                      </p>
                    </div>

                    {gps.isSimulating && (
                      <button
                        type="button"
                        onClick={() => gps.stopSimulation()}
                        className="unj-btn min-h-[40px] px-4 rounded-full bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold inline-flex items-center gap-1.5"
                      >
                        <Square className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                        <span>Hentikan Simulasi</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onStartMapSimulationPick) {
                          onStartMapSimulationPick();
                        } else {
                          gps.startSimulatedPoint(UNJ_CAMPUS_A_CENTER[0], UNJ_CAMPUS_A_CENTER[1], 8);
                        }
                      }}
                      className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <MapPin className="w-4 h-4 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
                      <span>Pilih titik di peta</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const route = buildSampleCampusWalkRoute(locations, walkGraph);
                        gps.startSimulatedRouteWalk(route, gps.simulationSpeedMultiplier);
                      }}
                      className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Simulasi jalan di rute</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => gps.triggerWeakSignalSimulation()}
                      className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold inline-flex items-center gap-1.5"
                    >
                      <Wifi className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Tes sinyal lemah (10 dtk)</span>
                    </button>

                    <div className="inline-flex rounded-full border border-[var(--border-subtle)] overflow-hidden shadow-[var(--shadow-soft)]">
                      {([1, 2] as const).map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => gps.setSimulationSpeedMultiplier(spd)}
                          aria-pressed={gps.simulationSpeedMultiplier === spd}
                          className={`min-h-[40px] px-3.5 text-[13px] font-bold ${
                            gps.simulationSpeedMultiplier === spd
                              ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Mode Admin */}
      <section
        aria-label="Mode Admin"
        className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
              <span>Panel Pengelola (Admin)</span>
            </h2>
            {firebaseReady && (
              <p className="text-[13px] font-semibold text-[var(--text-hijau)] mt-0.5">
                Firebase Terhubung · {firebaseProject.projectId}
                {user && isAdmin && user.email ? ` · ${user.email}` : ''}
              </p>
            )}
          </div>
          {adminUnlocked && (
            <button
              type="button"
              onClick={async () => {
                if (user) {
                  await signOut();
                }
                onAdminUnlockChange(false);
                setCalibrationOpen(false);
              }}
              className="unj-btn min-h-[40px] px-4 rounded-full bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
              <span>Keluar Admin</span>
            </button>
          )}
        </div>

        {!firebaseReady && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--text-on-kuning)]">
            Mode lokal: data disimpan di perangkat ini (Firebase belum dikonfigurasi)
          </div>
        )}

        {!adminUnlocked ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3 shadow-[var(--shadow-soft)]">
              <p className="text-[13px] font-semibold text-[var(--text-secondary)]">
                Masuk dengan akun Google pengelola untuk membuka pengelola Bubble Notes,
                Kotak Masuk Koma-san, konfigurasi GPS kampus, dan kalibrasi peta di Firestore.
              </p>

              {user && !isAdmin && (
                <div className="rounded-xl border border-[var(--merah)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--text-merah)]">
                  Akun {user.email ?? 'ini'} belum terdaftar sebagai pengelola (admin).
                </div>
              )}

              {authError && (
                <p role="alert" className="text-[13px] font-bold text-[var(--text-merah)]">
                  {authError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    clearAuthError();
                    void signIn();
                  }}
                  className="unj-btn-primary min-h-[44px] px-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                  <span>{authBusy ? 'Menghubungkan...' : 'Masuk Admin dengan Google'}</span>
                </button>

                {user && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void signOut()}
                    className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-bold inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>Keluar Akun</span>
                  </button>
                )}
              </div>
            </div>

            {configuredPin && (
              <form onSubmit={handleAdminSubmit} className="space-y-3 pt-1">
                <label
                  htmlFor="admin-pin-input"
                  className="block text-[13px] font-semibold text-[var(--text-secondary)]"
                >
                  Atau gunakan PIN lokal pengelola (hanya mode perangkat):
                </label>
                <div className="flex items-center gap-2 max-w-md">
                  <div className="relative flex-1">
                    <Lock
                      className="w-5 h-5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={2.25}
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
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLockedOut}
                    className="unj-btn min-h-[44px] px-5 rounded-full bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {isLockedOut ? `Tunggu ${remainingLockSeconds}d` : 'Masuk PIN'}
                  </button>
                </div>
                {(adminFeedback || isLockedOut) && (
                  <p role="alert" className="text-[13px] font-bold text-[var(--text-merah)]">
                    {isLockedOut
                      ? `Terlalu banyak percobaan salah. Coba lagi dalam ${remainingLockSeconds} detik.`
                      : adminFeedback}
                  </p>
                )}
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <AdminNotesPanel
              locations={locations}
              onNotesUpdated={onNotesUpdated}
              onBulkNotesImported={onBulkNotesImported}
              focusRequest={noteFocusRequest}
            />

            {/* Konfigurasi GPS Kampus Admin (konfigurasi/gps) */}
            <form
              onSubmit={handleSaveCampusGpsConfig}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3 shadow-[var(--shadow-soft)]"
            >
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Konfigurasi GPS Kampus (Admin)
                  </h3>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Disimpan pada Firestore koleksi konfigurasi dokumen gps.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Latitude Pusat
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    value={campusDraft.centerLat}
                    onChange={(e) =>
                      setCampusDraft((p) => ({ ...p, centerLat: Number(e.target.value) }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Longitude Pusat
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    value={campusDraft.centerLng}
                    onChange={(e) =>
                      setCampusDraft((p) => ({ ...p, centerLng: Number(e.target.value) }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Radius Kampus (m)
                  </label>
                  <input
                    type="number"
                    min={300}
                    max={5000}
                    value={campusDraft.campusRadiusMeters}
                    onChange={(e) =>
                      setCampusDraft((p) => ({
                        ...p,
                        campusRadiusMeters: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Default Ambang Lemah (m)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={campusDraft.defaultWeakThresholdMeters}
                    onChange={(e) =>
                      setCampusDraft((p) => ({
                        ...p,
                        defaultWeakThresholdMeters: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Ambang Melenceng (m)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={100}
                    value={campusDraft.offRouteThresholdMeters}
                    onChange={(e) =>
                      setCampusDraft((p) => ({
                        ...p,
                        offRouteThresholdMeters: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-[var(--text-primary)] mb-1">
                    Radius Tiba (min 15 m)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={40}
                    value={campusDraft.arrivalRadiusMeters}
                    onChange={(e) =>
                      setCampusDraft((p) => ({
                        ...p,
                        arrivalRadiusMeters: Math.max(15, Number(e.target.value)),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                </div>
              </div>

              {campusConfigStatus && (
                <p role="status" className="text-[13px] font-bold text-[var(--text-hijau)]">
                  {campusConfigStatus}
                </p>
              )}

              <button
                type="submit"
                disabled={savingCampusConfig}
                className="unj-btn-primary min-h-[44px] px-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Navigation className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>
                  {savingCampusConfig ? 'Menyimpan...' : 'Simpan Konfigurasi GPS Kampus'}
                </span>
              </button>
            </form>

            {/* Kalibrasi Titik Peta Nyata */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-soft)]">
              <div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Kalibrasi Titik Peta Nyata
                </div>
                <div className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                  {calibratedCount} dari {locations.length} lokasi terkalibrasi
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalibrationOpen((prev) => !prev)}
                className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>{calibrationOpen ? 'Tutup Kalibrasi' : 'Kalibrasi Titik'}</span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {calibrationOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 shadow-[var(--shadow-soft)]">
                    <div>
                      <label
                        htmlFor="calibration-select"
                        className="block text-[13px] font-bold text-[var(--text-primary)] mb-1"
                      >
                        1. Pilih lokasi yang akan dikalibrasi
                      </label>
                      <select
                        id="calibration-select"
                        value={calibrationTarget?.id ?? ''}
                        onChange={(e) => setCalibrationTargetId(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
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
                      <div className="flex items-center justify-between text-[13px] px-1">
                        <span className="text-[var(--text-secondary)]">
                          2. Ketuk peta untuk menandai titik:
                        </span>
                        {calibrationTarget.koordinatVerified && (
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--text-hijau)]">
                            <Check className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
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
                      <p role="status" className="text-[13px] font-bold text-[var(--text-hijau)]">
                        {calibrationStatus}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleExportLocationsJson}
                      className="unj-btn w-full min-h-[44px] px-4 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-bold flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      <span>Ekspor locations.json</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      <footer className="text-center text-[13px] text-[var(--text-secondary)] space-y-1 pb-2">
        <p className="font-bold text-[var(--text-primary)]">Jelajah UNJ · Kampus A Rawamangun</p>
        <p>Data peta: OpenStreetMap contributors. Peta ilustrasi: PKKMB FEB UNJ 2026</p>
      </footer>
    </div>
  );
}
