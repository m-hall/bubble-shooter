import { describe, expect, test } from "bun:test";
import { boardHeight, canvasWidth } from "../game/constants.ts";
import { DIFFICULTIES } from "../game/difficulty.ts";
import { fitScale } from "../game/layout.ts";

const board = { width: 480, height: 800 };

describe("fitting the board to the screen", () => {
  test("a screen with room to spare draws the board at its own size", () => {
    expect(fitScale(board, { width: 1200, height: 900 })).toBe(1);
    expect(fitScale(board, { width: 480, height: 800 })).toBe(1);
  });

  test("a narrow screen shrinks the board by its width", () => {
    expect(fitScale(board, { width: 240, height: 900 })).toBe(0.5);
  });

  test("a short screen shrinks the board by its height", () => {
    expect(fitScale(board, { width: 1200, height: 400 })).toBe(0.5);
  });

  test("the tighter axis wins, so the whole board fits", () => {
    const screen = { width: 360, height: 400 };
    const scale = fitScale(board, screen);

    expect(scale).toBe(0.5);
    expect(board.width * scale).toBeLessThanOrEqual(screen.width);
    expect(board.height * scale).toBeLessThanOrEqual(screen.height);
  });

  test("an axis that cannot be measured is not treated as no room at all", () => {
    // A hidden or not-yet-laid-out page measures 0; shrinking to nothing there
    // would leave a canvas with no pixels to draw into.
    expect(fitScale(board, { width: 0, height: 0 })).toBe(1);
    expect(fitScale(board, { width: 240, height: 0 })).toBe(0.5);
  });

  test("every difficulty fits a phone-sized screen once scaled", () => {
    const screen = { width: 360, height: 640 };
    for (const difficulty of DIFFICULTIES) {
      const size = {
        width: canvasWidth(difficulty.cols),
        height: boardHeight(difficulty.rows),
      };
      const scale = fitScale(size, screen);

      expect(scale).toBeGreaterThan(0);
      expect(size.width * scale).toBeLessThanOrEqual(screen.width + 0.001);
      expect(size.height * scale).toBeLessThanOrEqual(screen.height + 0.001);
    }
  });
});
