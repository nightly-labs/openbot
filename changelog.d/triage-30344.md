### Fixed

- Agents now get the local date, time and time zone in each chat turn. A message from the web client
  or the phone app uses the time zone of that device; other turns use the time zone of the server.
  Before, an agent in a chat had no date from OpenBot, and sometimes used a wrong current date in its
  work.
