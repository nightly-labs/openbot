import {
  EMAIL_LIMITS,
  EMAIL_SECURITY,
  type EmailDetectResult,
  type EmailSecurity,
  type EmailServer,
  isEmailAddress,
} from "@openbot/contracts/ipc";
import {
  Button,
  ChevronDown,
  Input,
  Lock,
  Mail,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createStore, createUniqueId, Show, untrack } from "solid-js";
import {
  EMAIL_ERROR_KEYS,
  EMAIL_PROVIDER_NAMES,
  type EmailConnectDraft,
  type EmailModel,
  type EmailServerDraft,
} from "./email-model";

interface ConnectDraft {
  address: string;
  password: string;
  username: string;
  imap: EmailServerDraft;
  smtp: EmailServerDraft;
}

const SECURITY_OPTIONS: EmailSecurity[] = [...EMAIL_SECURITY];
const DEFAULT_IMAP: EmailServerDraft = { host: "", port: "993", security: "tls" };
const DEFAULT_SMTP: EmailServerDraft = { host: "", port: "465", security: "tls" };

function serverDraft(server: EmailServer): EmailServerDraft {
  return { host: server.host, port: String(server.port), security: server.security };
}

function serverOf(draft: EmailServerDraft): EmailServer | null {
  const host = draft.host.trim();
  const port = Number(draft.port.trim());
  if (host === "" || !Number.isInteger(port) || port < 1 || port > EMAIL_LIMITS.port) return null;
  return { host, port, security: draft.security };
}

function SecuritySelect(props: {
  value: EmailSecurity;
  onChange: (value: EmailSecurity) => void;
  mount: HTMLElement | undefined;
}) {
  const { t } = useText();
  const labelId = `email-security-${createUniqueId()}`;
  const text = (value: EmailSecurity) => (value === "tls" ? t("email.connect.tls") : t("email.connect.starttls"));
  return (
    <div class="email-connect-field" data-security="">
      <span id={labelId}>{t("email.connect.security")}</span>
      <Select<EmailSecurity>
        options={SECURITY_OPTIONS}
        value={props.value}
        onChange={(next) => {
          if (next && next !== props.value) props.onChange(next);
        }}
        itemComponent={(item) => <SelectItem item={item.item}>{text(item.item.rawValue)}</SelectItem>}
      >
        <SelectTrigger size="sm" class="email-connect-select" aria-labelledby={labelId}>
          <SelectValue<EmailSecurity>>{() => text(props.value)}</SelectValue>
        </SelectTrigger>
        <SelectContent mount={props.mount} />
      </Select>
    </div>
  );
}

function ServerFields(props: {
  label: string;
  value: EmailServerDraft;
  disabled: boolean;
  onChange: (change: Partial<EmailServerDraft>) => void;
  mount: HTMLElement | undefined;
}) {
  const { t } = useText();
  return (
    <>
      <label class="email-connect-field">
        <span>{props.label}</span>
        <Input
          autocomplete="off"
          spellcheck={false}
          maxlength={EMAIL_LIMITS.host}
          value={props.value.host}
          readonly={props.disabled}
          onValueChange={(host) => props.onChange({ host })}
        />
      </label>
      <label class="email-connect-field" data-port="">
        <span>{t("email.connect.port")}</span>
        <Input
          inputmode="numeric"
          autocomplete="off"
          maxlength={5}
          value={props.value.port}
          readonly={props.disabled}
          onValueChange={(port) => props.onChange({ port })}
        />
      </label>
      <SecuritySelect
        value={props.value.security}
        onChange={(security) => props.onChange({ security })}
        mount={props.mount}
      />
    </>
  );
}

