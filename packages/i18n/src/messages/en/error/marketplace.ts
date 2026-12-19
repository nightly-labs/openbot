import { defineMessages } from "../../../message";

export const messages = defineMessages("error.marketplace", {
  "error.marketplace.timezoneInvalid": "The local timezone is invalid.",
  "error.marketplace.installedAgentMissing": "The installed agent no longer exists.",
  "error.marketplace.differentListing": "This local agent was installed from a different marketplace agent.",
  "error.marketplace.marketplaceAvatarInvalid": "The marketplace agent avatar is invalid.",
  "error.marketplace.shareCardInvalid": "The share card is invalid.",
  "error.marketplace.cannotPublish": "This agent cannot be published.",
  "error.marketplace.templateName": {
    one: "Give this agent a name of 1 to {count} characters.",
    other: "Give this agent a name of 1 to {count} characters.",
  },
  "error.marketplace.templateRole": {
    one: "The role is longer than {count} characters. Shorten it.",
    other: "The role is longer than {count} characters. Shorten it.",
  },
  "error.marketplace.templateNoInstructions": "Add instructions to this agent before publishing it.",
  "error.marketplace.templateInstructions": {
    one: "The instructions are longer than {count} characters. Shorten them.",
    other: "The instructions are longer than {count} characters. Shorten them.",
  },
  "error.marketplace.templateAvatar": "The avatar of this agent is not valid. Choose it again in the agent settings.",
  "error.marketplace.templateSkills": {
    one: "An agent can publish up to {count} skills. Remove some of them.",
    other: "An agent can publish up to {count} skills. Remove some of them.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "An agent can publish up to {count} local skills. Remove some of them.",
    other: "An agent can publish up to {count} local skills. Remove some of them.",
  },
  "error.marketplace.templateSkill": 'The skill "{name}" cannot be published. Check its name and its SKILL.md.',
  "error.marketplace.templateRoutines": {
    one: "An agent can publish up to {count} routines. Remove some of them.",
    other: "An agent can publish up to {count} routines. Remove some of them.",
  },
  "error.marketplace.templateRoutine": {
    one: 'The routine "{name}" needs a name of up to {count} characters and an instruction.',
    other: 'The routine "{name}" needs a name of up to {count} characters and an instruction.',
  },
  "error.marketplace.templateRoutineNoName": "without a name",
  "error.marketplace.templateTooLarge":
    "This agent is too large to publish. Shorten its instructions, skills or routines.",
  "error.marketplace.linkInvalid": "The agent link is invalid.",
  "error.marketplace.changedSinceOpened":
    "This agent changed after you opened it. Open the link again to review the new version.",
  "error.marketplace.avatarInvalid": "The agent avatar is invalid.",
  "error.marketplace.secretInName": "Remove the secret or email address from the name before publishing.",
  "error.marketplace.secretInTitle": "Remove the secret or email address from the title before publishing.",
  "error.marketplace.secretInInstructions":
    "Remove the secret or email address from the instructions before publishing.",
  "error.marketplace.secretInRoutine":
    'Remove the secret or email address from the routine "{name}" before publishing.',
  "error.marketplace.secretInSkill": 'Remove the secret or email address from the skill "{name}" before publishing.',
  "error.marketplace.savedSecretInName":
    "A word in the name is, or contains, a password or other secret that OpenBot keeps. Change that word or that secret, then publish again.",
  "error.marketplace.savedSecretInTitle":
    "A word in the title is, or contains, a password or other secret that OpenBot keeps. Change that word or that secret, then publish again.",
  "error.marketplace.savedSecretInInstructions":
    "A word in the instructions is, or contains, a password or other secret that OpenBot keeps. Change that word or that secret, then publish again.",
  "error.marketplace.savedSecretInRoutine":
    'A word in the routine "{name}" is, or contains, a password or other secret that OpenBot keeps. Change that word or that secret, then publish again.',
  "error.marketplace.savedSecretInSkill":
    'A word in the skill "{name}" is, or contains, a password or other secret that OpenBot keeps. Change that word or that secret, then publish again.',
  "error.marketplace.submissionInvalid": "Check the submission fields and try again.",
  "error.marketplace.submissionPrivate": "Remove secrets and email addresses before you submit.",
  "error.marketplace.submissionConflict": "Refresh your submissions before you make another change.",
  "error.marketplace.submissionVersion": "Enter a version higher than the listed version.",
  "error.marketplace.listingLimit":
    "You can submit up to 5 items of each type. Open an existing submission to send a new version.",
  "error.marketplace.submissionLimit": "You reached the submission limit. Try again later.",
  "error.marketplace.submissionUnavailable": "The review service is unavailable. Try again later.",
  "error.marketplace.catalogLoadFailed": "The marketplace could not be loaded. Try again.",
  "error.marketplace.templateUnreadable": "This shared agent could not be read. Its owner may have removed it.",
});
