### Fixed

- An OpenCode agent's next message no longer fails with "OpenCode stopped responding" after the
  agent's own work, which it starts after a background job ends, gets stuck on a step. Before,
  OpenBot showed that work as done after 5 minutes but left it running in OpenCode, so the next
  message waited behind it and failed 6 minutes later. Now that work gets the same 30-minute limit
  as a turn that you start. At the limit, OpenBot stops it and names the stuck step, and then the
  next message runs. Stop on that work now also stops it in OpenCode. On a joined server, the
  server must also be on the new version.
