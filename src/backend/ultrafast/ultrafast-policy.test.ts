import { describe, expect, it } from "vitest";
import { buildTargetHeads } from "./ultrafast-dom";
import {
  createDefaultUltrafastPolicy,
  type DefaultUltrafastPolicy,
  extractDeterministicLiteralText,
  OpenAiCompatibleDecisionProvider,
  OpenAiCompatibleTextHelper,
  OpenBotProviderTextHelper,
  parseStrictTextHelperResponse,
  parseTextHelperResponse,
  TypeSafeJevDecisionProvider,
  validateStructuredDecision,
  validateTypeSafeChoice,
} from "./ultrafast-policy";
import type {
  UltrafastDomSnapshot,
  UltrafastOperation,
  UltrafastTextHelperInput,
  UltrafastVisibleControl,
} from "./ultrafast-types";

function control(
  index: string,
  nodeId: number,
  role: string,
  label: string,
  operations: readonly ("CLICK" | "TYPE_TEXT" | "SELECT")[],
  options?: readonly { readonly index: string; readonly value: string; readonly label: string }[],
): UltrafastVisibleControl {
  return {
    index,
    nodeId,
    role,
    label,
    rect: { x: 0, y: 0, width: 80, height: 24 },
    operations,
    ...(options === undefined ? {} : { options }),
  };
}

function createSnapshot(controls: readonly UltrafastVisibleControl[]): UltrafastDomSnapshot {
  return {
    url: "https://example.test/form",
    title: "Example",
    viewport: { width: 800, height: 600 },
    scroll: { y: 0, height: 600 },
    visibleText: "Example text",
    controls,
    heads: buildTargetHeads(controls),
    availableControls: ["WAIT"],
    pageKey: "page-key",
    marker: "marker",
    guards: {},
    fingerprint: "fingerprint",
    omittedControls: 0,
    securityFlags: { hasPasswordField: false, hasLoginForm: false, hasOpaqueSurface: false },
  };
}

function fullSnapshot(): UltrafastDomSnapshot {
  return createSnapshot([
    control("1", 1, "button", "Checkout", ["CLICK"]),
    control("2", 2, "textbox", "Full name", ["CLICK", "TYPE_TEXT"]),
    control("3", 3, "combobox", "Country", ["SELECT"], [{ index: "3:0", value: "jp", label: "Japan" }]),
  ]);
}

function narrowedClickSnapshot(): UltrafastDomSnapshot {
  const snapshot = fullSnapshot();
  const retained = snapshot.heads.click_target["2"];
  if (retained === undefined) throw new Error("Click target 2 is missing");
  return {
    ...snapshot,
    heads: { ...snapshot.heads, click_target: { "2": retained } },
  };
}

function textHelperOf(policy: DefaultUltrafastPolicy) {
  if (policy.textHelper === undefined) throw new Error("Expected a configured text helper");
  return policy.textHelper;
}

function buildTextInput(options: { readonly value?: string } = {}): UltrafastTextHelperInput {
  return {
    goal: "Fill the full name",
    field: { label: "Full name", role: "textbox", value: options.value ?? "" },
    page: { title: "Checkout", visibleText: "Name field" },
    recentActions: [{ step: 1, operation: "CLICK", targetIndex: "2", label: "Full name", pageChanged: true }],
  };
}

interface RecordedFetch {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

interface MockFetch {
  readonly fetchImpl: typeof fetch;
  readonly calls: readonly RecordedFetch[];
}

function createMockFetch(responders: readonly (() => Response)[]): MockFetch {
  const calls: RecordedFetch[] = [];
  let index = 0;
  const fetchImpl: typeof fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      calls.push({ url: String(input), init });
      const responder = responders[Math.min(index, responders.length - 1)];
      index += 1;
      if (responder === undefined) throw new Error("No mock fetch responder");
      return responder();
    },
    { preconnect: fetch.preconnect },
  );
  return { fetchImpl, calls };
}

function parseCallBody(mock: MockFetch, index: number) {
  const call = mock.calls[index];
  if (call === undefined) throw new Error(`Missing fetch call ${index}`);
  return JSON.parse(String(call.init?.body ?? ""));
}

function callHeaders(mock: MockFetch, index: number): Headers {
  const call = mock.calls[index];
  if (call === undefined) throw new Error(`Missing fetch call ${index}`);
  return new Headers(call.init?.headers);
}

function chatCompletion(content: string, model = "mock-model"): Response {
  return new Response(JSON.stringify({ model, choices: [{ message: { content } }] }), { status: 200 });
}

function statusResponse(status: number): Response {
  return new Response(JSON.stringify({ error: "request failed" }), { status });
}

function answer(choice: string, confidence: number, probabilities: Record<string, number>) {
  return { choice, confidence, probabilities };
}

function doneResponseBody(model = "jev-response") {
  return {
    model,
    answers: {
      operation: answer("DONE", 0.9, { WAIT: 0.05, DONE: 0.9, BLOCKED: 0.05 }),
    },
  };
}

