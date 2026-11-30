import type { MobileFeatureConfig, MobileLatestVersions } from "@openbot/contracts/mobile-features";

export const MOBILE_FEATURE_CONFIG: MobileFeatureConfig = {
  cloudServers: {
    ios: { upTo: "1.4.15" },
    android: { upTo: "1.4.15" },
  },
  browser: {
    ios: { upTo: "1.4.15" },
    android: { upTo: "1.4.15" },
  },
  billing: {
    ios: { upTo: "1.4.15" },
    android: { upTo: "1.4.15" },
  },
};

export const MOBILE_LATEST_VERSIONS: MobileLatestVersions = {
  ios: "1.4.15",
  android: "1.4.15",
};

export const ANDROID_APK_FIRST_VERSION: string | null = "1.4.11";
