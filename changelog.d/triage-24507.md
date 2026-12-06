### Fixed

- When OpenBot restarts or updates the OpenCode engine, stops it after a long idle time, or the engine ends unexpectedly while a background subagent of an agent works, the agent now learns at its next message which subagents stopped, so it can start that work again. Before, the subagent card showed "Stopped", but the agent was not told and waited for a result that did not come. This also applies to agents on a joined server. When OpenBot itself ends unexpectedly, agents of all providers get the same notice after the next start.
