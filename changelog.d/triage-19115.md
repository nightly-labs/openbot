### Fixed

- Claude agents now start on a computer where the organization's Claude Code settings block extra
  tools from the command line (`disableSideloadFlags`). Before, each message failed at once. The
  agent now keeps its apps and Computer Use. When the organization also blocks its skills, the chat
  says so one time.
