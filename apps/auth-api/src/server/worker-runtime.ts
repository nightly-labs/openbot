import { env, waitUntil } from "cloudflare:workers";
import { installBillingCopyNotice } from "./billing-copy";
import { setBillingD1Defer } from "./billing-d1";
import { setSigninD1Defer } from "./signin-d1";
import { requireWorkerBindings } from "./types";

setBillingD1Defer(waitUntil);
setSigninD1Defer(waitUntil);
installBillingCopyNotice(() => requireWorkerBindings(env), waitUntil);
