### Fixed

- Signing in to Command Code now works on Linux without a terminal emulator: OpenBot runs the CLI in
  a pseudo-terminal of its own, so a stock GNOME, KDE or headless host needs no `xterm` or
  `gnome-terminal`. Before, the CLI started without a console (or no emulator was found), exited at
  once, and the Connect button did nothing. On Linux, when the CLI cannot start a browser, OpenBot
  opens its authorization page itself. The sign-in hint also names `cmdc login` on Windows instead of
  `cmd login`, which is the Windows shell.
