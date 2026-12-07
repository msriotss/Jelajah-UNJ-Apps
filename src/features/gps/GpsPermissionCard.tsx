import { AnimatePresence, motion } from 'motion/react';
import { MapPin, X } from 'lucide-react';
import type { CompanionId, OutfitId } from '../../types';
import { CompanionAvatar } from '../avatar/CompanionAvatar';

interface GpsPermissionCardProps {
  open: boolean;
  companion: CompanionId;
  outfit: OutfitId;
  onAllow: () => void;
  onLater: () => void;
}

export function GpsPermissionCard({
  open,
  companion,
  outfit,
  onAllow,
  onLater,
}: GpsPermissionCardProps) {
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132A1E]/55 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="w-full max-w-[420px] rounded-3xl unj-card bg-[var(--bg-surface)] p-5 space-y-4 relative"
          >
            <button
              type="button"
              onClick={onLater}
              aria-label="Tutup kartu izin GPS"
              className="absolute right-3.5 top-3.5 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-3.5 pr-8">
              <CompanionAvatar
                companion={companion}
                outfit={outfit}
                expression="semangat"
                size={76}
              />
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF8E1] text-[#1B5E3B] border border-[#F4C430]">
                  LOKASI SAYA
                </span>
                <p className="font-display text-base font-bold text-[var(--text-primary)] leading-snug">
                  “Boleh aku tahu posisimu supaya rutenya pas dari tempatmu berdiri?”
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Posisi GPS hanya dipakai selama kamu membuka peta untuk menggambar rute jalan kaki ke
              gedung tujuan.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onLater}
                className="unj-btn min-h-[46px] px-3 rounded-2xl bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-bold"
              >
                Nanti dulu
              </button>
              <button
                type="button"
                onClick={onAllow}
                className="unj-btn min-h-[46px] px-3 rounded-2xl bg-[#1B5E3B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>Izinkan GPS</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
