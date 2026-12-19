import { createFileRoute } from "@tanstack/solid-router";
import { handleBrowserApi } from "../../../server/browser-api";
import { readHostLogo } from "../../../server/host-logo";
import type { RemoteControlPlane } from "../../../server/remote-control-plane";
import {
  enforceMarketplaceMutationRateLimit,
  hostedServerErrorResponse,
  requestAccountAttribution,
  requestAccountDeletion,
  requestAuthService,
  requestAvatarBucket,
  requestBillingService,
  requestCommunityMarketplace,
  requestCompanySignIn,
  requestCustomServerOffers,
  requestExtensionSignIn,
  requestHostedServerService,
  requestHostedSiteService,
  requestOwnerTransferEmailDelivery,
  requestReferrals,
  requestRemoteControlPlane,
  requestSessionStartTicketOn,
  requestTeamInviteEmailDelivery,
  schedule,
} from "../../../server/request-auth";
import { requestSourceIp } from "../../../server/source-ip";

function handle({ request }: { request: Request }) {
  let remote: RemoteControlPlane | null = null;
  return handleBrowserApi(request, {
    get auth() {
      return requestAuthService();
    },
    get remote() {
      remote ??= requestRemoteControlPlane();
      return remote;
    },
    sessionStartTicket: requestSessionStartTicketOn,
    companySignIn: requestCompanySignIn,
    extensionSignIn: requestExtensionSignIn,
    hostLogo: (hostId, version) => readHostLogo(requestAvatarBucket(), hostId, version),
    hosting: requestHostedServerService,
    customServerOffers: requestCustomServerOffers,
    inviteEmailDelivery: requestTeamInviteEmailDelivery,
    ownerTransferEmailDelivery: requestOwnerTransferEmailDelivery,
    schedule,
    attribution: requestAccountAttribution,
    billing: requestBillingService,
    referrals: requestReferrals,
    accountDeletion: requestAccountDeletion,
    avatarBucket: requestAvatarBucket,
    hostedSites: requestHostedSiteService,
    community: requestCommunityMarketplace,
    enforceMarketplaceUpload: (id) => enforceMarketplaceMutationRateLimit("upload", id),
    sourceIp: requestSourceIp,
    errorResponse: hostedServerErrorResponse,
  });
}

export const Route = createFileRoute("/api/browser/$")({ server: { handlers: { ANY: handle } } });
