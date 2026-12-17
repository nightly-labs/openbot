import { OPENBOT_CONTROL_PLANE_ORIGIN } from "@openbot/contracts/invite-links";
import { normalizeEmailAddress, normalizeOneTimeCode } from "@openbot/contracts/validation";
import { type App, Notice, setIcon } from "obsidian";
import { accountOrigin, requestCode, revokeSession, type Session, verifyCode } from "./account";
import { CHAT_ICON } from "./controls";
import { t } from "./text";

export function showSignIn(app: App, root: HTMLElement, signedIn: (session: Session) => void, service?: string): void {
  const form = root.createEl("form", { cls: "openbot-sign-in" });
  setIcon(form.createDiv({ cls: "openbot-mark" }), CHAT_ICON);
  form.createEl("strong", { text: t("account.login.signInTitle") });
  const hint = form.createDiv({ cls: "openbot-muted", text: t("account.login.signInDescription") });
  const email = form.createEl("input", {
    attr: {
      type: "email",
      autocomplete: "email",
      placeholder: t("extension.signIn.email"),
      "aria-label": t("extension.signIn.email"),
    },
  });
  const settings = form.createEl("details");
  settings.createEl("summary", { text: t("extension.obsidian.service") });
  const address = settings.createEl("input", {
    attr: { type: "url", "aria-label": t("extension.obsidian.service"), spellcheck: "false" },
  });
  address.value = service ?? OPENBOT_CONTROL_PLANE_ORIGIN;
  settings.open = address.value !== OPENBOT_CONTROL_PLANE_ORIGIN;
  settings.createDiv({ cls: "openbot-muted", text: t("extension.obsidian.serviceHint") });
  const code = form.createEl("input", {
    attr: {
      type: "text",
      autocomplete: "one-time-code",
      autocapitalize: "characters",
      spellcheck: "false",
      placeholder: t("account.otp.label"),
      "aria-label": t("account.otp.label"),
    },
  });
  code.hidden = true;
  const submit = form.createEl("button", {
    cls: "mod-cta",
    text: t("account.login.sendCode"),
    attr: { type: "submit" },
  });
  const back = form.createEl("button", { text: t("common.back"), attr: { type: "button" } });
  back.hidden = true;
  let challenge: { id: string; apiUrl: string } | null = null;
  back.onclick = () => {
    challenge = null;
    code.value = "";
    code.hidden = true;
    back.hidden = true;
    email.hidden = false;
    settings.hidden = false;
    hint.setText(t("account.login.signInDescription"));
    submit.setText(t("account.login.sendCode"));
    email.focus();
  };
  form.noValidate = true;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      if (!challenge) {
        const apiUrl = accountOrigin(address.value.trim());
        const normalized = normalizeEmailAddress(email.value);
        if (!apiUrl) {
          settings.open = true;
          address.focus();
          new Notice(t("extension.obsidian.invalidService"));
          return;
        }
        if (!normalized) {
          email.focus();
          new Notice(t("account.login.emailInvalid"));
          return;
        }
        email.disabled = true;
        address.disabled = true;
        submit.setText(t("account.login.sendingCode"));
        const id = await requestCode(apiUrl, normalized);
        if (!form.parentElement) return;
        if (!id) {
          new Notice(t("account.login.sendFailed"));
          return;
        }
        challenge = { id, apiUrl };
        email.hidden = true;
        settings.hidden = true;
        hint.setText(t("account.login.codeSent", { email: normalized }));
        code.hidden = false;
        back.hidden = false;
        code.focus();
        return;
      }
      const normalized = normalizeOneTimeCode(code.value);
      if (!normalized) {
        new Notice(t("account.login.codeIncomplete"));
        return;
      }
      code.disabled = true;
      back.disabled = true;
      const session = await verifyCode(app, challenge.apiUrl, challenge.id, normalized);
      if (!form.parentElement) {
        if (session) await revokeSession(session);
        return;
      }
      if (!session) {
        new Notice(t("account.otp.incorrect"));
        return;
      }
      signedIn(session);
    } catch {
      if (form.parentElement) new Notice(t("account.login.unavailableDescription"));
    } finally {
      code.disabled = false;
      back.disabled = false;
      submit.disabled = false;
      email.disabled = false;
      address.disabled = false;
      submit.setText(challenge ? t("common.continue") : t("account.login.sendCode"));
    }
  };
}
