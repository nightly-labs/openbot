### Fixed

- Pi, OpenRouter, DeepSeek and Inception now wait up to 2 minutes for a slow Pi start before they show an error. Before, a Pi that took more than 30 seconds to start (for example on Windows with Pi extensions) showed "Pi request timed out: get_state" and no Pi models. If Pi still does not start, the provider shows a plain message that tells you to restart the provider. On a joined server, the server must also be on the new version.
