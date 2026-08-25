import { describe, expect, test } from "bun:test";
import { COLORS, ROWS } from "../game/constants.ts";
import { cellCenter, colsInRow, createGrid } from "../game/grid.ts";
import {
  availableColors,
  createGame,
  LAUNCHER,
  missesRemaining,
  missesUntilNewRow,
  pushNewRows,
  rowsPerPush,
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

/**
 * Park one bubble of every colour along the ceiling. Push size scales with the
 * colours left, so this pins it at a single row for tests about row mechanics.
 */
function keepPaletteFull(state: GameState): void {
  COLORS.forEach((color, col) => {
    state.grid[0]![col] = { color };
  });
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
    const before = state.missesSincePush;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.score).toBeGreaterThan(0);
    expect(state.missesSincePush).toBe(before);
  });

  test("ticks down when the shot pops nothing", () => {
    const state = primed(BLUE);
    const before = state.missesSincePush;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.score).toBe(0);
    expect(state.missesSincePush).toBe(before + 1);
  });

  test("a run of scoring shots never deals a new row", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: BLUE }; // keeps the board from being cleared outright

    for (let shot = 0; shot < missesUntilNewRow(state) + 2; shot++) {
      state.grid[0]![5] = { color: RED };
      state.grid[0]![6] = { color: RED };
      state.current = RED;

      const gap = cellCenter(1, 5);
      setAim(state, gap.x, gap.y);
      shoot(state);
      settle(state);
    }

    expect(state.status).toBe("aiming");
    expect(state.missesSincePush).toBe(0);
    expect(state.grid.flat().filter(Boolean)).toHaveLength(1);
  });
});

describe("pressure", () => {
  test("a push shifts the pack down and deals along the ceiling", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;
    const rows = rowsPerPush(state);

    pushNewRows(state);

    expect(state.grid[rows]![0]).toEqual({ color: RED });
    expect(state.grid[0]!.every((bubble) => bubble !== null)).toBe(true);
    expect(state.missesSincePush).toBe(0);
  });

  test("a row push drops bubbles it strands", () => {
    const state = blankGame();
    keepPaletteFull(state);
    // The last column only exists on even rows, so this pair is cut loose when
    // the shift moves row 0 onto the narrower row 1.
    state.grid[0]![11] = { color: RED };
    state.grid[1]![10] = { color: BLUE };

    pushNewRows(state);

    const remaining = state.grid.flat().filter(Boolean);
    // The freshly dealt row, plus the palette markers that shifted down intact.
    expect(remaining).toHaveLength(colsInRow(0) + COLORS.length);
    expect(state.grid[2]![10]).toBeNull();
  });

  test("a row push keeps bubbles that are still hanging from the ceiling", () => {
    const state = blankGame();
    keepPaletteFull(state);
    state.grid[0]![8] = { color: RED };
    state.grid[1]![8] = { color: BLUE };

    pushNewRows(state);

    expect(state.grid[1]![8]).toEqual({ color: RED });
    expect(state.grid[2]![8]).toEqual({ color: BLUE });
  });

  test("the game is lost when the pack reaches the launcher", () => {
    const state = blankGame();
    for (let i = 0; i < ROWS; i++) pushNewRows(state);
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

    for (let i = 0; i < 5; i++) pushNewRows(state);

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

    pushNewRows(state);
    const dealt = new Set(state.grid[0]!.filter(Boolean).map((bubble) => bubble!.color));
    expect([...dealt]).toEqual([RED]);
  });
});

