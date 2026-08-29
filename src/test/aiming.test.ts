import { describe, expect, test } from "bun:test";
import { beginHold, belowBoard, releaseHold, trackHold } from "../game/aiming.ts";
import { difficultyById } from "../game/difficulty.ts";
import { createGame, setAim, shoot, type GameState } from "../game/state.ts";

const POINTER = 7;

function board(): GameState {
  return createGame(difficultyById("normal"), 1);
}

/** Aim at a point on the board, the way a drag over it would. */
function dragTo(state: GameState, x: number, y: number): void {
  setAim(state, x, y);
}

describe("press and hold aiming", () => {
  test("a hold keeps aiming and fires nothing until it is released", () => {
    const state = board();
    let hold = beginHold(POINTER, false);

    dragTo(state, state.launcher.x - 200, 0);
    const left = state.aim;
    hold = trackHold(hold, 0, state.height);
    expect(hold.cancelled).toBe(false);
    expect(state.projectile).toBeNull();

    // Still down, still aiming: the guide follows without the shot leaving.
    dragTo(state, state.launcher.x + 200, 0);
    hold = trackHold(hold, 40, state.height);
    expect(state.aim).not.toBe(left);
    expect(state.projectile).toBeNull();

    expect(releaseHold(hold)).toBe("shoot");
    shoot(state);
    expect(state.projectile).not.toBeNull();
    expect(state.moves).toBe(1);
  });

  test("dragging below the bottom of the board cancels the shot", () => {
    const state = board();
    let hold = beginHold(POINTER, false);

    hold = trackHold(hold, state.height + 1, state.height);
    expect(hold.cancelled).toBe(true);
    expect(releaseHold(hold)).toBe("none");
  });

  test("the bottom edge itself is still on the board", () => {
    const state = board();
    expect(belowBoard(state.height, state.height)).toBe(false);
    expect(belowBoard(state.height + 0.5, state.height)).toBe(true);

    const hold = trackHold(beginHold(POINTER, false), state.height, state.height);
    expect(hold.cancelled).toBe(false);
  });

  test("a cancelled hold stays cancelled when the pointer comes back", () => {
    const state = board();
    let hold = beginHold(POINTER, false);

    hold = trackHold(hold, state.height + 60, state.height);
    hold = trackHold(hold, state.launcher.y - 100, state.height);

    expect(hold.cancelled).toBe(true);
    expect(releaseHold(hold)).toBe("none");
  });

  test("a hold that began on a finished board replays it instead of shooting", () => {
    const hold = beginHold(POINTER, true);
    expect(releaseHold(hold)).toBe("restart");
  });

  test("a board that finishes mid-hold is not replayed by the same release", () => {
    // The hold opened while the game was still running; that the shot it was
    // aiming has since won the board must not wipe the result on release.
    const hold = beginHold(POINTER, false);
    expect(releaseHold(hold)).toBe("shoot");
  });

  test("a cancelled hold on a finished board does not replay it either", () => {
    const state = board();
    const hold = trackHold(beginHold(POINTER, true), state.height + 10, state.height);
    expect(releaseHold(hold)).toBe("none");
  });
});
