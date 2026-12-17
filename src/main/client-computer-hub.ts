import { randomUUID } from "node:crypto";
import {
  CLIENT_COMPUTER_EVENT,
  CLIENT_COMPUTER_LIMITS,
  CLIENT_COMPUTER_PRESENCE_TTL_MS,
  type ClientComputerAnswer,
  type ClientComputerCommand,
  type ClientComputerCommandEvent,
  type ClientComputerEvent,
  type ClientComputerInfo,
  type ClientComputerPresence,
  type ClientComputerResult,
  clientComputerAgentColor,
  clientComputerDelegates,
  clientComputerNeedsComputerUse,
  clientComputerWaitMs,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { Effect } from "effect";
import {
  type ClientComputer,
  ClientComputerFailed,
  type DelegatedClientComputer,
} from "../backend/agent/client-computer-tools";

type Deliver = (memberId: string, sessionId: string, event: ClientComputerEvent) => boolean;

interface Presence {
  memberId: string;
  computer: ClientComputerInfo;
  order: number;
  expiry: ReturnType<typeof setTimeout>;
  reconnecting: ReturnType<typeof setTimeout> | null;
}

interface Pending {
  memberId: string;
  sessionId: string;
  undelivered: ClientComputerCommandEvent | null;
  answer: (answer: ClientComputerAnswer) => void;
}

const RECONNECT_WAIT_MS = 10_000;

function refused(id: string, code: "not-shared" | "timeout"): ClientComputerAnswer {
  return { id, ok: false, error: "", code };
}

export interface ClientComputerHubTiming {
  presenceMs: number;
  reconnectMs: number;
  waitMs: (command: ClientComputerCommand) => number;
}

export class ClientComputerHub implements ClientComputer {
  readonly #presence = new Map<string, Presence>();
  readonly #pending = new Map<string, Pending>();
  readonly #deliver = new Set<Deliver>();
  readonly #timing: ClientComputerHubTiming;
  readonly #agentColor: (agentId: string) => string | null;
  readonly #agentAccess: (memberId: string, agentId: string) => boolean;
  #order = 0;

  constructor(
    timing: ClientComputerHubTiming = {
      presenceMs: CLIENT_COMPUTER_PRESENCE_TTL_MS,
      reconnectMs: RECONNECT_WAIT_MS,
      waitMs: clientComputerWaitMs,
    },
    agentColor: (agentId: string) => string | null = () => null,
    agentAccess: (memberId: string, agentId: string) => boolean = () => false,
  ) {
    this.#timing = timing;
    this.#agentColor = agentColor;
    this.#agentAccess = agentAccess;
  }

  setPresence(memberId: string, sessionId: string, presence: ClientComputerPresence): void {
    const current = this.#presence.get(sessionId);
    if (!presence.sharing || (current && current.memberId !== memberId)) this.sessionEnded(sessionId);
    if (!presence.sharing) return;
    const kept = this.#presence.get(sessionId);
    if (kept) clearTimeout(kept.expiry);
    const expiry = setTimeout(() => this.sessionEnded(sessionId), this.#timing.presenceMs);
    expiry.unref?.();
    this.#presence.set(sessionId, {
      memberId,
      computer: presence.computer,
      order: kept?.order ?? ++this.#order,
      expiry,
      reconnecting: kept?.reconnecting ?? null,
    });
  }

  connectionLost(sessionId: string): void {
    const presence = this.#presence.get(sessionId);
    if (!presence || presence.reconnecting) return;
    presence.reconnecting = setTimeout(() => this.sessionEnded(sessionId), this.#timing.reconnectMs);
    presence.reconnecting.unref?.();
  }

  connectionBack(memberId: string, sessionId: string): void {
    const presence = this.#presence.get(sessionId);
    if (!presence || presence.memberId !== memberId || !presence.reconnecting) return;
    clearTimeout(presence.reconnecting);
    presence.reconnecting = null;
    for (const pending of this.#pending.values())
      if (
        pending.sessionId === sessionId &&
        pending.undelivered &&
        this.#send(memberId, sessionId, pending.undelivered)
      )
        pending.undelivered = null;
  }

  sessionEnded(sessionId: string): void {
    const presence = this.#presence.get(sessionId);
    if (presence) {
      clearTimeout(presence.expiry);
      if (presence.reconnecting) clearTimeout(presence.reconnecting);
    }
    this.#presence.delete(sessionId);
    for (const [id, pending] of this.#pending)
      if (pending.sessionId === sessionId) {
        this.#pending.delete(id);
        pending.answer(refused(id, "not-shared"));
      }
  }

  shares(sessionId: string): boolean {
    return this.#presence.has(sessionId);
  }

  computers(memberId: string): ClientComputerInfo[] {
    return this.#sessions(memberId).map(({ presence }) => presence.computer);
  }

  delegatedComputers(agentId: string): DelegatedClientComputer[] {
    const members = new Set([...this.#presence.values()].map((presence) => presence.memberId));
    return [...members].flatMap((memberId) =>
      this.#sessions(memberId)
        .filter(({ presence }) => this.#delegates(presence, agentId))
        .map(({ presence }) => ({ memberId, computer: presence.computer })),
    );
  }

  call(
    memberId: string,
    computerId: string,
    agent: { id: string; name: string },
    command: ClientComputerCommand,
    delegated = false,
  ): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    return Effect.suspend(() => {
      const current = this.#sessions(memberId).find(({ presence }) => presence.computer.id === computerId);
      if (!current) return Effect.fail(new ClientComputerFailed({ code: "not-shared", message: "" }));
      if (delegated && !this.#delegates(current.presence, agent.id))
        return Effect.fail(new ClientComputerFailed({ code: "not-shared", message: "" }));
      if (clientComputerNeedsComputerUse(command) && current.presence.computer.computerUse !== true)
        return Effect.fail(new ClientComputerFailed({ code: "not-shared", message: "" }));
      const event: ClientComputerCommandEvent = {
        type: CLIENT_COMPUTER_EVENT,
        id: randomUUID(),
        agentId: agent.id,
        agentName: agent.name.slice(0, CLIENT_COMPUTER_LIMITS.agentName),
        agentColor: clientComputerAgentColor(this.#agentColor(agent.id)),
        command,
        ...(delegated ? { delegated: true as const } : {}),
      };
      const { sessionId } = current;
      return Effect.callback<ClientComputerAnswer>((resume) => {
        const pending: Pending = {
          memberId,
          sessionId,
          undelivered: null,
          answer: (answer) => resume(Effect.succeed(answer)),
        };
        this.#pending.set(event.id, pending);
        if (this.#send(memberId, sessionId, event)) return;
        if (this.#presence.get(sessionId)?.reconnecting) {
          pending.undelivered = event;
          return;
        }
        this.#pending.delete(event.id);
        resume(Effect.succeed(refused(event.id, "not-shared")));
      }).pipe(
        Effect.onInterrupt(() => Effect.sync(() => this.#cancel(event.id))),
        Effect.timeoutOrElse({
          duration: this.#timing.waitMs(command),
          orElse: () => Effect.succeed(refused(event.id, "timeout")),
        }),
        Effect.ensuring(Effect.sync(() => this.#pending.delete(event.id))),
        Effect.flatMap((answer) => {
          if (!answer.ok) return Effect.fail(new ClientComputerFailed({ code: answer.code, message: answer.error }));
          if (command.kind === "rename") this.#renamed(sessionId, memberId, command.name);
          return Effect.succeed(answer.result);
        }),
      );
    });
  }

  resolve(memberId: string, sessionId: string, answer: ClientComputerAnswer): boolean {
    const pending = this.#pending.get(answer.id);
    if (!pending || pending.memberId !== memberId || pending.sessionId !== sessionId) return false;
    this.#pending.delete(answer.id);
    pending.answer(answer);
    return true;
  }

  subscribe(deliver: Deliver): () => void {
    this.#deliver.add(deliver);
    return () => this.#deliver.delete(deliver);
  }

  dispose(): void {
    for (const sessionId of [...this.#presence.keys()]) this.sessionEnded(sessionId);
    for (const [id, pending] of this.#pending) pending.answer(refused(id, "not-shared"));
    this.#pending.clear();
    this.#deliver.clear();
  }

  #cancel(id: string): void {
    const pending = this.#pending.get(id);
    if (!pending) return;
    this.#pending.delete(id);
    if (!pending.undelivered)
      this.#send(pending.memberId, pending.sessionId, { type: CLIENT_COMPUTER_EVENT, id, cancel: true });
  }

  #send(memberId: string, sessionId: string, event: ClientComputerEvent): boolean {
    let delivered = false;
    for (const deliver of this.#deliver) delivered = deliver(memberId, sessionId, event) || delivered;
    return delivered;
  }

  #renamed(sessionId: string, memberId: string, name: string): void {
    const presence = this.#presence.get(sessionId);
    if (presence?.memberId === memberId) presence.computer = { ...presence.computer, name };
  }

  #delegates(presence: Presence, agentId: string): boolean {
    return (
      clientComputerDelegates(presence.computer.delegation, agentId) && this.#agentAccess(presence.memberId, agentId)
    );
  }

  #sessions(memberId: string): { sessionId: string; presence: Presence }[] {
    const newest = new Map<string, { sessionId: string; presence: Presence }>();
    for (const [sessionId, presence] of this.#presence) {
      if (presence.memberId !== memberId) continue;
      const kept = newest.get(presence.computer.id);
      if (!kept || presence.order > kept.presence.order) newest.set(presence.computer.id, { sessionId, presence });
    }
    return [...newest.values()].sort((left, right) => right.presence.order - left.presence.order);
  }
}
