import type { AimMode } from "./aiming.ts";
import type { ScoreStore } from "./scores.ts";

/**
 * The landing lens is optional, and can be made to wait. A delay means only an
 * aim the player is still thinking about brings the lens up: a shot taken
 * straight off never sees it, and the board is never covered for a player who
 * did not want the help.
 */
export interface LensSettings {
  enabled: boolean;
  /** Seconds a touch must be held before the lens appears. */
  delay: number;
}

/** The delays the setting offers, in seconds. */
export const LENS_DELAY_STEP = 0.5;
export const LENS_DELAY_MAX = 2;
export const LENS_DELAYS: number[] = Array.from(
  { length: LENS_DELAY_MAX / LENS_DELAY_STEP + 1 },
  (_, i) => i * LENS_DELAY_STEP,
);

export const DEFAULT_LENS: LensSettings = { enabled: true, delay: 0 };
export const LENS_KEY = "bubble-shooter.lens";

/** Rounds a delay onto the nearest step offered, and into range. */
export function lensDelay(value: unknown): number {
  const seconds = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(seconds)) return DEFAULT_LENS.delay;
  const stepped = Math.round(seconds / LENS_DELAY_STEP) * LENS_DELAY_STEP;
  return Math.min(Math.max(stepped, 0), LENS_DELAY_MAX);
}

/** Anything unreadable falls back to the default rather than to nothing. */
export function readLens(raw: string | null): LensSettings {
  if (!raw) return { ...DEFAULT_LENS };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { ...DEFAULT_LENS };
    const settings = parsed as Record<string, unknown>;
    return {
      enabled: typeof settings.enabled === "boolean" ? settings.enabled : DEFAULT_LENS.enabled,
      delay: lensDelay(settings.delay),
    };
  } catch {
    return { ...DEFAULT_LENS };
  }
}

export function loadLens(store: ScoreStore | null): LensSettings {
  if (!store) return { ...DEFAULT_LENS };
  try {
    return readLens(store.getItem(LENS_KEY));
  } catch {
    return { ...DEFAULT_LENS };
  }
}

export function saveLens(store: ScoreStore | null, settings: LensSettings): void {
  if (!store) return;
  try {
    store.setItem(LENS_KEY, JSON.stringify(settings));
  } catch {
    // Not remembering the choice is harmless.
  }
}

export const DEFAULT_AIM: AimMode = "release";
export const AIM_KEY = "bubble-shooter.aim";

/** Anything that is not one of the two modes reads as the default. */
export function readAim(raw: string | null): AimMode {
  return raw === "button" || raw === "release" ? raw : DEFAULT_AIM;
}

export function loadAim(store: ScoreStore | null): AimMode {
  if (!store) return DEFAULT_AIM;
  try {
    return readAim(store.getItem(AIM_KEY));
  } catch {
    return DEFAULT_AIM;
  }
}

export function saveAim(store: ScoreStore | null, mode: AimMode): void {
  if (!store) return;
  try {
    store.setItem(AIM_KEY, mode);
  } catch {
    // Not remembering the choice is harmless.
  }
}
