import { describe, expect, test } from "bun:test";
import { PROJECTILE_RADIUS, ROWS } from "../game/constants.ts";
import { difficultyById } from "../game/difficulty.ts";
import { createGrid } from "../game/grid.ts";
import { aimPath } from "../game/render.ts";
import { createGame, setAim, type GameState } from "../game/state.ts";

/** An empty board, so the guide is limited only by the walls and the ceiling. */
function clearBoard(id: "easy" | "normal" | "hard"): GameState {
  const state = createGame(difficultyById(id), 1);
  state.grid = createGrid(ROWS, state.difficulty.cols);
  return state;
}

/** A shallow shot that crosses the board several times before reaching the top. */
function aimShallow(state: GameState): void {
  setAim(state, state.launcher.x + 400, state.launcher.y - 60);
}

const onWall = (state: GameState, point: { x: number }) =>
  Math.abs(point.x - PROJECTILE_RADIUS) < 0.01 ||
  Math.abs(point.x - (state.width - PROJECTILE_RADIUS)) < 0.01;

/** Points between the launcher and the end of the line are wall bounces. */
const bounceCount = (path: Array<{ x: number; y: number }>) => path.length - 2;

describe("aim guide", () => {
  test("normal stops dead on the second bounce", () => {
    const state = clearBoard("normal");
    aimShallow(state);
    const path = aimPath(state);

    expect(bounceCount(path)).toBe(2);
    // The line ends exactly where it met the wall: no rebound is drawn.
    const end = path.at(-1)!;
    const secondBounce = path.at(-2)!;
    expect(onWall(state, end)).toBe(true);
    expect(end.x).toBeCloseTo(secondBounce.x, 5);
    expect(end.y).toBeCloseTo(secondBounce.y, 5);
  });

  test("hard shows one bounce and only a short stub past it", () => {
    const state = clearBoard("hard");
    aimShallow(state);
    const path = aimPath(state);

    expect(bounceCount(path)).toBe(1);
    const bounce = path.at(-2)!;
    const end = path.at(-1)!;
    const stub = Math.hypot(end.x - bounce.x, end.y - bounce.y);

    expect(stub).toBeGreaterThan(0);
    expect(stub).toBeLessThanOrEqual(state.difficulty.guide.tail + 6);
  });

  test("easy follows the rebound further than the harder boards", () => {
    const shallowBounces = (id: "easy" | "normal" | "hard") => {
      const state = clearBoard(id);
      aimShallow(state);
      return bounceCount(aimPath(state));
    };

    expect(shallowBounces("easy")).toBe(3);
    expect(shallowBounces("easy")).toBeGreaterThan(shallowBounces("normal"));
    expect(shallowBounces("normal")).toBeGreaterThan(shallowBounces("hard"));
  });

  test("easy runs on past its last bounce, rather than stopping on the wall", () => {
    const state = clearBoard("easy");
    aimShallow(state);
    const path = aimPath(state);

    // Unlike normal, the line carries on after the final bounce it is allowed.
    const lastBounce = path.at(-2)!;
    const end = path.at(-1)!;
    expect(Math.hypot(end.x - lastBounce.x, end.y - lastBounce.y)).toBeGreaterThan(
      difficultyById("hard").guide.tail,
    );
  });

  test("a shot that never reaches a wall is unaffected by the limit", () => {
    for (const id of ["easy", "normal", "hard"] as const) {
      const state = clearBoard(id);
      setAim(state, state.launcher.x, 0); // straight up

      const path = aimPath(state);
      expect(bounceCount(path)).toBe(0);
      expect(path.at(-1)!.y).toBeLessThanOrEqual(PROJECTILE_RADIUS + 6);
    }
  });
});
