### Fixed

- An OpenCode routine could fail before it sent its instruction. OpenBot now tries again after 5, 15 and 30 minutes. Other routines in the same queue wait, but you can still send a message. For a joined server, update the server to get this fix.
