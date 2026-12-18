import { createFileRoute } from "@tanstack/solid-router";

const MICROSOFT_APP_ID = "178534fd-cf75-4eec-9579-fdfe51ae459a";

function microsoftIdentityAssociationResponse(): Response {
  return Response.json(
    { associatedApplications: [{ applicationId: MICROSOFT_APP_ID }] },
    { headers: { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } },
  );
}

export const Route = createFileRoute("/.well-known/microsoft-identity-association.json")({
  server: { handlers: { GET: microsoftIdentityAssociationResponse } },
});
