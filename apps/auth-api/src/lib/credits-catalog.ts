import { createServerFn } from "@tanstack/solid-start";

export const readCreditsCatalog = createServerFn({ method: "GET" }).handler(async () =>
  (await import("../server/site-data")).siteData.credits(),
);
