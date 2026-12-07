### Fixed

- When the program of a custom agent is missing, for example after "Remove runtime" in the ACP
  registry, the alert now names the agent and tells you how to install it again or change its
  command. Before, it showed only "The agent could not continue. Try again." The alert shows one
  time, not at each provider refresh.
