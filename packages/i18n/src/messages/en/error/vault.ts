import { defineMessages } from "../../../message";

export const messages = defineMessages("error.vault", {
  "error.vault.unavailable": "This computer has no secret storage, so the Vault cannot save items.",
  "error.vault.unreadable": "The Vault file is unreadable. Reset the Vault to use it again.",
  "error.vault.tooLarge": "The Vault is full. Delete some items, then try again.",
  "error.vault.itemMissing": "This item is no longer in the Vault.",
  "error.vault.valueTooLong": "A value is too long.",
  "error.vault.websiteInvalid": "Enter an HTTP or HTTPS website address.",
  "error.vault.passwordRequired": "Enter a password.",
  "error.vault.twoStepKeyInvalid":
    "This is not a two-step key. Enter the setup key or the otpauth:// link of the site.",
  "error.vault.cardNumberInvalid": "Enter a valid card number.",
  "error.vault.securityCodeInvalid": "Enter a security code of 3 or 4 digits.",
  "error.vault.expiryInvalid": "Enter a valid expiry month and year.",
  "error.vault.contactEmpty": "Enter a name, an address, a phone number or an email address.",
  "error.vault.contactMissing": "The billing contact is no longer in the Vault.",
  "error.vault.apiKeyRequired": "Enter an API key.",
  "error.vault.apiKeyNameInvalid":
    "Enter a variable name with capital letters A–Z, digits and _, which starts with a letter, such as OPENAI_API_KEY.",
  "error.vault.apiKeyNameTaken": "The Vault has an API key with this variable name already.",
  "error.vault.apiKeyAgentTaken": "An agent that you chose has an API key with this variable name already.",
  "error.vault.agentsRequired": "Choose at least one agent.",
  "error.vault.csvInvalid": "This file is not a password export in CSV format.",
  "error.vault.csvTooLarge": "The CSV file is too large.",
  "error.vault.csvRowTooLarge":
    "One item in the CSV file is larger than {size} KB. Delete its notes, or delete the item from the file, then import the file again.",
  "error.vault.csvPartlyImported": {
    one: "{reason} The Vault imported {count} login before this error. Import the file again to add the other logins. The Vault skips the logins that it has already.",
    other:
      "{reason} The Vault imported {count} logins before this error. Import the file again to add the other logins. The Vault skips the logins that it has already.",
  },
});
