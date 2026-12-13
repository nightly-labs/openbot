### Fixed

- On a managed Mac host, `sudo openbot-host status` failed with "Host command failed" and automatic
  updates stopped when a system process ran as the `nobody` account. The host now reads these
  processes correctly.
