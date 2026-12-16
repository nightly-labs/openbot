### Fixed

- An agent's reply no longer hides a part of a link or a word with ••• when that part is the same as
  the text after `?` in the address of an app (MCP) server, or another saved value of the agent's
  apps. For example, `https://mystore.sa` now shows in full and opens. The value itself still shows as
  ••• when it stands alone in a reply, and logs and exports still mask it everywhere. This is on the
  phone, the desktop and the web client. The server must also be on the new version.
