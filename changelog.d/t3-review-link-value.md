### Changed

- Agents can reuse tool definitions and request missing definitions together. They can also group independent file reads. **If you use a joined server, update the server to use these changes.**
- OpenBot now counts Bash and PowerShell commands from Pi in the command category. The host keeps local timing and usage measurements without command text or output.

### Fixed

- A large shared table query could cut off text or exceed the reply limit. Agents now get complete rows and instructions to read the next page. The table list stays consistent during schema changes.
- Agents can read large GitHub replies in pages without repeating a write. Resumed Codex chats get the text and the data. A session refresh keeps pending replies. OpenBot discards affected pages when it detects a loss of access.
- Antigravity can find the instructions for a missing MCP tool. Claude request counts exclude duplicate and synthetic messages and include background replies.
- A command that expired or was cancelled while the launcher started could still run. OpenBot now removes it from the queue.
- A provider check or Pi request could wait for a background job after the main process exited. OpenBot now finishes the request after a short wait for the last output.

### Security

- OpenBot masks secrets in shared data and GitHub tool replies before it sends them to a model. It stops pending GitHub calls when it detects a loss of access.
