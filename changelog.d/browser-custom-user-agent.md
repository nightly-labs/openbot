### Added

- Agents can give one browser tab its own User-Agent, such as a phone browser's, with the
  `userAgent` option of `set_environment`, so a site shows the page that it shows that browser.
  The tab sends no desktop client hints while it has one. `userAgent: null` returns the tab to the
  default identity. Other tabs keep the default identity.
