import { boardHeight, canvasWidth, LENS_HEADROOM } from "./game/constants.ts";
import {
  DIFFICULTIES,
  difficultyById,
  type Difficulty,
  type DifficultyId,
} from "./game/difficulty.ts";
import {
  beginHold,
  lensDue,
  releaseHold,
  trackHold,
  type AimHold,
  type AimMode,
} from "./game/aiming.ts";
import { fitScale, type Size } from "./game/layout.ts";
import { render } from "./game/render.ts";
import {
  loadScores,
  placed,
  recordScore,
  resetScores,
  type ScoreEntry,
  type ScoreStore,
} from "./game/scores.ts";
import {
  LENS_DELAY_MAX,
  LENS_DELAY_STEP,
  lensDelay,
  loadAim,
  loadLens,
  saveAim,
  saveLens,
  type LensSettings,
} from "./game/settings.ts";
import { createGame, setAim, shoot, step, type Status } from "./game/state.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
const ctx = canvas.getContext("2d")!;
const page = document.querySelector<HTMLElement>("main")!;
const scoreboard = document.querySelector<HTMLElement>("#scoreboard")!;
const scoreList = document.querySelector<HTMLOListElement>("#scores")!;
const resetButton = document.querySelector<HTMLButtonElement>("#reset-scores")!;
const difficultyBar = document.querySelector<HTMLDivElement>("#difficulty")!;
const settingsRow = document.querySelector<HTMLElement>("#settings")!;
const aimModeBar = document.querySelector<HTMLElement>("#aim-modes")!;
const shootButton = document.querySelector<HTMLButtonElement>("#shoot")!;
const hint = document.querySelector<HTMLParagraphElement>("#hint")!;
const lensToggle = document.querySelector<HTMLInputElement>("#lens-on")!;
const lensDelayInput = document.querySelector<HTMLInputElement>("#lens-delay")!;
const lensDelayText = document.querySelector<HTMLElement>("#lens-delay-text")!;
const lensDelayRow = document.querySelector<HTMLElement>("#lens-delay-row")!;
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

/** The two ways a touch can fire, and what to tell the player about each. */
const AIM_MODES: Array<{ id: AimMode; label: string; hint: string }> = [
  {
    id: "release",
    label: "Release to shoot",
    hint: "Hold to aim · release to shoot · drag below the board to cancel · R to restart",
  },
  {
    id: "button",
    label: "Shoot button",
    hint: "Drag to aim · press Shoot to fire · R to restart",
  },
];

let difficulty = rememberedDifficulty();
let lens = loadLens(store);
let aimMode = loadAim(store);

/**
 * Only a touch is offered the lens, so only a touch device gives up the strip
 * of screen it needs. A mouse aims by hovering and hides nothing under itself.
 */
const touchCapable = navigator.maxTouchPoints > 0;

function headroom(): number {
  return lens.enabled && touchCapable ? LENS_HEADROOM : 0;
}

// A device with no touch at all is never offered either setting, so it plays
// the way it always has rather than inheriting a choice it cannot see.
if (!touchCapable) aimMode = "release";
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

/**
 * The room the board has to fit into: the page's width inside its gutters, and
 * the height left on screen once everything that has to share it — the title,
 * the mode buttons, the hint — has taken its share. The scoreboard is left out
 * of the sum: it is reference, and may sit below the fold.
 *
 * The chrome is added up from the parts rather than read off the board's own
 * position on the page. The page centres itself vertically, so where the board
 * sits depends on how tall it is: measuring that would feed the board's size
 * back into the space it is allowed and shrink it a little more every time.
 */
function screenSpace(): Size {
  const style = getComputedStyle(page);
  const gap = parseFloat(style.rowGap) || 0;
  let chrome = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  for (const part of page.children) {
    if (part === canvas || part === scoreboard) continue;
    chrome += (part as HTMLElement).offsetHeight + gap;
  }

  return {
    // clientWidth rather than innerWidth: a scrollbar is not room to draw in.
    width:
      document.documentElement.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight),
    height: window.innerHeight - chrome,
  };
}

function resize(): void {
  const ratio = window.devicePixelRatio || 1;
  const board: Size = {
    width: canvasWidth(difficulty.cols),
    height: boardHeight(difficulty.rows) + headroom(),
  };
  const scale = fitScale(board, screenSpace());

  // The bitmap is sized for the screen it lands on: the board's pixels scaled
  // to fit, then again by the device's own ratio so nothing is drawn soft.
  canvas.width = Math.round(board.width * scale * ratio);
  canvas.height = Math.round(board.height * scale * ratio);
  canvas.style.width = `${board.width * scale}px`;
  // Left to follow the bitmap's own ratio, so anything that clamps the width
  // further — the stylesheet's max-width, say — takes the height with it and
  // the board stays square-on rather than squashed.
  canvas.style.height = "auto";
  ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
}

function boardPoint(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const height = boardHeight(difficulty.rows) + headroom();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvasWidth(difficulty.cols),
    // Board coordinates start below the lens strip, so a touch in the strip
    // reads as a negative y — above the ceiling, which is where it is.
    y: ((event.clientY - rect.top) / rect.height) * height - headroom(),
  };
}

