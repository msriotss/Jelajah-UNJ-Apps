import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type {
  BubbleNote,
  BubbleNoteKategori,
  CalibratedPoint,
  Kategori,
  KomaSanEntry,
  Lokasi,
  MapMode,
  RouteTab,
  ThemeMode,
  UserProfile,
  WalkGraph,
} from './types';
import { INITIAL_LOCATIONS, INITIAL_WALK_GRAPH, mapXYToPercent, percentToMapXY } from './lib/geo';
import {
  importAllBubbleNotes,
  listKomaSanEntries,
  loadAllBubbleNotes,
  loadCalibratedLocations,
  loadWalkGraph,
  saveBulkCalibratedLocations,
  saveWalkGraph,
} from './lib/firebase';
import { useFirebaseAuth } from './lib/FirebaseContext';
import {
  readAdminSessionUnlocked,
  readCalibratedLocations,
  readFavorites,
  readInitialTheme,
  readLocalBubbleNotes,
  readLocalWalkGraph,
  readMapMode,
  readProfile,
  readRecentSearches,
  sanitizeBubbleNote,
  writeAdminSessionUnlocked,
  writeFavorites,
  writeMapMode,
  writeProfile,
  writeRecentSearches,
  writeTheme,
} from './lib/storage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { GpsPermissionCard } from './features/gps/GpsPermissionCard';
import { useCampusGps } from './features/gps/useCampusGps';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { HomeView } from './features/home/HomeView';
import { MapView } from './features/map/MapView';
import { CharacterView } from './features/avatar/CharacterView';
import { InfoView } from './features/info/InfoView';
import type { AdminNoteFocusRequest } from './features/notes/AdminNotesPanel';
import { KomaSanView, type KomaSanPreset } from './features/komasan/KomaSanView';

const VALID_TABS: RouteTab[] = ['beranda', 'peta', 'karakter', 'info', 'koma-san'];

interface ParsedHash {
  tab: RouteTab;
  lokasiId: string | null;
  query: string | null;
}

function parseHashRoute(): ParsedHash {
  const rawHash = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, searchPart] = rawHash.split('?');
  const normalizedTab = (pathPart ?? '').toLowerCase();
  const tab: RouteTab = VALID_TABS.includes(normalizedTab as RouteTab)
    ? (normalizedTab as RouteTab)
    : 'beranda';

  const params = new URLSearchParams(searchPart ?? '');
  const lokasiId = params.get('lokasi');
  const query = params.get('q');

  return {
    tab,
    lokasiId: lokasiId && lokasiId.trim() ? lokasiId.trim() : null,
    query: query !== null ? query : null,
  };
}

