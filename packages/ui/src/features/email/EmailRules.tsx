import { EMAIL_LIMITS, type EmailOverview, emailDomainOf } from "@openbot/contracts/ipc";
import {
  AtSign,
  Button,
  Check,
  ChevronsUpDown,
  Dialog,
  DropdownMenu,
  IconButton,
  Input,
  Plus,
  Search,
  Text,
  Trash2,
  UserRound,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, For, Show } from "solid-js";
import { FolderMark } from "./EmailParts";
import { type EmailSenderMatch, emailSenderMatch } from "./email-model";
import type { EmailViewState } from "./email-state";

interface RuleRow {
  key: string;
  accountId: string;
  match: EmailSenderMatch;
  text: string;
  folderPath: string;
}

function matchText(match: EmailSenderMatch): string {
  return "domain" in match ? `@${match.domain}` : match.address;
}

function rowKey(accountId: string, match: EmailSenderMatch): string {
  return `${accountId} ${matchText(match)}`;
}

function sortKey(row: RuleRow): string {
  const domain = "domain" in row.match ? row.match.domain : emailDomainOf(row.match.address);
  return `${domain} ${"domain" in row.match ? 0 : 1} ${row.text}`;
}

function ruleRows(overview: EmailOverview | null): RuleRow[] {
  const matches = [
    ...(overview?.rules ?? []).map((rule) => ({
      accountId: rule.accountId,
      match: { address: rule.address.toLowerCase() },
      folderPath: rule.folderPath,
    })),
    ...(overview?.domainRules ?? []).map((rule) => ({
      accountId: rule.accountId,
      match: { domain: rule.domain },
      folderPath: rule.folderPath,
    })),
  ];
  return matches
    .map((entry) => ({ ...entry, key: rowKey(entry.accountId, entry.match), text: matchText(entry.match) }))
    .sort((left, right) => sortKey(left).localeCompare(sortKey(right)));
}

export function emailRuleCount(overview: EmailOverview | null): number {
  return (overview?.rules.length ?? 0) + (overview?.domainRules?.length ?? 0);
}

function PickerTrigger(props: { label: string; value: string; disabled?: boolean }) {
  return (
    <DropdownMenu.Trigger class="ui-select-trigger email-rules-picker" data-size="sm" disabled={props.disabled}>
      <span class="sr-only">{props.label}</span>
      <span class="ui-select-value">{props.value}</span>
      <span class="ui-select-trigger-icon">
        <ChevronsUpDown aria-hidden="true" />
      </span>
    </DropdownMenu.Trigger>
  );
}

