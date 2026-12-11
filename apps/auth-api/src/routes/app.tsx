import { createFileRoute } from "@tanstack/solid-router";
import { WEB_APPEARANCE_BOOT_SCRIPT } from "../../../../src/renderer/src/features/web-client/web-appearance-boot";
import { WEB_HEADERS, WEB_TITLE } from "../../../web/metadata";

export const Route = createFileRoute("/app")({
  ssr: false,
  head: () => ({
    meta: [{ title: WEB_TITLE }, { name: "robots", content: WEB_HEADERS["X-Robots-Tag"] }],
    scripts: [{ children: WEB_APPEARANCE_BOOT_SCRIPT }],
  }),
  headers: () => WEB_HEADERS,
});
