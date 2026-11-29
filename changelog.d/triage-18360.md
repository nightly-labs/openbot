### Fixed

- Sign in to MCP apps such as UX Pilot after two sign-ins did not return to OpenBot. Before, OpenBot
  tried the `openbot://` link, the app refused it, and each new try showed "Use 1 to 10 valid
  registered redirect URIs". Now OpenBot goes back to the local sign-in address.
