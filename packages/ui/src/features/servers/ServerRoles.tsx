import {
  AGENT_ACCESS_LEVELS,
  AGENT_ACCESS_ROLE_NAME_LIMIT,
  type AgentAccessLevel,
  type AgentAccessLevels,
  type AgentAccessRole,
  agentAccessRank,
  SIDEBAR_UNASSIGNED_SECTION_ID,
  type SidebarLayoutSnapshot,
  sidebarFolderParents,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  buttonVariants,
  Check,
  ChevronDown,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  Ellipsis,
  Folder,
  FolderOpen,
  Heading,
  IconButton,
  Input,
  Plus,
  Search,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  ShieldCheck,
  Text,
  UsersRound,
  X,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack } from "solid-js";
import type { AgentProfile } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";
import { AgentSearchList } from "../marketplace/MarketplaceAgentsDialog";
import { sidebarSectionResolver, sortByLayoutOrder } from "../sidebar/sidebar-agent-order";

export type RoleAgent = Pick<AgentProfile, "id" | "name" | "title" | "avatarSeed" | "avatarHue" | "avatarUrl">;

export type ServerRolePage =
  | { kind: "list" }
  | { kind: "everyone" }
  | { kind: "role"; roleId: string; rename?: boolean };

export type RoleFolders = SidebarLayoutSnapshot;

const LEVEL_LABELS = {
  none: "server.agentAccess.level.none",
  view: "server.agentAccess.level.view",
  chat: "server.agentAccess.level.chat",
  manage: "server.agentAccess.level.manage",
} as const satisfies Record<AgentAccessLevel, AppTextKey>;

const LEVEL_OPTIONS: AgentAccessLevel[] = [...AGENT_ACCESS_LEVELS];
const DEFAULT_LEVEL: AgentAccessLevel = "manage";
const NARROW_WIDTH = 620;

export function everyoneLevel(everyone: AgentAccessLevels, agentId: string): AgentAccessLevel {
  return everyone[agentId] ?? DEFAULT_LEVEL;
}

export function roleLevel(role: AgentAccessRole, agentId: string): AgentAccessLevel {
  return role.agents[agentId] ?? "none";
}

interface FolderNode {
  id: string;
  name: string;
  folder: boolean;
  agents: RoleAgent[];
  children: FolderNode[];
  total: number;
}

function folderTree(agents: readonly RoleAgent[], layout: RoleFolders, unassignedName: string): FolderNode[] {
  const names = new Map(layout.sections.map((section) => [section.id, section.name]));
  const parents = sidebarFolderParents(layout);
  const sectionOf = sidebarSectionResolver(layout);
  const byFolder = new Map<string, RoleAgent[]>();
  for (const agent of sortByLayoutOrder(agents, layout.agentOrder)) {
    const folderId = sectionOf(agent.id);
    byFolder.set(folderId, [...(byFolder.get(folderId) ?? []), agent]);
  }
  const node = (id: string): FolderNode => {
    const children = layout.order
      .filter((childId) => names.has(childId) && parents.get(childId) === id)
      .map(node)
      .filter((child) => child.total > 0);
    const own = byFolder.get(id) ?? [];
    return {
      id,
      name: names.get(id) ?? "",
      folder: true,
      agents: own,
      children,
      total: own.length + children.reduce((sum, child) => sum + child.total, 0),
    };
  };
  const loose = byFolder.get(SIDEBAR_UNASSIGNED_SECTION_ID) ?? [];
  const unassigned: FolderNode = {
    id: SIDEBAR_UNASSIGNED_SECTION_ID,
    name: unassignedName,
    folder: false,
    agents: loose,
    children: [],
    total: loose.length,
  };
  const rootIds = layout.order.filter(
    (id) => id === SIDEBAR_UNASSIGNED_SECTION_ID || (names.has(id) && !parents.has(id)),
  );
  if (!rootIds.includes(SIDEBAR_UNASSIGNED_SECTION_ID)) rootIds.push(SIDEBAR_UNASSIGNED_SECTION_ID);
  return rootIds
    .map((id) => (id === SIDEBAR_UNASSIGNED_SECTION_ID ? unassigned : node(id)))
    .filter((folder) => folder.total > 0);
}

