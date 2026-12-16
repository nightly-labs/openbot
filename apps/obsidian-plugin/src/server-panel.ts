import type { ClientAgentSummary } from "@openbot/contracts/ipc";
import { runTeamEffect } from "@openbot/team-client";
import { accountAccessTokens } from "@openbot/team-client/account-access-token";
import {
  RemoteDirectoryError,
  type RemoteTeamDirectoryClient,
  type RemoteTeamHost,
} from "@openbot/team-client/remote-directory";
import type { App } from "obsidian";
import { type Session, serverDirectory } from "./account";
import { Chat } from "./chat";
import { type Connection, connectServer, PanelError } from "./connection";
import { iconButton, select } from "./controls";
import type { NoteContext } from "./note";
import { t } from "./text";

export class ServerPanel {
  private readonly directory: RemoteTeamDirectoryClient;
  private readonly status: HTMLElement;
  private readonly serverSelect: HTMLSelectElement;
  private readonly agentSelect: HTMLSelectElement;
  private readonly body: HTMLElement;
  private readonly lifetime = new AbortController();
  private hosts: RemoteTeamHost[] = [];
  private host: RemoteTeamHost | null = null;
  private connection: Connection | null = null;
  private agents: ClientAgentSummary[] = [];
  private chat: Chat | null = null;
  private pendingNote: NoteContext | null = null;
  private listing = 0;
  private agentRequest = 0;

  constructor(
    private readonly app: App,
    root: HTMLElement,
    private readonly session: Session,
    private readonly signOut: () => void,
  ) {
    this.directory = serverDirectory(app, session);
    const header = root.createDiv({ cls: "openbot-row" });
    this.serverSelect = select(header, t("app.page.serverFallback"), (id) => {
      const host = this.hosts.find((entry) => entry.hostId === id);
      if (host && host.hostId !== this.host?.hostId) this.switchHost(host);
    });
    iconButton(header, "openbot-refresh", t("webClient.notice.refreshHosts"), () => void this.listHosts());
    const logout = iconButton(header, "openbot-sign-out", t("account.menu.signOut"), signOut);
    logout.title = `${t("account.menu.signOut")} · ${session.email}\n${session.apiUrl}`;
    this.agentSelect = select(root, t("chat.message.agentFallback"), (id) => this.openAgent(id));
    this.agentSelect.hidden = true;
    this.status = root.createDiv({ cls: "openbot-status", attr: { role: "status" } });
    this.body = root.createDiv({ cls: "openbot-chat" });
    void this.listHosts();
  }

  attach(note: NoteContext | null): void {
    if (this.chat) this.chat.attach(note);
    else this.pendingNote = note;
  }

  resume(): void {
    this.connection?.networkRestored();
    void this.listHosts();
  }

  async close(): Promise<void> {
    this.lifetime.abort();
    this.pendingNote = null;
    await this.disconnect();
    accountAccessTokens.forget(this.session.token);
  }

  private async listHosts(): Promise<void> {
    const listing = ++this.listing;
    const { signal } = this.lifetime;
    this.status.setText(t("webClient.notice.findingHosts"));
    try {
      const hosts = await runTeamEffect(this.directory.listHosts(), signal);
      if (signal.aborted || listing !== this.listing) return;
      this.hosts = hosts.filter((host) => !host.hidden);
      const current = this.hosts.find((host) => host.hostId === this.host?.hostId);
      this.serverSelect.empty();
      if (this.hosts.length !== 1)
        this.serverSelect.createEl("option", {
          value: "",
          text: t("settings.transfer.copy.chooseServer"),
        }).disabled = true;
      for (const host of this.hosts) this.serverSelect.createEl("option", { value: host.hostId, text: host.name });
      this.status.empty();
      const host = current ?? (this.hosts.length === 1 ? this.hosts[0] : null);
      this.serverSelect.value = host?.hostId ?? "";
      this.serverSelect.disabled = !this.hosts.length;
      if (!host) {
        void this.disconnect();
        if (!this.hosts.length) this.status.setText(t("extension.obsidian.noServers"));
      } else if (current && this.connection && current.devicePublicKey === this.host?.devicePublicKey) {
        if (this.connection.ready) void this.loadAgents(this.connection, true);
        else void this.connect(this.connection);
      } else this.switchHost(host);
    } catch (error) {
      if (signal.aborted || listing !== this.listing) return;
      if (error instanceof RemoteDirectoryError && error.status === 401) this.signOut();
      else this.failure(t("webClient.error.hostsFailed"), () => void this.listHosts());
    }
  }

