import {
  COMMUNITY_KINDS,
  type CommunityKind,
  type CommunityListing,
  type CommunityThemePayload,
  communityBodyLimit,
  communityTaglineLimit,
  isCommunityDraft,
  isCommunityThemePayload,
  nextCommunityVersion,
  validCommunityUpdateVersion,
} from "@openbot/contracts/community-marketplace";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import type { AppTextKey } from "@openbot/i18n";
import { Button, Field, FolderOpen, Input, NativeSelect, Send, Textarea, Upload } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createStore, For, Match, onCleanup, Show, Switch, snapshot, untrack } from "solid-js";
import { WizardDialog } from "../settings/IntegrationLayout";
import { CommunityIcon, ThemePreview } from "./MarketplaceCommunityPreview";
import type { MarketplaceCommunity } from "./marketplace-model";
import {
  COMMUNITY_TAB,
  type MarketplaceNavigation,
  type MarketplaceScope,
  type SubmissionDialog,
} from "./marketplace-view";

export const COMMUNITY_KIND_LABEL = {
  app: "marketplace.community.app",
  agent: "chat.reference.kind.agent",
  skill: "chat.reference.kind.skill",
  dashboard: "dashboard.page.title",
  theme: "settings.appearance.theme.title",
} as const satisfies Record<CommunityKind, AppTextKey>;

const DIALOG = {
  new: { title: "marketplace.community.submitTitle", action: "marketplace.community.submitReview" },
  edit: { title: "marketplace.community.edit", action: "marketplace.community.save" },
  version: { title: "marketplace.community.newVersion", action: "marketplace.community.submitVersion" },
  revise: { title: "marketplace.community.revise", action: "marketplace.community.submitReview" },
} as const;

export function SubmitButton(props: { scope: MarketplaceScope; kind: CommunityKind }) {
  const { t } = useText();
  return (
    <Show when={props.scope.model.community?.signedIn()}>
      <Button
        type="button"
        variant={props.kind === "app" ? "outline" : "default"}
        size="sm"
        onClick={() =>
          props.scope.nav.set((state) => {
            state.submissionDialog = { mode: "new", kind: props.kind };
          })
        }
      >
        <Upload aria-hidden="true" />
        {t("marketplace.community.submit")}
      </Button>
    </Show>
  );
}

interface Form {
  kind: CommunityKind;
  name: string;
  tagline: string;
  version: string;
  notes: string;
  text: string;
  theme: CommunityThemePayload | null;
  paletteId: string;
  busy: "reading" | "sending" | null;
}

function source(listing: CommunityListing | undefined) {
  switch (listing?.kind) {
    case "app":
      return listing.payload.url;
    case "dashboard":
      return listing.payload.markdown;
    case "agent":
    case "skill":
      return listing.payload.instructions;
    default:
      return "";
  }
}

function payload(form: Form) {
  switch (form.kind) {
    case "app":
      return { url: form.text.trim() };
    case "dashboard":
      return { markdown: form.text };
    case "theme":
      return snapshot(form.theme);
    case "agent":
    case "skill":
      return { instructions: form.text };
  }
}

