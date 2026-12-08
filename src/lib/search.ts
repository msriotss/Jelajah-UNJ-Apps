import type {
  BubbleNoteKategori,
  Kategori,
  Lokasi,
  SearchHighlightPart,
  SearchResultItem,
  Zona,
} from '../types';

export interface SearchFilterOptions {
  query: string;
  kategori?: Kategori | 'semua';
  subKategori?: string | 'semua';
  zona?: Zona | 'semua';
  noteKategori?: BubbleNoteKategori | 'semua';
}

const NOISE_WORDS = new Set(['gedung', 'fakultas', 'kantin']);

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripNoiseWords(normalized: string): string {
  if (!normalized) {
    return '';
  }
  const tokens = normalized.split(' ').filter(Boolean);
  const meaningful = tokens.filter((token) => !NOISE_WORDS.has(token));
  return meaningful.length > 0 ? meaningful.join(' ') : normalized;
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= n; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[n];
}

function getMaxEditDistance(word: string): number {
  return word.length <= 5 ? 1 : 2;
}

function scoreLocationMatch(lokasi: Lokasi, rawQuery: string): SearchResultItem | null {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) {
    return { lokasi, score: 1, matchedText: null };
  }

  const strippedQuery = stripNoiseWords(normQuery);
  const normNama = normalizeSearchText(lokasi.nama);
  const strippedNama = stripNoiseWords(normNama);
  const namaTokens = normNama.split(' ').filter(Boolean);
  const strippedTokens = strippedNama.split(' ').filter(Boolean);
  const normAliases = lokasi.alias.map((a) => normalizeSearchText(a)).filter(Boolean);

  // 1. Cocok persis (skor tertinggi)
  if (normNama === normQuery || strippedNama === strippedQuery) {
    return { lokasi, score: 100, matchedText: strippedQuery };
  }

  // 2. Diawali kata kunci
  if (normNama.startsWith(normQuery) || strippedNama.startsWith(strippedQuery)) {
    return { lokasi, score: 85, matchedText: strippedQuery };
  }
  if (
    namaTokens.some((t) => t.startsWith(normQuery)) ||
    strippedTokens.some((t) => t.startsWith(strippedQuery))
  ) {
    return { lokasi, score: 78, matchedText: strippedQuery };
  }

  // 3. Mengandung kata kunci di nama
  if (normNama.includes(normQuery) || strippedNama.includes(strippedQuery)) {
    return { lokasi, score: 65, matchedText: strippedQuery };
  }

  // 4. Cocok alias
  for (const alias of normAliases) {
    if (alias === normQuery || alias === strippedQuery) {
      return { lokasi, score: 56, matchedText: alias };
    }
    if (alias.startsWith(strippedQuery) || alias.includes(strippedQuery)) {
      return { lokasi, score: 50, matchedText: alias };
    }
  }

  // 4b. Cocok fakultas / unit atau deskripsi singkat
  const normUnit = lokasi.fakultasUnit ? normalizeSearchText(lokasi.fakultasUnit) : '';
  const normDesc = lokasi.deskripsi ? normalizeSearchText(lokasi.deskripsi) : '';
  if (normUnit && (normUnit.includes(normQuery) || normUnit.includes(strippedQuery))) {
    return { lokasi, score: 44, matchedText: strippedQuery };
  }
  if (normDesc && (normDesc.includes(normQuery) || normDesc.includes(strippedQuery))) {
    return { lokasi, score: 40, matchedText: strippedQuery };
  }

  // 5. Toleran salah ketik (jarak edit maks 1 untuk <=5 huruf, 2 untuk >5 huruf)
  const queryTokens = strippedQuery.split(' ').filter(Boolean);
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestMatchedToken: string | null = null;

  for (const qToken of queryTokens) {
    if (qToken.length < 3) {
      continue;
    }
    const maxDist = getMaxEditDistance(qToken);
    const candidates = [...strippedTokens, ...normAliases, strippedNama];
    for (const candidate of candidates) {
      if (Math.abs(candidate.length - qToken.length) > maxDist) {
        continue;
      }
      const dist = levenshteinDistance(qToken, candidate);
      if (dist <= maxDist && dist < bestDistance) {
        bestDistance = dist;
        bestMatchedToken = candidate;
      }
    }
  }

  if (bestDistance <= 2 && bestMatchedToken !== null) {
    return {
      lokasi,
      score: 35 - bestDistance * 5,
      matchedText: bestMatchedToken,
    };
  }

  return null;
}

