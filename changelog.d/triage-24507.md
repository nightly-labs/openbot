### Fixed

- When an app update, a restart or a long idle time stops the engine of an OpenCode agent while one of its background subagents works, the agent now learns at its next message which subagents stopped, so it can start that work again. Before, the subagent card showed "Stopped", but the agent was not told and waited for a result that did not come. This also applies to agents on a joined server. After OpenBot itself stops unexpectedly, agents of other providers also get this notice.