function AgentFace(props: { agent: RoleAgent }) {
  return (
    <span class="integrations-agent-face" data-size="sm">
      <AgentAvatar agent={props.agent} motion="idle" />
    </span>
  );
}

interface RoleScope {
  title: string;
  role: AgentAccessRole | null;
  level: (agentId: string) => AgentAccessLevel;
  floor: (agentId: string) => AgentAccessLevel | undefined;
  set: (agentIds: readonly string[], level: AgentAccessLevel) => void;
  remove: ((agentId: string) => void) | null;
}

function AgentLevelRow(props: {
  scope: RoleScope;
  agent: RoleAgent;
  everyone: AgentAccessLevel;
  disabled: boolean;
  menuMount: HTMLElement | undefined;
}) {
  const { t } = useText();
  const blocked = (option: AgentAccessLevel) => {
    const floor = props.scope.floor(props.agent.id);
    return floor !== undefined && agentAccessRank(option) <= agentAccessRank(floor);
  };
  const note = () => (props.scope.role && props.everyone !== "none" ? props.everyone : undefined);
  return (
    <div class="server-roles-agent">
      <AgentFace agent={props.agent} />
      <span class="server-roles-agent-text">
        <span class="server-roles-agent-name">{props.agent.name}</span>
        <Show when={note()}>
          {(level) => (
            <span class="server-roles-agent-note">
              {t("server.roles.everyoneLevel", { level: t(LEVEL_LABELS[level()]) })}
            </span>
          )}
        </Show>
      </span>
      <span class="server-roles-agent-actions">
        <Select<AgentAccessLevel>
          options={LEVEL_OPTIONS}
          value={props.scope.level(props.agent.id)}
          disabled={props.disabled}
          placement="bottom-end"
          optionDisabled={blocked}
          disallowEmptySelection={true}
          onChange={(level) => {
            if (level && level !== props.scope.level(props.agent.id)) props.scope.set([props.agent.id], level);
          }}
          itemComponent={(item) => <SelectItem item={item.item}>{t(LEVEL_LABELS[item.item.rawValue])}</SelectItem>}
        >
          <SelectTrigger
            size="sm"
            class="server-roles-level server-roles-row-level"
            aria-label={t("server.roles.agentLevel", { role: props.scope.title, agent: props.agent.name })}
          >
            <SelectValue<AgentAccessLevel>>{(state) => t(LEVEL_LABELS[state.selectedOption()])}</SelectValue>
          </SelectTrigger>
          <SelectContent mount={props.menuMount} class="server-roles-level-menu" />
        </Select>
        <Show when={props.scope.remove}>
          {(remove) => (
            <IconButton
              label={t("server.roles.removeAgent", { agent: props.agent.name, role: props.scope.title })}
              variant="ghost"
              disabled={props.disabled}
              onClick={() => remove()(props.agent.id)}
            >
              <X />
            </IconButton>
          )}
        </Show>
      </span>
    </div>
  );
}

function FolderGroup(props: {
  node: FolderNode;
  depth: number;
  collapsed: (id: string) => boolean;
  onToggle: (id: string) => void;
  row: (agent: RoleAgent) => JSX.Element;
}) {
  const { t } = useText();
  const bodyId = () => `server-roles-folder-${props.node.id}`;
  const closed = () => props.collapsed(props.node.id);
  const expanded = () => (closed() ? "false" : "true");
  const collapsedMark = () => (closed() ? "" : undefined);
  return (
    <section class="server-roles-folder" data-depth={String(props.depth)} aria-label={props.node.name}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="server-roles-folder-toggle"
        aria-expanded={expanded()}
        aria-controls={bodyId()}
        onClick={() => props.onToggle(props.node.id)}
      >
        <Show when={props.node.folder}>
          <Show when={closed()} fallback={<FolderOpen class="server-roles-folder-icon" aria-hidden="true" />}>
            <Folder class="server-roles-folder-icon" aria-hidden="true" />
          </Show>
        </Show>
        <span class="server-roles-folder-name">{props.node.name}</span>
        <Show when={closed()}>
          <span class="server-roles-folder-count">{t("sidebar.section.count", { count: props.node.total })}</span>
        </Show>
        <ChevronDown class="server-roles-folder-chevron" data-collapsed={collapsedMark()} aria-hidden="true" />
      </Button>
      <Show when={!closed()}>
        <div id={bodyId()} class="server-roles-folder-body">
          <For each={props.node.agents}>{(agent) => props.row(agent)}</For>
          <For each={props.node.children}>
            {(child) => (
              <FolderGroup
                node={child}
                depth={props.depth + 1}
                collapsed={props.collapsed}
                onToggle={props.onToggle}
                row={props.row}
              />
            )}
          </For>
        </div>
      </Show>
    </section>
  );
}

