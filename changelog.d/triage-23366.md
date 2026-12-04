### Fixed

- A browser tab that a web page opened, for example from a link that opens a new tab, now stops
  after 2 minutes when nobody shows or uses it. Before, its videos and scripts continued and used
  much CPU, mostly on Linux servers. A tab that stays connected to the page that opened it, such
  as most sign-in windows, continues to run as before. On a joined server, the server must also
  be on the new version.
