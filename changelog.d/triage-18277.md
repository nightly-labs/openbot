### Fixed

- When another Chrome extension, such as a password manager, puts its own part inside a page, the
  agent now stops and tells you how to unblock the page: turn off that extension for the site in the
  Chrome Extensions menu, then reload. Before, the agent tried again and again and showed only
  "Cannot access a chrome-extension:// URL of different extension".
