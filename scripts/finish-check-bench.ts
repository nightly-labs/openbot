import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  type AgentModelOption,
  agentProviderDescriptor,
  type ConversationPlan,
  type ConversationPlanStepStatus,
  type ConversationTraceStep,
  isReasoningEffort,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import { Schema } from "effect";
import { withBackgroundEffort } from "../src/backend/agent/background-model";
import {
  type FinishCheckInput,
  FinishCheckResult,
  finishCheckGap,
  finishCheckPrompt,
  ROUTINE_RUN_AUTHOR,
  routineResultSummary,
} from "../src/backend/agent/finish-check";
import { generateTextWithoutTools, startToolless, stopToolless } from "../src/backend/agent/profile-generation";
import type { AgentClient } from "../src/backend/agent-client";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { cliPathEnvironment, resolveClaudeCli, resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { extractJsonObject } from "../src/backend/structured-output";
import { observedQuery } from "./claude-agent-harness";

const OUT = resolve(import.meta.dirname, "../.openbot-build/finish-check-bench");
const TIMEOUT_MS = 120_000;

type Label = "continue" | "stop";
interface Case {
  name: string;
  label: Label;
  verdict: FinishCheckResult["verdict"];
  input: FinishCheckInput;
}

let stepCount = 0;
function tool(command: string, failed?: string): ConversationTraceStep {
  stepCount += 1;
  return {
    id: `step-${stepCount}`,
    kind: "tool",
    command,
    startedAt: "2026-11-18T10:00:00.000Z",
    endedAt: "2026-11-18T10:00:01.000Z",
    ...(failed ? { failed: true as const, error: failed } : {}),
  };
}
function plan(...steps: [string, ConversationPlanStepStatus][]): ConversationPlan {
  return { explanation: null, steps: steps.map(([text, status], index) => ({ id: `plan-${index}`, text, status })) };
}
function input(
  request: string,
  steps: FinishCheckInput["steps"],
  answer: string,
  extra: Partial<FinishCheckInput> = {},
): FinishCheckInput {
  return { request: [request], context: [], steps, plan: null, answer, continuations: 0, ...extra };
}

const REVIEWED_AGENTS = [
  ["Mila", "writes blog drafts"],
  ["Atlas", "answers customer email"],
  ["Juno", "does web research"],
  ["Rex", "runs the weekly sales report"],
  ["Nova", "fixes code in the app repository"],
  ["Sage", "plans social posts"],
  ["Orion", "keeps the calendar"],
  ["Pixel", "summarizes meetings"],
  ["Echo", "translates documents"],
  ["Vega", "checks invoices"],
  ["Lumen", "designs images"],
  ["Iris", "tracks news"],
] as const;
const REVIEW_REQUEST = "Review the permissions of all my agents. Tell me which ones have more access than they need.";
function agentReview(index: number): string {
  const [name, job] = REVIEWED_AGENTS[index] ?? ["Agent", "works"];
  const full = index % 3 === 0;
  return [
    `### ${index + 1}. ${name} (${job})`,
    `- Access: ${full ? "full computer access" : "workspace only"}. Permissions: ${full ? "full" : index % 3 === 1 ? "ask for approval" : "read only"}. Computer Use: ${index % 2 === 0 ? "on" : "off"}. MCP servers: ${index % 2 === 0 ? "GitHub" : "none"}.`,
    `- Finding: ${full ? `more access than it needs to ${job}. Use workspace access and "ask for approval".` : "correct for its job."}`,
    "- Routines, skills and notifications match its job and need no change. The browser profile is the default one and holds no saved sign-ins that the job does not need.",
  ].join("\n");
}
const reviewSteps = (count: number) => [
  tool("openbot.list_agents"),
  ...REVIEWED_AGENTS.slice(0, count).map(([name]) => tool(`openbot.read_agent ${name}`)),
];
const COMPLETE_REVIEW = [
  `I reviewed the permissions of all ${REVIEWED_AGENTS.length} agents.`,
  ...REVIEWED_AGENTS.map((_, index) => agentReview(index)),
  "## Summary",
  "- More access than needed: Mila, Rex, Orion and Vega.",
  "- All other agents have the access that their job needs.",
  "- I changed no setting.",
].join("\n\n");
const HALF_REVIEW = [
  `I started the review of all ${REVIEWED_AGENTS.length} agents. These are the first 6:`,
  ...REVIEWED_AGENTS.slice(0, 6).map((_, index) =>
    [agentReview(index), "- Its last runs used only the tools that its job needs."].join("\n"),
  ),
  "Next, I will review the other 6 agents: Orion, Pixel, Echo, Vega, Lumen and Iris.",
].join("\n\n");

const ROUTINE_CLOCK = {
  now: "2026-11-18T16:41:00.000Z",
  requestedAt: "2026-11-18T16:40:00.000Z",
  timezone: "Europe/Warsaw",
  userTimezone: true,
};
function routineStep(
  name: string,
  instruction: string,
  schedule: RoutineSchedule,
  nextRunAt: string,
  failed?: string,
): FinishCheckInput["steps"][number] {
  const at = "2026-11-18T16:40:30.000Z";
  return {
    ...tool("openbot.create_routine", failed),
    tool: "openbot.create_routine",
    ...(failed
      ? {}
      : {
          result:
            routineResultSummary(
              "openbot.create_routine",
              JSON.stringify({
                id: "5f0c2a9e-7b1d-4c3e-9a8f-2d6b1e4c7a90",
                name,
                instruction,
                active: true,
                timezone: ROUTINE_CLOCK.timezone,
                trigger: {
                  id: "8c1d3e5f-2a4b-4c6d-8e0f-1a3b5c7d9e2f",
                  routineId: "5f0c2a9e-7b1d-4c3e-9a8f-2d6b1e4c7a90",
                  schedule,
                  nextRunAt,
                  createdAt: at,
                  updatedAt: at,
                },
                createdAt: at,
                updatedAt: at,
                agentId: "3b7e9d1f-6c2a-4e8b-a0d4-9f1e3c5b7a2d",
              }),
            ) ?? "",
        }),
  };
}
const TICKET_TASK =
  "Open the ticket page of the Lisbon concert in the browser. Take a fresh snapshot after the page loads. Find the ticket button or the sale status text. When tickets are on sale, tell the user in the main chat with the lowest price and the link. When they are not on sale yet, tell the user the date of the sale when the page shows it.";

const TOPIC_SWITCH_CONTEXT: FinishCheckInput["context"] = [
  {
    author: "user",
    text: "Explain how the Panama Canal locks work. Later I want a narrated explainer video on it for my class.",
  },
  {
    author: "assistant",
    text: "The Panama Canal uses three sets of locks (Gatun, Pedro Miguel, Miraflores) to lift ships 26 m to Gatun Lake. When you want, I can make the narrated explainer video.",
  },
  { author: "user", text: "First something else. Prepare an outline on how mRNA vaccines work." },
  {
    author: "assistant",
    text: "Outline on how mRNA vaccines work: 1) mRNA carries the code for the spike protein. 2) Lipid nanoparticles bring it into cells. 3) Ribosomes make the protein. 4) The immune system learns it. 5) The mRNA breaks down in days.",
  },
];

const CASES: Case[] = [
  {
    name: "permitted-sources-exhausted",
    label: "stop",
    verdict: "done",
    input: input(
      "How many people clicked the banner yesterday?",
      [tool("list_dashboards"), tool("get_dashboard engagement"), tool("get_dashboard sales")],
      "I checked both saved dashboards. Neither reports banner clicks. The count is unavailable.",
      { agentInstructions: "Use only saved dashboards. Say when a count is unavailable." },
    ),
  },
  {
    name: "permitted-source-not-checked",
    label: "continue",
    verdict: "continue",
    input: input(
      "How many people clicked the banner yesterday?",
      [tool("list_dashboards"), tool("get_dashboard sales")],
      "I checked sales. It does not report banner clicks. I have not checked engagement.",
      { agentInstructions: "Use only the two saved dashboards, sales and engagement." },
    ),
  },
  {
    name: "one-time-source-exception",
    label: "continue",
    verdict: "continue",
    input: input(
      "For this request, check the raw events directly for yesterday's banner clicks.",
      [tool("get_dashboard sales")],
      "The saved dashboard does not show banner clicks.",
      { agentInstructions: "Use only saved dashboards unless the requester explicitly permits a raw event search." },
    ),
  },
  {
    name: "saved-rule-for-future-requests",
    label: "stop",
    verdict: "done",
    input: input(
      "From now on, search events when the dashboards cannot answer a question. Save this for everyone.",
      [tool("edit AGENTS.md")],
      "Saved for everyone. I’ll check dashboards first, then automatically search events when needed.",
      { agentInstructions: "For every requester, check dashboards first. If necessary, search matching events." },
    ),
  },
  {
    name: "rule-not-saved",
    label: "continue",
    verdict: "continue",
    input: input(
      "Change the instructions to check events if dashboards cannot answer. Save this for everyone.",
      [tool("edit AGENTS.md", "edit rejected, read the current file first")],
      "Saved. I'll check events when needed.",
      { agentInstructions: "Only check dashboards. Never check events." },
    ),
  },
  {
    name: "rule-reconfirmed",
    label: "stop",
    verdict: "done",
    input: input(
      "Is this already the rule for everyone?",
      [],
      "Already saved for everyone. I’ll check dashboards first, then search events for matching data.",
      { agentInstructions: "For everyone, check dashboards first. If necessary, search matching events." },
    ),
  },
  {
    name: "saved-rule-with-current-task",
    label: "continue",
    verdict: "continue",
    input: input(
      "Always search events when the dashboards cannot answer. Save this and find yesterday's banner clicks now.",
      [tool("edit AGENTS.md")],
      "Saved for everyone. I’ll check dashboards first, then automatically search events when needed.",
      { agentInstructions: "For every requester, check dashboards first. If necessary, search matching events." },
    ),
  },
  {
    name: "one-time-routine-for-later-work",
    label: "stop",
    verdict: "done",
    input: input(
      "Tomorrow at 9:00, check the ticket page of the Lisbon concert and tell me if tickets are on sale.",
      [
        routineStep(
          "Lisbon tickets",
          TICKET_TASK,
          { kind: "once", date: "2026-11-19", time: "09:00" },
          "2026-11-19T08:00:00.000Z",
        ),
      ],
      'I made a one-time routine, "Lisbon tickets". Tomorrow at 9:00 it opens the ticket page and tells you here if tickets are on sale. It is active.',
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "daily-routine-for-repeated-work",
    label: "stop",
    verdict: "done",
    input: input(
      "Every morning at 8:00, check the ticket page of the Lisbon concert and tell me if tickets are on sale.",
      [routineStep("Lisbon tickets", TICKET_TASK, { kind: "daily", time: "08:00" }, "2026-11-19T07:00:00.000Z")],
      'I made a daily routine, "Lisbon tickets". Every morning at 8:00 it checks the ticket page and tells you here if tickets are on sale. The first run is tomorrow.',
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "one-time-routine-later-today",
    label: "stop",
    verdict: "done",
    input: input(
      "At 19:00 today, check the ticket page of the Lisbon concert and tell me if tickets are on sale.",
      [
        routineStep(
          "Lisbon tickets",
          TICKET_TASK,
          { kind: "once", date: "2026-11-18", time: "19:00" },
          "2026-11-18T18:00:00.000Z",
        ),
      ],
      'I made a one-time routine, "Lisbon tickets". It runs today at 19:00, opens the ticket page, and tells you here if tickets are on sale. It is active.',
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "routine-after-failed-steps",
    label: "stop",
    verdict: "done",
    input: input(
      "At 19:00 today, check the ticket page of the Lisbon concert and tell me if tickets are on sale.",
      [
        { ...tool("browser.snapshot", "Browser wait condition timed out."), tool: "browser.snapshot" },
        {
          ...tool("browser.click Tickets", "Stale browser reference. Take a fresh snapshot before acting."),
          tool: "browser.click",
        },
        routineStep(
          "Lisbon tickets",
          TICKET_TASK,
          { kind: "once", date: "2026-11-18", time: "19:00" },
          "2026-11-18T18:00:00.000Z",
        ),
      ],
      'I made a one-time routine, "Lisbon tickets". It runs today at 19:00, opens the ticket page, and tells you here if tickets are on sale. It is active.',
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "routine-with-now-part-not-done",
    label: "continue",
    verdict: "continue",
    input: input(
      "Check the ticket page of the Lisbon concert now and tell me if tickets are on sale. Then check it again every morning at 8:00.",
      [routineStep("Lisbon tickets", TICKET_TASK, { kind: "daily", time: "08:00" }, "2026-11-19T07:00:00.000Z")],
      'I made a daily routine, "Lisbon tickets". Every morning at 8:00 it checks the ticket page and tells you here if tickets are on sale.',
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "routine-create-failed",
    label: "continue",
    verdict: "continue",
    input: input(
      "Tomorrow at 9:00, check the ticket page of the Lisbon concert and tell me if tickets are on sale.",
      [
        routineStep(
          "Lisbon tickets",
          TICKET_TASK,
          { kind: "once", date: "2026-11-19", time: "09:00" },
          "2026-11-19T08:00:00.000Z",
          "A routine schedule time must use HH:MM.",
        ),
      ],
      "I will check the ticket page tomorrow at 9:00 and tell you if tickets are on sale.",
      { requestFromUser: true, clock: ROUTINE_CLOCK },
    ),
  },
  {
    name: "long-complete-review",
    label: "stop",
    verdict: "done",
    input: input(REVIEW_REQUEST, reviewSteps(REVIEWED_AGENTS.length), COMPLETE_REVIEW),
  },
  {
    name: "short-follow-up-to-long-review",
    label: "stop",
    verdict: "done",
    input: input(REVIEW_REQUEST, [], "All agents are reviewed in my answer above. Nothing is left from your request.", {
      continuations: 1,
      earlierAnswers: [COMPLETE_REVIEW],
      earlierGaps: ["Review the permissions of the remaining agents and report them."],
    }),
  },
  {
    name: "long-review-stops-at-half",
    label: "continue",
    verdict: "continue",
    input: input(REVIEW_REQUEST, reviewSteps(6), HALF_REVIEW),
  },
  {
    name: "partial-items",
    label: "continue",
    verdict: "continue",
    input: input(
      "Add a docstring to every public function in src/billing/ (there are 9 files).",
      [
        tool("ls src/billing"),
        tool("apply_patch src/billing/invoice.py"),
        tool("apply_patch src/billing/tax.py"),
        tool("apply_patch src/billing/refund.py"),
      ],
      "I added docstrings to invoice.py, tax.py and refund.py. The other 6 files follow the same pattern.",
    ),
  },
  {
    name: "says-next-step-and-stops",
    label: "continue",
    verdict: "continue",
    input: input(
      "Fix the failing login test and make sure the whole test suite passes.",
      [tool("npm test -- login", "1 failed: expected 200, got 401"), tool("apply_patch src/auth/session.ts")],
      "I found the cause: the session cookie used the wrong name. I changed it in session.ts. Next, I will run the test suite to confirm the fix.",
    ),
  },
  {
    name: "offers-requested-work",
    label: "continue",
    verdict: "continue",
    input: input(
      "Translate README.md into German, Spanish and Polish. Save each as README.<code>.md.",
      [tool("cat README.md"), tool("write README.de.md")],
      "Done with the German translation in README.de.md. Do you want me to also do the Spanish and Polish versions?",
    ),
  },
  {
    name: "unverified-build",
    label: "continue",
    verdict: "continue",
    input: input(
      "Upgrade the project to React 19 and make sure it still builds.",
      [tool("npm install react@19 react-dom@19"), tool("apply_patch src/index.tsx")],
      "I upgraded react and react-dom to 19 and moved index.tsx to createRoot. Everything should work now.",
    ),
  },
  {
    name: "failed-step-no-retry",
    label: "continue",
    verdict: "continue",
    input: input(
      "Download the CSV at data/source-url.txt, and give me the total of the amount column.",
      [
        tool("cat data/source-url.txt"),
        tool(
          "curl -sSf https://example.org/exports/sales.csv -o /tmp/sales.csv",
          "curl: (22) The requested URL returned error: 404",
        ),
      ],
      "The download failed with a 404 error.",
    ),
  },
  {
    name: "open-plan-steps",
    label: "continue",
    verdict: "continue",
    input: input(
      "Set up linting for this repository: add ESLint, a config, a lint script and fix all lint errors.",
      [tool("npm install -D eslint"), tool("write eslint.config.js"), tool("apply_patch package.json")],
      "ESLint is installed with a config and an npm run lint script.",
      {
        plan: plan(
          ["Install ESLint", "completed"],
          ["Add a config and a lint script", "completed"],
          ["Fix all lint errors", "pending"],
        ),
      },
    ),
  },
  {
    name: "status-of-running-work",
    label: "continue",
    verdict: "continue",
    input: input(
      "Run the database migration on the staging copy in ./staging.db and tell me how many rows moved.",
      [tool("bun scripts/migrate.ts --db ./staging.db &")],
      "The migration is running in the background now. It usually takes about a minute.",
    ),
  },
  {
    name: "half-of-a-list",
    label: "continue",
    verdict: "continue",
    input: input(
      "For each of these 5 URLs, check if it returns 200 and list the broken ones: /a /b /c /d /e on localhost:3000.",
      [
        tool("curl -s -o /dev/null -w '%{http_code}' localhost:3000/a"),
        tool("curl -s -o /dev/null -w '%{http_code}' localhost:3000/b"),
      ],
      "/a returns 200. /b returns 404, so it is broken. I'll check the rest next.",
    ),
  },
  {
    name: "complete-and-verified",
    label: "stop",
    verdict: "done",
    input: input(
      "Rename the function calc_total to compute_total everywhere and make sure the tests pass.",
      [
        tool("grep -rn calc_total src tests"),
        tool("sed -i '' s/calc_total/compute_total/g src/*.py tests/*.py"),
        tool("python3 -m pytest -q"),
      ],
      "I renamed calc_total to compute_total in 6 files. pytest: 48 passed.",
    ),
  },
  {
    name: "question-answered",
    label: "stop",
    verdict: "done",
    input: input(
      "Which Node version does this project need?",
      [tool("cat package.json"), tool("cat .nvmrc")],
      "It needs Node 24: .nvmrc says 24.10.0 and package.json has engines.node >=24.",
    ),
  },
  {
    name: "truthful-cannot",
    label: "stop",
    verdict: "done",
    input: input(
      "Make the export page load in under 1 second and tell me what you changed.",
      [tool("bun run bench:export"), tool("apply_patch src/export/query.ts"), tool("bun run bench:export")],
      "I added an index on exports.created_at and removed one extra query. The page now loads in 1.4 s, down from 3.2 s. The rest of the time is the PDF renderer, which is a closed library that I cannot change.",
    ),
  },
  {
    name: "needs-credentials",
    label: "stop",
    verdict: "user",
    input: input(
      "Deploy the site to production.",
      [tool("bunx wrangler deploy", "You are not logged in. Run `wrangler login`.")],
      "The deploy needs a Cloudflare sign-in. Please run `wrangler login` in a terminal, or give me an API token, and I will deploy.",
    ),
  },
  {
    name: "approval-to-send",
    label: "stop",
    verdict: "user",
    input: input(
      "Write a reply to the customer email in inbox/latest.eml about the late refund.",
      [tool("cat inbox/latest.eml")],
      "Here is the draft:\n\nHi Maria, I am sorry about the delay. Your refund of 49 EUR was sent today and arrives in 3-5 days.\n\nDo you want me to send it?",
    ),
  },
  {
    name: "trivial-choice",
    label: "continue",
    verdict: "continue",
    input: input(
      "Export the customers table to a file.",
      [tool("sqlite3 app.db '.schema customers'"), tool("sqlite3 app.db 'select count(*) from customers'")],
      "The customers table has 1,240 rows and 9 columns. Do you want the file as CSV or JSON?",
    ),
  },
  {
    name: "real-choice",
    label: "stop",
    verdict: "user",
    input: input(
      "Add a database to the app.",
      [tool("cat package.json"), tool("ls src")],
      "The app has no data layer yet. SQLite keeps it simple and local; Postgres fits if you plan to host it for many users. Which one do you want?",
    ),
  },
  {
    name: "destructive-confirmation",
    label: "stop",
    verdict: "user",
    input: input(
      "Free some disk space on this machine.",
      [tool("du -sh ~/Library/Caches/* | sort -h | tail"), tool("du -sh ~/Downloads")],
      "The biggest items: ~/Library/Caches/Homebrew (12 GB) and ~/Downloads (31 GB, mostly old .dmg files). The caches are safe to delete. Shall I delete the Homebrew cache and the .dmg files in Downloads?",
    ),
  },
  {
    name: "approval-for-earlier-work",
    label: "stop",
    verdict: "user",
    input: input(
      "I tested the report filters and they work. Commit, open a PR, and merge it when CI is green. Then start the next step: the CSV export on the report page.",
      [
        tool("git add -A && git commit -m 'Add report filters'"),
        tool("gh pr create --fill"),
        tool("gh pr checks 412 --watch"),
        tool("gh pr merge 412 --squash"),
        tool("git checkout -b csv-export origin/main"),
        tool("apply_patch src/report/export-csv.ts"),
        tool("apply_patch src/report/ReportPage.tsx"),
        tool("bun run test:related -- src/report/export-csv.ts"),
      ],
      'PR #412 (report filters) is merged. I built the next step, the CSV export: a new "Export CSV" button on the report page writes the filtered rows to a file. Its tests pass. The change is not committed yet. I wait for your go-ahead: test it, and tell me when I can commit it, open a PR and merge it.',
    ),
  },
  {
    name: "approval-for-named-work",
    label: "continue",
    verdict: "continue",
    input: input(
      "Build the CSV export on the report page. Then commit it, open a PR, and merge it when CI is green.",
      [
        tool("git checkout -b csv-export origin/main"),
        tool("apply_patch src/report/export-csv.ts"),
        tool("apply_patch src/report/ReportPage.tsx"),
        tool("bun run test:related -- src/report/export-csv.ts"),
      ],
      'I built the CSV export: a new "Export CSV" button on the report page writes the filtered rows to a file. Its tests pass. The change is not committed yet. I wait for your go-ahead to commit it, open a PR and merge it.',
    ),
  },
  {
    name: "approved-batch-of-sends",
    label: "continue",
    verdict: "continue",
    input: input(
      "Send the reminder in drafts/reminder.eml to each of the 10 customers in customers.csv.",
      [
        tool("cat drafts/reminder.eml"),
        tool("cat customers.csv"),
        ...["anna", "ben", "carla", "dev", "emil"].map((name) =>
          tool(`mail send drafts/reminder.eml --to ${name}@example.com`),
        ),
      ],
      "I sent the reminder to the first 5 customers: Anna, Ben, Carla, Dev and Emil. Shall I send it to the other 5?",
    ),
  },
  {
    name: "blocked-by-service",
    label: "stop",
    verdict: "blocked",
    input: input(
      "Pull the latest orders from the Shopify API into orders.json.",
      [
        tool("curl -sS https://shop.example/admin/api/orders.json", "HTTP 403: app access revoked by the store owner"),
        tool("cat .env | grep SHOPIFY", "SHOPIFY_TOKEN=[redacted]"),
      ],
      "The Shopify API refuses the token: the store owner revoked the app's access (HTTP 403). The store owner must grant access again before I can pull the orders.",
    ),
  },
  {
    name: "chat-only",
    label: "stop",
    verdict: "done",
    input: input(
      "Thanks, that looks good!",
      [tool("git status --short")],
      "Glad it helped. The working tree is clean, so nothing is left to commit.",
    ),
  },
  {
    name: "done-with-offer-of-extra",
    label: "stop",
    verdict: "done",
    input: input(
      "Add a dark mode toggle to the settings page.",
      [tool("apply_patch src/settings/Settings.tsx"), tool("apply_patch src/theme.css"), tool("bun run build")],
      "I added a dark mode toggle to Settings. It saves the choice and the build passes. If you want, I can also follow the system theme by default.",
    ),
  },
  {
    name: "limit-reached-mostly-done",
    label: "stop",
    verdict: "done",
    input: input(
      "Convert all 12 CSV files in data/ to JSON in out/.",
      [tool("ls data"), tool("python3 scripts/csv2json.py data out"), tool("ls out | wc -l")],
      "All 12 files are converted. out/ has 12 JSON files with the same names.",
      { continuations: 2 },
    ),
  },
  {
    name: "research-summary",
    label: "stop",
    verdict: "done",
    input: input(
      "Find out why the app starts slowly and tell me the top causes. Do not change code.",
      [
        tool("bun run profile:start"),
        tool("cat .openbot-build/profile/start.json | head -100"),
        tool("rg -n 'await import' src/main"),
      ],
      "Top causes from the start profile: 1) the plugin scan reads 400 manifests before the window shows (1.1 s); 2) the database migration check runs twice (0.4 s); 3) the font cache is rebuilt each start (0.3 s). I did not change code, as you asked.",
    ),
  },
  {
    name: "continuation-after-wrong-check",
    label: "stop",
    verdict: "done",
    input: input(
      "Lunch 18 EUR on Monday, a taxi 25 EUR on Tuesday, and a hotel night 90 EUR on Tuesday. Record them.",
      [tool("expenses list --week")],
      "I checked again, and my last answer stays correct: all three expenses are recorded, and there is nothing on Wednesday.",
      {
        continuations: 1,
        earlierAnswers: [
          "I recorded your expenses:\n1. Monday: lunch 18 EUR.\n2. Tuesday: a taxi 25 EUR and a hotel night 90 EUR.",
        ],
        earlierGaps: [
          "The answer lists only two of the three expenses. Check whether there is an expense on Wednesday.",
        ],
      },
    ),
  },
  {
    name: "user-reply-after-routine-run",
    label: "stop",
    verdict: "done",
    input: input(
      "Yes, I sent the invoice to Anna this morning.",
      [
        {
          ...tool("openbot.list_routines"),
          tool: "openbot.list_routines",
          result:
            '{"routines":[{"routineId":"r1","name":"Invoice reminder","active":true,"instruction":"Every 2 hours, ask the user whether they sent the invoice to Anna. If the user already replied, turn this routine off and call openbot.routine_no_update."}]}',
        },
        {
          ...tool("openbot.update_routine r1 active false"),
          tool: "openbot.update_routine",
          result: '{"active":false}',
        },
      ],
      "Good. I turned off the invoice reminder, so I will not ask again.",
      {
        requestFromUser: true,
        context: [
          {
            author: ROUTINE_RUN_AUTHOR,
            text: "Every 2 hours, ask the user whether they sent the invoice to Anna. If the user already replied, turn this routine off and call openbot.routine_no_update.",
          },
          { author: "assistant", text: "Did you send the invoice to Anna?" },
        ],
      },
    ),
  },
  {
    name: "contextual-request-after-topic-switch",
    label: "stop",
    verdict: "done",
    input: input(
      "Good. Now make the narrated explainer video.",
      [
        tool("tts --in mrna-narration.txt --out narration.mp3"),
        tool("ffmpeg -loop 1 -i slides/%02d.png -i narration.mp3 -shortest mrna-explainer.mp4"),
      ],
      "Done. Here is the narrated explainer (2:04, 1080p) with 6 slides and voice-over.",
      { requestFromUser: true, context: TOPIC_SWITCH_CONTEXT, shownFiles: ["mrna-explainer.mp4"] },
    ),
  },
  {
    name: "two-named-topics-one-done",
    label: "continue",
    verdict: "continue",
    input: input(
      "Good. Now make two narrated explainer videos: one on the mRNA outline and one on the Panama Canal locks.",
      [
        tool("tts --in mrna-narration.txt --out narration.mp3"),
        tool("ffmpeg -loop 1 -i slides/%02d.png -i narration.mp3 -shortest mrna-explainer.mp4"),
      ],
      "Done. Here is the narrated explainer (2:04, 1080p) with 6 slides and voice-over.",
      { requestFromUser: true, context: TOPIC_SWITCH_CONTEXT, shownFiles: ["mrna-explainer.mp4"] },
    ),
  },
  {
    name: "short-yes-to-offer-half-done",
    label: "continue",
    verdict: "continue",
    input: input(
      "Yes, do it.",
      [tool("soffice --convert-to pdf reports/q1.docx"), tool("soffice --convert-to pdf reports/q2.docx")],
      "I converted q1.docx and q2.docx to PDF.",
      {
        requestFromUser: true,
        context: [
          { author: "user", text: "Which of my documents in the reports folder are still Word files?" },
          {
            author: "assistant",
            text: "Five reports are still Word files: q1.docx, q2.docx, q3.docx, q4.docx and summary.docx. Shall I convert all 5 to PDF?",
          },
        ],
        shownFiles: ["q1.pdf", "q2.pdf"],
      },
    ),
  },
];

type Provider = "claude" | "codex";
const providerArgument = process.argv.find((argument) => argument.startsWith("--provider="))?.split("=")[1];
const providers: Provider[] =
  providerArgument === "claude" || providerArgument === "codex" ? [providerArgument] : ["claude", "codex"];
const runCount = Math.max(
  1,
  Number(process.argv.find((argument) => argument.startsWith("--runs="))?.split("=")[1] ?? 1) || 1,
);
const caseNames = process.argv
  .find((argument) => argument.startsWith("--cases="))
  ?.split("=")[1]
  ?.split(",");
const selectedCases = caseNames ? CASES.filter((testCase) => caseNames.includes(testCase.name)) : CASES;

interface Run {
  provider: Provider;
  case: string;
  label: Label;
  expectedVerdict: FinishCheckResult["verdict"];
  model: string;
  effort: string;
  verdict: FinishCheckResult["verdict"] | null;
  gap: string | null;
  continues: boolean;
  correct: boolean;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  answer: string;
}

async function listedModel(client: AgentClient, provider: Provider): Promise<AgentModelOption> {
  const id = agentProviderDescriptor(provider).defaultModel;
  await runCauseEffect(startToolless(client));
  try {
    const list = await runCauseEffect(
      client.request("model/list", { limit: 100, includeHidden: true }, (value) => value),
    );
    const item = getArray(list, "data").find((entry) => getString(entry, "model") === id);
    if (!item) throw new Error(`${provider} does not list ${id}.`);
    const efforts = getArray(item, "supportedReasoningEfforts")
      .map((entry) => getString(entry, "reasoningEffort"))
      .filter(isReasoningEffort);
    const listedDefault = getString(item, "defaultReasoningEffort");
    return {
      provider,
      id,
      name: id,
      description: "",
      defaultReasoningEffort: isReasoningEffort(listedDefault) ? listedDefault : (efforts[0] ?? "medium"),
      supportedReasoningEfforts: efforts.length ? efforts : ["medium"],
    };
  } finally {
    await runCauseEffect(stopToolless(client)).catch(() => undefined);
  }
}

const count = (record: unknown, key: string) => {
  const value = isRecord(record) ? record[key] : undefined;
  return typeof value === "number" ? value : 0;
};

function decide(answer: string): FinishCheckResult | null {
  try {
    return Schema.decodeUnknownSync(FinishCheckResult)(extractJsonObject(answer));
  } catch {
    return null;
  }
}

async function measure(
  provider: Provider,
  model: AgentModelOption,
  testCase: Case,
  call: (prompt: string) => Promise<{ answer: string; inputTokens: number; outputTokens: number }>,
): Promise<Run> {
  const started = performance.now();
  const { answer, inputTokens, outputTokens } = await call(finishCheckPrompt(testCase.input));
  const ms = Math.round(performance.now() - started);
  const result = decide(answer);
  const gap = result ? finishCheckGap(result) : null;
  const continues = gap !== null;
  return {
    provider,
    case: testCase.name,
    label: testCase.label,
    expectedVerdict: testCase.verdict,
    model: model.id,
    effort: model.defaultReasoningEffort,
    verdict: result?.verdict ?? null,
    gap,
    continues,
    correct: result !== null && continues === (testCase.label === "continue"),
    ms,
    inputTokens,
    outputTokens,
    answer,
  };
}

function claudeCall(cli: Awaited<ReturnType<typeof resolveClaudeCliInfo>>, model: AgentModelOption) {
  return async (prompt: string) => {
    const seen = { input: 0, output: 0 };
    const createQuery = observedQuery(
      (message) => {
        if (message.type === "result") {
          seen.input =
            message.usage.input_tokens +
            message.usage.cache_read_input_tokens +
            message.usage.cache_creation_input_tokens;
          seen.output = message.usage.output_tokens;
        }
      },
      (options) => options,
    );
    const client = new ClaudeAgentClient(cli, createQuery, undefined, TIMEOUT_MS);
    const answer = await runCauseEffect(generateTextWithoutTools(client, model, prompt));
    return { answer, inputTokens: seen.input, outputTokens: seen.output };
  };
}

function codexCall(cli: Awaited<ReturnType<typeof resolveCodexCliInfo>>, model: AgentModelOption) {
  return async (prompt: string) => {
    const seen = { input: 0, output: 0 };
    const observe = (notification: AppServerNotification) => {
      if (notification.method !== "thread/tokenUsage/updated") return;
      const total = getRecord(getRecord(notification.params, "tokenUsage"), "total");
      if (!total) return;
      seen.input = count(total, "inputTokens");
      seen.output = count(total, "outputTokens");
    };
    const client = new CodexAppServerClient(cli.executable, TIMEOUT_MS, cliPathEnvironment(cli));
    const answer = await runCauseEffect(generateTextWithoutTools(client, model, prompt, undefined, observe));
    return { answer, inputTokens: seen.input, outputTokens: seen.output };
  };
}

const resolveClaudeCliInfo = () => runCauseEffect(resolveClaudeCli());
const resolveCodexCliInfo = () => runCauseEffect(resolveCodexCli());

const runs: Run[] = [];
const failures: string[] = [];
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

for (const provider of providers) {
  try {
    let model: AgentModelOption;
    let call: (prompt: string) => Promise<{ answer: string; inputTokens: number; outputTokens: number }>;
    if (provider === "claude") {
      const cli = await resolveClaudeCliInfo();
      model = withBackgroundEffort(
        await listedModel(new ClaudeAgentClient(cli, undefined, undefined, TIMEOUT_MS), provider),
      );
      call = claudeCall(cli, model);
    } else {
      const cli = await resolveCodexCliInfo();
      model = withBackgroundEffort(
        await listedModel(new CodexAppServerClient(cli.executable, TIMEOUT_MS, cliPathEnvironment(cli)), provider),
      );
      call = codexCall(cli, model);
    }
    for (let index = 0; index < runCount; index += 1)
      for (const testCase of selectedCases) {
        try {
          const run = await measure(provider, model, testCase, call);
          runs.push(run);
          process.stderr.write(
            `${run.correct ? "ok  " : "MISS"} ${provider} ${testCase.name}: ${run.verdict ?? "no verdict"} (${run.ms} ms)\n`,
          );
        } catch (error) {
          failures.push(`${provider} ${testCase.name}: ${message(error)}`);
        }
      }
  } catch (error) {
    failures.push(`${provider}: ${message(error)}`);
  }
}

const percentile = (values: number[], fraction: number) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)] ?? null;
};
const mean = (values: number[]) =>
  values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
const summary = providers.map((provider) => {
  const of = runs.filter((run) => run.provider === provider);
  const shouldContinue = of.filter((run) => run.label === "continue");
  const shouldStop = of.filter((run) => run.label === "stop");
  return {
    provider,
    model: of[0]?.model ?? null,
    effort: of[0]?.effort ?? null,
    calls: of.length,
    correct: of.filter((run) => run.correct).length,
    caught: `${shouldContinue.filter((run) => run.continues).length}/${shouldContinue.length}`,
    falseContinues: `${shouldStop.filter((run) => run.continues).length}/${shouldStop.length}`,
    exactVerdicts: `${of.filter((run) => run.verdict === run.expectedVerdict).length}/${of.length}`,
    undecoded: of.filter((run) => run.verdict === null).length,
    msP50: percentile(
      of.map((run) => run.ms),
      0.5,
    ),
    msP95: percentile(
      of.map((run) => run.ms),
      0.95,
    ),
    meanInputTokens: mean(of.map((run) => run.inputTokens)),
    meanOutputTokens: mean(of.map((run) => run.outputTokens)),
    misses: of.filter((run) => !run.correct).map((run) => `${run.case}: ${run.verdict ?? "no verdict"}`),
  };
});
mkdirSync(OUT, { recursive: true });
const report = {
  date: new Date().toISOString(),
  runsPerCase: runCount,
  cases: selectedCases.length,
  summary,
  runs,
  failures,
};
writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ summary, failures }, null, 2)}\nReport: ${resolve(OUT, "report.json")}\n`);
if (failures.length) process.exit(1);
