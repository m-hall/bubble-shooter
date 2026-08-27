import { describe, expect, test } from "bun:test";
import { boardHeight, boardWidth, COLORS, deathLine, startRows } from "../game/constants.ts";
import { DEFAULT_DIFFICULTY, DIFFICULTIES, difficultyById } from "../game/difficulty.ts";
import { cellCenter, createGrid, findFloating } from "../game/grid.ts";
import {
  availableColors,
  createGame,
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
  const state = createGame(DEFAULT_DIFFICULTY, 7);
  state.grid = createGrid(DEFAULT_DIFFICULTY.rows, DEFAULT_DIFFICULTY.cols);
  state.particles = [];
  return state;
}

/**
 * Park one bubble of every colour along the ceiling. Push size scales with the
 * colours left, so this pins it at a single row for tests about row mechanics.
 */
function keepPaletteFull(state: GameState): void {
  state.difficulty.colors.forEach((color, col) => {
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
    setAim(state, state.launcher.x + 100, state.launcher.y + 100);
    expect(Math.sin(state.aim)).toBeLessThan(0);
  });
});

describe("shooting", () => {
  test("a shot sticks to the ceiling on an empty board", () => {
    const state = blankGame();
    state.current = RED;
    setAim(state, state.launcher.x, 0);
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

  test("a push keeps every bubble, including the last of a row", () => {
    const state = blankGame();
    keepPaletteFull(state);
    const cols = state.difficulty.cols;
    // A full row, so the shift has to find a home for the rightmost bubble too.
    for (let col = 0; col < cols; col++) state.grid[0]![col] = { color: RED };

    pushNewRows(state);

    // The row that shifted down, intact, plus the freshly dealt one on top.
    expect(state.grid[1]!.filter(Boolean)).toHaveLength(cols);
    expect(state.grid[0]!.filter(Boolean)).toHaveLength(cols);
    expect(state.grid[1]![cols - 1]).toEqual({ color: RED });
  });

  test("a row push drops bubbles the parity shift strands", () => {
    const state = blankGame();
    keepPaletteFull(state); // full palette, so the push deals a single row
    state.grid[1]![4] = { color: RED }; // held up by the row above it
    state.grid[2]![5] = { color: BLUE }; // hangs off (1,4) and nothing else

    pushNewRows(state);

    // Equal row widths mean nothing is lost to the wall any more, but the row
    // parities still swap under the pack: (1,4) keeps its link upward while
    // (2,5) loses its only neighbour and falls.
    expect(state.grid[2]![4]).toEqual({ color: RED });
    expect(state.grid[3]![5]).toBeNull();
    expect(findFloating(state.grid)).toEqual([]);
  });

  test("a push never leaves a floating bubble behind", () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createGame(difficulty, 21);

      for (let i = 0; i < 4; i++) {
        pushNewRows(state);
        expect(findFloating(state.grid)).toEqual([]);
      }
    }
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
    for (let i = 0; i < state.difficulty.rows; i++) pushNewRows(state);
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
    expect(rowsPerPush(state)).toBe(state.difficulty.colors.length);
  });

  test("a full palette means the most grace and the smallest push", () => {
    const state = blankGame();
    keepPaletteFull(state);

    expect(missesUntilNewRow(state)).toBe(state.difficulty.colors.length + 1);
    expect(rowsPerPush(state)).toBe(1);
  });

  test("a push deals as many rows as the palette is depleted", () => {
    const state = blankGame();
    state.grid[0]![0] = { color: RED };
    state.current = RED;
    state.next = RED;

    pushNewRows(state);

    const filled = state.grid.filter((cells) => cells.some(Boolean));
    expect(filled).toHaveLength(state.difficulty.colors.length + 1); // dealt rows plus the survivor
  });

  test("retiring a colour tightens the grace immediately", () => {
    const state = blankGame();
    keepPaletteFull(state);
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
      setAim(state, state.launcher.x, 0);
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

    setAim(state, state.launcher.x, 0);
    shoot(state);
    settle(state);

    expect(state.status).toBe("aiming");
  });
});

