### Fixed

- When you return to a chat in the browser or desktop app, deleted messages stay out of the chat.
  The server also updates the chat list when you delete the message that it shows. For this
  change to the chat list, the server must also be on the new version.
- Keep the saved copy of the default server when a new file blocks its recovery. If you try to
  restore the server, you can retry after 30 days.

### Changed

- The web client loads up to three recent chats in the background when you connect to a server.
- The server checks chats in small groups when it looks for old chat events to remove.
- Account service updates keep live connections open when the objects Worker has not changed.
