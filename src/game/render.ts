import {
  BUBBLE_RADIUS,
  canvasWidth,
  LENS_CLEARANCE,
  LENS_RADIUS,
  LENS_ZOOM,
  PROJECTILE_RADIUS,
  PROJECTILE_SPEED,
  SIDEBAR_WIDTH,
} from "./constants.ts";
import { cellCenter } from "./grid.ts";
import {
  availableColors,
  missesRemaining,
  occupied,
  predictLanding,
  rowsPerPush,
  type GameState,
} from "./state.ts";

export interface AimView {
  /** The aim is held but disarmed: a drag off the board means it fires nothing. */
  cancelled: boolean;
  /**
   * The finger doing the aiming, in board coordinates. Only a touch has one —
   * and only a touch gets the landing lens, since only a finger both hides the
   * board it points at and has no hover to inspect it with first.
   */
  touch: { x: number; y: number } | null;
}

const NO_AIM: AimView = { cancelled: false, touch: null };

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  radius = BUBBLE_RADIUS,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  const gradient = ctx.createRadialGradient(
    x - radius * 0.35,
    y - radius * 0.4,
    radius * 0.1,
    x,
    y,
    radius,
  );
  // Keep the gloss tight: a wide highlight washes every hue toward white and
  // makes neighbouring colours read the same.
  gradient.addColorStop(0, "rgba(255,255,255,0.6)");
  gradient.addColorStop(0.22, color);
  gradient.addColorStop(1, "rgba(0,0,0,0.28)");

  ctx.beginPath();
  ctx.arc(x, y, radius - 1, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = gradient;
  ctx.fill();

  // A dark rim separates bubbles that sit shoulder to shoulder.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.stroke();

  ctx.restore();
}

