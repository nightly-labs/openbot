### Fixed

- "Find models" in the custom provider window now works on a computer that connects through a proxy.
  OpenBot now uses the proxy from the system network settings, or from a proxy configuration (PAC)
  file, to read the model list and the model details. Local model servers still connect directly. On
  macOS, OpenBot does not use a proxy that is set only in the `HTTPS_PROXY` environment variable.
