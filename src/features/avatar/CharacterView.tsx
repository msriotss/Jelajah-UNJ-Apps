import { useEffect, useRef, useState } from 'react';
import { Check, Download, Shirt } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  OutfitId,
  UserProfile,
} from '../../types';
import {
  CompanionAvatar,
  exportSvgElementToPngDataUrl,
  type AvatarExpression,
  type AvatarPose,
} from './CompanionAvatar';
import { AVATAR_ACCENTS, COMPANIONS, OUTFITS, getAvatarAccentMeta } from './constants';
import { ALMET_PRESETS, getAlmetPresetMeta } from './registry';

interface CharacterViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
}

const EXPRESSIONS: { id: AvatarExpression; label: string; quote: string }[] = [
  { id: 'kedip', label: 'Kedip', quote: 'Pilih gaya almet dan warna favoritmu ya!' },
  { id: 'semangat', label: 'Semangat', quote: 'Siap nemenin keliling kampus hari ini!' },
  { id: 'senang', label: 'Santai', quote: 'Ketuk aku kalau mau ganti ekspresi ya.' },
  { id: 'bingung', label: 'Penasaran', quote: 'Hmm, gedung mana lagi yang mau dicek?' },
  { id: 'ngantuk', label: 'Ngantuk', quote: 'Habis kelas pagi? Cari kopi di kantin yuk!' },
  { id: 'sedih', label: 'Sedih', quote: 'Lagi capek muter kampus? Aku temenin istirahat ya.' },
];

const POSES: { id: AvatarPose; label: string }[] = [
  { id: 'diam', label: 'Diam' },
  { id: 'sapa', label: 'Sapa' },
  { id: 'jalan', label: 'Jalan' },
  { id: 'lompat', label: 'Lompat' },
  { id: 'sorak', label: 'Sorak' },
  { id: 'baca', label: 'Baca' },
];

