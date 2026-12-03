### Fixed

- On a Mac, a Codex agent with the Workspace only access now asks you before it runs a command that
  needs the GPU, such as Metal, Core Image or MLX work, outside the sandbox. Before, the command failed
  with no explanation. The Workspace only note in the agent settings now tells you about this.
