# Contributing to OpenBot

Thanks for helping improve OpenBot. Pull requests with clear verification are the easiest to
review.

## What you can send

These rules apply to people outside the `openbot-hub` organization. Organization members and
users with write access to this repository skip them. So do their agents, which act as
`openbotgit[bot]` through the OpenBot GitHub App.

You can open a pull request without an issue for:

- Bug fixes.
- Small improvements, alignments, and clean-ups that do not change how a feature works.
- Translations and documentation.
- A new provider, MCP app, or connector. Follow
  [Integrations](docs/architecture/integrations.md) ("Add a provider", "Add an application",
  "Add a connector").

These need an issue with the `approved` label before you write code:

- New features.
- Changes to how an existing feature works or looks.
- Large refactors, new dependencies, and changes to migrations, IPC contracts, the Team API,
  security boundaries, or CI.

To propose one, open a [feature request](https://github.com/openbot-hub/openbot/issues/new?template=feature_request.yml)
and wait. A maintainer adds `approved` when the change fits OpenBot. Then link the issue in your
pull request with `Closes #<number>`.

The `Contribution policy` workflow applies these labels:

| Label | Meaning |
| --- | --- |
| `external` | The author is outside the organization. The workflow adds it. |
| `needs-approved-issue` | A maintainer decided that the pull request needs an approved issue. The `Contribution policy` check fails until the pull request closes an issue with the `approved` label. If it does not do this in 7 days, the workflow closes the pull request. |
| `approved` | A maintainer accepts the issue. Pull requests that close it pass the check. |
| `policy-exempt` | A maintainer turned off the check for this pull request. |

A maintainer who reopens a closed pull request starts a new 7-day period.

## Before opening an issue

- Use an issue form. The workflow closes an issue from outside the organization that does not
  come from a form or that has an empty required answer.
- Search existing issues first.
- Use Discussions for questions and for ideas that are not yet a specific request.
- Use the security process in `SECURITY.md` for vulnerabilities.
- Remove credentials, private file paths, conversation contents, and personal data from diagnostics.
- For a bug, give the platform, the OpenBot version, the operating system, the provider and its CLI
  version, the exact steps, and the expected and actual results. The bug form asks for each one.

## Development setup

```bash
git clone https://github.com/openbot-hub/openbot.git
cd openbot
bun install --frozen-lockfile
bun run check
bun run dev
```

Coding agents skip `bun run check`: see [AGENTS.md, Checks](AGENTS.md#checks).

The supported toolchain is pinned in `package.json`. Use stable Bun 1.4.2, TypeScript 7, Vite 7, and the
existing Biome configuration. Biome is the only lint and format tool. Do not add a second linter,
Prettier, a second state library, or a UI kit without first discussing the architectural cost.
Keep `@biomejs/biome` at 2.5.x. Do not merge an update to 2.6 or later, also from Dependabot, without
a maintainer decision: 2.6 makes nursery rules that this repository sets as errors report correct
code, and it formats Markdown and YAML by default.
The Biome configuration also loads the repository-owned GritQL rules in
`tools/biome/anti-slop/rules`. Fix these findings at the domain boundary. Do not suppress a rule or
replace a concrete contract with a broad dictionary type.

Biome's `suspicious/noImportCycles` rejects circular imports across the whole repository, so runtime
imports point in one direction. When two modules need each other, move the shared piece into a third
module both can import — as `features/conversation/conversation-controller-context.tsx` does for the
conversation controller, and `features/team/team-typing.ts` for the one IPC call two differently
scoped owners both need.
Type-only imports (`import type`) are erased by the compiler and stay allowed in both directions.

## Pull requests

1. Make sure that the change is one you can send: see [What you can send](#what-you-can-send).
2. Create a branch from `main`.
3. Test behavior changes and reproduced bugs as [AGENTS.md, Tests](AGENTS.md#tests) describes.
4. Run `bun run check`. Coding agents do not: see [AGENTS.md, Checks](AGENTS.md#checks).
5. Describe user-visible changes, risks, and manual verification in the pull request. Link the
   issue that the pull request closes.

Do not commit generated `out`, `dist`, coverage, local browser profiles, Electron `userData`, CLI
state, `.env` files, credentials, real conversations, or user attachments.

## Writing guides

Public guides live in `apps/auth-api/src/content/guides/`. To add one:

1. Write the body as a TSX component in that directory, using the article slug for the file name.
2. Add the article metadata to `apps/auth-api/src/lib/guides.ts` and the body to
   `apps/auth-api/src/content/guides/index.ts`.
3. Run `bun run api:images` and commit the generated files in `apps/auth-api/content-art`.
4. Open the guide in a local preview and check the guide index, article page, feed and social card.

Write for someone who has OpenBot open and is trying to complete a task. Use short paragraphs, plain English and the
exact names of buttons, settings and files. Keep product claims tied to the current app. Use `ArticleImage` only
when the picture adds information that the text does not.

Use `OPENBOT_LINKS` for external links and include useful `alt` text for every image. Do not paste bare URLs into a
guide.

### Answering the NorbiAI review

Every push to a branch in this repository runs the automated reviewer and publishes a structured
JSON comment (`<!-- norbiai-review -->`). The `NorbiAI review` commit status blocks merge when any
unresolved `blocker` finding remains (`advisory` findings do not block merge). A pull request from
a fork gets no push review because GitHub gives fork runs a read-only token; ask a maintainer to
comment `/norbiai review`. A draft gets no review on push either; the same comment asks for one.

Two ways past a finding:

1. Fix it and push. For each resolved blocker, the reviewer gives the original ID, the file, the
   line and the reason in `fixed`. The runner checks the line against the changes since the last
   review, including changes that restore another file to its base version. For a deletion with no
   replacement, it checks the old line. Neon checks how the cited change corrects the problem.
2. Show it is wrong. Comment the finding `id` and the concrete code reason (the guard or contract
   with `file:line`), and include `/norbiai review` in the same comment when no push follows. The
   reviewer verifies the reason against the code and moves the finding to `withdrawn` so later
   pushes do not raise it again.

A rebuttal needs checkable evidence. "Intended", "out of scope", or a promise to fix it later
leaves the finding active. Put the finding ID and the exact `file:line` in the same comment.
The runner checks that the cited line exists at the PR head. Neon checks the explanation.
The runner reads only comments from someone with `write` or `admin` access, and
only those written after the last review plus the triggering comment. A review command alone
starts a review and supplies no evidence for a withdrawal. If evidence for a blocker is missing,
the check fails and the last completed report stays on the PR.

### The reviewer

NorbiAI uses `gemini-4-neon` through Antigravity CLI (`agy`) on the runner Mac. Routine reviews use
`medium` effort. Sensitive paths, large diffs, open blockers and `/norbiai full review` use `high`.
The [runner](scripts/norbiai-review.ts) lists the sensitive paths in `HIGH_EFFORT_PATHS`.

The [workflow](.github/workflows/norbiai-review.yml) loads the runner, the
[review profile](.github/norbiai-review-prompt.md) and the applicable nested `AGENTS.md` files from one
commit. Automatic reviews use the PR base commit. Reviews requested in a comment use the default
branch commit that triggered the workflow. The PR base still determines the full diff.
Bun uses an empty config, `--no-env-file` and `--no-install`.

A review after a push inspects only the changes since the last completed review and rechecks
previous active findings against the full current code. A rebuttal on an unchanged commit inspects
no new diff. The first review, a rebase or base-branch merge, and `/norbiai full review` inspect
the full pull request diff. A cancelled review or a review for an old head stops before publication.
If a rebase removes the previous commit from the checkout and findings remain open, the runner
tries to fetch that commit from `origin`. If it cannot, a maintainer can still give code evidence
in a rebuttal. The runner keeps the previous report if it cannot verify a fix.

The runner skips release notes, lockfiles, generated files, binary assets and changes to text alone
in existing non-English catalogs. It reviews English text and code changes in all catalogs.
A changed file with an open finding stays in the review.
If there are no files to review and no open findings, it posts a pass without starting `agy`.

The runner supplies six lines of context on each side of a change and numbers added lines when
they fit. Each prompt has a limit of 180,000 bytes, including rules, PR details and review history.
This leaves space for the CLI to add its own text. The runner masks known keys, bearer tokens and
quoted credential values before it divides a diff. If three lines of context still do not fit, the
runner reviews the changes in sections, one at a time. It keeps file changes together when possible.
The first section also checks open findings. All sections share a 15-minute limit. Each must return
a valid result with the unique code at the end of its prompt. A missing code or a failed section
leaves the previous report in place.
For a review with multiple sections, `meta.sections` gives the total and `meta.completed` gives the
number completed. Usage includes all attempts.
For PRs that use the template, the runner skips the verification, screenshot and council vote
sections. It keeps the change summary, risks, exceptions and maintainer evidence.

The JSON `meta` object records the reviewer commit (`reviewerSha`), effort, seconds, tokens and
successful tool calls (`toolCalls`). `repeatReads` counts repeated successful reads, searches and
commands with the same arguments, excluding tool summaries. It is `null` if tools ran but no read
had comparable arguments. The report does not include the arguments.

Antigravity CLI runs in a separate workspace without GitHub credentials. The `norbiai` profile
replaces the general coding instructions and requests only `read_file`, `run_command` and
`finish` for the structured result. The CLI can also manage a running command. The terminal sandbox
has read-only access to the checkout. The runner denies file writes, URL access and MCP tools.
Its own workspace hook blocks web searches, browser tools, subagents and workflows. It does
not load the pull request's rules, skills, hooks, plugins or MCP servers.

### Check NorbiAI review quality

Run `bun scripts/norbiai-review-e2e.ts` to check the workflow. Run
`bun scripts/norbiai-review-bench.ts` to verify the [20 benchmark cases](scripts/norbiai-review-cases.ts)
and the scoring rules with scripted replies. Neither command needs a model or writes to GitHub.
Use a checkout with the recorded Git history.

The [benchmark](scripts/norbiai-review-bench.ts) copies the full tree of the first parent of each
fix, so the reviewer can read callers as it does in CI. The broken review adds the parent's target
file as a new file, so the whole file is in scope. The fixed review gets the real fix as its
change. A blocker after the fix is then a possible false alarm. Each run has a separate temporary repository
with a neutral title and no original commit messages, prior findings or expected answers.

- Add `--case=34502` for one pair. By default, the benchmark reads the local runner, profile and
  directory rules once at the start. To compare the same cases across the input reduction,
  run with `--reviewer=bf21c48fad` and then with `--reviewer=937dc880fc`.
- Add `--live` to use the signed-in local Neon CLI at high effort. A full benchmark uses 40
  reviews in sequence. GitHub stays local to the test. The benchmark does not run in CI.
- Read `.openbot-build/norbiai-review-bench-*.json`. Only a complete live run gives a score.
  A match needs a blocker in the expected file and line range. Its text must match patterns for
  both the trigger and the failure. The PR title alone cannot give a match.
  `failedReviews` lists reviews that did not complete, for example after the 15-minute limit. A
  failed review counts as a miss or as a blocked fix. `missed` lists cases without a match.
  `blockedAfterFix` lists fixes with any blocker.
  `repeatedAfterFix` lists fixes that still match the original issue. Check the recorded findings
  before you classify an alert as false. A different bug can remain, and the wording can vary.

## Security-sensitive changes

Preserve the following boundaries, and their tests where they exist:

- Electron sandboxing, context isolation, navigation policy, and IPC sender validation.
- Attachment realpath, MIME, size, quota, and managed-protocol checks.
- Queue serialization, idempotency, crash reconciliation, and atomic persistence.
- The browser tabs' page preload (`src/preload/browser-page.ts`) and service worker preload
  (`src/preload/browser-service-worker.ts`): they only change page values in the page world. They
  have no IPC and expose no world, so a page gets no `window.openbot` and no path to main.
  `scripts/verify-preload-bundle.ts` checks this.
- Secret redaction and agent child-process cleanup.

Full agent access is intentional today, but new privileges or network surfaces still require an
explicit threat-model note in the pull request.

## Translations

English is the source text. A French or Japanese catalog can be partial: a key it does not have
shows in English. To add a key, a translation or a language, follow [docs/i18n.md](docs/i18n.md) and
run `bun run i18n:check`.

## Dependencies

Prefer the platform and existing dependencies. A new runtime dependency should remove more
complexity than it adds, have a compatible open-source license, and be justified in the pull request.

Bun does not resolve a version that is less than 3 days old (`minimumReleaseAge` in `bunfig.toml`),
and Dependabot waits the same time. Only `@norbert_bodziony/bloub`, which the maintainer publishes,
is excluded. Only the packages in `trustedDependencies` in `package.json` can
run install scripts. If a new dependency needs its install script, add it to that list and give the
reason in the pull request. `bun pm untrusted` shows the blocked scripts.

## Licensing

Each author of a pull request must sign the
[OpenBot Contributor License Agreement](CLA.md). You keep the copyright in your contributions and
give Synthetify Labs sp. z o.o. a copyright and patent license to use them. Organization members,
users with write access to this repository and bots do not sign.

To sign, download the agreement as a PDF from [openbot.run/cla](https://openbot.run/cla). Fill it
in, sign it, and send it to licenses@openbot.run with your GitHub login and the link to your pull
request. A coding agent never signs or sends the agreement for you. You sign one time. When you
must sign, the `CLA` workflow adds a comment to your pull request and sets the `CLA` status to
failed. A maintainer records your signature with `bun scripts/cla.ts record <login> <pull request>`,
which adds it to the `cla-signatures` branch and sets the status again. If you signed the OpenBot
Contributor Assignment Agreement 1.0, you do not sign again. The rules are in `scripts/cla.ts`. Each
commit author email must be linked to a GitHub account, so that the workflow can find who must sign.

A contribution must be your original work, or you must identify the source and the license of the
material that you did not write. Do not submit copied UI assets, proprietary code, private plugin
binaries, or material whose license is unclear.
