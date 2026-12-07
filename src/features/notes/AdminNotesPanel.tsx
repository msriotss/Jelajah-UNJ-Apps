import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Download,
  Filter,
  HelpCircle,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { BubbleNote, BubbleNoteKategori, Lokasi } from '../../types';
import { importAllBubbleNotes, saveBubbleNotesForLocation } from '../../lib/firebase';
import { sanitizeBubbleNote } from '../../lib/storage';
import {
  BUBBLE_CATEGORY_LIST,
  BUBBLE_CATEGORY_META,
  FLOOR_SUGGESTIONS,
  formatFloorLabel,
} from './notesMeta';

export interface AdminNoteFocusRequest {
  lokasiId: string;
  noteId: string | null;
  key: number;
}

interface AdminNotesPanelProps {
  locations: Lokasi[];
  onNotesUpdated: (lokasiId: string, notes: BubbleNote[]) => void;
  onBulkNotesImported: (notesMap: Record<string, BubbleNote[]>) => void;
  focusRequest?: AdminNoteFocusRequest | null;
}

export function AdminNotesPanel({
  locations,
  onNotesUpdated,
  onBulkNotesImported,
  focusRequest,
}: AdminNotesPanelProps) {
  const [subTab, setSubTab] = useState<'editor' | 'table'>('editor');
  const [selectedLokasiId, setSelectedLokasiId] = useState<string>(
    () => locations.find((l) => l.id.startsWith('sfd-'))?.id ?? locations[0]?.id ?? '',
  );
  const [kategori, setKategori] = useState<BubbleNoteKategori>('musala');
  const [lantai, setLantai] = useState('');
  const [teks, setTeks] = useState('');
  const [diverifikasi, setDiverifikasi] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [tableLokasiFilter, setTableLokasiFilter] = useState<string>('semua');
  const [tableKategoriFilter, setTableKategoriFilter] = useState<BubbleNoteKategori | 'semua'>(
    'semua',
  );
  const [tableVerifyFilter, setTableVerifyFilter] = useState<'semua' | 'verified' | 'unverified'>(
    'semua',
  );
  const [selectedBulkKeys, setSelectedBulkKeys] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!focusRequest) return;
    const targetLok = locations.find((l) => l.id === focusRequest.lokasiId);
    if (!targetLok) return;

    setSubTab('editor');
    setSelectedLokasiId(targetLok.id);
    if (focusRequest.noteId) {
      const targetNote = targetLok.bubbleNotes.find((n) => n.id === focusRequest.noteId);
      if (targetNote) {
        setEditingNoteId(targetNote.id);
        setKategori(targetNote.kategori);
        setLantai(targetNote.lantai ?? '');
        setTeks(targetNote.teks);
        setDiverifikasi(targetNote.diverifikasi);
        setToastMsg(`Membuka catatan di ${targetLok.nama}`);
        return;
      }
    }
    setEditingNoteId(null);
    setToastMsg(`Lokasi ${targetLok.nama} dibuka`);
  }, [focusRequest, locations]);

  const selectedLokasi = useMemo(
    () => locations.find((l) => l.id === selectedLokasiId) ?? locations[0] ?? null,
    [locations, selectedLokasiId],
  );

  const totalNotesCount = useMemo(
    () => locations.reduce((sum, l) => sum + l.bubbleNotes.length, 0),
    [locations],
  );

  const allNoteRows = useMemo(() => {
    const rows: { key: string; lokasi: Lokasi; note: BubbleNote }[] = [];
    for (const lok of locations) {
      if (tableLokasiFilter !== 'semua' && lok.id !== tableLokasiFilter) continue;
      for (const note of lok.bubbleNotes) {
        if (tableKategoriFilter !== 'semua' && note.kategori !== tableKategoriFilter) continue;
        if (tableVerifyFilter === 'verified' && !note.diverifikasi) continue;
        if (tableVerifyFilter === 'unverified' && note.diverifikasi) continue;
        rows.push({
          key: `${lok.id}::${note.id}`,
          lokasi: lok,
          note,
        });
      }
    }
    return rows;
  }, [locations, tableKategoriFilter, tableLokasiFilter, tableVerifyFilter]);

  const resetForm = () => {
    setEditingNoteId(null);
    setKategori('musala');
    setLantai('');
    setTeks('');
    setDiverifikasi(false);
    setFormError(null);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLokasi) return;

    const trimmedTeks = teks.trim();
    if (trimmedTeks.length < 8) {
      setFormError('Teks info minimal 8 karakter.');
      return;
    }
    if (trimmedTeks.length > 120) {
      setFormError('Teks info maksimal 120 karakter.');
      return;
    }

    const duplicate = selectedLokasi.bubbleNotes.some(
      (n) =>
        n.id !== editingNoteId &&
        n.teks.trim().toLowerCase() === trimmedTeks.toLowerCase(),
    );
    if (duplicate) {
      setFormError('Info yang persis sama sudah ada di lokasi ini.');
      return;
    }

    setSaving(true);
    setFormError(null);

    const nowIso = new Date().toISOString();
    const cleanLantai = lantai.trim() ? lantai.trim() : null;

    let nextNotes: BubbleNote[];
    if (editingNoteId) {
      nextNotes = selectedLokasi.bubbleNotes.map((n) =>
        n.id === editingNoteId
          ? {
              ...n,
              kategori,
              lantai: cleanLantai,
              teks: trimmedTeks,
              sumber: 'tim',
              diverifikasi,
              updatedAt: nowIso,
            }
          : n,
      );
    } else {
      const newNote: BubbleNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kategori,
        teks: trimmedTeks,
        lantai: cleanLantai,
        sumber: 'tim',
        diverifikasi,
        updatedAt: nowIso,
      };
      nextNotes = [newNote, ...selectedLokasi.bubbleNotes];
    }

    try {
      const { synced } = await saveBubbleNotesForLocation(selectedLokasi.id, nextNotes);
      onNotesUpdated(selectedLokasi.id, nextNotes);
      resetForm();
      setToastMsg(
        `${editingNoteId ? 'Catatan diperbarui' : 'Catatan ditambahkan'}${
          synced ? ' · tersinkron' : ' · tersimpan lokal'
        }`,
      );
    } catch {
      setFormError('Gagal menyinkronkan catatan ke Firestore. Pastikan masuk sebagai Admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (lokasiId: string, note: BubbleNote) => {
    setSubTab('editor');
    setSelectedLokasiId(lokasiId);
    setEditingNoteId(note.id);
    setKategori(note.kategori);
    setLantai(note.lantai ?? '');
    setTeks(note.teks);
    setDiverifikasi(note.diverifikasi);
    setFormError(null);
    setConfirmDeleteId(null);
  };

  const handleToggleVerify = async (lokasi: Lokasi, note: BubbleNote) => {
    const nextNotes = lokasi.bubbleNotes.map((n) =>
      n.id === note.id
        ? {
            ...n,
            diverifikasi: !n.diverifikasi,
            updatedAt: new Date().toISOString(),
          }
        : n,
    );
    try {
      await saveBubbleNotesForLocation(lokasi.id, nextNotes);
      onNotesUpdated(lokasi.id, nextNotes);
      setToastMsg(
        !note.diverifikasi ? 'Catatan ditandai sudah diverifikasi' : 'Status verifikasi dilepas',
      );
    } catch {
      setToastMsg('Gagal menyinkronkan ke Firestore. Pastikan masuk sebagai Admin.');
    }
  };

  const handleDeleteNote = async (lokasi: Lokasi, noteId: string) => {
    const nextNotes = lokasi.bubbleNotes.filter((n) => n.id !== noteId);
    try {
      await saveBubbleNotesForLocation(lokasi.id, nextNotes);
      onNotesUpdated(lokasi.id, nextNotes);
      setConfirmDeleteId(null);
      if (editingNoteId === noteId) {
        resetForm();
      }
      setToastMsg('Catatan dihapus');
    } catch {
      setToastMsg('Gagal menghapus catatan di Firestore.');
    }
  };

  const handleToggleBulkSelect = (key: string) => {
    setSelectedBulkKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleBulkVerifySelected = async () => {
    if (selectedBulkKeys.size === 0) return;
    const nowIso = new Date().toISOString();
    const touchedLocations = new Map<string, BubbleNote[]>();

    for (const key of selectedBulkKeys) {
      const [lokasiId, noteId] = key.split('::');
      const lok = locations.find((l) => l.id === lokasiId);
      if (!lok) continue;
      const baseList = touchedLocations.get(lokasiId) ?? lok.bubbleNotes;
      const updatedList = baseList.map((n) =>
        n.id === noteId ? { ...n, diverifikasi: true, updatedAt: nowIso } : n,
      );
      touchedLocations.set(lokasiId, updatedList);
    }

    try {
      for (const [lokasiId, updatedNotes] of touchedLocations.entries()) {
        await saveBubbleNotesForLocation(lokasiId, updatedNotes);
        onNotesUpdated(lokasiId, updatedNotes);
      }

      setToastMsg(`${selectedBulkKeys.size} catatan ditandai terverifikasi`);
      setSelectedBulkKeys(new Set());
    } catch {
      setToastMsg('Sebagian catatan gagal disinkronkan ke Firestore.');
    }
  };

  const handleExportNotes = () => {
    const payload: Record<string, BubbleNote[]> = {};
    for (const lok of locations) {
      if (lok.bubbleNotes.length > 0) {
        payload[lok.id] = lok.bubbleNotes;
      }
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bubble-notes.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToastMsg('Semua bubble notes diekspor ke bubble-notes.json');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as unknown;
      const validIds = new Set(locations.map((l) => l.id));
      const importedMap: Record<string, BubbleNote[]> = {};

      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object') {
            const lok = item as { id?: unknown; bubbleNotes?: unknown };
            if (typeof lok.id === 'string' && validIds.has(lok.id) && Array.isArray(lok.bubbleNotes)) {
              importedMap[lok.id] = lok.bubbleNotes
                .map((n) => sanitizeBubbleNote(n))
                .filter((n): n is BubbleNote => n !== null);
            }
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [lokasiId, notes] of Object.entries(parsed as Record<string, unknown>)) {
          if (validIds.has(lokasiId) && Array.isArray(notes)) {
            importedMap[lokasiId] = notes
              .map((n) => sanitizeBubbleNote(n))
              .filter((n): n is BubbleNote => n !== null);
          }
        }
      }

      const importedLocationsCount = Object.keys(importedMap).length;
      if (importedLocationsCount === 0) {
        setToastMsg('Format JSON tidak memiliki ID lokasi yang valid');
        return;
      }

      const { synced } = await importAllBubbleNotes(importedMap);
      onBulkNotesImported(importedMap);
      const importedNotesCount = Object.values(importedMap).reduce(
        (sum, arr) => sum + arr.length,
        0,
      );
      setToastMsg(
        `Berhasil impor ${importedNotesCount} catatan di ${importedLocationsCount} lokasi${
          synced ? ' · tersinkron' : ' · tersimpan lokal'
        }`,
      );
    } catch {
      setToastMsg('File JSON tidak valid atau gagal dibaca');
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Kelola Bubble Notes
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] tabular-nums">
            Total {totalNotesCount} catatan aktif
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportNotes}
            className="unj-btn min-h-[38px] px-3.5 rounded-full bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
          >
            <Download className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
            <span>Ekspor</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="unj-btn min-h-[38px] px-3.5 rounded-full bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1"
          >
            <Upload className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
            <span>Impor</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Impor file JSON bubble notes"
          />
        </div>
      </div>

      {/* Saklar Sub-Tab Editor Lokasi vs Tabel Kelola Catatan */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-soft)]">
        <button
          type="button"
          onClick={() => setSubTab('editor')}
          aria-pressed={subTab === 'editor'}
          className={`min-h-[38px] px-3 rounded-xl text-[13px] font-bold transition-colors ${
            subTab === 'editor'
              ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Editor Lokasi
        </button>
        <button
          type="button"
          onClick={() => setSubTab('table')}
          aria-pressed={subTab === 'table'}
          className={`min-h-[38px] px-3 rounded-xl text-[13px] font-bold transition-colors ${
            subTab === 'table'
              ? 'bg-[var(--teal)] text-[var(--text-on-teal)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Kelola Catatan ({totalNotesCount})
        </button>
      </div>

      {subTab === 'editor' ? (
        <>
          <div>
            <label
              htmlFor="admin-note-lokasi"
              className="block text-[13px] font-bold text-[var(--text-primary)] mb-1"
            >
              Lokasi
            </label>
            <select
              id="admin-note-lokasi"
              value={selectedLokasi?.id ?? ''}
              onChange={(e) => {
                setSelectedLokasiId(e.target.value);
                resetForm();
                setConfirmDeleteId(null);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
            >
              {locations.map((lok) => (
                <option key={lok.id} value={lok.id}>
                  {lok.nama} ({lok.bubbleNotes.length})
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={handleSaveNote}
            className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-soft)]"
          >
            <div className="text-[13px] font-bold text-[var(--text-primary)]">
              {editingNoteId ? 'Edit Catatan' : 'Tambah Catatan Baru'}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="admin-note-kategori"
                  className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Kategori
                </label>
                <select
                  id="admin-note-kategori"
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as BubbleNoteKategori)}
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  {BUBBLE_CATEGORY_LIST.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-note-lantai"
                  className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Lantai (kosong = Area luar)
                </label>
                <input
                  id="admin-note-lantai"
                  list="admin-floor-suggestions"
                  value={lantai}
                  onChange={(e) => setLantai(e.target.value)}
                  placeholder="cth: Lantai 6"
                  className="w-full min-h-[42px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] text-[var(--text-primary)]"
                />
                <datalist id="admin-floor-suggestions">
                  {FLOOR_SUGGESTIONS.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-note-teks"
                className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Teks info (minimal 8, maks 120 karakter)
              </label>
              <textarea
                id="admin-note-teks"
                rows={2}
                maxLength={120}
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                placeholder="Contoh: Di SFD lantai 6 ada musala"
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] text-[var(--text-primary)]"
              />
              <div className="flex items-center justify-between text-[13px] text-[var(--text-secondary)] mt-0.5">
                <span>Sumber otomatis: tim</span>
                <span className="tabular-nums">{teks.trim().length}/120</span>
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)] min-h-[36px] cursor-pointer">
              <input
                type="checkbox"
                checked={diverifikasi}
                onChange={(e) => setDiverifikasi(e.target.checked)}
                className="w-4 h-4 accent-[var(--teal)]"
              />
              <span>Tandai sudah diverifikasi</span>
            </label>

            {formError && (
              <p role="alert" className="text-[13px] font-bold text-[var(--text-merah)]">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="unj-btn-primary flex-1 min-h-[44px] px-4 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Plus className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>{editingNoteId ? 'Simpan Perubahan' : 'Simpan Catatan'}</span>
              </button>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="unj-btn min-h-[44px] px-4 rounded-full bg-[var(--bg-canvas)] text-[13px] font-bold text-[var(--text-secondary)]"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          {selectedLokasi && (
            <div className="space-y-2">
              <div className="text-[13px] font-bold text-[var(--text-secondary)]">
                Catatan di {selectedLokasi.nama} ({selectedLokasi.bubbleNotes.length})
              </div>

              {selectedLokasi.bubbleNotes.length === 0 ? (
                <p className="text-[13px] text-[var(--text-secondary)] py-2">
                  Belum ada catatan untuk lokasi ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedLokasi.bubbleNotes.map((note) => {
                    const meta = BUBBLE_CATEGORY_META[note.kategori];
                    const Icon = meta.icon;
                    const confirming = confirmDeleteId === note.id;
                    return (
                      <div
                        key={note.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2 text-[var(--text-primary)] shadow-[var(--shadow-soft)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[13px] font-bold">
                              <Icon className="w-4 h-4 text-[var(--teal)] shrink-0" strokeWidth={2.25} aria-hidden="true" />
                              <span>{meta.label}</span>
                              <span>·</span>
                              <span>{formatFloorLabel(note.lantai)}</span>
                            </div>
                            <p className="text-sm font-semibold mt-1">{note.teks}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleVerify(selectedLokasi, note)}
                            className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-bold inline-flex items-center gap-1"
                          >
                            {note.diverifikasi ? (
                              <>
                                <CheckCircle2
                                  className="w-4 h-4 text-[var(--text-hijau)]"
                                  strokeWidth={2.25}
                                  aria-hidden="true"
                                />
                                <span className="text-[var(--text-hijau)]">Diverifikasi</span>
                              </>
                            ) : (
                              <>
                                <HelpCircle className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                                <span>Tandai Terverifikasi</span>
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(selectedLokasi.id, note)}
                              aria-label="Edit catatan"
                              className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[13px] font-bold inline-flex items-center gap-1"
                            >
                              <Pencil className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                              <span>Edit</span>
                            </button>

                            {!confirming ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(note.id)}
                                aria-label="Hapus catatan"
                                className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-merah)] text-[13px] font-bold inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                                <span>Hapus</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(selectedLokasi, note.id)}
                                  className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--merah)] text-[var(--text-on-merah)] text-[13px] font-bold"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] text-[13px] font-bold"
                                >
                                  Batal
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              aria-label="Filter lokasi"
              value={tableLokasiFilter}
              onChange={(e) => setTableLokasiFilter(e.target.value)}
              className="min-h-[42px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
            >
              <option value="semua">Semua Lokasi</option>
              {locations
                .filter((l) => l.bubbleNotes.length > 0)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama} ({l.bubbleNotes.length})
                  </option>
                ))}
            </select>

            <select
              aria-label="Filter kategori catatan"
              value={tableKategoriFilter}
              onChange={(e) =>
                setTableKategoriFilter(e.target.value as BubbleNoteKategori | 'semua')
              }
              className="min-h-[42px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
            >
              <option value="semua">Semua Kategori</option>
              {BUBBLE_CATEGORY_LIST.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status verifikasi"
              value={tableVerifyFilter}
              onChange={(e) =>
                setTableVerifyFilter(e.target.value as 'semua' | 'verified' | 'unverified')
              }
              className="min-h-[42px] px-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
            >
              <option value="semua">Semua Status</option>
              <option value="verified">Diverifikasi</option>
              <option value="unverified">Belum Diverifikasi</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 shadow-[var(--shadow-soft)]">
            <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
              <Filter className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
              <span className="tabular-nums">
                {allNoteRows.length} catatan cocok · {selectedBulkKeys.size} dipilih
              </span>
            </div>

            <div className="flex items-center gap-2">
              {allNoteRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedBulkKeys.size === allNoteRows.length) {
                      setSelectedBulkKeys(new Set());
                    } else {
                      setSelectedBulkKeys(new Set(allNoteRows.map((r) => r.key)));
                    }
                  }}
                  className="text-[13px] font-bold text-[var(--teal)] hover:underline"
                >
                  {selectedBulkKeys.size === allNoteRows.length ? 'Batal pilih' : 'Pilih semua'}
                </button>
              )}
              <button
                type="button"
                disabled={selectedBulkKeys.size === 0}
                onClick={handleBulkVerifySelected}
                className="unj-btn min-h-[38px] px-3.5 rounded-full bg-[var(--teal)] text-[var(--text-on-teal)] text-[13px] font-bold inline-flex items-center gap-1.5 disabled:opacity-45"
              >
                <CheckSquare className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                <span>Tandai terverifikasi</span>
              </button>
            </div>
          </div>

          {allNoteRows.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)] text-center py-4">
              Tidak ada catatan yang cocok dengan filter ini.
            </p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {allNoteRows.map(({ key, lokasi, note }) => {
                const meta = BUBBLE_CATEGORY_META[note.kategori];
                const checked = selectedBulkKeys.has(key);
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex items-start gap-2.5 shadow-[var(--shadow-soft)]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleBulkSelect(key)}
                      aria-label={`Pilih catatan ${note.teks}`}
                      className="mt-1 w-4 h-4 accent-[var(--teal)] shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[13px]">
                        <span className="font-bold text-[var(--text-primary)]">
                          {lokasi.nama} · {meta.label} · {formatFloorLabel(note.lantai)}
                        </span>
                        <span
                          className={`font-bold ${
                            note.diverifikasi
                              ? 'text-[var(--text-hijau)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {note.diverifikasi ? 'Diverifikasi' : 'Belum diverifikasi'}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)]">{note.teks}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(lokasi.id, note)}
                      aria-label={`Edit catatan di ${lokasi.nama}`}
                      className="min-h-[36px] px-3 rounded-full border border-[var(--border-subtle)] text-[13px] font-bold text-[var(--text-primary)] shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-[420px] w-[calc(100%-2rem)] rounded-2xl unj-card bg-[var(--teal)] text-[var(--text-on-teal)] px-4 py-2.5 text-[13px] font-bold text-center"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
