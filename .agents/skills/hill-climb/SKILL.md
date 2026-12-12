---
name: hill-climb
description: Improve a measurable OpenBot result through repeated experiments. Use for hill climbing or iterative optimization of latency, memory, CPU, network traffic, tool output, or provider cost and quality. For a single measurement or a review, leave the code unchanged.
---

# Hill Climb

Keep the smallest change that gives a repeatable improvement and preserves behavior.
For example, `$hill-climb Reduce the bytes per client when a joined server streams a reply. Stop after four experiments.`

For a comparison of existing reports, apply the same decision rules without editing
code or starting new runs. State what the reports cannot prove.

## Set the target

1. Read the applicable `AGENTS.md` files. Check `git status --short`, staged and unstaged
   changes, and relevant untracked files. The starting state includes the user's edits.
2. Select the user action, one primary metric, its unit and direction, and a representative
   workload. Use the user's target. If only the symptom is clear, select the closest direct
   measure and state the assumption. Ask only if you cannot identify the intended outcome.
3. Choose a focused benchmark and a separate check for correct behavior.
   See [OpenBot benchmarks](references/benchmarks.md) for commands, report fields and limits.
   If no benchmark covers the action, use a small repeatable probe of the real path.
   Verify that it runs the edited code. If you cannot measure the result, report the gap.
4. Set limits before you edit. Include the minimum useful gain, what must stay correct,
   and what must not get worse. For example, faster startup must still show current data
   and must not delay the first chat. Reserve a second workload for final verification.
5. Use the requested budget. Otherwise stop at 10 candidate changes, 30 minutes, or
   3 consecutive attempts without a gain, whichever comes first. Reserve time for final
   checks. Stop sooner when you reach the goal or have no evidence for another change.

Use one local check at a time. Get approval before spending provider quota or money.
Count baseline runs, repeats and verification in the cost estimate. Do not run full builds,
use production data or change an external service as part of the default loop.

## Measure the starting state

Create a unique directory under `.openbot-build/hill-climb/`. Record the commit, initial
edits by path, exact commands, workload, limits and results in `results.md`. Link each
number to its report. Save a separate copy before a command overwrites a report.
Keep secrets, private data and raw prompts out of the record.

Measure both workloads before editing. Use only the first to select changes.
Keep inputs, versions, device, cache state and instrumentation the same. Separate cold
and warm runs. Check exit status, workload size, completion and report freshness.
Reject stale reports and incomplete runs. Count task failures in the result.

- **Counts and sizes.** Run twice to check that the value repeats. If it varies, treat
  it as a noisy measurement. Check the same amount of useful work on each run.
- **Timing, CPU and memory.** Use the benchmark's repeated runs. Otherwise start with
  at least three samples per version. Record the median and range. As a default, require
  a median gain that meets the minimum and exceeds typical run variation.
  Estimate variation from the larger of the two median absolute deviations. If ranges
  overlap, alternate the two versions in fresh runs to confirm the direction. If the
  result still depends on run order or one sample, mark it inconclusive.
- **Model results.** Fix the model, settings, tasks and success criteria except for the
  variable under test. Compare the same cases in pairs. Include failures, retries and
  total cost. Check unseen cases before claiming a quality gain.

## Test one idea at a time

1. Inspect the slow phase, repeated calls, large payload or failed case. Write one
   prediction that you can check. Estimate the largest possible gain from that change.
   If it cannot meet the minimum, investigate a larger cost first.
   If you add a cache, test an update and invalidation as well as a hit.
2. Start from the best candidate so far. Track the exact edits for this attempt.
   Change one cause. Keep the workload, scoring, checks and limits fixed. Never skip
   required work, move it past the timer or special-case the fixture.
3. Check behavior and repeat the measurement. Compare with the best version so far.
   Check all limits against the original baseline to catch small cumulative losses.
   When the prediction fails, inspect the evidence before choosing the next idea.
4. Record one row per attempt, including failures.

   | Attempt | Prediction and change | Samples and gain vs best | Checks and limits | Decision and report |
   | --- | --- | --- | --- | --- |

5. Keep a change only if the gain repeats and all checks pass. Otherwise undo only
   this attempt's edits and verify the resulting diff. Never reset, stash, clean or
   restore whole files over other edits. If concurrent work overlaps, preserve it
   and resolve the overlap before further comparisons.

On resumption, read the record and verify the current diff and best measurement before
continuing. A changed workload or unrelated change to the measured path needs a new baseline.

## Verify the result

Repeat the original workload to confirm the gain. Compare the reserved workload with
its own baseline to check for regressions.
Run only the relevant E2E and changed-file checks. Include affected clients and reverse
actions. If a gain disappears or a check fails, repeat these final checks on an earlier
candidate. Keep only a version that passes both workloads and all required checks.
If none passes before the budget ends, undo only your experiment edits.

Report the before and after values with units, sample counts, spread and absolute change.
Give the percentage when the baseline is nonzero. State what you kept, what you rejected,
why you stopped, the verification limits and the report path. Do not commit, push or open
a PR unless requested.
