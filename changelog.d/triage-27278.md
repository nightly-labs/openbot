### Fixed

- A command in an agent reply, such as `grep KEY /etc/app.env`, now shows as plain code. Before, the
  chat showed it as a file button, and a click gave "was not found at this path". A full path with
  spaces, such as `/home/ana/Docs/Q3 Report.pdf`, still opens as a file. A name with spaces and no
  folder now shows as plain code.
