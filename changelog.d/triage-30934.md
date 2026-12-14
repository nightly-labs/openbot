### Fixed

- An agent import from Grok Bot or Hermes Agent no longer skips an agent when a skill description has
  a colon followed by a space, such as `Use when: …`. OpenBot puts the value in quotes and imports the
  skill. Skills from a GitHub link with such a description are also listed and installed.
