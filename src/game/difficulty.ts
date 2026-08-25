import { COLORS, type BubbleColor } from "./constants.ts";

export type DifficultyId = "easy" | "normal" | "hard";

export interface Difficulty {
  id: DifficultyId;
  label: string;
  /** The palette this board deals from — the first N of the full colour list. */
  colors: readonly BubbleColor[];
  /** Columns in an even row; odd rows hold one fewer. */
  cols: number;
}

/** Wider boards leave more room to manoeuvre but take longer to clear. */
export const DIFFICULTIES: readonly Difficulty[] = [
  { id: "easy", label: "Easy", colors: COLORS.slice(0, 5), cols: 11 },
  { id: "normal", label: "Normal", colors: COLORS.slice(0, 6), cols: 12 },
  { id: "hard", label: "Hard", colors: COLORS.slice(0, 7), cols: 13 },
];

export const DEFAULT_DIFFICULTY: Difficulty = DIFFICULTIES[1]!;

export function difficultyById(id: string | null): Difficulty {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? DEFAULT_DIFFICULTY;
}
