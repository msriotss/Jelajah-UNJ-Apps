import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  MessageSquareHeart,
  X,
} from 'lucide-react';
import type { CompanionId, Lokasi, OutfitId } from '../../types';
import { BUBBLE_CATEGORY_META, formatFloorLabel } from './notesMeta';
import { CompanionAvatar } from '../avatar/CompanionAvatar';

export interface CharacterAnchorPoint {
  x: number;
  y: number;
  width: number;
  height: number;
  preferBelow?: boolean;
}

interface MapBubbleSpeechProps {
  lokasi: Lokasi | null;
  companion: CompanionId;
  outfit: OutfitId;
  anchor: CharacterAnchorPoint | null;
  showInlineAvatar?: boolean;
  onOpenDetail: (lokasi: Lokasi) => void;
  onOpenKomaSan: (lokasi: Lokasi) => void;
  onDismiss: () => void;
}

export function MapBubbleSpeech({
  lokasi,
  companion,
  outfit,
  anchor,
  showInlineAvatar = false,
  onOpenDetail,
  onOpenKomaSan,
  onDismiss,
}: MapBubbleSpeechProps) {
  const [noteIndex, setNoteIndex] = useState(0);
  const swipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setNoteIndex(0);
  }, [lokasi?.id]);

  const notes = lokasi?.bubbleNotes ?? [];
  const safeIndex = notes.length > 0 ? Math.min(noteIndex, notes.length - 1) : 0;
  const activeNote = notes[safeIndex] ?? null;
  const catMeta = activeNote ? BUBBLE_CATEGORY_META[activeNote.kategori] : null;
  const CatIcon = catMeta?.icon;

  const handlePrev = () => {
    if (notes.length <= 1) return;
    setNoteIndex((prev) => (prev - 1 + notes.length) % notes.length);
  };

  const handleNext = () => {
    if (notes.length <= 1) return;
    setNoteIndex((prev) => (prev + 1) % notes.length);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (notes.length <= 1) return;
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null || notes.length <= 1) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) >= 36) {
      if (dx < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };

  let placementStyle: React.CSSProperties = {
    left: '12px',
    right: '12px',
    bottom: '16px',
  };
  let tailSide: 'top' | 'bottom' = 'bottom';
  let tailLeftPx = 120;

  if (anchor && anchor.width > 0 && anchor.height > 0) {
    const bubbleWidth = Math.min(286, anchor.width - 20);
    const clampedLeft = Math.max(
      10,
      Math.min(anchor.width - bubbleWidth - 10, anchor.x - bubbleWidth / 2),
    );
    const placeBelow = anchor.preferBelow ?? anchor.y < 185;
    tailSide = placeBelow ? 'top' : 'bottom';
    tailLeftPx = Math.max(22, Math.min(bubbleWidth - 26, anchor.x - clampedLeft));

    const maxBubbleAllowance = Math.min(205, Math.max(150, anchor.height - 24));
    if (placeBelow) {
      const maxTop = Math.max(10, anchor.height - maxBubbleAllowance);
      const topPos = Math.max(10, Math.min(maxTop, anchor.y + 16));
      placementStyle = {
        width: `${bubbleWidth}px`,
        left: `${clampedLeft}px`,
        top: `${topPos}px`,
      };
    } else {
      const maxBottom = Math.max(12, anchor.height - maxBubbleAllowance);
      const bottomPos = Math.max(12, Math.min(maxBottom, anchor.height - anchor.y + 52));
      placementStyle = {
        width: `${bubbleWidth}px`,
        left: `${clampedLeft}px`,
        bottom: `${bottomPos}px`,
      };
    }
  }

  return (
    <AnimatePresence mode="wait">
      {lokasi && (
        <motion.div
          key={lokasi.id}
          initial={{ opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          style={placementStyle}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          aria-live="polite"
          className="absolute z-20 rounded-2xl unj-card bg-[var(--bg-surface)]/95 backdrop-blur-md p-3 select-none"
        >
          {anchor && !showInlineAvatar && (
            <span
              aria-hidden="true"
              style={{ left: `${tailLeftPx}px` }}
              className={`absolute -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-[var(--bg-surface)] border-[var(--border-neutral)] ${
                tailSide === 'top'
                  ? '-top-[8px] border-t border-l'
                  : '-bottom-[8px] border-b border-r'
              }`}
            />
          )}

          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              {showInlineAvatar && (
                <CompanionAvatar
                  companion={companion}
                  outfit={outfit}
                  expression={activeNote ? 'semangat' : 'bingung'}
                  size={34}
                />
              )}
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
                  {lokasi.nama}
                </div>
                {activeNote && catMeta && CatIcon && (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <CatIcon className="w-3 h-3 text-[#1B5E3B] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>{catMeta.label}</span>
                    <span>·</span>
                    <span>{formatFloorLabel(activeNote.lantai)}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup gelembung lokasi"
              className="min-w-[32px] min-h-[32px] -mt-1 -mr-1 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {activeNote ? (
            <div className="space-y-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeNote.id}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.16 }}
                  onClick={notes.length > 1 ? handleNext : undefined}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold leading-snug ${
                    catMeta
                      ? `${catMeta.bgClass} ${catMeta.borderClass} ${catMeta.textClass}`
                      : 'bg-slate-100 border-slate-300 text-slate-900'
                  } ${notes.length > 1 ? 'cursor-pointer' : ''}`}
                >
                  <p>{activeNote.teks}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] opacity-85 font-medium">
                    <span className="inline-flex items-center gap-1">
                      {activeNote.diverifikasi ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-[#1B5E3B]" aria-hidden="true" />
                          <span>Diverifikasi</span>
                        </>
                      ) : (
                        <>
                          <HelpCircle
                            className="w-3 h-3 text-slate-500 dark:text-slate-400"
                            aria-hidden="true"
                          />
                          <span>
                            {activeNote.sumber === 'tim'
                              ? 'Info dari tim, belum dicek per tower'
                              : 'Belum diverifikasi'}
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between gap-2">
                {notes.length > 1 ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Info sebelumnya"
                      className="min-w-[32px] min-h-[32px] rounded-full border border-[var(--border-neutral)] flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-cream)]/60"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <div className="flex items-center gap-1 px-1">
                      {notes.map((n, idx) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setNoteIndex(idx)}
                          aria-label={`Catatan ${idx + 1} dari ${notes.length}`}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === safeIndex
                              ? 'w-3.5 bg-[#1B5E3B] dark:bg-[#F4C430]'
                              : 'w-1.5 bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                      ({safeIndex + 1}/{notes.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Info berikutnya"
                      className="min-w-[32px] min-h-[32px] rounded-full border border-[var(--border-neutral)] flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-cream)]/60"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Info fasilitas
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => onOpenDetail(lokasi)}
                  className="unj-btn min-h-[36px] px-3 rounded-xl bg-[#1B5E3B] text-white text-[11px] font-bold whitespace-nowrap"
                >
                  Lihat Detail
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-secondary)] leading-snug">
                Belum ada info fasilitas di sini. Kamu tahu infonya? Kirim lewat Koma-san!
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenKomaSan(lokasi)}
                  className="unj-btn min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-cream)] text-[var(--text-primary)] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <MessageSquareHeart className="w-3.5 h-3.5 text-[#1B5E3B] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Koma-san</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(lokasi)}
                  className="unj-btn min-h-[36px] px-3 rounded-xl bg-[#F4C430] text-[#132A1E] text-[11px] font-bold whitespace-nowrap"
                >
                  Lihat Detail
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
