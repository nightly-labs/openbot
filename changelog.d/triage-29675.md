### Fixed

- A busy server sends fewer old agent states to a joined desktop, the web client or the phone on a
  slow connection. The server replaces old copies of the agent list, complete agent state and
  browser state before it sends them. It keeps pending approvals when a later list is incomplete.
  The server must be on the new version.
