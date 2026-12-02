---
name: release-grapher-package
description: Release a new version of the @ourworldindata/grapher npm package — bump the version and open a draft release PR whose description is a changelog of what changed in grapher and the packages bundled into it since the last release, flagging breaking changes and outdated package docs along the way. Use when asked to release the grapher package, publish a new grapher version, bump grapher, or cut a grapher release.
metadata:
    internal: true
---

# Release the grapher package

A release is a PR that bumps `version` in `packages/@ourworldindata/grapher/package.json`. Once it is merged, CI publishes the package and tags the commit `grapher@<version>` (see [After the merge](#7-after-the-merge)).

Two things are fixed by CI and override the usual repo conventions:

- **The commit subject and the PR title must be exactly `chore: release grapher@<version>`** — no gitmoji, no 🤖. The Buildkite publish and `.github/workflows/tag-package-releases.yml` both match on that subject.
- **The PR holds the release commit and, optionally, one docs commit before it** (step 4), nothing else. It is squash-merged (one commit with the PR title) or rebase-merged (the release commit must then be the last one).

## 1. Preconditions

```bash
git status --short                      # must be empty
git fetch origin master --tags
LAST=$(git tag -l 'grapher@*' --sort=-v:refname | head -1); echo "$LAST"
git show origin/master:packages/@ourworldindata/grapher/package.json | jq -r .version
gh pr list --state open --search '"chore: release grapher@" in:title' --json number,title,url
```

- The version on master must be the one in `$LAST`. If it isn't, a release was merged without being tagged (or the other way round): stop and tell the user.
- If a release PR is already open, stop and ask whether to update that one.

## 2. Collect the changes

```bash
.claude/skills/release-grapher-package/list-changes.sh
```

This lists what landed on master since `$LAST` and touches the published package: `grapher` itself, the workspace packages bundled into it (`core-table`, `components`, `utils`, `types` — grapher's tsconfig references) and the shared build config. There is one entry per PR, with its number, its title and the number of files it touches per package; tests are left out. Entries that leave `grapher` and `core-table` alone also list their files, because most of those are site-only.

The path filter over-includes — `types` and `utils` are shared with the site, the admin and the baker — so judge every entry:

- **Drop** what doesn't reach a grapher consumer: gdoc, db, site, search, deploy, multi-dim page, experiment and bespoke types or helpers (`types/src/{gdocTypes,dbTypes,siteTypes}/`, `utils/src/{search,experiments}/`, …), and lint, format, test or dev-tooling churn. If unsure whether grapher uses something, `git grep -n <symbol> -- packages/@ourworldindata/grapher/src packages/@ourworldindata/core-table/src`.
- **Drop the site half** of mixed PRs. A PR titled after a site feature that touches many grapher files usually changed grapher on the way; find out what with `git log --no-merges --oneline <sha>^1..<sha>^2 -- packages/@ourworldindata/grapher packages/@ourworldindata/core-table` (merge commits) or `git show --stat <sha>`, and describe that.
- **Keep** dependency upgrades in `grapher/package.json` as one line: its dependencies are bundled into the package.
- Docs-only changes (`packageDocs/`, the readme) aren't changelog material; step 4 checks the docs against the changelog.

## 3. Find the breaking changes

```bash
P=packages/@ourworldindata
git diff --stat "$LAST"..origin/master -- $P/grapher/src/grapher.public.ts $P/grapher/src/grapherApi.tsx \
    $P/grapher/src/core/Grapher.tsx $P/grapher/src/core/GrapherState.tsx \
    $P/grapher/src/core/FetchingGrapher.tsx $P/grapher/src/schema $P/grapher/package.json \
    $P/core-table/src/OwidTable.ts $P/types/src/grapherTypes \
    $P/types/src/OwidVariableDisplayConfigInterface.ts $P/types/src/domainTypes/CoreTableTypes.ts \
    packageDocs/docs
```

Read those diffs. `grapher.public.ts` is the package's entry point, but it mostly re-exports, so the public surface is defined elsewhere: `grapherApi.tsx` (`GrapherLoader` and its options), `Grapher` / `GrapherProgrammaticInterface` in `core/Grapher.tsx`, `GrapherState` in `core/GrapherState.tsx`, `FetchingGrapher` in `core/FetchingGrapher.tsx`, `OwidTable` in `core-table/src/OwidTable.ts`, `GrapherInterface` (the chart config) and `DimensionProperty` in `types/src/grapherTypes/` together with the schema, `OwidChartDimensionInterface` in `types/src/OwidVariableDisplayConfigInterface.ts`, and `OwidColumnDef` / `ColumnTypeNames` in `CoreTableTypes.ts`. If `grapher.public.ts` exports something else by now, read where that comes from as well. Also look at `publishConfig` and `peerDependencies` in `package.json`.

Breaking for a consumer: a removed or renamed export, prop, config field or column def field, a changed default, input that is read differently, a new schema version, a raised peer dependency or `engines` requirement. `git diff "$LAST"..origin/master -- <file> | grep '^-'` shows what a file lost.

Members marked `/** @internal */` (in `GrapherProgrammaticInterface` and elsewhere) aren't public API: changing or removing one isn't breaking, adding one isn't "New", and the docs don't need to cover them. Check the old version's comment (`git show "$LAST":<file>`) before calling a removal breaking.

## 4. Check the docs against the changelog

The package's docs are hand-written and go stale when a PR changes behaviour without touching them:

- `packageDocs/docs/` — `index.md`, `getting-started.md`, `loading-data.md`, `chart-config/index.md`, `api/index.md` (the reference pages under `api/reference/` and `schema-reference/` are generated at build time and can't be stale)
- `packages/@ourworldindata/grapher/readme.md`, and the demo pages it points to (`demo.html`, `demo-iframe.html`, `demo.csv`)

For each kept change — the breaking and API, schema or behaviour changes above all — search those files for what it touched (`git grep -n -i <option, field, column or behaviour> -- packageDocs/docs packages/@ourworldindata/grapher/readme.md 'packages/@ourworldindata/grapher/demo*'`) and read the sections that describe that area. List:

- **stale sections**: file, heading, and what is now wrong (an example using a removed option, a described default or input format that changed, a version number);
- **gaps**: a new option or capability a consumer would look for in a section that enumerates such things, and doesn't find.

Report them in step 5. Once the user agrees, fix them in the release PR as a separate commit that comes before the release commit (step 6).

## 5. Recommend a version and get it confirmed

Recommend the bump that fits the changelog, with a one-line reason:

- **patch** (0.2.3 → 0.2.4): fixes, improvements and internal changes only.
- **minor** (0.2.3 → 0.3.0): at least one breaking change, or a release that is mostly about new features. The package is on 0.x, where semver convention makes the minor version the breaking one: a consumer on `^0.2.3` gets every 0.2.x, so a breaking change shipped as a patch reaches them unasked.
- **major** (→ 1.0.0): only when the user wants to declare the API stable; don't recommend it for breaking changes alone while on 0.x.
- **prerelease** (e.g. `0.3.0-beta.0`): when consumers should be able to try a risky or unfinished change before it becomes the default install. Ask the user whether the publish pipeline handles prerelease versions before going that way.

Say what earlier releases did where it differs from the convention, so the user can stay consistent or change course: 0.2.3 shipped breaking changes as a patch. `gh pr list --state merged --search '"chore: release grapher@" in:title' --json number,title` finds the earlier release PRs and their changelogs.

Show the user:

- the draft changelog,
- the breaking changes, each with what a consumer has to do,
- the stale doc sections and gaps, and how you'd fix them,
- the recommended version and why, plus what the other bump levels would make it.

**Wait for the user to confirm or override the version, and to agree on the docs fixes,** before going on.

## 6. Bump the version and open the draft PR

```bash
VERSION=0.2.4   # the version the user confirmed
git switch -c "release/grapher-$VERSION" --no-track origin/master
```

If docs fixes were agreed in step 5, make them first and commit them on their own, following `docs/agent-guidelines/commit-messages.md` (e.g. `📜🤖 Update grapher package docs for <version>`). Don't touch `package.json` in that commit.

Then change `"version"` in `packages/@ourworldindata/grapher/package.json` to the new version — that one line, nothing else (`yarn.lock` doesn't record workspace versions) — and commit it last:

```bash
git diff --stat    # packages/@ourworldindata/grapher/package.json | 2 +-
git commit -m "chore: release grapher@$VERSION" -- packages/@ourworldindata/grapher/package.json
```

`yarn build && yarn testPackage` in the package directory verifies the package as it will be published. The "npm packages" workflow runs both on the PR, so run them locally only if the user asks or the build setup changed.

Write the body to a temporary file, then:

```bash
git push -u origin HEAD
gh pr create --draft --base master --title "chore: release grapher@$VERSION" --body-file <body file>
```

No staging label applies (`docs/agent-guidelines/staging-pr-labels.md`): the PR changes a version number and docs only.

Body template:

```markdown
> _Written by <model provider> <model name> — @<handle> at the wheel._

Releases `@ourworldindata/grapher` 0.2.4 (0.2.3 → 0.2.4).

### Breaking changes

- **Removed the `foo` config option** — use `bar` instead (#1234)

### New

- …

### Improvements

- …

### Fixes

- …

### Internal

- …

<details><summary>Details</summary>

Changes considered (`list-changes.sh`, grapher@0.2.3..origin/master):

- kept: #1234, #1240, …
- left out as site-only or tooling: #1236, …

Docs updated in this PR (separate commit):

- `packageDocs/docs/loading-data.md`, "The CSV column contract": dropped the `foo` column, which #1234 removed

</details>
```

- The attribution line names the model you are and the handle of the user directing the work (root `CLAUDE.md`, "Team").
- Write for someone who uses the package: what changed for them, not how. One line per change, related PRs merged into one entry, each with its PR number(s) as `(#1234)`. Changelog lines don't end with a period. Lead with breaking changes and say what to do about them; leave out empty sections.
- Keep it short: for a long list, group by area (a chart type, thumbnails, tooltips, …) rather than listing every PR.
- The repo is public: no names of people outside the team, no references to internal discussions.

## 7. After the merge

Tell the user, with the PR link:

- Merge with **squash or rebase**, keeping the title, so that the last commit on master reads `chore: release grapher@<version>`. A merge commit, or a release commit that isn't the tip of the push, is neither published nor tagged.
- Buildkite then publishes the package to OWID's private registry (`https://packages.owid.io`), and "Tag package releases" tags the commit `grapher@<version>` — the starting point of the next changelog.
- Any stale doc sections from step 4 that were not fixed in the PR.
