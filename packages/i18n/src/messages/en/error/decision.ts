import { defineMessages } from "../../../message";

export const messages = defineMessages("error.decision", {
  "error.decision.noKey": "Connect OpenCode Go before you use a decision model.",
  "error.decision.unauthorized": "The OpenCode Go key is not valid.",
  "error.decision.forbidden": "This account does not have an OpenCode Go subscription.",
  "error.decision.rateLimited": "The decision model limit is reached. Try again later.",
  "error.decision.failed": "The decision model could not answer.",
  "error.decision.invalidResponse": "The decision model sent an answer that OpenBot cannot read.",
  "error.decision.notConfigured": "Decision models are not enabled on this server.",
});