describe("validateTypeSafeChoice", () => {
  const validIds = ["CLICK", "WAIT"];

  it("accepts a valid argmax distribution", () => {
    expect(
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, validIds),
    ).toEqual({ choice: "CLICK", confidence: 0.8 });
  });

  it("accepts a probability sum within the tolerance of one and a tied argmax", () => {
    expect(
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.79, probabilities: { CLICK: 0.79, WAIT: 0.2 } }, validIds)
        .choice,
    ).toBe("CLICK");
    expect(
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.78, probabilities: { CLICK: 0.78, WAIT: 0.2 } }, validIds)
        .choice,
    ).toBe("CLICK");
    expect(
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.82, probabilities: { CLICK: 0.82, WAIT: 0.2 } }, validIds)
        .choice,
    ).toBe("CLICK");
    expect(
      validateTypeSafeChoice({ choice: "WAIT", confidence: 0.5, probabilities: { CLICK: 0.5, WAIT: 0.5 } }, validIds)
        .choice,
    ).toBe("WAIT");
  });

  it("rejects an unknown choice", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "DELETE", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects NaN confidence and NaN probabilities", () => {
    expect(() =>
      validateTypeSafeChoice(
        { choice: "CLICK", confidence: Number.NaN, probabilities: { CLICK: 0.8, WAIT: 0.2 } },
        validIds,
      ),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() =>
      validateTypeSafeChoice(
        { choice: "CLICK", confidence: 0.8, probabilities: { CLICK: Number.NaN, WAIT: 1 } },
        validIds,
      ),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects a missing or extra probability key", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 1, probabilities: { CLICK: 1 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() =>
      validateTypeSafeChoice(
        { choice: "CLICK", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.2, OTHER: 0 } },
        validIds,
      ),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects a probability sum outside 1 plus or minus 0.02", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.1 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() =>
      validateTypeSafeChoice(
        { choice: "CLICK", confidence: 0.83, probabilities: { CLICK: 0.83, WAIT: 0.2 } },
        validIds,
      ),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects a choice that is not the argmax", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "WAIT", confidence: 0.2, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects confidence and probabilities outside zero to one", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 1.1, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: -0.1, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.81, probabilities: { CLICK: 1.1, WAIT: 0.0 } }, validIds),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("rejects duplicate valid ids and malformed answers", () => {
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, [
        "CLICK",
        "CLICK",
      ]),
    ).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() => validateTypeSafeChoice(null, validIds)).toThrow("Invalid TypeSafe response; no action executed.");
    expect(() => validateTypeSafeChoice({ choice: "CLICK", confidence: 0.8 }, validIds)).toThrow(
      "Invalid TypeSafe response; no action executed.",
    );
    expect(() =>
      validateTypeSafeChoice({ choice: "CLICK", confidence: 0.8, probabilities: { CLICK: 0.8, WAIT: 0.2 } }, []),
    ).toThrow("Invalid TypeSafe response; no action executed.");
  });
});

