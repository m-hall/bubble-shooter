export const BUBBLE_RADIUS = 18;
export const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3);

/** Columns in an even (non-indented) row. Odd rows hold one fewer. */
export const COLS = 12;
/** Total rows that fit on the board before the player loses. */
export const ROWS = 17;
/** Rows filled with bubbles when a game starts. */
export const START_ROWS = 5;
/**
 * Both sides of the pressure rule scale with how many colours are left, so the
 * board gets harsher as it simplifies: the player gets `colours + 1` misses of
 * grace, and each push deals `palette - colours + 1` rows.
 */
export const MISS_GRACE = 1;
export const ROWS_PER_PUSH_BASE = 1;

export const BOARD_WIDTH = COLS * BUBBLE_RADIUS * 2;
export const BOARD_HEIGHT = 620;

/** Gutter to the right of the playfield holding the remaining-colours indicator. */
export const SIDEBAR_WIDTH = 92;
export const CANVAS_WIDTH = BOARD_WIDTH + SIDEBAR_WIDTH;

/** Bubbles at or below this y are close enough to the launcher to lose. */
export const DEATH_LINE = BOARD_HEIGHT - 90;

export const PROJECTILE_SPEED = 900; // px per second
export const MIN_AIM_ANGLE = 0.12; // radians away from horizontal

/**
 * Six hues chosen to stay apart on two axes at once: they are spread around the
 * wheel, and no two that sit near each other in hue share a brightness, so a
 * bubble is identifiable even at a glance or with colour-vision deficiency.
 */
export const COLORS = [
  "#f2353c", // red      - dark, saturated
  "#ffd400", // yellow   - lightest
  "#19b34a", // green    - mid, deep
  "#1f6ef7", // blue     - dark
  "#d23bd6", // magenta  - mid
  "#67e8f9", // ice      - light, pale
] as const;
export type BubbleColor = (typeof COLORS)[number];

/** Same-colour bubbles that must touch for the cluster to pop. */
export const MATCH_SIZE = 3;
