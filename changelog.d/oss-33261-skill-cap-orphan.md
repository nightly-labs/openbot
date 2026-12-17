### Fixed

- Stop `create_skill` from saving a skill to the local library when the agent already has its 32
  skills. Before, each call answered that installation failed and left a skill in the library that
  no agent had installed.