describe("TypeSafeJevDecisionProvider", () => {
  it("sends one multi-head request and validates only the selected operation target head", async () => {
    const body = {
      model: "jev-response",
      answers: {
        operation: answer("CLICK", 0.93, {
          CLICK: 0.93,
          TYPE_TEXT: 0.02,
          SELECT: 0.02,
          WAIT: 0.01,
          DONE: 0.01,
          BLOCKED: 0.01,
        }),
        click_target: answer("1", 0.9, { "1": 0.9, "2": 0.1 }),
        type_text_target: { choice: "missing", confidence: 2, probabilities: { wrong: 1 } },
        select_target: "ignored",
      },
    };
    const mock = createMockFetch([() => new Response(JSON.stringify(body), { status: 200 })]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1/",
      model: "jev-configured",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Complete checkout",
      snapshot: fullSnapshot(),
      recentActions: [],
    });

    expect(decision.operation).toBe("CLICK");
    expect(decision.targetIndex).toBe("1");
    expect(decision.confidence).toBe(0.93);
    expect(decision.targetConfidence).toBe(0.9);
    expect(decision.provider).toBe("typesafe-jev");
    expect(decision.model).toBe("jev-response");
    expect(typeof decision.latencyMs).toBe("number");
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe("https://typesafe.example.test/v1");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer test-key");
    expect(callHeaders(mock, 0).get("content-type")).toBe("application/json");
    expect(callHeaders(mock, 0).get("accept")).toBe("application/json");

    const payload = parseCallBody(mock, 0);
    expect(payload.model).toBe("jev-configured");
    expect(payload.state.page).toEqual({
      url: "https://example.test/form",
      title: "Example",
      text: "Example text",
      scroll: { y: 0, maxY: 0, percent: 100 },
    });
    expect(payload.state.elements).toHaveLength(3);
    expect(payload.state.recent_actions).toEqual([]);
    expect(payload.questions.operation.type).toBe("choice");
    expect(Object.keys(payload.questions.operation.criteria)).toEqual([
      "CLICK",
      "TYPE_TEXT",
      "SELECT",
      "WAIT",
      "DONE",
      "BLOCKED",
    ]);
    expect(Object.keys(payload.questions.click_target.criteria)).toEqual(["1", "2"]);
    expect(Object.keys(payload.questions.type_text_target.criteria)).toEqual(["2"]);
    expect(Object.keys(payload.questions.select_target.criteria)).toEqual(["3:0"]);
    expect(payload.questions.click_target.criteria["1"]).toMatchObject({
      element: "[1] Checkout",
      role: "button",
    });
    expect(payload.questions.select_target.criteria["3:0"]).toMatchObject({
      element: "[3:0] Country → Japan",
      option_value: "jp",
      option_label: "Japan",
    });
    expect(payload.questions.click_target.instructions.goal).toBe("Complete checkout");
    expect(payload.questions.click_target.instructions.operation).toBe("CLICK");
  });

  it("rejects an invalid selected target head", async () => {
    const body = {
      answers: {
        operation: answer("CLICK", 0.9, {
          CLICK: 0.9,
          TYPE_TEXT: 0.02,
          SELECT: 0.02,
          WAIT: 0.02,
          DONE: 0.02,
          BLOCKED: 0.02,
        }),
        click_target: answer("2", 0.2, { "1": 0.8, "2": 0.2 }),
      },
    };
    const mock = createMockFetch([() => new Response(JSON.stringify(body), { status: 200 })]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1",
      model: "jev-configured",
      fetchImpl: mock.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Complete checkout", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Invalid TypeSafe response; no action executed.");
  });

  it("retries HTTP 429, 503 and 529 before succeeding", async () => {
    for (const status of [429, 503, 529]) {
      const mock = createMockFetch([
        () => statusResponse(status),
        () => new Response(JSON.stringify(doneResponseBody()), { status: 200 }),
      ]);
      const provider = new TypeSafeJevDecisionProvider({
        apiKey: "test-key",
        baseUrl: "https://typesafe.example.test/v1",
        model: "jev-configured",
        fetchImpl: mock.fetchImpl,
        retryBaseDelayMs: 0,
      });

      const decision = await provider.decide({
        goal: "Verify checkout",
        snapshot: createSnapshot([]),
        recentActions: [],
      });

      expect(decision.operation).toBe("DONE");
      expect(mock.calls).toHaveLength(2);
    }
  });

  it("stops after two retries and reports the last retryable HTTP status", async () => {
    const mock = createMockFetch([() => statusResponse(429)]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1",
      model: "jev-configured",
      fetchImpl: mock.fetchImpl,
      retryBaseDelayMs: 0,
    });

    await expect(
      provider.decide({ goal: "Verify checkout", snapshot: createSnapshot([]), recentActions: [] }),
    ).rejects.toThrow("Model provider returned HTTP 429 (request failed); no action executed.");
    expect(mock.calls).toHaveLength(3);
  });

  it("does not retry a non-retryable HTTP status", async () => {
    const mock = createMockFetch([
      () => statusResponse(400),
      () => new Response(JSON.stringify(doneResponseBody()), { status: 200 }),
    ]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1",
      model: "jev-configured",
      fetchImpl: mock.fetchImpl,
      retryBaseDelayMs: 0,
    });

    await expect(
      provider.decide({ goal: "Verify checkout", snapshot: createSnapshot([]), recentActions: [] }),
    ).rejects.toThrow("Model provider returned HTTP 400 (request failed); no action executed.");
    expect(mock.calls).toHaveLength(1);
  });

  it("rejects an empty API key at construction", () => {
    expect(() => new TypeSafeJevDecisionProvider({ apiKey: "  " })).toThrow(
      "TypeSafeJevDecisionProvider requires an API key.",
    );
  });
  it("retries once with a compacted snapshot when TypeSafe returns HTTP 400 max_tokens_exceeded", async () => {
    const denseControls = Array.from({ length: 80 }, (_, index) =>
      control(String(index + 1), index + 1, "button", `Flight result ${index + 1} ${"x".repeat(120)}`, ["CLICK"]),
    );
    const denseSnapshot: UltrafastDomSnapshot = {
      ...createSnapshot(denseControls),
      visibleText: "Found 18 flight results. ".repeat(200),
    };
    const mock = createMockFetch([
      () =>
        new Response(JSON.stringify({ detail: { error_type: "max_tokens_exceeded" } }), {
          status: 400,
        }),
      () =>
        new Response(
          JSON.stringify({
            model: "jev-response",
            answers: {
              operation: answer("DONE", 0.85, { CLICK: 0.05, WAIT: 0.05, DONE: 0.85, BLOCKED: 0.05 }),
            },
          }),
          { status: 200 },
        ),
    ]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      fetchImpl: mock.fetchImpl,
      retryBaseDelayMs: 0,
    });

    const decision = await provider.decide({
      goal: "Search flights and wait for results",
      snapshot: denseSnapshot,
      recentActions: [],
    });

    expect(decision.operation).toBe("DONE");
    expect(mock.calls).toHaveLength(2);
    const firstBody = parseCallBody(mock, 0);
    const secondBody = parseCallBody(mock, 1);
    expect(firstBody.state.elements).toHaveLength(80);
    expect(secondBody.state.elements).toHaveLength(60);
    expect(secondBody.state.page.text.length).toBeLessThanOrEqual(1501);
    expect(secondBody.state.elements[0].label.length).toBeLessThanOrEqual(81);
  });

  it("sends only narrowed target candidates and rejects a target outside the narrowed head", async () => {
    const snapshot = narrowedClickSnapshot();
    const operationProbabilities = {
      CLICK: 0.93,
      TYPE_TEXT: 0.02,
      SELECT: 0.02,
      WAIT: 0.01,
      DONE: 0.01,
      BLOCKED: 0.01,
    };
    const mock = createMockFetch([
      () =>
        new Response(
          JSON.stringify({
            answers: {
              operation: answer("CLICK", 0.93, operationProbabilities),
              click_target: answer("2", 1, { "2": 1 }),
            },
          }),
          { status: 200 },
        ),
    ]);
    const provider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1",
      model: "jev-configured",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Complete checkout",
      snapshot,
      recentActions: [],
    });

    expect(decision).toMatchObject({
      operation: "CLICK",
      targetIndex: "2",
      confidence: 0.93,
      targetConfidence: 1,
    });
    const payload = parseCallBody(mock, 0);
    expect(Object.keys(payload.questions.click_target.criteria)).toEqual(["2"]);

    const invalidMock = createMockFetch([
      () =>
        new Response(
          JSON.stringify({
            answers: {
              operation: answer("CLICK", 0.93, operationProbabilities),
              click_target: answer("1", 1, { "1": 1 }),
            },
          }),
          { status: 200 },
        ),
    ]);
    const invalidProvider = new TypeSafeJevDecisionProvider({
      apiKey: "test-key",
      baseUrl: "https://typesafe.example.test/v1",
      model: "jev-configured",
      fetchImpl: invalidMock.fetchImpl,
    });

    await expect(invalidProvider.decide({ goal: "Complete checkout", snapshot, recentActions: [] })).rejects.toThrow(
      "Invalid TypeSafe response; no action executed.",
    );
  });
});

