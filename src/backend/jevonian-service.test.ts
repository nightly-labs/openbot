import { describe, expect, test } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import { JEVONIAN_DECISION_PRESETS } from "@openbot/contracts/jevonian";
import { JevonianService, maskKey } from "./jevonian-service";

function createTestService() {
  const db = new DatabaseSync(":memory:");
  return new JevonianService({
    database: { connection: db },
    listAvailableModels: () => [
      { provider: "opencode", model: "opencode/big-pickle", defaultEffort: "medium" },
      { provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", defaultEffort: "low" },
    ],
    resolveAgentName: (id) => `Agent-${id}`,
    resolveAgentCurrentModel: () => ({ provider: "opencode", model: "opencode/big-pickle", effort: "medium" }),
    skipExternalProbes: true,
  });
}

describe("JevonianService", () => {
  test("routes by time-period window, per-agent task+effort, and workload", async () => {
    const service = createTestService();
    const state = await service.getStateSnapshot();

    await service.updateConfig({
      config: {
        ...state.config,
        timezone: "Asia/Bangkok",
        precedence: "schedule_first",
        decision: {
          ...state.config.decision,
          provider: "other",
          channel: "local-heuristic",
          model: JEVONIAN_DECISION_PRESETS.other.defaultModel,
        },
        scheduleWindows: [
          {
            id: "morning",
            label: "Morning 06:00-12:00",
            start: "06:00",
            end: "12:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "low",
            speed: "fast",
            decisionProviderOverride: "other",
            taskOverrides: {
              execute: {
                enabled: true,
                provider: "opencode",
                model: "opencode/deepseek-v4.1-flash-free",
                reasoningEffort: "high",
              },
            },
          },
          {
            id: "afternoon",
            label: "Afternoon 12:00-18:00",
            start: "12:00",
            end: "18:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/deepseek-v4.1-flash-free",
            reasoningEffort: "high",
            speed: "ultrafast",
            daysOfWeek: [5], // Friday only (2026-12-04 is Friday)
          },
          {
            id: "night",
            label: "Night 18:00-06:00",
            start: "18:00",
            end: "06:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "minimal",
            speed: "standard",
          },
        ],
      },
    });

    await service.updateAgentConfig({
      agentId: "a1",
      config: {
        agentId: "a1",
        mode: "custom",
        defaultTarget: null,
        decisionProviderOverride: "inherit",
        decisionChannelOverride: null,
        decisionModelOverride: null,
        decisionBaseUrlOverride: null,
        decisionProtocolOverride: null,
        hasDecisionApiKeyOverride: false,
        decisionApiKeyPreview: null,
        scheduleWindows: [],
        taskRoutes: {
          utility: {
            enabled: true,
            provider: "opencode",
            model: "opencode/deepseek-v4.1-flash-free",
            reasoningEffort: "minimal",
          },
        },
        workloadRoutes: {
          heavy: {
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "high",
          },
        },
        backupBehaviorOverride: {
          enabled: true,
          triggerOn: ["rate_limit", "error"],
          maxRetries: 2,
          cooldownSeconds: 120,
          autoReturnToPrimary: true,
          preferSameTierFirst: false,
          order: [{ provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", reasoningEffort: "low" }],
        },
      },
    });

    // Morning execute prompt uses per-window taskOverride + fast speed
    const morningExec = await service.simulate({
      agentId: "a2",
      prompt: "Implement TypeScript microservice and run unit tests.",
      nowIso: "2026-12-04T02:00:00.000Z", // Fri 09:00 Asia/Bangkok
      recordLog: true,
    });
    expect(morningExec.entry.scheduleWindowId).toBe("morning");
    expect(morningExec.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(morningExec.effectiveTarget.reasoningEffort).toBe("high");
    expect(morningExec.entry.selectedSpeed).toBe("fast");

    // In afternoon Asia/Bangkok on Friday (07:00Z = Fri 14:00+07:00), hits afternoon window (ultrafast + high)
    const afternoonSim = await service.simulate({
      agentId: "a2",
      prompt: "Hello! How are you?",
      nowIso: "2026-12-04T07:00:00.000Z", // Fri 14:00 Asia/Bangkok
      recordLog: true,
    });
    expect(afternoonSim.entry.scheduleWindowId).toBe("afternoon");
    expect(afternoonSim.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(afternoonSim.effectiveTarget.reasoningEffort).toBe("high");
    expect(afternoonSim.entry.selectedSpeed).toBe("ultrafast");

    // Same afternoon on Saturday (2026-12-05T07:00Z) skips Friday-only afternoon window!
    const satSim = await service.simulate({
      agentId: "a2",
      prompt: "Hello! How are you?",
      nowIso: "2026-12-05T07:00:00.000Z", // Sat 14:00 Asia/Bangkok
      recordLog: false,
    });
    expect(satSim.entry.scheduleWindowId).toBeNull();

    // Midnight wraparound Night 18:00-06:00 at 22:30 Bangkok (15:30Z) and 03:00 Bangkok (20:00Z prev day)
    const nightSim = await service.simulate({
      agentId: "a2",
      prompt: "Hello!",
      nowIso: "2026-12-04T15:30:00.000Z", // 22:30 Asia/Bangkok
      recordLog: false,
    });
    expect(nightSim.entry.scheduleWindowId).toBe("night");
    expect(nightSim.effectiveTarget.reasoningEffort).toBe("minimal");
    expect(nightSim.entry.selectedSpeed).toBe("standard");

    // Switch to task_first so per-agent utility task override takes precedence over morning window
    const updatedState = await service.getStateSnapshot();
    await service.updateConfig({
      config: {
        ...updatedState.config,
        precedence: "task_first",
      },
    });
    const utilSim = await service.simulate({
      agentId: "a1",
      prompt: "Summarize this sentence in 3 words.",
      nowIso: "2026-12-04T02:00:00.000Z", // 09:00 Asia/Bangkok
      recordLog: true,
    });
    expect(utilSim.entry.taskType).toBe("utility");
    expect(utilSim.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(utilSim.effectiveTarget.reasoningEffort).toBe("minimal");

    // Simulate failover picks backup model
    const failoverSim = await service.simulate({
      agentId: "a1",
      prompt: "Hi!",
      simulatePrimaryFailure: true,
      recordLog: true,
    });
    expect(failoverSim.entry.fallbackUsed).toBe(true);
    expect(failoverSim.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");

    // Per-agent logs filtering
    const logsA1 = service.queryLogs({ agentId: "a1" });
    expect(logsA1.total).toBe(2);
    const logsA2 = service.queryLogs({ agentId: "a2" });
    expect(logsA2.total).toBe(2);
    expect(JEVONIAN_DECISION_PRESETS.maya.defaultChannel).toBe("maya");
    expect(JEVONIAN_DECISION_PRESETS.openrouter.defaultChannel).toBe("openrouter");
    expect(JEVONIAN_DECISION_PRESETS.jev.defaultChannel).toBe("typesafe");
  });

  test("centralized agent-targeted schedule windows override All-Agents windows and route all task & workload types", async () => {
    const service = createTestService();
    const state = await service.getStateSnapshot();

    await service.updateConfig({
      config: {
        ...state.config,
        timezone: "Asia/Bangkok",
        precedence: "schedule_first",
        decision: {
          ...state.config.decision,
          provider: "other",
          channel: "local-heuristic",
          model: JEVONIAN_DECISION_PRESETS.other.defaultModel,
        },
        scheduleWindows: [
          {
            id: "global-morning",
            label: "Default Morning 06:00-12:00",
            start: "06:00",
            end: "12:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/deepseek-v4.1-flash-free",
            reasoningEffort: "low",
            speed: "standard",
          },
          {
            id: "laravel-morning",
            label: "Laravel Agent Morning Shift",
            start: "06:00",
            end: "12:00",
            enabled: true,
            targetAgentIds: ["laravel-agent"],
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "high",
            speed: "fast",
            taskOverrides: {
              plan: {
                enabled: true,
                provider: "opencode",
                model: "opencode/big-pickle",
                reasoningEffort: "xhigh",
              },
            },
          },
          {
            id: "go-gin-morning",
            label: "Go Gin Agent Morning Shift",
            start: "06:00",
            end: "12:00",
            enabled: true,
            targetAgentIds: ["go-gin-agent"],
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "medium",
            speed: "ultrafast",
            taskOverrides: {
              utility: {
                enabled: true,
                provider: "opencode",
                model: "opencode/deepseek-v4.1-flash-free",
                reasoningEffort: "low",
              },
            },
          },
        ],
      },
    });

    // Even though global-morning is listed first, laravel-agent matches laravel-morning!
    const laravelPlan = await service.simulate({
      agentId: "laravel-agent",
      prompt: "Design an architecture plan and database schema roadmap for a multi-tenant Laravel REST API.",
      nowIso: "2026-12-04T03:00:00.000Z", // 10:00 Asia/Bangkok
      recordLog: true,
    });
    expect(laravelPlan.entry.scheduleWindowId).toBe("laravel-morning");
    expect(laravelPlan.entry.taskType).toBe("plan");
    expect(laravelPlan.effectiveTarget.model).toBe("opencode/big-pickle");
    expect(laravelPlan.effectiveTarget.reasoningEffort).toBe("xhigh");
    expect(laravelPlan.entry.selectedSpeed).toBe("fast");

    const laravelHeavyExec = await service.simulate({
      agentId: "laravel-agent",
      prompt:
        "Implement a complete Laravel 11 Task Management REST API with Eloquent models, migrations, FormRequest validation, Resource controllers, and Pest feature tests across multiple files.",
      nowIso: "2026-12-04T03:05:00.000Z",
      recordLog: true,
    });
    expect(laravelHeavyExec.entry.scheduleWindowId).toBe("laravel-morning");
    expect(laravelHeavyExec.entry.taskType).toBe("execute");
    expect(laravelHeavyExec.entry.workloadCategory).toBe("heavy");
    expect(laravelHeavyExec.effectiveTarget.model).toBe("opencode/big-pickle");
    expect(laravelHeavyExec.effectiveTarget.reasoningEffort).toBe("high");

    // go-gin-agent matches go-gin-morning (ultrafast + utility override)
    const goUtility = await service.simulate({
      agentId: "go-gin-agent",
      prompt: "Translate this JSON error message into Thai.",
      nowIso: "2026-12-04T03:10:00.000Z",
      recordLog: true,
    });
    expect(goUtility.entry.scheduleWindowId).toBe("go-gin-morning");
    expect(goUtility.entry.taskType).toBe("utility");
    expect(goUtility.entry.workloadCategory).toBe("lightweight");
    expect(goUtility.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(goUtility.entry.selectedSpeed).toBe("ultrafast");

    // Unlisted agent falls back cleanly to global-morning catch-all window
    const generalChat = await service.simulate({
      agentId: "general-agent",
      prompt: "Good morning!",
      nowIso: "2026-12-04T03:15:00.000Z",
      recordLog: true,
    });
    expect(generalChat.entry.scheduleWindowId).toBe("global-morning");
    expect(generalChat.entry.taskType).toBe("chat");
    expect(generalChat.entry.workloadCategory).toBe("lightweight");
    expect(generalChat.effectiveTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
  });

  test("optional JEV toggle, 6-task routing, per-task fallbacks, ZCode flag, and per-project logs", async () => {
    const db = new DatabaseSync(":memory:");
    const service = new JevonianService({
      database: { connection: db },
      listAvailableModels: () => [
        { provider: "opencode", model: "opencode/big-pickle", defaultEffort: "medium" },
        { provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", defaultEffort: "low" },
      ],
      resolveAgentName: () => "Laravel Architect",
      resolveAgentCurrentModel: () => ({ provider: "opencode", model: "opencode/big-pickle", effort: "medium" }),
      resolveAgentProject: () => ({ id: "p1", name: "laravel-task-api", path: null }),
    });

    const initial = await service.getStateSnapshot();
    await service.updateConfig({
      config: {
        ...initial.config,
        components: {
          ...initial.config.components!,
          jevEnabled: false,
          zcodeExecutorEnabled: true,
          perTaskFallbackEnabled: true,
          projectLogsEnabled: true,
        },
        taskRoutes: {
          ...initial.config.taskRoutes,
          review: {
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "high",
            fallbackModels: [
              { provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", reasoningEffort: "medium" },
            ],
          },
          debug: {
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "xhigh",
            useZcodeExecutor: true,
          },
        },
      },
    });

    const reviewSim = await service.simulate({
      agentId: "laravel-agent",
      prompt: "Code review this Laravel controller diff for SQL injection vulnerabilities.",
      recordLog: true,
    });
    expect(reviewSim.entry.taskType).toBe("review");
    expect(reviewSim.entry.jevUsed).toBe(false);
    expect(reviewSim.entry.projectName).toBe("laravel-task-api");
    expect(reviewSim.effectiveTarget.model).toBe("opencode/big-pickle");
    expect(reviewSim.effectiveTarget.reasoningEffort).toBe("high");

    const debugSim = await service.simulate({
      agentId: "laravel-agent",
      prompt: "Debug why the PHPUnit feature test fails with a stack trace on sqlite.",
      recordLog: true,
    });
    expect(debugSim.entry.taskType).toBe("debug");
    expect(debugSim.entry.zcodeUsed).toBe(true);
    expect(debugSim.effectiveTarget.reasoningEffort).toBe("xhigh");

    const failover = service.recordFailoverAttempt({
      agentId: "laravel-agent",
      agentName: "Laravel Architect",
      failedProvider: "opencode",
      failedModel: "opencode/big-pickle",
      trigger: "error",
      errorMessage: "upstream 500",
      triedKeys: new Set(),
      taskType: "review",
    });
    expect(failover?.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(failover?.reasoningEffort).toBe("medium");

    const projLogs = service.queryLogs({ projectName: "laravel-task-api" });
    expect(projLogs.total).toBe(3);
    expect(projLogs.projects?.some((p) => p.projectName === "laravel-task-api" && p.totalTurns === 3)).toBe(true);
  });

  test("resolves effective inherited agent summary and masks JEV & Z.AI API keys strictly", async () => {
    const db = new DatabaseSync(":memory:");
    const service = new JevonianService({
      database: { connection: db },
      listAvailableModels: () => [
        { provider: "opencode", model: "opencode/big-pickle", defaultEffort: "medium" },
        { provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", defaultEffort: "low" },
      ],
      listAgentIds: () => ["go-agent", "other-agent"],
      resolveAgentName: (id) => id,
      resolveAgentCurrentModel: () => ({ provider: "opencode", model: "opencode/big-pickle", effort: "low" }),
      skipExternalProbes: true,
    });

    const initial = await service.getStateSnapshot();
    expect(service.isCentralizedLockActive()).toBe(true);
    expect(maskKey("shortkey")).toBe("********");
    expect(maskKey("zai_demo_key_1234567890_abcd")).toBe("zai_********abcd");
    expect(maskKey("apikey_demo_1234567890_efgh")).toBe("apik********efgh");

    const seeded = await service.updateConfig({
      config: initial.config,
      decisionApiKey: "apikey_demo_1234567890_efgh",
      zcodeApiKey: "zai_demo_key_1234567890_abcd",
    });
    expect(seeded.config.decision.hasApiKey).toBe(true);
    expect(seeded.config.decision.apiKeyPreview).toBe("apik********efgh");
    expect(seeded.config.zcodeConfig?.hasApiKey).toBe(true);
    expect(seeded.config.zcodeConfig?.apiKeyPreview).toBe("zai_********abcd");

    await service.updateConfig({
      config: {
        ...initial.config,
        timezone: "Asia/Bangkok",
        precedence: "schedule_first",
        scheduleWindows: [
          {
            id: "go-shift",
            label: "Go Gin Shift",
            start: "06:00",
            end: "18:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/deepseek-v4.1-flash-free",
            reasoningEffort: "high",
            speed: "fast",
            targetAgentIds: ["go-agent"],
          },
          {
            id: "default-shift",
            label: "All Agents Shift",
            start: "06:00",
            end: "18:00",
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "medium",
          },
        ],
      },
    });

    const goSummary = service.resolveEffectiveAgentSummary("go-agent", new Date("2026-12-04T04:00:00.000Z")); // 11:00 Asia/Bangkok
    expect(goSummary.routerEnabled).toBe(true);
    expect(goSummary.activeWindow?.id).toBe("go-shift");
    expect(goSummary.applicableWindows.length).toBe(2);
    expect(goSummary.primaryTarget.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(goSummary.primaryTarget.reasoningEffort).toBe("high");
    expect(goSummary.primaryTarget.speed).toBe("fast");
    expect(goSummary.decision.hasApiKey).toBe(true);
    expect(goSummary.decision.apiKeyPreview).toContain("********");
    expect(goSummary.zcode.hasApiKey).toBe(true);
    expect(goSummary.zcode.apiKeyPreview).toContain("********");

    const otherSummary = service.resolveEffectiveAgentSummary("other-agent", new Date("2026-12-04T04:00:00.000Z"));
    expect(otherSummary.activeWindow?.id).toBe("default-shift");
    expect(otherSummary.applicableWindows.length).toBe(1);
    expect(otherSummary.primaryTarget.model).toBe("opencode/big-pickle");

    const snap = await service.getStateSnapshot();
    expect(snap.effectiveAgents?.["go-agent"]).toBeDefined();
    expect(snap.effectiveAgents?.["other-agent"]).toBeDefined();

    // Verify per-task backup models inside a schedule window also apply during failover
    await service.updateConfig({
      config: {
        ...snap.config,
        scheduleWindows: [
          {
            id: "chat-shift",
            label: "Chat Shift",
            start: "00:00",
            end: "23:59",
            enabled: true,
            provider: "opencode",
            model: "opencode/big-pickle",
            reasoningEffort: "medium",
            targetAgentIds: ["go-agent"],
            taskOverrides: {
              chat: {
                enabled: true,
                provider: "opencode",
                model: "opencode/big-pickle",
                reasoningEffort: "medium",
                fallbackModels: [
                  { provider: "opencode", model: "opencode/deepseek-v4.1-flash-free", reasoningEffort: "low" },
                ],
              },
            },
          },
        ],
      },
    });
    const shiftTaskFailover = service.recordFailoverAttempt({
      agentId: "go-agent",
      agentName: "go-agent",
      failedProvider: "opencode",
      failedModel: "opencode/big-pickle",
      trigger: "error",
      errorMessage: "provider error",
      triedKeys: new Set(),
      taskType: "chat",
    });
    expect(shiftTaskFailover?.model).toBe("opencode/deepseek-v4.1-flash-free");
    expect(shiftTaskFailover?.reasoningEffort).toBe("low");
  });
});
