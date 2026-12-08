import { useEffect, useRef, useState } from 'react';
import { Check, Download, Palette, Scissors, Shirt, Smile } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  HairVariantId,
  OutfitId,
  UserProfile,
} from '../../types';
import {
  CompanionAvatar,
  exportSvgElementToPngDataUrl,
  type AvatarExpression,
  type AvatarPose,
} from './CompanionAvatar';
import {
  AVATAR_ACCENTS,
  COMPANIONS,
  HAIR_VARIANTS,
  OUTFITS,
  getAvatarAccentMeta,
} from './constants';
import { ALMET_PRESETS, getAlmetPresetMeta } from './registry';

interface CharacterViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
}

type StudioTabId = 'ekspresi' | 'rambut' | 'pakaian' | 'gaya';

const STUDIO_TABS: { id: StudioTabId; label: string; icon: typeof Smile }[] = [
  { id: 'ekspresi', label: 'Ekspresi', icon: Smile },
  { id: 'rambut', label: 'Rambut', icon: Scissors },
  { id: 'pakaian', label: 'Pakaian', icon: Shirt },
  { id: 'gaya', label: 'Pose & Latar', icon: Palette },
];

const EXPRESSIONS: { id: AvatarExpression; label: string; quote: string }[] = [
  { id: 'ceria', label: 'Ceria', quote: 'Pilih gaya rambut, ekspresi, dan almet favoritmu ya!' },
  { id: 'nangis', label: 'Nangis', quote: 'Huhuhu... capek habis muter kampus? Istirahat dulu yuk.' },
  { id: 'datar', label: 'Datar', quote: 'Hmm, lagi mode fokus cari kelas terdekat nih...' },
  { id: 'marah', label: 'Marah', quote: 'Awas salah belok lagi! Cek rute di peta dulu ya!' },
  { id: 'semangat', label: 'Semangat', quote: 'Siap nemenin keliling Kampus A hari ini!' },
  { id: 'bingung', label: 'Penasaran', quote: 'Hmm, gedung mana lagi yang mau dicek?' },
];

const POSES: { id: AvatarPose; label: string }[] = [
  { id: 'diam', label: 'Diam' },
  { id: 'sapa', label: 'Sapa' },
  { id: 'jalan', label: 'Jalan' },
  { id: 'lompat', label: 'Lompat' },
  { id: 'sorak', label: 'Sorak' },
  { id: 'baca', label: 'Baca' },
];

const STUDIO_ROOM_BACKDROP =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_3.45.48_PM_c1de4e26.jpeg';