describe("OpenAiCompatibleDecisionProvider", () => {
  it("requests a strict json_schema with reasoning disabled and validates the decision", async () => {
    const content = JSON.stringify({
      operation: "CLICK",
      targetIndex: "1",
      confidence: 0.91,
      reason: "  Click checkout  ",
    });
    const mock = createMockFetch([() => chatCompletion(content, "gpt-test")]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1/",
      model: "configured-model",
      apiKey: "llm-key",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Complete the checkout",
      snapshot: fullSnapshot(),
      recentActions: [],
    });

    expect(decision).toMatchObject({
      operation: "CLICK",
      targetIndex: "1",
      confidence: 0.91,
      reason: "Click checkout",
      provider: "openai-compatible",
      model: "gpt-test",
    });
    expect(typeof decision.latencyMs).toBe("number");
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe("https://llm.example.test/v1/chat/completions");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer llm-key");

    const body = parseCallBody(mock, 0);
    expect(body.model).toBe("configured-model");
    expect(body.reasoning).toBeUndefined();
    expect(body.thinking).toBeUndefined();
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.name).toBe("ultrafast_decision");
    expect(body.response_format.json_schema.strict).toBe(true);
    const schema = body.response_format.json_schema.schema;
    expect(schema.type).toBe("object");
    expect(schema.properties.operation.enum).toEqual(["CLICK", "TYPE_TEXT", "SELECT", "WAIT", "DONE", "BLOCKED"]);
    expect(schema.properties.confidence).toEqual({ type: "number", minimum: 0, maximum: 1 });
    expect(schema.required).toEqual(["operation", "targetIndex", "confidence"]);
    expect(schema.additionalProperties).toBe(false);
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].role).toBe("system");
    const userPayload = JSON.parse(body.messages[1].content);
    expect(userPayload.goal).toBe("Complete the checkout");
    expect(userPayload.valid_operations).toEqual(["CLICK", "TYPE_TEXT", "SELECT", "WAIT", "DONE", "BLOCKED"]);
    expect(Object.keys(userPayload.targets)).toEqual(["CLICK", "TYPE_TEXT", "SELECT"]);
    expect(Object.keys(userPayload.targets.CLICK)).toEqual(["1", "2"]);
    expect(Object.keys(userPayload.targets.TYPE_TEXT)).toEqual(["2"]);
    expect(Object.keys(userPayload.targets.SELECT)).toEqual(["3:0"]);
  });

  it("uses thinking disabled fields for a DeepSeek endpoint", async () => {
    const content = JSON.stringify({ operation: "WAIT", targetIndex: "", confidence: 0.8 });
    const mock = createMockFetch([() => chatCompletion(content)]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Wait for results",
      snapshot: fullSnapshot(),
      recentActions: [],
    });

    expect(decision.operation).toBe("WAIT");
    expect(decision.targetIndex).toBeUndefined();
    const body = parseCallBody(mock, 0);
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.reasoning).toBeUndefined();
  });

  it("uses reasoning disabled fields for an OpenRouter endpoint", async () => {
    const content = JSON.stringify({ operation: "WAIT", targetIndex: "", confidence: 0.8 });
    const mock = createMockFetch([() => chatCompletion(content)]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://openrouter.ai/api/v1",
      model: "openai/gpt-4o-mini",
      fetchImpl: mock.fetchImpl,
    });

    await provider.decide({
      goal: "Wait for results",
      snapshot: fullSnapshot(),
      recentActions: [],
    });

    const body = parseCallBody(mock, 0);
    expect(body.reasoning).toEqual({ enabled: false });
    expect(body.thinking).toBeUndefined();
  });

  it("surfaces the HTTP error body when the decision model returns HTTP 400", async () => {
    const errorPayload = JSON.stringify({ error: { message: "Unknown model configured-model" } });
    const mock = createMockFetch([
      () => new Response(errorPayload, { status: 400, headers: { "content-type": "application/json" } }),
      () => new Response(errorPayload, { status: 400, headers: { "content-type": "application/json" } }),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Complete the checkout", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Decision model returned HTTP 400 (Unknown model configured-model); no action executed.");
    expect(mock.calls).toHaveLength(1);
  });

  it("falls back to json_object when strict json_schema returns HTTP 400 and caches fallback for later steps", async () => {
    const content = JSON.stringify({
      operation: "WAIT",
      targetIndex: "",
      confidence: 0.7,
      reason: "Loading results",
    });
    const mock = createMockFetch([
      () => statusResponse(400),
      () => chatCompletion(content),
      () => chatCompletion(content),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Wait for results",
      snapshot: fullSnapshot(),
      recentActions: [],
    });

    expect(decision).toMatchObject({
      operation: "WAIT",
      confidence: 0.7,
      reason: "Loading results",
      provider: "openai-compatible",
      model: "mock-model",
    });
    expect(decision.targetIndex).toBeUndefined();
    expect(mock.calls).toHaveLength(2);
    expect(parseCallBody(mock, 0).response_format.type).toBe("json_schema");
    expect(parseCallBody(mock, 1).response_format).toEqual({ type: "json_object" });
    expect(parseCallBody(mock, 1).reasoning).toBeUndefined();
    expect(parseCallBody(mock, 1).messages).toHaveLength(2);

    const secondDecision = await provider.decide({
      goal: "Wait for results",
      snapshot: fullSnapshot(),
      recentActions: [],
    });
    expect(secondDecision.operation).toBe("WAIT");
    expect(mock.calls).toHaveLength(3);
    expect(parseCallBody(mock, 2).response_format).toEqual({ type: "json_object" });
  });

  it("reports the fallback failure status when both response formats fail", async () => {
    const mock = createMockFetch([() => statusResponse(400), () => statusResponse(500)]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Wait for results", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Decision model returned HTTP 500 (request failed); no action executed.");
    expect(mock.calls).toHaveLength(2);
  });

  it("does not fall back for an HTTP status other than 400", async () => {
    const mock = createMockFetch([
      () => statusResponse(503),
      () => chatCompletion(JSON.stringify({ operation: "WAIT", targetIndex: "", confidence: 0.8 })),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Wait for results", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Decision model returned HTTP 503 (request failed); no action executed.");
    expect(mock.calls).toHaveLength(1);
  });

  it("rejects a hallucinated target index", async () => {
    const mock = createMockFetch([
      () => chatCompletion(JSON.stringify({ operation: "CLICK", targetIndex: "42", confidence: 0.9 })),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Complete the checkout", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Structured decision chose an invalid CLICK targetIndex: 42.");
  });

  it("rejects an invalid operation and non-JSON completion content", async () => {
    const invalidOperation = createMockFetch([
      () => chatCompletion(JSON.stringify({ operation: "DELETE", targetIndex: "", confidence: 0.9 })),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: invalidOperation.fetchImpl,
    });

    await expect(
      provider.decide({ goal: "Complete the checkout", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Structured decision chose an unavailable operation: DELETE.");

    const prose = createMockFetch([() => chatCompletion("I will click the checkout button")]);
    const proseProvider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: prose.fetchImpl,
    });
    await expect(
      proseProvider.decide({ goal: "Complete the checkout", snapshot: fullSnapshot(), recentActions: [] }),
    ).rejects.toThrow("Decision model returned non-JSON content; no action executed.");
  });

  it("validates constructor inputs", () => {
    expect(() => new OpenAiCompatibleDecisionProvider({ baseUrl: " ", model: "m" })).toThrow(
      "OpenAiCompatibleDecisionProvider requires a baseUrl.",
    );
    expect(() => new OpenAiCompatibleDecisionProvider({ baseUrl: "https://llm.example.test/v1", model: "  " })).toThrow(
      "OpenAiCompatibleDecisionProvider requires a model.",
    );
  });

  it("sends narrowed target candidates and rejects a target outside the narrowed head", async () => {
    const snapshot = narrowedClickSnapshot();
    const mock = createMockFetch([
      () => chatCompletion(JSON.stringify({ operation: "CLICK", targetIndex: "2", confidence: 0.91 }), "gpt-test"),
    ]);
    const provider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: mock.fetchImpl,
    });

    const decision = await provider.decide({
      goal: "Complete the checkout",
      snapshot,
      recentActions: [],
    });

    expect(decision).toMatchObject({ operation: "CLICK", targetIndex: "2", confidence: 0.91 });
    const body = parseCallBody(mock, 0);
    const userPayload = JSON.parse(body.messages[1].content);
    expect(userPayload.valid_operations).toEqual(["CLICK", "TYPE_TEXT", "SELECT", "WAIT", "DONE", "BLOCKED"]);
    expect(Object.keys(userPayload.targets.CLICK)).toEqual(["2"]);

    const invalidMock = createMockFetch([
      () => chatCompletion(JSON.stringify({ operation: "CLICK", targetIndex: "1", confidence: 0.9 })),
    ]);
    const invalidProvider = new OpenAiCompatibleDecisionProvider({
      baseUrl: "https://llm.example.test/v1",
      model: "configured-model",
      fetchImpl: invalidMock.fetchImpl,
    });

    await expect(
      invalidProvider.decide({ goal: "Complete the checkout", snapshot, recentActions: [] }),
    ).rejects.toThrow("Structured decision chose an invalid CLICK targetIndex: 1.");
  });
});

