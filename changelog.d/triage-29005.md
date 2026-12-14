### Fixed

- A Muse agent now continues its chat after a follow-up message. Before, the message could fail
  with "session … is already in use" when an earlier Muse process still had the chat open. OpenBot
  now waits until that process stops, keeps your message in the queue, and tries again. When Muse
  still cannot open the chat, the chat says in plain words to wait and send the message again. On
  a joined server, the server must also be on the new version.
