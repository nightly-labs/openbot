import { ProviderLogo } from "@openbot/brand";
import type { AgentProviderId, ClientAgentModelOption } from "@openbot/contracts/ipc";
import { agentProviderName, isAgentProvider } from "@openbot/contracts/ipc";
import type { JevonianTargetChoice } from "@openbot/contracts/jevonian";
import { Check, ChevronDown, ChevronUp, IconButton, Plus, Popover, Search, Trash2 } from "@openbot/ui";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

export interface ProviderBucket {
  bucketId: string;
  provider: string;
  logoProvider: AgentProviderId | "unknown";
  label: string;
  subtitle: string;
  models: CatalogModelEntry[];
}

export interface CatalogModelEntry {
  key: string;
  provider: string;
  model: string;
  displayName: string;
  serviceName: string;
  bucketId: string;
  logoProvider: AgentProviderId | "unknown";
  free: boolean;
  defaultEffort: string | null;
  supportedEfforts: readonly string[];
}

const EFFORT_ITEMS: readonly { value: string; label: string; shortLabel: string; desc: string }[] = [
  { value: "", label: "Default effort", shortLabel: "Default", desc: "Use model or window default effort" },
  { value: "minimal", label: "Minimal", shortLabel: "Minimal", desc: "Fastest response, minimal thinking" },
  { value: "low", label: "Low", shortLabel: "Low", desc: "Quick tasks and light reasoning" },
  { value: "medium", label: "Medium", shortLabel: "Medium", desc: "Balanced speed and reasoning depth" },
  { value: "high", label: "High", shortLabel: "High", desc: "Deep multi-step reasoning" },
  { value: "xhigh", label: "Extra High", shortLabel: "Extra High", desc: "Maximum reasoning for complex problems" },
];

function inferLogoProvider(provider: string, servicePrefix: string): AgentProviderId | "unknown" {
  const lowerService = servicePrefix.trim().toLowerCase();
  if (lowerService === "openrouter") return "openrouter";
  if (lowerService === "deepseek") return "deepseek";
  if (lowerService === "anthropic" || lowerService === "claude") return "claude";
  if (lowerService === "openai" || lowerService === "chatgpt" || lowerService === "codex") return "codex";
  if (lowerService === "gemini" || lowerService === "google") return "antigravity";
  if (lowerService === "mistral") return "mistral";
  if (lowerService === "kimi" || lowerService === "moonshot") return "kimi";
  if (lowerService === "xai" || lowerService === "grok") return "grok";
  if (isAgentProvider(provider)) return provider;
  return "unknown";
}

