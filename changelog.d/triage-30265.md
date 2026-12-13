### Fixed

- A joined app that was away while more than 100 messages changed in an agent chat or a channel now
  shows the newest messages of that chat again. Before, the server could not send the changes, and
  the app read the chat more slowly until it connected again. The server must also be on this
  version.
