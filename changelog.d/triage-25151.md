### Fixed

- On Windows, an agent no longer stays on "Thinking it through..." with no Stop button after it moves to
  a backup account at a usage limit. Before, OpenBot waited for the old provider process to end, and a
  program that the provider started could keep that wait open with no end. Now OpenBot continues when the
  provider process itself ends, so the queued messages start on the backup account.
