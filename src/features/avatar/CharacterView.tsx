import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AvatarAccentId, CompanionId, OutfitId, UserProfile } from '../../types';
import { CompanionAvatar, type AvatarExpression, type AvatarPose } from './CompanionAvatar';
import { AVATAR_ACCENTS, COMPANIONS, OUTFITS, getAvatarAccentMeta } from './constants';

interface CharacterViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
}

const EXPRESSIONS: { id: AvatarExpression; label: string; quote: string }[] = [
  { id: 'kedip', label: 'Kedip', quote: 'Pilih gaya dan warna favoritmu ya!' },
  { id: 'semangat', label: 'Semangat', quote: 'Siap nemenin keliling kampus hari ini!' },
  { id: 'senang', label: 'Santai', quote: 'Ketuk aku kalau mau ganti ekspresi ya.' },
  { id: 'bingung', label: 'Penasaran', quote: 'Hmm, gedung mana lagi yang mau dicek?' },
  { id: 'ngantuk', label: 'Ngantuk', quote: 'Habis kelas pagi? Cari kopi di kantin yuk!' },
  { id: 'sedih', label: 'Sedih', quote: 'Lagi capek muter kampus? Aku temenin istirahat ya.' },
];

const POSES: { id: AvatarPose; label: string }[] = [
  { id: 'sapa', label: 'Sapa' },
  { id: 'santai', label: 'Santai' },
  { id: 'baca', label: 'Baca Buku' },
  { id: 'sorak', label: 'Sorak' },
];

