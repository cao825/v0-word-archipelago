# Word Archipelago

Turn-based word-puzzle game (package name `word-isles`): form words by connecting
letter "islands". **Next.js 16 (App Router) + React 19 + Redux Toolkit + pnpm**,
deployed to Vercel. Leaderboard persists to **Upstash Redis** via API routes.
Part of the OleyArcade fleet — but a DOM/Redux web app, not a Three.js game (see
"Not applicable" below).

## Architecture

- `lib/services/` and `lib/slices/` — **pure TypeScript**, no React, no DOM
  (`window`/`document`/`localStorage`/hooks). Reducers and selectors are pure:
  same inputs → same outputs, no side effects. This is the load-bearing rule.
- `lib/hooks/` — React-bound state access (typed `useAppSelector`/`useAppDispatch`).
- `components/` — the React/DOM render layer; reads state, dispatches actions.
- `lib/utils/` — pure helpers (island/objective generation seed from the hour).
- `app/` — App Router pages + `app/api/leaderboard` (Upstash Redis). State lives
  in Redux, not the DOM.

## Hard rules (load-bearing invariants)

- **pnpm 10 ONLY.** `packageManager` pins `pnpm@10.34.4`; the lockfile is
  pnpm-lockfile v9 format and Vercel/CI resolve pnpm from it. Any lockfile work
  MUST run under `corepack use pnpm@10.34.4` — pnpm 11 rewrites the lockfile and
  breaks the deploy. Docs/code PRs touch no deps.
- **`pnpm.overrides` is LIVE** (pnpm 10 honors it — security floors for transitive
  deps). Raise floors; never delete entries.
- **The build ENFORCES types.** `next.config.mjs` has no `ignoreBuildErrors`, so a
  `tsc` error fails `next build` and the deploy. Keep `npx tsc --noEmit` at 0.
- **Lint is the ESLint CLI** (`pnpm lint` → `eslint`). `next lint` was removed in
  Next 16; config is `eslint.config.mjs` (flat).
- **Tests pin behavior** (`pnpm test`, Vitest over `__tests__/`). Every test passes and
  is deterministic — keep it that way (no time/seed-coupled flakiness).
- **Logic-layer purity is ENFORCED.** `lib/services/` + `lib/slices/` must not import
  React, touch the DOM/storage (`window`/`document`/`localStorage`/`sessionStorage`),
  or import the render layer (`components/`, `lib/hooks/`). The required **`Semgrep
  arch-invariants`** check (semgrep, `semgrep.yml` rules) blocks any violation at
  merge. Determinism (no `Math.random()` in the seeded generators) is **advisory**.
- **Canonical domain is `wordisles.com`** — not the `*.vercel.app` slug. Use it in
  metadata/canonical/OG.
- **Secrets are `process.env` only.** `KV_REST_API_URL` / `KV_REST_API_TOKEN` are
  live Upstash secrets — never commit them; GitHub push protection is on.

## Working method

- **Recon first**, then act: read the code/tests before changing them.
- **Diagnose before patching** — find the root cause; don't paper over a symptom
  (e.g. don't weaken a test to hide a real bug, or mock around a real defect).
- A change isn't done until tsc + test + lint are all green.

## Playing the game

`pnpm play` plays whole rounds in a real browser (taps, swipes, mouse, keyboard) and writes what it saw to
`play-report/`: `report.json` and pictures. It takes about two and a half minutes. Run it when a change touches
how a round looks or plays, and look at the pictures. `play.yml` runs the same on GitHub for every change to the
game, and the fleet can start it there at any time. It never sends a score. The drawing is done in software there,
so its frame times say nothing about how smooth the game is.

## Not applicable (fleet game-engine rules — N/A here, with reason)

This is a **turn-based Redux + DOM** word game. The board is one 2D canvas:
`components/board-painter.ts` draws it with `getContext("2d")`, `components/island-art.ts` holds the
islands (the basic look; the roadmap's "How the board looks" has the rules), and `components/island-map.tsx`
turns swipes and taps into picked islands and runs the `requestAnimationFrame` loop that animates the water. There is still no WebGL and
no three.js. Game rules advance only on Redux actions; the water loop is cosmetic
and does not change game state. Work inside that loop must not allocate per frame
without need, and the loop must stop when the board is not shown. So the sibling
game rules do NOT apply, except as stated here:

- **No `three.js` purity rule** — there is no rendering engine; the purity line is
  `lib/services`+`lib/slices` (pure) vs `components` (React/DOM).
- **No game loop / fixed-timestep / no per-frame allocation / bounded pools** —
  there is no `input → update → render` loop; gameplay advances on Redux actions.
- **No procedural geometry / synthesized-audio / zero-assets rules** — UI is
  DOM + CSS (Tailwind).
- **No twin-stick / joystick / touch-keyboard parity** — input is swipe or tap to select;
  the app is already mobile-responsive via CSS.

## Deployment

Vercel auto-deploys on merge to `main`. This is **not** a static site — it has API
routes (`app/api/leaderboard`) backed by Upstash Redis.

## PR workflow

Branch from latest `main` → PR → checks → fleet review → **auto-merge on green**.
The **Remudero fleet** runs live here: it reviews every pull request, posts the
required `remudero-review` status, and merges. A pull request needs an
`Acceptance:` block (claim and proof) and a `Remudero-Task:` line, or that review
cannot pass.

`main` is protected. The seven required checks are `verify` (tsc+test+lint),
`Analyze (javascript-typescript)` and `Analyze (actions)` (CodeQL), `Vercel`,
`Semgrep arch-invariants` (purity gate), `E2E` (Playwright against the production
build) and `remudero-review`. A branch that is behind
`main` may merge, as long as it has no conflict.
`enforce_admins` is false (admin escape hatch).

**claude-review** only comments. It does not push, approve or merge, and it does not
run on a PR that changes only its own workflow file. Dependabot's minor and patch
updates queue themselves (`dependabot-auto-merge.yml`); a major update waits for a
person. The fleet cannot push `.github/workflows/` files, so a person or a Claude Code
session opens those PRs. Claude Code **never pushes to `main`** and never bypasses
branch protection.
