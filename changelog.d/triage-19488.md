### Fixed

- WhatsApp "Add contact" now refuses a number that starts with 0 and asks for the country code. A
  post to a contact that was saved with such a number is refused with the same advice. Before,
  OpenBot saved the number and showed posts to it as sent, but nobody got them. A server needs this
  version for the fix.
  **Remove each WhatsApp contact that was saved without its country code, and add it again with
  the country code.**
