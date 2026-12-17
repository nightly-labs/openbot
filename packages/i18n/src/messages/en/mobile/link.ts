import { defineMessages } from "../../../message";

export const messages = defineMessages("mobile.link", {
  "mobile.link.connectFailed": "OpenBot could not connect. Try again.",
  "mobile.link.invite.signInTitle": "Sign in to join this server",
  "mobile.link.invite.signInDescription":
    "Scan the QR code in OpenBot on your computer. Then you can review the invitation.",
  "mobile.link.invite.cancel": "Cancel invitation",
  "mobile.link.pairing.title": "Connect this phone",
  "mobile.link.pairing.alreadySignedIn":
    "You are already signed in. Sign out in Settings before connecting another account.",
  "mobile.link.pairing.description": "Continue only if you requested this Mobile Connect link from your desktop.",
  "mobile.link.pairing.accountService":
    "This link connects to the account service at {origin}, not to the OpenBot account service.",
  "mobile.link.pairing.connect": "Connect",
  "mobile.link.plugin.title": "Open plugin page",
  "mobile.link.plugin.description": "View this plugin on the OpenBot website.",
  "mobile.link.plugin.openFailed": "Could not open the plugin page.",
  "mobile.link.plugin.view": "View plugin",
  "mobile.link.email.title": "Open this email on a computer",
  "mobile.link.email.description":
    "The Email page is in OpenBot on your computer. You can also open the email in a browser.",
  "mobile.link.email.browser": "Open in browser",
  "mobile.link.email.openFailed": "Could not open the email in the browser.",
  "mobile.link.unavailable.title": "Link unavailable",
  "mobile.link.unavailable.description": "This link is invalid, is no longer available, or is not supported on mobile.",
  "mobile.link.unavailable.home": "Go to home",
  "mobile.link.template.signInTitle": "Sign in to add this agent",
  "mobile.link.template.signInDescription":
    "Scan the QR code in OpenBot on your computer. Then you can review the agent before you add it.",
  "mobile.link.template.loading": "Loading agent…",
  "mobile.link.template.creator": "By {name}",
  "mobile.link.template.section.instructions": "Instructions",
  "mobile.link.template.section.skills": "Skills",
  "mobile.link.template.section.noSkills": "No skills.",
  "mobile.link.template.section.routines": "Routines",
  "mobile.link.template.section.noRoutines": "No routines.",
  "mobile.link.template.skill.local": "Local skill (SKILL.md only)",
  "mobile.link.template.skill.marketplace": "Marketplace skill, version {version}",
  "mobile.link.template.server.title": "Add to server",
  "mobile.link.template.server.footer": "Only servers where you are an owner or admin are listed.",
  "mobile.link.template.server.updateRequired": "Update OpenBot on this server to add shared agents.",
  "mobile.link.template.server.none": "You must be an owner or admin of a server to add a shared agent.",
  "mobile.link.template.install.action": "Add agent",
  "mobile.link.template.install.pending": "Adding…",
  "mobile.link.template.install.failed": "Could not add the agent.",
  "mobile.link.template.notFound.title": "Agent not found",
  "mobile.link.template.notFound.description": "This shared agent does not exist, or its creator unpublished it.",
  "mobile.link.template.error.title": "Could not load the agent",
  "mobile.link.template.error.loadFailed": "Could not read the shared agent. Try again.",
  "mobile.link.template.error.unsupported":
    "This server cannot add shared agents. Update OpenBot on the computer that runs the server.",
});
