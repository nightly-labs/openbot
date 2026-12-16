export const WEBHOOK_SENDER_FORMATS_CAPABILITY = "webhook-sender-formats-v1";

export function withSenderFormatsUrlToken<T extends { urlToken?: string | undefined }>(
  result: T,
  hostHasSenderFormats: boolean,
): Omit<T, "urlToken"> & { urlToken?: string } {
  const { urlToken, ...rest } = result;
  return hostHasSenderFormats && urlToken !== undefined ? { ...rest, urlToken } : rest;
}
