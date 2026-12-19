### Fixed

- While a provider change waits for the current turn, OpenBot now refuses Workspace only when the
  new provider cannot use it on this computer, and tells you why. Before, the access change was
  saved, and at the end of the turn the waiting provider change was removed with no reason.
