### Fixed

- A new Kimi agent now starts on the "(thinking)" choice of a model, such as **k3.1-pro (thinking)**.
  Before, it started on the choice with thinking off, and Kimi K3.1 Pro refused each message, so the turn
  ended with no reply. The model menu still shows both choices, with the "(thinking)" choice first. An agent
  that already uses **k3.1-pro** keeps it: select **k3.1-pro (thinking)** in the model menu. On a joined
  server, the server must also be on this version.
