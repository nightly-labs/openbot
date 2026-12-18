import {
  FOLLOW_UP_LIMITS,
  type FollowUpChange,
  type FollowUpItem,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  followUpCheckBack,
  followUpDueText,
  followUpInstant,
  followUpLocalDate,
  snoozeChoices,
  snoozeLabel,
  snoozeUntil,
  topicLabel,
} from "@openbot/team-client/follow-ups";
import {
  AlarmClock,
  Button,
  Check,
  Checkbox,
  ChevronDown,
  ChevronUp,
  Clock3,
  CopyButton,
  IconButton,
  Input,
  Mail,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import type { FollowUpControls } from "./FollowUpSettingsForm";

const aria = (value: boolean) => (value ? "true" : "false");

interface RowProps extends FollowUpControls {
  close?: (() => void) | undefined;
  serverName: string;
  showServer: boolean;
  item: FollowUpItem;
  openMessage: (agentId: string, messageId: string) => void;
  date: (value: string) => string;
}

function EditFollowUp(props: RowProps & { close: () => void }) {
  const { t } = useText();
  const prefix = createUniqueId();
  const zone = () => props.snapshot.settings.timezone;
  const original = untrack(() => props.item);
  const [title, setTitle] = createSignal(original.title);
  const [withTime, setWithTime] = createSignal(original.dueAt?.length !== 10);
  const [date, setDate] = createSignal(original.dueAt ? followUpLocalDate(original.dueAt, untrack(zone)) : "");
  const instant = () => followUpInstant(withTime() ? date() : date().slice(0, 10), zone());
  const invalidDate = () => !!date() && !instant();
  async function save() {
    if (invalidDate() || !title().trim()) return;
    const edit = {
      kind: "edit",
      id: props.item.id,
      title: title(),
      dueAt: instant(),
      updatedAt: original.updatedAt,
    } as const;
    if (await props.change(edit)) props.close();
  }
  return (
    <form
      class="follow-up-field"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label class="follow-up-field">
        {t("followUps.action")}
        <Input
          required
          maxlength={FOLLOW_UP_LIMITS.title}
          value={title()}
          onInput={(event) => setTitle(event.currentTarget.value)}
        />
      </label>
      <label class="follow-up-field">
        {t("followUps.deadline")} · {zone()}
        <Input
          type={withTime() ? "datetime-local" : "date"}
          value={withTime() ? date() : date().slice(0, 10)}
          onInput={(event) => setDate(event.currentTarget.value)}
        />
      </label>
      <label class="follow-up-choice" for={`${prefix}with-time`}>
        <Checkbox
          id={`${prefix}with-time`}
          checked={withTime()}
          onChange={(event) => {
            setWithTime(event.currentTarget.checked);
            if (event.currentTarget.checked && date().length === 10) setDate(`${date()}T09:00`);
          }}
        />
        {t("followUps.withTime")}
      </label>
      <Show when={invalidDate()}>
        <p role="alert">{t("followUps.invalidDate")}</p>
      </Show>
      <div class="follow-up-actions">
        <Button type="submit" size="sm" disabled={props.pending || invalidDate() || !title().trim()}>
          {t("common.save")}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={props.pending} onClick={props.close}>
          {t("common.cancel")}
        </Button>
        <Show when={date()}>
          <Button type="button" size="sm" variant="ghost" onClick={() => setDate("")}>
            {t("followUps.noDeadline")}
          </Button>
        </Show>
      </div>
    </form>
  );
}

export function FollowUpRow(props: RowProps) {
  const { t, format, sourceText } = useText();
  const [section, setSection] = createSignal<"details" | "editing" | "snooze" | "draft" | "more" | null>(null);
  const expanded = (name: "snooze" | "draft") => aria(section() === name);
  const toggle = (name: "snooze" | "draft") =>
    setSection((active) => (active === name ? (name === "snooze" ? "details" : null) : name));
  const item = () => props.item;
  const open = () => item().state === "open";
  const name = () => props.agents.find((agent) => agent.id === item().agentId)?.name;
  const action = (action: Extract<FollowUpChange, { kind: "item" }>["action"]) =>
    void props.change({ kind: "item", id: item().id, action });
  const title = () => (item().source === "github" ? sourceText(item().title) : item().title);
  const reason = () => (item().source === "github" ? sourceText(item().reason) : item().reason);
  const details = () => !!props.close || section() === "details" || section() === "snooze";
  const detailLabel = () => t(details() ? "followUps.hide" : "followUps.details");
  const toggleDetails = () => setSection(details() ? null : "details");
  const undo = () => void props.change({ kind: "undo", id: item().id, updatedAt: item().updatedAt });
  const openSource = () => {
    const id = item().messageId;
    if (id) props.openMessage(item().agentId, id);
  };
  const draft = () => section() === "draft";
  const draftStyle = () => (props.close ? "outline" : "link");
  const doneStyle = () => (props.close ? "default" : "outline");
  const doneButton = () => (
    <Button size="sm" variant={doneStyle()} disabled={props.pending} onClick={() => action("done")}>
      <Check /> {t("common.done")}
    </Button>
  );
  const draftButton = () => (
    <Button size="sm" variant={draftStyle()} aria-expanded={expanded("draft")} onClick={() => toggle("draft")}>
      {t(draft() ? "followUps.hideDraft" : "followUps.viewDraft")}
    </Button>
  );
  const undoButton = () => (
    <Button variant="link" size="sm" onClick={undo} disabled={props.pending}>
      <RotateCcw /> {t("followUps.undo")}
    </Button>
  );
  return (
    <article class="follow-up-row" aria-label={title()}>
      <Show when={section() !== "editing"} fallback={<EditFollowUp {...props} close={() => setSection(null)} />}>
        <Show when={!props.close}>
          <div class="follow-up-row-head">
            <div class="follow-up-heading">
              <h3>
                <bdi>{title()}</bdi>
              </h3>
              <div class="follow-up-meta">
                <Show when={item().pinned && open()}>
                  <Pin aria-label={t("followUps.pin")} />
                </Show>
                <Show when={followUpCheckBack(item())}>
                  <span>{t("followUps.checkBack")}</span>
                </Show>
                <Show
                  when={open()}
                  fallback={<span>{t(item().state === "done" ? "common.done" : "followUps.dismissed")}</span>}
                >
                  <Show when={item().dueAt}>
                    {(time) => (
                      <time datetime={time()}>
                        <Clock3 aria-hidden="true" />
                        {followUpDueText(time(), props.snapshot.settings.timezone, t, format)}
                      </time>
                    )}
                  </Show>
                  <Show when={item().snoozedUntil}>
                    {(time) => (
                      <time datetime={time()}>
                        <AlarmClock aria-hidden="true" />
                        {t("followUps.snoozed", { time: props.date(time()) })}
                      </time>
                    )}
                  </Show>
                </Show>
                <Show when={props.showServer}>
                  <bdi>{props.serverName}</bdi>
                </Show>
              </div>
            </div>
            <div class="follow-up-actions follow-up-primary">
              <Show
                when={item().draft}
                fallback={
                  <Show when={!item().previous && item().messageId}>
                    <Button variant="link" size="sm" onClick={openSource}>
                      {t("followUps.openChat")}
                    </Button>
                  </Show>
                }
              >
                {draftButton()}
              </Show>
              <Show when={item().previous}>
                <Button variant="ghost" size="sm" aria-expanded={aria(details())} onClick={toggleDetails}>
                  {t("followUps.why")}
                  <Show when={details()} fallback={<ChevronDown />}>
                    <ChevronUp />
                  </Show>
                </Button>
                <Show when={open()}>{undoButton()}</Show>
              </Show>
              <Show
                when={open()}
                fallback={
                  <Button size="sm" variant="outline" disabled={props.pending} onClick={() => action("reopen")}>
                    <RotateCcw /> {t("followUps.reopen")}
                  </Button>
                }
              >
                <Show when={item().snoozedUntil}>
                  <Button size="sm" variant="outline" disabled={props.pending} onClick={() => action("unsnooze")}>
                    {t("followUps.unsnooze")}
                  </Button>
                </Show>
                {doneButton()}
              </Show>
              <Show when={!item().previous}>
                <IconButton
                  variant="ghost"
                  label={detailLabel()}
                  aria-expanded={aria(details())}
                  onClick={toggleDetails}
                >
                  <Show when={details()} fallback={<ChevronDown />}>
                    <ChevronUp />
                  </Show>
                </IconButton>
              </Show>
            </div>
          </div>
        </Show>
        <Show when={details()}>
          <div class="follow-up-inset">
            <Show when={props.close}>
              {(close) => (
                <div class="follow-up-meta follow-up-origin">
                  <Show when={item().source === "email"} fallback={<MessageCircle aria-hidden="true" />}>
                    <Mail aria-hidden="true" />
                  </Show>
                  <Show when={name()}>{(agent) => <bdi>{agent()}</bdi>}</Show>
                  <bdi>{props.serverName}</bdi>
                  <Show when={item().messageId}>
                    <Button variant="link" size="sm" onClick={openSource}>
                      {t("followUps.openChat")}
                    </Button>
                  </Show>
                  <Show when={followUpCheckBack(item())}>
                    <span>{t("followUps.checkBack")}</span>
                  </Show>
                  <IconButton variant="ghost" size="icon-sm" label={t("followUps.hide")} onClick={() => close()()}>
                    <X />
                  </IconButton>
                </div>
              )}
            </Show>
            <Show when={!props.close}>
              <Show when={(open() || !item().previous) && reason() !== item().evidence}>
                <p dir="auto">{reason()}</p>
              </Show>
              <div class="follow-up-meta">
                <Show when={item().source === "email"}>
                  <Mail aria-hidden="true" />
                </Show>
                <Show when={!item().previous}>
                  <span>{t("followUps.source")}</span>
                </Show>
                <Show when={!props.showServer}>
                  <bdi>{props.serverName}</bdi>
                </Show>
                <Show when={name()}>{(agent) => <bdi>{agent()}</bdi>}</Show>
                <Show when={!item().previous}>
                  <time datetime={item().sourceAt}>{props.date(item().sourceAt)}</time>
                </Show>
                <span>{t(topicLabel[item().topic])}</span>
              </div>
              <Show when={item().previous}>
                {(previous) => (
                  <>
                    <div class="follow-up-meta">
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => props.openMessage(item().agentId, previous().messageId)}
                      >
                        {t("followUps.earlier")}
                      </Button>
                      <time datetime={previous().sourceAt}>{props.date(previous().sourceAt)}</time>
                    </div>
                    <blockquote dir="auto">{previous().evidence}</blockquote>
                    <div class="follow-up-meta">
                      <Button variant="link" size="sm" onClick={openSource}>
                        {t("followUps.latest")}
                      </Button>
                      <time datetime={item().sourceAt}>{props.date(item().sourceAt)}</time>
                    </div>
                  </>
                )}
              </Show>
            </Show>
            <blockquote dir="auto">{item().evidence}</blockquote>
            <Show when={props.close}>
              <Show when={reason() !== item().evidence && reason() !== title()}>
                <p class="follow-up-note" dir="auto">
                  {reason()}
                </p>
              </Show>
              <Show when={item().previous}>
                {(previous) => (
                  <div class="follow-up-meta">
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => props.openMessage(item().agentId, previous().messageId)}
                    >
                      {t("followUps.earlier")}
                    </Button>
                    <bdi>{previous().evidence}</bdi>
                    {undoButton()}
                  </div>
                )}
              </Show>
            </Show>
            <div class="follow-up-actions">
              <Show when={props.close}>
                {doneButton()}
                <Show when={item().draft}>{draftButton()}</Show>
              </Show>
              <Show when={!props.close && item().draft && !item().previous && item().messageId}>
                <Button variant="link" size="sm" onClick={openSource}>
                  {t("followUps.openChat")}
                </Button>
              </Show>
              <Show when={open()}>
                <Show when={!item().snoozedUntil}>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={props.pending}
                    aria-expanded={expanded("snooze")}
                    onClick={() => toggle("snooze")}
                  >
                    <AlarmClock /> {t("followUps.snooze")}
                  </Button>
                </Show>
                <Show when={props.close}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={aria(section() === "more")}
                    onClick={() => setSection(section() === "more" ? null : "more")}
                  >
                    {t("followUps.more")}
                    <Show when={section() === "more"} fallback={<ChevronDown />}>
                      <ChevronUp />
                    </Show>
                  </Button>
                </Show>
              </Show>
            </div>
            <Show when={open() && (!props.close || section() === "more")}>
              <div class="follow-up-actions">
                <Button variant="ghost" size="sm" disabled={props.pending} onClick={() => setSection("editing")}>
                  <Pencil /> {t("common.edit")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={props.pending}
                  onClick={() => action(item().pinned ? "unpin" : "pin")}
                >
                  <Show when={item().pinned} fallback={<Pin />}>
                    <PinOff />
                  </Show>
                  {t(item().pinned ? "followUps.unpin" : "followUps.pin")}
                </Button>
                <Button
                  variant="destructive-ghost"
                  size="sm"
                  disabled={props.pending}
                  onClick={() => action("dismiss")}
                >
                  {t("followUps.dismiss")}
                </Button>
              </div>
            </Show>
          </div>
        </Show>
        <Show when={draft() && item().draft}>
          {(text) => (
            <div class="follow-up-inset follow-up-draft">
              <div dir="auto">{text()}</div>
              <CopyButton size="sm" variant="ghost" value={text()} />
            </div>
          )}
        </Show>
        <Show when={section() === "snooze" && !item().snoozedUntil && open()}>
          <div class="follow-up-actions follow-up-snooze">
            <For each={snoozeChoices}>
              {(choice) => (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={props.pending}
                  onClick={() => {
                    setSection(null);
                    void props.change({
                      kind: "snooze",
                      id: item().id,
                      until: snoozeUntil(props.snapshot.settings, choice),
                    });
                  }}
                >
                  {t(snoozeLabel[choice])}
                </Button>
              )}
            </For>
          </div>
        </Show>
      </Show>
    </article>
  );
}
