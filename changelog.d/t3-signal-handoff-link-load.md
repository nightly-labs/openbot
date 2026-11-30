### Fixed

- Keep chats and connected chat apps on line while a Signal server updates under load. Before, a busy
  new Signal process could lose its link to the old one, and some hosts and clients had to connect
  again.
