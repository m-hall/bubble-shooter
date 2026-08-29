import {
  boardHeight,
  boardWidth,
  BUBBLE_RADIUS,
  HIT_DISTANCE,
  COLORS,
  deathLine,
  MATCH_SIZE,
  MIN_AIM_ANGLE,
  PROJECTILE_RADIUS,
  PROJECTILE_SPEED,
  MISS_GRACE,
  ROW_HEIGHT,
  ROWS_PER_PUSH_BASE,
  startRows,
  TRACE_STEP,
  type BubbleColor,
} from "./constants.ts";
import {
  cellCenter,
  colorsInPlay,
  createGrid,
  findCluster,
  findFloating,
  lowestBubbleY,
  snapTarget,
  type Cell,
  type Grid,
} from "./grid.ts";
import { DEFAULT_DIFFICULTY, type Difficulty } from "./difficulty.ts";
import { createRng, pick } from "./rng.ts";

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
  life: number;
}

export type Status = "aiming" | "flying" | "won" | "lost";

export interface GameState {
  difficulty: Difficulty;
  /** Playfield width in pixels, fixed by the difficulty's column count. */
  width: number;
  /** Playfield height in pixels, fixed by the difficulty's row count. */
  height: number;
  /** Bubbles reaching this y end the game. */
  deathLine: number;
  launcher: { x: number; y: number };
  grid: Grid;
  projectile: Projectile | null;
  current: BubbleColor;
  next: BubbleColor;
  particles: Particle[];
  score: number;
  /** Shots fired this run — the second, tie-breaking half of a score. */
  moves: number;
  /** Misses banked since the last push; the target it races moves with the palette. */
  missesSincePush: number;
  status: Status;
  aim: number; // radians, measured from +x axis; always pointing upward
  rng: () => number;
}

/**
 * Colours still in circulation: everything on the board, plus whatever the
 * launcher is holding. Once the last bubble of a colour pops it is gone for
 * good — nothing can put it back, so it stops being dealt.
 */
export function availableColors(state: {
  difficulty: Difficulty;
  grid: Grid;
  current?: BubbleColor;
  next?: BubbleColor;
}): BubbleColor[] {
  const live = new Set(colorsInPlay(state.grid));
  if (state.current) live.add(state.current);
  if (state.next) live.add(state.next);
  return state.difficulty.colors.filter((color) => live.has(color));
}

function randomColor(
  state: Pick<GameState, "grid" | "rng" | "difficulty"> & Partial<GameState>,
): BubbleColor {
  const available = availableColors(state);
  return pick(available.length > 0 ? available : state.difficulty.colors, state.rng);
}

export function createGame(difficulty: Difficulty = DEFAULT_DIFFICULTY, seed = 1): GameState {
  const rng = createRng(seed);
  const rows = difficulty.rows;
  const grid = createGrid(rows, difficulty.cols);

  for (let row = 0; row < startRows(rows); row++) {
    for (let col = 0; col < difficulty.cols; col++) {
      grid[row]![col] = { color: pick(difficulty.colors, rng) };
    }
  }

  const width = boardWidth(difficulty.cols);
  const height = boardHeight(rows);
  const seedState = { grid, rng, difficulty };
  const state: GameState = {
    difficulty,
    width,
    height,
    deathLine: deathLine(rows),
    launcher: { x: width / 2, y: height - 40 },
    grid,
    projectile: null,
    current: randomColor(seedState),
    next: randomColor(seedState),
    particles: [],
    score: 0,
    moves: 0,
    missesSincePush: 0,
    status: "aiming",
    aim: -Math.PI / 2,
    rng,
  };
  return state;
}

/**
 * Misses of grace before the ceiling pushes: one more than the colours still in
 * play, so a board down to its last two colours gives almost no slack.
 */
export function missesUntilNewRow(state: GameState): number {
  return availableColors(state).length + MISS_GRACE;
}

/** Misses left before the next push — recomputed, so retiring a colour tightens it at once. */
export function missesRemaining(state: GameState): number {
  return Math.max(0, missesUntilNewRow(state) - state.missesSincePush);
}

/**
 * Rows dealt per push, inverse to the colours left: one row while the whole
 * palette is live, up to a full palette's worth once a single colour remains.
 */
export function rowsPerPush(state: GameState): number {
  return state.difficulty.colors.length - availableColors(state).length + ROWS_PER_PUSH_BASE;
}

