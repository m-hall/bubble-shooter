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
  ROWS_PER_PUSH_BASE,
  startRows,
  type BubbleColor,
} from "./constants.ts";
import {
  cellCenter,
  colorsInPlay,
  colsInRow,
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
    for (let col = 0; col < colsInRow(row, difficulty.cols); col++) {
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

export function step(state: GameState, dt: number): void {
  advanceParticles(state, dt);
  if (state.status !== "flying" || !state.projectile) return;

  // Sub-step so a fast bubble can never tunnel through the pack.
  const steps = Math.max(1, Math.ceil((PROJECTILE_SPEED * dt) / (PROJECTILE_RADIUS / 2)));
  const slice = dt / steps;

  for (let i = 0; i < steps && state.projectile; i++) {
    const p = state.projectile;
    p.x += p.vx * slice;
    p.y += p.vy * slice;

    if (p.x < PROJECTILE_RADIUS) {
      p.x = PROJECTILE_RADIUS;
      p.vx = Math.abs(p.vx);
    } else if (p.x > state.width - PROJECTILE_RADIUS) {
      p.x = state.width - PROJECTILE_RADIUS;
      p.vx = -Math.abs(p.vx);
    }

    if (p.y <= PROJECTILE_RADIUS || hitsBubble(state, p)) {
      land(state, p);
    }
  }
}

function hitsBubble(state: GameState, p: Projectile): boolean {
  const threshold = HIT_DISTANCE ** 2;
  for (let row = 0; row < state.grid.length; row++) {
    const cells = state.grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      if (!cells[col]) continue;
      const center = cellCenter(row, col);
      if ((center.x - p.x) ** 2 + (center.y - p.y) ** 2 < threshold) return true;
    }
  }
  return false;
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
      if (cells[col] && col < colsInRow(row + 1, cols)) next[row + 1]![col] = cells[col]!;
    }
  }
  const palette = availableColors({ ...state, grid: next });
  const deck = palette.length > 0 ? palette : state.difficulty.colors;
  for (let col = 0; col < colsInRow(0, cols); col++) {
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
