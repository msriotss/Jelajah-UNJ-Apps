import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { CompanionId, OutfitId, UserProfile } from '../../types';
import { CompanionAvatar } from '../avatar/CompanionAvatar';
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
      hairVariant: initialProfile.hairVariant ?? 1,
      expression: initialProfile.expression ?? 'ceria',
      accentColor: initialProfile.accentColor ?? 'teal',
      almetPreset: initialProfile.almetPreset ?? 'teal',
      almetOpenMode: initialProfile.almetOpenMode ?? 'ditutup',
      hasLanyard: initialProfile.hasLanyard ?? false,
      updatedAt: new Date().toISOString(),
    });
  };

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
      <div
        className={`w-full min-h-screen sm:min-h-0 flex flex-col justify-between p-5 sm:p-9 bg-[var(--bg-surface)] sm:rounded-[32px] sm:unj-card-lg transition-all ${
          step === 1 ? 'max-w-5xl' : 'max-w-[560px]'
        }`}
      >
        {/* Header Bar Modern */}
        <header className="flex items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl overflow-hidden bg-[#FAF7ED] border border-[var(--border-subtle)] shrink-0 flex items-center justify-center shadow-[var(--shadow-soft)]">
              <img
                src="/assets/aistudio/Jelajah_UNJ_Campus_Map_Icon_eae5fe13.png"
                alt="Logo Jelajah UNJ"
                width={40}
                height={40}
                className="w-full h-full object-cover scale-[1.1]"
              />
            </span>
            <div>
              <span className="font-display text-lg font-extrabold text-[var(--text-primary)] block leading-tight tracking-tight">
                Jelajah UNJ
              </span>
              <span className="text-[13px] font-medium text-[var(--text-secondary)] block">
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
                className={`h-2.5 rounded-full transition-colors ${
                  step === dot
                    ? 'w-8 bg-[var(--teal)]'
                    : dot < step
                      ? 'w-2.5 bg-[var(--hijau)]'
                      : 'w-2.5 bg-[var(--bg-surface-soft)]'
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
                      <p className="text-[13px] font-bold uppercase tracking-wider text-[var(--teal)]">
                        Universitas Negeri Jakarta · Kampus A
                      </p>

                      <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-extrabold text-[var(--text-primary)] leading-[1.08] tracking-tight">
                        Kenali Kampus, Temukan Arah.
                      </h1>

                      <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-xl">
                        Cari gedung, fakultas, kantin, dan info fasilitas di dalam gedung jadi
                        lebih mudah bareng pendamping Uno dan Jeje.
                      </p>

                      {/* Gelembung Sapaan Modern */}
                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 shadow-[var(--shadow-soft)]">
                        <p className="text-[15px] font-medium text-[var(--text-primary)]">
                          {activeBuddyQuote}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="unj-btn-primary min-h-[48px] px-6 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] font-display font-bold text-sm inline-flex items-center justify-center gap-2"
                        >
                          <span>Pilih Pendampingmu</span>
                          <ArrowRight className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={handleFinish}
                          className="min-h-[44px] px-4 rounded-full text-sm font-semibold text-[var(--teal)] hover:bg-[var(--bg-surface-soft)] transition-colors"
                        >
                          Langsung ke Beranda
                        </button>
                      </div>
                    </div>

                    {/* Kolom Kanan: Panggung Karakter Chibi & Pratinjau Denah UNJ */}
                    <div className="lg:col-span-6 relative rounded-[28px] border border-[var(--border-subtle)] overflow-hidden bg-[#F7F3E3] dark:bg-[#123320] min-h-[300px] sm:min-h-[360px] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[var(--shadow-card)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-[var(--text-primary)]">
                          Pendamping &amp; Denah Kampus A
                        </span>
                        <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                          Ketuk karakter untuk menyapa
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch my-auto">
                        <div className="sm:col-span-7 grid grid-cols-2 gap-2.5">
                          <motion.button
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              setLandingBuddy('uno');
                              setUnoTap((n) => n + 1);
                            }}
                            aria-label="Ketuk Uno untuk menyapa"
                            className={`rounded-2xl p-2.5 bg-white dark:bg-[#19452B] border transition-all flex flex-col items-center justify-between gap-1 shadow-[var(--shadow-soft)] cursor-pointer ${
                              landingBuddy === 'uno'
                                ? 'border-[var(--teal)] ring-2 ring-[var(--teal)]/35'
                                : 'border-[var(--border-subtle)] opacity-95 hover:opacity-100'
                            }`}
                          >
                            <div className="py-1 flex items-center justify-center">
                              <CompanionAvatar
                                companion="uno"
                                outfit="almamater"
                                hairVariant={initialProfile.hairVariant ?? 1}
                                almetPreset={initialProfile.almetPreset}
                                almetOpenMode={initialProfile.almetOpenMode ?? 'ditutup'}
                                hasLanyard={false}
                                expression={unoTap % 2 === 1 ? 'semangat' : 'ceria'}
                                pose="sapa"
                                showBackdrop={false}
                                size={106}
                                alt="Uno mengenakan blazer hijau tua dan celana hitam"
                              />
                            </div>
                            <span className="font-display text-sm font-bold text-[#231F20] dark:text-[#FAF7ED]">
                              Uno
                            </span>
                          </motion.button>

                          <motion.button
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              setLandingBuddy('jeje');
                              setJejeTap((n) => n + 1);
                            }}
                            aria-label="Ketuk Jeje untuk menyapa"
                            className={`rounded-2xl p-2.5 bg-white dark:bg-[#19452B] border transition-all flex flex-col items-center justify-between gap-1 shadow-[var(--shadow-soft)] cursor-pointer ${
                              landingBuddy === 'jeje'
                                ? 'border-[var(--teal)] ring-2 ring-[var(--teal)]/35'
                                : 'border-[var(--border-subtle)] opacity-95 hover:opacity-100'
                            }`}
                          >
                            <div className="py-1 flex items-center justify-center">
                              <CompanionAvatar
                                companion="jeje"
                                outfit="almamater"
                                hairVariant={initialProfile.hairVariant ?? 1}
                                almetPreset={initialProfile.almetPreset}
                                almetOpenMode={initialProfile.almetOpenMode ?? 'ditutup'}
                                hasLanyard={false}
                                expression={jejeTap % 2 === 1 ? 'semangat' : 'ceria'}
                                pose="sapa"
                                showBackdrop={false}
                                size={106}
                                alt="Jeje mengenakan blazer hijau tua dan pita hijau"
                              />
                            </div>
                            <span className="font-display text-sm font-bold text-[#231F20] dark:text-[#FAF7ED]">
                              Jeje
                            </span>
                          </motion.button>
                        </div>

                        <div className="sm:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[#136629] overflow-hidden shadow-[var(--shadow-soft)] flex flex-col justify-between">
                          <div className="relative flex-1 min-h-[150px] overflow-hidden">
                            <img
                              src="/assets/aistudio/UNJ_Campus_Illustrated_Map_30c61720.png"
                              alt="Pratinjau Denah Kampus A UNJ"
                              draggable={false}
                              className="w-full h-full object-cover object-center select-none pointer-events-none"
                            />
                          </div>
                          <div className="bg-[var(--bg-surface)] px-2.5 py-2 border-t border-[var(--border-subtle)]">
                            <div className="font-display text-[12px] font-bold text-[var(--text-primary)] leading-tight">
                              Denah Kampus A
                            </div>
                            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                              35 titik &amp; rute jalan kaki
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Strip Fitur 3 Kolom */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-[var(--border-subtle)]">
                    {LANDING_FEATURES.map((feat) => (
                      <div key={feat.num} className="space-y-1.5">
                        <div className="font-display text-sm font-bold text-[var(--teal)]">
                          <span className="text-[var(--text-secondary)] mr-1.5">{feat.num}</span>
                          {feat.title}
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
                <div className="space-y-5">
                  <div className="text-center">
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold mb-1 tracking-tight">
                      Pilih Pendampingmu
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Kamu bisa ganti pendamping kapan saja lewat tab Karakter.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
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
                          className={`relative rounded-3xl p-4 text-center flex flex-col items-center border transition-all ${
                            active
                              ? 'border-[var(--teal)] ring-2 ring-[var(--teal)]/25 bg-[var(--krem-tua)] dark:bg-[#19452B] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:bg-[var(--bg-surface-soft)]/50'
                          }`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] flex items-center justify-center shadow-sm"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                            </span>
                          )}
                          <CompanionAvatar
                            companion={id}
                            outfit={outfit}
                            hairVariant={initialProfile.hairVariant ?? 1}
                            almetPreset={initialProfile.almetPreset}
                            almetOpenMode={initialProfile.almetOpenMode}
                            hasLanyard={initialProfile.hasLanyard}
                            expression={active ? 'ceria' : 'senang'}
                            pose={active ? 'sapa' : 'santai'}
                            size={96}
                            className="mb-3"
                          />
                          <span className="font-display text-lg font-bold">{meta.nama}</span>
                          <span className="text-[13px] mt-1 leading-snug text-[var(--text-secondary)]">
                            {meta.karakter}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div className="text-center">
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold mb-1 tracking-tight">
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
                      hairVariant={initialProfile.hairVariant ?? 1}
                      almetPreset={initialProfile.almetPreset}
                      almetOpenMode={initialProfile.almetOpenMode}
                      hasLanyard={initialProfile.hasLanyard}
                      expression="ceria"
                      pose="sapa"
                      interactive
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
                          className={`unj-btn min-h-[64px] rounded-2xl p-3 text-left flex items-center gap-2.5 ${
                            active
                              ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)] ring-2 ring-[var(--teal)]/20'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: item.warnaUtama }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{item.nama}</div>
                            <div
                              className={`text-[13px] truncate ${
                                active ? 'text-[var(--text-on-kuning)]/80' : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {item.deskripsi}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-center text-[13px] font-medium text-[var(--text-secondary)]">
                    Kustomisasi almet, warna &amp; pose lengkap ada di tab Karakter
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Tombol navigasi bawah (Langkah 2 dan 3) */}
        {step > 1 && (
          <div className="pt-5 border-t border-[var(--border-subtle)] flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              className="unj-btn min-h-[48px] px-5 rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              <span>Kembali</span>
            </button>

            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="unj-btn-primary flex-1 min-h-[48px] px-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <span>Lanjut</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="unj-btn-primary flex-1 min-h-[48px] px-5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <span>Mulai Jelajah!</span>
                <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
