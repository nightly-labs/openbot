### Fixed

- An OpenCode chat no longer fails on every message after its session stops working, for example after the model server deleted a file that the session needs. After 2 failed messages in a row, the next message starts a new OpenCode session with the chat history and gets a reply. Before, each message failed with "Try again later", also after a restart of OpenBot. On a joined server, the server must also be on the new version.