export function ConnectAccount(props: {
  model: EmailModel;
  title: string;
  onDone?: () => void;
  onCancel?: () => void;
  menuMount?: HTMLElement | undefined;
}) {
  const { t } = useText();
  const errorId = `email-connect-error-${createUniqueId()}`;
  const model = untrack(() => props.model);
  const kept = model.connectDraft();
  const [draft, setDraft] = createStore<ConnectDraft>({
    address: kept?.address ?? "",
    password: "",
    username: kept?.username ?? "",
    imap: { ...(kept?.imap ?? DEFAULT_IMAP) },
    smtp: { ...(kept?.smtp ?? DEFAULT_SMTP) },
  });
  const [detected, setDetected] = createSignal<EmailDetectResult | null>(kept?.detected ?? null);
  const [detectedFor, setDetectedFor] = createSignal(kept?.detectedFor ?? "");
  const [detecting, setDetecting] = createSignal(false);
  const [servers, setServers] = createSignal(kept?.servers ?? false);
  const [checking, setChecking] = createSignal(false);
  const [error, setError] = createSignal("");

  const address = () => draft.address.trim();
  const ready = () => detectedFor() !== "" && detectedFor() === address() && !detecting();
  const oauthOnly = () => ready() && detected()?.auth === "oauth-only";
  const appPassword = () => ready() && detected()?.auth === "app-password";
  const imap = () => serverOf(draft.imap);
  const smtp = () => serverOf(draft.smtp);
  const canConnect = () =>
    ready() && !oauthOnly() && draft.password !== "" && imap() !== null && smtp() !== null && !checking();
  const found = () => {
    const result = detected();
    if (!ready() || result === null || result.imap === null || result.smtp === null) return null;
    const provider = result.providerId === null ? undefined : EMAIL_PROVIDER_NAMES[result.providerId];
    return provider ? t("email.connect.found", { provider }) : t("email.connect.foundServer");
  };

  createEffect(
    (): EmailConnectDraft => {
      const settled = !detecting();
      return {
        address: draft.address,
        username: draft.username,
        imap: { ...draft.imap },
        smtp: { ...draft.smtp },
        detected: settled ? detected() : null,
        detectedFor: settled ? detectedFor() : "",
        servers: servers(),
      };
    },
    (next) => model.keepConnectDraft(next),
  );

  const detect = async () => {
    const typed = address();
    if (!isEmailAddress(typed) || typed === detectedFor()) return;
    setDetectedFor(typed);
    setDetecting(true);
    setError("");
    const result = await props.model.detect(typed);
    if (detectedFor() !== typed) return;
    setDetecting(false);
    setDetected(result);
    setDraft((current) => {
      current.imap = result?.imap ? serverDraft(result.imap) : { ...DEFAULT_IMAP };
      current.smtp = result?.smtp ? serverDraft(result.smtp) : { ...DEFAULT_SMTP };
    });
    if (!result?.imap || !result.smtp) setServers(true);
  };

  const connect = async () => {
    const imapServer = imap();
    const smtpServer = smtp();
    if (!canConnect() || imapServer === null || smtpServer === null) return;
    setChecking(true);
    setError("");
    const typed = address();
    const code = await props.model.addAccount({
      address: typed,
      name: "",
      username: draft.username.trim() || typed,
      password: draft.password,
      imap: imapServer,
      smtp: smtpServer,
    });
    setChecking(false);
    if (code === null) {
      model.keepConnectDraft(null);
      props.onDone?.();
      return;
    }
    setError(code === "duplicate" ? t("email.connect.taken", { address: typed }) : t(EMAIL_ERROR_KEYS[code]));
  };

  return (
    <div class="email-connect">
      <span class="email-connect-icon" aria-hidden="true">
        <Mail />
      </span>
      <h3>{props.title}</h3>
      <p>{t("email.connect.body")}</p>
      <form
        class="email-connect-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready()) void connect();
          else void detect();
        }}
      >
        <label class="email-connect-field">
          <span>{t("email.connect.address")}</span>
          <Input
            type="email"
            required
            autocomplete="off"
            spellcheck={false}
            maxlength={EMAIL_LIMITS.address}
            placeholder={t("email.connect.addressPlaceholder")}
            value={draft.address}
            readonly={checking()}
            aria-invalid={error() ? "true" : undefined}
            aria-describedby={error() ? errorId : undefined}
            onValueChange={(value) => {
              setDraft((current) => {
                current.address = value;
              });
              setError("");
            }}
            onBlur={() => void detect()}
          />
        </label>
        <Show when={found()}>{(text) => <p class="email-connect-hint">{text()}</p>}</Show>
        <Show when={ready() && !oauthOnly() && found() === null}>
          <p class="email-connect-hint">{t("email.connect.notFound")}</p>
        </Show>
        <Show when={oauthOnly()}>
          <p class="email-connect-error" role="alert">
            {t("error.email.oauthOnly")}
          </p>
        </Show>
        <Show when={ready() && !oauthOnly()}>
          <label class="email-connect-field">
            <span>{appPassword() ? t("email.connect.appPassword") : t("email.connect.password")}</span>
            <Input
              type="password"
              autocomplete="off"
              maxlength={EMAIL_LIMITS.password}
              value={draft.password}
              readonly={checking()}
              onValueChange={(value) => {
                setDraft((current) => {
                  current.password = value;
                });
                setError("");
              }}
            />
          </label>
          <Show when={appPassword()}>
            <p class="email-connect-hint">
              <span>{t("email.connect.appPasswordNeeded")}</span>
              <Show when={detected()?.helpUrl}>
                {(url) => (
                  <Button
                    type="button"
                    variant="link"
                    class="email-connect-link"
                    onClick={() => props.model.openUrl(url())}
                  >
                    {t("email.connect.appPasswordLink")}
                  </Button>
                )}
              </Show>
            </p>
          </Show>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            class="email-advanced"
            aria-expanded={servers() ? "true" : "false"}
            onClick={() => setServers(!servers())}
          >
            <ChevronDown aria-hidden="true" />
            {t("email.connect.servers")}
          </Button>
          <div class="email-collapse" data-open={servers() ? "" : undefined} inert={!servers()}>
            <div class="email-servers">
              <label class="email-connect-field" data-wide="">
                <span>{t("email.connect.username")}</span>
                <Input
                  autocomplete="off"
                  spellcheck={false}
                  maxlength={EMAIL_LIMITS.username}
                  placeholder={address()}
                  value={draft.username}
                  readonly={checking()}
                  onValueChange={(value) =>
                    setDraft((current) => {
                      current.username = value;
                    })
                  }
                />
              </label>
              <ServerFields
                label={t("email.connect.imapHost")}
                value={draft.imap}
                disabled={checking()}
                mount={props.menuMount}
                onChange={(change) =>
                  setDraft((current) => {
                    Object.assign(current.imap, change);
                  })
                }
              />
              <ServerFields
                label={t("email.connect.smtpHost")}
                value={draft.smtp}
                disabled={checking()}
                mount={props.menuMount}
                onChange={(change) =>
                  setDraft((current) => {
                    Object.assign(current.smtp, change);
                  })
                }
              />
            </div>
          </div>
        </Show>
        <Show when={error()}>
          <p id={errorId} class="email-connect-error" role="alert">
            {error()}
          </p>
        </Show>
        <Show
          when={ready()}
          fallback={
            <Button type="submit" disabled={!isEmailAddress(address())} loading={detecting()}>
              {t("email.connect.continue")}
            </Button>
          }
        >
          <Button type="submit" disabled={!canConnect()} loading={checking()}>
            <Show when={!checking()}>
              <Lock aria-hidden="true" />
            </Show>
            {checking() ? t("email.connect.checking") : t("email.connect.submit")}
          </Button>
        </Show>
        <Show when={props.onCancel}>
          <Button type="button" variant="ghost" disabled={checking()} onClick={() => props.onCancel?.()}>
            {t("email.connect.cancel")}
          </Button>
        </Show>
      </form>
    </div>
  );
}
