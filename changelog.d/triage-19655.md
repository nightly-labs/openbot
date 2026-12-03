### Fixed

- An OpenCode agent no longer stays "running" until a restart when OpenCode does not answer a
  background read of its chat. After 5 minutes, only that message fails with "did not open this
  chat in time … Send the message again.", and the next messages and routine runs continue. The
  server must also be on this version.
