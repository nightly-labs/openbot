### Changed

- A server sends less data to a joined desktop, the web client and the phone when there are many
  messages, channels, workflows or CRM customers. A channel, workflow or customer change sends only
  that item.

### Fixed

- After more than 1,000 changes in a chat, a connected client gets only the newest messages that it
  asked for, not a much larger window.
- A client with a slow connection gets live changes when its queue is sent. When 16 MiB or more
  wait for a client and its connection sends none of them in 100 ms, the server disconnects it and
  the client connects again, so the server does not keep a large queue of data for it. A client
  that receives a large response slowly is not disconnected while its queue gets smaller. A fast
  client that opens two large chats at the same time is not disconnected.
