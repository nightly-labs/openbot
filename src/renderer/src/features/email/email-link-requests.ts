import type { EmailLink } from "@openbot/contracts/email-links";
import { createSignal, untrack } from "solid-js";

export interface EmailThreadRequest {
  serverId: string;
  accountId: string;
  messageId: string;
}

type EmailLinkOpener = (link: EmailLink) => void;

let opener: EmailLinkOpener | null = null;
const [threadRequest, setThreadRequest] = createSignal<EmailThreadRequest | null>(null);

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
  setThreadRequest({ ...request });
}

export function emailThreadRequest(serverId: string): EmailThreadRequest | null {
  const request = threadRequest();
  return request?.serverId === serverId ? request : null;
}

export function takeEmailThreadRequest(request: EmailThreadRequest): void {
  if (untrack(threadRequest) === request) setThreadRequest(null);
}
