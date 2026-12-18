import { defineMessages } from "../../../message";

export const messages = defineMessages("error.email", {
  "error.email.serverTooOld": "This server does not support Email. Update OpenBot on the computer that runs it.",
  "error.email.tooLargeToSend": "This email is too large to send to this client.",
  "error.email.auth": "The mail server does not accept this user name and password.",
  "error.email.appPassword":
    "This provider needs an app password, not your normal password. Make an app password in your account settings and use it here.",
  "error.email.oauthOnly":
    "This provider accepts only its own sign-in, not a password. OpenBot cannot connect to it yet.",
  "error.email.network":
    "OpenBot cannot connect to the mail server. Check the server name, the port and the internet connection.",
  "error.email.tls":
    "The mail server did not give a valid secure connection. Check the server name and the security setting.",
  "error.email.timeout": "The mail server did not answer in time. Try again.",
  "error.email.server": "The mail server refused the request. Try again later.",
  "error.email.senderRefused":
    "The mail server does not let this mailbox send from this address. Choose a different From address.",
  "error.email.recipientRefused": "The mail server refused a recipient. Check the To, Cc and Bcc addresses.",
  "error.email.messageRefused":
    "The mail server refused this email and did not send it. Change the email, or ask your mail provider why.",
  "error.email.busy": "The mail server cannot take this email now, so it was not sent. Try again later.",
  "error.email.maybeSent":
    "The mail server did not confirm this email, so it may already be sent. Ask a recipient before you send it again.",
  "error.email.keywords": "This mail server cannot keep tags on messages.",
  "error.email.duplicate": "This already exists.",
  "error.email.limit": "This server has the maximum number of mailboxes. Remove one before you add another.",
  "error.email.missing": "This no longer exists. Load the mail again.",
  "error.email.tooLarge": "The files are too large. Send fewer files or smaller files.",
  "error.email.filesGone": "The attached files are no longer on the server. Remove them and attach them again.",
  "error.email.secretStorage": "OpenBot cannot save the mail password on this computer.",
  "error.email.saveFailed": "OpenBot cannot save the email settings on this computer.",
  "error.email.noReply": "The model did not write a reply. Try again.",
});