describe("validateStructuredDecision", () => {
  const validOperations: readonly UltrafastOperation[] = ["CLICK", "DONE"];
  const targetHeadIds = { CLICK: ["1"], TYPE_TEXT: [], SELECT: [] };

  it("accepts a valid decision and trims the reason", () => {
    expect(
      validateStructuredDecision(
        { operation: "CLICK", targetIndex: "1", confidence: 0.8, reason: "  Press it  " },
        validOperations,
        targetHeadIds,
      ),
    ).toEqual({ operation: "CLICK", targetIndex: "1", confidence: 0.8, reason: "Press it" });
    expect(
      validateStructuredDecision({ operation: "DONE", targetIndex: "", confidence: 1 }, validOperations, targetHeadIds),
    ).toEqual({ operation: "DONE", confidence: 1 });
  });

  it("rejects malformed payloads, missing operation and invalid confidence", () => {
    expect(() => validateStructuredDecision(null, validOperations, targetHeadIds)).toThrow(
      "Invalid structured decision; no action executed.",
    );
    expect(() => validateStructuredDecision({}, validOperations, targetHeadIds)).toThrow(
      "Invalid structured decision; no action executed.",
    );
    expect(() =>
      validateStructuredDecision(
        { operation: "CLICK", targetIndex: "1", confidence: 1.5 },
        validOperations,
        targetHeadIds,
      ),
    ).toThrow("Structured decision returned an invalid confidence.");
    expect(() =>
      validateStructuredDecision(
        { operation: "CLICK", targetIndex: "1", confidence: 0.8, reason: 5 },
        validOperations,
        targetHeadIds,
      ),
    ).toThrow("Structured decision returned an invalid reason.");
  });

  it("rejects invalid or missing target indexes and targets on non-target operations", () => {
    expect(() =>
      validateStructuredDecision(
        { operation: "CLICK", targetIndex: "9", confidence: 0.8 },
        validOperations,
        targetHeadIds,
      ),
    ).toThrow("Structured decision chose an invalid CLICK targetIndex: 9.");
    expect(() =>
      validateStructuredDecision(
        { operation: "CLICK", targetIndex: 5, confidence: 0.8 },
        validOperations,
        targetHeadIds,
      ),
    ).toThrow("Structured decision returned an invalid targetIndex.");
    expect(() =>
      validateStructuredDecision(
        { operation: "DONE", targetIndex: "1", confidence: 0.8 },
        validOperations,
        targetHeadIds,
      ),
    ).toThrow("Structured decision returned a targetIndex for non-target operation DONE.");
  });
});

describe("parseStrictTextHelperResponse", () => {
  it("returns the exact text from a single-key object", () => {
    expect(parseStrictTextHelperResponse('{"text":"Ada Lovelace"}')).toBe("Ada Lovelace");
  });

  it("rejects null, extra keys, non-string values, prose and empty or oversized text", () => {
    expect(() => parseStrictTextHelperResponse('{"text":null}')).toThrow(
      "Text helper returned no valid text value; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse('{"text":"Ada","other":1}')).toThrow(
      "Text helper response must contain only the text key; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse('{"text":42}')).toThrow(
      "Text helper returned no valid text value; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse("Ada Lovelace")).toThrow(
      "Text helper returned no valid JSON object; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse("{}")).toThrow(
      "Text helper response must contain only the text key; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse('{"text":"   "}')).toThrow(
      "Text helper returned empty text; nothing typed.",
    );
    expect(() => parseStrictTextHelperResponse(JSON.stringify({ text: "x".repeat(2001) }))).toThrow(
      "Text helper returned text that exceeds the limit; nothing typed.",
    );
  });
});