function restart(): void {
  state = createGame(difficulty, Math.floor(Math.random() * 0xffffffff));
  lastStatus = state.status;
  touch = null;
  lensShowing = false;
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

function drawAimModes(): void {
  aimModeBar.replaceChildren();
  for (const mode of AIM_MODES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = mode.label;
    button.dataset.active = String(mode.id === aimMode);
    button.addEventListener("click", () => changeAim(mode.id));
    aimModeBar.append(button);
  }
  hint.textContent = AIM_MODES.find((mode) => mode.id === aimMode)!.hint;
  shootButton.hidden = aimMode !== "button";
}

/** The button takes room of its own below the board, so re-fit after a change. */
function changeAim(mode: AimMode): void {
  aimMode = mode;
  saveAim(store, mode);
  touch = null;
  lensShowing = false;
  drawAimModes();
  resize();
}

function drawLensSettings(): void {
  lensToggle.checked = lens.enabled;
  lensDelayInput.value = String(lens.delay);
  lensDelayInput.disabled = !lens.enabled;
  lensDelayRow.dataset.off = String(!lens.enabled);
  lensDelayText.textContent = lens.delay === 0 ? "no wait" : `${lens.delay}s hold`;
}

/** Switching the lens on or off changes the board's size, so re-fit it. */
function changeLens(change: Partial<LensSettings>): void {
  lens = { ...lens, ...change };
  saveLens(store, lens);
  drawLensSettings();
  resize();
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

/** A press-and-hold aim in progress, if any. */
let hold: AimHold | null = null;
/**
 * Where the finger holding the aim is, in board coordinates. Only a touch sets
 * it: a mouse has a hover to inspect the board with and a cursor that hides
 * nothing, so it needs no lens over the landing spot.
 */
let touch: { x: number; y: number } | null = null;
/**
 * Whether the hold has earned the lens. It is remembered rather than recomputed
 * from the hold alone: with a shoot button the finger lifts long before the
 * shot, and the whole point of that mode is to leave the landing on screen to
 * be studied while the board is clear.
 */
let lensShowing = false;

/** Fire, and put the lens away with the aim it was showing. */
function fire(): void {
  shoot(state);
  touch = null;
  lensShowing = false;
}

function aimAt(event: PointerEvent): void {
  const point = boardPoint(event);
  if (touch) touch = point;
  setAim(state, point.x, point.y);
}

function finished(): boolean {
  return state.status === "won" || state.status === "lost";
}

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  // One pointer at a time: a second finger landing mid-aim is not a second shot.
  if (hold) return;
  hold = beginHold(event.pointerId, finished(), performance.now());
  if (event.pointerType !== "mouse") touch = boardPoint(event);
  // Capture, so a drag that leaves the canvas still reports — the way off the
  // bottom of the board is also the way to cancel.
  canvas.setPointerCapture(event.pointerId);
  aimAt(event);
});

canvas.addEventListener("pointermove", (event) => {
  if (!hold) {
    // No hold: a mouse hovering the board still aims it.
    aimAt(event);
    return;
  }
  if (event.pointerId !== hold.pointerId) return;
  // Cancelling only means something where lifting the finger is what fires: a
  // shoot button gives the player a plainer way to think better of a shot.
  if (aimMode === "release") hold = trackHold(hold, boardPoint(event).y, state.height);
  // A cancelled hold freezes the guide where it was, rather than letting it
  // swing to the horizon as the finger slides away.
  if (!hold.cancelled) aimAt(event);
});

function endHold(event: PointerEvent, aborted: boolean): void {
  if (!hold || event.pointerId !== hold.pointerId) return;
  const release = aborted ? "none" : releaseHold(hold, aimMode);
  hold = null;
  // In button mode the aim outlives the finger that set it, and so does the
  // lens over where it points.
  if (aimMode === "release" || aborted) {
    touch = null;
    lensShowing = false;
  }
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }

  // Only a hold that began on a finished board replays it: a shot that lands the
  // winner mid-drag must not have the same release wipe the result away.
  if (release === "restart") restart();
  else if (release === "shoot") fire();
}

canvas.addEventListener("pointerup", (event) => endHold(event, false));
canvas.addEventListener("pointercancel", (event) => endHold(event, true));
// The browser can take the pointer away without a pointercancel — treat that as
// an abort rather than leaving a hold that nothing will ever release.
canvas.addEventListener("lostpointercapture", (event) => endHold(event, true));

window.addEventListener("keydown", (event) => {
  if (event.key === "r" || event.key === "R") restart();
  if (event.key === " ") {
    event.preventDefault();
    fire();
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

shootButton.addEventListener("click", fire);
lensToggle.addEventListener("change", () => changeLens({ enabled: lensToggle.checked }));
lensDelayInput.addEventListener("input", () =>
  changeLens({ delay: lensDelay(lensDelayInput.value) }),
);

window.addEventListener("resize", resize);
// The slider offers exactly the delays the setting knows about.
lensDelayInput.min = "0";
lensDelayInput.max = String(LENS_DELAY_MAX);
lensDelayInput.step = String(LENS_DELAY_STEP);
settingsRow.hidden = !touchCapable;
drawAimModes();
drawLensSettings();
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
  if (hold) lensShowing = lensDue(hold, now, lens.delay);
  if (aimMode === "button") shootButton.disabled = state.status !== "aiming";

  render(ctx, state, {
    cancelled: hold?.cancelled ?? false,
    lens: lens.enabled && touch !== null && lensShowing,
    headroom: headroom(),
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
