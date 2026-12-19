import type { FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { FOLLOW_UP_LIMITS, type FollowUpChange } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { type FollowUpGroup, followUpDateFormat, followUpSummary } from "@openbot/team-client/follow-ups";
import { Button, ChevronLeft, ChevronRight, RefreshCw, ShieldCheck } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, For, Show } from "solid-js";
import { FollowUpSettingsForm } from "./FollowUpSettingsForm";

export interface PersonalFollowUpControls {
  groups: readonly FollowUpGroup[];
  preferences: FollowUpPreferences;
  pending: boolean;
  save: (preferences: FollowUpPreferences) => Promise<boolean>;
  change: (serverId: string, command: FollowUpChange) => Promise<boolean>;
}

export function FollowUpSources(props: Omit<PersonalFollowUpControls, "save"> & { optionsId: string }) {
  const [selected, setSelected] = createSignal<string | null>(null);
  const group = createMemo(() => props.groups.find((entry) => entry.id === selected() && entry.snapshot));
  const { t, format } = useText();

  const summary = createMemo(() => followUpSummary(props.groups));
  const usage = () =>
    props.groups.length === 1
      ? t("followUps.usage", {
          used: format.number(summary().used),
          limit: format.number(FOLLOW_UP_LIMITS.dailyReviews),
        })
      : t("followUps.total", { used: format.number(summary().used) });
  const date = (value: string) => format.date(new Date(value), followUpDateFormat(value, props.preferences.timezone));

  return (
    <details
      class="follow-up-options"
      aria-label={t("followUps.sources")}
      name={props.optionsId}
      onToggle={(event) => {
        if (!event.currentTarget.open) setSelected(null);
      }}
    >
      <summary data-settings-row="followUps.sources">
        <ChevronLeft class="follow-up-back" aria-hidden="true" />
        <span>{t("followUps.sources")}</span>
        <ChevronRight class="follow-up-forward" aria-hidden="true" />
      </summary>
      <Show
        when={group()}
        fallback={
          <div class="follow-up-field">
            <For each={props.groups} keyed={(server) => server.id}>
              {(server) => (
                <div class="follow-up-actions follow-up-server">
                  <span dir="auto">{server().name}</span>
                  <span class="follow-up-note">
                    {!server().online
                      ? t("followUps.offline")
                      : server().failed
                        ? t("error.agent.followUpsRead")
                        : !server().snapshot
                          ? t("common.loading")
                          : null}
                  </span>
                  <div class="follow-up-actions follow-up-save">
                    <Show when={props.preferences.enabled && server().snapshot?.settings.enabled}>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={props.pending || !!server().snapshot?.reviewing}
                        aria-label={`${t("followUps.review")} · ${server().name}`}
                        onClick={() => void props.change(server().id, { kind: "review" })}
                      >
                        <RefreshCw /> {t("followUps.review")}
                      </Button>
                    </Show>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`${t("followUps.sources")} · ${server().name}`}
                      disabled={!server().snapshot || props.pending}
                      onClick={() => setSelected(server().id)}
                    >
                      {t("followUps.sources")} <ChevronRight />
                    </Button>
                  </div>
                </div>
              )}
            </For>
            <div class="follow-up-meta" aria-live="polite">
              <span>
                {t("followUps.standard")} · {usage()}
              </span>
              <Show when={summary().last}>{(at) => <span>{t("followUps.checked", { time: date(at()) })}</span>}</Show>
              <Show when={summary().next}>{(at) => <span>{t("followUps.next", { time: date(at()) })}</span>}</Show>
            </div>
            <p class="follow-up-disclosure">
              <ShieldCheck aria-hidden="true" />
              {t("followUps.standard")} · {t("followUps.use")}
            </p>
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
    </details>
  );
}