export default function App() {
  const [initialParsed] = useState<ParsedHash>(() => parseHashRoute());

  const [profile, setProfile] = useState<UserProfile>(() => readProfile());
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme());
  const [activeTab, setActiveTab] = useState<RouteTab>(initialParsed.tab);

  const [calibratedMap, setCalibratedMap] = useState<Record<string, CalibratedPoint>>(() =>
    readCalibratedLocations(),
  );
  const [notesMap, setNotesMap] = useState<Record<string, BubbleNote[]>>(() =>
    readLocalBubbleNotes(),
  );
  const [walkGraph, setWalkGraph] = useState<WalkGraph>(
    () => readLocalWalkGraph() ?? INITIAL_WALK_GRAPH,
  );
  const [mapQuery, setMapQuery] = useState<string>(initialParsed.query ?? '');
  const [mapKategori, setMapKategori] = useState<Kategori | 'semua'>('semua');
  const [mapNoteKategori, setMapNoteKategori] = useState<BubbleNoteKategori | 'semua'>('semua');
  const [sortNearestFnb, setSortNearestFnb] = useState<boolean>(false);
  const [mapMode, setMapMode] = useState<MapMode>(() => readMapMode());
  const [selectedLokasiId, setSelectedLokasiId] = useState<string | null>(
    initialParsed.lokasiId,
  );
  const [detailOpen, setDetailOpen] = useState<boolean>(Boolean(initialParsed.lokasiId));
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readFavorites());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [komaSanPreset, setKomaSanPreset] = useState<KomaSanPreset | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => readAdminSessionUnlocked());
  const [unreadKomaSanCount, setUnreadKomaSanCount] = useState<number>(0);
  const [adminNoteFocusRequest, setAdminNoteFocusRequest] =
    useState<AdminNoteFocusRequest | null>(null);
  const [mapSimPickMode, setMapSimPickMode] = useState<boolean>(false);

  const { user, authReady, isAdmin } = useFirebaseAuth();
  const gps = useCampusGps();
  const prevTabRef = useRef<RouteTab>(activeTab);

  // Sinkronkan status Mode Admin dengan peran admin Firebase Auth
  useEffect(() => {
    if (!authReady) return;
    if (isAdmin) {
      setAdminUnlocked(true);
      writeAdminSessionUnlocked(true);
    } else if (!user) {
      const hasPinEnv = Boolean(import.meta.env.VITE_ADMIN_PIN?.trim());
      if (!hasPinEnv) {
        setAdminUnlocked(false);
        writeAdminSessionUnlocked(false);
      }
    }
  }, [authReady, isAdmin, user]);

  // Hentikan watchPosition saat pengguna keluar dari tab Peta (kecuali mode simulasi Uji GPS)
  useEffect(() => {
    if (prevTabRef.current === 'peta' && activeTab !== 'peta') {
      setMapSimPickMode(false);
      if (!gps.isSimulating) {
        gps.stopGps();
      }
    }
    prevTabRef.current = activeTab;
  }, [activeTab, gps]);

  useEffect(() => {
    let mounted = true;
    loadCalibratedLocations()
      .then((merged) => {
        if (mounted && Object.keys(merged).length > 0) {
          setCalibratedMap(merged);
        }
      })
      .catch(() => {
        // Gunakan data lokal bila jaringan/Firestore sedang tidak tersedia
      });
    loadAllBubbleNotes()
      .then((mergedNotes) => {
        if (mounted && Object.keys(mergedNotes).length > 0) {
          setNotesMap(mergedNotes);
        }
      })
      .catch(() => {
        // Gunakan data lokal bila jaringan/Firestore sedang tidak tersedia
      });
    loadWalkGraph(INITIAL_WALK_GRAPH)
      .then((loadedGraph) => {
        if (mounted && loadedGraph.nodes.length > 0) {
          setWalkGraph(loadedGraph);
        }
      })
      .catch(() => {
        // Gunakan graf lokal bawaan
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let mounted = true;
    listKomaSanEntries(isAdmin)
      .then((entries) => {
        if (mounted) {
          setUnreadKomaSanCount(entries.filter((entry) => entry.status === 'baru').length);
        }
      })
      .catch(() => {
        // Abaikan error sinkronisasi latar belakang agar UI tetap berjalan
      });
    return () => {
      mounted = false;
    };
  }, [authReady, user?.uid, isAdmin]);

  const locations: Lokasi[] = useMemo(
    () =>
      INITIAL_LOCATIONS.map((lok) => {
        const cal = calibratedMap[lok.id];
        const savedNotes = notesMap[lok.id];
        let xPercent = lok.xPercent;
        let yPercent = lok.yPercent;
        let mapX = lok.mapX;
        let mapY = lok.mapY;

        if (cal) {
          const isNewMapPosition =
            typeof cal.updatedAt === 'string' && cal.updatedAt >= '2026-12-08T01:55:00.000Z';
          if (isNewMapPosition) {
            if (typeof cal.xPercent === 'number' && typeof cal.yPercent === 'number') {
              xPercent = cal.xPercent;
              yPercent = cal.yPercent;
              const converted = percentToMapXY(xPercent, yPercent);
              mapX = typeof cal.mapX === 'number' ? cal.mapX : converted.mapX;
              mapY = typeof cal.mapY === 'number' ? cal.mapY : converted.mapY;
            } else if (typeof cal.mapX === 'number' && typeof cal.mapY === 'number') {
              mapX = cal.mapX;
              mapY = cal.mapY;
              const pct = mapXYToPercent(mapX, mapY);
              xPercent = pct.xPercent;
              yPercent = pct.yPercent;
            }
          }
        }

        return {
          ...lok,
          lat: cal ? cal.lat : lok.lat,
          lng: cal ? cal.lng : lok.lng,
          koordinatVerified: cal ? cal.koordinatVerified : lok.koordinatVerified,
          xPercent,
          yPercent,
          mapX,
          mapY,
          nama: cal?.nama ? cal.nama : lok.nama,
          fakultasUnit: cal && cal.fakultasUnit !== undefined ? cal.fakultasUnit : lok.fakultasUnit,
          deskripsi: cal && cal.deskripsi !== undefined ? cal.deskripsi : lok.deskripsi,
          kategori: cal?.kategori ? cal.kategori : lok.kategori,
          subKategori: cal && cal.subKategori !== undefined ? cal.subKategori : lok.subKategori,
          foto: cal && cal.foto !== undefined ? cal.foto : lok.foto,
          bubbleNotes: savedNotes !== undefined ? savedNotes : lok.bubbleNotes,
        };
      }),
    [calibratedMap, notesMap],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    writeTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = '#/beranda';
    }
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActiveTab(parsed.tab);
      if (parsed.lokasiId) {
        setSelectedLokasiId(parsed.lokasiId);
        setDetailOpen(true);
      }
      if (parsed.query !== null) {
        setMapQuery(parsed.query);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback((tab: RouteTab) => {
    const targetHash = `#/${tab}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setActiveTab(tab);
  }, []);

  const handleAdminUnlockChange = useCallback(
    (unlocked: boolean) => {
      setAdminUnlocked(unlocked);
      writeAdminSessionUnlocked(unlocked);
      if (unlocked) {
        listKomaSanEntries(isAdmin || unlocked)
          .then((entries) => {
            setUnreadKomaSanCount(entries.filter((entry) => entry.status === 'baru').length);
          })
          .catch(() => {});
      }
    },
    [isAdmin],
  );

  const handleKomaSanEntriesUpdated = useCallback((entries: KomaSanEntry[]) => {
    setUnreadKomaSanCount(entries.filter((entry) => entry.status === 'baru').length);
  }, []);

  const handleOpenNoteEditor = useCallback(
    (lokasiId: string, noteId: string | null) => {
      setAdminNoteFocusRequest({
        lokasiId,
        noteId,
        key: Date.now(),
      });
      handleNavigate('info');
    },
    [handleNavigate],
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleUpdateProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    writeProfile(next);
  }, []);

  const handleMapModeChange = useCallback((nextMode: MapMode) => {
    setMapMode(nextMode);
    writeMapMode(nextMode);
  }, []);

  const handleToggleFavorite = useCallback((lokasiId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(lokasiId)
        ? prev.filter((id) => id !== lokasiId)
        : [lokasiId, ...prev];
      writeFavorites(next);
      return next;
    });
  }, []);

  const handleRecordRecentSearch = useCallback((term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setRecentSearches((prev) => {
      const next = [cleaned, ...prev.filter((t) => t.toLowerCase() !== cleaned.toLowerCase())].slice(
        0,
        5,
      );
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const handleCalibrateLocation = useCallback((lokasiId: string, point: CalibratedPoint) => {
    setCalibratedMap((prev) => ({
      ...prev,
      [lokasiId]: point,
    }));
  }, []);

  const handleUpdateWalkGraph = useCallback(async (next: WalkGraph) => {
    setWalkGraph(next);
    return saveWalkGraph(next);
  }, []);

  const handleImportLocationsJson = useCallback(
    async (raw: unknown): Promise<{ count: number; synced: boolean }> => {
      if (!Array.isArray(raw)) {
        return { count: 0, synced: false };
      }
      const validIds = new Set(INITIAL_LOCATIONS.map((l) => l.id));
      const calUpdates: Record<string, CalibratedPoint> = {};
      const noteUpdates: Record<string, BubbleNote[]> = {};
      const nowIso = new Date().toISOString();
      let count = 0;

      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Partial<Lokasi>;
        if (typeof obj.id !== 'string' || !validIds.has(obj.id)) continue;

        count += 1;
        calUpdates[obj.id] = {
          lat: typeof obj.lat === 'number' ? Number(obj.lat.toFixed(6)) : null,
          lng: typeof obj.lng === 'number' ? Number(obj.lng.toFixed(6)) : null,
          koordinatVerified: Boolean(obj.koordinatVerified),
          ...(typeof obj.xPercent === 'number' ? { xPercent: obj.xPercent } : {}),
          ...(typeof obj.yPercent === 'number' ? { yPercent: obj.yPercent } : {}),
          ...(typeof obj.mapX === 'number' ? { mapX: Math.round(obj.mapX) } : {}),
          ...(typeof obj.mapY === 'number' ? { mapY: Math.round(obj.mapY) } : {}),
          ...(typeof obj.nama === 'string' && obj.nama.trim() ? { nama: obj.nama.trim() } : {}),
          ...(obj.fakultasUnit !== undefined ? { fakultasUnit: obj.fakultasUnit ?? null } : {}),
          ...(obj.deskripsi !== undefined ? { deskripsi: obj.deskripsi ?? null } : {}),
          ...(obj.kategori === 'gedung' || obj.kategori === 'fnb' || obj.kategori === 'fasilitas'
            ? { kategori: obj.kategori }
            : {}),
          ...(obj.subKategori !== undefined ? { subKategori: obj.subKategori ?? null } : {}),
          ...(obj.foto !== undefined ? { foto: obj.foto ?? null } : {}),
          updatedAt: nowIso,
        };

        if (Array.isArray(obj.bubbleNotes)) {
          noteUpdates[obj.id] = obj.bubbleNotes
            .map((n) => sanitizeBubbleNote(n))
            .filter((n): n is BubbleNote => n !== null);
        }
      }

      if (count === 0) {
        return { count: 0, synced: false };
      }

      const calRes = await saveBulkCalibratedLocations(calUpdates);
      setCalibratedMap((prev) => ({ ...prev, ...calUpdates }));

      if (Object.keys(noteUpdates).length > 0) {
        await importAllBubbleNotes(noteUpdates);
        setNotesMap((prev) => ({ ...prev, ...noteUpdates }));
      }

      return { count, synced: calRes.synced };
    },
    [],
  );

  const handleNotesUpdated = useCallback((lokasiId: string, notes: BubbleNote[]) => {
    setNotesMap((prev) => ({
      ...prev,
      [lokasiId]: notes,
    }));
  }, []);

  const handleBulkNotesImported = useCallback((imported: Record<string, BubbleNote[]>) => {
    setNotesMap((prev) => ({
      ...prev,
      ...imported,
    }));
  }, []);

  const handleGoToPeta = useCallback(
    (options?: {
      query?: string;
      kategori?: Kategori | 'semua';
      noteKategori?: BubbleNoteKategori | 'semua';
      lokasiId?: string;
      sortNearest?: boolean;
    }) => {
      if (options?.query !== undefined) {
        setMapQuery(options.query);
      }
      if (options?.kategori !== undefined) {
        setMapKategori(options.kategori);
      }
      if (options?.noteKategori !== undefined) {
        setMapNoteKategori(options.noteKategori);
      } else if (options?.kategori !== undefined) {
        setMapNoteKategori('semua');
      }
      setSortNearestFnb(Boolean(options?.sortNearest));
      if (options?.lokasiId !== undefined) {
        setSelectedLokasiId(options.lokasiId);
        setDetailOpen(true);
      } else {
        setDetailOpen(false);
      }
      handleNavigate('peta');
    },
    [handleNavigate],
  );

  const handleOpenKomaSanSuggestion = useCallback(
    (lokasi?: Lokasi) => {
      setKomaSanPreset({
        kategori: 'saran',
        lokasiId: lokasi?.id,
        lokasiNama: lokasi?.nama,
        key: Date.now(),
      });
      handleNavigate('koma-san');
    },
    [handleNavigate],
  );

  const handleSuggestFacilityInfo = useCallback(
    (lokasi: Lokasi, jenis: 'saran' | 'koreksi') => {
      setKomaSanPreset({
        kategori: jenis,
        lokasiId: lokasi.id,
        lokasiNama: lokasi.nama,
        key: Date.now(),
      });
      handleNavigate('koma-san');
    },
    [handleNavigate],
  );

  const handleReportWrongNote = useCallback(
    (lokasi: Lokasi, note: BubbleNote) => {
      setKomaSanPreset({
        kategori: 'koreksi',
        lokasiId: lokasi.id,
        lokasiNama: lokasi.nama,
        catatanId: note.id,
        catatanTeks: note.teks,
        pesan: `Info "${note.teks}" kurang tepat. Koreksi: `,
        key: Date.now(),
      });
      handleNavigate('koma-san');
    },
    [handleNavigate],
  );

  const handleResetOnboarding = useCallback(() => {
    const updated: UserProfile = {
      ...profile,
      onboardingDone: false,
      updatedAt: new Date().toISOString(),
    };
    handleUpdateProfile(updated);
  }, [profile, handleUpdateProfile]);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        {!profile.onboardingDone ? (
          <OnboardingFlow
            initialProfile={profile}
            onComplete={(completed) => {
              handleUpdateProfile(completed);
              handleNavigate(initialParsed.lokasiId ? 'peta' : 'beranda');
            }}
          />
        ) : (
          <AppShell
            activeTab={activeTab}
            onNavigate={handleNavigate}
            profile={profile}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            adminUnlocked={adminUnlocked}
            unreadKomaSanCount={unreadKomaSanCount}
            isSimulating={gps.isSimulating}
          >
            {activeTab === 'beranda' && (
              <HomeView
                profile={profile}
                locations={locations}
                walkGraph={walkGraph}
                gps={gps}
                searchQuery={mapQuery}
                onSearchQueryChange={setMapQuery}
                recentSearches={recentSearches}
                favoriteIds={favoriteIds}
                onRecordRecentSearch={handleRecordRecentSearch}
                onGoToPeta={handleGoToPeta}
                onOpenKomaSanSuggestion={() => handleOpenKomaSanSuggestion()}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'peta' && (
              <MapView
                locations={locations}
                walkGraph={walkGraph}
                onUpdateWalkGraph={handleUpdateWalkGraph}
                profile={profile}
                query={mapQuery}
                onQueryChange={setMapQuery}
                kategori={mapKategori}
                onKategoriChange={(k) => {
                  setMapKategori(k);
                  if (k !== 'fnb') {
                    setSortNearestFnb(false);
                  }
                }}
                noteKategori={mapNoteKategori}
                onNoteKategoriChange={setMapNoteKategori}
                mapMode={mapMode}
                onMapModeChange={handleMapModeChange}
                selectedLokasiId={selectedLokasiId}
                onSelectLokasiId={setSelectedLokasiId}
                detailOpen={detailOpen}
                onDetailOpenChange={setDetailOpen}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
                recentSearches={recentSearches}
                onRecordRecentSearch={handleRecordRecentSearch}
                onOpenKomaSanSuggestion={handleOpenKomaSanSuggestion}
                onReportWrongNote={handleReportWrongNote}
                onSuggestFacilityInfo={handleSuggestFacilityInfo}
                adminUnlocked={adminUnlocked}
                onCalibrateLocation={handleCalibrateLocation}
                onImportLocationsJson={handleImportLocationsJson}
                gps={gps}
                sortNearestFnb={sortNearestFnb}
                isActiveTab={activeTab === 'peta'}
                onBackHome={() => handleNavigate('beranda')}
                simulatePickMode={mapSimPickMode}
                onFinishSimulatePick={() => setMapSimPickMode(false)}
              />
            )}

            {activeTab === 'karakter' && (
              <CharacterView profile={profile} onUpdateProfile={handleUpdateProfile} />
            )}

            {activeTab === 'info' && (
              <InfoView
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onResetOnboarding={handleResetOnboarding}
                locations={locations}
                walkGraph={walkGraph}
                gps={gps}
                adminUnlocked={adminUnlocked}
                onAdminUnlockChange={handleAdminUnlockChange}
                onLocationCalibrated={handleCalibrateLocation}
                onNotesUpdated={handleNotesUpdated}
                onBulkNotesImported={handleBulkNotesImported}
                noteFocusRequest={adminNoteFocusRequest}
                onStartMapSimulationPick={() => {
                  setMapSimPickMode(true);
                  handleNavigate('peta');
                }}
              />
            )}

            {activeTab === 'koma-san' && (
              <KomaSanView
                locations={locations}
                profile={profile}
                preset={komaSanPreset}
                adminUnlocked={adminUnlocked}
                onEntriesUpdated={handleKomaSanEntriesUpdated}
                onOpenNoteEditor={handleOpenNoteEditor}
              />
            )}

            <GpsPermissionCard
              open={gps.status === 'prompting'}
              companion={profile.companion}
              outfit={profile.outfit}
              hairVariant={profile.hairVariant}
              almetPreset={profile.almetPreset}
              almetOpenMode={profile.almetOpenMode}
              hasLanyard={profile.hasLanyard}
              onAllow={gps.confirmPermission}
              onLater={gps.declinePermission}
            />
          </AppShell>
        )}
      </MotionConfig>
    </ErrorBoundary>
  );
}
