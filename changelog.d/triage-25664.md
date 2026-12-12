### Fixed

- End a Devin routine run that has nothing to report quietly. Before, the agent could repeat an
  empty shell step until OpenBot stopped it, and the run showed as failed. A joined server must also
  be on the new version.