export function CharacterView({ profile, onUpdateProfile }: CharacterViewProps) {
  const [studioTab, setStudioTab] = useState<StudioTabId>('ekspresi');
  const [pose, setPose] = useState<AvatarPose>('sapa');
  const [walkPhase, setWalkPhase] = useState(0);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);

  const activeMeta = COMPANIONS[profile.companion];
  const activeHairVariant: HairVariantId = profile.hairVariant ?? 1;
  const activeHairVariants = HAIR_VARIANTS[profile.companion];
  const activeHairMeta =
    activeHairVariants.find((v) => v.id === activeHairVariant) ?? activeHairVariants[0];
  const activeExpressionId: AvatarExpression = profile.expression ?? 'ceria';
  const expressionIndex = Math.max(
    0,
    EXPRESSIONS.findIndex((e) => e.id === activeExpressionId),
  );
  const activeExpression = EXPRESSIONS[expressionIndex] ?? EXPRESSIONS[0];
  const activeOutfit = OUTFITS.find((o) => o.id === profile.outfit);
  const activeAccent = getAvatarAccentMeta(profile.accentColor);
  const activeAlmetPreset = getAlmetPresetMeta(profile.almetPreset);
  const activeAlmetOpenMode: AlmetOpenMode = profile.almetOpenMode ?? 'ditutup';

  useEffect(() => {
    if (pose !== 'jalan') return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setWalkPhase(((now - start) % 600) / 600);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pose]);

  useEffect(() => {
    if (!savedToast) return;
    const timer = window.setTimeout(() => setSavedToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [savedToast]);

  const handleSelectExpression = (expression: AvatarExpression) => {
    onUpdateProfile({
      ...profile,
      expression,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCycleExpression = () => {
    const nextIdx = (expressionIndex + 1) % EXPRESSIONS.length;
    handleSelectExpression(EXPRESSIONS[nextIdx].id);
  };

  const handleSelectHairVariant = (hairVariant: HairVariantId) => {
    onUpdateProfile({
      ...profile,
      hairVariant,
      updatedAt: new Date().toISOString(),
    });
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

  const handleSelectAlmetPreset = (almetPreset: AlmetPresetId) => {
    onUpdateProfile({
      ...profile,
      outfit: 'almamater',
      almetPreset,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectAlmetOpenMode = (almetOpenMode: AlmetOpenMode) => {
    onUpdateProfile({
      ...profile,
      outfit: 'almamater',
      almetOpenMode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleLanyard = () => {
    onUpdateProfile({
      ...profile,
      hasLanyard: !profile.hasLanyard,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSave = () => {
    onUpdateProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
    });
    setSavedToast(
      `Tampilan ${activeMeta.nama} (${activeHairMeta.label} · ${activeOutfit?.shortNama ?? 'Almamater'}) tersimpan!`,
    );
  };

  const handleExportPng = async () => {
    const svg = previewRef.current?.querySelector('svg');
    if (!svg) return;
    setExportingPng(true);
    try {
      const dataUrl = await exportSvgElementToPngDataUrl(svg, 512);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `avatar-${profile.companion}-${profile.outfit}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setSavedToast('Ikon avatar PNG 512x512 berhasil diunduh!');
    } catch {
      setSavedToast('Gagal mengekspor ikon PNG.');
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Judul Ringkas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] leading-tight tracking-tight">
            Studio Karakter
          </h1>
          <p className="text-sm font-medium text-[var(--text-secondary)] mt-0.5">
            Sesuaikan ekspresi, gaya rambut, almamater, dan aksesori {activeMeta.nama}.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-soft)]">
          <span
            className="w-3 h-3 rounded-full border border-[var(--border-subtle)] shrink-0"
            style={{ backgroundColor: activeAccent.swatchHex }}
            aria-hidden="true"
          />
          <span>
            {activeMeta.nama} · {activeHairMeta.label} · {activeOutfit?.shortNama ?? 'Almamater'}
            {profile.outfit === 'almamater'
              ? ` (${activeAlmetPreset.label}, ${activeAlmetOpenMode})`
              : ''}
          </span>
        </div>
      </div>

      {/* Layout 2 Kolom sesuai referensi studio modern */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Kolom Kiri: Kartu Tabbed (Ekspresi | Rambut | Pakaian | Pose & Latar) */}
        <div className="lg:col-span-7 unj-card-lg rounded-[28px] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
          <div
            role="tablist"
            aria-label="Kategori kustomisasi karakter"
            className="grid grid-cols-2 sm:grid-cols-4 border-b border-[var(--border-subtle)] bg-[#FDF6DE] dark:bg-[var(--bg-surface-soft)]"
          >
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const isTabActive = studioTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isTabActive}
                  onClick={() => setStudioTab(tab.id)}
                  className={`min-h-[52px] px-3 py-2.5 text-[13px] sm:text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isTabActive
                      ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                      : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6 flex-1 space-y-6">
            <AnimatePresence mode="wait">
              {studioTab === 'ekspresi' && (
                <motion.div
                  key="tab-ekspresi"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-6"
                >
                  {/* Grid Kartu Ekspresi */}
                  <section aria-label="Pilih ekspresi" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Ekspresi {activeMeta.nama}
                      </h2>
                      <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                        {activeExpression.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {EXPRESSIONS.map((exp) => {
                        const selected = exp.id === activeExpression.id;
                        return (
                          <button
                            key={exp.id}
                            type="button"
                            onClick={() => handleSelectExpression(exp.id)}
                            aria-pressed={selected}
                            className={`relative rounded-2xl p-3 flex flex-col items-center gap-1.5 text-center border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[var(--sage)]/40 border-[var(--teal)] ring-2 ring-[var(--teal)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                                : 'bg-[var(--bg-surface-alt)] border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] flex items-center justify-center shadow-[var(--shadow-soft)]">
                                <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                              </span>
                            )}
                            <CompanionAvatar
                              companion={profile.companion}
                              outfit={profile.outfit}
                              hairVariant={activeHairVariant}
                              accentColor={profile.accentColor}
                              almetPreset={profile.almetPreset}
                              almetOpenMode={activeAlmetOpenMode}
                              hasLanyard={profile.hasLanyard}
                              expression={exp.id}
                              pose="diam"
                              showBackdrop={false}
                              size={74}
                            />
                            <span className="font-display text-[13px] font-bold">{exp.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Pemilih Pendamping Kampus dengan Ilustrasi Chibi Plush */}
                  <section
                    aria-label="Pilih pendamping"
                    className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]"
                  >
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Pilih Pendamping
                    </h2>
                    <div className="grid grid-cols-2 gap-3">
                      {(['uno', 'jeje'] as CompanionId[]).map((id) => {
                        const meta = COMPANIONS[id];
                        const active = profile.companion === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSelectCompanion(id)}
                            aria-pressed={active}
                            className={`relative rounded-2xl p-3 flex items-center gap-3 text-left border transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--sage)]/45 border-[var(--teal)] ring-2 ring-[var(--teal)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:bg-[var(--bg-surface-soft)]'
                            }`}
                          >
                            <div className="w-14 h-14 rounded-2xl bg-[#FFFDF8] border border-[var(--border-subtle)] overflow-hidden shrink-0 flex items-center justify-center">
                              <CompanionAvatar
                                companion={id}
                                outfit={profile.outfit}
                                hairVariant={id === profile.companion ? activeHairVariant : 1}
                                accentColor={profile.accentColor}
                                almetPreset={profile.almetPreset}
                                almetOpenMode={activeAlmetOpenMode}
                                hasLanyard={profile.hasLanyard}
                                expression="ceria"
                                pose="sapa"
                                showBackdrop={false}
                                size={52}
                                alt={`Ilustrasi ${meta.nama}`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold">{meta.nama}</div>
                              <div className="text-[12px] font-semibold text-[var(--text-secondary)] truncate">
                                {active ? 'Sedang menemani' : 'Pilih pendamping'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </motion.div>
              )}

              {studioTab === 'rambut' && (
                <motion.div
                  key="tab-rambut"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-5"
                >
                  <section aria-label="Pilih gaya rambut" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Opsi Rambut {activeMeta.nama}
                      </h2>
                      <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                        {activeHairMeta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {activeHairVariants.map((variant) => {
                        const selected = variant.id === activeHairVariant;
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => handleSelectHairVariant(variant.id)}
                            aria-pressed={selected}
                            className={`relative rounded-2xl p-3.5 flex flex-col items-center gap-2 text-center border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[var(--sage)]/40 border-[var(--teal)] ring-2 ring-[var(--teal)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                                : 'bg-[var(--bg-surface-alt)] border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]'
                            }`}
                          >
                            {selected && (
                              <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] flex items-center justify-center shadow-[var(--shadow-soft)]">
                                <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                              </span>
                            )}
                            <CompanionAvatar
                              companion={profile.companion}
                              outfit={profile.outfit}
                              hairVariant={variant.id}
                              accentColor={profile.accentColor}
                              almetPreset={profile.almetPreset}
                              almetOpenMode={activeAlmetOpenMode}
                              hasLanyard={profile.hasLanyard}
                              expression={activeExpression.id}
                              pose="diam"
                              showBackdrop={false}
                              size={82}
                            />
                            <div>
                              <div className="font-display text-[13px] font-bold">
                                {variant.label}
                              </div>
                              <div className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                                {variant.deskripsi}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </motion.div>
              )}

              {studioTab === 'gaya' && (
                <motion.div
                  key="tab-gaya"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-6"
                >
                  {/* Pose Pendamping */}
                  <section aria-label="Pilih pose" className="space-y-3">
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Pose {activeMeta.nama}
                    </h2>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                      role="group"
                      aria-label="Pilih pose"
                    >
                      {POSES.map((p) => {
                        const selected = p.id === pose;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPose(p.id)}
                            aria-pressed={selected}
                            className={`min-h-[46px] px-4 rounded-2xl text-[13px] font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[var(--kuning)] border-transparent text-[#0A331A] shadow-[var(--shadow-soft)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:bg-[var(--bg-surface-soft)]'
                            }`}
                          >
                            <span>{p.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Warna Latar Ikon */}
                  <section
                    aria-label="Pilih warna latar"
                    className="space-y-3 pt-3 border-t border-[var(--border-subtle)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Warna Latar Ikon
                      </h2>
                      <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                        {activeAccent.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {AVATAR_ACCENTS.map((swatch) => {
                        const selected = (profile.accentColor ?? 'teal') === swatch.id;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => handleSelectAccent(swatch.id)}
                            aria-label={`Pilih warna ${swatch.label}`}
                            aria-pressed={selected}
                            className={`relative w-12 h-12 rounded-full flex items-center justify-center shadow-[var(--shadow-soft)] border border-[var(--border-subtle)] transition-transform cursor-pointer ${
                              selected
                                ? 'ring-3 ring-[var(--kuning)] ring-offset-2 ring-offset-[var(--bg-surface)] scale-105'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.swatchHex }}
                          >
                            {selected && (
                              <Check
                                className={`w-5 h-5 stroke-[3] ${
                                  swatch.needsDarkCheck ? 'text-[#0A331A]' : 'text-[#FFFDF8]'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </motion.div>
              )}

              {studioTab === 'pakaian' && (
                <motion.div
                  key="tab-pakaian"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-5"
                >
                  {/* Pilihan Baju Utama */}
                  <section aria-label="Pilih gaya baju" className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Opsi Pakaian
                      </h2>
                      <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                        {activeOutfit?.deskripsi}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {OUTFITS.map((item) => {
                        const active = profile.outfit === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectOutfit(item.id)}
                            aria-pressed={active}
                            className={`relative rounded-2xl overflow-hidden flex flex-col justify-between text-center border transition-all cursor-pointer ${
                              active
                                ? 'border-[var(--teal)] ring-2 ring-[var(--teal)] shadow-[var(--shadow-card)]'
                                : 'border-[var(--border-subtle)] shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]'
                            }`}
                            style={{ backgroundColor: item.cardBgHex }}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] shadow-[var(--shadow-soft)] flex items-center justify-center"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                            )}

                            <div className="relative pt-4 pb-1 px-2 flex flex-col items-center justify-end min-h-[110px]">
                              <svg
                                viewBox="0 0 120 55"
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-11"
                              >
                                <path d="M0 34 Q35 16 70 30 T120 26 V55 H0 Z" fill={item.hillHex} />
                              </svg>
                              <div className="relative z-10">
                                <CompanionAvatar
                                  companion={profile.companion}
                                  outfit={item.id}
                                  hairVariant={activeHairVariant}
                                  accentColor={profile.accentColor}
                                  almetPreset={profile.almetPreset}
                                  almetOpenMode={activeAlmetOpenMode}
                                  hasLanyard={profile.hasLanyard}
                                  expression={active ? 'ceria' : 'senang'}
                                  pose={active ? 'sapa' : 'santai'}
                                  showBackdrop={false}
                                  size={78}
                                />
                              </div>
                            </div>

                            <div
                              className={`py-2 px-2 text-[13px] font-bold border-t border-[var(--border-subtle)] whitespace-nowrap truncate ${
                                active
                                  ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                              }`}
                            >
                              {item.shortNama}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Opsi Khusus Almamater & Lanyard KTM */}
                  <section
                    aria-label="Kustomisasi almamater dan aksesori"
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-4 shadow-[var(--shadow-soft)]"
                  >
                    <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Seragam Almamater &amp; KTM UNJ
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                          Warna Almet
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(Object.keys(ALMET_PRESETS) as AlmetPresetId[]).map((presetId) => {
                            const preset = ALMET_PRESETS[presetId];
                            const selected =
                              profile.outfit === 'almamater' &&
                              (profile.almetPreset ?? 'teal') === presetId;
                            return (
                              <button
                                key={presetId}
                                type="button"
                                onClick={() => handleSelectAlmetPreset(presetId)}
                                aria-pressed={selected}
                                className={`min-h-[40px] px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-2 border transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--kuning)] border-transparent text-[#0A331A] shadow-[var(--shadow-soft)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                                }`}
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-[var(--border-subtle)] shrink-0"
                                  style={{ backgroundColor: preset.swatchPrimary }}
                                  aria-hidden="true"
                                />
                                <span>{preset.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                          Model Pemakaian
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              { id: 'ditutup', label: 'Almet ditutup' },
                              { id: 'dibuka', label: 'Almet dibuka' },
                            ] as const
                          ).map((modeOpt) => {
                            const selected =
                              profile.outfit === 'almamater' && activeAlmetOpenMode === modeOpt.id;
                            return (
                              <button
                                key={modeOpt.id}
                                type="button"
                                onClick={() => handleSelectAlmetOpenMode(modeOpt.id)}
                                aria-pressed={selected}
                                className={`min-h-[40px] px-3.5 rounded-full text-[13px] font-bold border transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--teal)] border-transparent text-[var(--text-on-teal)] shadow-[var(--shadow-soft)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                                }`}
                              >
                                {modeOpt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[var(--text-primary)]">
                          Lanyard KTM UNJ
                        </div>
                        <div className="text-[13px] text-[var(--text-secondary)]">
                          Tambahkan tali kartu mahasiswa di leher karakter
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(profile.hasLanyard)}
                        onClick={handleToggleLanyard}
                        className={`min-h-[40px] px-4 rounded-full text-[13px] font-bold border transition-all cursor-pointer ${
                          profile.hasLanyard
                            ? 'bg-[var(--hijau)] border-transparent text-[var(--text-on-hijau)] shadow-[var(--shadow-soft)]'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        {profile.hasLanyard ? 'Dipakai' : 'Tidak dipakai'}
                      </button>
                    </div>
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Kolom Kanan: Panggung Ruangan Hangat + Tombol Simpan Kuning Emas */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="unj-card-lg relative flex-1 min-h-[420px] rounded-[28px] overflow-hidden bg-[#FAF7ED] dark:bg-[var(--bg-surface)] flex flex-col justify-between">
            {/* Area Panggung Ruangan Kampus */}
            <div className="relative flex-1 min-h-[340px] p-5 flex flex-col justify-between overflow-hidden">
              <img
                src={STUDIO_ROOM_BACKDROP}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center dark:opacity-40"
              />

              {/* Gelembung Dialog Karakter */}
              <div className="relative z-10 flex justify-start">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md px-4 py-2.5 max-w-xs shadow-[var(--shadow-soft)]">
                  <p className="text-[14px] font-semibold text-[var(--text-primary)] leading-snug">
                    “{activeExpression.quote}”
                  </p>
                </div>
              </div>

              {/* Avatar Interaktif Besar */}
              <div
                ref={previewRef}
                className="relative z-10 flex flex-col items-center justify-end pt-6 pb-1"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${profile.companion}-${activeHairVariant}-${profile.outfit}-${profile.almetPreset ?? 'teal'}-${activeAlmetOpenMode}-${profile.hasLanyard ? 'lanyard' : 'nolanyard'}-${profile.accentColor ?? 'teal'}-${activeExpression.id}-${pose}`}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.15 }}
                  >
                    <CompanionAvatar
                      companion={profile.companion}
                      outfit={profile.outfit}
                      hairVariant={activeHairVariant}
                      accentColor={profile.accentColor}
                      almetPreset={profile.almetPreset}
                      almetOpenMode={activeAlmetOpenMode}
                      hasLanyard={profile.hasLanyard}
                      expression={activeExpression.id}
                      pose={pose}
                      walkPhase={walkPhase}
                      showBackdrop={false}
                      interactive
                      onInteract={handleCycleExpression}
                      size={184}
                      alt={`Ketuk untuk menyapa ${activeMeta.nama}`}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Footer Aksi Simpan & Ekspor PNG */}
            <div className="relative z-10 p-4 bg-[var(--bg-surface-soft)]/95 backdrop-blur-sm border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleSave}
                className="unj-btn-primary min-h-[46px] px-4 rounded-full bg-[var(--kuning)] text-[#0A331A] font-display font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Simpan</span>
              </button>

              <button
                type="button"
                onClick={handleExportPng}
                disabled={exportingPng}
                className="unj-btn-primary min-h-[46px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] font-display font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Download className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
                <span>{exportingPng ? 'Menyiapkan...' : 'Ekspor PNG'}</span>
              </button>
            </div>
          </div>

          <AnimatePresence>
            {savedToast && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-[13px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)]"
              >
                {savedToast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
