import { mobileMcpSignInReturnUrl } from "@openbot/contracts/mcp-sign-in-return";
import { createFileRoute } from "@tanstack/solid-router";

function appReturnResponse({ request }: { request: Request }): Response {
  const query = new URL(request.url).search.slice(1);
  return new Response(null, {
    status: 303,
    headers: {
      Location: mobileMcpSignInReturnUrl(query),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}

export const Route = createFileRoute("/mcp-sign-in/app")({
  server: { handlers: { GET: appReturnResponse } },
});
