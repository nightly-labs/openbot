### Fixed

- A page alert no longer stops the whole app while an agent uses the browser. Before, an alert that
  the agent's own click or upload opened showed a box with an OK button over the OpenBot window until
  somebody pressed OK. Now OpenBot presses OK for the agent and tells the agent the alert text, as it
  already did for an alert that a page opens by itself. Confirm boxes do not change.