export function filterLocations(
  locations: Lokasi[],
  options: Omit<SearchFilterOptions, 'query'>,
): Lokasi[] {
  const kategoriFilter = options.kategori ?? 'semua';
  const subKategoriFilter = options.subKategori ?? 'semua';
  const zonaFilter = options.zona ?? 'semua';
  const noteKategoriFilter = options.noteKategori ?? 'semua';

  return locations.filter((lokasi) => {
    if (kategoriFilter !== 'semua' && lokasi.kategori !== kategoriFilter) {
      return false;
    }
    if (
      kategoriFilter === 'fasilitas' &&
      subKategoriFilter !== 'semua' &&
      lokasi.subKategori !== subKategoriFilter
    ) {
      return false;
    }
    if (zonaFilter !== 'semua' && lokasi.zona !== zonaFilter) {
      return false;
    }
    if (
      noteKategoriFilter !== 'semua' &&
      !lokasi.bubbleNotes.some((note) => note.kategori === noteKategoriFilter)
    ) {
      return false;
    }
    return true;
  });
}

export function searchLocationsRanked(
  locations: Lokasi[],
  options: SearchFilterOptions,
): SearchResultItem[] {
  const preFiltered = filterLocations(locations, options);
  const normQuery = normalizeSearchText(options.query);

  if (!normQuery) {
    return [...preFiltered]
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
      .map((lokasi) => ({ lokasi, score: 1, matchedText: null }));
  }

  const results: SearchResultItem[] = [];
  for (const lokasi of preFiltered) {
    const match = scoreLocationMatch(lokasi, options.query);
    if (match) {
      results.push(match);
    }
  }

  return results.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.lokasi.nama.localeCompare(b.lokasi.nama, 'id');
  });
}

export function searchLocations(
  locations: Lokasi[],
  options: SearchFilterOptions,
): Lokasi[] {
  return searchLocationsRanked(locations, options).map((item) => item.lokasi);
}

export function getTopSearchSuggestions(
  locations: Lokasi[],
  options: SearchFilterOptions,
  limit = 8,
): Record<Kategori, SearchResultItem[]> {
  const ranked = searchLocationsRanked(locations, options).slice(0, limit);
  const grouped: Record<Kategori, SearchResultItem[]> = {
    gedung: [],
    fnb: [],
    fasilitas: [],
  };

  for (const item of ranked) {
    grouped[item.lokasi.kategori].push(item);
  }

  return grouped;
}

export function getHighlightParts(
  text: string,
  query: string,
): SearchHighlightPart[] {
  const normQuery = stripNoiseWords(normalizeSearchText(query));
  if (!normQuery) {
    return [{ text, matched: false }];
  }

  const lowerText = text.toLowerCase();
  const terms = normQuery.split(' ').filter((t) => t.length >= 2);
  let matchIndex = -1;
  let matchLength = 0;

  const fullIndex = lowerText.indexOf(normQuery);
  if (fullIndex !== -1) {
    matchIndex = fullIndex;
    matchLength = normQuery.length;
  } else {
    for (const term of terms) {
      const idx = lowerText.indexOf(term);
      if (idx !== -1) {
        matchIndex = idx;
        matchLength = term.length;
        break;
      }
    }
  }

  if (matchIndex === -1 || matchLength === 0) {
    return [{ text, matched: false }];
  }

  const parts: SearchHighlightPart[] = [];
  if (matchIndex > 0) {
    parts.push({ text: text.slice(0, matchIndex), matched: false });
  }
  parts.push({
    text: text.slice(matchIndex, matchIndex + matchLength),
    matched: true,
  });
  if (matchIndex + matchLength < text.length) {
    parts.push({ text: text.slice(matchIndex + matchLength), matched: false });
  }
  return parts;
}

export function getAllBubbleNotesWithLocation(locations: Lokasi[]) {
  return locations.flatMap((lokasi) =>
    lokasi.bubbleNotes.map((note) => ({
      lokasi,
      note,
    })),
  );
}
