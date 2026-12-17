import { Context } from "effect";

export const RequestSessionOwners = Context.Reference<Map<string, string> | undefined>("openbot/RequestSessionOwners", {
  defaultValue: () => undefined,
});
