### Fixed

- When an agent changes its backup models and the list includes its own model, OpenBot now tells the
  agent why it did not save that model as a backup. This also applies to the model that the agent goes
  back to after a usage limit. Before, the change succeeded without a reason, and the agent could tell
  you that your backups were lost.
