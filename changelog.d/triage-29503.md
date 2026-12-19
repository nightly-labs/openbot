### Fixed

- When OpenCode stops while it is stuck, for example after it did not list its models in time, OpenBot
  now also stops OpenCode's helper process on Linux and macOS. Before, each start that timed out could
  leave one more OpenCode process running on the computer. On a joined server, the server must also be
  on the new version.
