### Changed

- Settings > Providers: Disconnect on your own sign-in now signs out only that account. The other accounts of that provider keep running. OpenBot moves the agents of the disconnected account to a connected account of the same provider, or to a backup model when no account is ready. To connect the account again, use "Sign in again" on the account row, or sign in from the provider CLI in your terminal.
- Joined servers: the server must also be on the new version. A server on an older version keeps the old Disconnect, and the dialog tells you that the other accounts wait until you connect again.
