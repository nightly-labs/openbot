import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  AgentSummary,
  InstallMarketplaceAgentInput,
  InstallMarketplaceAgentResult,
  MarketplaceAgentDetail,
} from "@openbot/contracts/ipc";
import { Effect, Exit, Schema } from "effect";
import { type AgentMarketplaceFailure, AgentMarketplaceService } from "../src/main/agent-marketplace-service";
import { CentralAuthOperationError } from "../src/main/central-auth-effects";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { SkillMarketplaceFailure } from "../src/main/skill-marketplace-service";

type AgentMarketplaceDependencies = ConstructorParameters<typeof AgentMarketplaceService>;
type AgentStore = AgentMarketplaceDependencies[1];
type SkillStore = AgentMarketplaceDependencies[2];
type RoutineInput = Parameters<AgentStore["createRoutine"]>[0];

interface ScenarioOptions {
  receiptDefect?: boolean;
  receiptInterrupt?: boolean;
  receiptFailure?: boolean;
  skillFailure?: boolean;
  update?: boolean;
  modifiedSkills?: boolean;
  keptRoutine?: boolean;
  renamedRoutine?: boolean;
  listingPicture?: boolean;
  receiptAttempts?: number;
}

type AgentProfile = Pick<AgentSummary, "name" | "title" | "description" | "avatarSeed" | "avatarHue" | "avatarUrl">;

interface ScenarioState {
  service: AgentMarketplaceService;
  result: Exit.Exit<InstallMarketplaceAgentResult, AgentMarketplaceFailure>;
  agents: Map<string, AgentSummary>;
  routines: Map<string, RoutineInput>;
  skillInstalls: string[];
  skillUninstalls: string[];
  receipts: string[];
  pictureDownloads: string[];
}

interface CaseReport {
  name: string;
  status: "pass" | "fail";
  receiptAttempts: number;
  receipts: number;
  agents: number;
  routines: number;
  reason?: string;
}

const decodeReceipt = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ receiptId: Schema.String })));

function failureReason(error: unknown, phase: string): string {
  if (error instanceof assert.AssertionError) return `Assertion failed during ${phase}.`;
  return `An operation failed during ${phase}.`;
}

const detail: MarketplaceAgentDetail = {
  id: "receipt-listing",
  versionId: "receipt-listing-version-2",
  name: "Receipt Agent",
  title: "Receipt tester",
  description: "Test install receipts.",
  creatorName: "Test Author",
  version: 2,
  installs: 0,
  featured: false,
  avatarSeed: "receipt-agent",
  avatarHue: null,
  avatarUrl: null,
  skillCount: 1,
  routineCount: 1,
  activeRoutineCount: 1,
  updatedAt: "2026-10-17T00:00:00.000Z",
  skills: [
    {
      skillId: "receipt-skill",
      versionId: "receipt-skill-version-1",
      slug: "receipt-skill",
      name: "Skill",
      version: 1,
    },
  ],
  routines: [
    {
      name: "Daily check",
      instruction: "Check the receipts.",
      active: true,
      schedule: { kind: "interval", amount: 1, unit: "days", anchorAt: "2026-10-17T00:00:00.000Z" },
    },
  ],
};
const pausedDetail: MarketplaceAgentDetail = {
  ...detail,
  activeRoutineCount: 0,
  routines: detail.routines.map((routine) => ({ ...routine, active: false })),
};
const listingProfile: AgentProfile = {
  name: detail.name,
  title: detail.title,
  description: detail.description,
  avatarSeed: detail.avatarSeed,
  avatarHue: detail.avatarHue,
  avatarUrl: null,
};
const customProfile: AgentProfile = {
  name: "My agent",
  title: "My role",
  description: "My own instructions.",
  avatarSeed: "my-face",
  avatarHue: 215,
  avatarUrl: "openbot-avatar://receipt-old-agent?v=custom",
};
const LISTING_PICTURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const LISTING_PICTURE_URL = "openbot-avatar://listing-picture";
const timezone = "UTC";
const DROPPED_SKILL_ID = "receipt-dropped-skill";
const report: { status: "running" | "pass" | "fail"; cases: CaseReport[] } = { status: "running", cases: [] };

function summary(id: string, workspace: string, values: Partial<AgentSummary>): AgentSummary {
  return {
    id,
    name: "Old name",
    title: "",
    description: "",
    notifications: false,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: workspace,
    preview: "",
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
    ...values,
  };
}

