# AGENTS.md

Instructions for any AI agent (Claude Code or otherwise) working in this repository.
Read this file first, every session.

## Project

A bubble shooter game for the web. Bun-only toolchain — no Node, no Vite, no game
framework. Rendering is hand-rolled Canvas 2D.

- Runtime & bundler: **Bun** (pinned in `.tool-versions`, installed with `mise install`)
- Language: **TypeScript**, strict, ESM
- Tests: **`bun test`**
- Entry: `index.html` -> `src/main.ts`
- Game logic lives in `src/game/` and is kept free of DOM access so it stays testable

```bash
mise install       # install the pinned Bun
bun install        # install dev dependencies
bun run dev        # hot-reloading dev server
bun run build      # bundle to dist/
bun test           # unit tests
bun run typecheck  # tsc --noEmit
```

## Working agreement

1. **Commit every change.** Each logical change gets its own commit. Do not batch
   unrelated work into one commit, and do not leave the tree dirty at the end of a turn.
2. **Log every prompt.** Every command/prompt a human sends to an AI in this repo is
   appended to [`docs/AI_COMMAND_LOG.md`](docs/AI_COMMAND_LOG.md) — including the prompt
   that asked for the logging itself. This log is part of the deliverable; treat a
   missing entry as a bug.
3. Run `bun test` and `bun run typecheck` before committing.
4. Never commit or push to a remote unless the human explicitly asks.

## How to log a prompt

The log entry references the commit(s) that the prompt produced, so it is written
**after** that work is committed:

1. Do the work, run the checks, and commit it (one or more commits).
2. Append a row to `docs/AI_COMMAND_LOG.md` with:
   - **#** — sequential entry number
   - **Date** — UTC date the prompt was sent
   - **Git user** — output of `git config user.name` (and email)
   - **Model** — the exact model id you are running as (e.g. `claude-opus-5`)
   - **Commit(s)** — short SHAs of the work commits from step 1
   - **Prompt** — the human's prompt, verbatim; long prompts go in the
     "Full prompts" section below the table and are linked from the row
3. Commit the log update on its own with the message
   `docs: log AI command #<n>`. That log commit is intentionally not listed in its own
   row — the row points at the work, not at the bookkeeping.

If a prompt produces no code change (a question, a review), still log it and put `—`
in the Commit(s) column.
