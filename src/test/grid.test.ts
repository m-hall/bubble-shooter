import { describe, expect, test } from "bun:test";
import { boardWidth, BUBBLE_RADIUS, COLORS } from "../game/constants.ts";
import { DEFAULT_DIFFICULTY } from "../game/difficulty.ts";

const COLS = DEFAULT_DIFFICULTY.cols;
const ROWS = DEFAULT_DIFFICULTY.rows;
import {
  cellCenter,
  createGrid,
  findCluster,
  findFloating,
  neighbors,
  snapTarget,
} from "../game/grid.ts";

const RED = COLORS[0];
const BLUE = COLORS[3];

describe("layout", () => {
  test("odd rows are indented by a radius but just as wide", () => {
    const grid = createGrid(ROWS, COLS);

    expect(grid[0]).toHaveLength(COLS);
    expect(grid[1]).toHaveLength(COLS);
    expect(cellCenter(1, 0).x - cellCenter(0, 0).x).toBeCloseTo(18);
  });

  test("both row parities sit inside the walls", () => {
    // Even rows are flush against the left wall, odd rows against the right.
    expect(cellCenter(0, 0).x - BUBBLE_RADIUS).toBeCloseTo(0);
    expect(cellCenter(1, COLS - 1).x + BUBBLE_RADIUS).toBeCloseTo(boardWidth(COLS));
  });

  test("neighbours are mutual across the row offset", () => {
    for (const cell of neighbors(2, 3)) {
      expect(neighbors(cell.row, cell.col)).toContainEqual({ row: 2, col: 3 });
    }
  });
});

describe("findCluster", () => {
  test("collects only touching bubbles of the same colour", () => {
    const grid = createGrid(ROWS, COLS);
    grid[0]![0] = { color: RED };
    grid[0]![1] = { color: RED };
    grid[1]![0] = { color: RED };
    grid[0]![2] = { color: BLUE };
    grid[0]![5] = { color: RED }; // detached

    const cluster = findCluster(grid, { row: 0, col: 0 }, true);
    expect(cluster).toHaveLength(3);
    expect(cluster).not.toContainEqual({ row: 0, col: 5 });
  });
});

describe("findFloating", () => {
  test("reports bubbles with no path to the ceiling", () => {
    const grid = createGrid(ROWS, COLS);
    grid[0]![4] = { color: RED };
    grid[1]![4] = { color: BLUE };
    grid[5]![7] = { color: BLUE }; // stranded

    expect(findFloating(grid)).toEqual([{ row: 5, col: 7 }]);
  });
});

describe("snapTarget", () => {
  test("picks the nearest empty cell that has support", () => {
    const grid = createGrid(ROWS, COLS);
    grid[0]![3] = { color: RED };
    const below = cellCenter(1, 3);

    expect(snapTarget(grid, below.x, below.y)).toEqual({ row: 1, col: 3 });
  });

  test("an empty board only accepts bubbles on the ceiling row", () => {
    const grid = createGrid(ROWS, COLS);
    const target = snapTarget(grid, cellCenter(6, 6).x, cellCenter(6, 6).y);
    expect(target?.row).toBe(0);
  });
});
