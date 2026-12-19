import {
  type CommunityDraft,
  type CommunitySubmission,
  communityBodyLimit,
  communityTaglineLimit,
  isCommunityAppUrl,
  isCommunityDraft,
  nextCommunityVersion,
  validCommunityUpdateVersion,
} from "@openbot/contracts/community-marketplace";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import { useEffect, useState } from "react";
import { useUniwind } from "uniwind";
import type { MobileSession } from "@/features/auth/api/mobile-auth";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { RetryLine } from "@/shared/components/states/state-views";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { submitToMarketplace } from "../api/marketplace-catalog";
import { KIND_SINGULAR_LABELS, MARKETPLACE_KINDS, type MarketplaceKind } from "../model/marketplace-listings";
import { isMobileSubmission, type MobileSubmission, useSubmissions } from "../model/use-submissions";

export function MarketplaceSubmissionFormScreen() {
  const { t } = useText();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session, key, query } = useSubmissions();
  const entry = query.data?.find((item) => item.listing.id === id);
  if (!session)
    return (
      <SettingsContent>
        <SettingsNote>{t("error.auth.signInFirst")}</SettingsNote>
      </SettingsContent>
    );
  if (!query.data || (id && (!entry || !isMobileSubmission(entry))))
    return (
      <SettingsContent>
        {query.isPending ? (
          <Spinner className="self-center" />
        ) : query.isError ? (
          <RetryLine
            message={t("mobile.marketplace.loadFailed")}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsNote>{t("mobile.marketplace.listing.notFound")}</SettingsNote>
        )}
      </SettingsContent>
    );
  return (
    <SubmissionForm
      key={JSON.stringify([key, id])}
      session={session}
      entry={entry && isMobileSubmission(entry) ? entry : undefined}
    />
  );
}

function initialFields(entry?: MobileSubmission) {
  const item = entry?.listing;
  return {
    kind: item?.kind ?? "app",
    name: item?.name ?? "",
    tagline: item?.tagline ?? "",
    version: nextCommunityVersion(entry),
    notes: entry?.status === "changesRequested" || entry?.status === "inReview" ? entry.listing.notes : "",
    url: item?.kind === "app" ? item.payload.url : "",
    instructions: item && item.kind !== "app" ? item.payload.instructions : "",
  };
}

