import type { MarketplaceSkillSummary, SkillCategory } from "@openbot/contracts/ipc";
import type { MarketplaceListingLink } from "@openbot/contracts/marketplace-links";
import {
  ArrowRight,
  Button,
  ChartNoAxesColumnIncreasing,
  Check,
  Circle,
  CircleCheck,
  Code,
  ErrorReference,
  FileText,
  IconButton,
  Link2,
  Palette,
  Plug,
  Puzzle,
  Search,
  Skeleton,
  Sparkles,
  Text,
  Zap,
} from "@openbot/ui";
import { ReferenceChip } from "@openbot/ui/reference-chip";
import { SkillGradient } from "@openbot/ui/skill-gradient";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Match, Show, Switch } from "solid-js";
import { CONNECTOR_LISTINGS } from "../connectors/connector-catalog";
import { XTile } from "../settings/brand-marks";
import { LogoTile } from "../settings/IntegrationLayout";
import type { MarketplaceListing } from "./marketplace-listing";
import type { MarketplaceApp, MarketplaceModel } from "./marketplace-model";

export function DetailState(props: {
  status: "loading" | "loaded" | "failed";
  reference?: string | null | undefined;
  loadingLabel: string;
  onRetry: () => void;
  children: JSX.Element;
}) {
  const { t } = useText();
  return (
    <Switch>
      <Match when={props.status === "loading"}>
        <Text as="p" variant="body-sm" tone="muted" role="status">
          {props.loadingLabel}
        </Text>
      </Match>
      <Match when={props.status === "failed"}>
        <div class="marketplace-empty" role="alert">
          <Text as="p" variant="body-sm" tone="muted">
            {t("marketplace.loadFailed")}
          </Text>
          <ErrorReference reference={props.reference} />
          <Button type="button" variant="outline" size="sm" onClick={props.onRetry}>
            {t("common.retry")}
          </Button>
        </div>
      </Match>
      <Match when={props.status === "loaded"}>{props.children}</Match>
    </Switch>
  );
}

export function CopyListingLink(props: { model: MarketplaceModel; link: MarketplaceListingLink }) {
  const { t } = useText();
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => props.model.copyListingLink(props.link)}>
      <Link2 aria-hidden="true" />
      {t("plugin.copyLink")}
    </Button>
  );
}

export function MissingNotice(props: { children: string }) {
  return (
    <div class="marketplace-empty" role="alert">
      <Text as="p" variant="body-sm" tone="muted">
        {props.children}
      </Text>
    </div>
  );
}

export function Done(props: { children: JSX.Element; off?: boolean }) {
  return (
    <span class="marketplace-done" data-off={props.off ? "" : undefined}>
      <Show when={props.off} fallback={<Check aria-hidden="true" />}>
        <Circle aria-hidden="true" />
      </Show>
      {props.children}
    </span>
  );
}

export function MenuCheck(props: { on: boolean }) {
  return (
    <span class="ui-menu-check" data-checked={props.on ? "" : undefined}>
      <Show when={props.on}>
        <Check aria-hidden="true" />
      </Show>
    </span>
  );
}

export function SkillMark(props: {
  skill: Pick<MarketplaceSkillSummary, "iconUrl"> & { category?: SkillCategory };
  size: "sm" | "row" | "md";
}) {
  const [failed, setFailed] = createSignal<string | null>(null);
  const url = () => (props.skill.iconUrl && props.skill.iconUrl !== failed() ? props.skill.iconUrl : null);
  return (
    <span
      class="marketplace-skill-mark"
      data-size={props.size}
      data-kind={url() ? "icon" : props.skill.category ? "category" : "none"}
      data-category={props.skill.category}
      aria-hidden="true"
    >
      <Show when={url()} fallback={<CategoryIcon category={props.skill.category} />} keyed>
        {(src) => <img src={src} alt="" onError={() => setFailed(src)} />}
      </Show>
    </span>
  );
}

function CategoryIcon(props: { category?: SkillCategory | undefined }) {
  return (
    <Switch fallback={<Sparkles />}>
      <Match when={props.category === "productivity"}>
        <CircleCheck />
      </Match>
      <Match when={props.category === "documents"}>
        <FileText />
      </Match>
      <Match when={props.category === "design"}>
        <Palette />
      </Match>
      <Match when={props.category === "research"}>
        <Search />
      </Match>
      <Match when={props.category === "data-analytics"}>
        <ChartNoAxesColumnIncreasing />
      </Match>
      <Match when={props.category === "automation"}>
        <Zap />
      </Match>
      <Match when={props.category === "coding"}>
        <Code />
      </Match>
    </Switch>
  );
}

