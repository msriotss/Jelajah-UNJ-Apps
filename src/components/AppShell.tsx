import type { ComponentType, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Home, Info, Map, Moon, Smile, Sun } from 'lucide-react';
import type { RouteTab, ThemeMode, UserProfile } from '../types';
import { CompanionAvatar } from '../features/avatar/CompanionAvatar';
import { KomaSanMailboxIcon } from './CustomIcons';
import { HandDrawnFilter } from './HandDrawnFilter';

interface AppShellProps {
  activeTab: RouteTab;
  onNavigate: (tab: RouteTab) => void;
  profile: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  adminUnlocked?: boolean;
  unreadKomaSanCount?: number;
  isSimulating?: boolean;
  children: ReactNode;
}

type TabIconComponent = ComponentType<{
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

const TABS: { id: RouteTab; label: string; icon: TabIconComponent }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'peta', label: 'Peta', icon: Map },
  { id: 'karakter', label: 'Karakter', icon: Smile },
  { id: 'info', label: 'Info', icon: Info },
  { id: 'koma-san', label: 'Koma-san', icon: KomaSanMailboxIcon },
];

export function AppShell({
  activeTab,
  onNavigate,
  profile,
  theme,
  onToggleTheme,
  adminUnlocked = false,
  unreadKomaSanCount = 0,
  isSimulating = false,
  children,
}: AppShellProps) {
  const showKomaSanBadge = adminUnlocked && unreadKomaSanCount > 0;
  const companionName = profile.companion === 'uno' ? 'Uno' : 'Jeje';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <HandDrawnFilter />

      {/* Header Datar Peta Kertas (56px / h-14, garis tepi 2px solid, tanpa blur/gradasi) */}
      <header className="sticky top-0 z-30 h-14 border-b-2 border-[var(--border-card)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl h-full px-3 sm:px-5 flex items-center justify-between gap-3">
          {/* Zona Kiri: Logo UNJ Asli + Judul */}
          <a
            href="#/beranda"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('beranda');
            }}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-xl px-1 py-1"
          >
            <img
              src="/assets/aistudio/LOGO_UNJ_2026_fd74be3e.png"
              alt="Lambang Universitas Negeri Jakarta"
              width={34}
              height={34}
              className="w-[34px] h-[34px] object-contain shrink-0"
            />
            <div className="leading-tight">
              <span className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] block">
                Jelajah UNJ
              </span>
              <span className="text-[13px] font-semibold text-[var(--text-secondary)] hidden sm:block">
                Kampus A · Rawamangun
              </span>
            </div>
          </a>

          {/* Zona Tengah: Navigasi Desktop */}
          <nav aria-label="Navigasi utama desktop" className="hidden md:flex items-center gap-1.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const hasBadge = tab.id === 'koma-san' && showKomaSanBadge;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[40px] px-3 rounded-xl text-[13px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors border-2 ${
                    isActive
                      ? 'bg-[var(--kuning)] text-[var(--text-on-kuning)] border-[var(--border-card)] shadow-[var(--shadow-sticker)]'
                      : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-soft)]'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isActive ? 'text-[var(--teal)] dark:text-[var(--text-on-kuning)]' : ''
                    }`}
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {hasBadge && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold tabular-nums inline-flex items-center justify-center">
                      {unreadKomaSanCount > 99 ? '99+' : unreadKomaSanCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zona Kanan: Koma-san, Avatar, & Tema */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('koma-san')}
              aria-label="Buka kotak masukan Koma-san"
              className="md:hidden relative unj-btn min-h-[40px] min-w-[40px] rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center"
            >
              <KomaSanMailboxIcon className="w-6 h-6" strokeWidth={2.25} aria-hidden="true" />
              {showKomaSanBadge && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full border-2 border-[var(--border-card)] bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold tabular-nums flex items-center justify-center leading-none">
                  {unreadKomaSanCount > 9 ? '9+' : unreadKomaSanCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('karakter')}
              aria-label="Buka tab Karakter untuk kustomisasi pendamping"
              className="unj-btn min-h-[40px] px-2 sm:px-3 rounded-xl bg-[var(--bg-canvas)] flex items-center gap-2"
            >
              <CompanionAvatar
                companion={profile.companion}
                outfit={profile.outfit}
                accentColor={profile.accentColor}
                almetPreset={profile.almetPreset}
                almetOpenMode={profile.almetOpenMode}
                hasLanyard={profile.hasLanyard}
                expression="senang"
                size={28}
                alt={`Avatar ${companionName}`}
              />
              <span className="hidden sm:inline text-[13px] font-bold text-[var(--text-primary)] whitespace-nowrap">
                {companionName}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="unj-btn min-h-[40px] min-w-[40px] rounded-xl bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-[var(--kuning)]" strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5 text-[var(--teal)]" strokeWidth={2.25} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Banner Peringatan Mode Simulasi (In-Memory) */}
      {isSimulating && (
        <div
          role="status"
          aria-live="polite"
          className="border-b-2 border-dashed border-[var(--border-card)] bg-[var(--kuning)] text-[var(--text-on-kuning)] px-4 py-1.5 text-center text-[13px] font-bold"
        >
          Mode simulasi aktif, lokasi bukan dari GPS
        </div>
      )}

      {/* Konten Utama */}
      <main className="flex-1 w-full mx-auto max-w-6xl px-3 sm:px-6 pt-4 sm:pt-6 pb-28 md:pb-10 overflow-x-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Tab Bar Mobile (Datar, garis tepi 2px solid, ikon aktif lingkaran kuning) */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t-2 border-[var(--border-card)] bg-[var(--bg-surface)] px-1.5 py-1.5"
      >
        <ul className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const hasBadge = tab.id === 'koma-san' && showKomaSanBadge;
            return (
              <li key={tab.id} className="relative">
                <button
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full min-h-[54px] px-1 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? 'text-[var(--text-primary)] font-bold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold'
                  }`}
                >
                  <span
                    className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[var(--kuning)] border-2 border-[var(--border-card)] text-[var(--teal)] dark:text-[var(--text-on-kuning)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="w-6 h-6 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                    {hasBadge && (
                      <span className="absolute -top-1 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold tabular-nums flex items-center justify-center leading-none">
                        {unreadKomaSanCount > 9 ? '9+' : unreadKomaSanCount}
                      </span>
                    )}
                  </span>
                  <span className="text-[13px] leading-tight whitespace-nowrap truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
