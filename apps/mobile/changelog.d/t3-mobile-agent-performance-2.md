### Fixed

- With many agents, Home does about a quarter less work when agents finish their turns. Only the
  rows that change draw again, not the full list, the drawer and the navigation.
- Home gets the unread threads of all agents in one request, not one request for each agent. The
  server must also be on this version for this.
