# Development check design notes

These notes explain the checks referenced by [repository instructions](../AGENTS.md#checks).
Read the relevant section when changing CI, dependencies, or lint rules. Routine tasks use the
short command list in `AGENTS.md`.

## Check coverage

Full lint and typecheck read more than the changed files. A shared export can break desktop,
mobile, or a service outside the edited project. Lint uses
`biome check --config-path=biome.full.json --max-diagnostics=none .`: the default diagnostic limit
hides findings after the first 20 even though the reported total includes them. `biome.full.json`
adds the rules that scan the whole project (see [Scanner rules](#scanner-rules)). `bun run format` adds `--write` to the full scan;
this is why routine fixes target paths or use the staged-file hook.

The aggregate typecheck selects `typecheck:*`. Mobile was previously named only `mobile:typecheck`
and was omitted. It now has `typecheck:mobile`; the old name remains an alias for CI. Mobile uses
`@openbot/brand`, `@openbot/contracts`, and `@openbot/team-client`. Its Expo and Uniwind generation
writes ignored files before TypeScript runs.

Each `typecheck` script starts `scripts/type-checker.ts`, not a bare `tsc`. The script runs tsrs, the
Rust port of TypeScript, when tsrs has a binary for the computer: macOS arm64 and Linux, so CI too.
On Windows and Intel Macs it runs `node_modules/typescript/bin/tsc`. tsrs checked the 14 projects in
about 2.6 seconds and 1 GB per large project; `tsc` took about 13 seconds and 2.5 GB (M4 Pro,
2026-10-20). tsrs follows a TypeScript 7.1 build and the catalog `typescript` is 7.0, so the two can
report different errors. CI uses tsrs; for this reason the Windows release job does not check types.
Editors still use the catalog `typescript`. The script calls
`tsc` by path because `storybook-solidjs-vite` installs typescript@6 as `@typescript/old`, and bun
links that package's `tsc` into `node_modules/.bin` in place of the TypeScript 7 one. A bare `tsc`
therefore checks with TypeScript 6 without a warning.

`patches/storybook-solidjs-vite@10.7.1.patch` adds only a `flush()` before a story renders, so a
story with `component` and `args` gets its args in its first render with Solid 2. A newer release
has the same fix, but its prop docgen can stop the Storybook dev server for many minutes. Before
you upgrade, start Storybook cold and time the load of a story page; remove the patch only when it
loads quickly. `OPENBOT_STORYBOOK_CHECK=true` turns docgen off.

The `tsrs` version is exact and must be older than `minimumReleaseAge` in `bunfig.toml` (3 days).

`minimumReleaseAgeExcludes` does not include the optional platform packages of an excluded package,
such as `<pkg>-darwin-arm64`. When they are newer than 3 days, Bun skips them with no error, writes
a lockfile without them, and the package fails at run time. A later install sees a complete lockfile
and does not fix it. Add each `<pkg>-<platform>` package to the exclusions too, then run
`git checkout HEAD -- bun.lock` and `bun install` again. Do not delete a top-level entry from
`bun.lock` by hand: Bun then resolves the whole lockfile again.

`tsconfig.base.json` sets `incremental: true`, so each project keeps a git-ignored `*.tsbuildinfo`.
A typecheck that runs before `bun install` adds a new package keeps the missing-module types in that
cache. After the install, values from the package stay `unknown` in files that did not change, and
the pre-commit hook still fails. After a merge that changes `bun.lock`, run
`bun install --frozen-lockfile` before you commit. If the hook already failed this way, delete the
worktree's caches with `find . -name "*.tsbuildinfo" -not -path "*/node_modules/*" -delete`.

Signal had a similar gap: `remote:check` was its only entry point and also required Compose
validation. `typecheck:remote` now runs in CI. `remote:check:compose` validates both
Compose files with the Docker CLI; it does not need a daemon. `remote:check` remains the combined
local command.

`remote/api/tsconfig.json` also covers `remote/scripts/*.ts`. These scripts use Bun, while root
`scripts/**` and Electron main use Node types. Keep Bun types within the remote project rather than
adding Bun globals at the root. `remote/scripts/update.ts` drains and recreates the live coturn
container, so its type coverage matters.

`tsconfig.node.json` and `tsconfig.web.json` set `verbatimModuleSyntax`: a file compiles alone the
same way under `tsc` and the bundler, because a type-only import must say `import type`. It had no
findings when it was turned on. `exactOptionalPropertyTypes` is not on yet: it had 481 errors in 226
files of the projects that extend `tsconfig.base.json` on 2026-09-26. The type ratchet holds it to
those counts.

The root `dependencies` are what electron-builder copies into `app.asar`, and what the main and
preload builds load from `node_modules` at run time. A package that the renderer uses, or that the
main build bundles (the `@openbot/*` workspaces), goes in `devDependencies`: Vite puts its code in
`out/`, and a copy in `app.asar` only makes each download and hosted server wake larger.

The Signal Dockerfile installs from a pruned checkout with one manifest copy per workspace.
CI does not build that image. When you change workspace dependencies, make sure that the copied
manifests cover the workspace dependency graph.

`check:assets` reads `git ls-files` and fails on an image or video file outside the directories
listed in `scripts/check-image-assets.ts`. `AGENTS.md` does not permit pull request screenshots in
the repository, and a screenshot committed for a review stays in the history of `main`. The check
reads the whole tree, not only the pull request diff, so it gives the same result locally and in CI.

`check:doc-links` reads every tracked Markdown file. It fails on a relative link to a Markdown file
that does not exist, and on a `#anchor` that the target file has no heading or `<a id>` for. It makes
anchors the way GitHub does. It does not check web links or links to other file types. When you move
a section to another file, such as one in `docs/architecture/`, update each link to its anchor.

The pre-commit hook in `.githooks/pre-commit` runs `check:staged`, then `check:ui` and
`scripts/staged-typecheck.ts`. The last two run only when the commit stages code, style, GritQL,
`tsconfig*.json`, `package.json`, `biome.json`, `biome.full.json`, `apps/mobile/app.json` or `bun.lock` files, so a commit
of only text or data JSON is fast.

`scripts/staged-typecheck.ts` reads the root `typecheck:*` scripts and selects each project that can
see a staged file: the file is under a fixed part of the project's tsconfig `include`, in its
workspace package, in a workspace package that it depends on (also through other workspace
packages), or in a folder that it imports through a relative path. That last list is in the script:
`scripts` imports mobile and account Worker modules, the account Worker imports the site router, a
renderer story imports a preload helper, and `.storybook/preview.tsx` imports the renderer.
A root `tsconfig*.json`, `package.json` or `bun.lock` selects all projects. A mobile codegen input,
such as `app.json` or the brand CSS, selects mobile. `biome.json` and GritQL files select no project:
TypeScript does not read them. The script runs the projects one at a time and reports each one that
fails. `--dry-run` prints each selected script with the path that selected it; paths after the flag
replace the index. A JSON file that a module imports, such as a Team API fixture, does not start a
type check in the hook; CI checks it.

`apps/mobile` `typecheck` calls `scripts/mobile-codegen.ts`. It runs `codegen` only when a hash of
the codegen inputs and of the route file names differs from `.expo/codegen-inputs.sha256`, or when
an output is missing. File times do not decide: a checkout changes them, and Uniwind does not write a
file whose content is the same.

In CI, `check:desktop:static` (the UI check, lint, desktop typecheck, build and preload check) takes
about a minute, and each other typecheck takes a few seconds. When `openbot-database-schema.ts`, a file in `src/backend/migrations/`, the parity test or
`openbot-database-schema-history.json` is staged, the hook also runs `src/backend/openbot-database-schema-parity.test.ts`.

`check:staged` lets Biome fix the working-tree copy of each staged file, and the hook then stages
those files again. When `.github/workflows/ci.yml` is staged, `check:ci-shards --fix` also gives each
new step in a sharded CI job a shard (see [CI runners](ci-runners.md#speed)). It stages again only the files that have no unstaged changes; otherwise the commit
would also take the author's unstaged edits. When Biome changes a file that is only partly staged,
the hook stops the commit and names the file.

One project typecheck, such as `typecheck:node` or `typecheck:renderer`, takes under 10 seconds and
less than 1.5 GB of memory. The load that the check rules prevent comes from the aggregate command,
which starts all projects at the same time. The hook used it until it selected projects: about
33 CPU-seconds and 8 GB of memory for each commit of code.

The source of truth for CI is [.github/workflows/ci.yml](../.github/workflows/ci.yml).
Its main jobs are:

| Job | Runner | Commands |
| --- | --- | --- |
| Check | `ubuntu-latest` | `bun run knip:check`, `bun run check:assets`, `bun run check:doc-links`, `bun run check:desktop:static`, then `bun run i18n:check`, `bun run types:ratchet`, `bun run check:agent-context`, `bun run check:migrations` and `bun scripts/whats-new-translations.ts` in parallel |
| Browser smoke | `ubuntu-latest` | `xvfb-run -a bun run test:browser` |
| Tests (desktop) | `ubuntu-latest` | `bun run test:desktop` |
| Signal E2E | `ubuntu-latest` | `bun run test:signal`, when `remote/` or `scripts/` changes |
| Team API routes E2E | `ubuntu-latest` | `test:team-api-routes`, `test:remote-sync` and `test:remote-sync-webrtc`, each with `bun run` in its own step, when desktop code changes |
| Team API and reverse actions E2E | `ubuntu-latest` | `test:team-legacy-clients`, `test:team-protocol-v10`, `test:team-protocol-decoders`, `test:team-webrtc-wire-parity` and `test:team-session-revoke`, each with `bun run` in its own step, when the `desktop` lane runs |
| Provider fakes E2E | `ubuntu-latest` | `test:provider-conformance` and `test:provider-transcript-replay`, each with `bun run` in its own step, when the `desktop` lane runs. The fake agents are in `scripts/provider-fakes/`; the replayed transcripts of released CLIs are in `scripts/provider-fakes/transcripts/`, and `bun scripts/record-provider-transcript.ts` records a new one |
| Surfaces | `ubuntu-latest` | Parallel groups described below, then `bun run remote:check:compose`, `test:mobile-share-sender`, `test:mobile-stream-reconcile`, `test:mobile-ota`, `test:mobile-ota-notes` and `test:mobile-release-announcement` |
| API | `ubuntu-latest` | `typecheck:api`, `test:api`, `test:billing-snapshot`, `test:credits`, `test:account-deletion`, `test:access-token-revoke`, `test:session-ticket-replica` and `api:build:check`, then, for a pull request from this repository, upload `apps/auth-api/dist`. `bun run check:api` runs all API tests locally |
| Storybook build | `ubuntu-latest` | `bun run build-storybook` |

CI runs only the crucial paths: the static checks, the migration, trust boundary and secret
redaction tests, the Team API wire contract, one smoke test for each surface, provider conformance
and the core account service tests. The other E2E scripts under `scripts/` and
`apps/auth-api/scripts/` are manual checks: run the ones that a change affects, as
[Checks](../AGENTS.md#checks) says.

CI uses native GitHub Actions `parallel` groups. Each group waits for all its steps and fails
if a step fails. The steps have separate logs. The groups run in this order:

- `Check` completes `check:desktop:static` before it starts translation checks and the TypeScript
  ratchet together. Both retain the `CODE` condition, so Markdown-only changes run only the link
  check after setup. The desktop build still completes before `verify:preload`.
- `Browser smoke` completes checkout, then runs `Set up Bun` and virtual-display installation
  together. The smoke test starts only after both succeed.
- `Surfaces` completes setup, then runs three groups: `mobile:typecheck` with
  `typecheck:team-client`; `typecheck:sites`, `typecheck:remote` and `typecheck:status`; and `typecheck:logging`,
  `typecheck:telemetry`, `typecheck:user-errors`, and `typecheck:i18n`. Each command uses `bun run`
  in its own step. Mobile generation stays inside `mobile:typecheck`. Compose validation starts
  after all groups succeed.

The API checks, artifact uploads, and production
deployment dependencies keep their existing order. Local commands do not change. Compare job
times on GitHub before claiming a time reduction; parallel steps share the runner's resources.

All CI jobs except `deploy-production`, and the Changelog and Vulnerability scan workflows, can
run on the self-hosted `openbot-ci` runners instead of `ubuntu-latest`. The repository variable `CI_SELF_HOSTED` turns this on. Pull requests from forks
and Dependabot always use `ubuntu-latest`. See [CI runners](ci-runners.md).

The `Vulnerability scan` workflow is not a required check. On a pull request, it runs only when a
`bun.lock`, a `package.json`, `osv-scanner.toml` or the workflow changes. It scans the pull request and its base
branch, and fails only on a vulnerability with CVSS 7.0 or more that the pull request adds. A daily
run and each dependency change on `main` scan all lockfiles. When they find a vulnerability with
CVSS 7.0 or more, they open or update the issue "OSV-Scanner finds vulnerabilities on main"; the next
run without them closes it. Fix it with a version bump, or with a reviewed exception that has an end
date in `osv-scanner.toml`.

The `Provider CLI canary` workflow is not a pull request check. It runs every six hours on the newest
upstream provider CLIs, which reach users without an OpenBot release; see
[Provider CLI updates](architecture/providers.md#provider-cli-updates).

The `Provider live E2E` workflow is not a pull request check either. It runs only when somebody
starts it; the release-upgrade-safety skill starts it before a release. On the Mac mini runner, it sends one real message to Codex, Claude and Gemini through the desktop app
(`bun run test:provider-live`). See [Live provider test](provider-live-e2e.md).

The `Release regression report` workflow is not a pull request check either. Once a day, it compares
the two newest releases from production analytics and posts the result to a private Discord channel
when a status changed, on Monday, or on a manual run. It runs only on `main`, with the secrets of the
`analytics` environment, and its log shows no data. A regression does not fail the run; only a broken
run fails. See the `openpanel` skill.

`check:api` ends with `api:build:check`, which is the preview build of the Worker, so the API job
uploads that build as the `cloudflare-preview` artifact. The job has no secrets. After the CI run completes, the trusted
[cloudflare-preview.yml](../.github/workflows/cloudflare-preview.yml) workflow runs its `main`
version with the preview deploy token. It skips a closed pull request, a newer commit, and a fork. It
builds the `main` Worker config, and `scripts/check-preview-worker-config.ts` stops the upload when
the pull request's generated `wrangler.json` differs from it in anything but the code entry and the
compatibility settings. Thus a pull request that changes the preview Worker name, bindings, vars, or
routes gets no preview. A change to `cloudflare-preview.yml` takes effect only after it merges.

All of these jobs gate Cloudflare production deployment on `main`. Surfaces was previously missing from
that dependency list, which allowed deployment despite a failed mobile or remote check.
These long suites belong in CI; local desktop runs can reach their time limits under load.

The `Detect changed areas` job lets a pull request skip the lanes it cannot affect. It compares the
merge commit with its first parent and first removes Markdown that no build or test reads: `docs/`,
`plans/` and `changelog.d/` Markdown, every `AGENTS.md`, and the root Markdown files except
`CHANGELOG.md`, which the API bundles, and `CLA.md`. Markdown under `resources/` is not removed either, because the
renderer bundles it. Then it selects the lanes:

| Lane | Jobs | Runs when a changed path is |
| --- | --- | --- |
| `code` | Check, Tests (desktop) | anything that is left |
| `docs` | Check, with only `check:doc-links` when `code` is off | any Markdown file, before the removal above, or `scripts/check-doc-links.ts` |
| `desktop` | Browser smoke, Team API routes E2E, Team API and reverse actions E2E | outside `apps/auth-api`, `apps/mobile`, `apps/mobile-updates`, `apps/site-router`, `apps/status`, `remote` and `docker` |
| `api` | API | in `apps/auth-api`, `apps/site-router`, `src/renderer` or `resources`, or a `CHANGELOG.md` |
| `remote` | Signal E2E | in `remote` or `scripts` |
| `storybook` | Storybook build | in `src`, `apps/auth-api`, `apps/status`, `.storybook`, `resources`, `marketplace` or `build` |
| `surfaces` | Surfaces (with the share extension page and mobile update server E2E tests), Mobile runtime version | in `apps/mobile`, `apps/mobile-updates`, `apps/site-router`, `apps/status`, `remote` or `scripts` |

A path every workspace reads (`package.json`, `bun.lock`, `bunfig.toml`, `.nvmrc`, `tsconfig*.json`, `biome.json`,
`biome.full.json`, `.github/`, `packages/`, `tools/`, `patches/`, `vendor/`) runs every lane. `code` runs for a
mobile-only pull request: the desktop test run holds a mobile test, and lint and knip cover every
workspace. The API Worker bundles the
renderer preview and web client and imports `apps/site-router/src`, so `api` reads them. A push to
`main` and a manual run always run every lane, because a skipped need would skip
`deploy-production`. When a lane reads another directory, add it to that lane's pattern in the
`detect` job. When in doubt, let the lane run.

`All required checks pass` needs every other check job and fails when one of them failed or was
cancelled; a skipped lane counts as a pass. Add a new lane to its `needs` list. Branch protection on
`main` requires only `Check`, not this job. A skipped required check counts as passed, so `Check`
runs when `detect` did not succeed, and skips only when `detect` found no code change and no Markdown
change. A Markdown-only change runs only its link check. The list of
changed paths uses `git diff --no-renames`: a moved file then lists its old path as well, so a move
of a file that a lane reads into `docs/` still runs the lane.

`verify:preload` reads `out/preload` after the build. TypeScript checks the preload source, but
the renderer gets the bundle. The script runs each bundle in a `node:vm` context with a fake
Electron and checks that `window.openbot` has exactly one function for each endpoint that
`IPC_ENDPOINTS` names, and that each function uses the channel of its endpoint. It also rejects
`import()` and a `require` of a module that a sandboxed preload cannot load. It takes less than one
second.

`bun run check:desktop` still runs everything: it is `check:desktop:static`, which holds the UI
check, the lint, the desktop typecheck, the build and `verify:preload`, followed by the browser
smoke test. CI is
the only caller that splits them. The smoke test starts the real Electron binary, so it runs under
xvfb on Ubuntu rather than on a macOS runner, and reads nothing the build writes, so the order
between the halves is free. `release.yml` keeps the whole of `check:desktop` on one macOS runner of
the same image that builds the release. It is the `repository-check` job, which runs in parallel
with the platform builds, so the check does not make the signed macOS build wait. The publish job
needs it.

`bun run knip:check` fails on unused files, unused exports and exported types, unused or unlisted
dependencies, unresolved imports and unlisted binaries in every workspace. It takes about 6 seconds. `knip.config.ts` names the entry
points that knip cannot find by itself: the Metro shims and stylesheet, and every command in
`scripts/`. Its electron-vite and wrangler plugins find the electron-vite inputs, the modules that
the renderer HTML pages load, and the Worker entries. Each ignore entry states its reason.
Stylesheets go through a small compiler so that `@import "<package>"` counts as a use. The frozen
Team API protocol files (`packages/contracts/src/team-protocol/v*.ts` and `*-v*.ts`) are exempt
from the export checks: a released codec keeps its full API. When knip names an unused export,
remove the `export` keyword, then delete the code if `tsc` or Biome reports it unused.
`bunx knip --fix --fix-type exports,types` removes the keywords; check its diff, because it can
break a destructured export.

`setup-bun` installs with the frozen lockfile without a GitHub Actions cache for the Bun package
store. In CI run 37915311865, restoring the 996 MB store took 23 seconds before installation.
The action keeps Bun binary caching and Node tool-cache support. Its `frozen`, `ignore-scripts`,
and `none` install modes do not change. Compare setup time and total job time when measuring this
change; removing the restore also requires fresh package downloads on a new runner.
The Electron download is
deliberately not cached: `install-electron` takes 2.6s on a runner, and a measured cache hit
restored 123 MB in 4.4s and left `bun install` at 29.9s against 29.0s with no cache at all.
`scripts/install-electron.ts` runs `install-electron` in the root `postinstall`. It tries again,
two times at most, only when the download fails with HTTP 429 or 5xx or a lost connection, because
`@electron/get` has no retry. Each attempt checks the archive against the package checksums.

## Focused tests

`bun run test:changed` is `vitest run --changed origin/main --maxWorkers=1`. First it runs
`git merge-base origin/main HEAD`, and stops with an error when `origin/main` or a common commit is
missing. Without this guard, Vitest ignores the failed `git diff`, finds no test files and exits
with code 0, so a broken test would pass. Vitest takes the files
in `git diff origin/main...HEAD`, the staged files, and the unstaged and untracked files. Then it
runs each test file whose import graph contains one of them. It uses the root `vitest.config.ts`,
so each file goes to its usual project (`node` or `renderer`) and environment. When
no test imports a changed file, it finds no test files and exits with code 0. Fetch `origin/main`
first if it is old: an old base selects tests for changes that are already on `main`.

`bun run test:related -- <source>...` is `vitest related --run --maxWorkers=1`. It runs the test
files that import the named source files, with no Git query.

A change to `vitest.config.ts`, a setup file or `package.json` selects no test. The root config
sets `forceRerunTriggers: []`. The Vitest default (`**/package.json/**`,
`**/{vitest,vite}.config.*/**`) selects every test for such a change, but only when the checkout
path has no dot directory: `**` does not match a dot directory such as `.t3` or `.claude`. A full
run on one worker is not a focused check. A setup file is not in a test's import graph. After such
a change, run the test files that it can affect with
`bun run test:desktop -- <path>`.

A shared module can have many dependents. Do a list first to see the set without a run:
`bun x vitest list --filesOnly --changed origin/main`.

Run a new test or E2E check once on the code before the fix, and see it fail. A check that passes
on the broken code proves nothing. For example, Chrome's `--disable-smooth-scrolling` also makes
`scrollTo({ behavior: "smooth" })` instant, so a check with that switch passes on a smooth-scroll bug.

### Dashboard and chart checks

Run `bun run test:dashboard-number-forms` to check saved data and updates from agents and refresh commands.
Run `bun scripts/chart-generation-e2e.ts` to check the chart instructions and the Team API responses for
current and earlier clients. These two checks use local fixtures.

To check the interactive cards, start `bun run storybook --no-open --ci` with no other stack in this worktree.
Run `bun scripts/dashboard-sparkline-e2e.ts --storybook=<url>` with the address that Storybook reports.
The test checks 14 dates, keyboard and touch input, the three chart variants, card controls, and a grid
of 200 charts. It writes the results to `.openbot-build/dashboard-sparkline-e2e/`. Stop that stack
before you start a desktop benchmark.

Use a new development profile with an empty Dashboard. Keep the profile, window size and
number of runs the same for each comparison. Run these commands in one shell.

```sh
export OPENBOT_DEV_INSTANCE_ID="wt-$(openssl rand -hex 32)"
printf '%s\n' "$OPENBOT_DEV_INSTANCE_ID"
env -u ELECTRON_RUN_AS_NODE bun run dev:seed --if-missing
bun scripts/dashboard-chart-perf-e2e.ts --seed --instance="$OPENBOT_DEV_INSTANCE_ID" --allow-mutations
env -u ELECTRON_RUN_AS_NODE bun run dev:test-client
```

The seed adds a report and 32 cards, including five charts with 600 rows each. Use English and select Cards in
the Dashboard. In another shell, set `OPENBOT_DEV_INSTANCE_ID` to the same ID. Run
`bun scripts/dashboard-chart-perf-e2e.ts --instance="$OPENBOT_DEV_INSTANCE_ID" --allow-mutations --runs=7 --label=first --fixture`.
Add `--service=test-client` for the joined client. The script opens the Dashboard once before it
measures first display and the jump to the last chart. It checks that Cards opens at the top
and that the timeline does not move the page when it comes into view. At a window width of
380 pixels it checks the chart title, all five waterfall labels and all 600 rows.
It opens the report, switches to the table and back, restores the full
chart range and returns to Cards. It restores the window width. The reports go to
`.openbot-build/dashboard-chart-perf/`.
Use a different label for each run. Stop the test stack with `env -u ELECTRON_RUN_AS_NODE bun run dev:stop`.

To test chart generation with the signed-in ChatGPT account, run
`bun scripts/chat-chart-agent-bench.ts --skill --provider=codex --concurrency=1`.
This sends four separate requests with the OpenBot chart skill to the default GPT model.
Use `--model` to select a model or `--only=balance,latency` to limit the requests.
With no provider or model, the benchmark uses Claude Haiku. Live tests can use paid credits.

The script writes the replies and scores to `.openbot-build/chat-chart-agent-bench/`.
To check a saved report without a model call, run
`bun scripts/chat-chart-agent-bench.ts --skill --replay=report.json`. The JSON report needs
a `results` array with an `id` and a `reply` for each prompt. The check compares the data,
marks, gaps, events and forecast dates with the requests.

## Test environment guard

`tools/vitest/hermetic-setup.ts` is the first setup file of the `node` and `renderer` projects, so it
runs before each test file imports anything. It deletes credential-shaped variables (`*_API_KEY`,
`*_TOKEN`, `*_SECRET`, `*_PASSWORD`, `*_PRIVATE_KEY`, and `ANTHROPIC_*`, `OPENAI_*`, `OPENROUTER_*`,
`XAI_*`, `GEMINI_*`, `AWS_*`, `DOTENV_PRIVATE_KEY_*`), the directory overrides `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`,
`XDG_STATE_HOME` and `XDG_CACHE_HOME`,
and `ELECTRON_RUN_AS_NODE`. It sets `TZ=UTC` and `LANG=C.UTF-8`, and points `HOME`, `USERPROFILE`,
`APPDATA` and `LOCALAPPDATA` at a temporary directory for the file, which it removes after the file. The `renderer` project runs
files in worker threads, and a thread's `process.env` does not reach the native `homedir()`, so
`tools/vitest/hermetic-global-setup.ts` also moves `HOME` in the main process before the threads
start.

A key in the developer's shell could otherwise let a fake-provider test reach a real provider, and
every profile path (`~/OpenBot`, the app data directory) comes from `homedir()`, so a path bug could
write into the developer's own conversations. A test that needs a token or a directory sets it
itself.

## Why the jsdom project uses `vmThreads`

The measurements in this section are from the suite before most unit tests were removed.

`test:desktop` is not slow because of test count. The 54 `renderer` files hold 732 of the 3401
tests and take three quarters of the run, and what cost the most was per-file setup rather than
anything in the tests: building a jsdom for each file was 61.8s of a 176.7s CI run. So the
`renderer` project uses `pool: "vmThreads"`: one jsdom per worker, and a module
registry per file inside a VM context. That took the full suite from 118.7s to 92.6s locally.

The mounts themselves are not the cost, which is worth recording because the file sizes suggest
otherwise. Measured on one worker: `installOpenbotStub()` is 0.4ms, `AppProviders` with a probe
under it is 4.3ms, and a full `<App />` is 21.8ms, of which the view tree is 17.4ms. Dividing a
file's total time by its render count attributes the whole test to the mount and overstates it by
more than twenty times. Two other theories also measured close to nothing: the 50ms `waitFor` poll
interval is worth 9% on the worst file, because `waitFor` runs its callback once before it polls
and the condition is usually already true.

Isolation is the reason that pool was chosen over the faster `isolate: false`. The renderer files
share module-level store state, so without a per-file registry they pass only in the order vitest
happens to pick: `--sequence.shuffle.files` fails eight files under `isolate: false` and passes
under both `vmThreads` and the previous `forks` default. Use that flag when changing pool settings;
a green run in the default order proves nothing here.

The `node` project stays on isolated `forks`. Its files register IPC handlers and read
per-process globals, so they fail on `threads` whether or not isolation is on, and on `vmForks`
they fail on the filesystem; it also spends its time in the tests themselves rather than in
environment setup, so it has little to gain.

The worker count is left to vitest. It uses one less than the machine reports, and the runner
reports four vCPUs, so it runs three. Asking for a fourth is slower, not faster - 125.7s against
100.6s - because the workers then contend with the main process.

Compare pool settings with the summed `tests` phase divided by the wall clock, not the wall clock
alone. The wall clock is not usable evidence on its own: five runs of one commit, with nothing
changed between them, took 106.7s, 131.8s, 134.0s, 134.1s and 141.5s, a spread of 33%. Two runs of
a config change will therefore agree with almost any conclusion, and reading one slow run as a
worker-count change cost a wrong commit here.

The ratio is stable where the wall clock is not, because it says how many workers were actually
busy: it held between 1.99 and 2.08 across all seven runs on three workers, at durations from 100.6s
to 141.5s, and reached 2.64 on four. Use it, or repeat the run, before believing a pool change.

`deps.optimizer` is not enabled: it left `import` unchanged, at 26.1s against 26.2s, because that
phase is this repository's own module graph re-executing per file rather than dependency resolution.

The development setup script checks Bun, migrates local D1, and creates missing local state in
`.openbot/dev-state.json`. The committed `apps/auth-api/.env.dev` is encrypted; a missing
development key does not block ordinary local setup. Existing state is reused. Values stored only
in the old generated `.env.dev` are reset on update.

## Lint and UI rules

Biome rejects these patterns in tests: `toHaveClass`, `toHaveStyle`, `getComputedStyle`,
`toContainElement`, `toHaveAttribute("title", …)`, `expect(x.innerHTML)`, DOM-tree walks,
`querySelector("svg" | "img")`, `document.activeElement`, snapshots, `*ByTestId` queries,
assertions reached through CSS classes, an awaited bare `setTimeout`, and `it.only`.
Use `toHaveFocus()` to name the element whose focus matters. Storybook stories are the place for
visual checks. Stories have no `play` functions: CI only builds Storybook, so a play function never
ran. `tools/ui-foundation/no-story-play.grit` rejects a new one in any `*.stories.tsx` file.

GritQL cannot connect a test query to the product's `data-testid` attribute. `check:ui` counts
renderer `data-testid` attributes separately, with a budget of zero.

`check:ui` also detects CSS classes that no component, story, or HTML entry point names. This found
about 1,400 lines of unused CSS. A dynamic `prefix-${value}` counts as a use only inside a class
attribute; the same template in an ID must not keep unrelated CSS alive.

Errors cover prohibited syntax. Warnings ask for judgment, such as an `object` parameter or a
module mock. Making correct boundary code worse to remove a warning defeats the check. A spy call
can synchronize an async test; the assertions after that wait must prove behavior.

Every GritQL rule has rejected examples marked `// flag` beside accepted examples. This matters
because a rule that matches nothing passes without enforcing anything. One rule failed to detect
`querySelector<HTMLElement>` until its fixture covered that spelling.

The UI fixtures have two trees. `renderer` breaks every check beside valid examples.
`renderer-clean` breaks none. Both are needed: a check that reports once per file can falsely reject
a valid example without changing the failure count in the first tree.

The shared UI Biome override also runs `tools/ui-foundation/no-desktop-preload.grit`.
It rejects direct `window.openbot` and `globalThis.openbot` access, including optional and
literal indexed forms. Browser APIs, comments, and string documentation remain valid.
Its positive and negative fixtures run in `scripts/ui-foundation-check.test.ts`.

### Promise rules

`nursery/noFloatingPromises` is an error in `biome.full.json`, so `bun run lint` and CI report it.
Await a promise, or write `void` when the call is fire-and-forget and the called function handles
its own errors. Until 2026-10 a separate `lint:ratchet` script held this rule to a per-file
baseline. That cost a second full Biome pass in CI, so the last findings were fixed and the script
was removed.
`nursery/noMisusedPromises` was rejected: its 37 findings were all `if (cachedPromise)` presence
checks.

### Scanner rules

`nursery/noFloatingPromises` and `nursery/noMisleadingReturnType` (domain `types`) and
`suspicious/noImportCycles` (domain `project`) make Biome scan and index the whole repository before
it checks a file. With one of them on, `biome check` of one file took about 17 CPU-seconds and
3.3 GB; without them it took 0.13 CPU-seconds and 50 MB (2.5.13, 2026-12-15). `--skip` does not stop
the scan, because the configuration decides it. Agents, editors and the pre-commit hook run Biome
on a few files many times, so these rules are only in `biome.full.json`, which extends `biome.json`.
`bun run lint` uses it, and CI runs `bun run lint`. To check changed files for these rules, run
`biome lint --config-path=biome.full.json <paths>`. Put a new rule of the `types` or `project`
domain in `biome.full.json`, not in `biome.json`.

Biome reports every GritQL plugin under the one category `plugin`, so each plugin message starts
with `[<name>]`. A new GritQL rule must start with no findings.

### Type debt ratchet

`bun run types:ratchet` holds TypeScript options that are not on yet to a baseline. For each option
in `tools/typescript/type-baseline.json`, it runs `scripts/type-checker.ts` with the option on for
every project that extends `tsconfig.base.json` (listed in `scripts/type-ratchet.ts`), and compares
the errors of each file to the baseline. An error that two projects report counts once.
`apps/mobile` extends the Expo base config, so the ratchet does not check it. A higher count fails,
so an option stops new debt before the old debt is fixed. A lower count also fails until `--write`
lowers the baseline: this keeps the baseline tight. The script never raises a count; a higher count
is a hand edit that a reviewer sees. `--add=<option>` starts an option at its current counts.
`scripts/debt-ratchet.ts` holds these rules. The run takes about 2 seconds with tsrs and 4 with
`tsc`. When an option has no errors left, turn it on in `tsconfig.base.json` and remove it from the
baseline. Do not name the script `typecheck:*`:
`bun run typecheck` runs every script that matches that pattern.

The pre-commit hook and the `typecheck:*` scripts do not run the ratchet, so a change can pass them
and fail the CI `Check` job. Run `bun run types:ratchet` before you push a change that adds an
optional prop, moves code to another file, or adds a file (a new file has a baseline of 0). When
`undefined` is a valid value, type the prop as `prop?: T | undefined`; otherwise leave out the key
or forward a function such as `() => props.onSelect?.()`. Do not raise the baseline.

### Agent context budget

`bun run check:agent-context` holds the text that OpenBot adds to an agent's context to the byte
counts in `tools/agent-context/budget.json`. It uses the same rules as the type debt ratchet
(`scripts/debt-ratchet.ts`): more bytes fail, and fewer bytes fail until `--write` lowers the
baseline. A raise is a hand edit that a reviewer sees. The fixture agent has no memories, teammates,
skills, or connected vault, so the counts measure only OpenBot's own text:

- `instructions.claude` and `instructions.codex`: `developerInstructions()` with the options of each
  provider.
- `visible-tools`: the visible tool definitions that Codex and the local MCP bridge receive.
- `catalog.schemas` and `catalog.descriptions`: all built-in catalog tools, which `tool_search` and
  `tool_describe` return.
- `guidance`: the distinct `agent/tool-guidance.ts` texts.
- `list-models.fixture`: the `list_models` result for a synthetic catalog of 200 models.

The script writes the counts to `.openbot-build/agent-context-budget/report.json`. It does not
measure the schemas that the Claude Agent SDK makes from the Zod shapes of Claude's visible tools.
CI runs it in the `check` job.

`developerInstructions()` adds some rules only on macOS or Windows. The script sets the `platform`
option to `linux`, so it measures the same sizes as CI on each computer.

### Frozen migrations

`bun run check:migrations` compares `src/backend/migrations/` with the newest `v*` tag on origin.
CI checks out one commit and no tags, so the script fetches only that tag commit (`--depth=1`).
`--tag <tag>` compares with another tag. The rules and the fix for a released bug are in
[src/backend/AGENTS.md](../src/backend/AGENTS.md#frozen-migrations); the rule fixtures are in
`scripts/check-frozen-migrations.test.ts`. A tag from before the folder (v0.72.0 and earlier) has
no frozen files, so only the rules on the current folder apply.

### Plugin cost

Each GritQL plugin walks every file in its scope again. On 2026-10-06 the plugins used about 60 of
79 CPU-seconds of a full `biome lint .`. To measure one plugin, lint with a temporary config that
turns off the built-in rules and enables only that plugin, and subtract the time with no plugins.

- Check a cheap condition before a costly one. `no-hardcoded-ui-text` matched its long attribute
  regex on every JSX attribute: about 16 of its 23 CPU-seconds. It now checks the attribute name
  first.
- One snippet with a metavariable can cost less than one snippet per spelling.
  `Reflect.$method($args)` costs about half as much as two `Reflect.<method>($args)` snippets.
  `JsCallExpression(callee=...)` was faster still, but it also matched `Reflect.get?.()` and a call
  with type arguments, so it was rejected.
- Do not merge rules into one `or { ... }` file. A merged file of the 8 global rules cost 71
  CPU-seconds, against 24 for the separate files.
- Scope a plugin only to where its pattern can mean something. `no-collections-in-stores` and
  `no-cleanup-in-effect-callbacks` run on the SolidJS code only. The type rules stay global,
  because they apply to scripts and tests too.

Before you change a pattern for speed, show that the old and the new rule report the same
locations over the whole repository and on a file of edge cases.

### Removed rules and their limits

- `no-runtime-typeof` could not distinguish valid narrowing of `unknown` at a trust boundary from
  redundant checks of known values. All sixteen warnings were valid uses. The false positives
  made other warnings easier to overlook.
- `no-chained-type-assertions` repeated Biome's `noUnsafeTypeAssertion` and missed the
  unparenthesized `value as unknown as T` spelling. `noExplicitAny` already covers `any`.
- `no-shape-in-symbol-names` enforced a naming preference with a `const $name = $value` pattern.
  Each plugin traverses the files separately, and that common pattern cost more than the rest of
  the linter. Review can handle a naming decision without that cost.

A new rule must reject a specific syntax, leave valid neighboring code alone, and add coverage
that the existing checks do not provide.
