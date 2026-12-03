import type { BrowserLocation, BrowserPermissionAnswer, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { BROWSER_LOCATION_ACCURACY_LIMIT } from "@openbot/contracts/team-protocol/browser-permissions-v1";

const LOCATION_TIMEOUT_MS = 20_000;
const LOCATION_MAX_AGE_MS = 60_000;

function accuracyOf(accuracy: number): number | null {
  return Number.isFinite(accuracy) && accuracy >= 0 ? Math.min(accuracy, BROWSER_LOCATION_ACCURACY_LIMIT) : null;
}

type LocationReadFailure = "denied" | "unavailable";
type DeviceLocationRead = { location: BrowserLocation } | { failure: LocationReadFailure };

function readDeviceLocation(): Promise<DeviceLocationRead> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve({ failure: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          location: {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: accuracyOf(coords.accuracy),
          },
        }),
      (error) => resolve({ failure: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: false, maximumAge: LOCATION_MAX_AGE_MS, timeout: LOCATION_TIMEOUT_MS },
    );
  });
}

export type LocationAnswerResult = "answered" | LocationReadFailure;

export async function answerLocationRequest(
  browser: Pick<OpenBotDesktopApi["browser"], "answerPermission">,
  remote: boolean,
  answer: Omit<BrowserPermissionAnswer, "location">,
): Promise<LocationAnswerResult> {
  if (!answer.allow || !remote) {
    await browser.answerPermission(answer);
    return "answered";
  }
  const read = await readDeviceLocation().catch((): DeviceLocationRead => ({ failure: "unavailable" }));
  if ("failure" in read) return read.failure;
  await browser.answerPermission({ ...answer, location: read.location });
  return "answered";
}