function SubmissionForm({ session, entry }: { session: MobileSession; entry?: MobileSubmission }) {
  const { t, format, errorMessage } = useText();
  const { theme } = useUniwind();
  const client = useQueryClient();
  const key = queryKeys.marketplaceSubmissions(useQueryScope());
  const [base] = useState(entry);
  const [initial] = useState(() => initialFields(base));
  const [fields, setFields] = useState(initial);
  const [requestId, setRequestId] = useState(() => Crypto.randomUUID());
  const [leaving, setLeaving] = useState(false);
  const { busy, error, cause, perform } = useLockedAction();
  const [submitted, setSubmitted] = useState(false);
  const reviewing = base?.status === "inReview";
  const locked = reviewing || busy || leaving;
  const dirty = !reviewing && JSON.stringify(fields) !== JSON.stringify(initial);
  useDiscardGuard(dirty && !leaving, { busy: () => busy });
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);

  function edit(changes: Partial<typeof fields>) {
    if (locked) return;
    if (submitted) {
      setSubmitted(false);
      setRequestId(Crypto.randomUUID());
    }
    setFields((current) => ({ ...current, ...changes }));
  }
  const { kind } = fields;
  const draft: CommunityDraft = {
    requestId,
    ...(base ? { listingId: base.listing.id, baseRevision: base.listing.revision } : {}),
    name: fields.name.trim(),
    tagline: fields.tagline.trim(),
    version: fields.version.trim(),
    notes: fields.notes.trim(),
    ...(kind === "app"
      ? { kind, payload: { url: fields.url.trim() } }
      : { kind, payload: { instructions: fields.instructions } }),
  };
  const validVersion = validCommunityUpdateVersion(draft.version, base);
  const validUrl = draft.kind !== "app" || isCommunityAppUrl(draft.payload.url);
  const valid = validVersion && validUrl && isCommunityDraft(draft);
  function submit() {
    if (locked || !dirty || !valid) return;
    showConfirmSheet(t("mobile.marketplace.community.submit"), t("mobile.marketplace.community.public"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mobile.marketplace.community.submit"),
        onPress: () => {
          if (!client.getQueryData(key)) return;
          setSubmitted(true);
          void perform(send, (cause) => errorMessage(cause, t("mobile.marketplace.community.failed")));
        },
      },
    ]);
  }
  async function send() {
    const saved = await submitToMarketplace(session, draft);
    await client.cancelQueries({ queryKey: key, exact: true });
    client.setQueryData<CommunitySubmission[]>(
      key,
      (previous) => previous && [saved, ...previous.filter((item) => item.listing.id !== saved.listing.id)],
    );
    setLeaving(true);
  }

  return (
    <SettingsContent>
      <Stack.Screen
        options={{
          title: reviewing
            ? t("mobile.marketplace.community.inReview")
            : t(base ? "mobile.marketplace.community.edit" : "mobile.marketplace.community.new"),
        }}
      />
      <SheetSaveAction
        dirty={dirty && !leaving}
        canSave={valid && !locked}
        pending={busy}
        label={t("mobile.marketplace.community.submit")}
        pendingLabel={t("mobile.marketplace.community.sending")}
        onSave={submit}
      />
      {base?.feedback ? <SettingsNote>{base.feedback}</SettingsNote> : null}
      {!reviewing ? <SettingsNote>{t("mobile.marketplace.community.public")}</SettingsNote> : null}
      {submitted && error ? <SaveError error={error} cause={cause} /> : null}
      {!base ? (
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            trailing={
              <SettingsPicker<MarketplaceKind>
                label={t("mobile.marketplace.community.type")}
                value={kind}
                enabled={!locked}
                dark={theme === "dark"}
                options={MARKETPLACE_KINDS.map((value) => ({ value, label: t(KIND_SINGULAR_LABELS[value]) }))}
                onChange={(kind) => edit({ kind })}
              />
            }
          >
            <Typography.Paragraph>{t("mobile.marketplace.community.type")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      <SheetFormField
        label={t("mobile.marketplace.community.name")}
        isRequired
        maxLength={64}
        value={fields.name}
        editable={!locked}
        onChangeText={(name) => edit({ name })}
      />
      <SheetFormField
        label={t("mobile.marketplace.community.tagline")}
        isRequired
        maxLength={communityTaglineLimit(kind)}
        value={fields.tagline}
        editable={!locked}
        onChangeText={(tagline) => edit({ tagline })}
      />
      {kind === "app" ? (
        <SheetFormField
          label={t("mobile.marketplace.community.url")}
          isRequired
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          maxLength={INPUT_LIMITS.mcpUrl}
          value={fields.url}
          editable={!locked}
          onChangeText={(url) => edit({ url })}
          hint={validUrl ? undefined : t("mobile.marketplace.community.invalidUrl")}
        />
      ) : (
        <SheetFormField
          label={t("mobile.marketplace.community.instructions")}
          isRequired
          multiline
          tall
          maxLength={communityBodyLimit(kind)}
          value={fields.instructions}
          editable={!locked}
          onChangeText={(instructions) => edit({ instructions })}
        />
      )}
      <SheetFormField
        label={t("mobile.marketplace.facts.version")}
        isRequired
        autoCorrect={false}
        maxLength={20}
        value={fields.version}
        editable={!locked}
        onChangeText={(version) => edit({ version })}
        hint={reviewing || validVersion ? undefined : t("mobile.marketplace.community.invalidVersion")}
      />
      <SheetFormField
        label={t("mobile.marketplace.community.notes")}
        multiline
        maxLength={1000}
        value={fields.notes}
        editable={!locked}
        onChangeText={(notes) => edit({ notes })}
      />
      {dirty && validUrl && validVersion && !valid ? (
        <SettingsNote>{t("mobile.marketplace.community.invalid")}</SettingsNote>
      ) : null}
      {base?.versions.length ? (
        <SettingsSection title={t("mobile.marketplace.community.versions")}>
          {base.versions.map((item) => (
            <SettingsRow
              key={item.updatedAt}
              supportingText={item.notes || undefined}
              value={format.date(new Date(item.updatedAt), { dateStyle: "medium" })}
            >
              <Typography.Paragraph>{item.version}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}