function FolderPicker(props: {
  view: EmailViewState;
  accountId: string;
  value: string | null;
  label: string;
  onPick: (path: string) => void;
}) {
  const { t } = useText();
  const entries = () => props.view.tree(props.accountId);
  const name = () =>
    props.value === null ? t("email.rules.noFolders") : props.view.pathLabel(props.accountId, props.value);
  return (
    <DropdownMenu.Root placement="bottom-start" gutter={4}>
      <PickerTrigger label={props.label} value={name()} disabled={entries().length === 0} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-move-menu email-rules-menu" aria-label={props.label}>
          <For each={entries()}>
            {(entry) => (
              <DropdownMenu.Item
                class="email-move-item"
                style={{ "--email-depth": String(entry.depth) }}
                disabled={!entry.folder.selectable}
                onSelect={() => props.onPick(entry.folder.path)}
              >
                <FolderMark icon={entry.folder.icon} />
                {entry.folder.name}
                <Show when={entry.folder.path === props.value}>
                  <Check class="ui-menu-trailing" aria-hidden="true" />
                </Show>
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function AccountPicker(props: { view: EmailViewState; value: string; onPick: (accountId: string) => void }) {
  const { t } = useText();
  const address = () => props.view.account(props.value)?.address ?? "";
  return (
    <DropdownMenu.Root placement="bottom-start" gutter={4}>
      <PickerTrigger label={t("email.rules.account")} value={address()} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-rules-menu" aria-label={t("email.rules.account")}>
          <For each={props.view.accounts()}>
            {(account) => (
              <DropdownMenu.Item onSelect={() => props.onPick(account.id)}>
                {account.address}
                <Show when={account.id === props.value}>
                  <Check class="ui-menu-trailing" aria-hidden="true" />
                </Show>
              </DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function RuleSender(props: { row: RuleRow }) {
  return (
    <span class="email-rules-sender">
      <Show
        when={"domain" in props.row.match}
        fallback={<UserRound class="email-rules-sender-icon" aria-hidden="true" />}
      >
        <AtSign class="email-rules-sender-icon" aria-hidden="true" />
      </Show>
      <span class="email-rules-sender-text">{props.row.text}</span>
    </span>
  );
}

export function EmailRulesDialog(props: { view: EmailViewState; onClose: () => void }) {
  const { t } = useText();
  const view = props.view;
  const model = view.model;
  const rows = createMemo(() => ruleRows(view.data.overview));
  const several = () => view.accounts().length > 1;
  const [draft, setDraft] = createSignal("");
  const [invalid, setInvalid] = createSignal(false);
  const [pending, setPending] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [fresh, setFresh] = createSignal<string | null>(null);
  const [chosenAccount, setChosenAccount] = createSignal<string | null>(null);
  const [chosenFolder, setChosenFolder] = createSignal<string | null>(null);
  const account = () => {
    const chosen = chosenAccount();
    return view.accounts().find((entry) => entry.id === chosen)?.id ?? view.accounts()[0]?.id ?? null;
  };
  const folder = () => {
    const accountId = account();
    if (accountId === null) return null;
    const selectable = view.tree(accountId).filter((entry) => entry.folder.selectable);
    const chosen = chosenFolder();
    return selectable.find((entry) => entry.folder.path === chosen)?.folder.path ?? selectable[0]?.folder.path ?? null;
  };
  const shown = createMemo(() => {
    const needle = query().trim().toLowerCase();
    if (!needle) return rows();
    return rows().filter(
      (row) =>
        row.text.includes(needle) || view.pathLabel(row.accountId, row.folderPath).toLowerCase().includes(needle),
    );
  });
  const readMatch = (): EmailSenderMatch | null => {
    const match = emailSenderMatch(draft());
    if (!match) return null;
    return "domain" in match && !model.canUseDomainRules ? null : match;
  };
  const add = async (event: SubmitEvent) => {
    event.preventDefault();
    if (pending()) return;
    const match = readMatch();
    if (!match) {
      setInvalid(true);
      return;
    }
    const accountId = account();
    const folderPath = folder();
    if (accountId === null || folderPath === null) return;
    setPending(true);
    const saved = await model.setRule(accountId, match, folderPath);
    setPending(false);
    if (!saved) return;
    setFresh(rowKey(accountId, match));
    setDraft("");
    setQuery("");
  };
  const fieldLabel = () => (model.canUseDomainRules ? t("email.rules.match") : t("email.rules.address"));
  const placeholder = () => (model.canUseDomainRules ? t("email.rules.matchPlaceholder") : t("email.rules.address"));
  const invalidText = () => (model.canUseDomainRules ? t("email.rules.invalid") : t("email.rules.invalidAddress"));
  const accountChoice = () => (several() ? account() : null);
  const noneText = () =>
    query().trim() === "" ? t("email.rules.empty") : t("email.rules.noMatch", { query: query() });
  const columns = () => (several() ? 4 : 3);
  return (
    <Dialog.Root
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="ui-confirm-dialog-overlay">
          <Dialog.Content as="section" class="ui-dialog-content ui-confirm-dialog email-rules-dialog">
            <header class="email-template-dialog-header">
              <Dialog.Title as="h2" class="ui-confirm-dialog-title">
                {t("email.rules.title")}
              </Dialog.Title>
              <IconButton label={t("common.close")} variant="ghost" onClick={() => props.onClose()}>
                <X aria-hidden="true" />
              </IconButton>
            </header>
            <div class="email-rules-body">
              <form class="email-rules-add" onSubmit={add}>
                <Input
                  size="md"
                  value={draft()}
                  invalid={invalid()}
                  maxlength={EMAIL_LIMITS.address}
                  placeholder={placeholder()}
                  aria-label={fieldLabel()}
                  autocomplete="off"
                  spellcheck={false}
                  onValueChange={(value) => {
                    setDraft(value);
                    setInvalid(false);
                  }}
                />
                <Show when={accountChoice()}>
                  {(accountId) => <AccountPicker view={view} value={accountId()} onPick={setChosenAccount} />}
                </Show>
                <Show when={account()}>
                  {(accountId) => (
                    <FolderPicker
                      view={view}
                      accountId={accountId()}
                      value={folder()}
                      label={t("email.rules.folder")}
                      onPick={setChosenFolder}
                    />
                  )}
                </Show>
                <Button type="submit" size="sm" disabled={draft().trim() === "" || folder() === null || pending()}>
                  <Plus aria-hidden="true" />
                  {t("email.rules.add")}
                </Button>
              </form>
              <Show when={invalid()}>
                <Text as="p" variant="caption" tone="danger" role="alert">
                  {invalidText()}
                </Text>
              </Show>
              <Show when={rows().length > 0}>
                <span class="email-rules-search">
                  <Search class="email-rules-search-icon" aria-hidden="true" />
                  <Input
                    size="md"
                    type="search"
                    value={query()}
                    placeholder={t("email.rules.search")}
                    aria-label={t("email.rules.search")}
                    autocomplete="off"
                    spellcheck={false}
                    onValueChange={setQuery}
                  />
                </span>
              </Show>
              <div class="email-rules-table-wrap">
                <table class="email-rules-table">
                  <thead>
                    <tr>
                      <th scope="col">{t("email.rules.sender")}</th>
                      <Show when={several()}>
                        <th scope="col">{t("email.rules.accountColumn")}</th>
                      </Show>
                      <th scope="col">{t("email.rules.moveTo")}</th>
                      <th scope="col">
                        <span class="sr-only">{t("common.remove")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <For
                      each={shown()}
                      keyed={(row) => row.key}
                      fallback={
                        <tr>
                          <td colspan={columns()} class="email-rules-none">
                            {noneText()}
                          </td>
                        </tr>
                      }
                    >
                      {(row) => (
                        <tr data-fresh={fresh() === row().key ? "" : undefined}>
                          <td>
                            <RuleSender row={row()} />
                          </td>
                          <Show when={several()}>
                            <td class="email-rules-account">{view.account(row().accountId)?.address ?? ""}</td>
                          </Show>
                          <td>
                            <FolderPicker
                              view={view}
                              accountId={row().accountId}
                              value={row().folderPath}
                              label={t("email.rules.folderFor", { match: row().text })}
                              onPick={(path) => {
                                if (path !== row().folderPath) void model.setRule(row().accountId, row().match, path);
                              }}
                            />
                          </td>
                          <td class="email-rules-remove">
                            <IconButton
                              label={t("email.rules.removeFor", { match: row().text })}
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => void model.setRule(row().accountId, row().match, null)}
                            >
                              <Trash2 aria-hidden="true" />
                            </IconButton>
                          </td>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </div>
            </div>
            <footer class="ui-confirm-dialog-actions">
              <Button type="button" onClick={() => props.onClose()}>
                {t("common.done")}
              </Button>
            </footer>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
