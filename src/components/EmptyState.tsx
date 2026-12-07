import { motion } from 'motion/react';
import type { CompanionId, OutfitId } from '../types';
import { CompanionAvatar } from '../features/avatar/CompanionAvatar';

interface EmptyStateProps {
  companion: CompanionId;
  outfit: OutfitId;
  judul: string;
  pesan: string;
  aksiLabel?: string;
  onAksi?: () => void;
}

export function EmptyState({
  companion,
  outfit,
  judul,
  pesan,
  aksiLabel,
  onAksi,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="rounded-3xl unj-card bg-[var(--bg-surface)] p-6 text-center"
    >
      <div className="flex justify-center mb-3">
        <CompanionAvatar
          companion={companion}
          outfit={outfit}
          expression="bingung"
          size={88}
          handDrawn
          alt={`${companion === 'uno' ? 'Uno' : 'Jeje'} terlihat bingung`}
        />
      </div>
      <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1">{judul}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-xs mx-auto">{pesan}</p>
      {aksiLabel && onAksi && (
        <button
          type="button"
          onClick={onAksi}
          className="unj-btn-primary mt-4 inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-2xl bg-[var(--kuning)] text-[var(--text-on-kuning)] font-bold text-sm"
        >
          {aksiLabel}
        </button>
      )}
    </motion.div>
  );
}
