import {
  WORKFLOW_EMAIL_ACTIONS,
  WORKFLOW_EMAIL_FILES,
  WORKFLOW_EMAIL_FILTER_LIMIT,
  WORKFLOW_EMAIL_MODES,
  WORKFLOW_EMAIL_TRIGGER_MAILBOX,
  type WorkflowEmailAction,
  type WorkflowEmailFiles,
  type WorkflowEmailMode,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { FilePen, Folder, Inbox, Mail, MessageSquare, MessageSquareReply, Paperclip, Send, Zap } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { useText } from "../../text";
import { useBoard } from "./workflow-board";
import type { WorkflowEmailMailbox } from "./workflow-model";
import { asString, type Choice, oneOf, useField, useTextField } from "./workflow-node-parts";
import { InputRow, SettingRow, StaticRow, Warning } from "./workflow-setting-rows";

export function EmailIcon() {
  return <Mail aria-hidden="true" />;
}

const FILES_LABEL = {
  any: "workflow.email.files.any",
  only: "workflow.email.files.only",
} as const satisfies Record<WorkflowEmailFiles, AppTextKey>;

const FILES_ICONS: Record<WorkflowEmailFiles, () => JSX.Element> = {
  any: () => <Mail aria-hidden="true" />,
  only: () => <Paperclip aria-hidden="true" />,
};

const ACTION_LABEL = {
  reply: "workflow.email.action.reply",
  send: "workflow.email.action.send",
} as const satisfies Record<WorkflowEmailAction, AppTextKey>;

const ACTION_ICONS: Record<WorkflowEmailAction, () => JSX.Element> = {
  reply: () => <MessageSquareReply aria-hidden="true" />,
  send: () => <Mail aria-hidden="true" />,
};

const MODE_LABEL = {
  send: "workflow.email.mode.send",
  draft: "workflow.email.mode.draft",
} as const satisfies Record<WorkflowEmailMode, AppTextKey>;

const MODE_ICONS: Record<WorkflowEmailMode, () => JSX.Element> = {
  send: () => <Send aria-hidden="true" />,
  draft: () => <FilePen aria-hidden="true" />,
};

function useMailboxes() {
  const board = useBoard();
  const mailboxes = () => board.catalogs().email ?? [];
  const choices = (): Choice<string>[] =>
    mailboxes().map((entry) => ({
      value: entry.accountId,
      label: entry.address,
      icon: () => <Inbox aria-hidden="true" />,
    }));
  const folders = (accountId: string): Choice<string>[] =>
    (mailboxes().find((entry) => entry.accountId === accountId)?.folders ?? []).map((folder) => ({
      value: folder.path,
      label: folder.name,
      icon: () => <Folder aria-hidden="true" />,
    }));
  return { choices, folders, empty: () => mailboxes().length === 0 };
}

const onlyMailbox = (mailboxes: readonly WorkflowEmailMailbox[]) =>
  mailboxes.length === 1 ? (mailboxes[0]?.accountId ?? "") : "";

const limited = (set: (value: string) => void) => (value: string) => set(value.slice(0, WORKFLOW_EMAIL_FILTER_LIMIT));

const EMAIL_TRIGGER_DEFAULTS = { connectionId: "", folder: "", from: "", text: "", files: "any" } as const;

export const emailTriggerDefaults = (mailboxes: readonly WorkflowEmailMailbox[]) => ({
  ...EMAIL_TRIGGER_DEFAULTS,
  connectionId: onlyMailbox(mailboxes),
});

export function EmailTriggerRows(props: { id: string; locked: boolean }) {
  const { t } = useText();
  const board = useBoard();
  const mailboxes = useMailboxes();
  const id = () => props.id;
  const [connectionId] = useField<string>(id, "connectionId", EMAIL_TRIGGER_DEFAULTS.connectionId, asString);
  const [folder, setFolder] = useField<string>(id, "folder", EMAIL_TRIGGER_DEFAULTS.folder, asString);
  const [from, setFrom] = useTextField(id, "from", EMAIL_TRIGGER_DEFAULTS.from);
  const [text, setText] = useTextField(id, "text", EMAIL_TRIGGER_DEFAULTS.text);
  const [files, setFiles] = useField<WorkflowEmailFiles>(
    id,
    "files",
    EMAIL_TRIGGER_DEFAULTS.files,
    oneOf(WORKFLOW_EMAIL_FILES),
  );
  const setMailbox = (value: string) => board.setFields(props.id, { connectionId: value, folder: "" });
  const folders = (): Choice<string>[] => {
    const known = mailboxes.folders(connectionId());
    const kept = folder() && !known.some((entry) => entry.value === folder()) ? [folder()] : [];
    return [
      { value: "", label: t("workflow.email.anyFolder"), icon: () => <Folder aria-hidden="true" /> },
      ...known,
      ...kept.map((path) => ({ value: path, label: path, icon: () => <Folder aria-hidden="true" /> })),
    ];
  };
  return (
    <>
      <SettingRow
        name={t("workflow.email.mailbox")}
        value={connectionId()}
        placeholder={t("workflow.email.chooseMailbox")}
        choices={mailboxes.choices()}
        disabled={props.locked}
        onChange={setMailbox}
      />
      <Show when={mailboxes.empty()}>
        <Warning>{t("server.settings.emailMailboxEmpty")}</Warning>
      </Show>
      <SettingRow
        name={t("email.place.folder")}
        value={folder()}
        choices={folders()}
        disabled={props.locked}
        onChange={setFolder}
      />
      <InputRow
        name={t("email.filter.from")}
        value={from()}
        placeholder={t("workflow.email.anySender")}
        disabled={props.locked}
        onChange={limited(setFrom)}
      />
      <InputRow
        name={t("email.compose.subject")}
        value={text()}
        placeholder={t("workflow.email.anySubject")}
        disabled={props.locked}
        onChange={limited(setText)}
      />
      <SettingRow
        name={t("workflow.email.files")}
        value={files()}
        choices={WORKFLOW_EMAIL_FILES.map((value) => ({
          value,
          label: t(FILES_LABEL[value]),
          icon: FILES_ICONS[value],
        }))}
        disabled={props.locked}
        onChange={setFiles}
      />
    </>
  );
}

const EMAIL_OUTPUT_DEFAULTS = {
  connectionId: WORKFLOW_EMAIL_TRIGGER_MAILBOX,
  action: "reply",
  mode: "send",
  to: "",
} as const;

export const emailOutputDefaults = (mailboxes: readonly WorkflowEmailMailbox[], afterTrigger: boolean) =>
  afterTrigger
    ? EMAIL_OUTPUT_DEFAULTS
    : { ...EMAIL_OUTPUT_DEFAULTS, connectionId: onlyMailbox(mailboxes), action: "send" as const };

export function EmailOutputRows(props: { id: string; locked: boolean }) {
  const { t } = useText();
  const board = useBoard();
  const mailboxes = useMailboxes();
  const id = () => props.id;
  const [connectionId, setConnectionId] = useField<string>(
    id,
    "connectionId",
    EMAIL_OUTPUT_DEFAULTS.connectionId,
    asString,
  );
  const [action, setAction] = useField<WorkflowEmailAction>(
    id,
    "action",
    EMAIL_OUTPUT_DEFAULTS.action,
    oneOf(WORKFLOW_EMAIL_ACTIONS),
  );
  const [mode, setMode] = useField<WorkflowEmailMode>(
    id,
    "mode",
    EMAIL_OUTPUT_DEFAULTS.mode,
    oneOf(WORKFLOW_EMAIL_MODES),
  );
  const [to, setTo] = useTextField(id, "to", EMAIL_OUTPUT_DEFAULTS.to);
  const [title, setTitle] = useTextField(id, "title", "");
  const triggers = () => board.triggersBefore(props.id, "email");
  const mailboxChoices = (): Choice<string>[] => [
    ...(triggers().length > 0
      ? [
          {
            value: WORKFLOW_EMAIL_TRIGGER_MAILBOX,
            label: t("workflow.discord.sameServer"),
            icon: () => <Zap aria-hidden="true" />,
          },
        ]
      : []),
    ...mailboxes.choices(),
  ];
  const noMessage = () =>
    action() === "reply" &&
    (triggers().length === 0 ||
      (connectionId() !== WORKFLOW_EMAIL_TRIGGER_MAILBOX &&
        !triggers().some((trigger) => board.field(trigger, "connectionId") === connectionId())));
  return (
    <>
      <SettingRow
        name={t("email.compose.from")}
        value={connectionId()}
        placeholder={t("workflow.email.chooseMailbox")}
        choices={mailboxChoices()}
        disabled={props.locked}
        onChange={setConnectionId}
      />
      <Show when={mailboxes.empty()}>
        <Warning>{t("server.settings.emailMailboxEmpty")}</Warning>
      </Show>
      <SettingRow
        name={t("workflow.email.action")}
        value={action()}
        choices={WORKFLOW_EMAIL_ACTIONS.map((value) => ({
          value,
          label: t(ACTION_LABEL[value]),
          icon: ACTION_ICONS[value],
        }))}
        disabled={props.locked}
        onChange={setAction}
      />
      <Show when={noMessage()}>
        <Warning>{t("error.workflow.emailNoMessage")}</Warning>
      </Show>
      <Show
        when={action() === "send"}
        fallback={
          <StaticRow name={t("email.compose.to")}>
            <MessageSquare aria-hidden="true" />
            <span class="wfn-row-text">{t("workflow.email.replyTo")}</span>
          </StaticRow>
        }
      >
        <InputRow
          name={t("email.compose.to")}
          value={to()}
          placeholder={t("workflow.email.toPlaceholder")}
          disabled={props.locked}
          onChange={limited(setTo)}
        />
        <InputRow
          name={t("email.compose.subject")}
          value={title()}
          placeholder={t("email.compose.subject")}
          disabled={props.locked}
          onChange={setTitle}
        />
      </Show>
      <SettingRow
        name={t("workflow.email.mode")}
        value={mode()}
        choices={WORKFLOW_EMAIL_MODES.map((value) => ({
          value,
          label: t(MODE_LABEL[value]),
          icon: MODE_ICONS[value],
        }))}
        disabled={props.locked}
        onChange={setMode}
      />
    </>
  );
}
