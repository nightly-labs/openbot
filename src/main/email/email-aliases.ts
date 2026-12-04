import { EMAIL_LIMITS, isEmailAddress } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { type FolderList, folderWithRole } from "./email-folders";
import type { ImapSession } from "./email-imap";
import { domainOf, presetForDomain } from "./email-presets";
import { parseHeaderBlock } from "./email-text";

const SCANNED_MESSAGES = 200;
const RECEIVED_MINIMUM = 2;
const CATCH_ALL_MINIMUM = 5;
const DELIVERY_HEADERS = ["x-original-to", "delivered-to"];
const INBOX = "INBOX";
const ADDRESS_PATTERN = /[^\s<>,;:"'()[\]]+@[^\s<>,;:"'()[\]]+/gu;

type Counts = Map<string, { address: string; count: number }>;

function newestRange(exists: number): string {
  return `${Math.max(1, exists - SCANNED_MESSAGES + 1)}:*`;
}

function counted(addresses: readonly string[]): Counts {
  const counts: Counts = new Map();
  for (const address of addresses) {
    const key = address.toLowerCase();
    const current = counts.get(key);
    if (current) current.count += 1;
    else counts.set(key, { address, count: 1 });
  }
  return counts;
}

function addressesIn(value: string | undefined): string[] {
  return [...(value ?? "").matchAll(ADDRESS_PATTERN)].map((match) => match[0]);
}

function deliveredTo(headers: Buffer | undefined, domain: string): string[] {
  const parsed = parseHeaderBlock(headers);
  const addresses = DELIVERY_HEADERS.flatMap((name) => addressesIn(parsed.get(name)));
  const unique = new Map(addresses.map((address) => [address.toLowerCase(), address]));
  return [...unique.values()].filter((address) => domainOf(address) === domain);
}

const receivedAddresses = Effect.fn("EmailAliases.received")(function* (session: ImapSession, own: string) {
  const domain = domainOf(own);
  if (presetForDomain(domain)) return { counts: counted([]), catchAll: false };
  const addresses = yield* session.withMailbox(INBOX, (mailbox) =>
    mailbox.exists === 0
      ? Effect.succeed([])
      : session
          .call((client) => client.fetchAll(newestRange(mailbox.exists), { uid: true, headers: DELIVERY_HEADERS }))
          .pipe(Effect.map((fetched) => fetched.flatMap((message) => deliveredTo(message.headers, domain)))),
  );
  const counts = counted(addresses);
  counts.delete(own);
  const catchAll = counts.size >= CATCH_ALL_MINIMUM;
  for (const [key, entry] of counts) if (entry.count < RECEIVED_MINIMUM) counts.delete(key);
  return { counts, catchAll };
});

const sentAddresses = Effect.fn("EmailAliases.sent")(function* (session: ImapSession, list: FolderList) {
  const sent = folderWithRole(list, "sent");
  if (!sent) return counted([]);
  const addresses = yield* session.withMailbox(sent.path, (mailbox) =>
    mailbox.exists === 0
      ? Effect.succeed([])
      : session
          .call((client) => client.fetchAll(newestRange(mailbox.exists), { uid: true, envelope: true }))
          .pipe(
            Effect.map((fetched) =>
              fetched.flatMap((message) => {
                const address = message.envelope?.from?.[0]?.address;
                return address ? [address] : [];
              }),
            ),
          ),
  );
  return counted(addresses);
});

export const findAliases = Effect.fn("EmailAliases.find")(function* (
  session: ImapSession,
  list: FolderList,
  address: string,
) {
  const own = address.toLowerCase();
  const [sent, received] = yield* Effect.all([sentAddresses(session, list), receivedAddresses(session, own)]);
  const merged: Counts = new Map(sent);
  for (const [key, entry] of received.counts) {
    const current = merged.get(key);
    if (current) current.count += entry.count;
    else merged.set(key, entry);
  }
  const aliases = [...merged.entries()]
    .filter(([key, entry]) => key !== own && isEmailAddress(entry.address))
    .sort(([, left], [, right]) => right.count - left.count)
    .slice(0, EMAIL_LIMITS.aliases)
    .map(([, entry]) => entry.address);
  return { aliases, catchAll: received.catchAll };
});
