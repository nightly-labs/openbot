import { spawnSync } from "node:child_process";

const targets = ["api", "landing", "web"] as const;
type Target = (typeof targets)[number];

function affects(target: Target, path: string): boolean {
  if (/^(packages|patches|vendor)\//.test(path)) return true;
  if (/^(package\.json|bun\.lock|bunfig\.toml|\.nvmrc|tsconfig[^/]*\.json)$/.test(path)) return true;
  if (/^(\.github\/(workflows\/ci\.yml|actions\/setup-bun\/)|scripts\/cloudflare-)/.test(path)) return true;
  if (path === "apps/web/reload-chunks.ts") return true;
  if (path.startsWith("apps/web/")) return target === "web";
  if (path.startsWith("marketplace/")) return target !== "web";
  if (path.startsWith("apps/landing/")) return target === "landing";
  if (path.startsWith("apps/site-router/")) return target === "api";
  if (/^scripts\/(auth-api-|deploy-auth-api)/.test(path)) return target === "api";
  if (path.startsWith("src/renderer/src/features/web-client/")) return target === "web";
  if (path.startsWith("src/renderer/src/preview/")) return target === "landing";
  if (/^(src\/renderer|resources)\//.test(path)) return target !== "api";
  if (/^(apps\/mobile\/)?CHANGELOG\.md$/.test(path)) return target !== "web";
  if (!path.startsWith("apps/auth-api/")) return false;
  const file = path.slice("apps/auth-api/".length);
  if (/^(test\/|src\/routeTree\.gen\.ts$|AGENTS\.md$|README\.md$)/.test(file)) return false;
  if (file === "public/apple-touch-icon.png" || file === "renderer-preview-alias.ts") return target !== "api";
  if (file === "src/lib/site-metadata.ts" || file === "package.json" || file === "tsconfig.json") return true;
  if (/^src\/routes\/app\./.test(file)) return target === "web";
  if (file === "scripts/keep-previous-assets.ts") return target !== "api";
  if (target === "web") return false;
  if (file === "src/account-routes.ts") return true;
  if (file.startsWith("src/content/")) return target === "landing";
  if (/^(content-|public\/|src\/(components\/|vendor\/|styles\.css))/.test(file)) return target === "landing";
  if (/^src\/lib\/landing-(content|page-text|route|workflow)\./.test(file)) return target === "landing";
  if (/^src\/routes\/(v[12]|api|scim|health)\//.test(file)) return target === "api";
  if (/^src\/routes\/(_|app-preview\.|.*\.tsx$)/.test(file)) return target === "landing";
  if (
    /^src\/server\/(landing-account|site-response|content-feed|page-markdown|page-cache|llms-txt|moved-content)\./.test(
      file,
    )
  ) {
    return target === "landing";
  }
  if (
    /^src\/server\/(transport-security|brand-asset|effect-runtime|extension-link|latest-download|mobile-features-config|plugin-icon|request-country|canonical-redirect)\./.test(
      file,
    )
  )
    return true;
  if (/^(migrations|wrangler\.|\.env\.|src\/(server\/|.*-entry\.ts))/.test(file)) return target === "api";
  return true;
}

function needsDeployment(target: Target, deployed: string | undefined): boolean {
  if (deployed === "skip") return false;
  if (!deployed || !/^[0-9a-f]{40}$/.test(deployed)) return true;
  const ancestor = spawnSync("git", ["merge-base", "--is-ancestor", deployed, "HEAD"]);
  if (ancestor.status !== 0) return true;
  const diff = spawnSync(
    "git",
    ["log", "--first-parent", "--format=", "--name-only", "--no-renames", "-z", `${deployed}..HEAD`, "--"],
    {
      encoding: "utf8",
    },
  );
  if (diff.status !== 0) return true;
  return diff.stdout.split("\0").some((path) => affects(target, path));
}

for (const [index, target] of targets.entries()) {
  process.stdout.write(`${target}=${needsDeployment(target, process.argv[index + 2])}\n`);
}
