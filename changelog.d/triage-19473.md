### Fixed

- On macOS, a Claude agent with Workspace only access no longer asks to approve a change to a file
  in its own workspace when the saved folder name uses other capital letters than the folder on the
  disk, such as `~/openbot` and `~/OpenBot`. Before, the "Change files" card said that the file was
  outside the agent's workspace.
