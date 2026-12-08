import type { ComponentType, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Home, Info, Map, Moon, Smile, Sun } from 'lucide-react';
import type { RouteTab, ThemeMode, UserProfile } from '../types';
import { CompanionAvatar } from '../features/avatar/CompanionAvatar';
import { KomaSanMailboxIcon } from './CustomIcons';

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
      {/* Top Navigation Bar Hijau Hutan Modern */}
      <header className="sticky top-0 z-30 h-12 md:h-16 border-b border-white/10 bg-[#0F4C29] dark:bg-[#0B2315] text-[#FAF7ED] shadow-sm">
        <div className="mx-auto max-w-6xl h-full px-3 sm:px-6 flex items-center justify-between gap-4">
          {/* Zona Kiri: Logo UNJ Asli + Judul */}
          <a
            href="#/beranda"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('beranda');
            }}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-full py-1 pr-2 text-[#FAF7ED] hover:opacity-90 transition-opacity"
          >
            <span className="w-8 h-8 md:w-9 md:h-9 rounded-xl overflow-hidden bg-[#FAF7ED] ring-2 ring-white/20 shrink-0 flex items-center justify-center">
              <img
                src="/assets/aistudio/Jelajah_UNJ_Campus_Map_Icon_eae5fe13.png"
                alt="Logo Jelajah UNJ"
                width={36}
                height={36}
                className="w-full h-full object-cover scale-[1.08]"
              />
            </span>
            <span className="font-display text-base md:text-lg font-extrabold tracking-tight whitespace-nowrap">
              Jelajah UNJ
            </span>
          </a>

          {/* Zona Tengah: Navigasi Desktop Modern */}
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
                  className={`relative min-h-[38px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-all ${
                    isActive
                      ? 'bg-[#0A331A]/85 text-[#FFED9E] shadow-inner'
                      : 'bg-transparent text-[#FAF7ED]/85 hover:text-[#FFED9E] hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.1} aria-hidden="true" />
                  <span>{tab.label}</span>
                  {hasBadge && (
                    <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#C92030] text-[#FFFDF8] text-[11px] font-bold tabular-nums inline-flex items-center justify-center">
                      {unreadKomaSanCount > 99 ? '99+' : unreadKomaSanCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zona Kanan: Pintasan Koma-san Mobile, Avatar Pendamping & Saklar Tema */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('koma-san')}
              aria-label="Buka kotak masukan Koma-san"
              className="md:hidden relative min-h-[36px] min-w-[36px] rounded-full bg-white/10 hover:bg-white/15 text-[#FFED9E] flex items-center justify-center transition-colors"
            >
              <KomaSanMailboxIcon className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
              {showKomaSanBadge && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C92030] text-[#FFFDF8] text-[11px] font-bold tabular-nums flex items-center justify-center leading-none">
                  {unreadKomaSanCount > 9 ? '9+' : unreadKomaSanCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('karakter')}
              aria-label="Buka tab Karakter untuk kustomisasi pendamping"
              className="min-h-[36px] md:min-h-[40px] pl-1.5 pr-2.5 md:pr-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[#FAF7ED] flex items-center gap-2 transition-colors"
            >
              <CompanionAvatar
                companion={profile.companion}
                outfit={profile.outfit}
                hairVariant={profile.hairVariant ?? 1}
                accentColor={profile.accentColor}
                almetPreset={profile.almetPreset}
                almetOpenMode={profile.almetOpenMode}
                hasLanyard={profile.hasLanyard}
                expression={profile.expression ?? 'ceria'}
                size={26}
                alt={`Avatar ${companionName}`}
              />
              <span className="hidden sm:inline text-[13px] font-semibold whitespace-nowrap">
                {companionName}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="min-h-[36px] min-w-[36px] md:min-h-[40px] md:min-w-[40px] rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[#FFED9E] flex items-center justify-center transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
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
          className="border-b border-[var(--border-subtle)] bg-[var(--kuning)] text-[var(--text-on-kuning)] px-4 py-1.5 text-center text-[13px] font-semibold"
        >
          Mode simulasi aktif, lokasi bukan dari GPS
        </div>
      )}

      {/* Konten Utama */}
      <main className="flex-1 w-full mx-auto max-w-6xl px-4 sm:px-6 pt-5 sm:pt-8 pb-24 md:pb-12 overflow-x-hidden">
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

      {/* Bottom Tab Bar Mobile Modern */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[0_-4px_24px_rgba(10,51,26,0.08)] px-1.5 py-1"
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
                  className={`relative w-full min-h-[48px] px-1 py-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? 'text-[var(--teal)] font-bold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
                  }`}
                >
                  <span
                    className={`relative w-10 h-7 rounded-full flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[#134E2B] text-[#FFED9E] dark:bg-[#4ED182] dark:text-[#081C11]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2.1} aria-hidden="true" />
                    {hasBadge && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C92030] text-[#FFFDF8] text-[10px] font-bold tabular-nums flex items-center justify-center leading-none">
                        {unreadKomaSanCount > 9 ? '9+' : unreadKomaSanCount}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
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
