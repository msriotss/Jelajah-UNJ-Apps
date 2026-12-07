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
  Sparkles,
  X,
} from 'lucide-react';
import type { Lokasi, MapMode } from '../../types';
import { formatWalkingTimeId, type RouteCalculationResult } from '../../lib/routing';
import type { GpsStatus } from '../gps/useCampusGps';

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
        return 'GPS (Posisi saya sekarang)';
      case 'substitute-halte':
        return 'Titik awal pengganti: Halte UNJ & Rawamangun';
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
    gpsStatus === 'idle' ||
    gpsStatus === 'out-of-campus' ||
    startSource?.type === 'manual-building' ||
    startSource?.type === 'manual-tap';

  return (
    <section
      aria-label="Panel panduan rute jalan kaki"
      className="unj-card rounded-3xl bg-[var(--bg-surface)] p-4 space-y-3 border-2 border-[#0284C7]"
    >
      {/* Header tujuan & tombol selesai */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[11px] font-bold">
              <Navigation className="w-3 h-3" aria-hidden="true" />
              <span>Panduan Rute</span>
            </span>
            {isPreviewing && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF8E1] border border-[#F4C430] text-[#132A1E] text-[11px] font-bold">
                Pratinjau {previewSpeed}x
              </span>
            )}
            {isLiveGuiding && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2A9D8F] text-white text-[11px] font-bold">
                GPS Aktif
              </span>
            )}
          </div>
          <h2 className="font-display text-base font-extrabold text-[var(--text-primary)] mt-1 truncate">
            Tujuan: {targetLokasi.nama}
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Titik awal: <span className="font-bold text-[var(--text-primary)]">{startLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onFinishRoute}
          aria-label="Selesai dan tutup rute"
          className="unj-btn min-h-[40px] px-3 rounded-xl bg-[#9E2A2B] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Selesai</span>
        </button>
      </div>

      {/* Notifikasi sampai di tujuan */}
      {arrivedMessage && (
        <div className="rounded-2xl border border-[#2A9D8F] bg-[#D7EFE8] dark:bg-[#143631] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-[#132A1E] dark:text-[#D7EFE8]">
          <Sparkles className="w-4 h-4 text-[#2A9D8F] shrink-0" aria-hidden="true" />
          <span>{arrivedMessage}</span>
        </div>
      )}

      {/* Peringatan GPS di luar kampus */}
      {gpsStatus === 'out-of-campus' && (
        <div className="rounded-2xl border border-[#F4C430] bg-[#FFF8E1] dark:bg-[#2F2815] p-3 space-y-2">
          <div className="flex items-start gap-2 text-xs font-bold text-[#132A1E] dark:text-[#FFF8E1]">
            <AlertTriangle className="w-4 h-4 text-[#9E2A2B] dark:text-[#F4C430] shrink-0 mt-0.5" />
            <div>
              <p>Kamu belum di area kampus</p>
              {gpsDistanceFromCampus !== null && (
                <p className="text-[11px] font-medium opacity-85">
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
              className="unj-btn min-h-[40px] w-full px-3 rounded-xl bg-[#1B5E3B] text-white text-xs font-bold"
            >
              Gunakan titik awal pengganti: Halte UNJ &amp; Rawamangun
            </button>
          )}
        </div>
      )}

      {/* Peringatan GPS ditolak / timeout / tidak tersedia */}
      {(gpsStatus === 'denied' || gpsStatus === 'unavailable' || gpsStatus === 'timeout') &&
        gpsErrorMessage && (
          <div className="rounded-2xl border border-[#9E2A2B]/60 bg-[#FFE4E4]/75 dark:bg-[#3A1E20] px-3 py-2 text-xs font-semibold text-[#9E2A2B] dark:text-[#FCA5A5]">
            {gpsErrorMessage}
          </div>
        )}

      {/* Peringatan sinyal GPS lemah */}
      {gpsStatus === 'active' && isWeakSignal && (
        <div className="rounded-2xl border border-[#F4C430] bg-[#FFF8E1] dark:bg-[#2F2815] px-3 py-2 text-xs font-bold text-[#132A1E] dark:text-[#FFF8E1]">
          Sinyal GPS lemah (akurasi &gt; 50 m). Animasi jalan otomatis dijeda sementara.
        </div>
      )}

      {/* Pemilih titik awal manual / GPS */}
      {!isPreviewing && (
        <div className="rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              Atur titik awal perjalanan
            </span>
            {gpsStatus !== 'active' && gpsStatus !== 'requesting' && (
              <button
                type="button"
                onClick={onRequestGps}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[11px] font-bold border border-[#0284C7]/40"
              >
                <Crosshair className="w-3 h-3" aria-hidden="true" />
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
                className="min-h-[42px] px-3 rounded-xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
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
                className={`unj-btn min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  tapPickMode
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tapPickMode ? 'Batal Ketuk' : 'Ketuk di peta'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Ringkasan jarak & waktu atau pesan jujur error rute */}
      {isComputingRoute ? (
        <div className="rounded-2xl bg-[var(--bg-cream)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-secondary)]">
          Menghitung rute mengikuti jalan...
        </div>
      ) : !startSource ? (
        <div className="rounded-2xl bg-[var(--bg-cream)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-secondary)]">
          Pilih titik awal (gedung, ketuk di peta, atau aktifkan GPS Lokasi Saya) untuk melihat
          rute jalan.
        </div>
      ) : routeResult && !routeResult.ok ? (
        <div className="rounded-2xl border border-[#F4C430] bg-[#FFF8E1] dark:bg-[#2F2815] p-3 space-y-2">
          <p className="text-xs font-bold text-[#132A1E] dark:text-[#FFF8E1]">
            {routeResult.errorMessage ?? 'Rute belum tersedia'}
          </p>
          {mapMode === 'ilustrasi' && (
            <button
              type="button"
              onClick={onSwitchToRealMap}
              className="unj-btn min-h-[38px] px-3 rounded-xl bg-[#1B5E3B] text-white text-xs font-bold"
            >
              Coba Buka Peta Nyata
            </button>
          )}
        </div>
      ) : (
        routeResult &&
        routeResult.ok && (
          <div className="rounded-2xl bg-[var(--bg-cream)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="font-display text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {routeResult.distanceMeters !== null
                  ? `Jarak ${routeResult.distanceMeters} m`
                  : `Panjang jalur ≈ ${Math.round(routeResult.distanceMapUnits)} satuan peta`}
                {routeResult.estimatedSeconds !== null && (
                  <span className="text-[#0369A1] dark:text-[#7DD3FC]">
                    {' '}
                    · {formatWalkingTimeId(routeResult.estimatedSeconds)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {routeResult.distanceMeters !== null
                  ? 'Estimasi jalan kaki 1,3 m/dtk mengikuti jalur jalan'
                  : 'Jarak meter & estimasi waktu akan muncul setelah minimal 3 titik peta dikalibrasi'}
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-[#2A9D8F] shrink-0" aria-hidden="true" />
          </div>
        )
      )}

      {/* Tombol kontrol Mulai / Pratinjau Rute */}
      {routeResult && routeResult.ok && (
        <div className="space-y-2">
          {!isPreviewing ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onStartLiveGuidance}
                disabled={isLiveGuiding}
                className={`unj-btn min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  isLiveGuiding
                    ? 'bg-[#2A9D8F] text-white'
                    : 'bg-[#1B5E3B] text-white'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isLiveGuiding ? 'Sedang Memandu' : 'Mulai'}</span>
              </button>

              <button
                type="button"
                onClick={onStartPreview}
                className="unj-btn min-h-[44px] px-3 rounded-xl bg-[#F4C430] text-[#132A1E] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lihat Pratinjau Rute</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTogglePreviewPause}
                className="unj-btn flex-1 min-h-[44px] px-3 rounded-xl bg-[#1B5E3B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                {previewPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lanjut</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Jeda</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onRestartPreview}
                className="unj-btn min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-cream)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ulang</span>
              </button>

              <div
                className="inline-flex rounded-xl border border-[var(--border-neutral)] overflow-hidden"
                role="group"
                aria-label="Kecepatan pratinjau"
              >
                {([1, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onChangePreviewSpeed(spd)}
                    aria-pressed={previewSpeed === spd}
                    className={`min-h-[40px] px-3 text-xs font-bold ${
                      previewSpeed === spd
                        ? 'bg-[#F4C430] text-[#132A1E]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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
