### Fixed

- The Usage page shows an estimated cost for Mistral agents. The cost comes from the prices that
  Mistral Vibe has for each model. A model with no price in Vibe still shows tokens only. When an agent
  changes its model during a chat, the cost of the next turns can be wrong, because Vibe prices the
  full chat at the rates of the new model. In a chat that started before this update, the first turn
  after the update shows no cost. On a joined server, the server must also be on the new
  version.
- The Usage page counts all the tokens of each Mistral turn. Before, a turn counted only the tokens
  that were more than the largest earlier turn of the same chat, so most turns showed too few or no
  tokens. Turns that were saved before this update do not change.