/** Clamp the aim so the player can never shoot sideways or backwards. */
export function setAim(state: GameState, targetX: number, targetY: number): void {
  const angle = Math.atan2(targetY - state.launcher.y, targetX - state.launcher.x);
  const clamped = Math.min(-MIN_AIM_ANGLE, Math.max(-Math.PI + MIN_AIM_ANGLE, angle));
  state.aim = clamped;
}

export function shoot(state: GameState): void {
  if (state.status !== "aiming") return;
  state.moves++;
  state.projectile = {
    x: state.launcher.x,
    y: state.launcher.y,
    vx: Math.cos(state.aim) * PROJECTILE_SPEED,
    vy: Math.sin(state.aim) * PROJECTILE_SPEED,
    color: state.current,
  };
  state.status = "flying";
}

/**
 * Slide a shot along, bouncing off the walls at the exact point it meets them
 * rather than at whatever sample happened to land past them. Where a shot
 * rebounds is then a property of the shot, not of how finely it was walked —
 * which is what lets the lens trace a landing the flight itself agrees with.
 */
function slide(p: Projectile, distance: number, width: number): void {
  let left = distance;
  // One bounce per step is the most that geometry allows; the cap is a
  // backstop against a shot pinned in a corner by rounding.
  for (let guard = 0; guard < 4 && left > 1e-9; guard++) {
    const dx = p.vx / PROJECTILE_SPEED;
    const dy = p.vy / PROJECTILE_SPEED;
    let travel = left;

    if (dx < 0 && p.x + dx * left < PROJECTILE_RADIUS) {
      travel = (PROJECTILE_RADIUS - p.x) / dx;
    } else if (dx > 0 && p.x + dx * left > width - PROJECTILE_RADIUS) {
      travel = (width - PROJECTILE_RADIUS - p.x) / dx;
    }

    p.x += dx * travel;
    p.y += dy * travel;
    left -= travel;
    if (left > 1e-9) p.vx = -p.vx;
  }
}

/**
 * Ease a shot back to the moment it stopped: the point where it first touched
 * the pack, or the ceiling exactly. Without this, a shot rests wherever the
 * step that overshot the contact left it, and two traces walking at different
 * step sizes disagree about the cell it fills.
 */
function settle(grid: Grid, p: Projectile, span: number): void {
  const dx = p.vx / PROJECTILE_SPEED;
  const dy = p.vy / PROJECTILE_SPEED;

  if (p.y < PROJECTILE_RADIUS) {
    const back = (PROJECTILE_RADIUS - p.y) / dy;
    p.x += dx * back;
    p.y = PROJECTILE_RADIUS;
    return;
  }

  // Halve the overshoot until the shot is back on the surface it touched.
  let touching = span;
  let clear = 0;
  for (let i = 0; i < 24; i++) {
    const mid = (touching + clear) / 2;
    if (occupied(grid, p.x - dx * mid, p.y - dy * mid)) clear = mid;
    else touching = mid;
  }
  p.x -= dx * touching;
  p.y -= dy * touching;
}

/**
 * Walk a shot forward up to `distance`, stopping the moment it reaches the
 * ceiling or the pack. Returns whether it stopped; the caller decides what
 * that means — a landing for the shot in play, a prediction for the lens.
 */
function fly(grid: Grid, p: Projectile, distance: number, width: number): boolean {
  // Step finely enough that nothing can tunnel through the pack.
  const steps = Math.max(1, Math.ceil(distance / TRACE_STEP));
  const span = distance / steps;

  for (let i = 0; i < steps; i++) {
    slide(p, span, width);
    if (p.y <= PROJECTILE_RADIUS || occupied(grid, p.x, p.y)) {
      settle(grid, p, span);
      return true;
    }
  }
  return false;
}

export function step(state: GameState, dt: number): void {
  advanceParticles(state, dt);
  if (state.status !== "flying" || !state.projectile) return;

  if (fly(state.grid, state.projectile, PROJECTILE_SPEED * dt, state.width)) {
    land(state, state.projectile);
  }
}

/**
 * Whether a point is close enough to a resting bubble to count as a hit.
 *
 * Only the rows and columns that could reach the point are measured. A hit
 * needs the centres within `HIT_DISTANCE`, which is less than one cell either
 * way, so anything further out cannot qualify — and this runs for every step of
 * every shot, of every trace, on every frame.
 */
export function occupied(grid: Grid, x: number, y: number): boolean {
  const threshold = HIT_DISTANCE ** 2;
  const row = Math.round((y - BUBBLE_RADIUS) / ROW_HEIGHT);
  const col = Math.round((x - BUBBLE_RADIUS) / (BUBBLE_RADIUS * 2));

  for (let r = Math.max(0, row - 1); r <= Math.min(grid.length - 1, row + 1); r++) {
    const cells = grid[r]!;
    for (let c = Math.max(0, col - 1); c <= Math.min(cells.length - 1, col + 1); c++) {
      if (!cells[c]) continue;
      const center = cellCenter(r, c);
      if ((center.x - x) ** 2 + (center.y - y) ** 2 < threshold) return true;
    }
  }
  return false;
}

