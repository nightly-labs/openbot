import type { MessagingStatusTexts } from "@openbot/contracts/ipc";
import { createFormat } from "@openbot/i18n/format";
import { localizeSourceText, sourceText, sourceTranslateFor } from "@openbot/i18n/source";
import { redactSecrets } from "@openbot/logging";
import { isJidGroup } from "@openbot/whatsapp/baileys";
import type { PendingFinal } from "../messaging-status-posts";
import type { MessagingConnectionRecord } from "../messaging-store";
import { chatFailureReason, type MessageTarget } from "../messaging-types";
import type { WhatsAppConnect } from "./whatsapp-connect";
import { userJid } from "./whatsapp-events";
import { GROUP_FAILURE_PREFIX } from "./whatsapp-loop-guard";

function safeReason(reason: string | null | undefined): string {
  if (reason === sourceText("status.messaging.stalled") || reason === sourceText("status.messaging.busy"))
    return reason;
  return chatFailureReason(reason) ?? sourceText("status.messaging.failed");
}

type WhatsAppFailure = NonNullable<PendingFinal["whatsappFailure"]>;

export function whatsAppFailurePost(
  reason: string | null | undefined,
  reacts: boolean,
  destination: WhatsAppFailure["destination"],
): PendingFinal {
  return {
    answer: false,
    status: "failed",
    text: "",
    reaction: reacts && destination !== "self" ? "failed" : null,
    clearsReceived: reacts,
    whatsappFailure: { at: Date.now(), destination, reason: safeReason(reason) },
  };
}

function legacyFailure(final: PendingFinal): boolean {
  if (final.status) return final.status === "failed";
  if (final.reaction === "failed" || final.replacesAnswer) return true;
  return (
    final.reaction === null &&
    !!final.text &&
    final.text !== sourceText("status.messaging.stopped") &&
    final.text !== sourceText("status.messaging.noAnswer")
  );
}

export function pendingWhatsAppFailure(
  whatsapp: WhatsAppConnect,
  connectionId: string,
  target: MessageTarget,
  final: PendingFinal,
): PendingFinal {
  const failure = final.whatsappFailure;
  if (final.answer || failure?.destination === "self" || (!failure && !legacyFailure(final))) return final;
  const destination = whatsapp.failureDestination(connectionId, target.platformChannelId);
  if (!failure) {
    const route = destination === "chat" && !final.text ? "quiet" : destination;
    return { ...final, ...whatsAppFailurePost(final.text, final.reaction === "failed", route) };
  }
  if (destination === "chat" || failure.destination === destination) return final;
  return {
    ...final,
    reaction: destination === "self" ? null : final.reaction,
    whatsappFailure: { ...failure, destination },
  };
}

export function whatsAppFailureNotice(
  whatsapp: WhatsAppConnect,
  record: MessagingConnectionRecord,
  target: MessageTarget,
  failure: WhatsAppFailure,
  texts: MessagingStatusTexts | undefined,
): { target: MessageTarget; text: string } | null {
  const { connectionId, workspaceId } = record;
  const { platformChannelId } = target;
  if (failure.destination === "quiet") return null;
  const locale = whatsapp.failureLocale(connectionId);
  const busy = failure.reason === sourceText("status.messaging.busy");
  const notice =
    texts?.[busy ? "busy" : "failed"] ||
    (isJidGroup(platformChannelId) && !busy
      ? sourceTranslateFor(locale)("status.messaging.whatsappGroupFailed")
      : localizeSourceText(safeReason(failure.reason), locale));
  if (failure.destination === "chat") return { target, text: redactSecrets(notice) };
  const group = whatsapp.failureGroupName(connectionId, platformChannelId).replace(/\s+/gu, " ").trim();
  const time = createFormat(locale).date(failure.at, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return {
    target: { platformChannelId: userJid(workspaceId), replyThreadId: null },
    text: redactSecrets(`${GROUP_FAILURE_PREFIX}${group} · ${time}\n${notice}`),
  };
}
