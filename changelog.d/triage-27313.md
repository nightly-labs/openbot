### Fixed

- Move an agent to its automatic backup model when its added provider account is signed out before
  the agent starts to work. Before, the message failed with "This Claude account is signed out. Sign
  in again." and no backup model ran. Now the agent continues on the first ready backup model, and
  Settings still shows the account as signed out. With no ready backup, the message fails as before.
  On a joined server, the server must also be on the new version.
