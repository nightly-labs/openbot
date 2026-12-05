### Fixed

- You can sign in again to MCP apps whose sign-in server is made with the Python MCP SDK, such as the Espressif
  documentation server. Since 0.83.0, the sign-in stopped after the browser step with "The sign-in server did not
  accept OpenBot when it completed the sign-in", and each new try registered OpenBot again until the server
  refused more registrations.
