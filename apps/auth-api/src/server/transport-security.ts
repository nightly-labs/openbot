import { OPENBOT_SECURITY_HEADERS } from "../lib/site-metadata";

const STRICT_TRANSPORT_SECURITY = "Strict-Transport-Security";

export function withStrictTransportSecurity(response: Response): Response {
  if (response.status === 101 || response.headers.has(STRICT_TRANSPORT_SECURITY)) return response;
  const copy = new Response(response.body, response);
  copy.headers.set(STRICT_TRANSPORT_SECURITY, OPENBOT_SECURITY_HEADERS[STRICT_TRANSPORT_SECURITY]);
  return copy;
}
