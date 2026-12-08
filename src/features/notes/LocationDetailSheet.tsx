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
  Navigation,
  Share2,
  X,
} from 'lucide-react';
import type {
  BubbleNote,
  BubbleNoteKategori,
  CompanionId,
  HairVariantId,
  Lokasi,
  OutfitId,
} from '../../types';
import { ZONA_LABELS, hasVerifiedCoordinates } from '../../lib/geo';
import { KomaSanMailboxIcon } from '../../components/CustomIcons';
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
  hairVariant?: HairVariantId;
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
  hairVariant = 1,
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A331A]/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lokasi-sheet-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 60, opacity: 0.4 }}
        animate={{ y: dragY, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl unj-card-lg bg-[var(--bg-surface)] px-5 pb-6 pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="py-3 cursor-grab active:cursor-grabbing touch-none flex justify-center"
          aria-label="Seret ke bawah untuk menutup detail"
        >
          <div className="w-12 h-1.5 rounded-full bg-[var(--border-card)]" aria-hidden="true" />
        </div>

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[var(--teal)] mb-1">
              {KATEGORI_LABEL[lokasi.kategori]}
              {lokasi.subKategori ? ` · ${lokasi.subKategori}` : ''}
            </p>
            <h2
              id="lokasi-sheet-title"
              className="font-display text-2xl font-bold text-[var(--text-primary)] leading-tight"
            >
              {lokasi.nama}
            </h2>
            {lokasi.fakultasUnit && (
              <p className="text-[13px] font-bold text-[var(--teal)] mt-0.5">
                {lokasi.fakultasUnit}
              </p>
            )}
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              {ZONA_LABELS[lokasi.zona]}
              {lokasi.alias.length > 0 ? ` · ${lokasi.alias.join(' · ')}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail lokasi"
            className="unj-btn min-h-[44px] min-w-[44px] rounded-full bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-primary)] shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>

        {lokasi.foto && lokasi.foto.trim().length > 0 && (
          <div className="mb-4 space-y-1.5">
            <img
              src={lokasi.foto.trim()}
              alt={`Foto ${lokasi.nama} di Kampus A UNJ`}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-40 object-cover rounded-2xl border border-[var(--border-subtle)] shadow-[var(--shadow-soft)]"
            />
          </div>
        )}

        <div className="mb-3 flex justify-end">
          <a
            href={buildGoogleMapsPlaceUrl(lokasi)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[13px] font-bold text-[var(--teal)] hover:underline"
          >
            <span>Lihat lokasi di Google Maps</span>
            <ExternalLink className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
          </a>
        </div>

        {/* Tombol Favorit & Bagikan */}
        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            onClick={() => onToggleFavorite(lokasi.id)}
            aria-pressed={isFavorite}
            className={`unj-btn min-h-[44px] px-3 rounded-2xl text-[13px] font-bold flex items-center justify-center gap-2 ${
              isFavorite
                ? 'bg-[var(--merah)] text-[var(--text-on-merah)]'
                : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Heart
              className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`}
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <span>{isFavorite ? 'Tersimpan di Favorit' : 'Favoritkan'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="unj-btn min-h-[44px] px-3 rounded-2xl bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[13px] font-bold flex items-center justify-center gap-2"
          >
            {shareStatus ? (
              <Check className="w-5 h-5 text-[var(--text-hijau)]" strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <Share2 className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
            )}
            <span>{shareStatus ? 'Tersalin' : 'Bagikan'}</span>
          </button>
        </div>

        {shareStatus && (
          <p role="status" className="text-[13px] font-bold text-[var(--text-hijau)] mb-3 text-center">
            {shareStatus}
          </p>
        )}

        {/* Informasi dasar */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 mb-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-start gap-2.5 text-sm">
            <Info
              className="w-5 h-5 mt-0.5 text-[var(--teal)] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <div>
              <div className="text-[13px] font-bold text-[var(--text-secondary)]">Deskripsi</div>
              <div className="text-[var(--text-primary)]">{lokasi.deskripsi ?? 'Belum ada info'}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <Clock
              className="w-5 h-5 mt-0.5 text-[var(--teal)] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <div>
              <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                Jam Operasional
              </div>
              <div className="text-[var(--text-primary)]">
                {lokasi.jamOperasional ?? 'Belum ada info'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <Compass
              className="w-5 h-5 mt-0.5 text-[var(--teal)] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <div>
              <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                Fasilitas Umum
              </div>
              <div className="text-[var(--text-primary)]">
                {lokasi.fasilitas.length > 0 ? lokasi.fasilitas.join(', ') : 'Belum ada info'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-sm">
            <MapPin
              className="w-5 h-5 mt-0.5 text-[var(--teal)] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            <div>
              <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                Koordinat Peta Nyata
              </div>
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
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Info Fasilitas
            </h3>
            <span className="text-[13px] font-bold text-[var(--text-secondary)] tabular-nums">
              {lokasi.bubbleNotes.length} catatan
            </span>
          </div>

          {lokasi.bubbleNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-center space-y-3">
              <div className="flex justify-center">
                <CompanionAvatar
                  companion={companion}
                  outfit={outfit}
                  hairVariant={hairVariant}
                  expression="bingung"
                  size={68}
                  alt="Pendamping terlihat bingung"
                />
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
                Belum ada info fasilitas di sini. Kamu tahu infonya? Kirim lewat Koma-san!
              </p>
              <button
                type="button"
                onClick={() => onSuggestFacilityInfo(lokasi, 'saran')}
                className="unj-btn-primary min-h-[44px] px-5 rounded-full bg-[var(--kuning)] text-[var(--text-on-kuning)] text-[13px] font-bold inline-flex items-center gap-1.5"
              >
                <KomaSanMailboxIcon className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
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
                    className={`min-h-[38px] px-4 rounded-full border text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                      noteCategoryFilter === 'semua'
                        ? 'border-transparent bg-[var(--teal)] text-[var(--text-on-teal)] shadow-[var(--shadow-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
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
                        className={`min-h-[38px] px-4 rounded-full border text-[13px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                          active
                            ? `border-transparent shadow-[var(--shadow-soft)] ${meta.badgeBgClass}`
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3.5">
                {floorGroups.map((group) => (
                  <div key={group.floorLabel} className="space-y-2">
                    <div className="text-[13px] font-bold text-[var(--text-secondary)] px-1">
                      {group.floorLabel}
                    </div>
                    <div className="space-y-2">
                      {group.notes.map((note) => {
                        const meta = BUBBLE_CATEGORY_META[note.kategori];
                        const Icon = meta.icon;
                        const popDelay = Math.min(staggerCounter * 0.05, 0.3);
                        staggerCounter += 1;
                        return (
                          <motion.div
                            key={note.id}
                            initial={{ opacity: 0, scale: 0.94, y: 6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{
                              type: 'spring',
                              stiffness: 380,
                              damping: 26,
                              delay: popDelay,
                            }}
                            className="unj-card rounded-2xl bg-[var(--bg-canvas)] p-3.5 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-[var(--border-subtle)] text-[13px] font-bold ${meta.badgeBgClass}`}
                              >
                                <Icon className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                                <span>{meta.label}</span>
                              </span>

                              <span className="inline-flex items-center gap-1 text-[13px] font-bold">
                                {note.diverifikasi ? (
                                  <>
                                    <CheckCircle2
                                      className="w-4 h-4 text-[var(--text-hijau)]"
                                      strokeWidth={2.25}
                                      aria-hidden="true"
                                    />
                                    <span className="text-[var(--text-hijau)]">Diverifikasi</span>
                                  </>
                                ) : (
                                  <>
                                    <HelpCircle
                                      className="w-4 h-4 text-[var(--text-secondary)]"
                                      strokeWidth={2.25}
                                      aria-hidden="true"
                                    />
                                    <span className="text-[var(--text-secondary)]">
                                      Belum diverifikasi
                                    </span>
                                  </>
                                )}
                              </span>
                            </div>

                            <p className="font-display text-lg font-bold text-[var(--text-primary)] leading-snug">
                              {note.teks}
                            </p>

                            {note.sumber === 'tim' && !note.diverifikasi && (
                              <p className="text-[13px] font-bold text-[var(--text-merah)]">
                                Info dari tim, belum dicek per tower
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[13px] text-[var(--text-secondary)]">
                              <span>
                                {formatFloorLabel(note.lantai)} · diperbarui{' '}
                                {formatRelativeTimeId(note.updatedAt)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onReportWrongNote(lokasi, note)}
                                className="inline-flex items-center gap-1 font-bold text-[var(--teal)] underline underline-offset-2 min-h-[34px]"
                              >
                                <AlertCircle className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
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
          className="unj-btn-primary w-full min-h-[48px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-sm font-bold flex items-center justify-center gap-2"
        >
          <Navigation className="w-5 h-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span>Antar Aku ke Sini</span>
        </button>
      </motion.div>
    </div>
  );
}
