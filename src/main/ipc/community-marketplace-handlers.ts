import {
  decodeCommunityDraft,
  decodeCommunityPage,
  decodeCommunitySubmission,
  decodeCommunitySubmissions,
} from "@openbot/contracts/community-marketplace";
import { sourceText } from "@openbot/i18n/source";
import { containsSecret } from "@openbot/logging";
import { communityCatalogPath, communitySubmissionError } from "@openbot/team-client/marketplace-catalog";
import { Effect } from "effect";
import { authApiErrorCode, type CentralAuthManager } from "../central-auth-manager";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { optionalPayload, stringPayload } from "./validation";

interface CommunityMarketplaceIpcDependencies {
  centralAuth: Pick<CentralAuthManager, "getState" | "requestAuthorized">;
}

export function communityMarketplaceIpcHandlers({
  centralAuth: auth,
}: CommunityMarketplaceIpcDependencies): Pick<IpcGroupHandlers, "communityMarketplace"> {
  const request = <T>(path: string, decode: (value: unknown) => T, body?: string) =>
    Effect.runPromise(
      auth
        .requestAuthorized(
          path,
          body === undefined
            ? { method: "GET" }
            : {
                method: "POST",
                headers: { "content-type": "application/json" },
                body,
              },
          decode,
          body === undefined ? 15_000 : 45_000,
        )
        .pipe(
          Effect.mapError(
            (error) =>
              new Error(
                body === undefined
                  ? sourceText("error.marketplace.catalogLoadFailed")
                  : communitySubmissionError(authApiErrorCode(error.cause)),
              ),
          ),
        ),
    );
  return {
    communityMarketplace: {
      list: payloadHandler(optionalPayload(stringPayload("cursor", 512)), (cursor) =>
        request(communityCatalogPath(cursor), decodeCommunityPage),
      ),
      mine: handler(() =>
        auth.getState().status === "signed_in"
          ? request("/v1/marketplace/community/mine", decodeCommunitySubmissions)
          : null,
      ),
      submit: payloadHandler(decodeCommunityDraft, (draft) => {
        const body = JSON.stringify(draft);
        if (containsSecret(body)) throw new Error(sourceText("error.marketplace.submissionPrivate"));
        return request("/v1/marketplace/community", decodeCommunitySubmission, body);
      }),
    },
  };
}
