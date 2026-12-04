### Fixed

- A shared file path that an agent writes as plain text in a chat now gives one button with the whole
  file name, also when the name has spaces or brackets, such as "(copy) logo.ai" or "logo (final).ai".
  Before, the button had half the name or the label "Shared file", and a click gave "Shared path is a
  folder, not a file." on a joined server.
- A shared folder button now opens the folder in the side panel, on this computer and on a joined server.
  A click on a file in the folder opens the file. When a shared file is not found, its button opens the
  folder that should hold it. The server must also be on the new version for folders on a joined server.