export function MarketplaceSubmitDialog(props: {
  community: MarketplaceCommunity;
  nav: MarketplaceNavigation;
  dialog: SubmissionDialog;
}) {
  const { t } = useText();
  const dialog = untrack(() => snapshot(props.dialog));
  const target = untrack(() =>
    dialog.mode === "new"
      ? undefined
      : snapshot(props.community.submissions().find((item) => item.listing.id === dialog.id)),
  );
  const listing = target?.listing;
  const copy = DIALOG[dialog.mode];
  const [form, set] = createStore<Form>({
    kind: dialog.mode === "new" ? dialog.kind : (listing?.kind ?? "app"),
    name: listing?.name ?? "",
    tagline: listing?.tagline ?? "",
    version: nextCommunityVersion(target),
    notes: dialog.mode === "revise" ? (listing?.notes ?? "") : "",
    text: source(listing),
    theme: listing?.kind === "theme" ? listing.payload : null,
    paletteId: "",
    busy: null,
  });
  const busy = () => form.busy !== null;
  const ready = () =>
    !busy() &&
    form.name.trim() !== "" &&
    form.tagline.trim() !== "" &&
    form.version.trim() !== "" &&
    (form.kind === "theme" ? form.theme !== null : form.text.trim() !== "");
  const palettes = () => props.community.palettes?.() ?? [];
  const fileLabel = () => t(form.kind === "theme" ? "marketplace.community.themeFile" : "marketplace.community.import");
  const fileAccept = () => (form.kind === "theme" ? ".json" : ".md,.txt");
  let fileInput: HTMLInputElement | undefined;
  let active = true;
  onCleanup(() => {
    active = false;
  });
  const textByKind = new Map<CommunityKind, string>();
  const chooseTheme = (theme: DynamicRecord, name: string, id: string) => {
    if (!isCommunityThemePayload(theme)) {
      set((state) => {
        state.theme = null;
        state.paletteId = "";
      });
      return props.community.invalid("theme");
    }
    set((state) => {
      state.theme = theme;
      state.paletteId = id;
      if (!state.name) state.name = name;
    });
  };
  const readFile = async (file: File | undefined) => {
    if (!file || busy()) return;
    if (fileInput) fileInput.value = "";
    if (file.size > 160_000) return props.community.invalid("file");
    set((state) => {
      state.busy = "reading";
    });
    try {
      const text = (await file.text()).replace(/^\uFEFF/u, "");
      if (!active) return;
      if (form.kind === "theme") {
        const value = JSON.parse(text);
        if (!isDynamicRecord(value)) return props.community.invalid("file");
        chooseTheme(
          { scheme: value.appearance ?? value.scheme, colors: value.colors },
          isString(value.name) ? value.name.slice(0, 64) : "",
          "",
        );
      } else {
        if (!text.trim() || text.length > communityBodyLimit(form.kind) || text.includes("\u0000"))
          return props.community.invalid("file");
        set((state) => {
          state.text = text;
        });
      }
    } catch {
      if (active) props.community.invalid("file");
    } finally {
      if (active)
        set((state) => {
          state.busy = null;
        });
    }
  };
  const close = () => {
    if (!busy())
      props.nav.set((state) => {
        state.submissionDialog = null;
      });
  };
  let attempt: { content: string; id: string } | undefined;
  const submit = async () => {
    if (!ready() || !props.community.signedIn()) return;
    const version = form.version.trim();
    if (!validCommunityUpdateVersion(version, target)) return props.community.invalid("version");
    const fields = {
      kind: form.kind,
      name: form.name.trim(),
      tagline: form.tagline.trim(),
      version,
      notes: form.notes.trim(),
      payload: payload(form),
      ...(listing ? { listingId: listing.id, baseRevision: listing.revision } : {}),
    };
    const content = JSON.stringify(fields);
    if (attempt?.content !== content) attempt = { content, id: crypto.randomUUID() };
    const input = { ...fields, requestId: attempt.id };
    if (!isCommunityDraft(input) || (dialog.mode !== "new" && !listing)) return props.community.invalid("draft");
    set((state) => {
      state.busy = "sending";
    });
    try {
      const saved = await props.community.submit(input);
      if (active && saved)
        props.nav.show(COMMUNITY_TAB[saved.listing.kind], { kind: "submission", id: saved.listing.id });
    } finally {
      if (active)
        set((state) => {
          state.busy = null;
        });
    }
  };

  return (
    <WizardDialog
      open
      closeLabel={t("common.close")}
      logo={<CommunityIcon kind={form.kind} />}
      title={t(copy.title)}
      description={t("marketplace.community.submitNotice")}
      onClose={close}
      closeDisabled={busy()}
      dismissible={!busy()}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button type="button" variant="ghost" disabled={busy()} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={!ready()} loading={form.busy === "sending"}>
            <Send aria-hidden="true" />
            {t(copy.action)}
          </Button>
        </>
      }
    >
      <Show when={dialog.mode === "new"}>
        <Field label={t("marketplace.community.type")}>
          <NativeSelect
            value={form.kind}
            disabled={busy()}
            onChange={(event) => {
              const kind = COMMUNITY_KINDS.find((item) => item === event.currentTarget.value);
              if (!kind || kind === form.kind) return;
              textByKind.set(form.kind, form.text);
              set((state) => {
                state.kind = kind;
                state.text = textByKind.get(kind) ?? "";
              });
            }}
          >
            <For each={COMMUNITY_KINDS}>{(kind) => <option value={kind}>{t(COMMUNITY_KIND_LABEL[kind])}</option>}</For>
          </NativeSelect>
        </Field>
      </Show>
      <Show when={dialog.mode !== "version"}>
        <Field label={t("marketplace.community.name")} required>
          <Input
            value={form.name}
            disabled={busy()}
            maxlength={64}
            onValueChange={(value) =>
              set((state) => {
                state.name = value;
              })
            }
          />
        </Field>
        <Field label={t("marketplace.community.tagline")} required>
          <Input
            value={form.tagline}
            disabled={busy()}
            maxlength={communityTaglineLimit(form.kind)}
            onValueChange={(value) =>
              set((state) => {
                state.tagline = value;
              })
            }
          />
        </Field>
      </Show>
      <Show when={dialog.mode !== "edit"}>
        <Switch>
          <Match when={form.kind === "app"}>
            <Field
              label={t("marketplace.community.endpoint")}
              description={t("marketplace.community.urlHint")}
              required
            >
              <Input
                type="url"
                disabled={busy()}
                maxlength={2048}
                value={form.text}
                onValueChange={(value) =>
                  set((state) => {
                    state.text = value;
                  })
                }
              />
            </Field>
          </Match>
          <Match when={form.kind === "theme"}>
            <Show when={palettes().length > 0}>
              <Field label={t("marketplace.community.palette")}>
                <NativeSelect
                  value={form.paletteId}
                  disabled={busy()}
                  onChange={(event) => {
                    const selected = palettes().find((palette) => palette.id === event.currentTarget.value);
                    if (selected)
                      chooseTheme(
                        { scheme: selected.scheme, colors: { ...selected.colors } },
                        selected.name,
                        selected.id,
                      );
                  }}
                >
                  <option value="" disabled>
                    {t("marketplace.community.palette")}
                  </option>
                  <For each={palettes()}>{(palette) => <option value={palette.id}>{palette.name}</option>}</For>
                </NativeSelect>
              </Field>
            </Show>
            <Show when={form.theme} keyed>
              {(theme) => <ThemePreview colors={theme.colors} />}
            </Show>
          </Match>
          <Match when={form.kind === "agent" || form.kind === "skill" || form.kind === "dashboard"}>
            <Field
              label={t(form.kind === "dashboard" ? "marketplace.community.markdown" : "agentSettings.instructions")}
              description={form.kind === "dashboard" && t("marketplace.community.markdownHint")}
              required
            >
              <Textarea
                rows={5}
                disabled={busy()}
                maxlength={communityBodyLimit(form.kind)}
                value={form.text}
                onValueChange={(value) =>
                  set((state) => {
                    state.text = value;
                  })
                }
              />
            </Field>
          </Match>
        </Switch>
        <Show when={form.kind !== "app"}>
          <Input
            ref={(element) => {
              fileInput = element;
            }}
            type="file"
            hidden
            accept={fileAccept()}
            aria-label={fileLabel()}
            onChange={(event) => void readFile(event.currentTarget.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy()}
            loading={form.busy === "reading"}
            onClick={() => fileInput?.click()}
          >
            <FolderOpen aria-hidden="true" />
            {fileLabel()}
          </Button>
        </Show>
      </Show>
      <Field label={t("marketplace.properties.version")} description={t("marketplace.community.versionHint")} required>
        <Input
          disabled={busy()}
          maxlength={20}
          value={form.version}
          onValueChange={(value) =>
            set((state) => {
              state.version = value;
            })
          }
        />
      </Field>
      <Field label={t("marketplace.community.notes")}>
        <Textarea
          rows={2}
          disabled={busy()}
          maxlength={1000}
          value={form.notes}
          onValueChange={(value) =>
            set((state) => {
              state.notes = value;
            })
          }
        />
      </Field>
    </WizardDialog>
  );
}
