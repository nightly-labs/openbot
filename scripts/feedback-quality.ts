import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FEEDBACK_REPOSITORY } from "@openbot/contracts/feedback";
import { Schema } from "effect";

const week = process.argv[2];
if (
  !week ||
  !/^\d{4}-\d{2}-\d{2}$/u.test(week) ||
  !Number.isFinite(Date.parse(week)) ||
  new Date(week).toISOString().slice(0, 10) !== week
)
  throw new Error("Give the first day of a week in UTC, YYYY-MM-DD.");
const end = new Date(Date.parse(week) + 6 * 86400000).toISOString().slice(0, 10);
const query = `query($q:String!, $cursor:String) {
  search(query:$q,type:ISSUE,first:40,after:$cursor) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ... on Issue { number body stateReason comments(last:1) { nodes { body } } } }
  }
}`;
const decode = Schema.decodeUnknownSync(
  Schema.Struct({
    data: Schema.Struct({
      search: Schema.Struct({
        issueCount: Schema.Number,
        pageInfo: Schema.Struct({ hasNextPage: Schema.Boolean, endCursor: Schema.NullOr(Schema.String) }),
        nodes: Schema.Array(
          Schema.Struct({
            number: Schema.Number,
            body: Schema.String,
            stateReason: Schema.NullOr(Schema.String),
            comments: Schema.Struct({ nodes: Schema.Array(Schema.Struct({ body: Schema.String })) }),
          }),
        ),
      }),
    }),
  }),
);
const stats = {
  issues: 0,
  duplicate: 0,
  completed: 0,
  notPlanned: 0,
  open: 0,
  noReply: 0,
  steps: 0,
  surface: 0,
  frequency: 0,
  regression: 0,
  errors: 0,
};
const seen = new Set<number>();
let cursor: string | null = null;
const q = `repo:${FEEDBACK_REPOSITORY} is:issue label:from-app label:agent-reported label:bug created:${week}..${end} sort:created-asc`;
do {
  const args = ["api", "graphql", "-f", `query=${query}`, "-f", `q=${q}`];
  if (cursor) args.push("-f", `cursor=${cursor}`);
  const read = () => {
    try {
      const result = execFileSync("gh", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, stdio: "pipe" });
      return decode(JSON.parse(result)).data.search;
    } catch {
      throw new Error("GitHub did not return a complete issue page.");
    }
  };
  const page = read();
  if (page.issueCount > 1000) throw new Error("This week exceeds the GitHub Search limit.");
  for (const issue of page.nodes) {
    if (seen.has(issue.number)) continue;
    seen.add(issue.number);
    stats.issues++;
    if (issue.stateReason === "DUPLICATE") stats.duplicate++;
    else if (issue.stateReason === "COMPLETED") stats.completed++;
    else if (issue.stateReason === "NOT_PLANNED") {
      stats.notPlanned++;
      const last = issue.comments.nodes[0]?.body ?? "";
      if (/72 hours/iu.test(last) && /no reply|not heard|no response|without a reply/iu.test(last)) stats.noReply++;
    } else stats.open++;
    const fields = issue.body.split("### What happened?")[0] ?? "";
    if (fields.includes("### Frequency")) stats.frequency++;
    if (fields.includes("### Did this work in an earlier version?")) stats.regression++;
    if (fields.includes("### Seen in")) stats.surface++;
    if (issue.body.includes("### Steps to reproduce")) stats.steps++;
    if (issue.body.includes("### Recent errors in the chat")) stats.errors++;
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  if (!cursor && page.issueCount !== seen.size) throw new Error("GitHub returned an incomplete issue list.");
} while (cursor);
const out = resolve(".openbot-build/feedback-quality");
mkdirSync(out, { recursive: true });
const summary = JSON.stringify({ week, end, checkedAt: new Date().toISOString(), stats }, null, 2);
writeFileSync(resolve(out, `${week}.json`), summary);
process.stdout.write(`${summary}\n`);
