/**
 * Top-five table, persisted in local storage. Lower is better on both axes:
 * entries rank by score first, then by the moves it took to get there.
 */
export interface ScoreEntry {
  score: number;
  moves: number;
  /** Epoch milliseconds, used only to break exact ties in favour of the earlier run. */
  at: number;
}

export const MAX_SCORES = 5;
export const STORAGE_KEY = "bubble-shooter.scores";

/** The slice of the Storage API this module needs, so tests can pass a fake. */
export interface ScoreStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function rank(entries: readonly ScoreEntry[]): ScoreEntry[] {
  return [...entries]
    .sort((a, b) => a.score - b.score || a.moves - b.moves || a.at - b.at)
    .slice(0, MAX_SCORES);
}

function isEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    Number.isFinite(entry.score) && Number.isFinite(entry.moves) && Number.isFinite(entry.at)
  );
}

/** Never throws: a corrupt or unavailable store reads as an empty table. */
export function loadScores(store: ScoreStore | null): ScoreEntry[] {
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return rank(parsed.filter(isEntry));
  } catch {
    return [];
  }
}

/** Adds a run and returns the table it produced, whether or not the run placed. */
export function recordScore(store: ScoreStore | null, entry: ScoreEntry): ScoreEntry[] {
  const table = rank([...loadScores(store), entry]);
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(table));
    } catch {
      // A full or blocked store just means this run is not remembered.
    }
  }
  return table;
}

export function resetScores(store: ScoreStore | null): void {
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do — the table is already unreachable.
  }
}

/** True when the run earns a place in the table it produced. */
export function placed(table: readonly ScoreEntry[], entry: ScoreEntry): boolean {
  return table.some((e) => e.at === entry.at && e.score === entry.score && e.moves === entry.moves);
}
