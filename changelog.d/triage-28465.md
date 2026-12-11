### Fixed

- When a new version of a provider CLI that OpenBot manages does not start on this computer, OpenBot
  now starts the version that worked before, and the provider stays connected. Settings say that the
  new version does not start on this computer. The automatic update does not try that version again;
  a later version is offered as usual, and Update in the provider settings tries it again. Before,
  the provider stayed in an error state, and the update failed again after each start of OpenBot.
