/**
 * The board is drawn at a fixed pixel size, so a screen narrower or shorter
 * than that size has to scale it down. Every axis must shrink by the same
 * factor: squeezing the width alone — which is all a `max-width` does — turns
 * every bubble into an ellipse and skews the aim guide away from the line the
 * shot will actually take.
 */
export interface Size {
  width: number;
  height: number;
}

/** An axis with no measurable room imposes no limit of its own. */
function limit(available: number, board: number): number {
  return available > 0 && board > 0 ? available / board : Infinity;
}

/**
 * Screen pixels per board pixel: the tighter of the two axes, and never more
 * than 1 — the board is scaled down to fit, never blown up to fill.
 */
export function fitScale(board: Size, screen: Size): number {
  return Math.min(1, limit(screen.width, board.width), limit(screen.height, board.height));
}
