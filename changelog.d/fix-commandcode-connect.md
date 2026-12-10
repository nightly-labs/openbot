### Fixed

- Signing in to Command Code now works on Linux without a terminal emulator: OpenBot runs the CLI in
  a pseudo-terminal of its own, so a stock GNOME or KDE host needs no `xterm` or `gnome-terminal`.
  Before, the CLI started without a console (or no emulator was found), exited at once, and the
  Connect button did nothing. Cancel and the login timeout now escalate from `SIGTERM` to `SIGKILL`,
  and a stopped login is reported as cancelled instead of a success. The sign-in still needs the
  CLI's authorization page to open in the host's browser; on a host without one, run `cmd login` in
  a terminal of your own. The sign-in hint also names `cmdc login` on Windows instead of `cmd login`,
  which is the Windows shell.
