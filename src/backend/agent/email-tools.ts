import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  EMAIL_LIMITS,
  type EmailAccount,
  type EmailApplyResult,
  type EmailChange,
  type EmailErrorCode,
  type EmailFolder,
  type EmailListInput,
  type EmailListPage,
  type EmailOverview,
  type EmailSendInput,
  type EmailSendResult,
  type EmailSettings,
  type EmailThread,
  type EmailThreadInput,
  isEmailAddress,
} from "@openbot/contracts/ipc";
import { Effect, Result } from "effect";
import { z } from "zod";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";
import type { ToolOperationFailed } from "./tool-operation";

const AGENT_EMAIL_TEXT_LIMIT = 20_000;
const AGENT_EMAIL_PREVIEW_LIMIT = 1_000;

export interface AgentEmailError {
  readonly code: EmailErrorCode;
}

export interface AgentEmailOperations {
  settings(): Effect.Effect<EmailSettings, AgentEmailError>;
  overview(): Effect.Effect<EmailOverview, AgentEmailError>;
  list(input: EmailListInput): Effect.Effect<EmailListPage, AgentEmailError>;
  thread(input: EmailThreadInput): Effect.Effect<EmailThread, AgentEmailError>;
  send(input: EmailSendInput): Effect.Effect<EmailSendResult, AgentEmailError>;
  apply(change: EmailChange): Effect.Effect<EmailApplyResult, AgentEmailError>;
}

export interface AgentEmailApproval {
  from: string;
  to: readonly string[];
  cc: readonly string[];
  subject: string;
  text: string;
}

export interface AgentEmailContext {
  allowedAccountId?: string | undefined;
  requesters: readonly string[];
  approve: (approval: AgentEmailApproval) => Effect.Effect<"accept" | "decline" | "cancel", ToolOperationFailed>;
}

const emailRefSchema = z.strictObject({
  folderPath: z.string().min(1).max(EMAIL_LIMITS.folderPath),
  uid: z.number().int().positive(),
});

export const emailToolSchema = z.strictObject({
  action: z.enum(["accounts", "list", "read", "send", "apply"]),
  accountId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
  folder: z.enum(["inbox", "unread", "starred", "sent", "archive"]).optional(),
  query: z.string().max(EMAIL_LIMITS.query).optional(),
  before: z.number().int().positive().optional(),
  refs: z.array(emailRefSchema).min(1).max(EMAIL_LIMITS.refs).optional(),
  seen: z.boolean().optional(),
  flagged: z.boolean().optional(),
  archive: z.boolean().optional(),
  to: z.array(z.string().max(EMAIL_LIMITS.address)).min(1).max(EMAIL_LIMITS.sendRecipients).optional(),
  cc: z.array(z.string().max(EMAIL_LIMITS.address)).max(EMAIL_LIMITS.sendRecipients).optional(),
  subject: z.string().max(EMAIL_LIMITS.subject).optional(),
  text: z.string().max(EMAIL_LIMITS.text).optional(),
  replyTo: emailRefSchema.optional(),
});

type EmailToolInput = z.infer<typeof emailToolSchema>;

const EMAIL_TOOL_ERRORS: Readonly<Record<string, string>> = {
  auth: "The mail server rejected the account sign-in.",
  "app-password": "The mail server needs an app password for this account.",
  "oauth-only": "This account accepts only its own sign-in.",
  network: "OpenBot cannot reach the mail server.",
  tls: "The mail server did not give a secure connection.",
  timeout: "The mail server did not answer in time.",
  server: "The mail server refused the request.",
  keywords: "The mail server cannot keep tags.",
  duplicate: "That item already exists.",
  limit: "The server has the maximum number of mailboxes.",
  missing: "The message or folder is no longer there.",
  "too-large": "The message or file is too large.",
  "files-gone": "The attached files are no longer on the server.",
};

function emailFailure(error: AgentEmailError): OpenBotToolResponse {
  return openBotToolFailure(EMAIL_TOOL_ERRORS[error.code] ?? "The mailbox operation failed.");
}

