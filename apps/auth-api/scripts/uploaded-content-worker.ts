import { Effect, Result } from "effect";
import { zipSync } from "fflate";
import { hostLogoObjectKey, readHostLogo } from "../src/server/host-logo";
import { marketplaceCardResponse } from "../src/server/marketplace-cards";
import { SkillMarketplace } from "../src/server/skill-marketplace";
import { UPLOADED_CONTENT_SECURITY_POLICY } from "../src/server/uploaded-content-headers";

interface ProbeBindings {
  DB: D1Database;
  SKILLS: R2Bucket;
  AVATARS: R2Bucket;
}

export interface UploadedContentCheck {
  name: string;
  passed: boolean;
  detail?: unknown;
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const HTML = new TextEncoder().encode("<html><script>alert(document.domain)</script></html>");
const USER = {
  id: "uploaded-content-user",
  email: "uploads@example.test",
  name: "Uploads",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};

function skillArchive(name: string): Uint8Array {
  return zipSync({
    "SKILL.md": new TextEncoder().encode(`---\nname: ${name}\ndescription: Checks uploaded icons.\n---\nUse it.\n`),
  });
}

function protectedHeaders(response: Response): boolean {
  return (
    response.headers.get("Content-Security-Policy") === UPLOADED_CONTENT_SECURITY_POLICY &&
    response.headers.get("X-Content-Type-Options") === "nosniff"
  );
}

async function probe(env: ProbeBindings): Promise<UploadedContentCheck[]> {
  const checks: UploadedContentCheck[] = [];
  await env.DB.prepare(
    "INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(USER.id, `e2e:${USER.id}`, USER.email, USER.name, Date.now(), Date.now())
    .run();
  const marketplace = new SkillMarketplace({ DB: env.DB, SKILLS: env.SKILLS });

  const fakeIcon = await Effect.runPromise(
    Effect.result(
      marketplace.submit({
        user: USER,
        archive: skillArchive("Fake icon skill"),
        category: "productivity",
        icon: { bytes: HTML, mimeType: "image/png" },
      }),
    ),
  );
  const fakeIconText = Result.isFailure(fakeIcon) ? JSON.stringify(fakeIcon.failure) : "accepted";
  checks.push({
    name: "a skill icon that says image/png but has HTML bytes is refused",
    passed: fakeIconText.includes("invalid_icon"),
    detail: fakeIconText,
  });
  const stored = await env.SKILLS.list();
  checks.push({
    name: "the refused icon writes nothing to storage",
    passed: stored.objects.length === 0,
    detail: stored.objects.map((object) => object.key),
  });

  const realIcon = await Effect.runPromise(
    Effect.result(
      marketplace.submit({
        user: USER,
        archive: skillArchive("Real icon skill"),
        category: "productivity",
        icon: { bytes: PNG, mimeType: "image/png" },
      }),
    ),
  );
  checks.push({
    name: "a skill icon with a PNG signature is accepted",
    passed: Result.isSuccess(realIcon),
    detail: Result.isFailure(realIcon) ? JSON.stringify(realIcon.failure) : null,
  });

  await env.SKILLS.put("skills/e2e/versions/card.card.png", PNG, { httpMetadata: { contentType: "image/png" } });
  const card = await env.SKILLS.get("skills/e2e/versions/card.card.png");
  const cardResponse = card ? marketplaceCardResponse(card) : null;
  checks.push({
    name: "a marketplace card answer has a sandbox CSP and nosniff",
    passed: cardResponse !== null && protectedHeaders(cardResponse),
    detail: cardResponse ? Object.fromEntries(cardResponse.headers) : null,
  });

  const version = crypto.randomUUID();
  await env.AVATARS.put(hostLogoObjectKey("host-e2e", version), PNG, { httpMetadata: { contentType: "image/png" } });
  const logo = await Effect.runPromise(readHostLogo(env.AVATARS, "host-e2e", version));
  checks.push({
    name: "a server logo answer has a sandbox CSP and nosniff",
    passed: logo !== null && protectedHeaders(logo),
    detail: logo ? Object.fromEntries(logo.headers) : null,
  });
  return checks;
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    if (new URL(request.url).pathname !== "/__probe") return new Response("not found", { status: 404 });
    return Response.json(await probe(env));
  },
};
