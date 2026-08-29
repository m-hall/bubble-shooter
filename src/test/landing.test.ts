import { describe, expect, test } from "bun:test";
import {
  BUBBLE_RADIUS,
  COLORS,
  HIT_DISTANCE,
  LENS_CLEARANCE,
  LENS_RADIUS,
  type BubbleColor,
} from "../game/constants.ts";
import { difficultyById, type DifficultyId } from "../game/difficulty.ts";
import { cellCenter, createGrid, type Cell, type Grid } from "../game/grid.ts";
import { lensCenter } from "../game/render.ts";
import {
  createGame,
  occupied,
  predictLanding,
  setAim,
  shoot,
  step,
  type GameState,
} from "../game/state.ts";

/**
 * A board of one colour with a shot of another: whatever the shot hits, it
 * sticks rather than popping, so the cell it filled can be read off the grid.
 */
function inertBoard(id: DifficultyId, rows: number): GameState {
  const state = createGame(difficultyById(id), 1);
  state.grid = createGrid(state.difficulty.rows, state.difficulty.cols);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < state.difficulty.cols; col++) {
      state.grid[row]![col] = { color: COLORS[0] as BubbleColor };
    }
  }
  state.current = COLORS[1] as BubbleColor;
  state.next = COLORS[1] as BubbleColor;
  return state;
}

const filled = (grid: Grid): number =>
  grid.reduce((count, cells) => count + cells.filter((bubble) => bubble !== null).length, 0);

/** The one cell that gained a bubble. */
function landedCell(before: Grid, after: Grid): Cell | null {
  for (let row = 0; row < after.length; row++) {
    for (let col = 0; col < after[row]!.length; col++) {
      if (!before[row]![col] && after[row]![col]) return { row, col };
    }
  }
  return null;
}

/** Fire and run the real simulation out, returning the cell the shot filled. */
function simulate(state: GameState): Cell | null {
  const before = state.grid.map((cells) => [...cells]);
  shoot(state);
  for (let i = 0; i < 4000 && state.status === "flying"; i++) step(state, 1 / 120);
  expect(state.status).not.toBe("flying");
  return landedCell(before, state.grid);
}

describe("predicting where a shot lands", () => {
  test("the prediction is the cell the shot actually fills", () => {
    // A sweep across the board: steep shots that go straight into the pack, and
    // shallow ones that cross it several times off the walls first.
    for (const id of ["easy", "normal", "extra-hard"] as DifficultyId[]) {
      const reference = inertBoard(id, 6);
      for (let x = 0; x <= reference.width; x += 17) {
        for (const drop of [40, 300]) {
          const state = inertBoard(id, 6);
          const before = filled(state.grid);
          setAim(state, x, state.launcher.y - drop);

          const predicted = predictLanding(state);
          const landed = simulate(state);

          expect(filled(state.grid)).toBe(before + 1); // nothing popped
          expect(landed).not.toBeNull();
          expect(predicted).toEqual(landed!);
        }
      }
    }
  });

  test("a shot with a clear run lands against the ceiling", () => {
    const state = createGame(difficultyById("normal"), 1);
    state.grid = createGrid(state.difficulty.rows, state.difficulty.cols);
    setAim(state, state.launcher.x, 0);

    expect(predictLanding(state)!.row).toBe(0);
  });

  test("the landing is found past the end of the guide the board draws", () => {
    // Extra hard draws 96px of guide and no bounces at all; the lens still has
    // to name the cell, which is most of a board away.
    const state = inertBoard("extra-hard", 4);
    setAim(state, state.launcher.x + 400, state.launcher.y - 60);

    const landing = predictLanding(state);
    expect(landing).not.toBeNull();
    const spot = cellCenter(landing!.row, landing!.col);
    expect(state.launcher.y - spot.y).toBeGreaterThan(state.difficulty.guideStub * 2);
  });
});

describe("hit testing", () => {
  test("the rows and columns it skips could not have been hits", () => {
    const state = inertBoard("hard", 8);
    // Punch some holes so the test covers edges of the pack, not just its middle.
    for (let i = 0; i < state.grid.length; i++) {
      for (let col = 0; col < state.grid[i]!.length; col++) {
        if ((i * 7 + col * 3) % 5 === 0) state.grid[i]![col] = null;
      }
    }

    const naive = (x: number, y: number): boolean =>
      state.grid.some((cells, row) =>
        cells.some((bubble, col) => {
          if (!bubble) return false;
          const center = cellCenter(row, col);
          return (center.x - x) ** 2 + (center.y - y) ** 2 < HIT_DISTANCE ** 2;
        }),
      );

    for (let x = -10; x < state.width + 10; x += 3) {
      for (let y = -10; y < state.height + 10; y += 3) {
        expect(occupied(state.grid, x, y)).toBe(naive(x, y));
      }
    }
  });
});

describe("placing the lens", () => {
  const board = { width: 722, height: 620 };
  const target = { x: 360, y: 200 };
  const clear = LENS_RADIUS + LENS_CLEARANCE;

  test("with no finger given it sits on the landing spot", () => {
    expect(lensCenter(target, null, board)).toEqual(target);
  });

  test("a finger elsewhere on the board leaves it on the landing spot", () => {
    expect(lensCenter(target, { x: 360, y: 560 }, board)).toEqual(target);
  });

  test("a finger on the landing spot pushes it clear", () => {
    for (const touch of [
      target,
      { x: target.x + 10, y: target.y + 10 },
      { x: target.x, y: target.y + 60 },
      { x: 20, y: 600 },
    ]) {
      const at = lensCenter(target, touch, board);
      expect(Math.hypot(at.x - touch.x, at.y - touch.y)).toBeGreaterThanOrEqual(clear - 0.001);
    }
  });

  test("it is always drawn whole, wherever the shot lands", () => {
    const corners = [
      { x: 0, y: 0 },
      { x: board.width, y: 0 },
      { x: 0, y: board.height },
      { x: board.width, y: board.height },
      { x: BUBBLE_RADIUS, y: BUBBLE_RADIUS },
    ];
    for (const corner of corners) {
      for (const touch of [null, corner, { x: 300, y: 300 }]) {
        const at = lensCenter(corner, touch, board);
        expect(at.x).toBeGreaterThanOrEqual(LENS_RADIUS);
        expect(at.y).toBeGreaterThanOrEqual(LENS_RADIUS);
        expect(at.x).toBeLessThanOrEqual(board.width - LENS_RADIUS);
        expect(at.y).toBeLessThanOrEqual(board.height - LENS_RADIUS);
      }
    }
  });
});