describe("OpenAiCompatibleTextHelper", () => {
  it("requests strict text JSON with reasoning disabled and sends the field context", async () => {
    const mock = createMockFetch([() => chatCompletion(JSON.stringify({ text: "Ada Lovelace" }))]);
    const helper = new OpenAiCompatibleTextHelper({
      baseUrl: "https://api.example.test/v1/",
      model: "small-model",
      apiKey: "text-key",
      fetchImpl: mock.fetchImpl,
    });

    const result = await helper.generateText(buildTextInput());

    expect(result.text).toBe("Ada Lovelace");
    expect(result.reused).toBe(false);
    expect(typeof result.latencyMs).toBe("number");
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe("https://api.example.test/v1/chat/completions");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer text-key");
    const body = parseCallBody(mock, 0);
    expect(body.model).toBe("small-model");
    expect(body.max_tokens).toBe(1024);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.reasoning).toBeUndefined();
    expect(body.thinking).toBeUndefined();
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("exactly one key, text");
    expect(body.messages[1].role).toBe("user");
    const context = JSON.parse(body.messages[1].content);
    expect(context.goal).toBe("Fill the full name");
    expect(context.field).toEqual({ label: "Full name", role: "textbox", value: "" });
    expect(context.page).toEqual({ title: "Checkout", text: "Name field" });
    expect(context.recent_actions).toHaveLength(1);
    expect(context.recent_actions[0]).toEqual({
      operation: "CLICK",
      target_index: "2",
      label: "Full name",
      page_changed: true,
    });
  });

  it("uses thinking disabled fields for a DeepSeek endpoint", async () => {
    const mock = createMockFetch([() => chatCompletion(JSON.stringify({ text: "Ada" }))]);
    const helper = new OpenAiCompatibleTextHelper({
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      fetchImpl: mock.fetchImpl,
    });

    const result = await helper.generateText(buildTextInput());

    expect(result.text).toBe("Ada");
    const body = parseCallBody(mock, 0);
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.reasoning).toBeUndefined();
  });

  it("reuses pending text on an unchanged retry and refetches after clear or an input change", async () => {
    const mock = createMockFetch([
      () => chatCompletion(JSON.stringify({ text: "Ada" })),
      () => chatCompletion(JSON.stringify({ text: "Grace" })),
      () => chatCompletion(JSON.stringify({ text: "Lin" })),
    ]);
    const helper = new OpenAiCompatibleTextHelper({
      baseUrl: "https://api.example.test/v1",
      model: "small-model",
      fetchImpl: mock.fetchImpl,
    });

    const first = await helper.generateText(buildTextInput());
    const retry = await helper.generateText(buildTextInput());

    expect(first).toMatchObject({ text: "Ada", reused: false });
    expect(retry).toMatchObject({ text: "Ada", reused: true, latencyMs: 0 });
    expect(mock.calls).toHaveLength(1);

    const changedInput = buildTextInput({ value: "existing" });
    const changed = await helper.generateText(changedInput);
    expect(changed).toMatchObject({ text: "Grace", reused: false });
    expect(mock.calls).toHaveLength(2);

    const repeated = await helper.generateText(buildTextInput({ value: "existing" }));
    expect(repeated).toMatchObject({ text: "Grace", reused: true });
    expect(mock.calls).toHaveLength(2);

    helper.clearPendingText();
    const afterClear = await helper.generateText(changedInput);
    expect(afterClear).toMatchObject({ text: "Lin", reused: false });
    expect(mock.calls).toHaveLength(3);
  });

  it("rejects HTTP and malformed responses without caching them", async () => {
    const mock = createMockFetch([
      () => statusResponse(429),
      () => chatCompletion("not json"),
      () => chatCompletion(JSON.stringify({ text: "Ada" })),
    ]);
    const helper = new OpenAiCompatibleTextHelper({
      baseUrl: "https://api.example.test/v1",
      model: "small-model",
      fetchImpl: mock.fetchImpl,
    });

    await expect(helper.generateText(buildTextInput())).rejects.toThrow(
      "Text helper returned HTTP 429 (request failed); no action executed.",
    );
    await expect(helper.generateText(buildTextInput())).rejects.toThrow(
      "Text helper returned no valid JSON object; nothing typed.",
    );
    const recovered = await helper.generateText(buildTextInput());
    expect(recovered).toMatchObject({ text: "Ada", reused: false });
    expect(mock.calls).toHaveLength(3);
  });

  it("validates constructor inputs", () => {
    expect(() => new OpenAiCompatibleTextHelper({ baseUrl: "", model: "m" })).toThrow(
      "OpenAiCompatibleTextHelper requires a baseUrl.",
    );
    expect(() => new OpenAiCompatibleTextHelper({ baseUrl: "https://api.example.test/v1", model: " " })).toThrow(
      "OpenAiCompatibleTextHelper requires a model.",
    );
  });
});

