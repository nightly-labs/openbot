import { compareReleases, isVersion } from "@openbot/contracts/cli-version";
import { type DynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Deferred, Effect } from "effect";
import type { CommandWaitResult, CommandWaitTarget } from "./agent-client";

const COMMAND_START_GRACE_MS = 3_000;

export function codexSupportsNativeWait(version: string | undefined): boolean {
  return !!version && isVersion(version) && compareReleases(version, "0.178.0") >= 0;
}

interface CodexCommand {
  readonly itemId: string;
  readonly sessionId: string;
  nativeWait: "initial" | "steered" | "yielded" | null;
  keepOutput: boolean;
  wait?: Deferred.Deferred<"message" | "done">;
  result?: CommandWaitResult["result"];
}

export class CodexCommandWaits {
  readonly #commands = new Map<string, CodexCommand>();
  readonly #supportsNativeWait: boolean;
  #starting: { count: number; signal: Deferred.Deferred<"ready" | "message" | "check_output"> } | undefined;

  constructor(version: string | undefined) {
    this.#supportsNativeWait = codexSupportsNativeWait(version);
  }

  started(item: DynamicRecord): void {
    if (!isString(item.processId) || !isString(item.id) || this.#commands.has(item.processId)) return;
    this.#commands.set(item.processId, {
      itemId: item.id,
      sessionId: item.processId,
      nativeWait:
        this.#supportsNativeWait && item.source === "unifiedExecStartup" && /^\d{1,10}$/u.test(item.processId)
          ? "initial"
          : null,
      keepOutput: false,
    });
    if (this.#starting && this.#newSessions().length >= this.#starting.count)
      Deferred.doneUnsafe(this.#starting.signal, Effect.succeed("ready"));
  }

  completed(item: DynamicRecord): void {
    if (!isString(item.processId)) return;
    const command = this.#commands.get(item.processId);
    if (!command || command.itemId !== item.id) return;
    if ((command.keepOutput || command.wait || command.nativeWait) && isString(item.aggregatedOutput)) {
      command.result = {
        itemId: command.itemId,
        output: item.aggregatedOutput,
        exitCode: isNumber(item.exitCode) ? item.exitCode : null,
      };
    } else this.#commands.delete(item.processId);
    if (command.wait) Deferred.doneUnsafe(command.wait, Effect.succeed("done"));
  }

  groupFor(openItems: ReadonlySet<string>) {
    if (!this.#supportsNativeWait || openItems.size === 0) return;
    const commands = [...this.#commands.values()];
    const active = commands.filter((command) => command.nativeWait && openItems.has(command.itemId));
    if (active.length !== openItems.size) return;
    const finished = commands.filter(
      (command) => command.result && !command.keepOutput && (!command.wait || command.nativeWait === "initial"),
    );
    const sessions = [...active, ...finished];
    const foreground: CodexCommand[] = [];
    const candidates: CodexCommand[] = [];
    for (const command of sessions) {
      if (command.nativeWait === "initial" || sessions.length === 1) foreground.push(command);
      else candidates.push(command);
    }
    return { active, sessions, foreground, candidates };
  }

  yielded(steering: boolean): void {
    if (this.#starting) Deferred.doneUnsafe(this.#starting.signal, Effect.succeed("check_output"));
    for (const command of this.#commands.values()) {
      if (command.result && !command.keepOutput && !command.wait) this.#commands.delete(command.sessionId);
      else if (command.nativeWait === "initial") command.nativeWait = steering ? "steered" : "yielded";
    }
  }

  stopTargets(): string[] {
    return [...this.#commands.values()]
      .filter(
        (command) =>
          !command.result && (command.wait || command.nativeWait === "initial" || command.nativeWait === "steered"),
      )
      .map((command) => command.sessionId);
  }

  waitCandidates(): ReadonlyMap<string, string> {
    const candidates = new Map<string, string>();
    for (const command of this.#commands.values()) {
      if (command.nativeWait !== "yielded" || command.wait || command.result) continue;
      candidates.set(command.itemId, command.sessionId);
    }
    return candidates;
  }

  messageAccepted(): void {
    if (this.#starting) Deferred.doneUnsafe(this.#starting.signal, Effect.succeed("message"));
    for (const command of this.#commands.values()) {
      if (!command.wait || command.result) continue;
      Deferred.doneUnsafe(command.wait, Effect.succeed("message"));
      command.wait = Deferred.makeUnsafe();
    }
  }

  #newSessions(): string[] {
    return [...this.#commands.values()]
      .filter((command) => command.nativeWait === "initial")
      .map((command) => command.sessionId);
  }

  readonly #waitForStarts = Effect.fn("CodexCommandWaits.waitForStarts")(function* (
    this: CodexCommandWaits,
    count: number,
    unreadMessage: () => boolean,
  ) {
    if (!this.#supportsNativeWait || this.#starting) return "check_output" as const;
    let sessions = this.#newSessions();
    if (sessions.length < count) {
      if (unreadMessage()) return "message" as const;
      this.#starting = { count, signal: Deferred.makeUnsafe() };
      try {
        const status = yield* Deferred.await(this.#starting.signal).pipe(
          Effect.timeoutOrElse({
            duration: COMMAND_START_GRACE_MS,
            orElse: () => Effect.succeed("check_output" as const),
          }),
        );
        if (status !== "ready") return status;
        sessions = this.#newSessions();
      } finally {
        this.#starting = undefined;
      }
    }
    return sessions.length === count ? sessions : ("check_output" as const);
  });

  readonly wait = Effect.fn("CodexCommandWaits.wait")(function* (
    this: CodexCommandWaits,
    target: CommandWaitTarget,
    unreadMessage: () => boolean,
  ) {
    const sessionIds =
      "sessionIds" in target ? target.sessionIds : yield* this.#waitForStarts(target.newCommands, unreadMessage);
    if (typeof sessionIds === "string") return sessionIds;
    const active = sessionIds.flatMap((id) => {
      const command = this.#commands.get(id);
      if (!command || command.result) return [];
      command.wait ??= Deferred.makeUnsafe();
      return [Deferred.await(command.wait)];
    });
    if (active.length) {
      if (unreadMessage()) return "message" as const;
      const signals = yield* Effect.all(active, { concurrency: "unbounded" });
      if (signals.includes("message")) return "message" as const;
    }
    return sessionIds.map((sessionId): CommandWaitResult => {
      const command = this.#commands.get(sessionId);
      if (!command?.result) return { sessionId };
      this.#commands.delete(sessionId);
      return { sessionId, result: command.result };
    });
  });
}
