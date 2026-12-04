import { createFileRoute } from "@tanstack/solid-router";
import { handleBrowserApi } from "../../../server/browser-api";
import { readHostLogo } from "../../../server/host-logo";
import type { RemoteControlPlane } from "../../../server/remote-control-plane";
import {
  hostedServerErrorResponse,
  requestAccountAttribution,
  requestAuthService,
  requestAvatarBucket,
  requestBillingService,
  requestCompanySignIn,
  requestDevAutoLoginEmail,
  requestCustomServerOffers,
  requestExtensionSignIn,
  requestHostedServerService,
  requestHostedSiteService,
  requestOwnerTransferEmailDelivery,
  requestReferrals,
  requestRemoteControlPlane,
  requestTeamInviteEmailDelivery,
  schedule,
} from "../../../server/request-auth";
import { requestSourceIp } from "../../../server/source-ip";

function handle({ request }: { request: Request }) {
  let remote: RemoteControlPlane | null = null;
  return handleBrowserApi(request, {
    auth: requestAuthService(),
    get remote() {
      remote ??= requestRemoteControlPlane();
      return remote;
    },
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
    avatarBucket: requestAvatarBucket,
    hostedSites: requestHostedSiteService,
    sourceIp: requestSourceIp,
    devAutoLoginEmail: requestDevAutoLoginEmail(),
    errorResponse: hostedServerErrorResponse,
  });
}

export const Route = createFileRoute("/api/browser/$")({ server: { handlers: { ANY: handle } } });
