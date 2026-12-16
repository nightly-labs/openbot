import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type ClientAgentSummary,
  type ConversationMessage,
  type ConversationSnapshot,
  isNoAnswerNotice,
  isTurnFailureNotice,
  signInFailureProvider,
} from "@openbot/contracts/ipc";
import { redactSecrets } from "@openbot/logging";
import { cleanAgentMessageText } from "@openbot/team-client/agent-message-text";
import type { RemoteTeamEvent } from "@openbot/team-client/remote-peer";
import { type App, Notice, Platform, setIcon } from "obsidian";
import type { Connection } from "./connection";
import { CHAT_ICON, iconButton } from "./controls";
import { messageText, type NoteContext, openNote, redactNote } from "./note";
import { t } from "./text";

const ANSWERS = new Set([undefined, "agentMessage", "final_answer", "agent_attachment", "image_generation"]);

function messageRow(list: HTMLElement, message: ConversationMessage, agent: string): HTMLElement | null {
  if (message.author === "system") {
    if (!isNoAnswerNotice(message) && !isTurnFailureNotice(message) && !signInFailureProvider(message)) return null;
    return list.createDiv({ cls: "openbot-message openbot-error", text: message.text, attr: { dir: "auto" } });
  }
  const user = message.author === "user";
  if (!user && !ANSWERS.has(message.itemType)) return null;
  const text = user ? message.text : cleanAgentMessageText(message.text);
  if (!text && !message.attachments?.length) return null;
  const row = list.createDiv({ cls: user ? "openbot-message openbot-user" : "openbot-message" });
  const heading = row.createDiv({ cls: "openbot-row" });
  const sender = user ? (message.routine?.name ?? message.senderMember?.name ?? t("chat.message.you")) : agent;
  heading.createEl("strong", { text: sender });
  const body = row.createDiv({ cls: "openbot-text", text, attr: { dir: "auto" } });
  if (text)
    iconButton(heading, "openbot-copy", t("chat.menu.copy"), () => {
      void navigator.clipboard.writeText(redactSecrets(body.innerText)).then(
        () => new Notice(t("common.copied")),
        () => new Notice(t("chat.actions.copyFailed")),
      );
    });
  for (const file of message.attachments ?? []) row.createDiv({ cls: "openbot-muted", text: file.name });
  return body;
}

export class Chat {
  private snapshot: ConversationSnapshot | null = null;
  private readonly list: HTMLElement;
  private readonly activity: HTMLElement;
  private readonly error: HTMLElement;
  private readonly context: HTMLElement;
  private readonly editor: HTMLTextAreaElement;
  private readonly send: HTMLButtonElement;
  private readonly controls: HTMLFieldSetElement;
  private note: NoteContext | null = null;
  private attempt: { id: string; text: string } | null = null;
  private loading = false;
  private reload = false;
  private readonly pendingDeltas: Extract<RemoteTeamEvent, { type: "conversation-delta" }>[] = [];
  private closed = false;
  private readonly bodies = new Map<string, HTMLElement>();