/**
 * The cell the shot would fill if it were fired now, traced the whole way to
 * where it stops rather than as far as the aim guide is allowed to show. Null
 * when it has nowhere to land, which is the shot that loses the game.
 */
export function predictLanding(state: GameState): Cell | null {
  const shot: Projectile = {
    x: state.launcher.x,
    y: state.launcher.y,
    vx: Math.cos(state.aim) * PROJECTILE_SPEED,
    vy: Math.sin(state.aim) * PROJECTILE_SPEED,
    color: state.current,
  };

  // Every aim the player can hold climbs, so the ceiling ends the trace; this
  // is only the length of the longest climb the shallowest of them can take.
  fly(state.grid, shot, state.height / Math.sin(MIN_AIM_ANGLE), state.width);
  return snapTarget(state.grid, shot.x, shot.y);
}

function land(state: GameState, p: Projectile): void {
  state.projectile = null;
  state.status = "aiming";

  const target = snapTarget(state.grid, p.x, p.y);
  if (!target) {
    state.status = "lost";
    return;
  }
  state.grid[target.row]![target.col] = { color: p.color };

  const popped = resolveMatches(state, target);

  state.current = state.next;
  state.next = randomColor(state);

  // A shot that pops something buys the player time: only dead shots count
  // toward the next row.
  if (!popped && ++state.missesSincePush >= missesUntilNewRow(state)) pushNewRows(state);

  if (state.grid.every((cells) => cells.every((bubble) => bubble === null))) {
    state.status = "won";
  } else if (lowestBubbleY(state.grid) >= state.deathLine) {
    state.status = "lost";
  }
}

/** Pops the landed bubble's cluster if it is big enough. Returns whether it popped. */
function resolveMatches(state: GameState, landed: Cell): boolean {
  const cluster = findCluster(state.grid, landed, true);
  if (cluster.length < MATCH_SIZE) return false;

  for (const cell of cluster) removeBubble(state, cell, 0);
  state.score += cluster.length * 10;

  const floating = findFloating(state.grid);
  for (const cell of floating) removeBubble(state, cell, 140);
  state.score += floating.length * 25;
  return true;
}

function removeBubble(state: GameState, cell: Cell, drift: number): void {
  const bubble = state.grid[cell.row]![cell.col];
  if (!bubble) return;
  state.grid[cell.row]![cell.col] = null;

  const center = cellCenter(cell.row, cell.col);
  state.particles.push({
    x: center.x,
    y: center.y,
    vx: (state.rng() - 0.5) * drift,
    vy: drift > 0 ? 40 : (state.rng() - 0.5) * 120,
    color: bubble.color,
    life: 1,
  });
}

function advanceParticles(state: GameState, dt: number): void {
  for (const particle of state.particles) {
    particle.vy += 900 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt * 1.2;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < state.height + 60);
}

/** Push every row down one and deal a single fresh row along the ceiling. */
function dealRow(state: GameState): void {
  const cols = state.difficulty.cols;
  const rows = state.difficulty.rows;
  const next = createGrid(rows, cols);
  for (let row = rows - 2; row >= 0; row--) {
    const cells = state.grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      // Rows are all the same width now, so every bubble has a home below.
      if (cells[col]) next[row + 1]![col] = cells[col]!;
    }
  }
  const palette = availableColors({ ...state, grid: next });
  const deck = palette.length > 0 ? palette : state.difficulty.colors;
  for (let col = 0; col < cols; col++) {
    next[0]![col] = { color: pick(deck, state.rng) };
  }
  state.grid = next;

  // Rows alternate width, so the shift down drops the last bubble of every row
  // that lands on a narrower one. Anything left hanging off those goes too.
  for (const cell of findFloating(state.grid)) removeBubble(state, cell, 140);
}

/**
 * Deal the ceiling's next batch. The batch grows as colours are retired, so a
 * near-solved board is punished hardest for stalling.
 */
export function pushNewRows(state: GameState): void {
  const rows = rowsPerPush(state);

  for (let i = 0; i < rows; i++) {
    dealRow(state);
    if (lowestBubbleY(state.grid) >= state.deathLine) {
      state.status = "lost";
      break;
    }
  }

  state.missesSincePush = 0;
}
