import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Home, Info, Map, MessageSquareHeart, Moon, Smile, Sun } from 'lucide-react';
import type { RouteTab, ThemeMode, UserProfile } from '../types';
import { CompanionAvatar } from '../features/avatar/CompanionAvatar';

interface AppShellProps {
  activeTab: RouteTab;
  onNavigate: (tab: RouteTab) => void;
  profile: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  adminUnlocked?: boolean;
  unreadKomaSanCount?: number;
  children: ReactNode;
}

const TABS: { id: RouteTab; label: string; icon: typeof Home }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'peta', label: 'Peta', icon: Map },
  { id: 'karakter', label: 'Karakter', icon: Smile },
  { id: 'info', label: 'Info', icon: Info },
  { id: 'koma-san', label: 'Koma-san', icon: MessageSquareHeart },
];

export function AppShell({
  activeTab,
  onNavigate,
  profile,
  theme,
  onToggleTheme,
  adminUnlocked = false,
  unreadKomaSanCount = 0,
  children,
}: AppShellProps) {
  const showKomaSanBadge = adminUnlocked && unreadKomaSanCount > 0;

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col">
      {/* Header Sticky 3-Zona: Elegan, lembut, khas UNJ */}
      <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-neutral)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Zona Kiri: Lambang UNJ + Universitas Negeri Jakarta */}
          <a
            href="#/beranda"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('beranda');
            }}
            className="flex items-center shrink-0 whitespace-nowrap rounded-2xl px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
          >
            <div className="leading-tight">
              <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[var(--text-primary)] block">
                Universitas Negeri Jakarta
              </span>
              <span className="text-[11px] font-semibold text-[var(--text-muted)] hidden sm:block">
                Jelajah UNJ · Kampus A
              </span>
            </div>
          </a>

          {/* Zona Tengah: Navigasi Desktop (md+) */}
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
                  className={`relative min-h-[40px] px-3.5 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                    isActive
                      ? 'text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-sage)]/60'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktopActiveTab"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#2E5A44] -z-10 shadow-sm"
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {hasBadge && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F7CA52] text-[#26221C] text-[10px] font-extrabold tabular-nums inline-flex items-center justify-center">
                      {unreadKomaSanCount > 99 ? '99+' : unreadKomaSanCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zona Kanan: Lonceng Koma-san, Avatar Pendamping, & Tema */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onNavigate('koma-san')}
              aria-label="Buka kotak masukan Koma-san"
              className="relative unj-btn min-h-[42px] min-w-[42px] rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
            >
              <Bell className="w-4 h-4 text-[#2E5A44] dark:text-[#F7CA52]" aria-hidden="true" />
              {showKomaSanBadge && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C34A42] text-white text-[9px] font-extrabold tabular-nums flex items-center justify-center">
                  {unreadKomaSanCount > 9 ? '9+' : unreadKomaSanCount}
                </span>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onNavigate('karakter')}
              aria-label="Buka tab Karakter untuk kustomisasi pendamping"
              className="min-h-[42px] px-2 sm:px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-neutral)] flex items-center gap-2 shadow-xs hover:border-[var(--border-soft)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
            >
              <CompanionAvatar
                companion={profile.companion}
                outfit={profile.outfit}
                accentColor={profile.accentColor}
                expression="senang"
                size={30}
                alt={`Avatar ${profile.companion === 'uno' ? 'Uno' : 'Jeje'}`}
              />
              <span className="hidden sm:inline text-xs font-bold text-[var(--text-primary)] whitespace-nowrap">
                {profile.companion === 'uno' ? 'Uno' : 'Jeje'}
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92, rotate: 16 }}
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="unj-btn min-h-[42px] min-w-[42px] rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
            >
              <AnimatePresence mode="wait" initial={false}>
                {theme === 'dark' ? (
                  <motion.span
                    key="sun"
                    initial={{ opacity: 0, rotate: -60, scale: 0.7 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 60, scale: 0.7 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Sun className="w-4 h-4 text-[#F7CA52]" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ opacity: 0, rotate: 60, scale: 0.7 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: -60, scale: 0.7 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Moon className="w-4 h-4 text-[#2E5A44]" aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Konten Utama Responsif */}
      <main className="flex-1 w-full mx-auto max-w-6xl px-4 sm:px-6 pt-4 sm:pt-6 pb-28 md:pb-10 overflow-x-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Tab Bar Mobile Mengambang (Floating Rounded Pill ala Mockup) */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-2.5 inset-x-3 z-40 rounded-[26px] bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-neutral)] px-1.5 py-1.5 shadow-[0_12px_32px_-8px_rgba(46,90,68,0.24)]"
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
                  className={`relative w-full min-h-[48px] px-1 py-1 rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                    isActive
                      ? 'text-[#2E5A44] dark:text-[#F7CA52] font-bold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeTabIndicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute inset-0 rounded-[20px] bg-[#DCEBD7] dark:bg-[#234735] -z-10"
                    />
                  )}
                  <span className="relative">
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        isActive ? 'text-[#2E5A44] dark:text-[#F7CA52] stroke-[2.3]' : 'stroke-[1.9]'
                      }`}
                      aria-hidden="true"
                    />
                    {hasBadge && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C34A42] text-white text-[9px] font-extrabold tabular-nums flex items-center justify-center">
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