  constructor(
    app: App,
    parent: HTMLElement,
    private readonly connection: Connection,
    public agent: ClientAgentSummary,
  ) {
    this.list = parent.createDiv({
      cls: "openbot-history",
      attr: { role: "log", "aria-label": t("agent.dock.mainChat") },
    });
    this.activity = parent.createDiv({ cls: "openbot-muted", attr: { role: "status" } });
    this.error = parent.createDiv({ cls: "openbot-error", attr: { role: "alert" } });
    const form = parent.createEl("form", { cls: "openbot-composer" });
    this.controls = form.createEl("fieldset");
    this.context = this.controls.createDiv();
    this.editor = this.controls.createEl("textarea", { attr: { rows: "3", dir: "auto" } });
    this.updateAgent(agent);
    const actions = this.controls.createDiv({ cls: "openbot-row" });
    const attach = (label: string, selection: boolean) => {
      const button = actions.createEl("button", {
        cls: "clickable-icon openbot-attach",
        text: label,
        attr: { type: "button" },
      });
      button.onclick = () => this.attach(openNote(app, selection));
    };
    attach(t("extension.obsidian.attachNote"), false);
    attach(t("extension.obsidian.attachSelection"), true);
    this.send = actions.createEl("button", {
      cls: "mod-cta",
      attr: { type: "submit", "aria-label": t("agent.dock.send"), title: t("agent.dock.send") },
    });
    setIcon(this.send, "openbot-send");
    this.editor.oninput = () => {
      this.error.empty();
      this.updateSend();
    };
    this.editor.onkeydown = (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      if (Platform.isMobile && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      void this.submit();
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      void this.submit();
    };
    this.updateSend();
    void this.refresh();
  }

  close(): void {
    this.closed = true;
    this.attempt = null;
    this.note = null;
    this.snapshot = null;
    this.pendingDeltas.length = 0;
    this.bodies.clear();
  }

  updateAgent(agent: ClientAgentSummary): void {
    this.agent = agent;
    this.editor.placeholder = t("composer.placeholder.message", { name: agent.name });
    this.editor.setAttribute("aria-label", this.editor.placeholder);
  }

  attach(note: NoteContext | null): void {
    if (this.closed || this.controls.disabled) return;
    this.note = note ? redactNote(note) : null;
    this.error.empty();
    this.context.empty();
    if (!this.note) return;
    const row = this.context.createDiv({ cls: "openbot-row openbot-context" });
    const preview = row.createEl("details");
    preview.createEl("summary", { text: this.note.label });
    preview.createDiv({ cls: "openbot-text", text: this.note.text, attr: { dir: "auto" } });
    iconButton(row, "openbot-remove", t("common.remove"), () => {
      this.attach(null);
      this.editor.focus();
    });
    this.editor.focus();
  }

  updateSend(): void {
    this.send.disabled = !this.connection.ready || !this.snapshot || !this.editor.value.trim();
  }

  private async submit(): Promise<void> {
    if (this.closed || this.controls.disabled || this.send.disabled || !this.connection.ready) return;
    const text = messageText(this.editor.value, this.note);
    if (text.length > INPUT_LIMITS.messageText) {
      this.error.setText(this.note ? t("extension.obsidian.tooLong") : t("webClient.error.messageTooLong"));
      return;
    }
    this.controls.disabled = true;
    this.send.setAttribute("aria-label", t("common.sending"));
    setIcon(this.send, "openbot-sending");
    this.error.empty();
    if (this.attempt?.text !== text) this.attempt = { id: crypto.randomUUID(), text };
    try {
      await this.connection.send(this.agent.id, text, this.attempt.id);
      if (this.closed) return;
      this.editor.value = "";
      this.attempt = null;
      this.note = null;
      this.context.empty();
      this.updateSend();
      void this.refresh();
    } catch {
      if (!this.closed) this.error.setText(t("webClient.error.deliveryUnconfirmed"));
    } finally {
      this.controls.disabled = false;
      this.send.setAttribute("aria-label", t("agent.dock.send"));
      setIcon(this.send, "openbot-send");
      if (!this.closed && !Platform.isMobile) this.editor.focus();
    }
  }

  async refresh(): Promise<void> {
    if (this.closed) return;
    if (this.loading) {
      this.reload = true;
      return;
    }
    this.loading = true;
    if (!this.snapshot) this.activity.setText(t("common.loading"));
    try {
      const next = await this.connection.conversation(this.agent.id);
      if (this.closed || (next.threadId === this.snapshot?.threadId && next.revision < this.snapshot.revision)) return;
      const follow = !this.snapshot || this.atBottom();
      const scrollTop = this.list.scrollTop;
      this.snapshot = next;
      this.bodies.clear();
      this.list.empty();
      for (const message of next.messages) this.append(message);
      if (!this.list.childElementCount) {
        const empty = this.list.createDiv({ cls: "openbot-empty" });
        setIcon(empty.createDiv({ cls: "openbot-mark" }), CHAT_ICON);
        empty.createDiv({ text: t("agent.dock.empty", { name: this.agent.name }) });
      }
      this.activity.setText(next.activeTurnId ? t("agent.dock.working") : "");
      this.list.scrollTop = follow ? this.list.scrollHeight : scrollTop;
      this.updateSend();
    } catch {
      if (this.closed) return;
      this.pendingDeltas.length = 0;
      this.activity.empty();
      this.activity.createSpan({ text: t("app.errorStatus.messageLoad") });
      this.activity.createEl("button", { text: t("common.retry") }).onclick = () => void this.refresh();
    } finally {
      this.loading = false;
      if (this.reload) {
        this.reload = false;
        void this.refresh();
      } else {
        for (const delta of this.pendingDeltas.splice(0)) this.event(delta);
      }
    }
  }

  private atBottom(): boolean {
    return this.list.scrollHeight - this.list.scrollTop - this.list.clientHeight < 36;
  }

  private append(message: ConversationMessage): void {
    const body = messageRow(this.list, message, this.agent.name);
    if (body) this.bodies.set(message.id, body);
  }

  event(event: RemoteTeamEvent): void {
    if (this.closed) return;
    const id = this.agent.id;
    if (
      (event.type === "conversation" && event.snapshot.agentId === id) ||
      (event.type === "conversation-page" && event.page.agentId === id) ||
      ((event.type === "conversation-invalidated" || event.type === "turn-completed") && event.agentId === id)
    ) {
      void this.refresh();
      return;
    }
    if (event.type === "turn-started" && event.agentId === id) this.activity.setText(t("agent.dock.working"));
    if (event.type !== "conversation-delta" || event.agentId !== id) return;
    if (this.loading) {
      this.pendingDeltas.push(event);
      return;
    }
    const chat = this.snapshot;
    if (!chat || (chat.threadId && chat.threadId !== event.threadId)) {
      void this.refresh();
      return;
    }
    if (event.revision <= chat.revision) return;
    chat.threadId = event.threadId;
    chat.activeTurnId = event.turnId;
    chat.revision = event.revision;
    const follow = this.atBottom();
    const existing = chat.messages.findLast((message) => message.id === event.messageId);
    if (existing) {
      existing.text += event.delta;
      const body = this.bodies.get(existing.id);
      if (body) body.setText(cleanAgentMessageText(existing.text));
      else this.append(existing);
    } else {
      const message: ConversationMessage = {
        id: event.messageId,
        turnId: event.turnId,
        author: "assistant",
        text: event.delta,
        itemType: event.itemType,
        createdAt: event.createdAt,
        status: "streaming",
      };
      chat.messages.push(message);
      if (!this.bodies.size) this.list.empty();
      this.append(message);
    }
    if (follow) this.list.scrollTop = this.list.scrollHeight;
  }
}
