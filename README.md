# Bubble Shooter

A canvas bubble shooter for the web, built on Bun with no runtime dependencies.

## Getting started

```bash
mise install
bun install
bun run dev
```

Then open the printed URL. Move the pointer to aim; press or touch the board to
take aim and lift to shoot — dragging off the bottom of the board first cancels
the shot. `R` restarts. A screen too small for the board scales the whole thing
down to fit, so the board keeps its shape wherever it is played. A finger also gets a lens in the strip
above the board, magnifying the cell its shot would fill even when the aim guide
stops well short of it. The lens can be switched off, or made to wait out a hold
of up to two seconds, from the settings above the board; the strip is only kept
on a device that can be touched. A touch can also be set to aim only, with a
Shoot button of its own below the board: the aim stays where the finger left it,
and the lens stays over it until the shot is fired.

## How it plays

A bubble shrinks while it is in flight, so a well-aimed shot can slip through a
one-cell channel that a resting bubble would not fit into. Bubbles sit on a hexagonal
grid. Land a bubble against two or more of its own colour
and the whole touching cluster pops; anything left hanging with no path to the ceiling
falls as well. Clear the last bubble of a colour and that colour is retired — it is
never dealt again, and its hex in the side indicator dims. Six shots that fail to pop
anything and the ceiling deals a fresh row,
pushing the pack down — let it cross the dashed line and the game ends. Keep scoring and
the counter never moves, so a good run holds the ceiling off indefinitely.

## Difficulty

| Mode | Colours | Board | Aim guide |
| --- | --- | --- | --- |
| Easy | 5 | 15 × 17 | 3 bounces + 68px |
| Normal | 6 | 17 × 17 | 2 bounces + 68px |
| Hard | 7 | 19 × 17 | 1 bounce + 68px |
| Extra Hard | 8 | 21 × 21 | 96px stub only |

Every board starts half full, leaving the lower half to work in. Each step up adds a
colour, widens the board, and shows less of the aim guide: easy follows three rebounds,
normal two, hard one, each with a short stub past the last one — enough to read which way
the shot leaves the wall, not enough to follow it home. Extra Hard predicts no rebound at
all, just a longer stub off the launcher, and is four rows taller to work in. More colours means longer odds on a
match and, because the pressure rules scale with the palette, more grace per miss but a
bigger push when one lands. The choice is remembered between visits.

## Colours

The first six colours are vivid hues spread around the wheel, with no two similar hues
sharing a brightness. Six is about the limit for hues that stay separable at bubble size,
so the seventh and eighth are deliberately desaturated instead — a neutral grey and a
warm brown — which no vivid colour can be mistaken for.

## Scores

Only a cleared board is recorded — losing runs leave no trace. Each difficulty keeps its
own table of five, since a clear on a narrow five-colour board is not the same
achievement as one on a wide seven-colour board. Lower is better on both axes: runs
rank by score first, then by the moves they took. Reset
clears the table — the button arms on the first click and wipes on the second.

## Deployment

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds the site and
publishes it to GitHub Pages on every push to `main`, and can be re-run by hand from the
Actions tab. It typechecks and runs the tests first, so a red build never ships.

One-time setup on the repository: **Settings → Pages → Build and deployment → Source:
GitHub Actions**. No secrets or tokens are needed — the workflow authenticates with the
job's own `id-token`.

The bundle references its assets with relative paths, so it works unchanged whether it is
served from a domain root or a `/<repo>/` subpath.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html` | Page shell and canvas |
| `src/main.ts` | Input, resize, and the animation loop |
| `src/game/constants.ts` | Board dimensions, palette, tuning values |
| `src/game/difficulty.ts` | The three modes and their palettes and widths |
| `src/game/grid.ts` | Hex grid maths, cluster and floating-bubble search |
| `src/game/state.ts` | Game state, shooting, collisions, scoring |
| `src/game/render.ts` | Canvas drawing and the aim guide |
| `src/game/aiming.ts` | Press-and-hold aiming: what a release fires, what cancels it, when the lens is due |
| `src/game/layout.ts` | Scaling the board down to fit the screen it is drawn on |
| `src/game/settings.ts` | Touch settings: how a touch fires, and the landing lens |
| `src/game/scores.ts` | Top-five table and its local-storage persistence |
| `src/test/` | `bun test` suites over the pure game logic |

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Hot-reloading dev server |
| `bun run build` | Bundle to a clean `dist/` |
| `bun test` | Unit tests |
| `bun run typecheck` | `tsc --noEmit` |

AI agents working on this repo: read [AGENTS.md](AGENTS.md) first.
