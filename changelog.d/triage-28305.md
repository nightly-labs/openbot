### Fixed

- A Claude agent that answers a teammate no longer gets "No agent named ... is reachable". Before, the
  agent sometimes used a Claude Code tool that reaches only its own subagents. The reply did not get to
  the teammate as a reply, and the agent wrote its status to a file. Now OpenBot stops that call and
  tells the agent to send the reply with the OpenBot message tool. On a joined server, the server must
  also be on the new version.