describe("createDefaultUltrafastPolicy", () => {
  it("prefers TypeSafe Jev when TYPESAFE_API_KEY is set and uses fallback settings for the text helper", async () => {
    const mock = createMockFetch([
      () => new Response(JSON.stringify(doneResponseBody("jev-m")), { status: 200 }),
      () => chatCompletion(JSON.stringify({ text: "Ada" })),
    ]);
    const policy = createDefaultUltrafastPolicy(
      {
        TYPESAFE_API_KEY: "ts-key",
        TYPESAFE_BASE_URL: "https://typesafe.example.test/v1",
        TYPESAFE_MODEL: "jev-m",
        ULTRAFAST_FALLBACK_BASE_URL: "https://fallback.example.test/v1/",
        ULTRAFAST_FALLBACK_MODEL: "fallback-m",
        ULTRAFAST_FALLBACK_API_KEY: "fk",
      },
      mock.fetchImpl,
    );

    expect(policy.decisionProvider.name).toBe("typesafe-jev");
    expect(policy.textHelper).toBeInstanceOf(OpenAiCompatibleTextHelper);

    const decision = await policy.decisionProvider.decide({
      goal: "Verify checkout",
      snapshot: createSnapshot([]),
      recentActions: [],
    });
    expect(decision.operation).toBe("DONE");
    expect(decision.provider).toBe("typesafe-jev");
    expect(mock.calls[0]?.url).toBe("https://typesafe.example.test/v1");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer ts-key");
    expect(parseCallBody(mock, 0).model).toBe("jev-m");

    const text = await textHelperOf(policy).generateText(buildTextInput());
    expect(text.text).toBe("Ada");
    expect(mock.calls[1]?.url).toBe("https://fallback.example.test/v1/chat/completions");
    expect(callHeaders(mock, 1).get("authorization")).toBe("Bearer fk");
    expect(parseCallBody(mock, 1).model).toBe("fallback-m");
  });

  it("selects the OpenAI-compatible fallback when TYPESAFE_API_KEY is absent", async () => {
    const mock = createMockFetch([
      () => chatCompletion(JSON.stringify({ operation: "WAIT", targetIndex: "", confidence: 0.8, reason: "Loading" })),
      () => chatCompletion(JSON.stringify({ text: "Ada" })),
    ]);
    const policy = createDefaultUltrafastPolicy(
      {
        ULTRAFAST_FALLBACK_BASE_URL: "https://local.example.test:11434/v1/",
        ULTRAFAST_FALLBACK_MODEL: "qwen",
        ULTRAFAST_FALLBACK_API_KEY: "fk",
      },
      mock.fetchImpl,
    );

    expect(policy.decisionProvider.name).toBe("openai-compatible");

    const decision = await policy.decisionProvider.decide({
      goal: "Wait for results",
      snapshot: createSnapshot([]),
      recentActions: [],
    });
    expect(decision).toMatchObject({ operation: "WAIT", provider: "openai-compatible" });
    expect(mock.calls[0]?.url).toBe("https://local.example.test:11434/v1/chat/completions");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer fk");
    expect(parseCallBody(mock, 0).model).toBe("qwen");

    const text = await textHelperOf(policy).generateText(buildTextInput());
    expect(text.text).toBe("Ada");
    expect(mock.calls[1]?.url).toBe("https://local.example.test:11434/v1/chat/completions");
    expect(callHeaders(mock, 1).get("authorization")).toBe("Bearer fk");
    expect(parseCallBody(mock, 1).model).toBe("qwen");
  });

  it("uses dedicated ultrafast text settings ahead of the fallback settings", async () => {
    const mock = createMockFetch([() => chatCompletion(JSON.stringify({ text: "Ada" }))]);
    const policy = createDefaultUltrafastPolicy(
      {
        TYPESAFE_API_KEY: "ts-key",
        TYPESAFE_BASE_URL: "https://typesafe.example.test/v1",
        TYPESAFE_MODEL: "jev-m",
        ULTRAFAST_TEXT_BASE_URL: "https://text.example.test/v1/",
        ULTRAFAST_TEXT_MODEL: "text-m",
        ULTRAFAST_TEXT_API_KEY: "text-key",
        ULTRAFAST_FALLBACK_BASE_URL: "https://fallback.example.test/v1",
        ULTRAFAST_FALLBACK_MODEL: "fallback-m",
        ULTRAFAST_FALLBACK_API_KEY: "fk",
      },
      mock.fetchImpl,
    );

    expect(policy.decisionProvider.name).toBe("typesafe-jev");
    const result = await textHelperOf(policy).generateText(buildTextInput());
    expect(result.text).toBe("Ada");
    expect(mock.calls[0]?.url).toBe("https://text.example.test/v1/chat/completions");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer text-key");
    expect(parseCallBody(mock, 0).model).toBe("text-m");
  });

  it("uses runtime fallback settings for an OpenAI-compatible text helper before environment variables", async () => {
    const mock = createMockFetch([() => chatCompletion(JSON.stringify({ text: "Ada" }))]);
    const policy = createDefaultUltrafastPolicy(
      {
        TYPESAFE_API_KEY: "ts-key",
        ULTRAFAST_TEXT_BASE_URL: "https://env-text.example.test/v1",
        ULTRAFAST_TEXT_MODEL: "env-text-m",
        ULTRAFAST_TEXT_API_KEY: "env-key",
      },
      mock.fetchImpl,
      {
        provider: "typesafe-jev",
        typesafeApiKey: "ts-key",
        textSource: "openai-compatible",
        fallbackBaseUrl: "https://runtime-text.example.test/v1/",
        fallbackModel: "runtime-text-m",
        fallbackApiKey: "runtime-key",
      },
    );

    expect(policy.textHelper).toBeInstanceOf(OpenAiCompatibleTextHelper);
    const result = await textHelperOf(policy).generateText(buildTextInput());
    expect(result.text).toBe("Ada");
    expect(mock.calls[0]?.url).toBe("https://runtime-text.example.test/v1/chat/completions");
    expect(callHeaders(mock, 0).get("authorization")).toBe("Bearer runtime-key");
    expect(parseCallBody(mock, 0).model).toBe("runtime-text-m");
  });

  it("leaves the text helper unset instead of throwing when it is not configured", () => {
    expect(() =>
      createDefaultUltrafastPolicy({
        ULTRAFAST_TEXT_BASE_URL: "https://text.example.test/v1",
        ULTRAFAST_TEXT_MODEL: "text-m",
      }),
    ).toThrow("No ultrafast decision provider is configured.");
    const missing = createDefaultUltrafastPolicy({ TYPESAFE_API_KEY: "ts-key" });
    expect(missing.textHelper).toBeUndefined();
    const incomplete = createDefaultUltrafastPolicy({
      TYPESAFE_API_KEY: "ts-key",
      ULTRAFAST_FALLBACK_BASE_URL: "https://fallback.example.test/v1",
    });
    expect(incomplete.textHelper).toBeUndefined();
  });

  it("returns no OpenAI-compatible helper when the runtime text source is agent or OpenBot provider", () => {
    for (const textSource of ["agent", "openbot-provider"] as const) {
      const policy = createDefaultUltrafastPolicy(
        {
          TYPESAFE_API_KEY: "ts-key",
          ULTRAFAST_TEXT_BASE_URL: "https://text.example.test/v1",
          ULTRAFAST_TEXT_MODEL: "m",
        },
        undefined,
        {
          provider: "typesafe-jev",
          typesafeApiKey: "ts-key",
          textSource,
          ...(textSource === "openbot-provider" ? { textProvider: "codex", textProviderModel: "gpt-5" } : {}),
        },
      );
      expect(policy.decisionProvider.name).toBe("typesafe-jev");
      expect(policy.textHelper).toBeUndefined();
    }
  });
});

