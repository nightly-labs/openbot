import type { CommunitySubmissionStatus } from "@openbot/contracts/community-marketplace";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { router } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";
import { ListingHeaderAction } from "../components/listing-sheet-parts";
import { isMobileSubmission, useSubmissions } from "../model/use-submissions";

const STATUS = {
  inReview: "mobile.marketplace.community.inReview",
  changesRequested: "mobile.marketplace.community.changesRequested",
  listed: "mobile.marketplace.community.listed",
  verified: "mobile.marketplace.community.verified",
} as const satisfies Record<CommunitySubmissionStatus, MobileTextKey>;

export function MarketplaceSubmissionsScreen() {
  const { t } = useText();
  const { session, query } = useSubmissions();
  return (
    <SettingsContent>
      <ListingHeaderAction
        kind="add"
        hidden={!session || !query.data}
        pending={false}
        label={t("mobile.marketplace.community.new")}
        onPress={() => router.push("/marketplace-submissions/edit")}
      />
      {!session ? (
        <SettingsNote>{t("error.auth.signInFirst")}</SettingsNote>
      ) : query.isPending ? (
        <Spinner className="self-center" />
      ) : query.isError ? (
        <RetryLine
          message={t("mobile.marketplace.loadFailed")}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.length === 0 ? (
        <SettingsNote>{t("mobile.marketplace.community.empty")}</SettingsNote>
      ) : (
        <SettingsSection>
          {query.data.map((entry) => (
            <SettingsRow
              key={entry.listing.id}
              supportingText={[`v${entry.listing.version}`, t(STATUS[entry.status]), entry.feedback]
                .filter(Boolean)
                .join(" · ")}
              onPress={
                isMobileSubmission(entry)
                  ? () =>
                      router.push({
                        pathname: "/marketplace-submissions/edit",
                        params: { id: entry.listing.id },
                      })
                  : undefined
              }
            >
              <Typography.Paragraph>{entry.listing.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      )}
    </SettingsContent>
  );
}
