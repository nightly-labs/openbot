### Fixed

- The Usage page shows an estimated cost for Mistral agents. The cost comes from the prices that
  Mistral Vibe has for each model. A model with no price in Vibe still shows tokens only. When an agent
  changes its model during a chat, the cost of the next turns can be wrong, because Vibe prices the
  full chat at the rates of the new model. On a joined server, the server must also be on the new
  version.
