### Added

- An agent can now give a routine a check script: a file in the `scripts` folder of its workspace.
  Before each scheduled run, OpenBot runs the script with the agent's folder access. When the last
  line of its output is `{"wakeAgent": false}`, the run ends without the model, so a routine that
  finds nothing new uses no tokens. Any other output or an error starts the run as before. Manual,
  test and webhook runs do not use the script. Owners and admins see the script in the routine
  settings and can remove it, on desktop, the web client and the mobile app. When the server is a
  joined server, the server must also be on this version.

### Changed

- Product analytics now count the context size of each agent turn and each context compaction: what
  started it, the sizes before and after, and how long it took. The chat text and the summary are not
  sent. A joined server must also be on the new version to send these counts.