function emailCodeFailure(code: EmailErrorCode): OpenBotToolResponse {
  return openBotToolFailure(EMAIL_TOOL_ERRORS[code] ?? "The mailbox operation failed.");
}

function roleFolder(overview: EmailOverview, accountId: string, role: EmailFolder["role"]): EmailFolder | undefined {
  return overview.folders.find((folder) => folder.accountId === accountId && folder.role === role && folder.selectable);
}

function folderFor(overview: EmailOverview, accountId: string, folder: string): EmailFolder | undefined {
  const all = roleFolder(overview, accountId, "all");
  if (folder === "inbox" || folder === "unread") return roleFolder(overview, accountId, "inbox");
  if (folder === "starred")
    return roleFolder(overview, accountId, "flagged") ?? all ?? roleFolder(overview, accountId, "inbox");
  if (folder === "sent") return roleFolder(overview, accountId, "sent");
  return roleFolder(overview, accountId, "archive") ?? all;
}

function accountFor(input: EmailToolInput, account: EmailAccount): OpenBotToolResponse | null {
  if (input.accountId === undefined || input.accountId === account.id) return null;
  return openBotToolFailure("That mailbox is not available. Use openbot.email accounts to see the available mailbox.");
}

export function emailApprovalCommand(approval: AgentEmailApproval): string {
  const lines = [`From: ${approval.from}`, `To: ${approval.to.join(", ")}`];
  if (approval.cc.length > 0) lines.push(`Cc: ${approval.cc.join(", ")}`);
  lines.push(`Subject: ${approval.subject}`, "", approval.text.slice(0, AGENT_EMAIL_PREVIEW_LIMIT));
  return lines.join("\n");
}

function emailAccountResult(overview: EmailOverview, account: EmailAccount) {
  const sync = overview.sync?.find((entry) => entry.accountId === account.id) ?? null;
  return {
    accounts: [{ id: account.id, address: account.address, name: account.name, sync }],
    defaultAccountId: account.id,
  };
}

function emailListInput(input: EmailToolInput, accountId: string, folder: string, target: EmailFolder): EmailListInput {
  const flag = folder === "unread" ? "unread" : folder === "starred" ? "starred" : undefined;
  return {
    accountId,
    folderPath: target.path,
    ...(input.query?.trim() ? { query: input.query.trim() } : {}),
    ...(input.before === undefined ? {} : { before: input.before }),
    ...(flag === undefined ? {} : { flag }),
  };
}

function emailSendInput(input: EmailToolInput, account: EmailAccount): EmailSendInput {
  return {
    accountId: account.id,
    from: account.address,
    to: input.to ?? [],
    cc: input.cc ?? [],
    subject: input.subject ?? "",
    text: input.text ?? "",
    replyTo: input.replyTo ?? null,
  };
}

function emailApplyChange(input: EmailToolInput, accountId: string): EmailChange | null {
  if (input.refs === undefined) return null;
  if (input.archive === true) return { kind: "archive", accountId, refs: input.refs };
  if (input.seen === undefined && input.flagged === undefined) return null;
  return {
    kind: "flags",
    accountId,
    refs: input.refs,
    ...(input.seen === undefined ? {} : { seen: input.seen }),
    ...(input.flagged === undefined ? {} : { flagged: input.flagged }),
  };
}

