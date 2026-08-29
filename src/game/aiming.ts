/**
 * A press-and-hold aim.
 *
 * A mouse aims by hovering, so pressing it can fire straight away. A finger has
 * no hover: the first the game hears of it is a touch already on the board, and
 * firing on contact means every shot leaves before the player has looked at the
 * guide. So a press only opens a hold — the aim follows the pointer for as long
 * as it is down, and the shot leaves when it lifts. Dragging off the bottom of
 * the board cancels the hold instead, which gives a finger a way to back out of
 * a shot it no longer wants.
 */
export interface AimHold {
  /** The pointer that opened the hold; while it runs, other pointers are ignored. */
  pointerId: number;
  /** The board was already finished when the hold began, so lifting replays it. */
  restarting: boolean;
  /** The pointer has strayed below the board: lifting now fires nothing. */
  cancelled: boolean;
  /** When the pointer went down, in milliseconds on the caller's clock. */
  began: number;
}

/** What lifting the pointer should do. */
export type AimRelease = "shoot" | "restart" | "none";

/**
 * How a touch fires. Lifting the finger is the quick way — aim and shot are one
 * gesture — but the finger is over the board right up to the moment the shot
 * leaves, and the last thing it does before firing is move. `button` splits the
 * two: the touch only ever aims, the aim stays put when the finger lifts, and a
 * button of its own fires it once the board can be seen again.
 */
export type AimMode = "release" | "button";

export function beginHold(pointerId: number, finished: boolean, now: number): AimHold {
  return { pointerId, restarting: finished, cancelled: false, began: now };
}

/** Below the bottom edge of the board — the far side of everything playable. */
export function belowBoard(y: number, height: number): boolean {
  return y > height;
}

/**
 * Follow the pointer. Once a hold is cancelled it stays cancelled, even if the
 * pointer comes back over the board: a shot the player has already pulled out of
 * should not re-arm itself under their finger.
 */
export function trackHold(hold: AimHold, y: number, height: number): AimHold {
  if (hold.cancelled || !belowBoard(y, height)) return hold;
  return { ...hold, cancelled: true };
}

/**
 * Whether the hold has lingered long enough to earn the lens. A delay of zero
 * shows it the moment the finger lands; anything longer keeps it off an aim the
 * player takes straight away, and it stays up for the rest of the hold once it
 * has appeared rather than blinking as the aim moves.
 */
export function lensDue(hold: AimHold, now: number, delay: number): boolean {
  return !hold.cancelled && now - hold.began >= delay * 1000;
}

export function releaseHold(hold: AimHold, mode: AimMode = "release"): AimRelease {
  if (hold.cancelled) return "none";
  // A finished board replays on a tap whichever way shots are fired: there is
  // no aim to leave standing, and the shoot button has nothing to fire.
  if (hold.restarting) return "restart";
  return mode === "button" ? "none" : "shoot";
}
