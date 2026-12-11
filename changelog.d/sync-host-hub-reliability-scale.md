### Changed

- A server sends less data to a joined desktop, the web client and the phone when there are many
  messages, channels, workflows or CRM customers. A channel, workflow or customer change sends only
  that item.

### Fixed

- After more than 1,000 changes in a chat, a connected client gets only the newest messages that it
  asked for, not a much larger window.
- A client with a slow connection gets live changes when its queue is sent. A client whose
  connection does not send its queue for 100 ms is disconnected and connects again, so the server
  does not keep a large queue of data for it. A fast client that opens two large chats at the same
  time is not disconnected.
