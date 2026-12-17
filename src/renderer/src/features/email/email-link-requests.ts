import type { EmailLink } from "@openbot/contracts/email-links";
import { createSignal, untrack } from "solid-js";

export interface EmailThreadRequest {
  serverId: string;
  accountId: string;
  messageId: string;
}

type EmailLinkOpener = (link: EmailLink) => void;

interface PendingRequest {
  request: EmailThreadRequest;
  at: number;
}

const REQUEST_LIFETIME_MS = 60_000;

let opener: EmailLinkOpener | null = null;
const [threadRequest, setThreadRequest] = createSignal<PendingRequest | null>(null);

export function openEmailLink(link: EmailLink): boolean {
  if (!opener) return false;
  opener(link);
  return true;
}

export function setEmailLinkOpener(next: EmailLinkOpener): () => void {
  opener = next;
  return () => {
    if (opener === next) opener = null;
  };
}

export function requestEmailThread(request: EmailThreadRequest): void {
  setThreadRequest({ request: { ...request }, at: Date.now() });
}

export function emailThreadRequest(serverId: string): EmailThreadRequest | null {
  const pending = threadRequest();
  if (!pending || pending.request.serverId !== serverId) return null;
  return Date.now() - pending.at <= REQUEST_LIFETIME_MS ? pending.request : null;
}

export function takeEmailThreadRequest(request: EmailThreadRequest): void {
  if (untrack(threadRequest)?.request === request) setThreadRequest(null);
}
