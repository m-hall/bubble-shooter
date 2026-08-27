import { boardHeight, canvasWidth } from "./game/constants.ts";
import {
  DIFFICULTIES,
  difficultyById,
  type Difficulty,
  type DifficultyId,
} from "./game/difficulty.ts";
import { render } from "./game/render.ts";
import {
  loadScores,
  placed,
  recordScore,
  resetScores,
  type ScoreEntry,
  type ScoreStore,
} from "./game/scores.ts";
import { createGame, setAim, shoot, step, type Status } from "./game/state.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
const ctx = canvas.getContext("2d")!;
const scoreList = document.querySelector<HTMLOListElement>("#scores")!;
const resetButton = document.querySelector<HTMLButtonElement>("#reset-scores")!;
const difficultyBar = document.querySelector<HTMLDivElement>("#difficulty")!;
const scoresTitle = document.querySelector<HTMLHeadingElement>("#scores-title")!;

// Local storage throws on access in some privacy modes; fall back to a session
// that simply does not remember anything.
let store: ScoreStore | null = null;
try {
  store = window.localStorage;
} catch {
  store = null;
}

const DIFFICULTY_KEY = "bubble-shooter.difficulty";

function rememberedDifficulty(): Difficulty {
  try {
    return difficultyById(store?.getItem(DIFFICULTY_KEY) ?? null);
  } catch {
    return difficultyById(null);
  }
}

let difficulty = rememberedDifficulty();
let state = createGame(difficulty, Math.floor(Math.random() * 0xffffffff));
let lastStatus: Status = state.status;
let freshEntry: ScoreEntry | null = null;

function drawScores(): void {
  // Each difficulty has its own table, so name the one on screen.
  scoresTitle.textContent = `Cleared boards · ${difficulty.label} — lower is better`;
  const table = loadScores(store, difficulty.id);
  scoreList.replaceChildren();

  if (table.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No cleared boards yet";
    scoreList.append(empty);
    return;
  }

  table.forEach((entry, index) => {
    const row = document.createElement("li");
    if (freshEntry && entry.at === freshEntry.at) row.dataset.fresh = "true";

    const rank = document.createElement("span");
    rank.className = "rank";
    rank.textContent = `${index + 1}`;

    const score = document.createElement("span");
    score.textContent = `${entry.score} points`;

    const moves = document.createElement("span");
    moves.className = "moves";
    moves.textContent = `${entry.moves} move${entry.moves === 1 ? "" : "s"}`;

    row.append(rank, score, moves);
    scoreList.append(row);
  });
}

/** Only a cleared board earns a place in the table; a loss records nothing. */
function watchForGameOver(): void {
  const cleared = state.status === "won";
  const wasCleared = lastStatus === "won";
  lastStatus = state.status;
  if (!cleared || wasCleared) return;

  const entry: ScoreEntry = { score: state.score, moves: state.moves, at: Date.now() };
  const table = recordScore(store, difficulty.id, entry);
  freshEntry = placed(table, entry) ? entry : null;
  drawScores();
}

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  const width = canvasWidth(difficulty.cols);
  const height = boardHeight(difficulty.rows);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function boardPoint(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvasWidth(difficulty.cols),
    y: ((event.clientY - rect.top) / rect.height) * boardHeight(difficulty.rows),
  };
}

function restart(): void {
  state = createGame(difficulty, Math.floor(Math.random() * 0xffffffff));
  lastStatus = state.status;
}

/** Switching difficulty starts a fresh board — its size and palette both change. */
function selectDifficulty(id: DifficultyId): void {
  difficulty = difficultyById(id);
  try {
    store?.setItem(DIFFICULTY_KEY, difficulty.id);
  } catch {
    // Not remembering the choice is harmless.
  }
  drawDifficulty();
  restart();
  resize();
  freshEntry = null;
  drawScores();
}

function drawDifficulty(): void {
  difficultyBar.replaceChildren();
  for (const option of DIFFICULTIES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option.label;
    button.dataset.active = String(option.id === difficulty.id);
    button.title = `${option.colors.length} colours, ${option.cols} × ${option.rows} board`;
    button.addEventListener("click", () => selectDifficulty(option.id));
    difficultyBar.append(button);
  }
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

// Two-step reset, so a stray click cannot wipe the table.
let disarm: ReturnType<typeof setTimeout> | undefined;
resetButton.addEventListener("click", () => {
  if (resetButton.dataset.armed === "true") {
    clearTimeout(disarm);
    resetButton.dataset.armed = "false";
    resetButton.textContent = "Reset";
    resetScores(store, difficulty.id);
    freshEntry = null;
    drawScores();
    return;
  }

  resetButton.dataset.armed = "true";
  resetButton.textContent = "Erase all?";
  disarm = setTimeout(() => {
    resetButton.dataset.armed = "false";
    resetButton.textContent = "Reset";
  }, 4000);
});

window.addEventListener("resize", resize);
drawDifficulty();
resize();
drawScores();

let last = performance.now();
function frame(now: number): void {
  // Browsers throttle rAF in a hidden tab, which would crawl a shot forward one
  // frame at a time. Hold the simulation, but keep drawing so the board is
  // already on screen when the tab comes back.
  const dt = document.hidden ? 0 : Math.min((now - last) / 1000, 1 / 30);
  last = now;
  step(state, dt);
  watchForGameOver();
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
