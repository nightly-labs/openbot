### Fixed

- When an agent put the timezone inside the schedule of a routine, OpenBot ignored it and used your
  timezone. A one-time routine was then refused as in the past, or ran at the wrong hour. Now the agent
  gets an error that says where the timezone goes, and it makes the routine again at the correct time.
  This also applies to channel routines. On a joined server, the server must also be on the new version.
