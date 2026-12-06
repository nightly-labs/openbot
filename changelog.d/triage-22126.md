### Fixed

- An agent that reads, creates or revises a skill now sees its instructions. Before, a skill with many links,
  checkboxes or code examples showed `[redacted-unscanned]` in place of most of its text. Secrets in the skill
  stay hidden, and a part that can hide a secret is still left out.
