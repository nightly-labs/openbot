import { env } from "cloudflare:workers";
import type AccountWorker from "../auth-api/src/account-entry";
import type { siteData as localData } from "../auth-api/src/server/site-data";

declare global {
  namespace Cloudflare {
    interface Env {
      ACCOUNT: Service<AccountWorker>;
    }
  }
}

export const siteData: typeof localData = env.ACCOUNT;
