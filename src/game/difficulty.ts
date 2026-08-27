import { COLORS, type BubbleColor } from "./constants.ts";

export type DifficultyId = "easy" | "normal" | "hard";

/** How far the aim guide is allowed to predict. */
export interface AimGuide {
  /** Wall bounces the line may follow. */
  bounces: number;
  /**
   * Pixels drawn beyond the last allowed bounce. Zero stops the line dead on
   * the wall; Infinity lets it run on until it meets a bubble or the ceiling.
   */
  tail: number;
}

export interface Difficulty {
  id: DifficultyId;
  label: string;
  /** Reading the rebound is part of the challenge, so harder boards show less of it. */
  guide: AimGuide;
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
    guide: { bounces: 3, tail: Infinity },
  },
  {
    id: "normal",
    label: "Normal",
    colors: COLORS.slice(0, 6),
    cols: 16,
    guide: { bounces: 2, tail: 0 },
  },
  {
    id: "hard",
    label: "Hard",
    colors: COLORS.slice(0, 7),
    cols: 18,
    guide: { bounces: 1, tail: 42 },
  },
];

export const DEFAULT_DIFFICULTY: Difficulty = DIFFICULTIES[1]!;

export function difficultyById(id: string | null): Difficulty {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DEFAULT_DIFFICULTY;
}
