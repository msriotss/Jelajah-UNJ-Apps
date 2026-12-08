import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Flag,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import type { GpsDistanceUnit, GpsStatus, Lokasi, MapMode } from '../../types';
import {
  formatDistanceId,
  formatWalkingTimeId,
  type RouteCalculationResult,
} from '../../lib/routing';

export type StartSourceType =
  | { type: 'gps' }
  | { type: 'substitute-halte' }
  | { type: 'manual-building'; lokasiId: string }
  | { type: 'manual-tap'; mapX?: number; mapY?: number; lat?: number; lng?: number }
  | null;

interface RoutePanelProps {
  targetLokasi: Lokasi;
  allLocations: Lokasi[];
  mapMode: MapMode;
  gpsStatus: GpsStatus;
  gpsDistanceFromCampus: number | null;
  gpsErrorMessage: string | null;
  isWeakSignal: boolean;
  distanceUnit?: GpsDistanceUnit;
  remainingDistanceMeters?: number | null;
  remainingSeconds?: number | null;
  startSource: StartSourceType;
  tapPickMode: boolean;
  routeResult: RouteCalculationResult | null;
  isComputingRoute: boolean;
  isLiveGuiding: boolean;
  isPreviewing: boolean;
  previewPaused: boolean;
  previewSpeed: 1 | 2;
  arrivedMessage: string | null;
  onRequestGps: () => void;
  onUseSubstituteHalte: () => void;
  onSelectManualBuilding: (lokasiId: string) => void;
  onToggleTapPickMode: () => void;
  onStartLiveGuidance: () => void;
  onStartPreview: () => void;
  onTogglePreviewPause: () => void;
  onRestartPreview: () => void;
  onChangePreviewSpeed: (speed: 1 | 2) => void;
  onSwitchToRealMap: () => void;
  onFinishRoute: () => void;
}

