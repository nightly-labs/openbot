### Fixed

- The model picker no longer shows models and providers that you removed while OpenBot runs. When
  you uninstall a provider CLI, such as Hermes, OpenBot sees it within about a minute, shows the
  provider as not installed and removes its models. The OpenCode and Hermes model lists update every
  10 minutes while they run, so deleted local models, such as Ollama models, leave the picker
  without a restart. On a joined server, the server must be on the new version.
