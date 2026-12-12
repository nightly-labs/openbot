### Fixed

- A command in an agent reply, such as `grep KEY /etc/app.env`, now shows as plain code. Before, the
  chat showed it as a file button, and a tap gave a "not found" error. A full path with spaces still
  opens as a file. A name with spaces and no folder now shows as plain code.
