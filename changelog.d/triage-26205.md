### Fixed

- A routine run with nothing to report now ends quietly, also when the agent repeats the same step
  after it decided that there is no update. Before, OpenCode and other agents of this type could
  show such a run as failed, with the message that the agent repeated the same step many times.
