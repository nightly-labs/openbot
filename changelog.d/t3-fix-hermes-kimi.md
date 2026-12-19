### Added

- After three scheduled runs in a row fail at the provider, OpenBot shows one warning in the agent chat. The schedule stays active. Run history keeps the error for each run. A joined server must also use this version.

### Changed

- New Kimi downloads use Kimi Code 2.x. When Kimi is on, OpenBot automatically upgrades its copy of Kimi CLI 1.x after active requests finish. It keeps your chats. You may need to sign in again. OpenBot leaves copies you installed yourself unchanged.

### Fixed

- OpenBot could stop a Hermes request after five minutes without output while Hermes was still working. It now waits up to 12 minutes. It also shows the reason for more Hermes failures.
- OpenBot could count a failed request as a success when an older Hermes client sent the error as a reply. OpenBot now recognizes these error reports in chats and scheduled runs.
- A tool with an unsupported name or a large input schema could prevent Kimi from answering any request. OpenBot now checks connected apps and leaves out an incompatible app for Kimi.
- Kimi could show no answer or ask you to sign in again when the service refused a request. OpenBot now shows the cause when it can confirm the HTTP error for that request.
- Sign out now disconnects Kimi Code 2.x. You can continue your chats after you sign in again.
- The model menu stays in the window when you change models. The model name stays visible when there is enough space. A provider tooltip no longer blocks a model selection.
- On a joined server, opening the run history no longer requests the list of shared tables without administrator access.
