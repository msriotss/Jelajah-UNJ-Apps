import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Building2, Clock, Coffee, Compass, Heart, Search, X } from 'lucide-react';
import type {
  AvatarAccentId,
  BubbleNoteKategori,
  CompanionId,
  Kategori,
  Lokasi,
  OutfitId,
} from '../../types';
import { ZONA_LABELS } from '../../lib/geo';
import { getHighlightParts, getTopSearchSuggestions, searchLocationsRanked } from '../../lib/search';
import { CompanionAvatar } from '../avatar/CompanionAvatar';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  locations: Lokasi[];
  companion: CompanionId;
  outfit: OutfitId;
  accentColor?: AvatarAccentId;
  kategoriFilter?: Kategori | 'semua';
  subKategoriFilter?: string | 'semua';
  noteKategoriFilter?: BubbleNoteKategori | 'semua';
  recentSearches: string[];
  favorites: Lokasi[];
  onSelectLokasi: (lokasi: Lokasi, savedTerm?: string) => void;
  onSelectRecentTerm: (term: string) => void;
  onOpenKomaSanSuggestion: () => void;
  onSubmitQuery?: (value: string) => void;
  placeholder?: string;
  submitLabel?: string;
  integratedSubmit?: boolean;
  showDropdown?: boolean;
}

const KATEGORI_GROUP_LABEL: Record<Kategori, string> = {
  gedung: 'Gedung & Fakultas',
  fnb: 'Kantin & Kafe',
  fasilitas: 'Fasilitas',
};

function GroupIcon({ kategori }: { kategori: Kategori }) {
  switch (kategori) {
    case 'gedung':
      return <Building2 className="w-4 h-4 text-[#2E5A44] dark:text-[#78C798] shrink-0" aria-hidden="true" />;
    case 'fnb':
      return <Coffee className="w-4 h-4 text-[#E09F3E] shrink-0" aria-hidden="true" />;
    case 'fasilitas':
      return <Compass className="w-4 h-4 text-[#3C8C74] shrink-0" aria-hidden="true" />;
  }
}

