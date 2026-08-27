import { COLORS, type BubbleColor } from "./constants.ts";

export type DifficultyId = "easy" | "normal" | "hard";

export interface Difficulty {
  id: DifficultyId;
  label: string;
  /**
   * Wall bounces the aim guide may follow. Reading the rebound is part of the
   * challenge, so harder boards show fewer of them; every board then draws the
   * same GUIDE_STUB past the last one.
   */
  guideBounces: number;
  /** The palette this board deals from — the first N of the full colour list. */
  colors: readonly BubbleColor[];
  /** Columns in an even row; odd rows hold one fewer. */
  cols: number;
}

/** Wider boards leave more room to manoeuvre but take longer to clear. */
export const DIFFICULTIES: readonly Difficulty[] = [
  {
    id: "easy",
    label: "Easy",
    colors: COLORS.slice(0, 5),
    cols: 14,
    guideBounces: 3,
  },
  {
    id: "normal",
    label: "Normal",
    colors: COLORS.slice(0, 6),
    cols: 16,
    guideBounces: 2,
  },
  {
    id: "hard",
    label: "Hard",
    colors: COLORS.slice(0, 7),
    cols: 18,
    guideBounces: 1,
  },
];

export const DEFAULT_DIFFICULTY: Difficulty = DIFFICULTIES[1]!;

export function difficultyById(id: string | null): Difficulty {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DEFAULT_DIFFICULTY;
}
