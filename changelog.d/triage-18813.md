### Fixed

- A Hermes routine run with nothing to report now ends at once and leaves no error text in the run.
  Before, Hermes thought that the empty answer was a model error and tried again up to 3 times, and
  the run kept the text "Operation interrupted: retrying empty response from model". This also applies
  to a custom agent that runs `hermes`. When the agent runs on a joined server, the server must also be
  on the new version.