function AddAgentsDialog(props: {
  scope: RoleScope;
  agents: RoleAgent[];
  everyone: AgentAccessLevels;
  onClose: () => void;
}) {
  const { t } = useText();
  const [chosen, setChosen] = createSignal<ReadonlySet<string>>(new Set());
  const [level, setLevel] = createSignal<AgentAccessLevel>(untrack(() => (props.scope.role ? "manage" : "chat")));
  const levelBlocked = (option: AgentAccessLevel) => !props.scope.role && option === DEFAULT_LEVEL;
  const blocked = (agent: RoleAgent) =>
    props.scope.role !== null && agentAccessRank(everyoneLevel(props.everyone, agent.id)) >= agentAccessRank(level());
  const picked = () => props.agents.filter((agent) => chosen().has(agent.id) && !blocked(agent));
  let content: HTMLElement | undefined;
  const [mount, setMount] = createSignal<HTMLElement | undefined>();
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="integration-dialog-backdrop" data-nested="" />
        <Dialog.Content
          class="integration-wizard integration-wizard-dialog marketplace-skill-agents-dialog server-roles-add-dialog"
          data-nested=""
          as="section"
          ref={(element) => {
            content = element;
            setMount(element);
          }}
          onOpenAutoFocus={(event) => {
            const search = content?.querySelector<HTMLElement>("input[type=search]");
            if (!search) return;
            event.preventDefault();
            search.focus({ preventScroll: true });
          }}
        >
          <header class="marketplace-skill-dialog-head">
            <Dialog.Title as="h2" class="ui-heading" data-size="md" data-tone="primary">
              {t("server.roles.addAgentsTo", { role: props.scope.title })}
            </Dialog.Title>
            <IconButton label={t("common.close")} variant="ghost" data-cuelume-tap="close" onClick={props.onClose}>
              <X />
            </IconButton>
          </header>
          <form
            class="integration-wizard-form"
            onSubmit={(event) => {
              event.preventDefault();
              const ids = picked().map((agent) => agent.id);
              if (ids.length > 0) props.scope.set(ids, level());
              props.onClose();
            }}
          >
            <div class="integration-wizard-body">
              <AgentSearchList
                agents={props.agents}
                label={t("server.roles.addAgentsTo", { role: props.scope.title })}
                checked={(agentId) => chosen().has(agentId)}
                set={(agents, on) => {
                  const next = new Set(chosen());
                  for (const agent of agents) {
                    if (on) next.add(agent.id);
                    else next.delete(agent.id);
                  }
                  setChosen(next);
                }}
                blocked={blocked}
                note={(agent) =>
                  props.scope.role
                    ? t("server.roles.everyoneLevel", {
                        level: t(LEVEL_LABELS[everyoneLevel(props.everyone, agent.id)]),
                      })
                    : undefined
                }
              />
            </div>
            <div class="integration-wizard-foot server-roles-add-foot">
              <Button type="button" variant="ghost" onClick={props.onClose}>
                {t("common.cancel")}
              </Button>
              <Select<AgentAccessLevel>
                options={LEVEL_OPTIONS}
                value={level()}
                placement="top-end"
                optionDisabled={levelBlocked}
                disallowEmptySelection={true}
                onChange={(next) => {
                  if (next && next !== level()) setLevel(next);
                }}
                itemComponent={(item) => (
                  <SelectItem item={item.item}>{t(LEVEL_LABELS[item.item.rawValue])}</SelectItem>
                )}
              >
                <SelectTrigger class="server-roles-add-level" aria-label={t("server.roles.levelToGive")}>
                  <SelectValue<AgentAccessLevel>>{(state) => t(LEVEL_LABELS[state.selectedOption()])}</SelectValue>
                </SelectTrigger>
                <SelectContent mount={mount()} class="server-roles-level-menu" />
              </Select>
              <Button type="submit" class="marketplace-skill-dialog-submit" disabled={picked().length === 0}>
                <span>
                  {picked().length === 0
                    ? t("server.roles.chooseAgents")
                    : t("server.roles.addCount", { count: picked().length })}
                </span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RoleNameField(props: { name: string; disabled: boolean; onDone: (name: string | null) => void }) {
  const { t } = useText();
  const [draft, setDraft] = createSignal(() => props.name);
  let done = false;
  let field: HTMLInputElement | undefined;
  let focused = false;
  createEffect(
    () => props.disabled,
    (disabled) => {
      if (disabled || focused || !field) return;
      focused = true;
      field.focus();
      field.select();
    },
  );
  function finish(keep: boolean) {
    if (done) return;
    done = true;
    const name = draft().trim();
    props.onDone(keep && name && name !== props.name ? name : null);
  }
  return (
    <Input
      ref={(element: HTMLInputElement) => {
        field = element;
        element.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          finish(event.key === "Enter");
        });
      }}
      class="server-roles-rename"
      aria-label={t("server.roles.name")}
      value={draft()}
      maxlength={AGENT_ACCESS_ROLE_NAME_LIMIT}
      disabled={props.disabled}
      onValueChange={setDraft}
      onBlur={() => finish(true)}
    />
  );
}

