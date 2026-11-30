### Fixed

- Agents get Slack events that are larger than 64 KiB, up to 512 KiB. Before, Slack sent these
  events again and again, and the agent did not get them. A joined server must also be on the new
  version.
