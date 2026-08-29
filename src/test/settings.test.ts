import { describe, expect, test } from "bun:test";
import {
  DEFAULT_AIM,
  DEFAULT_LENS,
  LENS_DELAYS,
  LENS_DELAY_MAX,
  LENS_DELAY_STEP,
  LENS_KEY,
  lensDelay,
  loadAim,
  loadLens,
  readAim,
  readLens,
  saveAim,
  saveLens,
} from "../game/settings.ts";
import type { ScoreStore } from "../game/scores.ts";

function fakeStore(seed: Record<string, string> = {}): ScoreStore {
  const values = new Map(Object.entries(seed));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

describe("lens delays on offer", () => {
  test("half-second steps from none to two seconds", () => {
    expect(LENS_DELAYS).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(LENS_DELAY_STEP).toBe(0.5);
    expect(LENS_DELAY_MAX).toBe(2);
  });

  test("anything off a step lands on the nearest one, inside the range", () => {
    expect(lensDelay(0.7)).toBe(0.5);
    expect(lensDelay(0.8)).toBe(1);
    expect(lensDelay("1.5")).toBe(1.5);
    expect(lensDelay(-3)).toBe(0);
    expect(lensDelay(9)).toBe(2);
  });

  test("a value that is no delay at all falls back to the default", () => {
    expect(lensDelay("nonsense")).toBe(DEFAULT_LENS.delay);
    expect(lensDelay(undefined)).toBe(DEFAULT_LENS.delay);
    expect(lensDelay(Number.NaN)).toBe(DEFAULT_LENS.delay);
  });
});

describe("remembering the setting", () => {
  test("a saved setting comes back as it went in", () => {
    const store = fakeStore();
    saveLens(store, { enabled: false, delay: 1.5 });
    expect(loadLens(store)).toEqual({ enabled: false, delay: 1.5 });
  });

  test("nothing saved yet means the lens is on and waits for nothing", () => {
    expect(loadLens(fakeStore())).toEqual({ enabled: true, delay: 0 });
    expect(loadLens(null)).toEqual({ enabled: true, delay: 0 });
  });

  test("a corrupt or half-written setting still reads as something usable", () => {
    expect(readLens("{{{")).toEqual(DEFAULT_LENS);
    expect(readLens("null")).toEqual(DEFAULT_LENS);
    expect(readLens('{"enabled":false}')).toEqual({ enabled: false, delay: 0 });
    expect(readLens('{"delay":11}')).toEqual({ enabled: true, delay: 2 });
    expect(readLens('{"enabled":"yes","delay":"1"}')).toEqual({ enabled: true, delay: 1 });
  });

  test("a store that throws on every touch is simply not remembered", () => {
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

    expect(loadLens(hostile)).toEqual(DEFAULT_LENS);
    expect(() => saveLens(hostile, { enabled: false, delay: 2 })).not.toThrow();
  });

  test("it is kept under its own key, clear of the score tables", () => {
    const store = fakeStore();
    saveLens(store, { enabled: true, delay: 2 });
    expect(store.getItem(LENS_KEY)).toContain("2");
  });
});

describe("remembering how a touch fires", () => {
  test("either mode survives a round trip", () => {
    const store = fakeStore();
    saveAim(store, "button");
    expect(loadAim(store)).toBe("button");
    saveAim(store, "release");
    expect(loadAim(store)).toBe("release");
  });

  test("nothing saved, or nonsense saved, means lifting the finger fires", () => {
    expect(DEFAULT_AIM).toBe("release");
    expect(loadAim(fakeStore())).toBe("release");
    expect(loadAim(null)).toBe("release");
    expect(readAim("trigger")).toBe("release");
    expect(readAim("")).toBe("release");
  });
});
