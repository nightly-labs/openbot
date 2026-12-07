import type { EmailDomainRule, EmailErrorCode, EmailRule } from "@openbot/contracts/ipc";
import { emailDomainCovers } from "@openbot/contracts/ipc";
import { Effect, Exit, Result, Scope } from "effect";
import type { ImapFlow } from "imapflow";
import { refsByFolder } from "./email-apply";
import { emailError } from "./email-errors";
import { closeImap, connectImap, failureContext, type ImapSession, imapSession, type MailAccess } from "./email-imap";
import type { EmailError } from "./email-operations";
import type { EmailThrottle } from "./email-throttle";

const INBOX = "INBOX";
const FIRST_BACKOFF_MS = 30_000;
const LAST_BACKOFF_MS = 5 * 60_000;
const POLL_MS = 2 * 60_000;
const SETTLE_MS = 1_000;
const FIRST_PASS_MESSAGES = 100;

export interface EmailWatcherOptions {
  rules: (accountId: string) => readonly EmailRule[];
  domainRules: (accountId: string) => readonly EmailDomainRule[];
  onMail: (accountId: string) => void;
  onState: (accountId: string, error: EmailErrorCode | null) => void;
  throttle: EmailThrottle;
}

interface Signals {
  pending: boolean;
  arrived: boolean;
  closed: boolean;
  wake: (() => void) | null;
}

function listen(client: ImapFlow): Signals {
  const signals: Signals = { pending: false, arrived: false, closed: false, wake: null };
  const wake = () => {
    const resume = signals.wake;
    signals.wake = null;
    resume?.();
  };
  const changed = () => {
    signals.pending = true;
    wake();
  };
  client.on("exists", () => {
    signals.arrived = true;
    changed();
  });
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

interface SenderRules {
  exact: readonly EmailRule[];
  domains: readonly EmailDomainRule[];
}

function senderMatches(rules: SenderRules) {
  const byAddress = new Map(rules.exact.map((rule) => [rule.address.toLowerCase(), rule.folderPath]));
  const longestFirst = [...rules.domains].sort((left, right) => right.domain.length - left.domain.length);
  return (address: string | undefined) => {
    if (!address) return undefined;
    const lower = address.toLowerCase();
    return byAddress.get(lower) ?? longestFirst.find((rule) => emailDomainCovers(rule.domain, lower))?.folderPath;
  };
}

function rulesFor(options: EmailWatcherOptions, accountId: string): SenderRules {
  return { exact: options.rules(accountId), domains: options.domainRules(accountId) };
}

interface SeenInbox {
  validity: string;
  uid: number;
}

function newUids(found: readonly number[], afterUid: number): number[] {
  const fresh = found.filter((uid) => uid > afterUid).sort((left, right) => right - left);
  return afterUid > 0 ? fresh : fresh.slice(0, FIRST_PASS_MESSAGES);
}

function batches(uids: readonly number[]): number[][] {
  const result: number[][] = [];
  for (let start = 0; start < uids.length; start += FIRST_PASS_MESSAGES)
    result.push(uids.slice(start, start + FIRST_PASS_MESSAGES));
  return result;
}

const applyRules = Effect.fn("EmailWatcher.applyRules")(function* (
  session: ImapSession,
  rules: SenderRules,
  seen: SeenInbox | null,
) {
  return yield* session.withMailbox(INBOX, (mailbox) =>
    Effect.gen(function* () {
      const validity = String(mailbox.uidValidity);
      const afterUid = seen?.validity === validity ? seen.uid : 0;
      const empty = rules.exact.length === 0 && rules.domains.length === 0;
      if (empty && afterUid === 0) return { validity, uid: mailbox.uidNext - 1 } satisfies SeenInbox;
      const found = yield* session.call((client) =>
        client.search(afterUid > 0 ? { uid: `${afterUid + 1}:*` } : { all: true }, { uid: true }),
      );
      const uids = newUids(found || [], afterUid);
      const reached: SeenInbox = { validity, uid: Math.max(afterUid, uids[0] ?? 0, mailbox.uidNext - 1) };
      const destinationOf = senderMatches(rules);
      if (uids.length === 0 || empty) return reached;
      for (const batch of batches(uids)) {
        const fetched = yield* session.call((client) =>
          client.fetchAll(batch, { uid: true, envelope: true }, { uid: true }),
        );
        const moves = fetched.flatMap((message) => {
          const destination = destinationOf(message.envelope?.from?.[0]?.address);
          return destination && destination !== INBOX ? [{ folderPath: destination, uid: message.uid }] : [];
        });
        for (const [destination, moved] of refsByFolder(moves)) {
          yield* session.call((client) => client.messageMove(moved, destination, { uid: true })).pipe(Effect.ignore);
        }
      }
      return reached;
    }),
  );
});

const watchConnection = Effect.fn("EmailWatcher.connection")(function* (
  access: MailAccess,
  options: EmailWatcherOptions,
  inbox: { seen: SeenInbox | null },
) {
  const accountId = access.account.id;
  return yield* Effect.acquireUseRelease(
    connectImap(access, true, options.throttle),
    (client) =>
      Effect.gen(function* () {
        const session = imapSession(client, failureContext(access.account, options.throttle));
        const signals = listen(client);
        options.onState(accountId, null);
        inbox.seen = yield* applyRules(session, rulesFor(options, accountId), inbox.seen);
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
          yield* Effect.sleep(SETTLE_MS);
          if (signals.closed) break;
          const arrived = signals.arrived;
          signals.pending = false;
          signals.arrived = false;
          if (arrived) inbox.seen = yield* applyRules(session, rulesFor(options, accountId), inbox.seen);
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
    const inbox: { seen: SeenInbox | null } = { seen: null };
    return Effect.forever(
      Effect.gen(function* () {
        const started = Date.now();
        const result = yield* Effect.result(watchConnection(access, options, inbox));
        if (Result.isFailure(result)) options.onState(access.account.id, result.failure.code);
        if (Date.now() - started > LAST_BACKOFF_MS) backoff = FIRST_BACKOFF_MS;
        yield* Effect.sleep(Math.max(backoff, options.throttle.remaining(access.account.id)));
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
