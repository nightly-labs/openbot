### Fixed

- When OpenBot cannot read the saved keys of one chat app (WhatsApp, Slack, Discord or Telegram), only
  that connection stops. Before, all chat-app connections stopped.
- When you link a chat app again while OpenBot cannot read some saved keys, OpenBot now keeps the keys of
  your other chat-app connections. They work again when the system secret storage gives OpenBot its key.
