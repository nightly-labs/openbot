### Fixed

- On macOS and Windows, when a restart does not install an update, Restart now tries a clean
  install: OpenBot deletes its saved copy of the update, downloads it again, and then installs it.
  When the update also does not install that time, Restart opens the OpenBot download page, so you
  can install the new version by hand. Before, Restart tried the same install again each time, so
  the "Install failed" notice could stay with no way forward.