/** Trace the shot, mirroring off the walls, so the player can plan bank shots. */
export function aimPath(state: GameState): Array<{ x: number; y: number }> {
  const { guideBounces: maxBounces, guideStub } = state.difficulty;
  const points = [{ x: state.launcher.x, y: state.launcher.y }];
  let x = state.launcher.x;
  let y = state.launcher.y;
  let vx = Math.cos(state.aim);
  let vy = Math.sin(state.aim);
  const stepSize = 6;

  let bounces = 0;
  let sinceLastBounce = 0;

  for (let i = 0; i < 900; i++) {
    x += vx * stepSize;
    y += vy * stepSize;
    if (bounces >= maxBounces) sinceLastBounce += stepSize;

    if (x < PROJECTILE_RADIUS || x > state.width - PROJECTILE_RADIUS) {
      // Out of bounces: stop on the wall rather than showing the rebound.
      if (bounces >= maxBounces) break;

      x = Math.min(Math.max(x, PROJECTILE_RADIUS), state.width - PROJECTILE_RADIUS);
      vx = -vx;
      bounces++;
      sinceLastBounce = 0;
      points.push({ x, y });
    }

    if (bounces >= maxBounces && sinceLastBounce >= guideStub) break;
    if (y <= PROJECTILE_RADIUS) break;
    if (occupied(state.grid, x, y)) break;
  }

  points.push({ x, y });
  return points;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Where to hang the lens: over the cell the shot would fill, unless the finger
 * is already there — a lens under a fingertip shows the player their own thumb.
 * Crowded, it moves off the finger, preferring the side its target is on and
 * falling back to straight up or straight down the board. Always far enough
 * inside the playfield to be drawn whole.
 */
export function lensCenter(
  target: Point,
  touch: Point | null,
  board: { width: number; height: number },
): Point {
  const onBoard = (point: Point): Point => ({
    x: Math.min(Math.max(point.x, LENS_RADIUS), board.width - LENS_RADIUS),
    y: Math.min(Math.max(point.y, LENS_RADIUS), board.height - LENS_RADIUS),
  });
  if (!touch) return onBoard(target);

  const clear = LENS_RADIUS + LENS_CLEARANCE;
  const reach = Math.hypot(target.x - touch.x, target.y - touch.y);
  // A finger exactly on the target has no side to be pushed to; up the board is
  // where the room is.
  const step = {
    x: reach > 0 ? (target.x - touch.x) / reach : 0,
    y: reach > 0 ? (target.y - touch.y) / reach : -1,
  };

  const candidates: Point[] = [
    target,
    { x: touch.x + step.x * clear, y: touch.y + step.y * clear },
    { x: touch.x, y: touch.y - clear },
    { x: touch.x, y: touch.y + clear },
  ];
  for (const candidate of candidates) {
    const placed = onBoard(candidate);
    if (Math.hypot(placed.x - touch.x, placed.y - touch.y) >= clear) return placed;
  }
  return onBoard(candidates[1]!);
}

/**
 * A magnified disc of the board around the cell the shot would fill, with the
 * shot itself drawn in it. The landing is traced the whole way, so the lens
 * answers for shots that end well past where the guide is allowed to draw.
 */
function drawLens(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  target: Point,
  touch: Point | null,
): void {
  const at = lensCenter(target, touch, state);

  // Ring the cell on the board too, and tie it to the lens when the finger has
  // pushed the two apart — the ring is the answer, the lens is the close-up.
  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(target.x, target.y, BUBBLE_RADIUS - 1, 0, Math.PI * 2);
  ctx.stroke();

  if (Math.hypot(at.x - target.x, at.y - target.y) > LENS_RADIUS) {
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.beginPath();
    ctx.moveTo(target.x, target.y);
    ctx.lineTo(at.x, at.y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, LENS_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = "#0b1024";
  ctx.fill();
  ctx.clip();

  ctx.translate(at.x, at.y);
  ctx.scale(LENS_ZOOM, LENS_ZOOM);
  ctx.translate(-target.x, -target.y);

  // Only the bubbles the disc actually shows are worth drawing.
  const reach = LENS_RADIUS / LENS_ZOOM + BUBBLE_RADIUS;
  for (let row = 0; row < state.grid.length; row++) {
    const cells = state.grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      const bubble = cells[col];
      if (!bubble) continue;
      const center = cellCenter(row, col);
      if (Math.abs(center.x - target.x) > reach || Math.abs(center.y - target.y) > reach) continue;
      drawBubble(ctx, center.x, center.y, bubble.color);
    }
  }

  // The shot, in the gap it would take.
  drawBubble(ctx, target.x, target.y, state.current);
  ctx.beginPath();
  ctx.arc(target.x, target.y, BUBBLE_RADIUS + 2, 0, Math.PI * 2);
  ctx.lineWidth = 3 / LENS_ZOOM;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(at.x, at.y, LENS_RADIUS, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.stroke();
}

const HEX_RADIUS = 15;

function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath();
  for (let corner = 0; corner < 6; corner++) {
    const angle = (Math.PI / 3) * corner;
    const px = x + radius * Math.cos(angle);
    const py = y + radius * Math.sin(angle);
    if (corner === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * The palette as a honeycomb in the gutter: two offset columns of flat-top
 * hexes, one per colour, dimmed once that colour is out of circulation.
 */
function drawPalette(ctx: CanvasRenderingContext2D, state: GameState): void {
  const live = new Set(availableColors(state));
  const palette = state.difficulty.colors;
  const gutterCenter = state.width + SIDEBAR_WIDTH / 2;
  const originX = gutterCenter - HEX_RADIUS * 0.75;
  const originY = 132;
  const columnStep = HEX_RADIUS * 1.5;
  const rowStep = HEX_RADIUS * Math.sqrt(3);

  ctx.textAlign = "center";
  ctx.font = "10px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText("colours", gutterCenter, originY - rowStep - 6);


  palette.forEach((color, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = originX + column * columnStep;
    const y = originY + row * rowStep + column * (rowStep / 2);
    const active = live.has(color);

    hexPath(ctx, x, y, HEX_RADIUS - 1.5);
    ctx.fillStyle = active ? color : "rgba(255,255,255,0.05)";
    ctx.fill();

    if (active) {
      const gloss = ctx.createLinearGradient(x, y - HEX_RADIUS, x, y + HEX_RADIUS);
      gloss.addColorStop(0, "rgba(255,255,255,0.4)");
      gloss.addColorStop(0.5, "rgba(255,255,255,0)");
      gloss.addColorStop(1, "rgba(0,0,0,0.3)");
      ctx.fillStyle = gloss;
      ctx.fill();
    }

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = active ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.12)";
    ctx.stroke();
  });

  ctx.fillStyle = "rgba(255,255,255,0.35)";
  const paletteRows = Math.ceil(palette.length / 2);
  ctx.fillText(`${live.size} left`, gutterCenter, originY + rowStep * paletteRows + 16);
}

const VALUE_FONT = "600 16px system-ui, sans-serif";
const LABEL_FONT = "11px system-ui, sans-serif";
const STAT_GAP = 18;

/**
 * Lay the readouts out left to right by measuring each one, rather than at fixed
 * offsets — a long score used to run straight through the moves counter beside it.
 */
function drawStats(ctx: CanvasRenderingContext2D, state: GameState): void {
  const misses = missesRemaining(state);
  const rows = rowsPerPush(state);
  const stats = [
    { value: `${state.score}`, label: "score" },
    { value: `${state.moves}`, label: "moves" },
  ];

  ctx.textAlign = "left";
  let x = 16;

  for (const stat of stats) {
    ctx.font = VALUE_FONT;
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(stat.value, x, state.height - 30);
    const valueWidth = ctx.measureText(stat.value).width;

    ctx.font = LABEL_FONT;
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText(stat.label, x, state.height - 14);
    const labelWidth = ctx.measureText(stat.label).width;

    x += Math.max(valueWidth, labelWidth) + STAT_GAP;
  }

  ctx.font = LABEL_FONT;
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText(
    `${rows} row${rows === 1 ? "" : "s"} in ${misses} miss${misses === 1 ? "" : "es"}`,
    x,
    state.height - 14,
  );
}

/**
 * `view.cancelled` marks an aim the player has pulled out of — held, but
 * dragged off the bottom of the board, so lifting will fire nothing. The guide
 * goes red and loses its landing spot, which is the only warning that the shot
 * is off. `view.touch` is a finger on the board, which earns the landing lens.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  view: AimView = NO_AIM,
): void {
  const { cancelled } = view;
  const canvas = canvasWidth(state.difficulty.cols);
  ctx.clearRect(0, 0, canvas, state.height);

  const sky = ctx.createLinearGradient(0, 0, 0, state.height);
  sky.addColorStop(0, "#141a33");
  sky.addColorStop(1, "#050711");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(state.width, 0, SIDEBAR_WIDTH, state.height);

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(0, state.deathLine);
  ctx.lineTo(state.width, state.deathLine);
  ctx.stroke();
  ctx.setLineDash([]);

  if (state.status === "aiming") {
    const path = aimPath(state);
    ctx.strokeStyle = cancelled ? "rgba(242,53,60,0.4)" : "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 10]);
    ctx.beginPath();
    ctx.moveTo(path[0]!.x, path[0]!.y);
    for (const point of path.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!cancelled) {
      const tip = path[path.length - 1]!;
      drawBubble(ctx, tip.x, tip.y, state.current, PROJECTILE_RADIUS, 0.35);
    }
  }

  for (let row = 0; row < state.grid.length; row++) {
    const cells = state.grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      const bubble = cells[col];
      if (!bubble) continue;
      const center = cellCenter(row, col);
      drawBubble(ctx, center.x, center.y, bubble.color);
    }
  }

  for (const particle of state.particles) {
    drawBubble(
      ctx,
      particle.x,
      particle.y,
      particle.color,
      BUBBLE_RADIUS * Math.max(0.2, particle.life),
      Math.max(0, particle.life),
    );
  }

  // Launcher base and the loaded bubble.
  ctx.save();
  ctx.translate(state.launcher.x, state.launcher.y);
  ctx.rotate(state.aim + Math.PI / 2);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(-6, -BUBBLE_RADIUS - 14, 12, BUBBLE_RADIUS + 14);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(state.launcher.x, state.launcher.y, BUBBLE_RADIUS + 9, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();

  if (state.projectile) {
    // Drawn at its true, smaller size so the gaps it can thread are visible.
    drawBubble(ctx, state.projectile.x, state.projectile.y, state.projectile.color, PROJECTILE_RADIUS);
  } else {
    drawBubble(ctx, state.launcher.x, state.launcher.y, state.current);
  }

  if (state.status === "aiming" && view.touch && !cancelled) {
    const landing = predictLanding(state);
    // No landing at all is the shot that loses the board; there is nothing to
    // show, and the guide already runs into the pack.
    if (landing) drawLens(ctx, state, cellCenter(landing.row, landing.col), view.touch);
  }

  drawPalette(ctx, state);

  const nextCenter = state.width + SIDEBAR_WIDTH / 2;
  drawBubble(ctx, nextCenter, state.height - 54, state.next, BUBBLE_RADIUS * 0.8, 0.9);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("next", nextCenter, state.height - 26);

  drawStats(ctx, state);

  if (state.status === "won" || state.status === "lost") {
    ctx.fillStyle = "rgba(5,7,17,0.82)";
    ctx.fillRect(0, 0, canvas, state.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "700 34px system-ui, sans-serif";
    ctx.fillText(
      state.status === "won" ? "Board cleared!" : "Game over",
      canvas / 2,
      state.height / 2 - 10,
    );
    ctx.font = "15px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(
      `Score ${state.score} in ${state.moves} move${state.moves === 1 ? "" : "s"}`,
      canvas / 2,
      state.height / 2 + 20,
    );
    ctx.fillText("Click or press R to play again", canvas / 2, state.height / 2 + 48);
  }
}

/** Frames the projectile speed constant for callers that want a stable dt cap. */
export const MAX_FRAME_DT = (BUBBLE_RADIUS * 2) / PROJECTILE_SPEED;
