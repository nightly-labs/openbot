### Changed

- After a Signal restart, a computer that receives Slack, Discord, Telegram, webhook or GitHub events
  connects again with no new request to the account service. When the Signal does not support it, or
  refuses the saved token, the app gets new route tickets as before.
