### Fixed

- The ChatGPT model list now shows new models while ChatGPT is stopped because it was idle. Before,
  the model picker kept the old list until a message started ChatGPT again or OpenBot restarted. Now
  OpenBot reads the list once an hour while ChatGPT is stopped, and then stops it again. On a joined
  server, the server must also be on the new version.