describe("threading a gap", () => {
  /** A solid wall across row 2 with a single empty cell at column 5. */
  function walledGame(): GameState {
    const state = blankGame();
    for (let col = 0; col < DEFAULT_DIFFICULTY.cols; col++) {
      if (col !== 5) state.grid[2]![col] = { color: BLUE };
    }
    state.current = RED;
    return state;
  }

  const wallY = cellCenter(2, 5).y;
  const gapX = cellCenter(2, 5).x;

  test("a shot slightly off-centre still slips through the gap", () => {
    const state = walledGame();
    // 6px off the middle of the gap leaves 30px to the neighbouring bubble's
    // centre, clear of the 27.9px hit distance.
    setAim(state, gapX + 6, wallY);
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
    // 10px off centre leaves only 26px of clearance — inside the hit distance.
    setAim(state, gapX + 10, wallY);
    shoot(state);
    settle(state);

    expect(state.grid.slice(0, 2).flat().filter((b) => b?.color === RED)).toHaveLength(0);
  });
});

describe("difficulty", () => {
  test("a new board starts about half full", () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createGame(difficulty, 11);
      const filled = state.grid.filter((cells) => cells.every((bubble) => bubble !== null));
      const empty = state.grid.filter((cells) => cells.every((bubble) => bubble === null));

      expect(filled.length + empty.length).toBe(difficulty.rows);
      expect(filled.length).toBe(startRows(difficulty.rows));
      expect(Math.abs(filled.length / difficulty.rows - 0.5)).toBeLessThanOrEqual(0.05);
    }
  });

  test("the modes step up in colours and width", () => {
    const [easy, normal, hard, extra] = DIFFICULTIES;

    expect(DIFFICULTIES.map((d) => d.colors.length)).toEqual([5, 6, 7, 8]);
    expect(extra!.cols).toBe(hard!.cols + 2);
    expect(extra!.rows).toBe(hard!.rows + 4);
    expect(easy!.cols).toBeLessThan(normal!.cols);
    expect(normal!.cols).toBeLessThan(hard!.cols);
  });

  test("a board is only ever dealt its own palette", () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createGame(difficulty, 42);
      const dealt = new Set(state.grid.flat().filter(Boolean).map((bubble) => bubble!.color));

      expect(dealt.size).toBeGreaterThan(0);
      for (const color of dealt) expect(difficulty.colors).toContain(color);
      expect(difficulty.colors).toContain(state.current);
      expect(difficulty.colors).toContain(state.next);
    }
  });

  test("new rows respect the difficulty's palette too", () => {
    const easy = difficultyById("easy");
    const state = createGame(easy, 3);

    for (let i = 0; i < 3; i++) pushNewRows(state);

    const dealt = new Set(state.grid.flat().filter(Boolean).map((bubble) => bubble!.color));
    for (const color of dealt) expect(easy.colors).toContain(color);
  });

  test("the board and launcher are sized to the difficulty", () => {
    for (const difficulty of DIFFICULTIES) {
      const state = createGame(difficulty, 1);

      expect(state.width).toBe(boardWidth(difficulty.cols));
      expect(state.launcher.x).toBe(state.width / 2);
      expect(state.grid[0]).toHaveLength(difficulty.cols);
      expect(state.grid[1]).toHaveLength(difficulty.cols); // the half column, not one fewer
    }
  });

  test("a wider board bounces its shots off wider walls", () => {
    const hard = createGame(difficultyById("hard"), 5);
    const easy = createGame(difficultyById("easy"), 5);

    // Fire flat and far to the right on both boards; each must stay inside its own wall.
    for (const state of [easy, hard]) {
      state.grid = createGrid(state.difficulty.rows, state.difficulty.cols);
      setAim(state, state.width * 3, state.launcher.y - 1);
      shoot(state);
      step(state, 1 / 240);

      expect(state.projectile!.x).toBeLessThanOrEqual(state.width);
    }
    expect(hard.width).toBeGreaterThan(easy.width);
  });
});
