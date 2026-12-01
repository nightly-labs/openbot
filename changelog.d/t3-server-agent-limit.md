### Added

- Owners and admins can set how many agents a server can have, 1 to 500, in Server Settings › Agent
  defaults › Agents on this server. The default stays 100. The server must also be on the new version.
  While a server has more than 100 agents, OpenBot apps of an older version cannot connect to it until
  they update.

### Fixed

- A member who creates an agent on a full server now sees "A host can have up to {limit} agents."
  instead of "Request failed.".