function friendlyProviderName(provider: string): string {
  if (isAgentProvider(provider)) return agentProviderName(provider);
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function buildCatalog(options: readonly ClientAgentModelOption[]): {
  entries: CatalogModelEntry[];
  buckets: ProviderBucket[];
} {
  const entries: CatalogModelEntry[] = [];
  const bucketMap = new Map<string, ProviderBucket>();

  for (const opt of options) {
    if (opt.listing === "kept") continue;
    // Skip duplicate /effort variant IDs on opencode if base exists
    if (
      opt.provider === "opencode" &&
      /\/(none|minimal|low|medium|high|xhigh|max|ultra)$/u.test(opt.id) &&
      /\((none|minimal|low|medium|high|xhigh|max|ultra)\)$/u.test(opt.name)
    ) {
      continue;
    }

    let serviceName: string = friendlyProviderName(opt.provider);
    let displayName: string = opt.name;
    let bucketId: string = opt.provider;
    let bucketLabel: string = serviceName;
    let bucketSubtitle = `${opt.provider} runtime`;

    if (opt.provider === "opencode") {
      const slashIdx = opt.name.indexOf("/");
      if (slashIdx > 0) {
        const prefix = opt.name.slice(0, slashIdx).trim();
        const rest = opt.name.slice(slashIdx + 1).trim();
        if (prefix && rest) {
          serviceName = prefix;
          displayName = rest;
          const normPrefix = prefix.toLowerCase().replace(/[^a-z0-9]+/gu, "-");
          bucketId = normPrefix === "opencode" ? "opencode" : `opencode:${normPrefix}`;
          bucketLabel = normPrefix === "opencode" ? "OpenCode" : prefix;
          bucketSubtitle = normPrefix === "opencode" ? "OpenCode built-in models" : `via OpenCode (${prefix})`;
        }
      }
    }

    const logoProvider = inferLogoProvider(opt.provider, serviceName);
    const free =
      /\bfree\b/iu.test(opt.name) || opt.id.endsWith(":free") || opt.id.endsWith("-free");

    const entry: CatalogModelEntry = {
      key: `${opt.provider}:::${opt.id}`,
      provider: opt.provider,
      model: opt.id,
      displayName,
      serviceName,
      bucketId,
      logoProvider,
      free,
      defaultEffort: opt.defaultReasoningEffort ?? null,
      supportedEfforts: opt.supportedReasoningEfforts ?? [],
    };
    entries.push(entry);

    let bucket = bucketMap.get(bucketId);
    if (!bucket) {
      bucket = {
        bucketId,
        provider: opt.provider,
        logoProvider,
        label: bucketLabel,
        subtitle: bucketSubtitle,
        models: [],
      };
      bucketMap.set(bucketId, bucket);
    }
    bucket.models.push(entry);
  }

  // Sort buckets: OpenCode first, then OpenRouter, then alphabetical
  const buckets = [...bucketMap.values()].sort((a, b) => {
    const rank = (id: string) =>
      id === "opencode" ? 0 : id === "opencode:openrouter" || id === "openrouter" ? 1 : 2;
    const ra = rank(a.bucketId);
    const rb = rank(b.bucketId);
    if (ra !== rb) return ra - rb;
    return a.label.localeCompare(b.label);
  });

  return { entries, buckets };
}

export function formatEffortBadge(effort: string | null | undefined): string {
  if (!effort) return "Default";
  const found = EFFORT_ITEMS.find((e) => e.value === effort);
  return found ? found.shortLabel : effort;
}

/**
 * Untruncated, accessible Reasoning Effort Popover Selector
 */
export function RouterEffortPicker(props: {
  effort: string | null | undefined;
  supportedEfforts?: readonly string[];
  onChange: (effort: string | null) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = createSignal(false);

  const visibleEfforts = createMemo(() => {
    const supported = props.supportedEfforts;
    if (!supported || supported.length === 0) return EFFORT_ITEMS;
    const filtered = EFFORT_ITEMS.filter((item) => item.value === "" || supported.includes(item.value));
    return filtered.length > 1 ? filtered : EFFORT_ITEMS;
  });

  const currentLabel = () => {
    const val = props.effort ?? "";
    const match = EFFORT_ITEMS.find((item) => item.value === val);
    return match ? (match.value ? `Effort: ${match.shortLabel}` : "Effort: Default") : `Effort: ${val}`;
  };

  return (
    <Popover.Root open={open()} onOpenChange={setOpen} placement="bottom-end" gutter={6}>
      <Popover.Trigger
        type="button"
        class="rmp-effort-trigger"
        aria-label={props.ariaLabel ?? "Reasoning effort"}
        title={`Reasoning Effort — ${currentLabel()}`}
      >
        <span class="rmp-effort-dot" aria-hidden="true" data-level={props.effort || "default"} />
        <span class="rmp-effort-label">{currentLabel()}</span>
        <ChevronDown class="rmp-chevron" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Content class="rmp-effort-popover">
        <div class="rmp-effort-header">Select Reasoning Effort</div>
        <div class="rmp-effort-list" role="listbox" aria-label="Reasoning effort options">
          <For each={visibleEfforts()}>
            {(item) => {
              const selected = () => (props.effort ?? "") === item.value;
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={selected() ? "true" : "false"}
                  class={`rmp-effort-option ${selected() ? "is-selected" : ""}`}
                  onClick={() => {
                    props.onChange(item.value || null);
                    setOpen(false);
                  }}
                >
                  <div class="rmp-effort-option-text">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </div>
                  <Show when={selected()}>
                    <Check class="rmp-check-icon" aria-hidden="true" />
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}

/**
 * Two-Step Provider -> Searchable Model Picker Popover (modeled after AgentSettings ProviderModelPicker)
 */
export function RouterModelPicker(props: {
  modelOptions: readonly ClientAgentModelOption[];
  provider: string;
  model: string;
  effort?: string | null | undefined;
  hideEffort?: boolean;
  excludeKeys?: ReadonlySet<string>;
  triggerLabelOverride?: string;
  ariaLabel?: string;
  onChange: (provider: string, model: string, effort: string | null) => void;
}) {
  const [open, setOpen] = createSignal(false);
  const [search, setSearch] = createSignal("");
  const [activeBucketId, setActiveBucketId] = createSignal<string>("");
  const [customProvider, setCustomProvider] = createSignal(props.provider || "opencode");
  const [customModel, setCustomModel] = createSignal(props.model || "");

  const catalog = createMemo(() => buildCatalog(props.modelOptions));

  const currentEntry = createMemo(() =>
    catalog().entries.find((e) => e.provider === props.provider && e.model === props.model),
  );

  createEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) return;
      setSearch("");
      const entry = currentEntry();
      if (entry) {
        setActiveBucketId(entry.bucketId);
      } else if (catalog().buckets.length > 0) {
        const matchingProvider = catalog().buckets.find((b) => b.provider === props.provider);
        setActiveBucketId(matchingProvider?.bucketId ?? catalog().buckets[0]!.bucketId);
      } else {
        setActiveBucketId("__custom__");
      }
      setCustomProvider(props.provider || "opencode");
      setCustomModel(props.model || "");
    },
  );

  const selectedBucket = createMemo(() =>
    catalog().buckets.find((b) => b.bucketId === activeBucketId()),
  );

  const filteredModels = createMemo(() => {
    const q = search().trim().toLowerCase();
    const excluded = props.excludeKeys;
    const pool =
      activeBucketId() === "__all__"
        ? catalog().entries
        : (selectedBucket()?.models ?? []);
    return pool.filter((entry) => {
      if (excluded?.has(entry.key) && !(entry.provider === props.provider && entry.model === props.model)) {
        return false;
      }
      if (!q) return true;
      return (
        entry.displayName.toLowerCase().includes(q) ||
        entry.serviceName.toLowerCase().includes(q) ||
        entry.model.toLowerCase().includes(q) ||
        entry.provider.toLowerCase().includes(q)
      );
    });
  });

  const triggerLogo = (): AgentProviderId | "unknown" => {
    const entry = currentEntry();
    if (entry) return entry.logoProvider;
    return inferLogoProvider(props.provider, props.provider);
  };

  const triggerProviderText = () => {
    const entry = currentEntry();
    if (entry) return entry.serviceName;
    return friendlyProviderName(props.provider || "opencode");
  };

  const triggerModelText = () => {
    const entry = currentEntry();
    if (entry) return entry.displayName;
    return props.model || "Select model";
  };

  let searchInputRef: HTMLInputElement | undefined;

  function chooseEntry(entry: CatalogModelEntry) {
    const nextEffort =
      props.effort && (entry.supportedEfforts.length === 0 || entry.supportedEfforts.includes(props.effort))
        ? props.effort
        : (props.effort ?? entry.defaultEffort ?? null);
    props.onChange(entry.provider, entry.model, nextEffort);
    setOpen(false);
  }

  return (
    <div class="rmp-inline-group">
      <Popover.Root
        open={open()}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setTimeout(() => searchInputRef?.focus(), 40);
          }
        }}
        placement="bottom-start"
        gutter={6}
      >
        <Popover.Trigger
          type="button"
          class={`rmp-model-trigger ${props.triggerLabelOverride ? "is-add-btn" : ""}`}
          aria-label={props.ariaLabel ?? `Select model (${triggerProviderText()} / ${triggerModelText()})`}
          title={
            props.triggerLabelOverride ??
            `${triggerProviderText()} · ${triggerModelText()} (${props.provider}/${props.model})`
          }
        >
          <Show
            when={!props.triggerLabelOverride}
            fallback={
              <>
                <Plus class="rmp-plus-icon" aria-hidden="true" />
                <span class="rmp-add-label">{props.triggerLabelOverride}</span>
              </>
            }
          >
            <span class="rmp-logo-wrap" aria-hidden="true">
              <ProviderLogo provider={triggerLogo()} />
            </span>
            <span class="rmp-provider-chip">{triggerProviderText()}</span>
            <span class="rmp-model-name">{triggerModelText()}</span>
            <ChevronDown class="rmp-chevron" aria-hidden="true" />
          </Show>
        </Popover.Trigger>

        <Popover.Content class="rmp-popover">
          <div class="rmp-popover-steps">
            <span class="rmp-step-pill is-active">1. Select Provider</span>
            <span class="rmp-step-arrow">→</span>
            <span class="rmp-step-pill is-active">2. Search &amp; Pick Model</span>
          </div>
          <div class="rmp-popover-body">
            {/* Step 1: Left Provider Rail */}
            <div class="rmp-provider-rail" role="tablist" aria-label="Model providers">
              <For each={catalog().buckets}>
                {(bucket) => {
                  const active = () => activeBucketId() === bucket.bucketId;
                  return (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active() ? "true" : "false"}
                      class={`rmp-rail-btn ${active() ? "is-selected" : ""}`}
                      onClick={() => {
                        setActiveBucketId(bucket.bucketId);
                        searchInputRef?.focus();
                      }}
                    >
                      <span class="rmp-logo-wrap" aria-hidden="true">
                        <ProviderLogo provider={bucket.logoProvider} />
                      </span>
                      <span class="rmp-rail-label">{bucket.label}</span>
                      <span class="rmp-rail-count">{bucket.models.length}</span>
                    </button>
                  );
                }}
              </For>
              <button
                type="button"
                role="tab"
                aria-selected={activeBucketId() === "__all__" ? "true" : "false"}
                class={`rmp-rail-btn ${activeBucketId() === "__all__" ? "is-selected" : ""}`}
                onClick={() => {
                  setActiveBucketId("__all__");
                  searchInputRef?.focus();
                }}
              >
                <Search class="rmp-search-rail-icon" aria-hidden="true" />
                <span class="rmp-rail-label">All Providers</span>
                <span class="rmp-rail-count">{catalog().entries.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeBucketId() === "__custom__" ? "true" : "false"}
                class={`rmp-rail-btn ${activeBucketId() === "__custom__" ? "is-selected" : ""}`}
                onClick={() => setActiveBucketId("__custom__")}
              >
                <Plus class="rmp-search-rail-icon" aria-hidden="true" />
                <span class="rmp-rail-label">Custom ID</span>
              </button>
            </div>

            {/* Step 2: Right Search & Model List */}
            <div class="rmp-model-pane">
              <Show
                when={activeBucketId() !== "__custom__"}
                fallback={
                  <div class="rmp-custom-pane">
                    <div class="rmp-pane-title">Enter Custom Provider &amp; Model ID</div>
                    <label class="rmp-custom-field">
                      <span>Provider ID</span>
                      <input
                        class="jevonian-input"
                        placeholder="e.g. opencode, openrouter, claude"
                        value={customProvider()}
                        onInput={(e) => setCustomProvider(e.currentTarget.value)}
                      />
                    </label>
                    <label class="rmp-custom-field">
                      <span>Model ID</span>
                      <input
                        class="jevonian-input"
                        placeholder="e.g. opencode/big-pickle"
                        value={customModel()}
                        onInput={(e) => setCustomModel(e.currentTarget.value)}
                      />
                    </label>
                    <button
                      type="button"
                      class="rmp-apply-custom-btn"
                      onClick={() => {
                        const p = customProvider().trim();
                        const m = customModel().trim();
                        if (!p || !m) return;
                        props.onChange(p, m, props.effort ?? null);
                        setOpen(false);
                      }}
                    >
                      Apply Custom Model
                    </button>
                  </div>
                }
              >
                <div class="rmp-pane-header">
                  <div class="rmp-pane-title-row">
                    <strong>
                      {activeBucketId() === "__all__" ? "All Providers" : (selectedBucket()?.label ?? "Models")}
                    </strong>
                    <span>
                      {filteredModels().length} model{filteredModels().length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div class="rmp-search-box">
                    <Search class="rmp-search-icon" aria-hidden="true" />
                    <input
                      ref={(el) => (searchInputRef = el)}
                      type="text"
                      class="rmp-search-input"
                      aria-label="Search models"
                      placeholder={
                        activeBucketId() === "__all__"
                          ? "Search across all providers (e.g. sonnet, deepseek, glm, gpt)..."
                          : `Search ${selectedBucket()?.label ?? ""} models...`
                      }
                      value={search()}
                      onInput={(e) => setSearch(e.currentTarget.value)}
                    />
                    <Show when={search().length > 0}>
                      <button
                        type="button"
                        class="rmp-search-clear"
                        aria-label="Clear search"
                        onClick={() => {
                          setSearch("");
                          searchInputRef?.focus();
                        }}
                      >
                        ×
                      </button>
                    </Show>
                  </div>
                </div>

                <div class="rmp-model-scroll" role="listbox" aria-label="Available models">
                  <Show
                    when={filteredModels().length > 0}
                    fallback={
                      <div class="rmp-empty-models">
                        No models match "{search()}".{" "}
                        <Show when={activeBucketId() !== "__all__"}>
                          <button
                            type="button"
                            class="rmp-link-inline"
                            onClick={() => setActiveBucketId("__all__")}
                          >
                            Search All Providers →
                          </button>
                        </Show>
                      </div>
                    }
                  >
                    <For each={filteredModels()}>
                      {(entry) => {
                        const isSelected = () =>
                          !props.triggerLabelOverride &&
                          entry.provider === props.provider &&
                          entry.model === props.model;
                        return (
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected() ? "true" : "false"}
                            class={`rmp-model-item ${isSelected() ? "is-selected" : ""}`}
                            onClick={() => chooseEntry(entry)}
                          >
                            <span class="rmp-logo-wrap" aria-hidden="true">
                              <ProviderLogo provider={entry.logoProvider} />
                            </span>
                            <div class="rmp-model-item-body">
                              <div class="rmp-model-item-top">
                                <span class="rmp-model-item-name">{entry.displayName}</span>
                                <Show when={activeBucketId() === "__all__"}>
                                  <span class="rmp-service-tag">{entry.serviceName}</span>
                                </Show>
                                <Show when={entry.free}>
                                  <span class="rmp-free-tag">Free</span>
                                </Show>
                              </div>
                              <div class="rmp-model-item-sub">{entry.model}</div>
                            </div>
                            <Show when={isSelected()}>
                              <Check class="rmp-check-icon" aria-hidden="true" />
                            </Show>
                          </button>
                        );
                      }}
                    </For>
                  </Show>
                </div>
              </Show>
            </div>
          </div>
        </Popover.Content>
      </Popover.Root>

      <Show when={!props.hideEffort}>
        <RouterEffortPicker
          effort={props.effort}
          supportedEfforts={currentEntry()?.supportedEfforts}
          onChange={(nextEffort) => props.onChange(props.provider, props.model, nextEffort)}
        />
      </Show>
    </div>
  );
}

