import { randomBytes, timingSafeEqual } from "node:crypto";
import { chmod, mkdir, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentDefaults,
  type AgentInstructionsFile,
  type AgentModelChoice,
  type AgentModelOption,
  type AgentSummary,
  agentAutomationAllowed,
  type CreateRoutineInput,
  type DeleteRoutineInput,
  isAgentModel,
  isAgentProvider,
  isProviderAccountId,
  isReasoningEffort,
  type QueueDelivery,
  type Routine,
  type RoutineRun,
  type SaveAgentInstructionsInput,
  type UpdateAgentInput,
  type UpdateRoutineInput,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { ContextResetBusyError } from "@openbot/contracts/team-protocol/context-reset-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, type LogValue, registerSecretValue, toLogValue } from "@openbot/logging";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import { Effect, Exit, Schema, Scope, Semaphore } from "effect";
import { AgentSettingsRefused } from "../backend/agent/agent-settings-refused";
import { ForbiddenAttentionAnswer, InactiveAttentionRequest } from "../backend/agent/inactive-attention-request";
import {
  type ModelRequest,
  type ProviderStatusRow,
  requestedRuntime,
  requestModels,
  requireRunnableChange,
} from "../backend/agent/model-tools";
import type { AgentLifecycleFailed, AgentService } from "../backend/agent-service";
import { writeFileAtomically } from "../backend/atomic-json-file";
import { AUTOMATION_HEADERS_FILE, AUTOMATION_TOKEN_FILE, AUTOMATION_URL_FILE } from "../backend/automation-command";
import { causeHelpers, runCauseEffect } from "../backend/effect-boundary";
import { AgentInstructionsRefusedError } from "./agent-instructions-files";
import { readBodyWithin } from "./http-body";
import { parseCreateRoutine, parseUpdateRoutine } from "./ipc/agent-inputs";
import { listenLoopback } from "./listen-loopback";
import { HttpError } from "./team-api/http-error";
import { approvalDecision, promptAnswers } from "./team-api/request-helpers";

const logger = createOpenBotLogger("automation");

const HOUR_MS = 60 * 60 * 1000;
const BODY_LIMIT_BYTES = 32 * 1024;
const RUN_PATH = /^\/v1\/agents\/([^/]+)\/routines\/([^/]+)\/run$/;
const INSTRUCTIONS_BODY_LIMIT_BYTES = 256 * 1024;
const AGENT_PATH =
  /^\/v1\/agents\/([^/]+)\/(messages|pending|settings|profile|instructions|agents|routines|context\/clear|deliveries\/([^/]+)|prompts\/([^/]+)\/answer|approvals\/([^/]+)\/respond|routines\/([^/]+)\/delete|routines\/([^/]+))$/;
const ENDED_DELIVERY_STATUSES: ReadonlySet<QueueDelivery["status"]> = new Set([
  "completed",
  "failed",
  "interrupted",
  "cancelled",
]);

class AutomationServerFailed extends Schema.TaggedError<AutomationServerFailed>()("AutomationServerFailed", {
  cause: Schema.Defect(),
}) {}

const { io: automationIO, rewrap: toAutomationServerFailed } = causeHelpers(AutomationServerFailed);

export type UpdatedAgent = Pick<
  AgentSummary,
  "id" | "name" | "title" | "description" | "provider" | "model" | "reasoningEffort" | "providerAccountId"
>;

export interface AutomationTeammateInput {
  parentId: string;
  name: string;
  description: string;
  title?: string;
  initialMessage: string;
  operationId?: string;
  runtime: Pick<UpdateAgentInput, "provider" | "model" | "reasoningEffort"> & { providerAccountId?: string };
}

export interface AutomationServerOptions {
  root: string;
  listAgents: () => readonly Pick<
    AgentSummary,
    "id" | "name" | "allowAutomation" | "provider" | "model" | "reasoningEffort" | "providerAccountId"
  >[];
  agentDefaults: () => AgentDefaults;
  agentModels: (choice: Pick<AgentModelChoice, "provider" | "providerAccountId">) => AgentModelOption[];
  poolModel: (provider: AgentModelOption["provider"], model: string) => AgentModelOption | undefined;
  providerStatuses: () => readonly ProviderStatusRow[];
  listRoutines: (agentId: string) => readonly Routine[];
  createRoutine: (input: CreateRoutineInput) => Routine;
  updateRoutine: (input: UpdateRoutineInput) => Routine;
  deleteRoutine: (input: DeleteRoutineInput) => Effect.Effect<void, { readonly cause: unknown }>;
  readInstructions: (agentId: string) => Promise<AgentInstructionsFile>;
  saveInstructions: (input: SaveAgentInstructionsInput) => Promise<AgentInstructionsFile>;
  createTeammate: (input: AutomationTeammateInput) => Effect.Effect<UpdatedAgent, { readonly cause: unknown }>;
  runRoutine: (input: {
    agentId: string;
    routineId: string;
    payload: string;
    waitId?: string;
  }) => Effect.Effect<Pick<RoutineRun, "id" | "deliveryId">, AgentLifecycleFailed>;
  now?: () => number;
  sendMessage: AgentService["sendQueuedMessage"];
  getLocalAttention: AgentService["getLocalAttention"];
  respondToLocalAttention: AgentService["respondToLocalAttention"];
  delivery: (deliveryId: string) => Pick<QueueDelivery, "recipientAgentId" | "status" | "turnId" | "error"> | null;
  turnAnswer: (agentId: string, turnId: string) => string | null;
  updateAgent: (input: UpdateAgentInput) => Effect.Effect<UpdatedAgent, { readonly cause: unknown }>;
  clearAgentContext: (agentId: string) => Effect.Effect<void, { readonly cause: unknown }>;
}

export class AutomationServer {
  readonly #options: AutomationServerOptions;
  readonly #now: () => number;
  readonly #runs = new Map<string, number[]>();
  #server: Server | null = null;
  #port = 0;
  #token: Buffer = Buffer.alloc(0);
  readonly #lock = Semaphore.makeUnsafe(1);
  readonly #scope = Scope.makeUnsafe();
  #stopped = false;
  #filesClean = false;

  constructor(options: AutomationServerOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
  }

  readonly sync = Effect.fn("AutomationServer.sync")(function* (this: AutomationServer) {
    yield* this.#step(
      Effect.suspend(() => {
        const wanted =
          !this.#stopped &&
          this.#options.listAgents().some((agent) => agentAutomationAllowed(agent, this.#options.agentDefaults()));
        if (wanted && !this.#server) return this.#start();
        if (!wanted) return this.#close();
        return Effect.void;
      }),
    );
  }).bind(this);

  readonly requestSync = Effect.fn("AutomationServer.requestSync")(function* (this: AutomationServer) {
    yield* Effect.forkIn(this.sync(), this.#scope, { startImmediately: true });
  }).bind(this);

  readonly removeStaleFiles = Effect.fn("AutomationServer.removeStaleFiles")(function* (this: AutomationServer) {
    yield* this.#step(this.#close());
  }).bind(this);

  readonly stop = Effect.fn("AutomationServer.stop")(function* (this: AutomationServer) {
    this.#stopped = true;
    yield* Scope.close(this.#scope, Exit.void);
    yield* this.#step(this.#close());
  }).bind(this);

  #step(step: Effect.Effect<void, AutomationServerFailed>): Effect.Effect<void> {
    return this.#lock.withPermit(
      step.pipe(
        Effect.catch((error) =>
          Effect.sync(() => logger.warn("The automation server could not change state.", error.cause)),
        ),
        Effect.uninterruptible,
      ),
    );
  }

  readonly #start = Effect.fn("AutomationServer.start")(function* (this: AutomationServer) {
    const token = randomBytes(32).toString("base64url");
    registerSecretValue(token);
    const server = createServer((request, response) => void this.#handle(request, response));
    const port = yield* automationIO(() =>
      listenLoopback(server, () => new Error("Unable to bind the automation server.")),
    );
    this.#server = server;
    this.#port = port;
    this.#token = Buffer.from(token);
    this.#filesClean = false;
    const { root } = this.#options;
    yield* Effect.gen(function* () {
      yield* automationIO(() => mkdir(root, { recursive: true, mode: 0o700 }));
      if (process.platform !== "win32") yield* automationIO(() => chmod(root, 0o700));
      yield* writeAutomationFile(join(root, AUTOMATION_TOKEN_FILE), token);
      yield* writeAutomationFile(join(root, AUTOMATION_HEADERS_FILE), `Authorization: Bearer ${token}\n`);
      yield* writeAutomationFile(join(root, AUTOMATION_URL_FILE), `http://127.0.0.1:${port}`);
    }).pipe(Effect.catch((error) => Effect.andThen(this.#close(), Effect.fail(error))));
    logger.info(`The automation server listens on port ${this.#port}.`);
  }).bind(this);

  readonly #close = Effect.fn("AutomationServer.close")(function* (this: AutomationServer) {
    const server = this.#server;
    if (!server && this.#filesClean) return;
    this.#server = null;
    this.#token = Buffer.alloc(0);
    this.#runs.clear();
    const { root } = this.#options;
    yield* automationIO(() =>
      Promise.all(
        [AUTOMATION_URL_FILE, AUTOMATION_TOKEN_FILE, AUTOMATION_HEADERS_FILE].map((name) =>
          rm(join(root, name), { force: true }),
        ),
      ),
    );
    this.#filesClean = true;
    if (!server) return;
    server.closeAllConnections();
    yield* Effect.callback<void>((resume) => {
      server.close(() => resume(Effect.void));
    });
    logger.info("The automation server stopped.");
  }).bind(this);

  async #handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    try {
      if (request.headers.host !== `127.0.0.1:${this.#port}` || request.headers.origin !== undefined) {
        return send(response, 403, { error: "forbidden" });
      }
      if (!this.#authorized(request.headers.authorization)) return send(response, 401, { error: "unauthorized" });
      const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
      if (path === "/v1/agents") {
        if (request.method !== "GET") return send(response, 405, { error: "method not allowed" });
        return send(response, 200, this.#listAgents());
      }
      const agentMatch = AGENT_PATH.exec(path);
      if (agentMatch?.[1] && agentMatch[2]) {
        const agentId = decodePathPart(agentMatch[1]);
        if (agentId === null) return send(response, 404, { error: "not found" });
        await this.#agentRequest(
          request,
          response,
          agentId,
          agentMatch[2],
          agentMatch[3] ?? agentMatch[4] ?? agentMatch[5] ?? agentMatch[6] ?? agentMatch[7],
        );
        return;
      }
      const match = RUN_PATH.exec(path);
      if (!match?.[1] || !match[2]) return send(response, 404, { error: "not found" });
      if (request.method !== "POST") return send(response, 405, { error: "method not allowed" });
      const agentId = decodePathPart(match[1]);
      const routineId = decodePathPart(match[2]);
      if (agentId === null || routineId === null) return send(response, 404, { error: "not found" });
      await this.#run(request, response, agentId, routineId);
    } catch (error) {
      if (error instanceof HttpError) return send(response, error.status, { error: error.message });
      if (error instanceof InactiveAttentionRequest) return send(response, 409, { error: error.message });
      if (error instanceof ForbiddenAttentionAnswer) return send(response, 403, { error: error.message });
      if (error instanceof AgentSettingsRefused) return send(response, 409, { error: error.message });
      if (error instanceof ContextResetBusyError) return send(response, 409, { error: error.message });
      if (error instanceof AgentInstructionsRefusedError) return send(response, 409, { error: error.message });
      if (error instanceof RoutineInputError) return send(response, 400, { error: error.message });
      logger.warn("An automation request failed.", error);
      if (!response.headersSent) send(response, 500, { error: "internal error" });
    }
  }

  async #agentRequest(
    request: IncomingMessage,
    response: ServerResponse,
    agentId: string,
    route: string,
    encodedRequestId: string | undefined,
  ): Promise<void> {
    this.#requireAgent(agentId);
    if (route.startsWith("deliveries/")) {
      if (request.method !== "GET") return send(response, 405, { error: "method not allowed" });
      const deliveryId = encodedRequestId === undefined ? null : decodePathPart(encodedRequestId);
      if (!deliveryId) return send(response, 404, { error: "not found" });
      return send(response, 200, this.#deliveryResult(agentId, deliveryId));
    }
    if (route === "pending") {
      if (request.method !== "GET") return send(response, 405, { error: "method not allowed" });
      const pending = this.#options.getLocalAttention(agentId);
      return send(response, 200, {
        ...pending,
        prompts: pending.prompts.map((prompt) => ({
          ...prompt,
          questions: prompt.requiresOpenBot
            ? []
            : prompt.questions.map(({ id, header, question, detail, options, multiSelect }) => ({
                id,
                header,
                question,
                ...(detail ? { detail } : {}),
                options,
                ...(multiSelect ? { multiSelect: true } : {}),
              })),
        })),
      });
    }
    if (request.method === "GET" && route === "instructions")
      return send(response, 200, await this.#options.readInstructions(agentId));
    if (request.method === "GET" && route === "routines")
      return send(response, 200, this.#options.listRoutines(agentId));
    if (request.method !== "POST") return send(response, 405, { error: "method not allowed" });
    if (route === "context/clear") {
      await runCauseEffect(this.#options.clearAgentContext(agentId));
      logger.info(`A local script started a new chat with agent ${agentId}.`);
      return send(response, 200, { ok: true });
    }
    const routineId = route.startsWith("routines/") ? decodeRequestId(encodedRequestId) : null;
    if (routineId !== null && route.split("/").length === 3) {
      await runCauseEffect(this.#options.deleteRoutine({ agentId, routineId }));
      logger.info(`A local script deleted routine ${routineId} of agent ${agentId}.`);
      return send(response, 200, { ok: true });
    }
    const value = await readJson(request, route === "instructions" ? INSTRUCTIONS_BODY_LIMIT_BYTES : BODY_LIMIT_BYTES);
    const agent = this.#requireAgent(agentId);
    if (route === "profile") {
      const updated = await runCauseEffect(this.#options.updateAgent({ agentId, ...profileRequest(value) }));
      logger.info(`A local script changed the profile of agent ${agentId}.`);
      return send(response, 200, {
        id: updated.id,
        name: updated.name,
        title: updated.title,
        description: updated.description,
      });
    }
    if (route === "instructions") {
      const text = value.text;
      if (!isString(text) || text.length > INPUT_LIMITS.agentInstructionsFile)
        throw new HttpError(400, "text is invalid.");
      if (value.expected !== undefined && !isString(value.expected)) throw new HttpError(400, "expected is invalid.");
      const current = (await this.#options.readInstructions(agentId)).text;
      const shown = shownText(current);
      if (hiddenMasks(current, shown).some((mask) => text.includes(mask)))
        throw new HttpError(409, sourceText("error.agent.instructionsHiddenSecrets"));
      const expected = value.expected === undefined || value.expected === shown ? current : value.expected;
      const file = await this.#options.saveInstructions({ agentId, text, expected });
      logger.info(`A local script changed the instructions of agent ${agentId}.`);
      return send(response, 200, file);
    }
    if (route === "routines") {
      const routine = this.#options.createRoutine(
        decodeInput(parseCreateRoutine, { active: true, timezone: serverTimezone(), ...value, agentId }),
      );
      logger.info(`A local script created routine ${routine.id} of agent ${agentId}.`);
      return send(response, 201, routine);
    }
    if (routineId !== null) {
      const routine = this.#options.updateRoutine(decodeInput(parseUpdateRoutine, { ...value, agentId, routineId }));
      logger.info(`A local script changed routine ${routineId} of agent ${agentId}.`);
      return send(response, 200, routine);
    }
    if (route === "agents") return this.#createTeammate(response, agent, value);
    if (route === "settings") {
      const { runtime, providerAccountId } = settingsRequest(value);
      const statuses = this.#options.providerStatuses();
      const requested = requestedRuntime(
        agent,
        runtime,
        requestModels(agent, { ...runtime, providerAccountId }, this.#options),
        statuses,
      );
      requireRunnableChange(agent, requested, statuses);
      const input: UpdateAgentInput = {
        agentId,
        ...requested,
        ...(providerAccountId === undefined ? {} : { providerAccountId }),
      };
      const updated = await runCauseEffect(this.#options.updateAgent(input));
      logger.info(`A local script changed the settings of agent ${agentId}.`);
      return send(response, 200, {
        id: updated.id,
        name: updated.name,
        provider: updated.provider,
        model: updated.model,
        reasoningEffort: updated.reasoningEffort,
        providerAccountId: updated.providerAccountId ?? null,
      });
    }
    if (route === "messages") {
      const text = requiredString(value, "text", INPUT_LIMITS.messageText);
      const clientMessageId = requiredString(value, "clientMessageId", INPUT_LIMITS.identifier);
      const now = this.#takeSlot(agentId);
      try {
        const receipt = await runCauseEffect(
          this.#options.sendMessage({ agentId, text, clientMessageId: `automation:${clientMessageId}` }),
        );
        return send(response, 202, receipt);
      } catch (error) {
        this.#releaseSlot(agentId, now);
        throw error;
      }
    }
    const requestId = decodeRequestId(encodedRequestId);
    const input = route.startsWith("prompts/")
      ? { kind: "prompt" as const, requestId, answers: promptAnswers(value.answers) }
      : { kind: "approval" as const, requestId, decision: approvalDecision(value.decision) };
    await runCauseEffect(this.#options.respondToLocalAttention(agentId, input));
    send(response, 200, { ok: true });
  }

  async #createTeammate(
    response: ServerResponse,
    parent: ReturnType<AutomationServerOptions["listAgents"]>[number],
    value: DynamicRecord,
  ): Promise<void> {
    requireOnlyKeys(value, TEAMMATE_KEYS);
    const runtime = runtimeRequest(value);
    const { title, operationId } = value;
    const statuses = this.#options.providerStatuses();
    const requested = requestedRuntime(parent, runtime, requestModels(parent, runtime, this.#options), statuses);
    requireRunnableChange(parent, requested, statuses);
    const input: AutomationTeammateInput = {
      parentId: parent.id,
      name: requiredString(value, "name", INPUT_LIMITS.agentName),
      description: requiredString(value, "description", INPUT_LIMITS.agentDescription),
      initialMessage: requiredString(value, "initialMessage", INPUT_LIMITS.messageText),
      ...(title === undefined ? {} : { title: requiredString(value, "title", INPUT_LIMITS.agentTitle) }),
      ...(operationId === undefined
        ? {}
        : { operationId: `automation:${requiredString(value, "operationId", INPUT_LIMITS.identifier)}` }),
      runtime:
        requested.provider === parent.provider && parent.providerAccountId
          ? { ...requested, providerAccountId: parent.providerAccountId }
          : requested,
    };
    const now = this.#takeSlot(parent.id);
    let created: UpdatedAgent;
    try {
      created = await runCauseEffect(this.#options.createTeammate(input));
    } catch (error) {
      this.#releaseSlot(parent.id, now);
      throw error;
    }
    logger.info(`A local script created agent ${created.id} as a teammate of agent ${parent.id}.`);
    const localScripts = this.#options
      .listAgents()
      .some((agent) => agent.id === created.id && agentAutomationAllowed(agent, this.#options.agentDefaults()));
    send(response, 201, {
      id: created.id,
      name: created.name,
      title: created.title,
      description: created.description,
      provider: created.provider,
      model: created.model,
      reasoningEffort: created.reasoningEffort,
      providerAccountId: created.providerAccountId ?? null,
      localScripts,
    });
  }

  #deliveryResult(agentId: string, deliveryId: string) {
    const delivery = this.#options.delivery(deliveryId);
    if (!delivery || delivery.recipientAgentId !== agentId) throw new HttpError(404, "not found");
    const ended = ENDED_DELIVERY_STATUSES.has(delivery.status);
    return {
      id: deliveryId,
      status: delivery.status,
      turnId: delivery.turnId,
      error: delivery.error,
      answer: ended && delivery.turnId ? this.#options.turnAnswer(agentId, delivery.turnId) : null,
    };
  }

  #requireAgent(agentId: string, routine = false) {
    const agent = this.#options.listAgents().find((candidate) => candidate.id === agentId);
    if (!agent) throw new HttpError(404, "not found");
    if (!agentAutomationAllowed(agent, this.#options.agentDefaults()))
      throw new HttpError(
        403,
        routine ? sourceText("error.agent.automationOff") : sourceText("error.agent.localScriptsOff"),
      );
    return agent;
  }

  async #run(request: IncomingMessage, response: ServerResponse, agentId: string, routineId: string): Promise<void> {
    const value = await readJson(request);
    const payload = value.payload ?? "";
    if (!isString(payload)) return send(response, 400, { error: "payload must be a string." });
    const waitId = value.waitId;
    if (waitId !== undefined && (!isString(waitId) || !waitId || waitId.length > INPUT_LIMITS.identifier))
      return send(response, 400, { error: "waitId must be a wait id." });
    if (payload.length > INPUT_LIMITS.automationPayload) {
      const error = sourceText("error.agent.automationPayloadTooLong", { limit: INPUT_LIMITS.automationPayload });
      return send(response, 413, { error });
    }
    this.#requireAgent(agentId, true);
    if (!this.#options.listRoutines(agentId).some((routine) => routine.id === routineId)) {
      return send(response, 404, { error: sourceText("error.backend.routineGone") });
    }
    const now = this.#takeSlot(agentId, true);
    let run: Pick<RoutineRun, "id" | "deliveryId">;
    try {
      run = await runCauseEffect(
        this.#options.runRoutine({ agentId, routineId, payload, ...(waitId === undefined ? {} : { waitId }) }),
      );
    } catch (error) {
      this.#releaseSlot(agentId, now);
      if (error instanceof RoutineInputError) return send(response, 409, { error: error.message });
      throw error;
    }
    logger.info(`A local script ran routine ${routineId} of agent ${agentId}.`);
    send(response, 202, { runId: run.id, deliveryId: run.deliveryId });
  }

  #takeSlot(agentId: string, routine = false): number {
    const now = this.#now();
    const recent = (this.#runs.get(agentId) ?? []).filter((time) => now - time < HOUR_MS);
    this.#runs.set(agentId, recent);
    const limit = this.#options.agentDefaults().automationRunsPerHour;
    if (recent.length >= limit) {
      const params = { limit };
      throw new HttpError(
        429,
        routine
          ? sourceText("error.agent.automationRateLimited", params)
          : sourceText("error.agent.localScriptsRateLimited", params),
      );
    }
    recent.push(now);
    return now;
  }

  #listAgents() {
    return this.#options
      .listAgents()
      .filter((agent) => agentAutomationAllowed(agent, this.#options.agentDefaults()))
      .map((agent) => ({
        id: agent.id,
        name: agent.name,
        routines: this.#options
          .listRoutines(agent.id)
          .map((routine) => ({ id: routine.id, name: routine.name, active: routine.active })),
      }));
  }

  #releaseSlot(agentId: string, time: number): void {
    const runs = this.#runs.get(agentId);
    const index = runs?.indexOf(time) ?? -1;
    if (runs && index >= 0) runs.splice(index, 1);
  }

  #authorized(header: string | undefined): boolean {
    if (!header?.startsWith("Bearer ") || this.#token.length === 0) return false;
    const candidate = Buffer.from(header.slice(7));
    return candidate.length === this.#token.length && timingSafeEqual(candidate, this.#token);
  }
}

function writeAutomationFile(path: string, content: string): Effect.Effect<void, AutomationServerFailed> {
  return writeFileAtomically(path, content).pipe(toAutomationServerFailed);
}

function decodePathPart(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

async function readBody(request: IncomingMessage, limit: number): Promise<string | null> {
  const body = await readBodyWithin(request, limit);
  return body === null ? null : body.toString("utf8");
}

const ROUTING_ID_KEYS: ReadonlySet<string> = new Set([
  "id",
  "agentId",
  "recipientAgentId",
  "threadId",
  "turnId",
  "requestId",
  "messageId",
  "deliveryId",
  "runId",
  "providerAccountId",
]);

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(responseValue(body)));
}

function responseValue(value: unknown, key?: string): LogValue {
  if (key !== undefined && ROUTING_ID_KEYS.has(key) && isString(value)) return value;
  if (Array.isArray(value)) return value.map((entry) => responseValue(entry));
  if (isDynamicRecord(value))
    return Object.fromEntries(Object.entries(value).map(([name, entry]) => [name, responseValue(entry, name)]));
  return toLogValue(value);
}

async function readJson(request: IncomingMessage, limit = BODY_LIMIT_BYTES): Promise<DynamicRecord> {
  if (request.headers["content-type"]?.split(";", 1)[0]?.trim() !== "application/json") {
    throw new HttpError(415, "Content-Type must be application/json.");
  }
  const body = await readBody(request, limit);
  if (body === null) throw new HttpError(413, "The request body is too large.");
  let value: unknown;
  try {
    value = body.length === 0 ? {} : JSON.parse(body);
  } catch {
    throw new HttpError(400, "The request body is not JSON.");
  }
  if (!isDynamicRecord(value)) throw new HttpError(400, "The request body must be an object.");
  return value;
}

const SETTINGS_KEYS: ReadonlySet<string> = new Set(["provider", "model", "reasoningEffort", "providerAccountId"]);
const PROFILE_KEYS: ReadonlySet<string> = new Set(["name", "title", "description"]);
const TEAMMATE_KEYS: ReadonlySet<string> = new Set([
  "name",
  "title",
  "description",
  "initialMessage",
  "operationId",
  "provider",
  "model",
  "reasoningEffort",
]);

function requireOnlyKeys(value: DynamicRecord, allowed: ReadonlySet<string>): void {
  const extra = Object.keys(value).find((key) => !allowed.has(key));
  if (extra !== undefined) throw new HttpError(400, `${extra} cannot be changed here.`);
}

function runtimeRequest(value: DynamicRecord): ModelRequest {
  const { provider, model, reasoningEffort } = value;
  if (provider !== undefined && !isAgentProvider(provider)) throw new HttpError(400, "provider is invalid.");
  if (model !== undefined && !isAgentModel(model)) throw new HttpError(400, "model is invalid.");
  if (reasoningEffort !== undefined && !isReasoningEffort(reasoningEffort))
    throw new HttpError(400, "reasoningEffort is invalid.");
  return { provider, model, reasoningEffort };
}

function settingsRequest(value: DynamicRecord): {
  runtime: ModelRequest;
  providerAccountId: UpdateAgentInput["providerAccountId"];
} {
  requireOnlyKeys(value, SETTINGS_KEYS);
  const runtime = runtimeRequest(value);
  const { providerAccountId } = value;
  if (providerAccountId !== undefined && providerAccountId !== null && !isProviderAccountId(providerAccountId))
    throw new HttpError(400, "providerAccountId is invalid.");
  if (
    runtime.provider === undefined &&
    runtime.model === undefined &&
    runtime.reasoningEffort === undefined &&
    providerAccountId === undefined
  )
    throw new HttpError(400, "Send provider, model, reasoningEffort or providerAccountId.");
  return { runtime, providerAccountId };
}

function profileRequest(value: DynamicRecord): Pick<UpdateAgentInput, "name" | "title" | "description"> {
  requireOnlyKeys(value, PROFILE_KEYS);
  const profile: Pick<UpdateAgentInput, "name" | "title" | "description"> = {};
  if (value.name !== undefined) profile.name = requiredString(value, "name", INPUT_LIMITS.agentName);
  if (value.description !== undefined)
    profile.description = requiredString(value, "description", INPUT_LIMITS.agentDescription);
  if (value.title !== undefined) {
    if (!isString(value.title) || value.title.length > INPUT_LIMITS.agentTitle)
      throw new HttpError(400, "title is invalid.");
    profile.title = value.title;
  }
  if (Object.keys(profile).length === 0) throw new HttpError(400, "Send name, title or description.");
  return profile;
}

const REDACTION_MASK = /\[redacted(?:-[a-z]+)?\]/gu;

function shownText(text: string): string {
  const shown = responseValue(text);
  return isString(shown) ? shown : "";
}

function hiddenMasks(current: string, shown: string): string[] {
  return [...new Set(shown.match(REDACTION_MASK) ?? [])].filter((mask) => !current.includes(mask));
}

function decodeRequestId(encoded: string | undefined): string {
  const requestId = encoded === undefined ? null : decodePathPart(encoded);
  if (!requestId || requestId.length > INPUT_LIMITS.identifier) throw new HttpError(400, "requestId is invalid.");
  return requestId;
}

function decodeInput<T>(parse: (value: unknown) => T, value: unknown): T {
  try {
    return parse(value);
  } catch (error) {
    if (error instanceof RoutineInputError) throw error;
    throw new HttpError(400, error instanceof Error ? error.message : "The request is invalid.");
  }
}

function serverTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function requiredString(value: DynamicRecord, key: string, limit: number): string {
  const text = value[key];
  if (!isString(text) || !text.trim() || text.length > limit) throw new HttpError(400, `${key} is invalid.`);
  return text;
}