describe("difficulty scaling", () => {
  test("grace and push size are mirror images of the colours left", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;

    expect(availableColors(state)).toHaveLength(1);
    expect(missesUntilNewRow(state)).toBe(2);
    expect(rowsPerPush(state)).toBe(COLORS.length);
  });

  test("a full palette means the most grace and the smallest push", () => {
    const state = blankGame();
    COLORS.forEach((color, col) => {
      state.grid[0]![col] = { color };
    });

    expect(missesUntilNewRow(state)).toBe(COLORS.length + 1);
    expect(rowsPerPush(state)).toBe(1);
  });

  test("a push deals as many rows as the palette is depleted", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;

    pushNewRows(state);

    const filled = state.grid.filter((cells) => cells.some(Boolean));
    expect(filled).toHaveLength(COLORS.length + 1); // the dealt rows plus the survivor
  });

  test("retiring a colour tightens the grace immediately", () => {
    const state = blankGame();
    COLORS.forEach((color, col) => {
      state.grid[0]![col] = { color };
    });
    const before = missesRemaining(state);

    state.grid[0]![5] = null; // that colour's last bubble pops
    state.current = RED;
    state.next = RED;

    expect(missesRemaining(state)).toBe(before - 1);
  });
});

describe("move counting", () => {
  test("each shot fired counts as one move", () => {
    const state = blankGame();
    keepPaletteFull(state);
    expect(state.moves).toBe(0);

    for (let i = 0; i < 3; i++) {
      setAim(state, LAUNCHER.x, 0);
      shoot(state);
      settle(state);
    }

    expect(state.moves).toBe(3);
  });

  test("a blocked shot is not a move", () => {
    const state = blankGame();
    state.status = "lost";

    shoot(state);

    expect(state.moves).toBe(0);
  });
});

describe("run outcome", () => {
  test("clearing the last bubble wins the board", () => {
    const state = blankGame();
    state.grid[0]![5] = { color: RED };
    state.grid[0]![6] = { color: RED };
    state.current = RED;

    const gap = cellCenter(1, 5);
    setAim(state, gap.x, gap.y);
    shoot(state);
    settle(state);

    expect(state.grid.flat().filter(Boolean)).toHaveLength(0);
    expect(state.status).toBe("won");
  });

  test("a board with bubbles left on it is not won", () => {
    const state = blankGame();
    keepPaletteFull(state);
    state.current = RED;

    setAim(state, LAUNCHER.x, 0);
    shoot(state);
    settle(state);

    expect(state.status).toBe("aiming");
  });
});

describe("threading a gap", () => {
  /** A solid wall across row 2 with a single empty cell at column 5. */
  function walledGame(): GameState {
    const state = blankGame();
    for (let col = 0; col < colsInRow(2); col++) {
      if (col !== 5) state.grid[2]![col] = { color: BLUE };
    }
    state.current = RED;
    return state;
  }

  const wallY = cellCenter(2, 5).y;
  const gapX = cellCenter(2, 5).x;

  test("a shot slightly off-centre still slips through the gap", () => {
    const state = walledGame();
    // 4px off the middle of the gap: 32px from the neighbouring bubble's centre,
    // inside the old 33.1px hit distance but outside the new 30.6px one.
    setAim(state, gapX + 4, wallY);
    shoot(state);
    settle(state);

    const above = state.grid.slice(0, 2).flat().filter((b) => b?.color === RED);
    const below = state.grid.slice(3).flat().filter((b) => b?.color === RED);
    expect(above).toHaveLength(1);
    expect(below).toHaveLength(0);
  });

  test("a shot at the wall itself still stops below it", () => {
    const state = walledGame();
    setAim(state, cellCenter(2, 6).x, wallY);
    shoot(state);
    settle(state);

    const above = state.grid.slice(0, 2).flat().filter((b) => b?.color === RED);
    const below = state.grid.slice(3).flat().filter((b) => b?.color === RED);
    expect(above).toHaveLength(0);
    expect(below).toHaveLength(1);
  });

  test("a shot wide of the gap is still blocked", () => {
    const state = walledGame();
    // 8px off centre leaves only 28px of clearance — inside the hit distance.
    setAim(state, gapX + 8, wallY);
    shoot(state);
    settle(state);

    expect(state.grid.slice(0, 2).flat().filter((b) => b?.color === RED)).toHaveLength(0);
  });
});
