### Fixed

- A side thread stays at its latest message while the agent works. Before, when the thread content
  changed for a moment, for example while background work woke the agent, the thread could jump
  back to its start and stay there.
