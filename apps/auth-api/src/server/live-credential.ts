import { Context } from "effect";

export const CheckingLiveCredential = Context.Reference<boolean>("openbot/CheckingLiveCredential", {
  defaultValue: () => false,
});

export const LIVE_CREDENTIAL_READ_LIMIT = "10 seconds";
