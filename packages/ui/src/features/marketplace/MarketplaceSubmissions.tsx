import {
  COMMUNITY_KINDS,
  type CommunitySubmission,
  type CommunitySubmissionStatus,
  compareCommunityVersions,
} from "@openbot/contracts/community-marketplace";
import {
  Button,
  Check,
  IconButton,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Plus,
  RefreshCw,
  SettingsSection,
  Text,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { IntegrationPage } from "../settings/IntegrationLayout";
import { ListingContent } from "./MarketplaceCommunity";
import { CommunityIcon } from "./MarketplaceCommunityPreview";
import { MissingNotice } from "./MarketplaceParts";
import { VerifiedMark } from "./MarketplaceSkills";
import type { MarketplaceCommunity } from "./marketplace-model";
import { COMMUNITY_TAB, type MarketplaceNavigation, type MarketplaceScope } from "./marketplace-view";

const REVIEW = {
  inReview: { label: "marketplace.community.inReview", step: 1, status: "idle" },
  changesRequested: { label: "marketplace.community.changesRequested", step: 1, status: "attention" },
  listed: { label: "marketplace.community.listed", step: 2, status: "connected" },
  verified: { label: "marketplace.skills.source.verified", step: 3, status: "connected" },
} as const;

export function SubmissionNav(props: { community: MarketplaceCommunity; nav: MarketplaceNavigation }) {
  const { t } = useText();
  const failed = () => props.community.submissionLoadFailed?.() === true;
  const current = (id: string) => {
    const top = props.nav.state.stack.at(-1);
    return top?.kind === "submission" && top.id === id ? ("page" as const) : undefined;
  };
  const submit = () =>
    props.nav.set((state) => {
      const kind = COMMUNITY_KINDS.find((kind) => COMMUNITY_TAB[kind] === state.tab) ?? "app";
      state.submissionDialog = { mode: "new", kind };
    });
  return (
    <section class="marketplace-submission-nav" aria-labelledby="marketplace-submissions">
      <div class="marketplace-submission-head">
        <h3 id="marketplace-submissions" class="marketplace-nav-heading">
          {t("marketplace.community.submissions")}
        </h3>
        <Show
          when={!failed()}
          fallback={
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={props.community.loading()}
              disabled={props.community.loading()}
              onClick={() => void props.community.refresh()}
            >
              {t("common.retry")}
            </Button>
          }
        >
          <IconButton
            label={t("marketplace.community.refresh")}
            size="icon-sm"
            variant="ghost"
            loading={props.community.loading()}
            disabled={props.community.loading()}
            onClick={() => void props.community.refresh()}
          >
            <RefreshCw aria-hidden="true" />
          </IconButton>
        </Show>
        <Show when={props.community.signedIn()}>
          <IconButton label={t("marketplace.community.submitTitle")} size="icon-sm" variant="ghost" onClick={submit}>
            <Plus aria-hidden="true" />
          </IconButton>
        </Show>
      </div>
      <Show
        when={props.community.signedIn()}
        fallback={
          <Show when={!failed()}>
            <Text as="p" variant="caption" tone="muted">
              {props.community.loading() ? t("common.loading") : t("marketplace.community.signIn")}
            </Text>
          </Show>
        }
      >
        <ul class="settings-modal-nav marketplace-nav-list">
          <For each={props.community.submissions()} keyed={(item) => item.listing.id}>
            {(item) => (
              <li>
                <Button
                  type="button"
                  variant="ghost"
                  class="settings-modal-nav-item marketplace-nav-item marketplace-submission"
                  data-cuelume-tap="navigate"
                  aria-current={current(item().listing.id)}
                  onClick={() =>
                    props.nav.show(COMMUNITY_TAB[item().listing.kind], { kind: "submission", id: item().listing.id })
                  }
                >
                  <CommunityIcon kind={item().listing.kind} />
                  <span class="marketplace-submission-copy">
                    <span class="marketplace-nav-name">{item().listing.name}</span>
                    <span class="marketplace-nav-count" data-review={item().status}>
                      {t(REVIEW[item().status].label)}
                    </span>
                  </span>
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

function ReviewProgress(props: { status: CommunitySubmissionStatus }) {
  const { t } = useText();
  const steps = () => [
    t("marketplace.community.submitted"),
    t(props.status === "changesRequested" ? REVIEW.changesRequested.label : REVIEW.inReview.label),
    t(REVIEW.listed.label),
    t("marketplace.skills.source.verifiedLong"),
  ];
  return (
    <ol class="marketplace-review" data-review={props.status} aria-label={t("marketplace.community.review")}>
      <For each={steps()}>
        {(step, index) => {
          const current = () => index() === REVIEW[props.status].step;
          const done = () => index() < REVIEW[props.status].step || (current() && REVIEW[props.status].step >= 2);
          return (
            <li aria-current={current() ? "step" : undefined} data-done={done() ? "" : undefined}>
              <span aria-hidden="true">
                <Show when={done()}>
                  <Check />
                </Show>
              </span>
              {step}
            </li>
          );
        }}
      </For>
    </ol>
  );
}

function SubmissionDetails(props: { nav: MarketplaceNavigation; item: CommunitySubmission }) {
  const { t, format } = useText();
  const listing = () => props.item.listing;
  const review = () => REVIEW[props.item.status];
  const pending = () => review().step === 1;
  const edit = (mode: "edit" | "version" | "revise") =>
    props.nav.set((state) => {
      state.submissionDialog = { mode, id: listing().id };
    });
  const versions = createMemo(() =>
    [listing(), ...props.item.versions.filter((item) => item.version !== listing().version)].sort((a, b) =>
      compareCommunityVersions(b.version, a.version),
    ),
  );
  return (
    <div class="marketplace-view">
      <IntegrationPage
        class="marketplace-community-page"
        logo={<CommunityIcon kind={listing().kind} />}
        name={listing().name}
        nameMark={<VerifiedMark on={props.item.status === "verified"} />}
        status={review().status}
        statusLabel={t(review().label)}
        subtitle={listing().tagline}
        actions={
          <Switch>
            <Match when={props.item.status === "changesRequested"}>
              <Button type="button" size="sm" onClick={() => edit("revise")}>
                {t("marketplace.community.revise")}
              </Button>
            </Match>
            <Match when={!pending()}>
              <Button type="button" size="sm" variant="outline" onClick={() => edit("edit")}>
                {t("marketplace.community.edit")}
              </Button>
              <Button type="button" size="sm" onClick={() => edit("version")}>
                <Plus aria-hidden="true" />
                {t("marketplace.community.newVersion")}
              </Button>
            </Match>
          </Switch>
        }
      >
        <ReviewProgress status={props.item.status} />
        <Show when={props.item.feedback}>
          {(feedback) => (
            <Text as="p" variant="body-sm" class="marketplace-community-note">
              {feedback()}
            </Text>
          )}
        </Show>
        <Show when={pending() && props.item.liveVersion}>
          {(version) => (
            <Text as="p" variant="body-sm" tone="muted">
              {t("marketplace.community.live", { version: version() })}
            </Text>
          )}
        </Show>
        <ListingContent listing={listing()} />
        <SettingsSection title={t("marketplace.community.versions")}>
          <ItemGroup>
            <For each={versions()} keyed={(version) => version.version}>
              {(version) => (
                <Item>
                  <ItemContent>
                    <ItemTitle>{t("marketplace.version", { version: version().version })}</ItemTitle>
                    <Show when={version().notes}>
                      <ItemDescription class="marketplace-community-note">{version().notes}</ItemDescription>
                    </Show>
                  </ItemContent>
                  <Text as="span" variant="caption" tone="muted">
                    {format.date(new Date(version().updatedAt), { dateStyle: "medium" })}
                  </Text>
                </Item>
              )}
            </For>
          </ItemGroup>
        </SettingsSection>
      </IntegrationPage>
    </div>
  );
}

export function SubmissionPage(props: { scope: MarketplaceScope; id: string }) {
  const { t } = useText();
  const submission = () => props.scope.model.community?.submissions().find((item) => item.listing.id === props.id);
  return (
    <Show when={submission()} fallback={<MissingNotice>{t("marketplace.community.missing")}</MissingNotice>}>
      {(item) => <SubmissionDetails nav={props.scope.nav} item={item()} />}
    </Show>
  );
}
