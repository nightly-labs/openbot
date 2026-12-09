### Fixed

- The OpenCode Go, Cursor and Kimi usage now shows behind a proxy that is set with `HTTPS_PROXY` or
  `HTTP_PROXY`. Before, chat used the proxy but the usage check did not, so the Usage panel showed
  "Could not read usage". For an agent on a joined server, the server must also be on this version.
