import type { FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type { FollowUpChange } from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  type FollowUpGroup,
  followUpDateFormat,
  followUpSourceStatus,
  followUpSummary,
  unavailableReason,
} from "@openbot/team-client/follow-ups";
import { Button, ChevronLeft, ItemContent, ItemDescription, ItemTitle, RefreshCw } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, createUniqueId, For, onSettled, Show } from "solid-js";
import { ServerLogo } from "../servers/ServerLogo";
import { FollowUpSettingsForm, SourceNotice } from "./FollowUpSettingsForm";

export interface PersonalFollowUpControls {
  groups: readonly FollowUpGroup[];
  preferences: FollowUpPreferences;
  pending: boolean;
  viewDetails: (view: "settings" | "list") => () => void;
  save: (preferences: FollowUpPreferences) => Promise<boolean>;
  change: (serverId: string, command: FollowUpChange) => Promise<boolean>;
}

export function reveal(element: HTMLElement) {
  requestAnimationFrame(() => {
    if (element.isConnected) element.scrollIntoView({ block: "nearest" });
  });
}

export function CheckDetails(props: { notice: JSX.Element; children: JSX.Element }) {
  const { t } = useText();
  const id = createUniqueId();
  const [open, setOpen] = createSignal(false);
  const expanded = () => (open() ? "true" : "false");
  let content: HTMLDivElement | undefined;
  function toggle() {
    if (!open() && content) reveal(content);
    setOpen((value) => !value);
  }
  return (
    <>
      <div class="follow-up-info">
        {props.notice}
        <Button size="sm" variant="link" aria-controls={id} aria-expanded={expanded()} onClick={toggle}>
          {t(open() ? "followUps.hide" : "followUps.details")}
        </Button>
      </div>
      <div ref={content} id={id} hidden={!open()}>
        <Show when={open()}>
          <div class="follow-up-field follow-up-note">{props.children}</div>
        </Show>
      </div>
    </>
  );
}

export function FollowUpSources(
  props: Omit<PersonalFollowUpControls, "save"> & {
    selectMount: HTMLElement | undefined;
    retryServer: (id: string) => void;
  },
) {
  onSettled(() => props.viewDetails("settings"));
  const [now, setNow] = createSignal(Date.now());
  onSettled(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  });
  const [selected, setSelected] = createSignal<string | null>(null);
  const group = createMemo(() => props.groups.find((entry) => entry.id === selected() && entry.snapshot));
  const { t, format } = useText();

  const next = createMemo(() => followUpSummary(props.groups).next);
  const date = (value: string) => format.date(new Date(value), followUpDateFormat(value, props.preferences.timezone));

  function sourceList(server: FollowUpGroup) {
    if (!server.online) return t(unavailableReason(server));
    if (server.failed) return t("error.agent.followUpsRead");
    if (!server.snapshot) return t("common.loading");
    const { settings } = server.snapshot;
    if (!server.snapshot.included || !settings.enabled || !props.preferences.enabled) return t("followUps.paused");
    const sources = [t("followUps.agentChats")];
    if (settings.topics.includes("waiting")) {
      if (settings.mailboxId) sources.push(t("email.page.title"));
      if (settings.github) sources.push(t("connector.github.title"));
    }
    return format.list(sources);
  }

  function checkStatus(server: FollowUpGroup) {
    if (!props.preferences.enabled || !server.snapshot?.included || !server.snapshot.settings.enabled) return null;
    return followUpSourceStatus(server, t, format, now());
  }

  return (
    <Show
      when={group()}
      fallback={
        <div class="follow-up-source-list">
          <For each={props.groups} keyed={(server) => server.id}>
            {(server) => (
              <div class="follow-up-server-choice">
                <ServerLogo serverId={server().id} url={server().logoUrl ?? null} appearance={server().appearance} />
                <ItemContent>
                  <ItemTitle>
                    <bdi>{server().name}</bdi>
                  </ItemTitle>
                  <ItemDescription>{sourceList(server())}</ItemDescription>
                  <Show when={checkStatus(server())}>{(status) => <ItemDescription>{status()}</ItemDescription>}</Show>
                </ItemContent>
                <Show when={server().online && server().failed}>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={props.pending}
                    onClick={() => props.retryServer(server().id)}
                  >
                    {t("common.retry")}
                  </Button>
                </Show>
                <Show when={server().online && !server().failed && server().snapshot}>
                  <Show when={props.preferences.enabled && server().snapshot?.settings.enabled}>
                    <Button
                      class="follow-up-check"
                      size="sm"
                      variant="ghost"
                      disabled={props.pending || !!server().snapshot?.reviewing}
                      aria-label={`${t("followUps.checkNow")} · ${server().name}`}
                      title={t("followUps.review")}
                      onClick={() => void props.change(server().id, { kind: "review" })}
                    >
                      <RefreshCw aria-hidden="true" />
                      <span>{t("followUps.checkNow")}</span>
                    </Button>
                  </Show>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${t("common.edit")} · ${server().name}`}
                    disabled={props.pending}
                    onClick={() => setSelected(server().id)}
                  >
                    {t("common.edit")}
                  </Button>
                </Show>
              </div>
            )}
          </For>
          <div class="follow-up-info follow-up-field">
            <Show when={next()}>
              {(at) => <p class="follow-up-note">{t("followUps.next", { time: date(at()) })}</p>}
            </Show>
            <SourceNotice />
          </div>
        </div>
      }
    >
      {(entry) => (
        <Show when={entry().snapshot}>
          {(snapshot) => (
            <section class="follow-up-sources">
              <div class="follow-up-actions">
                <Button size="sm" variant="ghost" disabled={props.pending} onClick={() => setSelected(null)}>
                  <ChevronLeft /> {t("common.back")}
                </Button>
                <h3 dir="auto">{entry().name}</h3>
              </div>
              <p class="follow-up-note">{t("followUps.local")}</p>
              <FollowUpSettingsForm
                selectMount={props.selectMount}
                agents={snapshot().agents}
                snapshot={snapshot()}
                pending={props.pending}
                change={(command) => props.change(entry().id, command)}
                onSaved={() => setSelected(null)}
              />
            </section>
          )}
        </Show>
      )}
    </Show>
  );
}
