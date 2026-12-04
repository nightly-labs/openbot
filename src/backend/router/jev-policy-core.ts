import type { JevonianTaskType, JevonianWorkloadCategory } from "@openbot/contracts/jevonian";

export type JevTier = "fast" | "balanced" | "deep";

export interface InlinePromptOverride {
  tier: JevTier | "zcode" | null;
  cleanedPrompt: string;
}

const OVERRIDE_PATTERNS: Array<{ re: RegExp; tier: JevTier | "zcode" }> = [
  { re: /(?:^|\s)@(?:zcode|glm)\b/i, tier: "zcode" },
  { re: /(?:^|\s)@(?:fast|cheap|haiku)\b/i, tier: "fast" },
  { re: /(?:^|\s)@(?:balanced|mid|sonnet)\b/i, tier: "balanced" },
  { re: /(?:^|\s)@(?:deep|heavy|opus)\b/i, tier: "deep" },
];

/**
 * Ported from gargpratyush/jev-router (detectOverride): detects explicit inline routing tags
 * such as `@fast`, `@balanced`, `@deep`, or `@zcode` inside a prompt.
 */
export function detectInlineOverride(prompt: string): InlinePromptOverride {
  const hit = OVERRIDE_PATTERNS.find((item) => item.re.test(prompt));
  return {
    tier: hit ? hit.tier : null,
    cleanedPrompt: prompt,
  };
}

/**
 * Ported from jev-model-router/hooks/policy.ts (questions + criteria):
 * structured 3-criterion + task-intent rubric for TypeSafe SystemOne JEV.
 */
export function buildUnifiedJevQuestions(): Record<string, unknown> {
  return {
    task_type: {
      type: "choice",
      instructions: "Which coding workflow task category best fits this prompt?",
      criteria: {
        chat: "Conversational greeting, quick question, clarification, or status update.",
        utility: "Summarize, translate, format, rename, generate commit message, or single short lookup.",
        plan: "Architecture design, technical specification, database schema, roadmap, or trade-off analysis.",
        execute: "Implement features, create or edit source files, scaffold apps, run builds/tests.",
        review: "Code review, audit diff, security check, or architecture critique without writing new features.",
        debug: "Investigate bug, trace stack error, diagnose failing test or runtime crash.",
      },
    },
    tier: {
      type: "choice",
      instructions: "Which is the cheapest tier that can complete this coding task well?",
      criteria: {
        fast: "Mechanical and local: read or summarise a file, run one command, rename a symbol, answer something already in context.",
        balanced:
          "Ordinary engineering: implement a well-specified change across a few files, write tests, fix a clearly described bug, review a small diff.",
        deep: "Hard or high-stakes: architecture and design, debugging a failure whose cause is unknown, security, data migrations, concurrency, multi-file app scaffolding.",
      },
    },
    effort: {
      type: "score",
      instructions: "How much step-by-step reasoning does this task need?",
      criteria: ["almost none", "some", "a lot", "as much as possible"],
    },
    risky: {
      type: "noul",
      instructions:
        "Carrying out this task would itself change production, move real money, or alter data that cannot be restored. Writing or testing local code does not count.",
    },
  };
}

const EFFORT_ORDER = ["low", "medium", "high", "xhigh"] as const;

export function scoreToReasoningEffort(score: number): (typeof EFFORT_ORDER)[number] {
  const index = Math.min(EFFORT_ORDER.length - 1, Math.max(0, Math.round(score)));
  return EFFORT_ORDER[index] ?? "medium";
}

/**
 * Ported from jev-model-router/hooks/policy.ts (allowed):
 * asymmetric confidence gate — cheap to upgrade (0.30), strict before downgrading (0.60),
 * and never downgrades when confidence is uncalibrated (null).
 */
export function passesAsymmetricConfidenceGate(params: {
  wantedRank: number;
  currentRank: number | null;
  confidence: number | null;
  minUpgradeConfidence?: number;
  minDowngradeConfidence?: number;
}): boolean {
  if (params.currentRank !== null && params.wantedRank === params.currentRank) return false;
  const isDowngrade = params.currentRank !== null && params.wantedRank < params.currentRank;
  const bar = isDowngrade ? (params.minDowngradeConfidence ?? 0.6) : (params.minUpgradeConfidence ?? 0.3);
  if (params.confidence === null) return !isDowngrade;
  return params.confidence >= bar;
}

/**
 * Multi-signal local classifier supporting all 6 task types (`chat`, `utility`, `plan`, `execute`, `review`, `debug`)
 * when Optional JEV is disabled or offline.
 */