  private async disconnect(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    if (this.host) this.pendingNote = null;
    this.host = null;
    this.agents = [];
    this.chat?.close();
    this.chat = null;
    this.body.empty();
    this.agentSelect.empty();
    this.agentSelect.hidden = true;
    await connection?.close().catch(() => undefined);
  }

  private switchHost(host: RemoteTeamHost): void {
    void this.disconnect();
    this.host = host;
    const connection = connectServer(this.directory, host, {
      expired: () => {
        if (connection === this.connection) this.signOut();
      },
      revoked: () => {
        if (connection !== this.connection) return;
        void this.disconnect();
        void this.listHosts();
      },
      offline: () => {
        if (connection !== this.connection) return;
        this.chat?.updateSend();
        this.failure(t("server.install.offline", { name: host.name }), () => void this.connect(connection));
      },
      resync: () => {
        if (connection === this.connection) void this.loadAgents(connection, true);
      },
      event: (event) => {
        if (connection !== this.connection) return;
        if (event.type === "agents-changed") this.showAgents(event.agents);
        else if (event.type === "agent-access-changed") void this.loadAgents(connection);
        else this.chat?.event(event);
      },
    });
    this.connection = connection;
    void this.connect(connection);
  }

  private async connect(connection: Connection): Promise<void> {
    if (!this.host || connection !== this.connection || connection.connecting) return;
    this.status.setText(t("server.connection.connecting", { name: this.host.name }));
    try {
      await connection.connect();
      if (connection === this.connection) await this.loadAgents(connection, true);
    } catch (error) {
      if (connection !== this.connection) return;
      this.failure(
        error instanceof PanelError ? error.message : t("webClient.error.requestFailed"),
        () => void this.connect(connection),
      );
    }
  }

  private async loadAgents(connection: Connection, refresh = false): Promise<void> {
    if (refresh) void this.chat?.refresh();
    const request = ++this.agentRequest;
    try {
      const agents = await connection.agents();
      if (connection !== this.connection || !connection.ready || request !== this.agentRequest) return;
      this.showAgents(agents);
    } catch {
      if (connection === this.connection && connection.ready && request === this.agentRequest)
        this.failure(t("webClient.error.requestFailed"), () => void this.loadAgents(connection, true));
    }
  }

  private showAgents(agents: ClientAgentSummary[]): void {
    ++this.agentRequest;
    this.status.empty();
    this.agents = agents;
    this.agentSelect.empty();
    this.agentSelect.hidden = !agents.length;
    this.agentSelect.createEl("option", { text: t("settings.agentSelect.placeholder"), value: "" }).disabled = true;
    for (const agent of agents) this.agentSelect.createEl("option", { text: agent.name, value: agent.id });
    const current = agents.find((agent) => agent.id === this.chat?.agent.id);
    const selected = current ?? (agents.length === 1 ? agents[0] : null);
    this.agentSelect.value = selected?.id ?? "";
    if (current) this.chat?.updateAgent(current);
    else this.openAgent(this.agentSelect.value);
    if (!agents.length) this.status.setText(t("settings.agentDock.agents.empty"));
  }

  private openAgent(id: string): void {
    if (this.chat?.agent.id === id) return;
    this.chat?.close();
    this.chat = null;
    this.body.empty();
    const agent = this.agents.find((entry) => entry.id === id);
    if (!this.connection || !agent) return;
    this.chat = new Chat(this.app, this.body, this.connection, agent);
    if (this.pendingNote) this.chat.attach(this.pendingNote);
    this.pendingNote = null;
  }

  private failure(message: string, retry: () => void): void {
    this.status.setText(message);
    this.status.createEl("button", { text: t("common.retry") }).onclick = retry;
  }
}
