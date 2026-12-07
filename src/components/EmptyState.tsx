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
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="rounded-3xl unj-card bg-[var(--bg-surface)] p-6 text-center"
    >
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
        className="flex justify-center mb-3"
      >
        <CompanionAvatar
          companion={companion}
          outfit={outfit}
          expression="bingung"
          size={84}
          alt={`${companion === 'uno' ? 'Uno' : 'Jeje'} terlihat bingung`}
        />
      </motion.div>
      <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)] mb-1">
        {judul}
      </h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-xs mx-auto">{pesan}</p>
      {aksiLabel && onAksi && (
        <button
          type="button"
          onClick={onAksi}
          className="unj-btn mt-4 inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-2xl bg-[#F4C430] text-[#132A1E] font-bold text-sm"
        >
          {aksiLabel}
        </button>
      )}
    </motion.div>
  );
}
