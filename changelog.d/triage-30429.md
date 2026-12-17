### Fixed

- Agents: a wait that an agent opens in the thread of a routine now continues in that thread when
  another routine or a local script wakes it. Before, the follow-up went to the agent's own chat or to
  the thread of the other routine.