export function CharacterView({ profile, onUpdateProfile }: CharacterViewProps) {
  const [expressionIndex, setExpressionIndex] = useState(0);
  const [pose, setPose] = useState<AvatarPose>('sapa');
  const [walkPhase, setWalkPhase] = useState(0);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);

  const activeMeta = COMPANIONS[profile.companion];
  const activeExpression = EXPRESSIONS[expressionIndex];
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
      `Tampilan ${activeMeta.nama} (${activeOutfit?.shortNama ?? 'Almamater'} · ${activeAccent.label}) tersimpan!`,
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
    <div className="space-y-6">
      {/* Header Preview Kartu Stiker Datar */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="unj-card-lg hero-stitched relative rounded-[24px] overflow-hidden bg-[var(--bg-surface)] p-5 sm:p-7"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 800 130"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 opacity-90 dark:opacity-55"
        >
          <path d="M0 72 Q220 26 440 72 T800 54 V130 H0 Z" fill="var(--taman)" />
          <path
            d="M0 72 Q220 26 440 72 T800 54"
            fill="none"
            stroke="var(--border-card)"
            strokeWidth="2.5"
          />
        </svg>

        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
            <div>
              <h1 className="hand-drawn-wobble font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
                Studio Karakter
              </h1>
              <p className="text-sm font-semibold text-[var(--text-secondary)] mt-1">
                Atur seragam almet, aksesori, pose, dan ekspresi {activeMeta.nama}.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl border-2 border-[var(--border-card)] bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-primary)]">
              <span
                className="w-3 h-3 rounded-full border border-[var(--border-card)] shrink-0"
                style={{ backgroundColor: activeAccent.swatchHex }}
                aria-hidden="true"
              />
              <span>
                {activeMeta.nama} · {activeOutfit?.shortNama ?? 'Almamater'}
                {profile.outfit === 'almamater'
                  ? ` (${activeAlmetPreset.label}, ${activeAlmetOpenMode})`
                  : ''}
              </span>
            </div>

            <div className="rounded-2xl border-2 border-[var(--border-card)] bg-[var(--bg-canvas)] px-3.5 py-2 inline-block max-w-md -rotate-[0.6deg]">
              <p className="font-hand text-base text-[var(--text-primary)]">
                “{activeExpression.quote}”
              </p>
            </div>
          </div>

          <div ref={previewRef} className="shrink-0 flex flex-col items-center gap-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${profile.companion}-${profile.outfit}-${profile.almetPreset ?? 'teal'}-${activeAlmetOpenMode}-${profile.hasLanyard ? 'lanyard' : 'nolanyard'}-${profile.accentColor ?? 'teal'}-${activeExpression.id}-${pose}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.15 }}
              >
                <CompanionAvatar
                  companion={profile.companion}
                  outfit={profile.outfit}
                  accentColor={profile.accentColor}
                  almetPreset={profile.almetPreset}
                  almetOpenMode={activeAlmetOpenMode}
                  hasLanyard={profile.hasLanyard}
                  expression={activeExpression.id}
                  pose={pose}
                  walkPhase={walkPhase}
                  showBackdrop
                  interactive
                  handDrawn
                  onInteract={handleCycleExpression}
                  size={140}
                  alt={`Ketuk untuk menyapa ${activeMeta.nama}`}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Pendamping + Pose + Ekspresi */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="Pilih pendamping"
            className="unj-card rounded-[24px] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Pendamping Kampus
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
                    className={`unj-btn relative rounded-2xl p-3.5 flex flex-col items-center text-center gap-2 ${
                      active
                        ? 'bg-[var(--bg-surface-soft)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full border-2 border-[var(--border-card)] bg-[var(--kuning)] text-[#0B3B3E] flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                    <CompanionAvatar
                      companion={id}
                      outfit={profile.outfit}
                      accentColor={profile.accentColor}
                      almetPreset={profile.almetPreset}
                      almetOpenMode={activeAlmetOpenMode}
                      hasLanyard={profile.hasLanyard}
                      expression={active ? 'kedip' : 'senang'}
                      pose={active ? 'sapa' : 'santai'}
                      size={68}
                    />
                    <div>
                      <div className="font-display text-base font-bold">{meta.nama}</div>
                      <div className="text-[13px] font-semibold text-[var(--text-secondary)]">
                        {active ? 'Sedang menemani' : 'Pilih'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {activeMeta.karakter}
            </p>
          </section>

          <section
            aria-label="Pilih pose dan ekspresi"
            className="unj-card rounded-[24px] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Pose {activeMeta.nama}
                </h2>
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                  Ketuk avatar di atas
                </span>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih pose">
                {POSES.map((p) => {
                  const selected = p.id === pose;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPose(p.id)}
                      aria-pressed={selected}
                      className={`unj-btn min-h-[40px] px-3.5 rounded-xl text-[13px] font-bold ${
                        selected
                          ? 'bg-[var(--kuning)] text-[#0B3B3E]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t-2 border-[var(--border-muted)]">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Ekspresi
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih ekspresi">
                {EXPRESSIONS.map((exp, idx) => {
                  const selected = idx === expressionIndex;
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => setExpressionIndex(idx)}
                      aria-pressed={selected}
                      className={`unj-btn min-h-[40px] px-3.5 rounded-xl text-[13px] font-bold ${
                        selected
                          ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {exp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Gaya Baju + Kustomisasi Almet + Warna + Simpan & Ekspor PNG */}
        <div className="lg:col-span-7 unj-card rounded-[24px] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          <section aria-label="Pilih gaya baju" className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)]">
                Pilih Gaya Baju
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
                    className={`unj-btn relative rounded-2xl overflow-hidden flex flex-col justify-between text-center ${
                      active ? 'ring-2 ring-[var(--kuning)]' : ''
                    }`}
                    style={{ backgroundColor: item.cardBgHex }}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full border-2 border-[var(--border-card)] bg-[var(--kuning)] text-[#0B3B3E] flex items-center justify-center"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}

                    <div className="relative pt-4 pb-1 px-2 flex flex-col items-center justify-end min-h-[118px]">
                      <svg
                        viewBox="0 0 120 55"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-12"
                      >
                        <path d="M0 34 Q35 16 70 30 T120 26 V55 H0 Z" fill={item.hillHex} />
                      </svg>
                      <div className="relative z-10">
                        <CompanionAvatar
                          companion={profile.companion}
                          outfit={item.id}
                          accentColor={profile.accentColor}
                          almetPreset={profile.almetPreset}
                          almetOpenMode={activeAlmetOpenMode}
                          hasLanyard={profile.hasLanyard}
                          expression={active ? 'semangat' : 'senang'}
                          pose={active ? 'sapa' : 'santai'}
                          showBackdrop={false}
                          size={82}
                        />
                      </div>
                    </div>

                    <div
                      className={`py-2 px-2 text-[13px] font-bold border-t-2 border-[var(--border-card)] whitespace-nowrap truncate ${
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
            className="rounded-2xl border-2 border-[var(--border-card)] bg-[var(--bg-canvas)] p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shirt className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Seragam Almamater &amp; KTM
                </h2>
              </div>
              {profile.outfit !== 'almamater' && (
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                  Pilih varian di bawah untuk memakai Almamater
                </span>
              )}
            </div>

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
                        className={`unj-btn min-h-[40px] px-3 rounded-xl text-[13px] font-bold inline-flex items-center gap-2 ${
                          selected
                            ? 'bg-[var(--kuning)] text-[#0B3B3E]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border-2 border-[var(--border-card)] shrink-0"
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
                        className={`unj-btn min-h-[40px] px-3 rounded-xl text-[13px] font-bold ${
                          selected
                            ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t-2 border-[var(--border-muted)] flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Lanyard KTM UNJ</div>
                <div className="text-[13px] text-[var(--text-secondary)]">
                  Tambahkan tali kartu mahasiswa di leher karakter
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(profile.hasLanyard)}
                onClick={handleToggleLanyard}
                className={`unj-btn min-h-[40px] px-4 rounded-xl text-[13px] font-bold ${
                  profile.hasLanyard
                    ? 'bg-[var(--hijau)] text-[var(--text-on-hijau)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {profile.hasLanyard ? 'Dipakai' : 'Tidak dipakai'}
              </button>
            </div>
          </section>

          {/* Pilih Warna Latar */}
          <section aria-label="Pilih warna latar" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)]">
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
                    className={`unj-btn relative w-12 h-12 rounded-full flex items-center justify-center ${
                      selected ? 'ring-3 ring-[var(--kuning)]' : ''
                    }`}
                    style={{ backgroundColor: swatch.swatchHex }}
                  >
                    {selected && (
                      <Check
                        className={`w-5 h-5 stroke-[3] ${
                          swatch.needsDarkCheck ? 'text-[#0B3B3E]' : 'text-[#FFFDF5]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="unj-btn-primary w-full min-h-[48px] px-5 rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              <span>Simpan Tampilan</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={exportingPng}
              className="unj-btn-primary w-full min-h-[48px] px-5 rounded-2xl bg-[var(--kuning)] text-[#0B3B3E] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Download className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
              <span>{exportingPng ? 'Menyiapkan...' : 'Ekspor Ikon PNG'}</span>
            </button>
          </div>

          <AnimatePresence>
            {savedToast && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-xl border-2 border-[var(--border-card)] bg-[var(--bg-canvas)] px-4 py-2.5 text-center text-[13px] font-bold text-[var(--text-primary)]"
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
