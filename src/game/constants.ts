export const BUBBLE_RADIUS = 18;
/**
 * A bubble in flight is treated as smaller than one at rest, both for
 * collisions and on screen. A resting bubble exactly fills the gap between two
 * cells, leaving no room for error; at 55% the hit distance drops to 27.9px
 * against a 36px cell spacing, so a shot has about 8px of room either side of a
 * one-cell channel. It can never slip between two *touching* bubbles, however
 * small it gets — their surfaces meet, so there is no aperture at all.
 */
export const PROJECTILE_RADIUS = BUBBLE_RADIUS * 0.55;
/** Centre distance at which a shot is considered to have hit a resting bubble. */
export const HIT_DISTANCE = BUBBLE_RADIUS + PROJECTILE_RADIUS;
export const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3);

/** Rows that fit on a board of the usual height before the player loses. */
export const STANDARD_ROWS = 17;
/** A new board starts half full, measured against the rows that fit on it. */
export const START_FILL = 0.5;
export function startRows(rows: number): number {
  return Math.round(rows * START_FILL);
}
/**
 * Both sides of the pressure rule scale with how many colours are left, so the
 * board gets harsher as it simplifies: the player gets `colours + 1` misses of
 * grace, and each push deals `palette - colours + 1` rows.
 */
export const MISS_GRACE = 1;
export const ROWS_PER_PUSH_BASE = 1;

/** Bubbles at or below this y are close enough to the launcher to lose. */
export function deathLine(rows: number): number {
  return rows * ROW_HEIGHT;
}

/** Room kept below the last row for the launcher and the readouts. */
export const LAUNCHER_SPACE = 90;

export function boardHeight(rows: number): number {
  return deathLine(rows) + LAUNCHER_SPACE;
}

/**
 * Playfield width: `cols` full cells plus the half cell that the indent of every
 * odd row needs. Without that half column an odd row's last bubble would hang
 * over the wall, so odd rows had to hold one fewer — and every row shift then
 * pushed the last even-row bubble off a board with no room for it.
 */
export function boardWidth(cols: number): number {
  return cols * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS;
}

export function canvasWidth(cols: number): number {
  return boardWidth(cols) + SIDEBAR_WIDTH;
}

/** Gutter to the right of the playfield holding the remaining-colours indicator. */
export const SIDEBAR_WIDTH = 92;

export const PROJECTILE_SPEED = 900; // px per second
/**
 * How far a shot moves between collision checks, both while it is flying and
 * while its landing is being predicted for the lens. Fine enough that the two
 * agree on the cell a shot fills, and that nothing tunnels through the pack.
 */
export const TRACE_STEP = 1;
export const MIN_AIM_ANGLE = 0.12; // radians away from horizontal

/**
 * The usual length of aim guide drawn past the last bounce a board allows —
 * enough to read which way the shot leaves the wall, not enough to follow it
 * home. Boards that show no bounces at all use a longer one of their own.
 */
export const GUIDE_STUB = 68;

/**
/**
 * Colours chosen to stay apart on more than one axis: the first six are vivid
 * hues spread around the wheel, and no two that sit near each other in hue
 * share a brightness. Six is about as many hues as stay reliably separable at
 * bubble size, so the last two are deliberately *desaturated* instead — a
 * neutral and a warm brown, which no vivid hue can be mistaken for. Order
 * matters: difficulties take the first N.
 */
export const COLORS = [
  "#f2353c", // red      - vivid, dark
  "#ffd400", // yellow   - vivid, lightest
  "#19b34a", // green    - vivid, deep
  "#1f6ef7", // blue     - vivid, dark
  "#d23bd6", // magenta  - vivid, mid
  "#67e8f9", // ice      - vivid, light and pale
  "#9ca3af", // slate    - near-neutral grey, mid-light
  "#a9713d", // bronze   - desaturated warm, dark
] as const;
export type BubbleColor = (typeof COLORS)[number];

/**
 * The lens a touch gets while aiming: a magnified disc of the cell the shot
 * would fill, drawn in a strip above the board. A finger has no hover and
 * covers what it points at, and at phone size a bubble is a few pixels across,
 * so the shot is aimed at something the player cannot quite see.
 */
export const LENS_RADIUS = 96;
export const LENS_ZOOM = 2.2;
/**
 * Room kept above the board for the lens to sit in, so it magnifies the landing
 * without covering the pack around it. Reserved for as long as the lens is
 * switched on, whether or not one is showing — a strip that came and went would
 * resize the board mid-aim.
 */
export const LENS_HEADROOM = LENS_RADIUS * 2 + 24;

/** Same-colour bubbles that must touch for the cluster to pop. */
export const MATCH_SIZE = 3;
