import { ItemView, Notice, Plugin } from "obsidian";
import { protectSession, revokeSession, type Session, savedSession, saveSession } from "./account";
import { type NoteContext, noteContext } from "./note";
import { ServerPanel } from "./server-panel";
import { showSignIn } from "./sign-in";
import { direction, t } from "./text";

const VIEW = "openbot-chat";
const ICON = "messages-square";

export default class OpenBotPlugin extends Plugin {
  override onload(): void {
    this.registerView(VIEW, (leaf) => new OpenBotView(leaf));
    this.addRibbonIcon(ICON, this.manifest.name, () => void this.open());
    this.addCommand({ id: "open-chat", name: t("extension.obsidian.open"), callback: () => void this.open() });
    this.addCommand({
      id: "ask-about-selection",
      name: t("extension.obsidian.ask"),
      editorCheckCallback: (checking, editor, view) => {
        if (view.file?.extension.toLowerCase() !== "md" || !editor.somethingSelected()) return false;
        if (!checking) {
          const note = noteContext(view.file.name, editor.getSelection(), true);
          if (note) void this.open(note);
        }
        return true;
      },
    });
  }

  private async open(note?: NoteContext): Promise<void> {
    const leaf = await this.app.workspace.ensureSideLeaf(VIEW, "right", { active: true });
    if (leaf.view instanceof OpenBotView && note) leaf.view.attach(note);
  }
}

class OpenBotView extends ItemView {
  private panel: ServerPanel | null = null;
  private pendingNote: NoteContext | null = null;

  override getViewType(): string {
    return VIEW;
  }

  override getIcon(): string {
    return ICON;
  }

  override getDisplayText(): string {
    return t("settings.externalLinks.openbot");
  }

  protected override async onOpen(): Promise<void> {
    this.contentEl.addClass("openbot-panel");
    this.contentEl.dir = direction;
    if (typeof RTCPeerConnection === "undefined") {
      this.contentEl.setText(t("extension.obsidian.unsupported"));
      return;
    }
    this.registerDomEvent(this.contentEl.win, "online", () => this.panel?.resume());
    this.registerDomEvent(this.contentEl.doc, "visibilitychange", () => {
      if (!this.contentEl.doc.hidden) this.panel?.resume();
    });
    const session = savedSession(this.app);
    if (session) this.signedIn(session);
    else this.signIn();
  }

  protected override async onClose(): Promise<void> {
    this.pendingNote = null;
    this.contentEl.empty();
    protectSession(null);
    const panel = this.panel;
    this.panel = null;
    await panel?.close();
  }

  attach(note: NoteContext): void {
    if (this.panel) this.panel.attach(note);
    else this.pendingNote = note;
  }

  private signIn(service?: string): void {
    this.contentEl.empty();
    protectSession(null);
    showSignIn(
      this.app,
      this.contentEl,
      (session) => {
        saveSession(this.app, session);
        this.signedIn(session);
      },
      service,
    );
  }

  private signedIn(session: Session): void {
    this.contentEl.empty();
    protectSession(session);
    this.panel = new ServerPanel(this.app, this.contentEl, session, () => {
      const panel = this.panel;
      this.panel = null;
      this.pendingNote = null;
      saveSession(this.app, null);
      this.signIn(session.apiUrl);
      void panel?.close();
      void revokeSession(session).catch(() => new Notice(t("account.menu.signOutFailed")));
    });
    if (this.pendingNote) this.panel.attach(this.pendingNote);
    this.pendingNote = null;
  }
}
