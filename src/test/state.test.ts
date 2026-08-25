import { describe, expect, test } from "bun:test";
import { COLORS, ROWS, SHOTS_PER_ROW } from "../game/constants.ts";
import { cellCenter, colsInRow, createGrid } from "../game/grid.ts";
import {
  availableColors,
  createGame,
  LAUNCHER,
  pushNewRow,
  setAim,
  shoot,
  step,
  type GameState,
} from "../game/state.ts";

const RED = COLORS[0];
const BLUE = COLORS[3];

function blankGame(): GameState {
  const state = createGame(7);
  state.grid = createGrid(ROWS);
  state.particles = [];
  return state;
}

/** Run the simulation until the shot lands or we give up. */
function settle(state: GameState): void {
  for (let i = 0; i < 600 && state.status === "flying"; i++) step(state, 1 / 120);
}

describe("aiming", () => {
  test("never points at or below the horizon", () => {
    const state = blankGame();
    setAim(state, LAUNCHER.x + 100, LAUNCHER.y + 100);
    expect(Math.sin(state.aim)).toBeLessThan(0);
  });
});

describe("shooting", () => {
  test("a shot sticks to the ceiling on an empty board", () => {
    const state = blankGame();
    state.current = RED;
    setAim(state, LAUNCHER.x, 0);
    shoot(state);
    settle(state);

    expect(state.status).toBe("aiming");
    expect(state.grid[0]!.some((bubble) => bubble?.color === RED)).toBe(true);
  });

  test("completing a trio pops it and scores", () => {
    const state = blankGame();
    state.grid[0]![5] = { color: RED };
    state.grid[0]![6] = { color: RED };
    state.current = RED;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    const remaining = state.grid.flat().filter(Boolean);
    expect(remaining).toHaveLength(0);
    expect(state.score).toBeGreaterThan(0);
  });

  test("a mismatched shot just sticks", () => {
    const state = blankGame();
    state.grid[0]![5] = { color: RED };
    state.grid[0]![6] = { color: RED };
    state.current = BLUE;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.grid.flat().filter(Boolean)).toHaveLength(3);
    expect(state.score).toBe(0);
  });

  test("bubbles cut loose by a pop fall too", () => {
    const state = blankGame();
    state.grid[0]![5] = { color: RED };
    state.grid[0]![6] = { color: RED };
    state.grid[1]![5] = { color: BLUE }; // hangs off the trio
    state.current = RED;

    const gap = cellCenter(1, 4);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.grid.flat().filter(Boolean)).toHaveLength(0);
  });
});

describe("the row counter", () => {
  /** Set up a board where a shot into the row-1 gap under col 5 completes a trio. */
  function primed(color: (typeof COLORS)[number]) {
    const state = blankGame();
    state.grid[0]![5] = { color: RED };
    state.grid[0]![6] = { color: RED };
    state.current = color;
    return state;
  }

  test("holds still when the shot pops a cluster", () => {
    const state = primed(RED);
    const before = state.shotsUntilNewRow;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.score).toBeGreaterThan(0);
    expect(state.shotsUntilNewRow).toBe(before);
  });

  test("ticks down when the shot pops nothing", () => {
    const state = primed(BLUE);
    const before = state.shotsUntilNewRow;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.score).toBe(0);
    expect(state.shotsUntilNewRow).toBe(before - 1);
  });

  test("a run of scoring shots never deals a new row", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: BLUE }; // keeps the board from being cleared outright

    for (let shot = 0; shot < SHOTS_PER_ROW + 2; shot++) {
      state.grid[0]![5] = { color: RED };
      state.grid[0]![6] = { color: RED };
      state.current = RED;

      const gap = cellCenter(1, 5);
      setAim(state, gap.x, gap.y);
      shoot(state);
      settle(state);
    }

    expect(state.status).toBe("aiming");
    expect(state.shotsUntilNewRow).toBe(SHOTS_PER_ROW);
    expect(state.grid.flat().filter(Boolean)).toHaveLength(1);
  });
});

describe("pressure", () => {
  test("a new row arrives after the shot counter runs out", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    pushNewRow(state);

    expect(state.grid[1]![0]).toEqual({ color: RED });
    expect(state.grid[0]!.every((bubble) => bubble !== null)).toBe(true);
    expect(state.shotsUntilNewRow).toBe(SHOTS_PER_ROW);
  });

  test("a row push drops bubbles it strands", () => {
    const state = blankGame();
    // The last column only exists on even rows, so this pair is cut loose when
    // the shift moves row 0 onto the narrower row 1.
    state.grid[0]![11] = { color: RED };
    state.grid[1]![10] = { color: BLUE };

    pushNewRow(state);

    const remaining = state.grid.flat().filter(Boolean);
    expect(remaining).toHaveLength(colsInRow(0)); // just the freshly dealt row
    expect(state.grid[2]![10]).toBeNull();
  });

  test("a row push keeps bubbles that are still hanging from the ceiling", () => {
    const state = blankGame();
    state.grid[0]![3] = { color: RED };
    state.grid[1]![3] = { color: BLUE };

    pushNewRow(state);

    expect(state.grid[1]![3]).toEqual({ color: RED });
    expect(state.grid[2]![3]).toEqual({ color: BLUE });
  });

  test("the game is lost when the pack reaches the launcher", () => {
    const state = blankGame();
    for (let i = 0; i < ROWS; i++) pushNewRow(state);
    expect(state.status).toBe("lost");
  });
});

describe("the colour pool", () => {
  test("counts what is on the board plus what the launcher holds", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = BLUE;
    state.next = BLUE;

    expect(availableColors(state)).toEqual([RED, BLUE]);
  });

  test("a colour with no bubbles left is out of circulation", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;

    expect(availableColors(state)).toEqual([RED]);
  });

  test("new rows are only dealt colours still in circulation", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;

    for (let i = 0; i < 5; i++) pushNewRow(state);

    const dealt = new Set(state.grid.flat().filter(Boolean).map((bubble) => bubble!.color));
    expect([...dealt]).toEqual([RED]);
  });

  test("popping the last of a colour retires it from later rows", () => {
    const state = blankGame();
    state.grid[0]![5] = { color: BLUE };
    state.grid[0]![6] = { color: BLUE };
    state.grid[1]![8] = { color: RED }; // the survivors
    state.grid[0]![9] = { color: RED };
    state.current = BLUE;
    state.next = RED;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(availableColors(state)).toEqual([RED]);

    pushNewRow(state);
    const dealt = new Set(state.grid[0]!.filter(Boolean).map((bubble) => bubble!.color));
    expect([...dealt]).toEqual([RED]);
  });
});
