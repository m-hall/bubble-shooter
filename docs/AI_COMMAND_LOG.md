# AI Command Log

Every prompt sent to an AI agent while building this repository, in order.
See [AGENTS.md](../AGENTS.md) for how and when to add an entry.

| # | Date (UTC) | Git user | Model | Commit(s) | Prompt |
| --- | --- | --- | --- | --- | --- |
| 1 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `da682b3`, `84184bb`, `bae1a54`, `8d37e81`, `211204e` | [Bootstrap the repo, tooling, logging convention, and the game](#1) |
| 2 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `3c101b3` | [Make the bubble colours more distinct](#2) |
| 3 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `4937fd8` | [Hold the row counter when a shot scores](#3) |
| 4 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `ecf9430` | [Retire exhausted colours; add a hex indicator of the pool](#4) |
| 5 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `1206fe3` | [Remove bubbles disconnected by a new row](#5) |
| 6 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `81fb7a2` | [Scale rows per push and miss grace to the colours remaining](#6) |
| 7 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `9ffd258` | [Track the top 5 runs in local storage, with moves and a reset button](#7) |
| 8 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `d9a1665` | [Only save a score when the grid is cleared](#8) |
| 9 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `56eeabe` | [Shrink the bubble in motion so it can slide between bubbles](#9) |
| 10 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `2c37515` | [Shrink the flying bubble further for sneaky shots](#10) |
| 11 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `d55b1f7` | [Add easy/normal/hard modes with 5/6/7 colours and increasing width](#11) |
| 12 | 2026-08-24 | m-hall <github@mhall.ca> | claude-opus-5 | `32bae82` | [Widen each difficulty by 3 columns and start boards 50% full](#12) |
| 13 | 2026-08-25 | m-hall <github@mhall.ca> | claude-opus-5 | `37e73f9` | [Set normal to 16 columns and hard to 18](#13) |
| 14 | 2026-08-25 | m-hall <github@mhall.ca> | claude-opus-5 | `c53a662` | [Fix the score overlapping the moves counter](#14) |
| 15 | 2026-08-26 | m-hall <github@mhall.ca> | claude-opus-5 | `89606cc` | [Add a GitHub Actions workflow to deploy the game](#15) |
| 16 | 2026-08-26 | m-hall <github@mhall.ca> | claude-opus-5 | `3e68569` | [Limit the aim guide: two bounces on normal, one plus a stub on hard](#16) |
| 17 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `0744d42` | [Set hard's stub to 68px and give normal the same after its second bounce](#17) |
| 18 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `0744d42` | [Give easy the same stub too — sent mid-turn, landed in the same commit](#18) |
| 19 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `ff9698f` | [Add an extra hard mode: wider, taller, eighth colour, stub-only guide](#19) |
| 20 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `787106b` | [Make the 7th and 8th colours distinct: slate grey and bronze](#20) |
| 21 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `4876140` | [Add one column to every difficulty](#21) |
| 22 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `8472ee5` | [Add a half column instead, so row shifts stop dropping bubbles](#22) |
| 23 | 2026-08-27 | m-hall <github@mhall.ca> | claude-opus-5 | `8472ee5` | [Same instruction, corrected to "odd row" — same commit](#23) |
| 24 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `316a692` | [Hold to aim, shoot on release, cancel below the board](#24) |
| 25 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `94856cf` | [Scale the board to fit a small screen, keeping its ratio](#25) |
| 26 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `a04c913` | [Stop iOS selecting the text around the board while aiming](#26) |
| 27 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `d9f4962` | [Add a landing lens for touch aiming, past the guide's reach](#27) |
| 28 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `7206edd` | [Move the lens above the play area and add a setting for it](#28) |
| 29 | 2026-08-29 | Claude <noreply@anthropic.com> | claude-opus-5 | `dc25704` | [Add a touch aim mode that fires from a button](#29) |

## Full prompts

### 1

> initialize a git repository, each time we make a change, you are to make a commit into it.
>
> I want to include a markdown file that tracks all commands sent to ai used to create the app (including this one), include the model, git username, and corresponding git commit id as a reference point as well. save this to an agents file so that future sessions and agents will know to continue this.
>
> The purpose of this repository is to make a bubble shooter game for the web. I want to create a bun project use a .tool-versions file, along with mise to install, and you may decide the best packages required to accomplish the task.

### 2

> the colours are way too alike, can you make them more distinct?

### 3

> make it so the row counter doesn't advance so long as a match is achieved on a shot

### 4

> when a colour is completely removed, that colour should no longer appear in new rows
>
> on the side, there should be an indicator, in a hex pattern, of each of the different colours remaining. they will be dimmed when removed from the pool

### 5

> when a new row is added, check if any bubbles are disconnected and remove them

### 6

> the number of rows added each time, should be the inverse of the number of colours remaining, plus 1
>
> the number of misses required to get more rows should be the number of remaining colours + 1

### 7

> I want to keep track of the top 5 high scores, use local storage, and keep track of the number of moves required to achieve the score. lower scores, and lower moves are better, add a reset scores button as well

### 8

> don't save scores unless the grid is completely cleared

### 9

> lets make the ball slightly smaller while it is in motion, so that it can slide between other bubbles where there is a single space between them

### 10

> make the bubble a little smaller still, I want to be able to make interesting shots that sneak through small gaps

### 11

> good, now I'd like 3 difficulty modes; easy with 5 different colours, normal, with 6, and hard with 7
>
> normal and hard should each be a little wider than the lower difficulty as well

### 12

> lets make each of the difficulties 3 columns wider, and the game boards should start 50% full

### 13

> lets make normal have 16 and hard have 18 columns

### 14

> the score is sometimes overlapping the moves counter in the game board

### 15

> please create a github workflow so I can make a github action to deploy this

### 16

> can you make it so the hint line stops at the second bounce on normal, and has only a short extension after the first bounce on hard

### 17

> lets make the hard mode stub 68px, and lets add the same to normal mode after the second bounce

### 18

> same stub for easy mode actually

### 19

> now I want to add an extra hard mode, it will have 2 more columns, the game will be 4 rows taller, add an extra colour, and the hint line will only show the stub, but it will be up to 96px

### 20

> the new colour is way too close to other colours, can you make it and the previous colour more distinct? I've been having trouble with that one as well

### 21

> can you add one column to each difficulty?

### 22

> instead add a 1/2 column, right now when a new row is added, a bubble in each odd column can be removed as it lies partially out of the game board

### 23

> instead add a 1/2 column, right now when a new row is added, a bubble in each odd row can be removed as it lies partially out of the game board

### 24

> Can you improve the touch screen behaviour? While a touch is in progress, the aim should continue without shooting the ball until the touch is complete. If the player moves the direction below the bottom of the board then the touch is cancelled

### 25

> Now let's fix the small screen behaviour. Let's make it so if the screen is smaller than the game, it shrinks the game to fit keeping the same ratio

### 26

> On my iPhone, when I'm aiming it keeps causing the what appears to be text selection around the canvas. Can you prevent that on the game board? I believe you can do it with just css

### 27

> On touch screens, can we add a little zoom bubble where the ball is expected to land? Show the location even if it is beyond the reach of the hint

### 28

> Can you make it so the zoom bubble appears outside of the play area, where possible? Preferably above it. I would also like to add a setting to turn it on or off, and an option to show it when the touch lingers for more than a set timeout, in increments of 0.5, from 0 to 2 seconds

### 29

> Let's make an alternate touch aim mode, where you aim with the touch input and you press a separate button to shoot, after you have finished aiming
