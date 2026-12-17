### Fixed

- GitHub results and other agent-visible text keep ordinary passages that only look like a
  truncated JSON payload, for example a file patch with a list assignment or a checklist. Before,
  such a passage and everything after it could show [redacted-unscanned], so a long issue body
  arrived incomplete. Secrets in those passages are still masked.
