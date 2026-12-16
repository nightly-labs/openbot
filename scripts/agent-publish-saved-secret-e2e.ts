import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AgentSummary, AgentTemplateSkill } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { redactText, replaceSecretValueGroup } from "@openbot/logging";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { AgentTemplateService } from "../src/main/agent-template-service";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-publish-saved-secret-e2e");
const SKILL_NAME = "Trip planner";
const PROSE = "Use the file path that the user gives. Leave at 9:45 and drive 125 km.";

const agent: AgentSummary = {
  id: "agent-1",
  name: "Planner",
  title: "",
  description: "Plan trips for the user.",
  notifications: false,
  provider: "antigravity",
  model: "gemini-3-pro",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: OUT,
  preview: "",
  updatedAt: null,
  avatarSeed: "agent-1",
  avatarHue: null,
  avatarUrl: null,
};

const unused = (): never => {
  throw new Error("This e2e does not use this operation.");
};

let uploads = 0;
let skillMarkdown = "";

const service = new AgentTemplateService(
  {
    requestAuthorized: () => {
      uploads += 1;
      return Effect.die(new Error("upload reached"));
    },
    downloadAuthorized: unused,
    resolveApiUrl: () => "https://openbot.example/",
  },
  {
    listAgents: () => [agent],
    listRoutines: () => [],
    resolveAvatar: () => null,
    createAgentProfile: unused,
    setAvatar: unused,
    createRoutine: unused,
    deleteAgent: unused,
  },
  {
    listTemplateSkills: () =>
      Effect.succeed<AgentTemplateSkill[]>([
        { kind: "embedded", slug: "trip-planner", name: SKILL_NAME, markdown: skillMarkdown },
      ]),
    installVersion: unused,
    library: unused,
    installLocal: unused,
  },
);

async function publishError(markdown: string): Promise<{ message: string; uploads: number }> {
  skillMarkdown = `---\nname: ${SKILL_NAME}\ndescription: Plans trips.\n---\n\n${markdown}\n`;
  uploads = 0;
  try {
    await runCauseEffect(service.publish({ agentId: agent.id, card: null }));
  } catch (error) {
    return { message: error instanceof Error ? error.message : String(error), uploads };
  }
  return { message: "", uploads };
}

replaceSecretValueGroup("vault", [{ values: ["path", "5"], allowShort: true }]);

const savedValueOnly = await publishError(PROSE);
const withEmail = await publishError(`${PROSE} Send the plan to ops@example.com.`);
const withLabel = await publishError(`${PROSE} password: path`);
replaceSecretValueGroup("vault", []);
const noSavedValues = await publishError(PROSE);

const savedValueMessage = sourceText("error.marketplace.savedSecretInSkill", { name: SKILL_NAME });
const generalMessage = sourceText("error.marketplace.secretInSkill", { name: SKILL_NAME });

replaceSecretValueGroup("vault", [{ values: ["path", "5"], allowShort: true }]);
const hostMessage = redactText(savedValueOnly.message);
replaceSecretValueGroup("vault", []);

assert.equal(savedValueOnly.message, savedValueMessage);
assert.equal(savedValueOnly.uploads, 0);
assert.equal(hostMessage, savedValueMessage);
assert.equal(withEmail.message, generalMessage);
assert.equal(withEmail.uploads, 0);
assert.equal(withLabel.message, generalMessage);
assert.equal(withLabel.uploads, 0);
assert.equal(noSavedValues.message, "upload reached");
assert.equal(noSavedValues.uploads, 1);

await mkdir(OUT, { recursive: true });
await writeFile(
  resolve(OUT, "report.json"),
  `${JSON.stringify({ savedValueOnly, hostMessage, withEmail, withLabel, noSavedValues }, null, 2)}\n`,
);
process.stdout.write(`agent publish saved secret e2e passed: ${resolve(OUT, "report.json")}\n`);
