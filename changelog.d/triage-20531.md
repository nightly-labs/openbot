### Fixed

- On Windows, when the installed Claude Code starts through a launcher that cannot open the files that
  OpenBot gives it, such as a launcher that runs Claude Code in WSL, OpenBot now says so and tells you
  to use OpenBot's version. Before, the model list failed with only "Claude Code process exited with
  code 1". Other start failures of such a launcher now also show the error text of Claude Code.
