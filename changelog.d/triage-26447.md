### Fixed

- Show a Telegram group as not linked after you link it from another OpenBot computer or server.
  Before, the first server still showed the group as connected, and each post of its agents into the
  group failed with `telegram_403` and the wrong advice to check the ids. Now, after the first failed
  post, Marketplace > Apps > Telegram shows that the group is not linked to this server, with
  Reconnect, and the agent tells you the same.
