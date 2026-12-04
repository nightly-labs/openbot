### Fixed

- On a joined server, files that you attach to a message now stay attached when the server restarts,
  for example to install an update. Before, the message showed "Not sent · Request failed." and each
  Retry failed. The server keeps an unsent attachment for 24 hours. When an attachment is no longer
  available, the message now says to remove it and attach it again. The server must also be on this
  version.
