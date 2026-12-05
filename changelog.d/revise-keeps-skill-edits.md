### Fixed

- An agent can now save and install a new revision of a skill when its installed copy has edits
  that are in no saved revision. OpenBot saves those edits as their own revision first, so they are
  not lost. Before, the install stopped with "This skill has local changes. Confirm replacement to
  continue.", and the agent had no way to confirm.
