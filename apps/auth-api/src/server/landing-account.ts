import { env } from "cloudflare:workers";
import type AccountWorker from "../account-entry";
import type { siteData as localData } from "./site-data";

declare global {
  namespace Cloudflare {
    interface Env {
      ACCOUNT: Service<AccountWorker>;
    }
  }
}

export const siteData: typeof localData = env.ACCOUNT;