export function CharacterView({ profile, onUpdateProfile }: CharacterViewProps) {
  const [expressionIndex, setExpressionIndex] = useState(0);
  const [pose, setPose] = useState<AvatarPose>('sapa');
  const [savedToast, setSavedToast] = useState(false);

  const activeMeta = COMPANIONS[profile.companion];
  const activeExpression = EXPRESSIONS[expressionIndex];
  const activeOutfit = OUTFITS.find((o) => o.id === profile.outfit);
  const activeAccent = getAvatarAccentMeta(profile.accentColor);

  useEffect(() => {
    if (!savedToast) return;
    const timer = window.setTimeout(() => setSavedToast(false), 2400);
    return () => window.clearTimeout(timer);
  }, [savedToast]);

  const handleCycleExpression = () => {
    setExpressionIndex((prev) => (prev + 1) % EXPRESSIONS.length);
  };

  const handleSelectCompanion = (companion: CompanionId) => {
    onUpdateProfile({
      ...profile,
      companion,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectOutfit = (outfit: OutfitId) => {
    onUpdateProfile({
      ...profile,
      outfit,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectAccent = (accentColor: AvatarAccentId) => {
    onUpdateProfile({
      ...profile,
      accentColor,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSave = () => {
    onUpdateProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
    });
    setSavedToast(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Wavy Sage "Sesuaikan Tampilanmu" */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="unj-card relative rounded-[30px] overflow-hidden bg-gradient-to-b from-[#FDF8E7] via-[#F4EED9] to-[#D6E6CF] dark:from-[#16281E] dark:via-[#15251C] dark:to-[#1F3A2B] p-5 sm:p-7"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 800 150"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-28 sm:h-32 opacity-90 dark:opacity-35"
        >
          <path d="M0 80 Q210 25 430 80 T800 58 V150 H0 Z" fill="#C7DEC0" />
          <path d="M0 108 Q280 65 560 112 T800 92 V150 H0 Z" fill="#B1CFA8" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] leading-tight">
                Sesuaikan Tampilanmu
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] mt-1">
                Pilih gaya, pose, dan warna favoritmu untuk {activeMeta.nama}!
              </p>
            </div>

            <div className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeAccent.swatchHex }}
                aria-hidden="true"
              />
              <span>
                {activeMeta.nama} · {activeOutfit?.nama ?? 'Kostum'} · {activeAccent.label}
              </span>
            </div>

            <p className="text-xs font-semibold text-[#2E5A44] dark:text-[#F7CA52]">
              “{activeExpression.quote}”
            </p>
          </div>

          {/* Chibi avatar interaktif: ketuk untuk sapa & ganti ekspresi */}
          <div className="shrink-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${profile.companion}-${profile.outfit}-${profile.accentColor ?? 'green'}-${activeExpression.id}-${pose}`}
                initial={{ opacity: 0, scale: 0.9, y: 5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                <CompanionAvatar
                  companion={profile.companion}
                  outfit={profile.outfit}
                  accentColor={profile.accentColor}
                  expression={activeExpression.id}
                  pose={pose}
                  showBackdrop={false}
                  interactive
                  onInteract={handleCycleExpression}
                  size={132}
                  alt={`Ketuk untuk menyapa dan ubah ekspresi ${activeMeta.nama}`}
                  className="sm:w-[148px] sm:h-[148px] drop-shadow-sm"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Pilih Pendamping + Ekspresi + Pose */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="Pilih pendamping"
            className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              Pendamping Kampus
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {(['uno', 'jeje'] as CompanionId[]).map((id) => {
                const meta = COMPANIONS[id];
                const active = profile.companion === id;
                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSelectCompanion(id)}
                    aria-pressed={active}
                    className={`unj-btn relative rounded-3xl p-3.5 flex flex-col items-center text-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                      active
                        ? 'bg-[#FFF5D9] text-[#26221C] dark:bg-[#234735] dark:text-white ring-2 ring-[#2E5A44] dark:ring-[#F7CA52]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#2E5A44] dark:bg-[#F7CA52] text-white dark:text-[#26221C] flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                    <CompanionAvatar
                      companion={id}
                      outfit={profile.outfit}
                      accentColor={profile.accentColor}
                      expression={active ? 'kedip' : 'senang'}
                      pose={active ? 'sapa' : 'santai'}
                      size={70}
                    />
                    <div>
                      <div className="font-display text-base font-extrabold">{meta.nama}</div>
                      <div
                        className={`text-[11px] font-semibold ${
                          active
                            ? 'text-[#2E5A44] dark:text-[#F7CA52]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {active ? 'Sedang menemani' : 'Pilih'}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {activeMeta.karakter}
            </p>
          </section>

          <section
            aria-label="Pilih pose dan ekspresi pratinjau"
            className="unj-card rounded-3xl bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                  Pose {activeMeta.nama}
                </h2>
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Ketuk avatar di atas!
                </span>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih pose">
                {POSES.map((p) => {
                  const selected = p.id === pose;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setPose(p.id)}
                      aria-pressed={selected}
                      className={`unj-btn min-h-[38px] px-3.5 rounded-full text-xs font-bold ${
                        selected
                          ? 'bg-[#F7CA52] text-[#26221C]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {p.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-1 border-t border-[var(--border-neutral)]">
              <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                Ekspresi
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih ekspresi pratinjau">
                {EXPRESSIONS.map((exp, idx) => {
                  const selected = idx === expressionIndex;
                  return (
                    <motion.button
                      key={exp.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setExpressionIndex(idx)}
                      aria-pressed={selected}
                      className={`unj-btn min-h-[38px] px-3.5 rounded-full text-xs font-bold ${
                        selected
                          ? 'bg-[#2E5A44] text-white'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {exp.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Pilih Gaya Baju (4 Kartu Potret) + Pilih Warna (5 Swatch) + Simpan */}
        <div className="lg:col-span-7 unj-card rounded-[30px] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          <section aria-label="Pilih gaya baju" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
                Pilih Gaya Baju
              </h2>
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {activeOutfit?.deskripsi}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {OUTFITS.map((item) => {
                const active = profile.outfit === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleSelectOutfit(item.id)}
                    aria-pressed={active}
                    className={`relative rounded-3xl overflow-hidden flex flex-col justify-between text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                      active
                        ? 'ring-2 ring-[#2E5A44] dark:ring-[#F7CA52] shadow-md'
                        : 'border border-[var(--border-neutral)] hover:border-[var(--border-soft)]'
                    }`}
                    style={{
                      background: `linear-gradient(180deg, ${item.skyTop} 0%, ${item.skyBottom} 100%)`,
                    }}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full bg-[#2E5A44] text-white flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}

                    <div className="relative pt-4 pb-1 px-2 flex flex-col items-center justify-end min-h-[124px]">
                      <svg
                        viewBox="0 0 120 70"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-16 opacity-85"
                      >
                        <path d="M0 44 Q32 22 68 40 T120 34 V70 H0 Z" fill={item.hillColor} />
                        <rect x="44" y="24" width="32" height="22" rx="3" fill="#FFFDF6" opacity="0.7" />
                      </svg>
                      <div className="relative z-10">
                        <CompanionAvatar
                          companion={profile.companion}
                          outfit={item.id}
                          accentColor={profile.accentColor}
                          expression={active ? 'semangat' : 'senang'}
                          pose={active ? 'sapa' : 'santai'}
                          showBackdrop={false}
                          size={86}
                        />
                      </div>
                    </div>

                    <div
                      className={`py-2 px-2 text-xs font-extrabold whitespace-nowrap truncate ${
                        active
                          ? 'bg-[#2E5A44] text-white'
                          : 'bg-[var(--bg-surface)]/92 text-[#26221C]'
                      }`}
                    >
                      {item.shortNama}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>

          <section aria-label="Pilih warna aksen" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
                Pilih Warna
              </h2>
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {activeAccent.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3.5">
              {AVATAR_ACCENTS.map((swatch) => {
                const selected = (profile.accentColor ?? 'green') === swatch.id;
                return (
                  <motion.button
                    key={swatch.id}
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => handleSelectAccent(swatch.id)}
                    aria-label={`Pilih warna ${swatch.label}`}
                    aria-pressed={selected}
                    className={`relative w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                      selected
                        ? 'border-[#26221C] dark:border-white ring-4 ring-[#2E5A44]/25 dark:ring-[#F7CA52]/30 shadow-md'
                        : 'border-black/10 dark:border-white/15'
                    }`}
                    style={{ backgroundColor: swatch.swatchHex }}
                  >
                    {selected && (
                      <Check
                        className={`w-5 h-5 stroke-[3] ${
                          swatch.id === 'cream' || swatch.id === 'gold' || swatch.id === 'sage'
                            ? 'text-[#26221C]'
                            : 'text-white'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </section>

          <div className="space-y-2.5 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={handleSave}
              className="unj-btn w-full min-h-[50px] px-6 rounded-full bg-[#2E5A44] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#224634]"
            >
              <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
              <span>Simpan</span>
            </motion.button>

            <AnimatePresence>
              {savedToast && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="text-center text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52]"
                >
                  Tampilan {activeMeta.nama} ({activeOutfit?.shortNama} · {activeAccent.label})
                  tersimpan!
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-canvas)]/75 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FFF3D6] text-[#2E5A44] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-bold text-[var(--text-primary)]">
                  Aksesori &amp; Topi Kampus
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Topi wisuda, tas selempang, dan pose tambahan
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[var(--text-muted)] whitespace-nowrap shrink-0">
              Segera hadir
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