export function classifyPromptMultiSignal(prompt: string): {
  taskType: JevonianTaskType;
  workloadCategory: JevonianWorkloadCategory;
  complexity: number;
  confidence: number;
  suggestedEffort: string;
  reason: string;
} {
  const text = prompt.trim();
  const lower = text.toLowerCase();
  const len = text.length;

  const isGreeting =
    len < 80 &&
    /^(?:hi|hello|hey|yo|good\s+(?:morning|afternoon|evening)|thanks|thank\s+you|ok|okay|ping|test|สวัสดี|ขอบคุณ)[\s!?.]*$/iu.test(
      text,
    );
  if (isGreeting) {
    return {
      taskType: "chat",
      workloadCategory: "lightweight",
      complexity: 0.1,
      confidence: 0.9,
      suggestedEffort: "low",
      reason: "short conversational greeting",
    };
  }

  const isDebug =
    /\b(?:debug|stack\s*trace|exception|crash|segfault|not\s+working|failing\s+test|why\s+does\s+this\s+fail|troubleshoot|diagnose|root\s+cause|error\s+in)\b/i.test(
      lower,
    );
  const isReview =
    /\b(?:code\s+review|review\s+(?:this|the|my|pr|diff)|security\s+audit|audit\s+the|critique|inspect\s+for\s+bugs|find\s+vulnerabilities)\b/i.test(
      lower,
    );
  const isPlan =
    /\b(?:plan|architect(?:ure)?|design\s+(?:a|the|an)|roadmap|spec(?:ification)?|break\s+down|strategy|rfc|schema\s+design|propose|วางแผน|ออกแบบ)\b/i.test(
      lower,
    );
  const isUtility =
    /\b(?:summarize|summary|translate|format|lint|rename|title|commit\s+message|extract|convert\s+to|json|yaml|csv|regex|oneliner|สรุป|แปล)\b/i.test(
      lower,
    ) && len < 420;
  const isExecute =
    /\b(?:implement|build|create|scaffold|write|refactor|fix|patch|deploy|endpoint|migration|test|script|configure|install|สร้าง|เขียน|แก้ไข)\b/i.test(
      lower,
    );

  const isHeavy =
    len > 280 ||
    /\b(?:multi-?file|full-?stack|microservice|laravel|golang|gin|architecture|database|migration|docker|refactor|end-to-end|benchmark|security|test\s+suite|complete\s+application|sample\s+app)\b/i.test(
      lower,
    );

  if (isDebug) {
    return {
      taskType: "debug",
      workloadCategory: isHeavy ? "heavy" : "lightweight",
      complexity: isHeavy ? 0.85 : 0.6,
      confidence: 0.82,
      suggestedEffort: isHeavy ? "high" : "medium",
      reason: "diagnostic/debug intent",
    };
  }
  if (isReview) {
    return {
      taskType: "review",
      workloadCategory: isHeavy ? "heavy" : "lightweight",
      complexity: isHeavy ? 0.78 : 0.52,
      confidence: 0.82,
      suggestedEffort: isHeavy ? "high" : "medium",
      reason: "review/audit intent",
    };
  }
  if (isPlan && !isExecute) {
    return {
      taskType: "plan",
      workloadCategory: isHeavy || len > 140 ? "heavy" : "lightweight",
      complexity: 0.8,
      confidence: 0.82,
      suggestedEffort: "high",
      reason: "architecture/planning intent",
    };
  }
  if (isUtility && !isExecute) {
    return {
      taskType: "utility",
      workloadCategory: "lightweight",
      complexity: 0.28,
      confidence: 0.84,
      suggestedEffort: "low",
      reason: "short utility intent",
    };
  }
  if (isExecute) {
    return {
      taskType: "execute",
      workloadCategory: isHeavy ? "heavy" : "lightweight",
      complexity: isHeavy ? 0.88 : 0.6,
      confidence: 0.83,
      suggestedEffort: isHeavy ? "high" : "medium",
      reason: isHeavy ? "heavy multi-step execution intent" : "implementation intent",
    };
  }
  if (isPlan) {
    return {
      taskType: "plan",
      workloadCategory: "heavy",
      complexity: 0.82,
      confidence: 0.78,
      suggestedEffort: "high",
      reason: "planning + execution scope",
    };
  }

  return {
    taskType: "chat",
    workloadCategory: isHeavy ? "heavy" : "lightweight",
    complexity: isHeavy ? 0.65 : 0.3,
    confidence: 0.72,
    suggestedEffort: isHeavy ? "medium" : "low",
    reason: isHeavy ? "long conversational prompt" : "conversational prompt",
  };
}
