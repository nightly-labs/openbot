### Fixed

- An agent could stop a long request, such as an audit with a list of parts, after only some of the
  parts, with no note. OpenBot checked the work against only the first 2,000 characters of each
  message, so it did not see a list that came after a long introduction. It now checks against up
  to 12,000 characters, and keeps the start and the end of a longer message. The agent then
  continues until each part of the list is done. On a joined server, the server must also be on the
  new version.
