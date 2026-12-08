### Fixed

- Keep streamed agent reasoning out of reply bubbles while the chat loads. Before, when a thinking stream arrived during a page refresh, the reasoning could flash inside the reply and then vanish. Update the server to the new version too so it sends the message type on each streamed update.
