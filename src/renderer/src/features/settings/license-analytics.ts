import { type DesktopAnalyticsProperties, type DesktopAnalyticsScope, desktopAnalytics } from "../../analytics";

export function trackLicenseEvent(
  event: DesktopAnalyticsProperties<"license_action">,
  analytics: DesktopAnalyticsScope = desktopAnalytics,
): void {
  analytics.track("license_action", {
    ...event,
    ...(event.result === "failed"
      ? { failure_code: event.action === "checkout_opened" ? "checkout_failed" : "update_failed" }
      : {}),
  });
}

export function licenseContactUs(open: (() => void) | undefined): (() => void) | undefined {
  return (
    open &&
    (() => {
      desktopAnalytics.track("sales_contact_clicked", { entry_point: "license" });
      open();
    })
  );
}
