### Fixed

- Stop the automatic skill review from saving a skill with missing text. Before, code in a skill, such
  as `prompt_tokens = None` or a code block with brackets, could become `[redacted]`, and the review
  could remove the rest of the skill. Now the review does not save such a skill. It asks you in the
  chat to save it.
