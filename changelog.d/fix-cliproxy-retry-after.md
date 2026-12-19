### Fixed

- Keep an agent on its backup model until a proxy such as CLIProxyAPI is ready again, when the proxy
  refuses the main model with "retry after 2h8m26s". Before, OpenBot did not read this time, so the
  agent went back to the main model every 10 minutes, was refused again and moved to the backup again.
  Update the server too, when your agent runs on a joined server.
