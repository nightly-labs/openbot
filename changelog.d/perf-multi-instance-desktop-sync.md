### Changed

- With many joined servers, the desktop app uses less CPU and sends fewer messages. Workflows,
  customers, sidebar pins and the sidebar layout of a server that no window shows now load when a
  window selects that server or reads them. They stay in memory only.
- A new channel message now updates the open channel page one time. Before, a message that came
  with a channel change updated the page two times and read the channel list again.
- Each window now gets only the agent events of the server that it shows. When the app starts, it
  asks each joined server for its agent states one time. Before, it asked up to three times.
- When the desktop app connects to a joined server again, it does not read the full workspace again
  if the server sends the changes. Servers of an older version still get the full read.
