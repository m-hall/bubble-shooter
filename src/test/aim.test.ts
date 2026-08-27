import { describe, expect, test } from "bun:test";
import { GUIDE_STUB, PROJECTILE_RADIUS, ROWS } from "../game/constants.ts";
import { DIFFICULTIES, difficultyById, type DifficultyId } from "../game/difficulty.ts";
import { createGrid } from "../game/grid.ts";
import { aimPath } from "../game/render.ts";
import { createGame, setAim, type GameState } from "../game/state.ts";

/** An empty board, so the guide is limited only by the walls and the ceiling. */
function clearBoard(id: DifficultyId): GameState {
  const state = createGame(difficultyById(id), 1);
  state.grid = createGrid(ROWS, state.difficulty.cols);
  return state;
}

/** A shallow shot that crosses the board several times before reaching the top. */
function aimShallow(state: GameState): void {
  setAim(state, state.launcher.x + 400, state.launcher.y - 60);
}

/** Points between the launcher and the end of the line are wall bounces. */
const bounceCount = (path: Array<{ x: number; y: number }>) => path.length - 2;

/** Distance drawn beyond the final bounce the board allows. */
function shallowShot(id: DifficultyId): { bounces: number; stub: number } {
  const state = clearBoard(id);
  aimShallow(state);
  const path = aimPath(state);
  const bounce = path.at(-2)!;
  const end = path.at(-1)!;
  return {
    bounces: bounceCount(path),
    stub: Math.hypot(end.x - bounce.x, end.y - bounce.y),
  };
}

describe("aim guide", () => {
  test("each difficulty follows a different number of bounces", () => {
    expect(shallowShot("easy").bounces).toBe(3);
    expect(shallowShot("normal").bounces).toBe(2);
    expect(shallowShot("hard").bounces).toBe(1);
  });

  test("every difficulty draws the same stub past its last bounce", () => {
    for (const difficulty of DIFFICULTIES) {
      const { stub } = shallowShot(difficulty.id);

      // Traced in 6px steps, so the stub overshoots by at most one step.
      expect(stub).toBeGreaterThanOrEqual(GUIDE_STUB);
      expect(stub).toBeLessThanOrEqual(GUIDE_STUB + 6);
    }
  });

  test("the guide stops rather than showing a bounce it is not allowed", () => {
    const state = clearBoard("hard");
    aimShallow(state);
    const path = aimPath(state);
    const end = path.at(-1)!;

    // One bounce and a stub: the line must not have reached the far wall again.
    expect(end.x).toBeGreaterThan(PROJECTILE_RADIUS + GUIDE_STUB);
    expect(end.x).toBeLessThan(state.width - PROJECTILE_RADIUS);
  });

  test("a shot that never reaches a wall is unaffected by the limit", () => {
    for (const difficulty of DIFFICULTIES) {
      const state = clearBoard(difficulty.id);
      setAim(state, state.launcher.x, 0); // straight up

      const path = aimPath(state);
      expect(bounceCount(path)).toBe(0);
      expect(path.at(-1)!.y).toBeLessThanOrEqual(PROJECTILE_RADIUS + 6);
    }
  });
});
