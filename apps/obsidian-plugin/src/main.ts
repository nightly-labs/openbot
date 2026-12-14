import { ItemView, Notice, Plugin, PluginSettingTab, Setting, type WorkspaceLeaf } from "obsidian";
import { protectSession, revokeSession, type Session, savedSession, saveSession } from "./account";
import { CHAT_ICON, registerIcons } from "./controls";
import { type NoteContext, noteContext } from "./note";
import { ServerPanel } from "./server-panel";
import { showSignIn } from "./sign-in";
import { direction, t } from "./text";

const VIEW = "openbot-chat";
const ICON_ANIMATIONS = "openbot-icon-animations";

class IconSettings extends PluginSettingTab {
  override icon = CHAT_ICON;

  override display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName(t("settings.iconAnimations.title"))
      .setDesc(t("settings.iconAnimations.description"))
      .addToggle((toggle) =>
        toggle.setValue(this.app.loadLocalStorage(ICON_ANIMATIONS) !== false).onChange((on) => {
          this.app.saveLocalStorage(ICON_ANIMATIONS, on);
          document.body.toggleClass("openbot-still-icons", !on);
          for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) {
            if (leaf.view instanceof OpenBotView) leaf.view.setIconAnimations(on);
          }
        }),
      );
  }
}

export default class OpenBotPlugin extends Plugin {
  session: Session | null = null;

  override onload(): void {
    this.session = savedSession(this.app);
    protectSession(this.session);
    this.register(() => protectSession(null));
    registerIcons(this);
    document.body.toggleClass("openbot-still-icons", this.app.loadLocalStorage(ICON_ANIMATIONS) === false);
    this.register(() => document.body.removeClass("openbot-still-icons"));
    this.addSettingTab(new IconSettings(this.app, this));
    this.registerView(VIEW, (leaf) => new OpenBotView(leaf, this));
    this.addRibbonIcon(CHAT_ICON, this.manifest.name, () => void this.open()).addClass("openbot-ribbon");
    this.addCommand({ id: "open-chat", name: t("extension.obsidian.open"), callback: () => void this.open() });
    this.addCommand({
      id: "ask-about-selection",
      name: t("extension.obsidian.ask"),
      editorCheckCallback: (checking, editor, view) => {
        if (view.file?.extension.toLowerCase() !== "md" || !editor.somethingSelected()) return false;
        if (!checking) void this.open(noteContext(view.file.name, editor.getSelection(), true));
        return true;
      },
    });
  }

  changeSession(session: Session | null): void {
    const previous = this.session;
    saveSession(this.app, session);
    this.session = session;
    protectSession(session);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) {
      if (leaf.view instanceof OpenBotView) leaf.view.showSession(session, previous?.apiUrl);
    }
    if (previous) void revokeSession(previous).catch(() => new Notice(t("account.menu.signOutFailed")));
  }

  private async open(note?: NoteContext | null): Promise<void> {
    const leaf = await this.app.workspace.ensureSideLeaf(VIEW, "right", { active: true });
    if (leaf.view instanceof OpenBotView && note !== undefined) leaf.view.attach(note);
  }
}

class OpenBotView extends ItemView {
  private panel: ServerPanel | null = null;
  private pendingNote: NoteContext | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: OpenBotPlugin,
  ) {
    super(leaf);
  }

  override getViewType(): string {
    return VIEW;
  }

  override getIcon(): string {
    return CHAT_ICON;
  }

  override getDisplayText(): string {
    return t("settings.externalLinks.openbot");
  }

  protected override async onOpen(): Promise<void> {
    this.contentEl.addClass("openbot-panel");
    this.setIconAnimations(this.app.loadLocalStorage(ICON_ANIMATIONS) !== false);
    this.contentEl.dir = direction;
    if (typeof RTCPeerConnection === "undefined") {
      this.contentEl.setText(t("extension.obsidian.unsupported"));
      return;
    }
    this.registerDomEvent(this.contentEl.win, "online", () => this.panel?.resume());
    this.registerDomEvent(this.contentEl.doc, "visibilitychange", () => {
      if (!this.contentEl.doc.hidden) this.panel?.resume();
    });
    this.showSession(this.plugin.session);
  }

  protected override async onClose(): Promise<void> {
    this.pendingNote = null;
    this.contentEl.empty();
    const panel = this.panel;
    this.panel = null;
    await panel?.close();
  }

  setIconAnimations(on: boolean): void {
    this.contentEl.toggleClass("openbot-still-icons", !on);
  }

  attach(note: NoteContext | null): void {
    if (this.panel) this.panel.attach(note);
    else this.pendingNote = note;
  }

  showSession(session: Session | null, service?: string): void {
    void this.panel?.close();
    this.panel = null;
    this.contentEl.empty();
    if (!session) {
      this.pendingNote = null;
      showSignIn(this.app, this.contentEl, (next) => this.plugin.changeSession(next), service);
      return;
    }
    this.panel = new ServerPanel(this.app, this.contentEl, session, () => this.plugin.changeSession(null));
    if (this.pendingNote) this.panel.attach(this.pendingNote);
    this.pendingNote = null;
  }
}
