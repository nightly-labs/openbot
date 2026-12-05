### Fixed

- A teammate's reply now reaches the task that asked for it when a Claude Code agent sends the request
  in a turn that it started by itself, for example after its background work ends. Before, the reply
  went to the agent's main chat, and the task stayed idle.