export const runAgentEmailTool = Effect.fn("AgentEmailTools.run")(function* (
  email: AgentEmailOperations | null,
  args: unknown,
  context: AgentEmailContext,
) {
  if (email === null)
    return openBotToolFailure(
      "Email is not available on this computer. Tell the user to turn it on in Email settings.",
    );
  let input: EmailToolInput;
  try {
    input = emailToolSchema.parse(args, { reportInput: true });
  } catch (error) {
    return openBotToolFailure(error instanceof Error ? error.message : "The email request is not valid.");
  }
  const settings = yield* Effect.result(email.settings());
  if (Result.isFailure(settings)) return emailFailure(settings.failure);
  if (!settings.success.enabled)
    return openBotToolFailure("Email is off on this computer. Tell the user to turn it on in Email settings.");
  const overview = yield* Effect.result(email.overview());
  if (Result.isFailure(overview)) return emailFailure(overview.failure);
  const account =
    context.allowedAccountId === undefined
      ? (overview.success.accounts.find((entry) => entry.id === overview.success.defaultAccountId) ??
        overview.success.accounts[0])
      : overview.success.accounts.find((entry) => entry.id === context.allowedAccountId);
  if (account === undefined)
    return openBotToolFailure(
      context.allowedAccountId === undefined
        ? "No mailbox is connected. Tell the user to connect one in Email settings."
        : "The selected mailbox is no longer available. Ask the user to choose another mailbox in the settings.",
    );
  const refused = accountFor(input, account);
  if (refused !== null) return refused;

  switch (input.action) {
    case "accounts":
      return openBotToolResult(emailAccountResult(overview.success, account));
    case "list": {
      const folder = input.folder ?? "inbox";
      const target = folderFor(overview.success, account.id, folder);
      if (target === undefined) return openBotToolFailure(`The mailbox has no ${folder} folder.`);
      const page = yield* Effect.result(email.list(emailListInput(input, account.id, folder, target)));
      if (Result.isFailure(page)) return emailFailure(page.failure);
      return openBotToolResult({
        accountId: account.id,
        folder,
        threads: page.success.threads,
        next: page.success.next,
      });
    }
    case "read": {
      if (input.refs === undefined)
        return openBotToolFailure("refs is required. Use the refs of a thread from openbot.email list.");
      const thread = yield* Effect.result(email.thread({ accountId: account.id, refs: input.refs }));
      if (Result.isFailure(thread)) return emailFailure(thread.failure);
      const messages = thread.success.messages.map((message) => {
        const text = message.text.slice(0, AGENT_EMAIL_TEXT_LIMIT);
        return {
          from: message.from,
          to: message.to,
          cc: message.cc,
          subject: message.subject,
          at: message.at,
          text,
          truncated: message.truncated || text.length < message.text.length,
          attachments: message.attachments.map(({ name, size, type }) => ({ name, size, type })),
          outgoing: message.outgoing,
        };
      });
      return openBotToolResult({ accountId: account.id, messages });
    }
    case "send": {
      const to = input.to ?? [];
      const cc = input.cc ?? [];
      if (to.length === 0) return openBotToolFailure("to is required.");
      const invalid = [...to, ...cc].find((address) => !isEmailAddress(address));
      if (invalid !== undefined) return openBotToolFailure(`The address ${invalid} is not valid.`);
      if (to.length + cc.length > EMAIL_LIMITS.sendRecipients)
        return openBotToolFailure(`Use ${EMAIL_LIMITS.sendRecipients} recipients or fewer in To and Cc.`);
      if ((input.text ?? "").trim() === "") return openBotToolFailure("text is required.");
      if (context.requesters.length === 0)
        return openBotToolFailure("Only a person can approve an email. This turn has no person requester.");
      const decision = yield* context.approve({
        from: account.address,
        to,
        cc,
        subject: input.subject ?? "",
        text: input.text ?? "",
      });
      if (decision === "cancel")
        return openBotToolResult({
          status: "cancelled",
          next: "Nobody answered the card, so OpenBot did not send the email.",
        });
      if (decision !== "accept")
        return openBotToolResult({
          status: "declined",
          next: "The user declined the send. Do not send it another way.",
        });
      const sent = yield* Effect.result(email.send(emailSendInput(input, account)));
      if (Result.isFailure(sent)) return emailFailure(sent.failure);
      if (!sent.success.ok) return emailCodeFailure(sent.success.error);
      return openBotToolResult({ status: "sent", from: account.address, to, subject: input.subject ?? "" });
    }
    case "apply": {
      const change = emailApplyChange(input, account.id);
      if (change === null) return openBotToolFailure("Set refs and seen, flagged, or archive.");
      const applied = yield* Effect.result(email.apply(change));
      if (Result.isFailure(applied)) return emailFailure(applied.failure);
      if (!applied.success.ok) return emailCodeFailure(applied.success.error);
      return openBotToolResult({ status: "applied", refs: applied.success.refs });
    }
  }
});
