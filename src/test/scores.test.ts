import { describe, expect, test } from "bun:test";
import {
  loadScores,
  MAX_SCORES,
  placed,
  rank,
  recordScore,
  resetScores,
  storageKey,
  type ScoreEntry,
  type ScoreStore,
} from "../game/scores.ts";

const DIFFICULTY = "normal";

function fakeStore(initial?: string): ScoreStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(storageKey(DIFFICULTY), initial);
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const entry = (score: number, moves: number, at = 1): ScoreEntry => ({ score, moves, at });

describe("rank", () => {
  test("puts the lowest score first", () => {
    const table = rank([entry(90, 4), entry(10, 30), entry(50, 2)]);
    expect(table.map((e) => e.score)).toEqual([10, 50, 90]);
  });

  test("breaks a tied score on the fewer moves", () => {
    const table = rank([entry(40, 12), entry(40, 3), entry(40, 7)]);
    expect(table.map((e) => e.moves)).toEqual([3, 7, 12]);
  });

  test("keeps only the top five", () => {
    const table = rank(Array.from({ length: 9 }, (_, i) => entry(i * 10, 1, i)));
    expect(table).toHaveLength(MAX_SCORES);
    expect(table.at(-1)!.score).toBe(40);
  });
});

describe("persistence", () => {
  test("a recorded run survives a reload", () => {
    const store = fakeStore();
    recordScore(store, DIFFICULTY, entry(70, 9, 100));

    expect(loadScores(store, DIFFICULTY)).toEqual([entry(70, 9, 100)]);
  });

  test("a worse run is dropped once the table is full", () => {
    const store = fakeStore();
    for (let i = 0; i < MAX_SCORES; i++) recordScore(store, DIFFICULTY, entry(i * 10, 1, i));

    const table = recordScore(store, DIFFICULTY, entry(999, 1, 50));

    expect(table).toHaveLength(MAX_SCORES);
    expect(table.some((e) => e.score === 999)).toBe(false);
    expect(loadScores(store, DIFFICULTY)).toHaveLength(MAX_SCORES);
  });

  test("placed() reports whether the run made the table", () => {
    const store = fakeStore();
    for (let i = 0; i < MAX_SCORES; i++) recordScore(store, DIFFICULTY, entry(10 + i, 1, i));

    const good = entry(1, 1, 99);
    expect(placed(recordScore(store, DIFFICULTY, good), good)).toBe(true);

    const bad = entry(500, 1, 100);
    expect(placed(recordScore(store, DIFFICULTY, bad), bad)).toBe(false);
  });

  test("reset empties the table", () => {
    const store = fakeStore();
    recordScore(store, DIFFICULTY, entry(5, 5, 1));
    resetScores(store, DIFFICULTY);

    expect(loadScores(store, DIFFICULTY)).toEqual([]);
  });
});

describe("bad input", () => {
  test("unparseable storage reads as empty", () => {
    expect(loadScores(fakeStore("not json"), DIFFICULTY)).toEqual([]);
  });

  test("entries with missing fields are discarded", () => {
    const store = fakeStore(JSON.stringify([{ score: 10 }, { score: 3, moves: 2, at: 1 }]));
    expect(loadScores(store, DIFFICULTY)).toEqual([entry(3, 2, 1)]);
  });

  test("a store that throws degrades to no history", () => {
    const hostile: ScoreStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };

    expect(loadScores(hostile, DIFFICULTY)).toEqual([]);
    expect(() => recordScore(hostile, DIFFICULTY, entry(1, 1))).not.toThrow();
    expect(() => resetScores(hostile, DIFFICULTY)).not.toThrow();
  });

  test("no store at all is fine", () => {
    expect(loadScores(null, DIFFICULTY)).toEqual([]);
    expect(recordScore(null, DIFFICULTY, entry(4, 4, 4))).toEqual([entry(4, 4, 4)]);
  });
});

describe("per-difficulty tables", () => {
  test("each difficulty keeps its own list", () => {
    const store = fakeStore();
    recordScore(store, "easy", entry(10, 2, 1));
    recordScore(store, "hard", entry(90, 40, 2));

    expect(loadScores(store, "easy")).toEqual([entry(10, 2, 1)]);
    expect(loadScores(store, "hard")).toEqual([entry(90, 40, 2)]);
    expect(loadScores(store, "normal")).toEqual([]);
  });

  test("resetting one difficulty leaves the others alone", () => {
    const store = fakeStore();
    recordScore(store, "easy", entry(10, 2, 1));
    recordScore(store, "hard", entry(90, 40, 2));

    resetScores(store, "easy");

    expect(loadScores(store, "easy")).toEqual([]);
    expect(loadScores(store, "hard")).toHaveLength(1);
  });
});
