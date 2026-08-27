import { COLORS, GUIDE_STUB, STANDARD_ROWS, type BubbleColor } from "./constants.ts";

export type DifficultyId = "easy" | "normal" | "hard" | "extra-hard";

export interface Difficulty {
  id: DifficultyId;
  label: string;
  /**
   * Wall bounces the aim guide may follow. Reading the rebound is part of the
   * challenge, so harder boards show fewer of them; every board then draws the
   * same GUIDE_STUB past the last one.
   */
  guideBounces: number;
  /** Pixels of guide drawn past the last bounce; all there is when no bounces are shown. */
  guideStub: number;
  /** The palette this board deals from — the first N of the full colour list. */
  colors: readonly BubbleColor[];
  /** Columns in an even row; odd rows hold one fewer. */
  cols: number;
  /** Rows that fit before the pack reaches the launcher — taller boards give more room. */
  rows: number;
}

/** Wider boards leave more room to manoeuvre but take longer to clear. */
export const DIFFICULTIES: readonly Difficulty[] = [
  {
    id: "easy",
    label: "Easy",
    colors: COLORS.slice(0, 5),
    cols: 14,
    rows: STANDARD_ROWS,
    guideBounces: 3,
    guideStub: GUIDE_STUB,
  },
  {
    id: "normal",
    label: "Normal",
    colors: COLORS.slice(0, 6),
    cols: 16,
    rows: STANDARD_ROWS,
    guideBounces: 2,
    guideStub: GUIDE_STUB,
  },
  {
    id: "hard",
    label: "Hard",
    colors: COLORS.slice(0, 7),
    cols: 18,
    rows: STANDARD_ROWS,
    guideBounces: 1,
    guideStub: GUIDE_STUB,
  },
  {
    id: "extra-hard",
    label: "Extra Hard",
    colors: COLORS.slice(0, 8),
    cols: 20,
    // Four rows taller: more room to work in, and further for the pack to fall.
    rows: STANDARD_ROWS + 4,
    // No rebound is predicted at all — just a stub off the launcher, long
    // enough to set the angle by.
    guideBounces: 0,
    guideStub: 96,
  },
];

export const DEFAULT_DIFFICULTY: Difficulty = DIFFICULTIES[1]!;

export function difficultyById(id: string | null): Difficulty {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DEFAULT_DIFFICULTY;
}
