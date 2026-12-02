import type { EmailErrorCode, EmailRule } from "@openbot/contracts/ipc";
import { Effect, Exit, Result, Scope } from "effect";
import type { ImapFlow } from "imapflow";
import { refsByFolder } from "./email-apply";
import { emailError } from "./email-errors";
import { closeImap, connectImap, failureContext, type ImapSession, imapSession, type MailAccess } from "./email-imap";
import type { EmailError } from "./email-operations";

const INBOX = "INBOX";
const FIRST_BACKOFF_MS = 30_000;
const LAST_BACKOFF_MS = 5 * 60_000;
const POLL_MS = 2 * 60_000;
const FIRST_PASS_MESSAGES = 100;

export interface EmailWatcherOptions {
  rules: (accountId: string) => readonly EmailRule[];
  onMail: (accountId: string) => void;
  onState: (accountId: string, error: EmailErrorCode | null) => void;
}

interface Signals {
  pending: boolean;
  closed: boolean;
  wake: (() => void) | null;
}

function listen(client: ImapFlow): Signals {
  const signals: Signals = { pending: false, closed: false, wake: null };
  const wake = () => {
    const resume = signals.wake;
    signals.wake = null;
    resume?.();
  };
  const changed = () => {
    signals.pending = true;
    wake();
  };
  client.on("exists", changed);
  client.on("expunge", changed);
  client.on("flags", changed);
  client.on("close", () => {
    signals.closed = true;
    wake();
  });
  return signals;
}

function nextSignal(signals: Signals): Effect.Effect<void> {
  return Effect.callback<void>((resume) => {
    if (signals.pending || signals.closed) {
      resume(Effect.void);
      return;
    }
    signals.wake = () => resume(Effect.void);
    return Effect.sync(() => {
      signals.wake = null;
    });
  });
}

function senderMatches(rules: readonly EmailRule[]) {
  const byAddress = new Map(rules.map((rule) => [rule.address.toLowerCase(), rule.folderPath]));
  return (address: string | undefined) => (address ? byAddress.get(address.toLowerCase()) : undefined);
}

const applyRules = Effect.fn("EmailWatcher.applyRules")(function* (
  session: ImapSession,
  rules: readonly EmailRule[],
  afterUid: number,
) {
  return yield* session.withMailbox(INBOX, (mailbox) =>
    Effect.gen(function* () {
      const found = yield* session.call((client) =>
        client.search(afterUid > 0 ? { uid: `${afterUid + 1}:*` } : { all: true }, { uid: true }),
      );
      const uids = [...(found || [])]
        .filter((uid) => uid > afterUid)
        .sort((left, right) => right - left)
        .slice(0, FIRST_PASS_MESSAGES);
      const highest = Math.max(afterUid, uids[0] ?? 0, mailbox.uidNext - 1);
      const destinationOf = senderMatches(rules);
      if (uids.length === 0 || rules.length === 0) return highest;
      const fetched = yield* session.call((client) =>
        client.fetchAll(uids, { uid: true, envelope: true }, { uid: true }),
      );
      const moves = fetched.flatMap((message) => {
        const destination = destinationOf(message.envelope?.from?.[0]?.address);
        return destination && destination !== INBOX ? [{ folderPath: destination, uid: message.uid }] : [];
      });
      for (const [destination, moved] of refsByFolder(moves)) {
        yield* session.call((client) => client.messageMove(moved, destination, { uid: true })).pipe(Effect.ignore);
      }
      return highest;
    }),
  );
});

const watchConnection = Effect.fn("EmailWatcher.connection")(function* (
  access: MailAccess,
  options: EmailWatcherOptions,
) {
  const accountId = access.account.id;
  return yield* Effect.acquireUseRelease(
    connectImap(access, true),
    (client) =>
      Effect.gen(function* () {
        const session = imapSession(client, failureContext(access.account));
        const signals = listen(client);
        options.onState(accountId, null);
        let lastUid = yield* applyRules(session, options.rules(accountId), 0);
        while (!signals.closed) {
          const woke = yield* Effect.raceFirst(
            Effect.as(nextSignal(signals), true),
            Effect.as(Effect.sleep(POLL_MS), false),
          );
          if (signals.closed) break;
          if (!woke) {
            yield* session.call((current) => current.noop());
            continue;
          }
          signals.pending = false;
          lastUid = yield* applyRules(session, options.rules(accountId), lastUid);
          options.onMail(accountId);
        }
        return yield* Effect.fail<EmailError>(emailError("network"));
      }),
    (client) => closeImap(client),
  );
});

function watchAccount(access: MailAccess, options: EmailWatcherOptions): Effect.Effect<never> {
  return Effect.suspend(() => {
    let backoff = FIRST_BACKOFF_MS;
    return Effect.forever(
      Effect.gen(function* () {
        const started = Date.now();
        const result = yield* Effect.result(watchConnection(access, options));
        if (Result.isFailure(result)) options.onState(access.account.id, result.failure.code);
        if (Date.now() - started > LAST_BACKOFF_MS) backoff = FIRST_BACKOFF_MS;
        yield* Effect.sleep(backoff);
        backoff = Math.min(backoff * 2, LAST_BACKOFF_MS);
      }),
    );
  });
}

export class EmailWatcher {
  readonly #options: EmailWatcherOptions;
  #scope: Scope.Closeable | null = null;

  constructor(options: EmailWatcherOptions) {
    this.#options = options;
  }

  restart(accesses: readonly MailAccess[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.stop();
      const scope = Scope.makeUnsafe();
      this.#scope = scope;
      for (const access of accesses) yield* Effect.forkIn(watchAccount(access, this.#options), scope);
    });
  }

  stop(): Effect.Effect<void> {
    return Effect.suspend(() => {
      const scope = this.#scope;
      this.#scope = null;
      return scope ? Scope.close(scope, Exit.void) : Effect.void;
    });
  }
}
