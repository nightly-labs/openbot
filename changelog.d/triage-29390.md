### Fixed

- On Windows, ChatGPT, Claude, OpenCode and other agents that download a `.tar.gz` file now install
  when the Windows `tar.exe` tool is missing. Before, the download completed, but the install failed
  with a message about antivirus software. A joined server on Windows must also be on the new
  version.
