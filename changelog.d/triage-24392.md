### Fixed

- ChatGPT agents can run commands again after a file of OpenBot's own Codex was removed while
  OpenBot was open, for example by a cleanup of AppData or an antivirus program. Before, each
  command failed with "host executable was not found" until a restart, and Settings offered no
  repair. Now, when an agent starts a turn, OpenBot sees the missing file and downloads Codex again
  by itself. The commands of that turn can still fail; the next message works. On a server, the
  server must also be on this version.