function RoleActions(props: { name: string; disabled: boolean; onRename: () => void; onDelete: () => void }) {
  const { t } = useText();
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4} modal={false}>
      <DropdownMenu.Trigger
        class={`${buttonVariants({ variant: "ghost", size: "icon-sm" })} ui-icon-button`}
        disabled={props.disabled}
        aria-label={t("server.roles.actions", { role: props.name })}
      >
        <Ellipsis aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={props.onRename}>{t("server.roles.rename")}</DropdownMenu.Item>
          <DropdownMenu.Item class="ui-action-menu-danger" onSelect={props.onDelete}>
            {t("server.roles.deleteRole")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

interface RoleEntry {
  page: ServerRolePage;
  id: string;
  name: string;
  detail: string;
  role: AgentAccessRole | null;
}

export interface ServerRolesPanelProps {
  agents: RoleAgent[];
  everyone: AgentAccessLevels;
  roles: AgentAccessRole[];
  folders: RoleFolders | undefined;
  page: ServerRolePage;
  disabled: boolean;
  menuMount: HTMLElement | undefined;
  onPage: (page: ServerRolePage) => void;
  onNarrow: (narrow: boolean) => void;
  onCreate: () => void;
  onRename: (roleId: string, name: string) => void;
  onDelete: (roleId: string) => void;
  onSetEveryoneLevels: (levels: ReadonlyMap<string, AgentAccessLevel>) => void;
  onSetRoleLevels: (roleId: string, levels: ReadonlyMap<string, AgentAccessLevel>) => void;
}

export function ServerRolesPanel(props: ServerRolesPanelProps) {
  const { t } = useText();
  const [deleteId, setDeleteId] = createSignal<string | null>(null);
  const [adding, setAdding] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [collapsed, setCollapsed] = createSignal<ReadonlySet<string>>(new Set());
  const [narrow, setNarrow] = createSignal(false);
  let observer: ResizeObserver | undefined;
  onSettled(() => () => observer?.disconnect());

  const selectedRole = () => {
    const page = props.page;
    return page.kind === "role" ? props.roles.find((role) => role.id === page.roleId) : undefined;
  };
  const renaming = () => {
    const page = props.page;
    return page.kind === "role" && page.rename === true;
  };
  const deleting = () => props.roles.find((role) => role.id === deleteId());
  const everyone = (agentId: string) => everyoneLevel(props.everyone, agentId);
  const levels = (agentIds: readonly string[], level: AgentAccessLevel) =>
    new Map(agentIds.map((agentId) => [agentId, level] as const));

  const scope = createMemo<RoleScope>(() => {
    const role = selectedRole();
    if (!role)
      return {
        title: t("server.roles.everyone"),
        role: null,
        level: everyone,
        floor: () => undefined,
        set: (agentIds, level) => props.onSetEveryoneLevels(levels(agentIds, level)),
        remove: null,
      };
    return {
      title: role.name,
      role,
      level: (agentId) => roleLevel(role, agentId),
      floor: everyone,
      set: (agentIds, level) => props.onSetRoleLevels(role.id, levels(agentIds, level)),
      remove: (agentId) => props.onSetRoleLevels(role.id, levels([agentId], "none")),
    };
  });
  const givenBy = (role: AgentAccessRole | null) =>
    props.agents.filter((agent) =>
      role ? roleLevel(role, agent.id) !== "none" : everyone(agent.id) !== DEFAULT_LEVEL,
    );
  const assigned = createMemo(() => givenBy(scope().role));
  const candidates = () => {
    const role = scope().role;
    const shown = new Set(assigned().map((agent) => agent.id));
    return props.agents.filter(
      (agent) => !shown.has(agent.id) && (role === null || everyone(agent.id) !== DEFAULT_LEVEL),
    );
  };
  const tree = createMemo(() =>
    props.folders && props.folders.sections.length > 0
      ? folderTree(assigned(), props.folders, t("sidebar.section.unassigned"))
      : null,
  );
  const toggle = (id: string) => {
    const next = new Set(collapsed());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
  };

  const entries = (): RoleEntry[] => {
    const search = query().trim().toLocaleLowerCase();
    const all: RoleEntry[] = [
      {
        page: { kind: "everyone" },
        id: "everyone",
        name: t("server.roles.everyone"),
        detail: t("server.roles.allMembers"),
        role: null,
      },
    ];
    for (const role of props.roles) {
      all.push({
        page: { kind: "role", roleId: role.id },
        id: role.id,
        name: role.name,
        detail: t("server.roles.memberCount", { count: role.memberIds.length }),
        role,
      });
    }
    return all.filter((entry) => !search || entry.name.toLocaleLowerCase().includes(search));
  };
  const selectedId = () => selectedRole()?.id ?? "everyone";
  const listPage = () => props.page.kind === "list" || (props.page.kind === "role" && !selectedRole());
  const showList = () => !narrow() || listPage();
  const showDetail = () => !narrow() || !listPage();

  const row = (agent: RoleAgent) => (
    <AgentLevelRow
      scope={scope()}
      agent={agent}
      everyone={everyone(agent.id)}
      disabled={props.disabled}
      menuMount={props.menuMount}
    />
  );

  const roleList = () => (
    <nav class="server-roles-nav" aria-label={t("server.roles.listLabel")}>
      <label class="search-field server-roles-search">
        <Search aria-hidden="true" />
        <Input
          type="search"
          aria-label={t("server.roles.search")}
          placeholder={t("server.roles.search")}
          value={query()}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      <Show
        when={entries().length > 0}
        fallback={
          <Text as="p" variant="body-sm" tone="muted" class="server-roles-nav-none">
            {t("server.roles.noMatch", { query: query().trim() })}
          </Text>
        }
      >
        <ul class="server-roles-nav-list">
          <For each={entries()}>
            {(entry) => {
              const current = () => entry.id === selectedId();
              const currentMark = () => (current() ? "true" : undefined);
              const selectedMark = () => (current() ? "" : undefined);
              return (
                <li>
                  <Button
                    type="button"
                    variant="ghost"
                    class="server-roles-nav-item"
                    aria-current={currentMark()}
                    data-selected={selectedMark()}
                    onClick={() => props.onPage(entry.page)}
                  >
                    <Show when={entry.role} fallback={<UsersRound class="server-roles-nav-icon" aria-hidden="true" />}>
                      <ShieldCheck class="server-roles-nav-icon" aria-hidden="true" />
                    </Show>
                    <span class="server-roles-nav-text">
                      <span class="server-roles-nav-name">{entry.name}</span>
                      <span class="server-roles-nav-detail">{entry.detail}</span>
                    </span>
                    <span class="server-roles-nav-count" aria-hidden="true">
                      {givenBy(entry.role).length}
                    </span>
                    <span class="sr-only">{t("server.roles.agentCount", { count: givenBy(entry.role).length })}</span>
                  </Button>
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
      <Button
        type="button"
        variant="ghost"
        class="server-roles-nav-create"
        disabled={props.disabled}
        onClick={props.onCreate}
      >
        <Plus aria-hidden="true" />
        {t("server.roles.create")}
      </Button>
    </nav>
  );

  const detail = () => {
    const current = scope();
    const role = current.role;
    const others = () => props.agents.filter((agent) => everyone(agent.id) === DEFAULT_LEVEL).length;
    const renameTarget = () => (role && renaming() ? role : undefined);
    return (
      <div class="server-roles-detail">
        <div class="server-roles-detail-head">
          <Show when={role} fallback={<UsersRound class="server-roles-detail-icon" aria-hidden="true" />}>
            <ShieldCheck class="server-roles-detail-icon" aria-hidden="true" />
          </Show>
          <div class="server-roles-detail-title">
            <Show
              when={renameTarget()}
              fallback={
                <Heading as="h3" size="md" class="server-roles-detail-name">
                  {current.title}
                </Heading>
              }
            >
              {(item) => (
                <RoleNameField
                  name={item().name}
                  disabled={props.disabled}
                  onDone={(name) => {
                    if (name) props.onRename(item().id, name);
                    props.onPage({ kind: "role", roleId: item().id });
                  }}
                />
              )}
            </Show>
            <Text variant="caption" tone="muted">
              {role ? t("server.roles.memberCount", { count: role.memberIds.length }) : t("server.roles.allMembers")}
            </Text>
          </div>
          <Show when={role}>
            {(item) => (
              <RoleActions
                name={item().name}
                disabled={props.disabled}
                onRename={() => props.onPage({ kind: "role", roleId: item().id, rename: true })}
                onDelete={() => setDeleteId(item().id)}
              />
            )}
          </Show>
        </div>
        <Show when={!role}>
          <div class="ui-item-group settings-modal-card" data-surface="default">
            <div class="ui-item settings-modal-row" data-size="default">
              <div class="ui-item-content">
                <strong class="ui-item-title">{t("server.roles.otherAgents", { count: others() })}</strong>
              </div>
              <div class="ui-item-actions">
                <Text variant="label-sm" tone="muted">
                  {t(LEVEL_LABELS[DEFAULT_LEVEL])}
                </Text>
              </div>
            </div>
          </div>
        </Show>
        <SettingsSection
          title={t("server.roles.agentsTitle", { count: assigned().length })}
          actions={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="server-roles-create"
              disabled={props.disabled || candidates().length === 0}
              onClick={() => setAdding(true)}
            >
              <Plus aria-hidden="true" />
              {t("server.roles.addAgents")}
            </Button>
          }
        >
          <div class="ui-item-group settings-modal-card server-roles-agents" data-surface="default">
            <Show
              when={assigned().length > 0}
              fallback={
                <div class="ui-item server-settings-empty-row">
                  <div class="ui-item-content">
                    <Text variant="caption" tone="muted">
                      {role ? t("server.roles.noRoleAgents") : t("server.roles.noEveryoneAgents")}
                    </Text>
                  </div>
                </div>
              }
            >
              <Show when={tree()} fallback={<For each={assigned()}>{(agent) => row(agent)}</For>}>
                {(folders) => (
                  <For each={folders()}>
                    {(node) => (
                      <FolderGroup
                        node={node}
                        depth={0}
                        collapsed={(id) => collapsed().has(id)}
                        onToggle={toggle}
                        row={row}
                      />
                    )}
                  </For>
                )}
              </Show>
            </Show>
          </div>
        </SettingsSection>
      </div>
    );
  };

  return (
    <div
      class="server-roles"
      data-narrow={narrow() ? "" : undefined}
      ref={(element: HTMLDivElement) => {
        observer?.disconnect();
        let reported: boolean | undefined;
        observer = new ResizeObserver(([entry]) => {
          const next = (entry?.contentRect.width ?? NARROW_WIDTH) < NARROW_WIDTH;
          if (next === reported) return;
          reported = next;
          setNarrow(next);
          props.onNarrow(next);
        });
        observer.observe(element);
      }}
    >
      <Show when={showList()}>{roleList()}</Show>
      <Show when={showDetail()}>{detail()}</Show>
      <Show when={adding()}>
        <AddAgentsDialog
          scope={scope()}
          agents={candidates()}
          everyone={props.everyone}
          onClose={() => setAdding(false)}
        />
      </Show>
      <Show when={deleting()}>
        {(role) => (
          <ConfirmDialog
            open
            initialFocus="cancel"
            title={t("server.roles.deleteTitle", { name: role().name })}
            description={t("server.roles.deleteDescription")}
            confirmLabel={t("server.roles.delete")}
            onCancel={() => setDeleteId(null)}
            onConfirm={() => {
              setDeleteId(null);
              props.onDelete(role().id);
            }}
          />
        )}
      </Show>
    </div>
  );
}

function MenuMark(props: { on: boolean }) {
  return (
    <span class="ui-menu-check" data-checked={props.on ? "" : undefined}>
      <Show when={props.on}>
        <Check aria-hidden="true" />
      </Show>
    </span>
  );
}

const SERVER_ROLE_LABELS = {
  admin: "server.role.admin",
  member: "server.role.member",
} as const satisfies Record<"admin" | "member", AppTextKey>;

export interface MemberRoleMenuProps {
  memberName: string;
  serverRole: "admin" | "member";
  roles: readonly Pick<AgentAccessRole, "id" | "name" | "memberIds">[] | undefined;
  memberId: string;
  disabled: boolean;
  mount: HTMLElement | undefined;
  onServerRole: (role: "admin" | "member", trigger: HTMLElement) => void;
  onToggleRole: (roleId: string, on: boolean) => void;
}

export function MemberRoleMenu(props: MemberRoleMenuProps) {
  const { t } = useText();
  let triggerElement: HTMLElement | undefined;
  const summary = () => {
    if (props.serverRole !== "member") return t(SERVER_ROLE_LABELS[props.serverRole]);
    const names = (props.roles ?? [])
      .filter((role) => role.memberIds.includes(props.memberId))
      .map((role) => role.name);
    return names.length > 0 ? names.join(" · ") : t(SERVER_ROLE_LABELS.member);
  };
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4} modal={false}>
      <DropdownMenu.Trigger
        ref={(element) => (triggerElement = element)}
        class={`${buttonVariants({ variant: "ghost", size: "sm" })} server-roles-member-trigger`}
        disabled={props.disabled}
        aria-label={t("server.members.rolesOf", { name: props.memberName, roles: summary() })}
      >
        <span class="server-roles-member-summary">{summary()}</span>
        <ChevronDown aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal mount={props.mount ?? document.body}>
        <DropdownMenu.Content>
          <span class="ui-menu-label" aria-hidden="true">
            {t("server.members.serverRole")}
          </span>
          <DropdownMenu.RadioGroup
            aria-label={t("server.members.serverRole")}
            value={props.serverRole}
            onChange={(value: string) => {
              const role = value === "admin" ? "admin" : "member";
              if (role !== props.serverRole && triggerElement) props.onServerRole(role, triggerElement);
            }}
          >
            <For each={["member", "admin"] as const}>
              {(role) => (
                <DropdownMenu.RadioItem value={role}>
                  <MenuMark on={props.serverRole === role} />
                  {t(SERVER_ROLE_LABELS[role])}
                </DropdownMenu.RadioItem>
              )}
            </For>
          </DropdownMenu.RadioGroup>
          <Show when={props.serverRole === "member" && props.roles && props.roles.length > 0 ? props.roles : null}>
            {(roles) => (
              <>
                <DropdownMenu.Separator />
                <span class="ui-menu-label" aria-hidden="true">
                  {t("server.members.roles")}
                </span>
                <For each={roles()}>
                  {(role) => (
                    <DropdownMenu.CheckboxItem
                      checked={role.memberIds.includes(props.memberId)}
                      closeOnSelect={false}
                      onChange={(on: boolean) => props.onToggleRole(role.id, on)}
                    >
                      <MenuMark on={role.memberIds.includes(props.memberId)} />
                      {role.name}
                    </DropdownMenu.CheckboxItem>
                  )}
                </For>
              </>
            )}
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
