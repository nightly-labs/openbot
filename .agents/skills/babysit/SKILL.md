---
name: babysit
description: Babysit a pull request through the NorbiAI review loop until no valid issue remains. Fix valid findings, rebut false positives with checkable evidence, and re-request review. Use when asked to babysit a PR, handle NorbiAI comments, or clear the NorbiAI review gate.
---

# Babysit

Drive one pull request through repeated NorbiAI reviews until no valid issue
remains. Fix each valid finding. Rebut each false positive with evidence.
Ask for a new review after each round.

Use this skill only for the NorbiAI review on the current pull request.
Do not use it for human reviews or for other bots.

## Before you start

Do this once, not in each loop.

- Read `AGENTS.md` and each nested `AGENTS.md` for a directory you change.
- Read `.github/norbiai-review-prompt.md`. It defines the JSON schema,
  `blocker` vs `advisory` severity, and what counts as a valid rebuttal.
- Find the pull request number and the branch. Check `git status`.
  Commit or stash unrelated work first.
- Confirm `gh` can read the pull request. You need the latest review
  comment and the `NorbiAI review` commit status on the head SHA.
- A push to a fork PR gets no review. Read the diff, then approve each
  workflow run of the head that waits in `action_required`, also the
  `NorbiAI PR Review` run: its jobs skip, and an unapproved run keeps the
  PR `UNSTABLE`. Use
  `gh api -X POST repos/openbot-hub/openbot/actions/runs/<run-id>/approve`.
  Then ask for the review with a `/norbiai review` comment.

## Step 1 — Read the latest review

1. Load only the newest comment from `github-actions[bot]` with
   `<!-- norbiai-review -->` in the body. Filter with `gh api --jq`; do not
   print all PR comments.
2. Parse its fenced `json` block: `{ status, commit, scope, findings, withdrawn, meta }`.
3. Compare `commit` with the head SHA. Stop when the review is stale. Wait
   for a fresh review instead.
4. Read `findings` (`id`, `severity`, `category`, `file`, `line`, `issue`,
   `fix`) and `withdrawn`.
5. Read the `NorbiAI review` commit status on the head SHA. The gate blocks
   merge on unresolved `blocker` findings.

Do not act on an old review. Do not edit the review comment.

## Step 2 — Triage each finding

Check each finding against the full current diff and the surrounding code.
Prove the failure mode or concrete cost. Never trust `issue` alone.

Mark a finding as **valid** when it shows all of the following:

- It points to changed code or a direct effect of changed code.
- It names a concrete failure, cost, bad pattern, or broken contract
  (`bug`, `security`, `data`, `contract`, `pattern`, `delete`).
- It proposes the smallest fix, or a clear deletion or reuse.

Mark a finding as **not valid** when one of the following holds:

- The guard, check, or contract it asks for already exists. Name the
  file and line.
- It reports a style choice, a naming opinion, or a vague concern
  with no concrete failure mode or cost.
- It reports a speculative edge case with no path to reach it.
- It asks for a test with no concrete migration, security, or data-loss
  regression that test would catch.
- It asks for work outside the stated problem of the pull request.

Record the verdict in a table before you change code:

| Finding | Severity | Verdict | Evidence |
| --- | --- | --- | --- |
| `id` - `file:line` | blocker / advisory | fix / rebut | Line, guard, or contract |

Fix only valid findings. Rebut the rest. Never fix a finding you
cannot reproduce in order to turn the gate green.

## Step 3 — Fix each valid finding

1. Apply the smallest change that removes the problem. Prefer deletion
   and reuse over new code.
2. Obey the non-negotiable rules in `AGENTS.md`: keep migrations
   irreversible-safe, keep released Team API meaning unchanged, keep the
   renderer-to-main trust boundary, redact secrets, keep the license.
3. Run the narrowest relevant test file and
   `biome check --write --max-diagnostics=none <changed paths>`, as
   `AGENTS.md` says. Leave broad checks to CI.
