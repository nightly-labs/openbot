import { defineMessages } from "../../../message";

export const messages = defineMessages("status.site", {
  "status.site.protectedTitle": "Protected page",
  "status.site.passwordPrompt": "This page needs a password.",
  "status.site.passwordLabel": "Page password",
  "status.site.open": "Open",
  "status.site.wrongPassword": "The password is not correct.",
  "status.site.unsupported": "This browser cannot open this page.",
  "status.site.showPassword": "Show the password",
  "status.site.hidePassword": "Hide the password",
  "status.site.encryptedNote": "This page is encrypted. Only the password can open it.",
  "status.site.publishDashboard": "Publish the latest version of “{title}” for anyone with the link?",
  "status.site.publishLockedDashboard": "Publish the latest version of “{title}” with a password?",
  "status.site.stopDashboard": "Stop publishing “{title}”?",
  "status.site.deleteDashboard": "Delete “{title}” for all members? You cannot undo this.",
});