describe("OpenBotProviderTextHelper", () => {
  it("formats the system prompt and field context for generateTextWithoutTools and parses fenced JSON", async () => {
    const calls: { readonly target: unknown; readonly prompt: string; readonly signal: AbortSignal | undefined }[] = [];
    const target = { kind: "provider", provider: "codex", model: "gpt-5-mini", accountId: "account-1" } as const;
    const signal = new AbortController().signal;
    const helper = new OpenBotProviderTextHelper({
      target,
      generate: async (receivedTarget, prompt, receivedSignal) => {
        calls.push({ target: receivedTarget, prompt, signal: receivedSignal });
        return '```json\n{"text":"Ada Lovelace"}\n```';
      },
    });

    const result = await helper.generateText(buildTextInput(), signal);

    expect(result.text).toBe("Ada Lovelace");
    expect(result.reused).toBe(false);
    expect(typeof result.latencyMs).toBe("number");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.target).toEqual(target);
    expect(calls[0]?.signal).toBe(signal);
    const prompt = calls[0]?.prompt ?? "";
    expect(prompt).toContain("Return a JSON object with exactly one key, text");
    expect(prompt).toContain("NEVER parenthesized combinations");
    expect(prompt).toContain('"goal":"Fill the full name"');
    expect(prompt).toContain('"label":"Full name"');
    expect(prompt).toContain('"recent_actions"');
  });

  it("reuses pending text for the same context and refetches after clear or an input change", async () => {
    let calls = 0;
    const helper = new OpenBotProviderTextHelper({
      target: { kind: "agent", agentId: "agent-1", threadId: "thread-1" },
      generate: async () => {
        calls += 1;
        return JSON.stringify({ text: calls === 1 ? "Ada" : calls === 2 ? "Grace" : "Lin" });
      },
    });

    const first = await helper.generateText(buildTextInput());
    const retry = await helper.generateText(buildTextInput());
    expect(first).toMatchObject({ text: "Ada", reused: false });
    expect(retry).toMatchObject({ text: "Ada", reused: true, latencyMs: 0 });
    expect(calls).toBe(1);

    const changed = await helper.generateText(buildTextInput({ value: "existing" }));
    expect(changed).toMatchObject({ text: "Grace", reused: false });
    const repeated = await helper.generateText(buildTextInput({ value: "existing" }));
    expect(repeated).toMatchObject({ text: "Grace", reused: true });
    expect(calls).toBe(2);

    helper.clearPendingText();
    const afterClear = await helper.generateText(buildTextInput({ value: "existing" }));
    expect(afterClear).toMatchObject({ text: "Lin", reused: false });
    expect(calls).toBe(3);
  });

  it("enforces the strict text schema on responses with extra keys, null or prose", async () => {
    const responses = ['{"text":"Ada","other":1}', '{"text":null}', "no json here"];
    for (const response of responses) {
      const helper = new OpenBotProviderTextHelper({
        target: { kind: "agent", agentId: "agent-1", threadId: "thread-1" },
        generate: async () => response,
      });
      await expect(helper.generateText(buildTextInput())).rejects.toThrow();
    }
  });
});

describe("parseTextHelperResponse", () => {
  it("extracts a JSON object from fences or surrounding prose and still validates it", () => {
    expect(parseTextHelperResponse('```json\n{"text":"Ada"}\n```')).toBe("Ada");
    expect(parseTextHelperResponse('Here is the answer: {"text":"Grace"}')).toBe("Grace");
    expect(() => parseTextHelperResponse('{"text":"Ada","extra":true}')).toThrow(
      "Text helper response must contain only the text key; nothing typed.",
    );
    expect(() => parseTextHelperResponse("Ada")).toThrow("Text helper returned no valid JSON object; nothing typed.");
  });
});

describe("extractDeterministicLiteralText", () => {
  it("extracts a single quoted literal for an ordinary text field", () => {
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: 'Enter "Chan Tai Man" into Full name and click Submit',
      }),
    ).toBe("Chan Tai Man");
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: "將城市設為「東京」並搜尋",
        field: { label: "城市", role: "combobox", value: "" },
      }),
    ).toBe("東京");
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: "旅客姓名填「Chan Tai Man」，點擊「繼續」",
        field: { label: "旅客姓名", role: "textbox", value: "" },
      }),
    ).toBe("Chan Tai Man");
  });

  it("matches the field-specific literal in a multi-field goal", () => {
    const goal = "在「姓名」輸入「Chan Tai Man」，在「城市」輸入「東京」，然後點擊「提交」";
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal,
        field: { label: "姓名", role: "textbox", value: "" },
      }),
    ).toBe("Chan Tai Man");
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal,
        field: { label: "城市", role: "combobox", value: "" },
      }),
    ).toBe("東京");
  });

  it("returns null for non-typing quotes, sensitive fields, transformation goals, or ambiguous literals", () => {
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: 'Type the user name and click "Submit"',
      }),
    ).toBeNull();
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: 'Enter "hunter2" into Password',
        field: { label: "Password", role: "textbox", value: "" },
      }),
    ).toBeNull();
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: 'Summarize "Quarterly report" into Notes',
        field: { label: "Notes", role: "textbox", value: "" },
      }),
    ).toBeNull();
    expect(
      extractDeterministicLiteralText({
        ...buildTextInput(),
        goal: 'Enter "Alpha" and "Beta"',
        field: { label: "Query", role: "textbox", value: "" },
      }),
    ).toBeNull();
  });
});
