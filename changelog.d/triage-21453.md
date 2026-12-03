### Fixed

- On Windows, when an agent deletes another agent whose folder is still in use, the agent now says that
  OpenBot deletes it when that work ends. Before, the agent said that the delete failed because of "another
  agent", and tried again with no result. The message also says to delete the agent again if OpenBot closes or
  restarts first.
