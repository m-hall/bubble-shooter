import { BOARD_HEIGHT, CANVAS_WIDTH } from "./game/constants.ts";
import { render } from "./game/render.ts";
import { createGame, setAim, shoot, step } from "./game/state.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
const ctx = canvas.getContext("2d")!;

let state = createGame(Math.floor(Math.random() * 0xffffffff));

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * ratio;
  canvas.height = BOARD_HEIGHT * ratio;
  canvas.style.width = `${CANVAS_WIDTH}px`;
  canvas.style.height = `${BOARD_HEIGHT}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function boardPoint(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT,
  };
}

function restart(): void {
  state = createGame(Math.floor(Math.random() * 0xffffffff));
}

canvas.addEventListener("pointermove", (event) => {
  const point = boardPoint(event);
  setAim(state, point.x, point.y);
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  if (state.status === "won" || state.status === "lost") {
    restart();
    return;
  }
  const point = boardPoint(event);
  setAim(state, point.x, point.y);
  shoot(state);
});

window.addEventListener("keydown", (event) => {
  if (event.key === "r" || event.key === "R") restart();
  if (event.key === " ") {
    event.preventDefault();
    shoot(state);
  }
});

window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now: number): void {
  // Browsers throttle rAF in a hidden tab, which would crawl a shot forward one
  // frame at a time. Hold the simulation, but keep drawing so the board is
  // already on screen when the tab comes back.
  const dt = document.hidden ? 0 : Math.min((now - last) / 1000, 1 / 30);
  last = now;
  step(state, dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
