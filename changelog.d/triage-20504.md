### Fixed

- On a Linux server whose kernel cannot show socket details, for example Raspberry Pi OS,
  `sudo openbot` commands now tell you the command to run as the OpenBot user. Before, they stopped
  with "OpenBot does not answer" although OpenBot ran. The install command from the app now
  connects the server to the account on these computers too.