function moveItem<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const item = list[index];
  const other = index + by;
  if (item === undefined || other < 0 || other >= list.length) return [...list];
  const rest = list.filter((_, pos) => pos !== index);
  return [...rest.slice(0, other), item, ...rest.slice(other)];
}

/**
 * Ordered Backup Model Selector modeled directly on AgentSettings BackupModels.tsx
 */
export function RouterBackupModelList(props: {
  modelOptions: readonly ClientAgentModelOption[];
  primary?: { provider: string; model: string } | null;
  backups: readonly JevonianTargetChoice[];
  onChange: (next: JevonianTargetChoice[]) => void;
  title?: string;
  emptyHint?: string;
  maxItems?: number;
}) {
  const max = () => props.maxItems ?? 6;

  const excludedKeys = createMemo(() => {
    const keys = new Set<string>();
    if (props.primary?.provider && props.primary?.model) {
      keys.add(`${props.primary.provider}:::${props.primary.model}`);
    }
    for (const b of props.backups) {
      keys.add(`${b.provider}:::${b.model}`);
    }
    return keys;
  });

  return (
    <div class="rmp-backup-block">
      <div class="rmp-backup-header">
        <div class="rmp-backup-title-wrap">
          <span class="rmp-backup-title">{props.title ?? "Backup Models (Failover Order)"}</span>
          <span class="jevonian-badge">
            {props.backups.length === 0
              ? "None"
              : `${props.backups.length} backup${props.backups.length === 1 ? "" : "s"}`}
          </span>
        </div>
        <Show when={props.backups.length < max()}>
          <RouterModelPicker
            modelOptions={props.modelOptions}
            provider={props.primary?.provider ?? "opencode"}
            model=""
            hideEffort
            excludeKeys={excludedKeys()}
            triggerLabelOverride="Add backup model"
            ariaLabel="Add backup model"
            onChange={(provider, model, effort) => {
              if (!provider || !model) return;
              if (props.backups.some((b) => b.provider === provider && b.model === model)) return;
              props.onChange([...props.backups, { provider, model, reasoningEffort: effort }]);
            }}
          />
        </Show>
      </div>

      <Show
        when={props.backups.length > 0}
        fallback={
          <div class="rmp-backup-empty">
            {props.emptyHint ??
              "No task-specific backup models added yet. Click “+ Add backup model” to add ordered failover models."}
          </div>
        }
      >
        <ol class="rmp-backup-list" aria-label="Ordered backup models">
          <For each={props.backups}>
            {(choice, idx) => (
              <li class="rmp-backup-row">
                <span class="rmp-backup-num" aria-hidden="true">
                  {idx() + 1}
                </span>
                <div class="rmp-backup-picker-wrap">
                  <RouterModelPicker
                    modelOptions={props.modelOptions}
                    provider={choice.provider}
                    model={choice.model}
                    effort={choice.reasoningEffort ?? null}
                    excludeKeys={excludedKeys()}
                    ariaLabel={`Backup model #${idx() + 1}`}
                    onChange={(provider, model, reasoningEffort) => {
                      const next = [...props.backups];
                      next[idx()] = { provider, model, reasoningEffort };
                      props.onChange(next);
                    }}
                  />
                </div>
                <div class="rmp-backup-actions">
                  <IconButton
                    variant="ghost"
                    size="icon-xs"
                    label={`Move backup #${idx() + 1} up`}
                    disabled={idx() === 0}
                    onClick={() => props.onChange(moveItem(props.backups, idx(), -1))}
                  >
                    <ChevronUp />
                  </IconButton>
                  <IconButton
                    variant="ghost"
                    size="icon-xs"
                    label={`Move backup #${idx() + 1} down`}
                    disabled={idx() === props.backups.length - 1}
                    onClick={() => props.onChange(moveItem(props.backups, idx(), 1))}
                  >
                    <ChevronDown />
                  </IconButton>
                  <IconButton
                    variant="ghost"
                    size="icon-xs"
                    label={`Remove backup #${idx() + 1}`}
                    onClick={() => props.onChange(props.backups.filter((_, pos) => pos !== idx()))}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </div>
  );
}
