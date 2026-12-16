import { createFileRoute } from "@tanstack/solid-router";
import { hostListResponse } from "../../../../server/host-list-route";

export const Route = createFileRoute("/v2/remote/hosts/")({
  server: {
    handlers: {
      GET: ({ request }) => hostListResponse(request),
    },
  },
});
