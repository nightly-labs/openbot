import { createServerFn } from "@tanstack/solid-start";
import { getRequest } from "@tanstack/solid-start/server";
import { requestCountry } from "../server/request-country";
import { isEuCountry, type PricingOffer } from "./pricing-page";

export const readPricingOffer = createServerFn({ method: "GET" }).handler(async (): Promise<PricingOffer> => {
  const { siteData } = await import("../server/site-data");
  return siteData.pricing(isEuCountry(requestCountry(getRequest())));
});
