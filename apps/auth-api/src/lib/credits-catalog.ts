import { createServerFn } from "@tanstack/solid-start";

export const readCreditsCatalog = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { siteData } = await import("../server/site-data");
    return await siteData.credits();
  } catch {
    console.warn("credits: the account service did not return the catalog");
    return [];
  }
});
