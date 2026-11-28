### Fixed

- Signal no longer stops for a long time when it restarts with many saved sessions. Before, a restart with a full session cache could block Signal for minutes.
- Signal now stops using a second Signal process that does not answer. Before, new sign-ins on that home could fail until the process was restarted.
- A Signal machine can now hold more than about 28,000 connections. Before, new connections failed above that number.
