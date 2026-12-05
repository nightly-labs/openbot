import { net } from "electron";

const MANUAL_REDIRECT_REFUSAL = "Redirect was cancelled";

export async function netFetchWithoutCredentials(input: string | Request, init?: RequestInit): Promise<Response> {
  try {
    return await net.fetch(input, { ...init, credentials: "omit", cache: "no-store" });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const code = /^net::(ERR_[A-Z0-9_]+)$/u.exec(error.message)?.[1];
    if (code === undefined) throw error;
    throw new TypeError("fetch failed", { cause: Object.assign(error, { code }) });
  }
}

export async function sessionNetFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await netFetchWithoutCredentials(url, init);
  } catch (error) {
    if (init.redirect === "manual" && error instanceof Error && error.message === MANUAL_REDIRECT_REFUSAL) {
      return new Response(null, { status: 302 });
    }
    throw error;
  }
}
