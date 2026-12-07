import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { CompanionId, OutfitId, UserProfile } from '../../types';
import { CompanionAvatar, type AvatarExpression, type AvatarPose } from '../avatar/CompanionAvatar';
import { COMPANIONS, OUTFITS } from '../avatar/constants';

interface OnboardingFlowProps {
  initialProfile: UserProfile;
  onComplete: (profile: UserProfile) => void;
}

const LANDING_FEATURES = [
  {
    num: '01.',
    title: 'Peta Kampus A Interaktif',
    desc: 'Pindah mulus antara Peta Ilustrasi dan Peta Nyata lengkap dengan rute pejalan kaki.',
  },
  {
    num: '02.',
    title: 'Bubble Notes Fasilitas',
    desc: 'Cek letak musala, toilet, lift, dan info ruang di tiap gedung sebelum melangkah.',
  },
  {
    num: '03.',
    title: 'Kotak Saran Koma-san',
    desc: 'Kirim koreksi lokasi atau tambah catatan fasilitas kampus secara anonim.',
  },
];

export function OnboardingFlow({ initialProfile, onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [companion, setCompanion] = useState<CompanionId>(initialProfile.companion);
  const [outfit, setOutfit] = useState<OutfitId>(initialProfile.outfit);
  const [landingBuddy, setLandingBuddy] = useState<CompanionId>('uno');
  const [unoTap, setUnoTap] = useState(0);
  const [jejeTap, setJejeTap] = useState(0);

  const selectedCompanion = COMPANIONS[companion];

  const handleFinish = () => {
    onComplete({
      onboardingDone: true,
      companion,
      outfit,
      accentColor: initialProfile.accentColor ?? 'green',
      updatedAt: new Date().toISOString(),
    });
  };

  const unoPose: AvatarPose = unoTap % 2 === 1 ? 'sorak' : 'sapa';
  const unoExp: AvatarExpression = unoTap % 2 === 1 ? 'semangat' : 'kedip';
  const jejePose: AvatarPose = jejeTap % 2 === 1 ? 'sapa' : 'baca';
  const jejeExp: AvatarExpression = jejeTap % 2 === 1 ? 'kedip' : 'senang';

  const activeBuddyQuote =
    landingBuddy === 'uno'
      ? unoTap > 0
        ? 'Uno: “Yuk jelajah gedung & jalan pintas Kampus A bareng aku!”'
        : 'Uno: “Ketuk aku atau Jeje buat lihat sapaan kami!”'
      : jejeTap > 0
        ? 'Jeje: “Aku sudah tandai gedung populer dan kantin buat kamu!”'
        : 'Jeje: “Siap nemenin keliling Kampus A Rawamangun!”';

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-0 sm:p-6 lg:p-10">
      <div
        className={`w-full min-h-screen sm:min-h-0 flex flex-col justify-between p-5 sm:p-8 bg-[var(--bg-surface)] sm:rounded-[34px] sm:border sm:border-[var(--border-neutral)] sm:shadow-xl transition-all ${
          step === 1 ? 'max-w-5xl' : 'max-w-[560px]'
        }`}
      >
        {/* Header Bar */}
        <header className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-neutral)]">
          <div>
            <span className="font-display text-lg font-extrabold text-[#2E5A44] dark:text-[#F7CA52] block leading-tight">
              Jelajah UNJ
            </span>
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
              Panduan Kampus A · Rawamangun
            </span>
          </div>

          <div className="flex items-center gap-2" role="group" aria-label={`Langkah ${step} dari 3`}>
            {[1, 2, 3].map((dot) => (
              <motion.span
                key={dot}
                layout
                aria-label={`Langkah ${dot}${step === dot ? ' (aktif)' : ''}`}
                className={`h-2.5 rounded-full transition-colors ${
                  step === dot
                    ? 'w-7 bg-[#F7CA52]'
                    : dot < step
                      ? 'w-2.5 bg-[#2E5A44]'
                      : 'w-2.5 bg-[var(--bg-sage)]'
                }`}
              />
            ))}
          </div>
        </header>

        {/* Konten Utama */}
        <div className="my-6 flex-1 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {step === 1 && (
                <div className="space-y-8">
                  {/* Hero Split Landing Page Responsif (Mobile stack, Desktop 12-kolom) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                    {/* Kolom Kiri: Copy Editorial & Aksi Utama */}
                    <div className="lg:col-span-6 flex flex-col justify-center space-y-5 text-left">
                      <p className="text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52]">
                        Universitas Negeri Jakarta · Kampus A
                      </p>

                      <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[var(--text-primary)] leading-[1.08] [text-wrap:balance]">
                        Kenali Kampus, Temukan Arah.
                      </h1>

                      <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-xl">
                        Cari gedung, fakultas, kantin, dan info fasilitas di dalam gedung jadi lebih
                        seru bareng pendamping chibi Uno &amp; Jeje.
                      </p>

                      {/* Gelembung Sapaan Interaktif */}
                      <div className="rounded-2xl border border-[var(--border-neutral)] bg-[var(--bg-canvas)] p-3.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {activeBuddyQuote}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="unj-btn min-h-[50px] px-6 rounded-full bg-[#2E5A44] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#224634]"
                        >
                          <span>Pilih Pendampingmu</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={handleFinish}
                          className="min-h-[44px] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-[#2E5A44] dark:hover:text-[#F7CA52] underline underline-offset-4 transition-colors"
                        >
                          Langsung ke Beranda
                        </button>
                      </div>
                    </div>

                    {/* Kolom Kanan: Panggung Interaktif Uno & Jeje tanpa gambar gedung */}
                    <div className="lg:col-span-6 relative rounded-[34px] overflow-hidden border border-[var(--border-neutral)] bg-gradient-to-b from-[#FDF8E7] via-[#F2EEDB] to-[#DCEBD5] dark:from-[#172B1F] dark:via-[#16281E] dark:to-[#1F3A2A] min-h-[260px] sm:min-h-[320px] flex flex-col justify-end shadow-sm">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 600 260"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 w-full h-full opacity-90 dark:opacity-45"
                      >
                        <circle cx="515" cy="54" r="28" fill="#F7CA52" opacity="0.45" />
                        <path d="M0 160 Q140 108 310 152 T600 132 V260 H0 Z" fill="#CFE3C8" />
                        <path d="M0 198 Q185 156 390 194 T600 176 V260 H0 Z" fill="#B5D4AD" />
                      </svg>

                      <div className="relative z-10 p-5 sm:p-6 flex items-end justify-between gap-2">
                        <div className="flex items-end gap-2 sm:gap-3">
                          <CompanionAvatar
                            companion="uno"
                            outfit="almamater"
                            expression={unoExp}
                            pose={unoPose}
                            showBackdrop={false}
                            interactive
                            onInteract={() => {
                              setLandingBuddy('uno');
                              setUnoTap((n) => n + 1);
                            }}
                            size={118}
                            alt="Ketuk Uno untuk menyapa"
                            className="sm:w-[132px] sm:h-[132px] drop-shadow-sm"
                          />
                          <CompanionAvatar
                            companion="jeje"
                            outfit="kaus"
                            expression={jejeExp}
                            pose={jejePose}
                            showBackdrop={false}
                            interactive
                            onInteract={() => {
                              setLandingBuddy('jeje');
                              setJejeTap((n) => n + 1);
                            }}
                            size={114}
                            alt="Ketuk Jeje untuk menyapa"
                            className="sm:w-[128px] sm:h-[128px] drop-shadow-sm"
                          />
                        </div>

                        <span className="hidden sm:inline text-xs font-bold text-[#2E5A44] dark:text-[#F7CA52] pb-2 text-right">
                          Ketuk karakter untuk menyapa
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Strip Fitur Editorial (3 Kolom Bersih) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-[var(--border-neutral)]">
                    {LANDING_FEATURES.map((feat) => (
                      <div key={feat.num} className="space-y-1">
                        <div className="font-display text-sm font-extrabold text-[#2E5A44] dark:text-[#F7CA52]">
                          {feat.num} {feat.title}
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {feat.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h1 className="font-display text-2xl font-extrabold mb-1">
                      Pilih Pendampingmu
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Kamu bisa ganti pendamping kapan saja lewat tab Karakter.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {(['uno', 'jeje'] as CompanionId[]).map((id) => {
                      const meta = COMPANIONS[id];
                      const active = companion === id;
                      return (
                        <motion.button
                          key={id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setCompanion(id)}
                          aria-pressed={active}
                          className={`relative rounded-3xl p-4 text-center flex flex-col items-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                            active
                              ? 'unj-card bg-[#FFF5D9] dark:bg-[#234735] ring-2 ring-[#2E5A44] dark:ring-[#F7CA52]'
                              : 'border border-[var(--border-neutral)] bg-[var(--bg-canvas)] hover:border-[var(--border-soft)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              aria-hidden="true"
                              className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[#2E5A44] dark:bg-[#F7CA52] text-white dark:text-[#26221C] flex items-center justify-center"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                            </motion.span>
                          )}
                          <CompanionAvatar
                            companion={id}
                            outfit={outfit}
                            expression={active ? 'kedip' : 'senang'}
                            pose={active ? 'sapa' : 'santai'}
                            size={96}
                            className="mb-3"
                          />
                          <span className="font-display text-lg font-extrabold text-[var(--text-primary)]">
                            {meta.nama}
                          </span>
                          <span className="text-xs text-[var(--text-secondary)] mt-1 leading-snug">
                            {meta.karakter}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h1 className="font-display text-2xl font-extrabold mb-1">
                      Pilihan Baju {selectedCompanion.nama}
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Pilih satu dari 4 gaya baju awal untuk memulai perjalanan.
                    </p>
                  </div>

                  <motion.div
                    key={outfit}
                    initial={{ scale: 0.92 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                    className="flex justify-center py-2"
                  >
                    <CompanionAvatar
                      companion={companion}
                      outfit={outfit}
                      expression="semangat"
                      pose="sapa"
                      interactive
                      size={132}
                    />
                  </motion.div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {OUTFITS.map((item) => {
                      const active = outfit === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setOutfit(item.id)}
                          aria-pressed={active}
                          className={`unj-btn min-h-[60px] rounded-2xl p-3 text-left flex items-center gap-2.5 ${
                            active
                              ? 'bg-[#F7CA52] text-[#26221C]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full border-2 border-[#3D2B22] shrink-0"
                            style={{ backgroundColor: item.warnaUtama }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{item.nama}</div>
                            <div
                              className={`text-[11px] truncate ${
                                active ? 'text-[#26221C]/85' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {item.deskripsi}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-center text-xs font-semibold text-[var(--text-muted)]">
                    Kustomisasi warna &amp; pose lengkap ada di tab Karakter
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Tombol navigasi bawah (hanya ditampilkan pada langkah 2 dan 3 agar Step 1 tidak punya CTA ganda) */}
        {step > 1 && (
          <div className="pt-4 border-t border-[var(--border-neutral)] flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              className="unj-btn min-h-[48px] px-4 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali</span>
            </button>

            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="unj-btn flex-1 min-h-[48px] px-5 rounded-full bg-[#2E5A44] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#224634]"
              >
                <span>Lanjut</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="unj-btn flex-1 min-h-[48px] px-5 rounded-full bg-[#2E5A44] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#224634]"
              >
                <span>Mulai Jelajah!</span>
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
