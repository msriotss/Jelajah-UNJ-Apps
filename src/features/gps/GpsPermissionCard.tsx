import { AnimatePresence, motion } from 'motion/react';
import { MapPin, ShieldAlert, X } from 'lucide-react';
import type { AlmetOpenMode, AlmetPresetId, CompanionId, HairVariantId, OutfitId } from '../../types';
import { CompanionAvatar } from '../avatar/CompanionAvatar';

interface GpsPermissionCardProps {
  open: boolean;
  companion: CompanionId;
  outfit: OutfitId;
  hairVariant?: HairVariantId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  onAllow: () => void;
  onLater: () => void;
}

export function GpsPermissionCard({
  open,
  companion,
  outfit,
  hairVariant,
  almetPreset,
  almetOpenMode,
  hasLanyard,
  onAllow,
  onLater,
}: GpsPermissionCardProps) {
  const isSecure = typeof window === 'undefined' ? true : window.isSecureContext;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Izin lokasi GPS"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A331A]/60 p-4"
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-[430px] rounded-[24px] unj-card-lg bg-[var(--bg-surface)] p-5 space-y-4 relative"
          >
            <button
              type="button"
              onClick={onLater}
              aria-label="Tutup kartu izin GPS"
              className="unj-btn absolute right-3.5 top-3.5 min-w-[40px] min-h-[40px] rounded-full bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-primary)]"
            >
              <X className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
            </button>

            <div className="flex items-center gap-3.5 pr-10">
              <CompanionAvatar
                companion={companion}
                outfit={outfit}
                hairVariant={hairVariant}
                almetPreset={almetPreset}
                almetOpenMode={almetOpenMode}
                hasLanyard={hasLanyard}
                expression="semangat"
                pose="sapa"
                size={78}
              />
              <div className="space-y-1.5">
                <span className="inline-block text-[12px] font-bold px-3 py-0.5 rounded-full bg-[var(--kuning)] text-[#0A331A] shadow-[var(--shadow-soft)]">
                  Lokasi Saya
                </span>
                <p className="font-display text-base font-bold text-[var(--text-primary)] leading-snug">
                  “Boleh aku tahu posisimu supaya rutenya pas dari tempatmu berdiri?”
                </p>
              </div>
            </div>

            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              Posisi GPS hanya dipakai di perangkatmu selama kamu membuka tab Peta dan tidak pernah
              dikirim atau disimpan ke server.
            </p>

            {!isSecure && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--merah)] text-[var(--text-on-merah)] p-3 text-[13px] font-semibold flex items-start gap-2 shadow-[var(--shadow-soft)]">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={2.25} aria-hidden="true" />
                <span>
                  GPS hanya berjalan di koneksi HTTPS atau localhost. Buka lewat HTTPS agar lokasi
                  bisa terbaca.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={onLater}
                className="unj-btn min-h-[46px] px-3 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] text-sm font-bold"
              >
                Nanti dulu
              </button>
              <button
                type="button"
                onClick={onAllow}
                className="unj-btn-primary min-h-[46px] px-3 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                <span>Izinkan GPS</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
