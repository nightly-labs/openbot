### Fixed

- In a Slack, Discord, Telegram or WhatsApp chat, a Claude agent now says which app action needs your
  approval, and that you can approve it when you ask the agent in OpenBot. Before, an app that asks for
  a confirmation, such as Google Calendar when it creates an event, told the agent that you declined,
  and the agent tried again. Other providers, except ChatGPT, still get the old cancel.