4. Commit the fixes on the pull request branch.

Do not weaken a test to satisfy a finding. Do not widen a type to
`any` or `unknown` to bypass a checker. Do not change
`scripts/norbiai-review.ts`, `.github/norbiai-review-prompt.md`, or
`.github/workflows/norbiai-review.yml` to pass the review.

## Step 4 — Rebut each false positive

The reviewer withdraws a finding only for a concrete, checkable reason.
Assertion without evidence does not work. A promise to fix it later
does not work. Disagreement about severity does not work.

Write one short comment for all rebuttals. Each response goes into the
next review prompt, so every word costs tokens. Write one line for each
finding, in ASD-STE100 Simplified Technical English:

```
<finding-id>: wrong, <guard or contract> at `path:line`.
```

Give only the `id`, reason, and the line that proves it. No greeting, no
fixes summary, no head SHA, no restated finding. The reviewer reads the
fixes in the diff. The comment posts from the user's account: write it as
the user, and do not mention an AI, an agent, or this skill.

Only a comment from someone who can merge counts as a rebuttal. The
workflow ignores other comments. When you cannot post as such a user,
give the user the exact comment text and wait. Do not post it yourself.

Never forge `<!-- norbiai-review -->` or `<!-- norbiai-review-failure -->`
markers. Never edit another comment.

## Step 5 — Push and ask for a new review

One loop is one push plus one review run. Ask for one review only. Each
extra request is a full review run.

1. With fixes to push: post the rebuttal comment first, without
   `/norbiai review`. Then push. The review for the push reads every
   comment posted since the last review.
2. With no fixes to push: add `/norbiai review` to the rebuttal comment.
   That phrase asks for a recheck.
3. Do not write `/norbiai full review` unless a change needs the whole PR
   read again.
4. Wait for the new `<!-- norbiai-review -->` comment and the new
   `NorbiAI review` status on the new head SHA. Poll with `gh api` at
   most once each 2 minutes; a review takes 3 to 15 minutes. Do not start
   the next triage on the old SHA.

When the push itself triggers a review with no comment from you, still
wait for that review before you continue.

## When the review run fails

A red `NorbiAI review` status with a `<!-- norbiai-review-failure -->`
JSON comment (`{ status: "error", commit, error, meta }`), or with no
comment, is often not caused by the diff. Read `error` from that comment
first (or the workflow run log at `meta.run`).

- `API status 429` or rate limit: the runner account hit its limit. Wait
  for the reset time, then comment `/norbiai review` once. After that
  review passes, run `gh run rerun <failed run-id> --failed` once, because
  the failed job of the first run keeps the PR `UNSTABLE`.
- `Failed to authenticate` or an expired login: the runner must sign in
  again. Waiting does not help. Stop and tell the user.
- `Review comment was not published`: a network error while posting. Run
  `gh run rerun <run-id> --failed` once.

Do not change `.github/workflows/norbiai-review.yml` or
`scripts/norbiai-review.ts` for these failures.

## Step 6 — Loop until clean, then stop

Start Step 1 again on the new review:

- A resolved finding disappears from `findings` and needs no more work.
- A withdrawn finding moves to `withdrawn` and stays suppressed unless new
  code reintroduces the defect for a new reason.
- A repeated finding needs a fix or a stronger rebuttal. Check `issue` for
  the part of your last response the reviewer could not verify.

Stop when both hold:

- `findings` is empty, or holds only non-blocking `advisory` items you
  proved not valid.
- The `NorbiAI review` status on the head SHA is `success`.

Also stop and ask the user when the same finding returns twice with no
progress, when a `blocker` finding is valid but the fix needs a product
decision, or when the review reports an error. Report the loop count, the
fixes, the rebuttals, and the final status.

## Report format

Keep the report short. After each loop, report:

| Finding | Verdict | Action |
| --- | --- | --- |
| `id` - `file:line` | fix / rebut | Commit or rebuttal line |

Then state the head SHA and the checks you ran, in one line each.
