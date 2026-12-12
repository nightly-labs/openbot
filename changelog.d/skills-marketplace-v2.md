### Added

- The skill marketplace accepts skills from the Anthropic official repository and from SkillMD, with a source, a license, tags, and an audit state.
- A recommended set of 100 audited skills is marked and shown with a badge. Categories stay the same and tags make a search narrower.
- `scripts/import-marketplace-skills.ts` validates a SkillMD export with the Anthropic list, removes duplicates, maps categories and selects the recommended set. It writes `catalog.json` and `recommended.json` for the publish step.
