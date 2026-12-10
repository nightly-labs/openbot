### Fixed

- OpenCode now starts, and its updates now install, when OpenBot was started from a folder that it
  cannot open, for example with `sudo -u` from another user's folder. OpenBot then runs in the home
  folder, or in the temporary folder when it cannot open the home folder.