export function SkillIcon(props: { url: string | null | undefined; onError?: (url: string) => void }) {
  const [failed, setFailed] = createSignal<string | null>(null);
  const url = () => (props.url && props.url !== failed() ? props.url : null);
  return (
    <Show when={url()} fallback={<Sparkles />} keyed>
      {(src) => (
        <img
          src={src}
          alt=""
          onError={() => {
            setFailed(src);
            props.onError?.(src);
          }}
        />
      )}
    </Show>
  );
}

export function AppMark(props: { app: MarketplaceApp }) {
  const [failed, setFailed] = createSignal<string | null>(null);
  const url = () => {
    const app = props.app;
    const icon = app.kind === "plugin" ? app.plugin.iconUrl : null;
    return icon && icon !== failed() ? icon : null;
  };
  return (
    <Switch fallback={<Puzzle aria-hidden="true" />}>
      <Match when={props.app.kind === "connector" ? CONNECTOR_LISTINGS[props.app.connector] : undefined} keyed>
        {(listing) => <listing.Mark />}
      </Match>
      <Match when={url()} keyed>
        {(src) => <img src={src} alt="" onError={() => setFailed(src)} />}
      </Match>
      <Match when={props.app.kind === "custom"}>
        <Plug aria-hidden="true" />
      </Match>
      <Match when={props.app.kind === "x"}>
        <XTile />
      </Match>
    </Switch>
  );
}

export function AppLogo(props: { app: MarketplaceApp; size?: "md" | "lg" }) {
  return (
    <LogoTile size={props.size ?? "md"}>
      <AppMark app={props.app} />
    </LogoTile>
  );
}

export function TryCard(props: {
  seed: string;
  chip: { kind: "agent" | "skill" | "plugin"; name: string; icon: JSX.Element };
  requests: readonly { id: string; text: string }[];
  tryLabel: (request: string) => string;
  onTry?: ((id: string) => void) | undefined;
  caption?: string | undefined;
}) {
  return (
    <div class="marketplace-try">
      <div class="skill-preview-card marketplace-try-card">
        <SkillGradient name={props.seed} />
        <For each={props.requests}>
          {(request) => (
            <div class="skill-preview-request">
              <p>
                <ReferenceChip
                  kind={props.chip.kind}
                  name={props.chip.name}
                  icon={props.chip.icon}
                  class="skill-preview-chip"
                />{" "}
                {request.text}
              </p>
              <IconButton
                label={props.tryLabel(request.text)}
                size="icon-lg"
                variant="ghost"
                disabled={!props.onTry}
                onClick={() => props.onTry?.(request.id)}
              >
                <ArrowRight />
              </IconButton>
            </div>
          )}
        </For>
      </div>
      <Show when={props.caption}>
        {(caption) => (
          <Text as="p" variant="body-sm" tone="muted">
            {caption()}
          </Text>
        )}
      </Show>
    </div>
  );
}

export function ListingPanel(props: {
  listing: MarketplaceListing<unknown>;
  loadingLabel: string;
  count: number;
  paged?: boolean;
  empty: JSX.Element;
  children: JSX.Element;
}) {
  const { t } = useText();
  const failure = () => (
    <div class="marketplace-empty" role="alert">
      <Text as="p" variant="body-sm" tone="muted">
        {props.listing.error()}
      </Text>
      <Button type="button" variant="outline" size="sm" onClick={props.listing.retry}>
        {t("common.retry")}
      </Button>
    </div>
  );
  return (
    <Show
      when={!props.listing.loading()}
      fallback={
        <div class="marketplace-grid" role="status" aria-label={props.loadingLabel}>
          <For each={Array.from({ length: 6 }, (_, index) => index)}>
            {() => (
              <div class="marketplace-card marketplace-card-skeleton" aria-hidden="true">
                <Skeleton class="marketplace-skeleton-mark" />
                <Skeleton class="marketplace-skeleton-line" />
                <Skeleton class="marketplace-skeleton-line" />
              </div>
            )}
          </For>
        </div>
      }
    >
      <Show when={!props.listing.error() || props.count > 0} fallback={failure()}>
        <div class="marketplace-stack">
          <Show when={props.count > 0 || props.listing.pending()} fallback={props.empty}>
            {props.children}
          </Show>
          <Show when={!props.listing.error()} fallback={failure()}>
            <Show when={props.paged !== false && props.listing.hasMore()}>
              <Button
                type="button"
                variant="outline"
                class="marketplace-load-more"
                data-cuelume-tap="navigate"
                loading={props.listing.loadingMore()}
                onClick={props.listing.loadMore}
              >
                {t("marketplace.loadMore")}
              </Button>
            </Show>
          </Show>
        </div>
      </Show>
    </Show>
  );
}
