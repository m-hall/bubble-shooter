import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUBBLE_RADIUS,
  DEATH_LINE,
  PROJECTILE_SPEED,
} from "./constants.ts";
import { cellCenter } from "./grid.ts";
import { LAUNCHER, type GameState } from "./state.ts";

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
function aimPath(state: GameState): Array<{ x: number; y: number }> {
  const points = [{ x: LAUNCHER.x, y: LAUNCHER.y }];
  let x = LAUNCHER.x;
  let y = LAUNCHER.y;
  let vx = Math.cos(state.aim);
  let vy = Math.sin(state.aim);
  const stepSize = 6;

  for (let i = 0; i < 900; i++) {
    x += vx * stepSize;
    y += vy * stepSize;

    if (x < BUBBLE_RADIUS || x > BOARD_WIDTH - BUBBLE_RADIUS) {
      x = Math.min(Math.max(x, BUBBLE_RADIUS), BOARD_WIDTH - BUBBLE_RADIUS);
      vx = -vx;
      points.push({ x, y });
      if (points.length > 3) break;
    }
    if (y <= BUBBLE_RADIUS) break;
    if (occupiedNear(state, x, y)) break;
  }
  points.push({ x, y });
  return points;
}

function occupiedNear(state: GameState, x: number, y: number): boolean {
  const threshold = (BUBBLE_RADIUS * 2 * 0.92) ** 2;
  for (let row = 0; row < state.grid.length; row++) {
    const cells = state.grid[row]!;
    for (let col = 0; col < cells.length; col++) {
      if (!cells[col]) continue;
      const center = cellCenter(row, col);
      if ((center.x - x) ** 2 + (center.y - y) ** 2 < threshold) return true;
    }
  }
  return false;
}

export function render(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, BOARD_HEIGHT);
  sky.addColorStop(0, "#141a33");
  sky.addColorStop(1, "#050711");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(0, DEATH_LINE);
  ctx.lineTo(BOARD_WIDTH, DEATH_LINE);
  ctx.stroke();
  ctx.setLineDash([]);

  if (state.status === "aiming") {
    const path = aimPath(state);
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 10]);
    ctx.beginPath();
    ctx.moveTo(path[0]!.x, path[0]!.y);
    for (const point of path.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const tip = path[path.length - 1]!;
    drawBubble(ctx, tip.x, tip.y, state.current, BUBBLE_RADIUS * 0.5, 0.35);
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
  ctx.translate(LAUNCHER.x, LAUNCHER.y);
  ctx.rotate(state.aim + Math.PI / 2);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(-6, -BUBBLE_RADIUS - 14, 12, BUBBLE_RADIUS + 14);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(LAUNCHER.x, LAUNCHER.y, BUBBLE_RADIUS + 9, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();

  if (state.projectile) {
    drawBubble(ctx, state.projectile.x, state.projectile.y, state.projectile.color);
  } else {
    drawBubble(ctx, LAUNCHER.x, LAUNCHER.y, state.current);
  }

  drawBubble(ctx, BOARD_WIDTH - 34, BOARD_HEIGHT - 34, state.next, BUBBLE_RADIUS * 0.7, 0.85);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("next", BOARD_WIDTH - 34, BOARD_HEIGHT - 8);

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(`${state.score}`, 16, BOARD_HEIGHT - 30);
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText("score", 16, BOARD_HEIGHT - 14);
  const misses = state.shotsUntilNewRow;
  ctx.fillText(`next row in ${misses} miss${misses === 1 ? "" : "es"}`, 70, BOARD_HEIGHT - 14);

  if (state.status === "won" || state.status === "lost") {
    ctx.fillStyle = "rgba(5,7,17,0.78)";
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "700 34px system-ui, sans-serif";
    ctx.fillText(
      state.status === "won" ? "Board cleared!" : "Game over",
      BOARD_WIDTH / 2,
      BOARD_HEIGHT / 2 - 10,
    );
    ctx.font = "15px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(`Score ${state.score}`, BOARD_WIDTH / 2, BOARD_HEIGHT / 2 + 20);
    ctx.fillText("Click or press R to play again", BOARD_WIDTH / 2, BOARD_HEIGHT / 2 + 48);
  }
}

/** Frames the projectile speed constant for callers that want a stable dt cap. */
export const MAX_FRAME_DT = (BUBBLE_RADIUS * 2) / PROJECTILE_SPEED;
