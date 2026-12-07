import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { CompanionId, OutfitId, UserProfile } from '../../types';
import { HandDrawnFilter } from '../../components/HandDrawnFilter';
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
      accentColor: initialProfile.accentColor ?? 'teal',
      almetPreset: initialProfile.almetPreset ?? 'teal',
      almetOpenMode: initialProfile.almetOpenMode ?? 'dibuka',
      hasLanyard: initialProfile.hasLanyard ?? true,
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-0 sm:p-6 lg:p-10">
      <HandDrawnFilter />

      <div
        className={`w-full min-h-screen sm:min-h-0 flex flex-col justify-between p-5 sm:p-8 bg-[var(--bg-surface)] sm:rounded-[28px] sm:unj-card-lg transition-all ${
          step === 1 ? 'max-w-5xl' : 'max-w-[560px]'
        }`}
      >
        {/* Header Bar */}
        <header className="flex items-center justify-between gap-4 pb-4 border-b-2 border-[var(--border-card)]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/LOGO_UNJ_2026_fd74be3e.png"
              alt="Lambang Universitas Negeri Jakarta"
              width={40}
              height={40}
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <span className="font-display text-lg font-bold text-[var(--text-primary)] block leading-tight">
                Jelajah UNJ
              </span>
              <span className="text-[13px] font-semibold text-[var(--text-secondary)] block">
                Panduan Kampus A · Rawamangun
              </span>
            </div>
          </div>

          <div
            className="flex items-center gap-2"
            role="group"
            aria-label={`Langkah ${step} dari 3`}
          >
            {[1, 2, 3].map((dot) => (
              <motion.span
                key={dot}
                layout
                aria-label={`Langkah ${dot}${step === dot ? ' (aktif)' : ''}`}
                className={`h-3 rounded-full border-2 border-[var(--border-card)] transition-colors ${
                  step === dot
                    ? 'w-8 bg-[var(--kuning)]'
                    : dot < step
                      ? 'w-3 bg-[var(--teal)]'
                      : 'w-3 bg-[var(--bg-surface-soft)]'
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {step === 1 && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                    {/* Kolom Kiri: Copy & CTA */}
                    <div className="lg:col-span-6 flex flex-col justify-center space-y-4 text-left">
                      <p className="text-[13px] font-bold text-[var(--teal)]">
                        Universitas Negeri Jakarta · Kampus A
                      </p>

                      <h1 className="hand-drawn-wobble font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] leading-[1.1]">
                        Kenali Kampus, Temukan Arah.
                      </h1>

                      <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-xl">
                        Cari gedung, fakultas, kantin, dan info fasilitas di dalam gedung jadi
                        lebih mudah bareng pendamping Uno dan Jeje.
                      </p>

                      {/* Gelembung Sapaan Kertas Tulis Tangan */}
                      <div className="rounded-2xl unj-card bg-[var(--bg-canvas)] px-4 py-3">
                        <p className="font-hand text-lg text-[var(--text-primary)] -rotate-[0.6deg]">
                          {activeBuddyQuote}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="unj-btn-primary min-h-[48px] px-6 rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] font-bold text-sm inline-flex items-center justify-center gap-2"
                        >
                          <span>Pilih Pendampingmu</span>
                          <ArrowRight className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={handleFinish}
                          className="min-h-[44px] px-3 text-sm font-bold text-[var(--teal)] underline underline-offset-4"
                        >
                          Langsung ke Beranda
                        </button>
                      </div>
                    </div>

                    {/* Kolom Kanan: Panggung Peta Kertas dengan Bingkai Jahitan */}
                    <div className="lg:col-span-6 hero-stitched unj-card relative rounded-[24px] overflow-hidden bg-[var(--bg-surface-soft)] min-h-[260px] sm:min-h-[320px] flex flex-col justify-end">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 600 260"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 w-full h-full hand-drawn-wobble"
                      >
                        <rect width="600" height="260" fill="var(--bg-canvas)" />
                        <circle
                          cx="505"
                          cy="58"
                          r="28"
                          fill="var(--kuning)"
                          stroke="var(--border-card)"
                          strokeWidth="3"
                        />
                        <path
                          d="M0 175 Q150 130 310 165 T600 148 V260 H0 Z"
                          fill="var(--taman)"
                          stroke="var(--border-card)"
                          strokeWidth="3"
                        />
                        <path
                          d="M0 212 Q195 178 395 206 T600 192 V260 H0 Z"
                          fill="var(--krem-tua)"
                          stroke="var(--border-card)"
                          strokeWidth="3"
                        />
                      </svg>

                      <div className="relative z-10 p-5 sm:p-6 flex items-end justify-between gap-2">
                        <div className="flex items-end gap-2 sm:gap-3">
                          <CompanionAvatar
                            companion="uno"
                            outfit="almamater"
                            almetPreset={initialProfile.almetPreset}
                            almetOpenMode={initialProfile.almetOpenMode}
                            hasLanyard={initialProfile.hasLanyard}
                            expression={unoExp}
                            pose={unoPose}
                            showBackdrop={false}
                            interactive
                            handDrawn
                            onInteract={() => {
                              setLandingBuddy('uno');
                              setUnoTap((n) => n + 1);
                            }}
                            size={118}
                            alt="Ketuk Uno untuk menyapa"
                            className="sm:w-[132px] sm:h-[132px]"
                          />
                          <CompanionAvatar
                            companion="jeje"
                            outfit="kaus"
                            almetPreset={initialProfile.almetPreset}
                            almetOpenMode={initialProfile.almetOpenMode}
                            hasLanyard={initialProfile.hasLanyard}
                            expression={jejeExp}
                            pose={jejePose}
                            showBackdrop={false}
                            interactive
                            handDrawn
                            onInteract={() => {
                              setLandingBuddy('jeje');
                              setJejeTap((n) => n + 1);
                            }}
                            size={114}
                            alt="Ketuk Jeje untuk menyapa"
                            className="sm:w-[128px] sm:h-[128px]"
                          />
                        </div>

                        <span className="hidden sm:inline rounded-xl border-2 border-[var(--border-card)] bg-[var(--bg-surface)] px-2.5 py-1 text-[13px] font-bold text-[var(--text-primary)]">
                          Ketuk karakter
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Strip Fitur 3 Kolom */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t-2 border-[var(--border-card)]">
                    {LANDING_FEATURES.map((feat) => (
                      <div key={feat.num} className="space-y-1">
                        <div className="font-display text-sm font-bold text-[var(--teal)]">
                          {feat.num} {feat.title}
                        </div>
                        <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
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
                    <h1 className="hand-drawn-wobble font-display text-2xl font-bold mb-1">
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
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setCompanion(id)}
                          aria-pressed={active}
                          className={`relative rounded-3xl p-4 text-center flex flex-col items-center border-2 border-[var(--border-card)] transition-colors ${
                            active
                              ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)] shadow-[var(--shadow-sticker-lg)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-[var(--shadow-sticker)]'
                          }`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute top-3 right-3 w-7 h-7 rounded-full border-2 border-[var(--border-card)] bg-[var(--teal)] text-[var(--text-on-teal)] flex items-center justify-center"
                            >
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                            </span>
                          )}
                          <CompanionAvatar
                            companion={id}
                            outfit={outfit}
                            almetPreset={initialProfile.almetPreset}
                            almetOpenMode={initialProfile.almetOpenMode}
                            hasLanyard={initialProfile.hasLanyard}
                            expression={active ? 'kedip' : 'senang'}
                            pose={active ? 'sapa' : 'santai'}
                            size={96}
                            handDrawn
                            className="mb-3"
                          />
                          <span className="font-display text-lg font-bold">{meta.nama}</span>
                          <span
                            className={`text-[13px] mt-1 leading-snug ${
                              active ? 'text-[var(--text-on-kuning)]' : 'text-[var(--text-secondary)]'
                            }`}
                          >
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
                    <h1 className="hand-drawn-wobble font-display text-2xl font-bold mb-1">
                      Pilihan Baju {selectedCompanion.nama}
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Pilih satu dari 4 gaya baju awal untuk memulai perjalanan.
                    </p>
                  </div>

                  <div className="flex justify-center py-2">
                    <CompanionAvatar
                      companion={companion}
                      outfit={outfit}
                      almetPreset={initialProfile.almetPreset}
                      almetOpenMode={initialProfile.almetOpenMode}
                      hasLanyard={initialProfile.hasLanyard}
                      expression="semangat"
                      pose="sapa"
                      interactive
                      handDrawn
                      size={132}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {OUTFITS.map((item) => {
                      const active = outfit === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setOutfit(item.id)}
                          aria-pressed={active}
                          className={`unj-btn min-h-[62px] rounded-2xl p-3 text-left flex items-center gap-2.5 ${
                            active
                              ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full border-2 border-[var(--border-card)] shrink-0"
                            style={{ backgroundColor: item.warnaUtama }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{item.nama}</div>
                            <div
                              className={`text-[13px] truncate ${
                                active ? 'text-[var(--text-on-kuning)]' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {item.deskripsi}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-center text-[13px] font-semibold text-[var(--text-secondary)]">
                    Kustomisasi almet, warna &amp; pose lengkap ada di tab Karakter
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Tombol navigasi bawah (Langkah 2 dan 3) */}
        {step > 1 && (
          <div className="pt-4 border-t-2 border-[var(--border-card)] flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              className="unj-btn min-h-[48px] px-4 rounded-2xl bg-[var(--bg-canvas)] text-[var(--text-primary)] font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
              <span>Kembali</span>
            </button>

            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="unj-btn-primary flex-1 min-h-[48px] px-5 rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] font-bold text-sm flex items-center justify-center gap-2"
              >
                <span>Lanjut</span>
                <ArrowRight className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="unj-btn-primary flex-1 min-h-[48px] px-5 rounded-2xl bg-[var(--teal)] text-[var(--text-on-teal)] font-bold text-sm flex items-center justify-center gap-2"
              >
                <span>Mulai Jelajah!</span>
                <Check className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
