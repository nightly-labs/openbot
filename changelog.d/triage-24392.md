### Fixed

- ChatGPT agents can run commands again after a file of OpenBot's own Codex was removed while
  OpenBot was open, for example by a cleanup of AppData or an antivirus program. Before, each
  command failed with "host executable was not found" until a restart, and Settings offered no
  repair. OpenBot now sees the missing file, downloads Codex again by itself, and restarts Codex
  when no task runs. On a server, the server must also be on this version.
