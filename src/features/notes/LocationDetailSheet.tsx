import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  HelpCircle,
  Info,
  MapPin,
  MessageSquareHeart,
  Navigation,
  Share2,
  X,
} from 'lucide-react';
import type { BubbleNote, BubbleNoteKategori, CompanionId, Lokasi, OutfitId } from '../../types';
import { ZONA_LABELS, hasVerifiedCoordinates } from '../../lib/geo';
import { CompanionAvatar } from '../avatar/CompanionAvatar';
import {
  BUBBLE_CATEGORY_META,
  formatFloorLabel,
  formatRelativeTimeId,
  groupBubbleNotesByFloor,
} from './notesMeta';

interface LocationDetailSheetProps {
  lokasi: Lokasi | null;
  companion: CompanionId;
  outfit: OutfitId;
  isFavorite: boolean;
  onToggleFavorite: (lokasiId: string) => void;
  onStartRoute?: (lokasi: Lokasi) => void;
  onReportWrongNote: (lokasi: Lokasi, note: BubbleNote) => void;
  onSuggestFacilityInfo: (lokasi: Lokasi, jenis: 'saran' | 'koreksi') => void;
  onClose: () => void;
}

const KATEGORI_LABEL = {
  gedung: 'Gedung & Fakultas',
  fnb: 'Kantin & Kafe',
  fasilitas: 'Fasilitas',
} as const;

