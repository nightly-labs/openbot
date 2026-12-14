### Fixed

- Agents with automatic backup models no longer go back to a model whose usage limit continues. Before, an
  agent could say "Usage limit ended. Switched back to …" after a turn while the quota was still used up,
  fail on the next turn, and switch to the backup again. Now OpenBot checks the usage of the model again
  before it goes back, and a turn that started before the limit cannot end it.