export function RoutePanel({
  targetLokasi,
  allLocations,
  mapMode,
  gpsStatus,
  gpsDistanceFromCampus,
  gpsErrorMessage,
  isWeakSignal,
  distanceUnit = 'otomatis',
  remainingDistanceMeters = null,
  remainingSeconds = null,
  startSource,
  tapPickMode,
  routeResult,
  isComputingRoute,
  isLiveGuiding,
  isPreviewing,
  previewPaused,
  previewSpeed,
  arrivedMessage,
  onRequestGps,
  onUseSubstituteHalte,
  onSelectManualBuilding,
  onToggleTapPickMode,
  onStartLiveGuidance,
  onStartPreview,
  onTogglePreviewPause,
  onRestartPreview,
  onChangePreviewSpeed,
  onSwitchToRealMap,
  onFinishRoute,
}: RoutePanelProps) {
  const startLabel = (() => {
    if (!startSource) return 'Belum dipilih';
    switch (startSource.type) {
      case 'gps':
        return gpsStatus === 'simulating'
          ? 'Simulasi GPS Kampus'
          : 'GPS (Posisi saya sekarang)';
      case 'substitute-halte':
        return 'Titik awal pengganti: Halte UNJ 9 (Rawamangun)';
      case 'manual-building': {
        const b = allLocations.find((l) => l.id === startSource.lokasiId);
        return b ? `Manual: ${b.nama}` : 'Manual (Gedung)';
      }
      case 'manual-tap':
        return 'Manual (Titik ketukan di peta)';
    }
  })();

  const selectedManualBuildingId =
    startSource?.type === 'manual-building' ? startSource.lokasiId : '';

  const showManualFallback =
    gpsStatus === 'denied' ||
    gpsStatus === 'unavailable' ||
    gpsStatus === 'timeout' ||
    gpsStatus === 'lost' ||
    gpsStatus === 'idle' ||
    gpsStatus === 'out-of-campus' ||
    startSource?.type === 'manual-building' ||
    startSource?.type === 'manual-tap';

  const hasLiveGpsFix =
    gpsStatus === 'active' || gpsStatus === 'weak' || gpsStatus === 'simulating';

  const displayedDistanceMeters =
    isLiveGuiding && remainingDistanceMeters !== null
      ? remainingDistanceMeters
      : routeResult?.distanceMeters ?? null;
  const displayedSeconds =
    isLiveGuiding && remainingSeconds !== null
      ? remainingSeconds
      : routeResult?.estimatedSeconds ?? null;

  return (
    <section
      aria-label="Panel panduan rute jalan kaki"
      className="unj-card rounded-3xl bg-[var(--bg-surface)] p-4 space-y-3"
    >
      {/* Header tujuan & tombol selesai */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold shadow-[var(--shadow-soft)]">
              <Navigation className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
              <span>Panduan Rute</span>
            </span>
            {isPreviewing && (
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[13px] font-bold">
                Pratinjau {previewSpeed}x
              </span>
            )}
            {isLiveGuiding && (
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[var(--hijau)] text-[var(--text-on-hijau)] text-[13px] font-bold shadow-[var(--shadow-soft)]">
                {gpsStatus === 'simulating' ? 'Simulasi Aktif' : 'GPS Aktif'}
              </span>
            )}
          </div>
          <h2 className="font-display text-base font-bold text-[var(--text-primary)] mt-1.5 truncate">
            Tujuan: {targetLokasi.nama}
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Titik awal: <span className="font-bold text-[var(--text-primary)]">{startLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onFinishRoute}
          aria-label="Selesai dan tutup rute"
          className="unj-btn min-h-[42px] px-4 rounded-full bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold inline-flex items-center gap-1 shrink-0"
        >
          <X className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
          <span>Selesai</span>
        </button>
      </div>

      {/* Notifikasi sampai di tujuan */}
      {arrivedMessage && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--hijau)] px-3.5 py-2.5 flex items-center gap-2 text-[13px] font-bold text-[var(--text-on-hijau)] shadow-[var(--shadow-soft)]">
          <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span>{arrivedMessage}</span>
        </div>
      )}

      {/* Peringatan GPS hilang */}
      {gpsStatus === 'lost' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--merah)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--text-on-merah)] shadow-[var(--shadow-soft)]">
          Sinyalnya hilang, aku tunggu ya — panduan otomatis menunggu sinyal baru atau gunakan titik
          awal manual.
        </div>
      )}

      {/* Peringatan GPS di luar kampus */}
      {gpsStatus === 'out-of-campus' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] p-3 space-y-2 shadow-[var(--shadow-soft)]">
          <div className="flex items-start gap-2 text-[13px] font-bold text-[#0A331A]">
            <AlertTriangle className="w-5 h-5 text-[var(--merah)] shrink-0 mt-0.5" strokeWidth={2.25} />
            <div>
              <p>Kamu belum di area kampus</p>
              {gpsDistanceFromCampus !== null && (
                <p className="text-[13px] font-semibold">
                  Jarakmu sekitar {(gpsDistanceFromCampus / 1000).toFixed(1)} km dari Kampus A
                  Rawamangun.
                </p>
              )}
            </div>
          </div>
          {startSource?.type !== 'substitute-halte' && (
            <button
              type="button"
              onClick={onUseSubstituteHalte}
              className="unj-btn-primary min-h-[42px] w-full px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold"
            >
              Gunakan titik awal pengganti: Halte UNJ 9 (Rawamangun)
            </button>
          )}
        </div>
      )}

      {/* Peringatan GPS ditolak / timeout / tidak tersedia */}
      {(gpsStatus === 'denied' || gpsStatus === 'unavailable' || gpsStatus === 'timeout') &&
        gpsErrorMessage && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--text-merah)] space-y-1">
            <p className="font-bold">{gpsErrorMessage}</p>
            {gpsStatus === 'denied' && (
              <p className="text-[13px] text-[var(--text-secondary)] font-normal">
                Buka ikon gembok/pengaturan situs di Chrome atau Pengaturan &gt; Safari &gt; Lokasi di
                iPhone, pilih Izinkan, lalu muat ulang halaman.
              </p>
            )}
          </div>
        )}

      {/* Peringatan sinyal GPS lemah */}
      {(gpsStatus === 'active' || gpsStatus === 'weak') && isWeakSignal && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] px-3.5 py-2 text-[13px] font-bold text-[#0A331A] shadow-[var(--shadow-soft)]">
          Sinyal GPS lemah — animasi jalan otomatis dijeda sementara.
        </div>
      )}

      {/* Pemilih titik awal manual / GPS */}
      {!isPreviewing && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[var(--text-secondary)]">
              Atur titik awal perjalanan
            </span>
            {!hasLiveGpsFix && gpsStatus !== 'requesting' && (
              <button
                type="button"
                onClick={onRequestGps}
                className="unj-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold"
              >
                <Crosshair className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>Pakai GPS Saya</span>
              </button>
            )}
          </div>

          {showManualFallback && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
              <select
                aria-label="Pilih gedung titik awal"
                value={selectedManualBuildingId}
                onChange={(e) => {
                  if (e.target.value) {
                    onSelectManualBuilding(e.target.value);
                  }
                }}
                className="min-h-[44px] px-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
              >
                <option value="">Pilih gedung awal...</option>
                {allLocations
                  .filter((l) => l.id !== targetLokasi.id)
                  .map((lok) => (
                    <option key={lok.id} value={lok.id}>
                      {lok.nama}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={onToggleTapPickMode}
                aria-pressed={tapPickMode}
                className={`unj-btn min-h-[44px] px-4 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  tapPickMode
                    ? 'bg-[var(--kuning)] text-[#0A331A]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <MapPin className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>{tapPickMode ? 'Batal Ketuk' : 'Ketuk di peta'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Ringkasan jarak & waktu atau pesan jujur error rute */}
      {isComputingRoute ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--text-secondary)]">
          Menghitung rute mengikuti jalan...
        </div>
      ) : !startSource ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)]">
          Pilih titik awal (gedung, ketuk di peta, atau aktifkan GPS Lokasi Saya) untuk melihat
          rute jalan.
        </div>
      ) : routeResult && !routeResult.ok ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--kuning)] p-3.5 space-y-2 shadow-[var(--shadow-soft)]">
          <p className="text-[13px] font-bold text-[#0A331A]">
            {routeResult.errorMessage ?? 'Rute belum tersedia'}
          </p>
          {mapMode === 'ilustrasi' && (
            <button
              type="button"
              onClick={onSwitchToRealMap}
              className="unj-btn-primary min-h-[40px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold"
            >
              Coba Buka Peta Nyata
            </button>
          )}
        </div>
      ) : (
        routeResult &&
        routeResult.ok && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="font-display text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {displayedDistanceMeters !== null
                  ? `${isLiveGuiding ? 'Sisa ' : 'Jarak '}${formatDistanceId(
                      displayedDistanceMeters,
                      distanceUnit,
                    )}`
                  : `Panjang jalur ≈ ${Math.round(routeResult.distanceMapUnits)} satuan peta`}
                {displayedSeconds !== null && (
                  <span className="text-[var(--teal)]">
                    {' '}
                    · {formatWalkingTimeId(displayedSeconds)}
                  </span>
                )}
              </div>
              <div className="text-[13px] text-[var(--text-secondary)]">
                {displayedDistanceMeters !== null
                  ? 'Estimasi jalan kaki 1,3 m/dtk mengikuti jalur jalan'
                  : 'Jarak meter & estimasi waktu akan muncul setelah minimal 3 titik peta dikalibrasi'}
              </div>
            </div>
            <CheckCircle2
              className="w-5 h-5 text-[var(--text-hijau)] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
          </div>
        )
      )}

      {/* Tombol kontrol Mulai / Pratinjau Rute */}
      {routeResult && routeResult.ok && (
        <div className="space-y-2">
          {!isPreviewing ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onStartLiveGuidance}
                disabled={isLiveGuiding}
                className={`min-h-[46px] px-4 rounded-full text-[13px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  isLiveGuiding
                    ? 'unj-btn bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                    : 'unj-btn-primary bg-[var(--teal)] text-[var(--text-on-teal)]'
                }`}
              >
                <Flag className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>{isLiveGuiding ? 'Sedang Memandu' : 'Mulai'}</span>
              </button>

              <button
                type="button"
                onClick={onStartPreview}
                className="unj-btn min-h-[46px] px-4 rounded-full bg-[var(--kuning)] text-[#0A331A] text-[13px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>Pratinjau Rute</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTogglePreviewPause}
                className="unj-btn-primary flex-1 min-h-[44px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                {previewPaused ? (
                  <>
                    <Play className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>Lanjut</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                    <span>Jeda</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onRestartPreview}
                className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>Ulang</span>
              </button>

              <div
                className="inline-flex rounded-full border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)]"
                role="group"
                aria-label="Kecepatan pratinjau"
              >
                {([1, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onChangePreviewSpeed(spd)}
                    aria-pressed={previewSpeed === spd}
                    className={`min-h-[42px] px-3.5 text-[13px] font-bold transition-colors ${
                      previewSpeed === spd
                        ? 'bg-[var(--kuning)] text-[#0A331A]'
                        : 'bg-transparent text-[var(--text-secondary)]'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