export function SearchBar({
  value,
  onChange,
  locations,
  companion,
  outfit,
  accentColor,
  kategoriFilter = 'semua',
  subKategoriFilter = 'semua',
  noteKategoriFilter = 'semua',
  recentSearches,
  favorites,
  onSelectLokasi,
  onSelectRecentTerm,
  onOpenKomaSanSuggestion,
  onSubmitQuery,
  placeholder = 'Cari gedung, fasilitas, atau lokasi...',
  submitLabel,
  integratedSubmit = false,
  showDropdown = true,
}: SearchBarProps) {
  const [debouncedQuery, setDebouncedQuery] = useState(value);
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(value);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const hasQuery = debouncedQuery.trim().length > 0;

  const groupedSuggestions = useMemo(() => {
    if (!hasQuery) {
      return { gedung: [], fnb: [], fasilitas: [] };
    }
    return getTopSearchSuggestions(
      locations,
      {
        query: debouncedQuery,
        kategori: kategoriFilter,
        subKategori: subKategoriFilter,
        noteKategori: noteKategoriFilter,
      },
      8,
    );
  }, [locations, debouncedQuery, kategoriFilter, subKategoriFilter, noteKategoriFilter, hasQuery]);

  const rankedAll = useMemo(() => {
    if (!hasQuery) {
      return [];
    }
    return searchLocationsRanked(locations, {
      query: debouncedQuery,
      kategori: kategoriFilter,
      subKategori: subKategoriFilter,
      noteKategori: noteKategoriFilter,
    });
  }, [locations, debouncedQuery, kategoriFilter, subKategoriFilter, noteKategoriFilter, hasQuery]);

  const totalSuggestions =
    groupedSuggestions.gedung.length +
    groupedSuggestions.fnb.length +
    groupedSuggestions.fasilitas.length;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      onSubmitQuery?.('');
      return;
    }

    const immediateRanked = searchLocationsRanked(locations, {
      query: trimmed,
      kategori: kategoriFilter,
      subKategori: subKategoriFilter,
      noteKategori: noteKategoriFilter,
    });

    if (immediateRanked.length > 0) {
      onSelectLokasi(immediateRanked[0].lokasi, trimmed);
      setFocused(false);
    } else {
      onSubmitQuery?.(trimmed);
    }
  };

  const handleClear = () => {
    onChange('');
    setDebouncedQuery('');
  };

  return (
    <div ref={containerRef} className="space-y-2.5 relative">
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2" role="search">
        <div
          className={`relative flex-1 flex items-center rounded-full border border-[var(--border-neutral)] bg-[var(--bg-surface)] shadow-[0_8px_24px_-8px_rgba(46,90,68,0.16)] focus-within:border-[#2E5A44] transition-colors ${
            integratedSubmit ? 'p-1.5 pl-4' : ''
          }`}
        >
          <Search
            className={`w-4 h-4 text-[var(--text-muted)] shrink-0 pointer-events-none ${
              integratedSubmit ? 'mr-2.5' : 'absolute left-4 top-1/2 -translate-y-1/2'
            }`}
            aria-hidden="true"
          />
          <input
            type="text"
            value={value}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              onChange(e.target.value);
              setFocused(true);
            }}
            placeholder={placeholder}
            aria-label="Cari lokasi kampus UNJ"
            className={`w-full bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none ${
              integratedSubmit
                ? 'min-h-[40px] pr-2'
                : 'min-h-[48px] pl-11 pr-10 py-2.5 rounded-full'
            }`}
          />
          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Hapus pencarian"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 ${
                integratedSubmit ? 'mr-1' : 'absolute right-1.5 top-1/2 -translate-y-1/2'
              }`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {integratedSubmit && (
            <button
              type="submit"
              aria-label="Cari lokasi"
              className="unj-btn min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#2E5A44] text-white flex items-center justify-center shrink-0 hover:bg-[#224634]"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {!integratedSubmit && submitLabel && (
          <button
            type="submit"
            className="unj-btn min-h-[48px] px-5 rounded-full bg-[#2E5A44] text-white text-sm font-bold whitespace-nowrap shrink-0 hover:bg-[#224634]"
          >
            {submitLabel}
          </button>
        )}
      </form>

      {/* Dropdown hasil pencarian */}
      <AnimatePresence>
        {showDropdown && focused && hasQuery && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            role="listbox"
            aria-label="Hasil pencarian lokasi"
            className="rounded-3xl unj-card bg-[var(--bg-surface)] p-3.5 space-y-3 z-30 relative"
          >
            {totalSuggestions === 0 ? (
              <div className="py-3 px-2 text-center space-y-2.5">
                <div className="flex justify-center">
                  <CompanionAvatar
                    companion={companion}
                    outfit={outfit}
                    accentColor={accentColor}
                    expression="bingung"
                    size={72}
                    alt="Pendamping terlihat bingung"
                  />
                </div>
                <p className="font-display text-base font-bold text-[var(--text-primary)]">
                  Belum ketemu. Coba kata lain ya
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFocused(false);
                    onOpenKomaSanSuggestion();
                  }}
                  className="unj-btn inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full bg-[#F7CA52] text-[#26221C] text-xs font-bold"
                >
                  Tempat ini belum ada? Kasih tahu Koma-san
                </button>
              </div>
            ) : (
              (['gedung', 'fnb', 'fasilitas'] as Kategori[]).map((kat) => {
                const items = groupedSuggestions[kat];
                if (items.length === 0) {
                  return null;
                }
                return (
                  <div key={kat} className="space-y-1">
                    <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {KATEGORI_GROUP_LABEL[kat]}
                    </div>
                    {items.map(({ lokasi }) => {
                      const parts = getHighlightParts(lokasi.nama, debouncedQuery);
                      return (
                        <button
                          key={lokasi.id}
                          type="button"
                          role="option"
                          onClick={() => {
                            onSelectLokasi(lokasi, value.trim());
                            setFocused(false);
                          }}
                          className="w-full min-h-[46px] px-3 py-2 rounded-2xl flex items-center gap-2.5 text-left hover:bg-[var(--bg-sage)]/55 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
                        >
                          <GroupIcon kategori={lokasi.kategori} />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                              {parts.map((part, idx) =>
                                part.matched ? (
                                  <mark
                                    key={idx}
                                    className="bg-[#FFF3D6] text-[#2E5A44] font-extrabold rounded px-0.5"
                                  >
                                    {part.text}
                                  </mark>
                                ) : (
                                  <span key={idx}>{part.text}</span>
                                ),
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              {ZONA_LABELS[lokasi.zona]}
                              {lokasi.subKategori ? ` · ${lokasi.subKategori}` : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
            {rankedAll.length > 8 && (
              <p className="text-center text-[11px] text-[var(--text-muted)] pt-1">
                Menampilkan 8 teratas dari {rankedAll.length} hasil
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chip Terakhir dicari & Favorit */}
      {(recentSearches.length > 0 || favorites.length > 0) && (
        <div className="space-y-2 pt-0.5">
          {favorites.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C34A42] dark:text-[#F7CA52] shrink-0 pr-1">
                <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Favorit:</span>
              </span>
              {favorites.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => onSelectLokasi(fav)}
                  className="unj-btn min-h-[34px] px-3 rounded-full bg-[#C34A42] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  {fav.nama}
                </button>
              ))}
            </div>
          )}

          {recentSearches.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)] shrink-0 pr-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Terakhir:</span>
              </span>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    onSelectRecentTerm(term);
                    setDebouncedQuery(term);
                    setFocused(true);
                  }}
                  className="unj-btn min-h-[34px] px-3 rounded-full bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap shrink-0"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
