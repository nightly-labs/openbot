import { CREDIT_WELCOME } from "@openbot/contracts/credits";
import {
  GOOGLE_APPS_CALLS_PER_CREDIT,
  GOOGLE_APPS_FREE_CALLS,
  GOOGLE_APPS_SEARCH_CALLS,
} from "@openbot/contracts/google-apps-usage";
import { LICENSE_INCLUDED_USERS, LICENSE_MONTHLY_CREDITS, licenseMonthlyCredits } from "@openbot/contracts/license";
import type { AppTranslate } from "@openbot/i18n";

export const CREDITS_QUERY_SLOT = "{query}";
export const CREDITS_AMOUNT_SLOT = "{credits}";

export function creditsPageText(t: AppTranslate, locale: string) {
  const format = new Intl.NumberFormat(locale).format;
  return {
    title: t("sitePage.credits.title"),
    description: t("sitePage.credits.description"),
    heading: t("sitePage.credits.heading"),
    intro: t("sitePage.credits.intro", { amount: format(CREDIT_WELCOME) }),
    details: t("sitePage.credits.details"),
    welcome: t("sitePage.credits.welcome"),
    welcomeBody: t("sitePage.credits.welcomeBody"),
    license: t("sitePage.credits.license"),
    licenseBody: t("sitePage.credits.licenseBody", {
      starter: format(LICENSE_MONTHLY_CREDITS.starter.base),
      team: format(licenseMonthlyCredits("team", LICENSE_INCLUDED_USERS)),
      people: format(LICENSE_INCLUDED_USERS),
      extra: format(LICENSE_MONTHLY_CREDITS.team.extraUser),
    }),
    googleApps: t("settings.googleApps.title"),
    googleAppsBody: t("sitePage.credits.googleAppsBody", {
      free: format(GOOGLE_APPS_FREE_CALLS),
      perCredit: format(GOOGLE_APPS_CALLS_PER_CREDIT),
      search: format(GOOGLE_APPS_SEARCH_CALLS),
    }),
    search: t("sitePage.credits.search"),
    categories: t("sitePage.credits.categories"),
    all: t("sitePage.credits.all"),
    empty: t("sitePage.credits.empty", { query: CREDITS_QUERY_SLOT }),
    unavailable: t("sitePage.credits.unavailable"),
    reload: t("sitePage.error.reload"),
    credits: t("sitePage.credits.credits"),
    perImage: t("sitePage.credits.perImage"),
    perSecond: t("sitePage.credits.perSecond"),
    perGeneration: t("sitePage.credits.perGeneration"),
    model: t("sitePage.credits.model"),
    oneSize: t("sitePage.credits.oneSize"),
    notAvailable: t("sitePage.credits.notAvailable"),
    withoutSound: t("sitePage.credits.withoutSound", { credits: CREDITS_AMOUNT_SLOT }),
    video: t("sitePage.credits.video.title"),
    image: t("sitePage.credits.image.title"),
  };
}

export type CreditsPageText = ReturnType<typeof creditsPageText>;