function assertSaved(
  state: Pick<ScenarioState, "agents" | "routines">,
  agentId: string,
  profile: AgentProfile = listingProfile,
): AgentSummary {
  const agent = state.agents.get(agentId);
  assert.ok(agent);
  const { name, title, description, avatarSeed, avatarHue, avatarUrl } = agent;
  assert.deepEqual({ name, title, description, avatarSeed, avatarHue, avatarUrl }, profile);
  const source = agent.marketplaceSource;
  assert.ok(source);
  assert.equal(source.listingId, detail.id);
  assert.equal(source.versionId, detail.versionId);
  assert.equal(source.version, detail.version);
  assert.deepEqual(source.skillIds, [detail.skills[0]?.skillId]);
  assert.equal(source.routineIds.length, detail.routines.length);
  for (const routineId of source.routineIds) {
    const routine = state.routines.get(routineId);
    assert.ok(routine);
    assert.equal(routine.agentId, agentId);
    assert.equal(routine.name, detail.routines[0]?.name);
    assert.equal(routine.timezone, timezone);
  }
  return agent;
}

async function scenario(
  name: string,
  options: ScenarioOptions,
  check: (state: ScenarioState, input: InstallMarketplaceAgentInput) => Promise<void>,
): Promise<void> {
  const workspace = await mkdtemp(join(tmpdir(), "openbot-agent-receipt-"));
  const agents = new Map<string, AgentSummary>();
  const routines = new Map<string, RoutineInput>();
  const editedRoutineIds = new Set<string>();
  const skillInstalls: string[] = [];
  const skillUninstalls: string[] = [];
  const receipts: string[] = [];
  const pictureDownloads: string[] = [];
  const installProfile = options.listingPicture
    ? { ...listingProfile, avatarUrl: LISTING_PICTURE_URL }
    : listingProfile;
  let phase = "service setup";
  let receiptAttempts = 0;
  const listing = options.keptRoutine
    ? pausedDetail
    : options.listingPicture
      ? { ...detail, avatarUrl: `/v1/marketplace/agents/${detail.id}/avatar?v=${detail.versionId}` }
      : detail;
  class ReceiptAuth extends CentralAuthManager {
    override readonly downloadAuthorized: CentralAuthManager["downloadAuthorized"] = (path) => {
      pictureDownloads.push(path);
      return Effect.succeed(LISTING_PICTURE);
    };
    override requestAuthorized<T>(
      path: string,
      init: RequestInit,
      decode: (value: unknown) => T,
    ): Effect.Effect<T, CentralAuthOperationError> {
      return Effect.gen(function* () {
        if (init.method === "GET") {
          assert.equal(path, `/v1/marketplace/agents/${detail.id}/listing`);
          return decode(listing);
        }
        assert.equal(init.method, "POST");
        assert.equal(path, `/v1/marketplace/agents/${detail.id}/install`);
        receiptAttempts += 1;
        assert.ok(typeof init.body === "string", "Receipt body must be a string.");
        const { receiptId } = decodeReceipt(init.body);
        const saved = [...agents.values()].filter((agent) => agent.marketplaceSource?.listingId === detail.id);
        assert.equal(saved.length, 1);
        assertSaved({ agents, routines }, saved[0]?.id ?? "", installProfile);
        if (options.receiptDefect) return yield* Effect.die(new Error("Test receipt defect."));
        if (options.receiptInterrupt) return yield* Effect.interrupt;
        receipts.push(receiptId);
        if (options.receiptFailure) return yield* Effect.fail(new CentralAuthOperationError({ cause: "test-receipt" }));
        return decode({ installed: true });
      });
    }
  }
  const agentStore: AgentStore = {
    listAgents: () => [...agents.values()],
    listRoutines: (agentId) =>
      [...routines]
        .filter(([, routine]) => routine.agentId === agentId)
        .map(([id, { name, instruction, active, schedule }]) => ({
          id,
          name,
          instruction,
          active,
          trigger: { schedule },
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: editedRoutineIds.has(id) ? "2026-10-02T00:00:00.000Z" : "2026-10-01T00:00:00.000Z",
        })),
    resolveAvatar: () => null,
    createAgentProfile: (profile) =>
      Effect.sync(() => {
        const agent = summary(randomUUID(), workspace, profile);
        agents.set(agent.id, agent);
        return agent;
      }),
    setAvatar: (agentId, image) =>
      Effect.sync(() => {
        if (image) assert.equal(image.mimeType, "image/png");
        const agent = agents.get(agentId);
        assert.ok(agent);
        const next = { ...agent, avatarUrl: image ? LISTING_PICTURE_URL : null };
        agents.set(agentId, next);
        return next;
      }),
    createRoutine: (routine) => {
      const id = randomUUID();
      routines.set(id, routine);
      return { id };
    },
    deleteRoutine: ({ routineId }) => Effect.sync(() => void routines.delete(routineId)),
    setMarketplaceSource: (agentId, source) => {
      const agent = agents.get(agentId);
      assert.ok(agent);
      const next = { ...agent, marketplaceSource: source };
      agents.set(agentId, next);
      return next;
    },
    deleteAgent: (agentId) =>
      Effect.sync(() => {
        agents.delete(agentId);
        for (const [id, routine] of routines) if (routine.agentId === agentId) routines.delete(id);
      }),
  };
  const changed = (skillId: string) => ({
    skillId,
    slug: skillId,
    name: skillId,
    installedVersion: 1,
    availableVersion: 2,
    state: "modified" as const,
  });
  const skillStore: SkillStore = {
    listInstalled: () =>
      Effect.succeed(
        options.modifiedSkills ? [changed(detail.skills[0]?.skillId ?? ""), changed(DROPPED_SKILL_ID)] : [],
      ),
    listPublishable: () => Effect.succeed([]),
    installVersion: ({ skillId, versionId }) =>
      options.skillFailure
        ? Effect.fail(new SkillMarketplaceFailure({ cause: "test-skill" }))
        : Effect.sync(() => void skillInstalls.push(`${skillId}@${versionId}`)),
    uninstall: ({ skillId }) => Effect.sync(() => void skillUninstalls.push(skillId)),
  };
  try {
    const auth = new ReceiptAuth({
      apiUrl: "https://example.invalid",
      storagePath: join(workspace, "auth.json"),
      canPersist: () => false,
      encrypt: (value) => Buffer.from(value),
      decrypt: (value) => value.toString("utf8"),
    });
    const service = new AgentMarketplaceService(auth, agentStore, skillStore);
    const input: InstallMarketplaceAgentInput = { listingId: detail.id, timezone, receiptId: randomUUID() };
    if (options.update) {
      const oldRoutineId = randomUUID();
      const old = summary("receipt-old-agent", workspace, {
        ...customProfile,
        marketplaceSource: {
          listingId: detail.id,
          versionId: "receipt-listing-version-1",
          version: 1,
          skillIds: options.modifiedSkills ? [DROPPED_SKILL_ID] : [],
          routineIds: [oldRoutineId],
        },
      });
      agents.set(old.id, old);
      routines.set(oldRoutineId, {
        agentId: old.id,
        name: options.keptRoutine
          ? (detail.routines[0]?.name ?? "")
          : options.renamedRoutine
            ? "My check"
            : "Old routine",
        instruction: "Run the old routine.",
        active: true,
        timezone: options.keptRoutine ? "Europe/Warsaw" : timezone,
        schedule: { kind: "interval", amount: 1, unit: "hours", anchorAt: "2026-10-01T00:00:00.000Z" },
      });
      if (options.renamedRoutine) editedRoutineIds.add(oldRoutineId);
      input.agentId = old.id;
    }
    phase = "install";
    const result = await Effect.runPromiseExit(service.install(input));
    const state: ScenarioState = {
      service,
      result,
      agents,
      routines,
      skillInstalls,
      skillUninstalls,
      receipts,
      pictureDownloads,
    };
    phase = "case checks";
    await check(state, input);
    phase = "receipt attempt count check";
    assert.equal(receiptAttempts, options.receiptAttempts ?? 1);
    report.cases.push({
      name,
      status: "pass",
      receiptAttempts,
      receipts: receipts.length,
      agents: agents.size,
      routines: routines.size,
    });
  } catch (error) {
    const reason = failureReason(error, phase);
    report.cases.push({
      name,
      status: "fail",
      reason,
      receiptAttempts,
      receipts: receipts.length,
      agents: agents.size,
      routines: routines.size,
    });
    process.stderr.write(`FAIL: ${name}: ${reason}\n`);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

function addedAgent(state: ScenarioState, input: InstallMarketplaceAgentInput): AgentSummary {
  assert.ok(Exit.isSuccess(state.result));
  const agent = assertSaved(state, state.result.value.agent.id);
  assert.deepEqual(state.result.value.agent, agent);
  assert.equal(state.agents.size, 1);
  assert.equal(state.routines.size, detail.routines.length);
  assert.deepEqual(state.skillInstalls, [`${detail.skills[0]?.skillId}@${detail.skills[0]?.versionId}`]);
  assert.deepEqual(state.receipts, [input.receiptId]);
  return agent;
}

function keptAfterReceiptError(state: ScenarioState): void {
  assert.ok(Exit.isFailure(state.result));
  assert.equal(state.agents.size, 1);
  const [agent] = state.agents.values();
  assertSaved(state, agent?.id ?? "");
  assert.deepEqual(state.receipts, []);
}

await scenario("successful receipt", {}, async (state, input) => {
  addedAgent(state, input);
});
await scenario("failed receipt after commit", { receiptFailure: true }, async (state, input) => {
  const agent = addedAgent(state, input);
  const again = await Effect.runPromise(
    state.service.install({ ...input, agentId: agent.id, receiptId: randomUUID() }),
  );
  assert.deepEqual(again.agent, agent);
  assert.equal(state.agents.size, 1);
  assert.deepEqual(state.receipts, [input.receiptId]);
});
await scenario("skill install failure", { skillFailure: true, receiptAttempts: 0 }, async (state) => {
  assert.ok(Exit.isFailure(state.result));
  assert.ok(!Exit.hasDies(state.result) && !Exit.hasInterrupts(state.result));
  assert.equal(state.agents.size, 0);
  assert.equal(state.routines.size, 0);
  assert.deepEqual(state.receipts, []);
});
await scenario("update sends no receipt", { update: true, receiptAttempts: 0 }, async (state, input) => {
  assert.ok(Exit.isSuccess(state.result));
  assert.equal(state.result.value.agent.id, input.agentId);
  assertSaved(state, input.agentId ?? "", customProfile);
  assert.equal(state.agents.size, 1);
  assert.equal(state.routines.size, detail.routines.length);
  assert.deepEqual(state.receipts, []);
});
await scenario(
  "update keeps changed skills",
  { update: true, modifiedSkills: true, receiptAttempts: 0 },
  async (state, input) => {
    assert.ok(Exit.isSuccess(state.result));
    const agent = assertSaved(state, input.agentId ?? "", customProfile);
    assert.equal(agent.marketplaceSource?.versionId, detail.versionId);
    assert.deepEqual(state.skillInstalls, []);
    assert.deepEqual(state.skillUninstalls, []);
  },
);
await scenario(
  "update keeps an enabled routine",
  { update: true, keptRoutine: true, receiptAttempts: 0 },
  async (state, input) => {
    assert.ok(Exit.isSuccess(state.result));
    const source = state.agents.get(input.agentId ?? "")?.marketplaceSource;
    assert.equal(source?.versionId, detail.versionId);
    assert.equal(source?.routineIds.length, 1);
    assert.equal(state.routines.size, 1);
    const kept = state.routines.get(source?.routineIds[0] ?? "");
    assert.ok(kept);
    assert.equal(kept.active, true);
    assert.equal(kept.instruction, "Run the old routine.");
    assert.equal(kept.timezone, "Europe/Warsaw");
    assert.deepEqual(kept.schedule, {
      kind: "interval",
      amount: 1,
      unit: "hours",
      anchorAt: "2026-10-01T00:00:00.000Z",
    });
  },
);
await scenario(
  "update keeps a renamed routine",
  { update: true, renamedRoutine: true, receiptAttempts: 0 },
  async (state, input) => {
    assert.ok(Exit.isSuccess(state.result));
    assertSaved(state, input.agentId ?? "", customProfile);
    assert.equal(state.routines.size, 2);
    assert.ok([...state.routines.values()].some((routine) => routine.name === "My check" && routine.active));
  },
);
await scenario(
  "update keeps the user's name, role and picture",
  { update: true, listingPicture: true, receiptAttempts: 0 },
  async (state, input) => {
    assert.ok(Exit.isSuccess(state.result));
    const agent = assertSaved(state, input.agentId ?? "", customProfile);
    assert.equal(agent.marketplaceSource?.versionId, detail.versionId);
    assert.deepEqual(state.pictureDownloads, []);
  },
);
await scenario("install uses the listing picture", { listingPicture: true }, async (state, input) => {
  assert.ok(Exit.isSuccess(state.result));
  assertSaved(state, state.result.value.agent.id, { ...listingProfile, avatarUrl: LISTING_PICTURE_URL });
  assert.equal(state.pictureDownloads.length, 1);
  assert.deepEqual(state.receipts, [input.receiptId]);
});
await scenario("receipt defect", { receiptDefect: true }, async (state) => {
  assert.ok(Exit.hasDies(state.result));
  keptAfterReceiptError(state);
});
await scenario("receipt interruption", { receiptInterrupt: true }, async (state) => {
  assert.ok(Exit.hasInterrupts(state.result));
  keptAfterReceiptError(state);
});

report.status = report.cases.every((item) => item.status === "pass") ? "pass" : "fail";
await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/agent-install-receipt-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
process.exitCode = report.status === "pass" ? 0 : 1;
