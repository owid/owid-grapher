# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

The Our World in Data monorepo: the Grapher charting library, the chart/data admin, the static-site baker, and the React code for ourworldindata.org. Everything is TypeScript; interactive UIs use React 19 + MobX; all chart configs and data live in MySQL 8. Yarn 4 workspaces, Node 24.

## Commands

### Dev environment

- `make up` — full dev stack in tmux (Docker MySQL, admin server on :3030, Vite on :8090). First run downloads the DB snapshot (10–20 min).
- `make up.headless` — same without tmux; servers run in the background with logs in `logs/`. Use it when you need the running site or database and no dev environment is up yet (e.g. in sandboxes/CI). The environment is ready when the output prints `Dev environment is up` — wait for that exact line; don't grep for vite/admin startup patterns, they never appear. Stop with `make down.headless`. **Never run it on a developer machine where a dev environment may already be running** (check with `pgrep -f adminSiteServer` first) — it kills existing dev servers. In a git worktree, use `make up.worktree` instead.
- `make up.worktree` — the same stack for a git worktree, running alongside whatever the main checkout has up: its own admin/vite/functions/bespoke ports, its own detached tmux session (`grapher-<worktree>`), and the MySQL every checkout shares. It also starts the Cloudflare functions server (`functions` tmux window), which needs Cloudflare credentials (`functions/README.md`); without them only that window fails. Kills nothing outside its own session, so it's the safe one to run from a worktree manager (Orca) or an agent. On first run it writes the worktree's `.env` with a random free port set (admin `3xxx`, Vite `8xxx`, functions `9xxx` and bespoke `7xxx` — the bespoke dev server isn't started, but `yarn startBespokeDevServer` picks its port up — sharing an offset), so check that `.env` rather than assuming 3030/8090/8788/8089; `make setup.worktree` does only that part (usable as a worktree-manager setup hook alongside `yarn install`). Ready when the output prints `Dev environment for this worktree is up`; attach with `tmux attach -t grapher-<worktree>`, stop with `make down.worktree` (leaves MySQL up).
- `make refresh` — re-download the shared MySQL snapshot and reload the local DB.
- `make migrate` (or `yarn runDbMigrations`) — apply pending DB migrations.
- Admin UI: http://localhost:3030/admin/charts. MySQL is exposed on port **3307** (root / `weeniest-stretch-contaminate-gnarl`).

### Checks and tests

Read `docs/testing-strategy.md` when choosing, writing, or refactoring tests. It covers readable contracts, representative scenarios, and preserving guarantees during test rewrites.

- `yarn typecheck` — `tsc -b` over all project references.
- `yarn testLintChanged` / `yarn fixLintChanged` — oxlint on uncommitted files (`testLint` / `fixLint` for the whole repo).
- `yarn testFormatChanged` / `yarn fixFormatChanged` — **oxfmt**, not prettier. Never run prettier here.
- `yarn test run --reporter dot` — one-shot unit tests via vitest; takes one or more test filenames to run a subset. Bare `yarn test` is watch mode.
- `make dbtest` — DB and API test suite (`db/tests/**`, `adminSiteServer/tests/**`). Spins up its own MySQL container and runs migrations; these tests are excluded from `yarn test`.
- `make test` — the CI bundle: lint + format check + unit tests.
- `make svgtest` — SVG regression tests for chart rendering; uses a sibling `../owid-grapher-svgs` checkout and opens an HTML diff report on failure. Run when touching grapher rendering code.
- `yarn testPlaywrightDevSite` / `make playwright` — Playwright browser tests against the running dev site (requires the dev stack running).
- `yarn testPlaywrightStandalone` / `make playwright.standalone` — chart editor and grapher page browser tests; starts its own test database and admin server, runs in CI (see `playwright/standalone/README.md`).
- `yarn testBundlemon` — builds the site bundle and checks it against the size budgets in `.bundlemonrc.json`; CI blocks PRs that exceed them. Relevant when adding dependencies or imports to site code.

### Git

- When you want to create a commit, follow `docs/agent-guidelines/commit-messages.md` — it covers the pre-commit checks and the gitmoji + 🤖 message format.
- PR descriptions are two-part. First, a **concise** human-facing part: what changed and why, important considerations and pitfalls, and anything that needs discussion — a few sentences or bullets, no padding. Then a `<details><summary>Details</summary>` block for everything only useful to an agent picking the work back up or to automated code review: implementation notes, file-by-file breakdowns, edge cases handled, test plans. If a detail doesn't change what a human reviewer does, it goes in the details block or gets cut.
- Before creating a PR, read `docs/agent-guidelines/staging-pr-labels.md`: some PR labels switch on special behaviour on the branch's staging server (e.g. `staging-viz` when the PR intentionally changes chart rendering, `staging-algolia` when the PR changes what gets indexed into Algolia). Add the ones that fit with `gh pr create --label …` and mention them to the user.
- Branch names: short and descriptive, no prefix (in particular no `claude/` prefix and no random suffix). Every branch gets a staging server named `staging-site-<branch>` with slashes turned into hyphens and the branch part truncated to 28 characters (one-liner in `docs/agent-guidelines/cloud-sandbox.md`), so long or prefixed branch names produce unusable staging names.

## Architecture

Dependency layers, enforced via TypeScript project references (diagram: `docs/imports-diagram.md`):

1. **Reusable packages** — `packages/@ourworldindata/*` (yarn workspaces): `types` → `utils` → `core-table` (our custom dataframe classes consumed by charts), `components`, `gdoc-pipeline` (the pure gdocs/ArchieML conversion layer), `grapher` (the charting library itself), `explorer` (wraps Grapher with extra dropdowns for complex datasets).
2. **Foundation** — `settings/` (env config split into `clientSettings.mts` / `serverSettings.ts`, loaded from `.env`), `serverUtils/`.
3. **Core** — `db/` (MySQL access; knex for queries, TypeORM only for migrations in `db/migration/`), `jobQueue/`.
4. **Applications** — `adminSiteServer/` (Express admin API, entry `adminSiteServer/app.ts`), `adminSiteClient/` (admin React SPA), `baker/` (bakes the static public site), `site/` (React components for public pages, shared by baker and admin previews; uses React hooks, not MobX), `explorerAdminServer/`.
5. **Edge** — `functions/`: Cloudflare Pages Functions serving dynamic routes (`/grapher/[slug]`, thumbnails, data downloads, `/api`, donations) with file-based routing plus `_routes.json`. Separate workspace with its own `package.json`; local dev via `yarn startLocalCloudflareFunctions` or `make up.full`.

Other directories: `bespoke/` (self-contained custom data-viz components embedded in articles via Shadow DOM; each project under `bespoke/projects/` has its own build — see `bespoke/readme.md`), `devTools/` (various utilities), `packageDocs/` (public docs site for the `@ourworldindata/grapher` npm package, deployed to https://docs.owid.io/projects/grapher/ — keep it in sync when changing the package's public API, schema, or consumer-facing behavior).

Key facts that span multiple directories:

- **Grapher** is a client-side visualization library: a chart is a JSON config stored in MySQL alongside the data values it renders. Chart components follow a three-layer pattern — layout-independent `*State.ts` class, MobX `@observer` `*Chart.tsx` component, stateless SVG render component — with a `Series → SizedSeries → PlacedSeries → RenderSeries` data chain. Read `docs/agent-guidelines/chart-components.md` before touching chart code.
- **The public site is statically baked**: `baker/` merges Google-Docs-authored content with chart configs from the admin and writes out a static site. On prod and staging, admin edits request Buildkite builds that bake the whole site, at most one request per `DEPLOY_REQUEST_WINDOW_MS` (`enqueueDeployChange` in `baker/DeployUtils.ts`, see `baker/readme.md`); `make local-bake` does a full local bake.
- **Content is authored in Google Docs using ArchieML**. The pure conversion pipeline lives in `packages/@ourworldindata/gdoc-pipeline` (`gdocToArchie` → `archieToEnriched` → enriched JSON blocks, published as a standalone npm package); the db- and Google-API-facing layer in `db/model/Gdoc/` builds on it, with a `GdocBase` class hierarchy (`GdocPost`, `GdocDataInsight`, `GdocHomepage`, …) persisting to `posts_gdocs`. Before working on gdocs-related things, read:
    - `docs/agent-guidelines/gdocs-cms-pipeline.md` — the archieml pipeline from gdocs to the database
    - `docs/agent-guidelines/gdocs-class-hierarchy.md` — the gdoc types and how to create new ones
    - `docs/agent-guidelines/gdocs-attachments.md` — how attachments give rendering components their context
- **`@ourworldindata/gdoc-pipeline` has an external consumer**: the [owid/gdocs-chrome-extension](https://github.com/owid/gdocs-chrome-extension) installs the published npm package, so it only picks up changes once a new version is released. If you change the package's API — the signature or behaviour of an exported gdoc processing function (`gdocToArchie`, `archieToEnriched`, `rawToEnriched`, `enrichedToRaw`, `rawToArchie`, `enrichedToMarkdown`, …) or the re-exported helpers — or add, change or remove a gdoc component (its raw/enriched types in `types/src/gdocTypes/`, parsing or serialization), tell the user in your final message that a new npm package version needs to be released (`yarn release` in `packages/@ourworldindata/gdoc-pipeline`; see its `readme.md`). Don't bump the version yourself unless asked.

## Database

- Table documentation lives in `db/docs/` — a `README.md` overview plus one `TABLE-NAME.yml` per table. Before constructing a query or writing a migration, list `db/docs/` and read the relevant table files: they record column meanings and relationships the schema alone doesn't show.
- `STAGING=1` points any server-side process at the current branch's staging database instead of the local one (`STAGING=<branch>` for another branch's); see the `test-on-staging` skill.
- `yarn query 'SELECT ...'` — read-only SQL against the local dev DB. `yarn query -s "..."` queries the staging database for the current git branch (e.g. on branch `images-pageviews` it connects to `staging-site-images-pageviews`).
- DB access convention in code: wrap queries in `knexReadonlyTransaction` / `knexReadWriteTransaction` from `db/db.ts` rather than using a raw knex instance.

## Testing on staging

Use the `test-on-staging` skill when checking a change on `staging-site-<branch>` or Labs — when a push is live there, reading or patching a chart's config without a browser, the preview link to share, and Algolia/search caveats.

## Team

When AI-authored text is posted through a **human's account**, it must be clearly attributed so readers do not mistake it for the human's own words.

1. **Attribute posts made under a human identity.** Any prose that will appear under a human user's GitHub or Slack account — PR bodies, issue and review comments (including replies to Codex/Copilot/reviewers), Slack messages, or drafts intended for a human to post — must start with this blockquote:

    ```
    > _Written by <model provider> <model name> — @<handle> at the wheel._
    ```

    Use the actual provider and model (e.g. "Claude Sonnet 5", never "Code" or a bare version number) and the handle of the human directing the work, usually the authenticated or current git user. Ask if it is ambiguous.

    **Do not add this attribution when posting through an account that is clearly identified as an AI agent or bot**, such as the Codex GitHub user. In that case, the posting identity already provides the necessary disclosure, and claiming that a human is "at the wheel" may be inaccurate.

    A bare mechanical token with no prose, such as a lone `@codex review` ping or 👍, also requires no attribution.

    If the posting identity cannot be determined, assume it is a human account and include the attribution.

2. **Never guess GitHub handles** — a wrong `@`-tag pings a real person. Use the exact handle from the list below; if a name isn't on it, write the plain name (e.g. "Bastian") and ask the user for the handle.

    Max Roser @maxroser
    Esteban Ortiz-Ospina @eoo-owid
    Edouard Mathieu @edomt
    Joe Hasell @JoeHasell
    Hannah Ritchie @HannahRitchie
    Daniel Bachler @danyx23
    Fiona Spooner @spoonerf
    Tuna Acisu @antea04
    Pablo Arriagada @paarriagadap
    Bastian Herre @bastianherre
    Bertha Rohenkohl @bertharc
    Charlie Giattino @CGiattino
    Pablo Rosado @pabloarosado
    Lucas Rodés-Guirao @lucasrodes
    Matthieu Bergel @mlbrgl
    Marcel Gerber @marcelgerber
    Sophia Mersmann @sophiamersmann
    Martin Račák @rakyi
    Ike Saunders @ikesau
    Mojmír Vinkler @Marigold
    Bobbie Macdonald @bnjmacdonald
    Marwa Boukarim @mrwbkrm
    Natalie Reynolds-Garcia @natreygar
    Angela Wenham @angelawenham
    Valerie Rogers Muigai @ValRMuigai

3. **This repo is public — keep internal context out of it.** PR descriptions, commit messages, and comments must not identify people who contact us (say "a reader pointed out …" instead of names/roles/employers) and must not reference internal discussions (Slack, Notion) or who suggested what internally. Motivate changes using public facts only.

## Code style

- Formatting is **oxfmt**, not prettier — prettier isn't installed. Run `yarn fixFormatChanged` instead of reaching for a formatter yourself.
- Double quotes for string literals.
- Type function params and return values; reuse existing shared type definitions. Avoid `any` — only use it if you have to, and ask for permission.
- `packages/@ourworldindata/*/**` (and a few other dirs) additionally _enforce_ return types via `explicit-function-return-type`/`explicit-module-boundary-types` overrides in `.oxlintrc.jsonc`; `site/**` doesn't. Moving a function from `site/` into a shared package therefore needs an explicit return type added, or `oxlint --deny-warnings` fails.
- In Grapher and the admin (MobX 6) we use a nonstandard setup: class-based components with TC-39 stage 3 decorators, but only for `@computed` and `@action`. Observable props are NOT marked `@observable`; they are listed in a `makeObservable` call in the constructor. That call must mention all observable props, but none of the `@computed`/`@action` ones. A component that observes is a class with the `@observer` decorator, not a function component wrapped in `observer()` — a few old admin components still use the wrapper, but don't add new ones. Components that don't need to observe stay plain functions.
- CSS: named style classes following BEM in separate `.scss` files; avoid inline styles unless the component already uses them for a similar case. Components usually have a companion scss file with the same name. Entry points: `site/owid.scss` for the site, `packages/@ourworldindata/grapher/src/core/grapher.scss` for grapher.
- In SCSS, do NOT use the parent selector to concatenate BEM class names (`&__element`, `&--modifier`) — write out full class names (`.block__element`) so it's easy to grep between JSX and SCSS. `&` with pseudo-classes/elements or state attributes (`&:hover`, `&::before`, `&[data-selected]`) is fine.
- Check [docs/browser-support.md](./docs/browser-support.md) before using modern JS or CSS features in code that reaches the public site (`site/`, `packages/`, `bespoke/`). It lists our supported browsers, the "most breaking" features we rely on, and features we can't yet use. The admin (`adminSiteClient/`) is used only by staff on recent browsers, so it can use modern features freely.
- Client-side code uses `zod/mini`, not `zod`. Import it as `import * as z from "zod/mini"`, never `import { z }` — esbuild can't tree-shake that and bundles all zod locales (~400 KB).
- For inline `<script>` JSON, use `escapeJSONStringForInlineScript` from `@ourworldindata/utils` — it also escapes U+2028/U+2029.
- package.json scripts are camelCase and descriptive: `startXXX` for long-lived processes, `buildXXX` for scripts that write output (`docs/coding-style.md`). Server-side scripts run via `tsx --tsconfig tsconfig.tsx.json`.

## Other conventions

- `docs/agent-guidelines/` holds in-depth docs written specifically for agents — check there first when working in those areas.
- Analytics events: read `docs/analytics.md` before adding, changing or removing an event sent to Google Analytics, and before interpreting GA4 event data. It explains how an event reaches GA4 and points to the analytics types, which describe every event.
- When creating new skills in `.claude/skills/`, include `metadata: { internal: true }` in the SKILL.md frontmatter unless explicitly asked for a public skill — this keeps external skill indexes from listing internal skills.
- GitHub Actions dependencies are locked in `.github/workflows/actions.lock` (workflows reference full version tags, not SHAs). After adding or changing any `uses:` in `.github/workflows/` or `.github/actions/`, run `gh actions-lock` and commit the lockfile; never edit it by hand.

## Cloud sandbox sessions (claude.ai/code)

If you are running in a Claude Code cloud sandbox (`CLAUDE_CODE_REMOTE=true`), read `docs/agent-guidelines/cloud-sandbox.md` BEFORE starting work — it covers renaming the pre-created `claude/` branch, database freshness, thumbnails, screenshots, and how to hand the user a staging link.