function buildGoogleMapsPlaceUrl(lokasi: Lokasi): string {
  if (lokasi.lat !== null && lokasi.lng !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${lokasi.lat},${lokasi.lng}`;
  }
  const query = encodeURIComponent(`${lokasi.nama}, Universitas Negeri Jakarta, Rawamangun`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function LocationDetailSheet({
  lokasi,
  companion,
  outfit,
  isFavorite,
  onToggleFavorite,
  onStartRoute,
  onReportWrongNote,
  onSuggestFacilityInfo,
  onClose,
}: LocationDetailSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [noteCategoryFilter, setNoteCategoryFilter] = useState<BubbleNoteKategori | 'semua'>(
    'semua',
  );
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    setDragY(0);
    setShareStatus(null);
    setNoteCategoryFilter('semua');
  }, [lokasi?.id]);

  useEffect(() => {
    if (!lokasi) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lokasi, onClose]);

  const availableCategories = useMemo(() => {
    if (!lokasi) return [];
    const seen = new Set<BubbleNoteKategori>();
    lokasi.bubbleNotes.forEach((n) => seen.add(n.kategori));
    return Array.from(seen);
  }, [lokasi]);

  const filteredNotes = useMemo(() => {
    if (!lokasi) return [];
    if (noteCategoryFilter === 'semua') return lokasi.bubbleNotes;
    return lokasi.bubbleNotes.filter((n) => n.kategori === noteCategoryFilter);
  }, [lokasi, noteCategoryFilter]);

  const floorGroups = useMemo(() => groupBubbleNotesByFloor(filteredNotes), [filteredNotes]);

  if (!lokasi) {
    return null;
  }

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = e.clientY - dragStartYRef.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleDragEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    if (dragY > 90) {
      onClose();
    } else {
      setDragY(0);
    }
  };

  const handleShare = async () => {
    const shareHash = `#/peta?lokasi=${encodeURIComponent(lokasi.id)}`;
    const fullUrl = `${window.location.origin}${window.location.pathname}${shareHash}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${lokasi.nama} — Jelajah UNJ`,
          text: `Cek lokasi ${lokasi.nama} di Jelajah UNJ`,
          url: fullUrl,
        });
        setShareStatus('Berhasil dibagikan');
        return;
      }
    } catch {
      // Lanjut salin tautan
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
      setShareStatus(`Tautan ${shareHash} disalin!`);
    } catch {
      setShareStatus(`Tautan: ${shareHash}`);
    }
  };

  let staggerCounter = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0C1812]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lokasi-sheet-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 80, opacity: 0.4 }}
        animate={{ y: dragY, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-neutral)] bg-[var(--bg-surface)] px-5 pb-6 pt-2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pegangan seret turun */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="py-3 cursor-grab active:cursor-grabbing touch-none flex justify-center"
          aria-label="Seret ke bawah untuk menutup detail"
        >
          <div className="w-12 h-1.5 rounded-full bg-[var(--border-soft)]" aria-hidden="true" />
        </div>

        {/* Header sheet (zero-pill metadata) */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1B5E3B] dark:text-[#F4C430] mb-1">
              {KATEGORI_LABEL[lokasi.kategori]}
              {lokasi.subKategori ? ` · ${lokasi.subKategori}` : ''}
            </p>
            <h2
              id="lokasi-sheet-title"
              className="font-display text-2xl font-extrabold text-[var(--text-primary)] leading-tight"
            >
              {lokasi.nama}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ZONA_LABELS[lokasi.zona]}
              {lokasi.alias.length > 0 ? ` · ${lokasi.alias.join(' · ')}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail lokasi"
            className="unj-btn min-h-[44px] min-w-[44px] rounded-2xl bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-primary)] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tautan Google Maps & foto asli hanya jika tersedia */}
        {lokasi.foto && lokasi.foto.trim().length > 0 && (
          <div className="mb-4 space-y-1.5">
            <img
              src={lokasi.foto.trim()}
              alt={`Foto ${lokasi.nama} di Kampus A UNJ`}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-40 object-cover rounded-3xl border border-[var(--border-neutral)] shadow-xs"
            />
          </div>
        )}

        <div className="mb-3 flex justify-end">
          <a
            href={buildGoogleMapsPlaceUrl(lokasi)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2E5A44] dark:text-[#F7CA52] hover:underline"
          >
            <span>Lihat lokasi di Google Maps</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>

        {/* Tombol Favorit & Bagikan */}
        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            onClick={() => onToggleFavorite(lokasi.id)}
            aria-pressed={isFavorite}
            className={`unj-btn min-h-[44px] px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 ${
              isFavorite
                ? 'bg-[#9E2A2B] text-white'
                : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isFavorite ? 'Tersimpan di Favorit' : 'Favoritkan'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="unj-btn min-h-[44px] px-3 rounded-2xl bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-bold flex items-center justify-center gap-2"
          >
            {shareStatus ? (
              <Check className="w-4 h-4 text-[#1B5E3B]" aria-hidden="true" />
            ) : (
              <Share2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{shareStatus ? 'Tersalin' : 'Bagikan'}</span>
          </button>
        </div>

        {shareStatus && (
          <p role="status" className="text-xs font-bold text-[#1B5E3B] dark:text-[#48BFA8] mb-3 text-center">
            {shareStatus}
          </p>
        )}

        {/* Informasi dasar */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-cream)]/60 p-4 mb-5">
          <div className="flex items-start gap-2.5 text-sm">
            <Info className="w-4 h-4 mt-0.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-[var(--text-muted)]">Deskripsi</div>
              <div className="text-[var(--text-primary)]">{lokasi.deskripsi ?? 'Belum ada info'}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <Clock className="w-4 h-4 mt-0.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-[var(--text-muted)]">Jam Operasional</div>
              <div className="text-[var(--text-primary)]">
                {lokasi.jamOperasional ?? 'Belum ada info'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <Compass className="w-4 h-4 mt-0.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-[var(--text-muted)]">Fasilitas Umum</div>
              <div className="text-[var(--text-primary)]">
                {lokasi.fasilitas.length > 0
                  ? lokasi.fasilitas.join(', ')
                  : 'Belum ada info'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <MapPin className="w-4 h-4 mt-0.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-[var(--text-muted)]">Koordinat Peta Nyata</div>
              <div className="text-[var(--text-primary)] tabular-nums">
                {lokasi.lat !== null && lokasi.lng !== null
                  ? hasVerifiedCoordinates(lokasi)
                    ? `${lokasi.lat.toFixed(6)}, ${lokasi.lng.toFixed(6)} (terkalibrasi)`
                    : `${lokasi.lat.toFixed(6)}, ${lokasi.lng.toFixed(6)} (Posisi perkiraan)`
                  : 'Belum ada info'}
              </div>
            </div>
          </div>
        </div>

        {/* Bagian Info Fasilitas (Bubble Notes) */}
        <section aria-label="Info Fasilitas" className="space-y-3 mb-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Info Fasilitas
            </h3>
            <span className="text-xs font-bold text-[var(--text-muted)] tabular-nums">
              {lokasi.bubbleNotes.length} catatan
            </span>
          </div>

          {lokasi.bubbleNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-canvas)] p-4 text-center space-y-3">
              <div className="flex justify-center">
                <CompanionAvatar
                  companion={companion}
                  outfit={outfit}
                  expression="bingung"
                  size={68}
                  alt="Pendamping terlihat bingung"
                />
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
                Belum ada info fasilitas di sini. Kamu tahu infonya? Kirim lewat Koma-san!
              </p>
              <button
                type="button"
                onClick={() => onSuggestFacilityInfo(lokasi, 'saran')}
                className="unj-btn min-h-[42px] px-4 rounded-xl bg-[#F4C430] text-[#132A1E] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kirim info ke Koma-san</span>
              </button>
            </div>
          ) : (
            <>
              {availableCategories.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setNoteCategoryFilter('semua')}
                    aria-pressed={noteCategoryFilter === 'semua'}
                    className={`min-h-[38px] px-3.5 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      noteCategoryFilter === 'semua'
                        ? 'border-[#1B5E3B] bg-[#1B5E3B] text-white'
                        : 'border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Semua
                  </button>
                  {availableCategories.map((kat) => {
                    const meta = BUBBLE_CATEGORY_META[kat];
                    const Icon = meta.icon;
                    const active = noteCategoryFilter === kat;
                    return (
                      <button
                        key={kat}
                        type="button"
                        onClick={() => setNoteCategoryFilter(kat)}
                        aria-pressed={active}
                        className={`min-h-[38px] px-3.5 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                          active
                            ? `border-[#1B5E3B] ${meta.badgeBgClass}`
                            : 'border-[var(--border-neutral)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3.5">
                {floorGroups.map((group) => (
                  <div key={group.floorLabel} className="space-y-2">
                    <div className="text-xs font-bold text-[var(--text-muted)] px-1">
                      {group.floorLabel}
                    </div>
                    <div className="space-y-2">
                      {group.notes.map((note) => {
                        const meta = BUBBLE_CATEGORY_META[note.kategori];
                        const Icon = meta.icon;
                        const popDelay = Math.min(staggerCounter * 0.06, 0.36);
                        staggerCounter += 1;
                        return (
                          <motion.div
                            key={note.id}
                            initial={{ opacity: 0, scale: 0.92, y: 6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{
                              type: 'spring',
                              stiffness: 380,
                              damping: 26,
                              delay: popDelay,
                            }}
                            className={`rounded-2xl border p-3.5 space-y-2 ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{meta.label}</span>
                              </span>

                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                {note.diverifikasi ? (
                                  <>
                                    <CheckCircle2
                                      className="w-3.5 h-3.5 text-[#1B5E3B] dark:text-[#48BFA8]"
                                      aria-hidden="true"
                                    />
                                    <span className="text-[#1B5E3B] dark:text-[#48BFA8]">
                                      Diverifikasi
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <HelpCircle
                                      className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400"
                                      aria-hidden="true"
                                    />
                                    <span className="text-slate-600 dark:text-slate-300">
                                      Belum diverifikasi
                                    </span>
                                  </>
                                )}
                              </span>
                            </div>

                            <p className="text-sm font-bold leading-snug">{note.teks}</p>

                            {note.sumber === 'tim' && !note.diverifikasi && (
                              <p className="text-[11px] font-medium text-[#9E2A2B] dark:text-[#F4C430]">
                                Info dari tim, belum dicek per tower
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] opacity-85">
                              <span>
                                {formatFloorLabel(note.lantai)} · diperbarui{' '}
                                {formatRelativeTimeId(note.updatedAt)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onReportWrongNote(lokasi, note)}
                                className="inline-flex items-center gap-1 font-bold underline underline-offset-2 hover:opacity-100 min-h-[32px]"
                              >
                                <AlertCircle className="w-3 h-3" aria-hidden="true" />
                                <span>Info ini keliru?</span>
                              </button>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <button
          type="button"
          onClick={() => onStartRoute?.(lokasi)}
          className="unj-btn w-full min-h-[48px] px-4 rounded-2xl bg-[#1B5E3B] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#14492D]"
        >
          <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Antar Aku ke Sini</span>
        </button>
      </motion.div>
    </div>
  );
}
