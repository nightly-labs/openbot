import { permanentTrailingSlashRedirect } from "./canonical-redirect";
import { sharedPageCache } from "./page-cache";
import { pageMarkdownResponse } from "./page-markdown";

export async function siteResponse(
  request: Request,
  render: (request: Request) => Response | Promise<Response>,
  version: string | undefined,
  context?: Pick<ExecutionContext, "waitUntil">,
) {
  const markdown = await pageMarkdownResponse(request, render);
  if (markdown) return markdown;
  const page = sharedPageCache(request, version, context);
  const cached = await page?.cached();
  if (cached) return cached;
  const response = permanentTrailingSlashRedirect(request, await render(page?.render ?? request));
  page?.remember(response);
  return response;
}
