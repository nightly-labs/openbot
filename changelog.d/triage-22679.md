### Fixed

- An agent that decides not to answer a WhatsApp, Telegram, Slack or Discord message now posts
  nothing in that chat, also when its provider adds a warning after `NO_REPLY` (for example Hermes).
  Before, the other person got `NO_REPLY` and the warning. The agent's chat in OpenBot still shows
  the full text.
