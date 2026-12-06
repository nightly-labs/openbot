### Fixed

- A server that installs an update when idle now also waits while an agent's background subagents or background commands run after its turn. Before, the update restarted the server and stopped this work, and each subagent had to be started again by hand. The update waits at most 4 hours for one background task. Server Settings shows this wait as an agent turn, and routines continue to run during it. This works for Claude agents and agents that use ACP, not yet for Codex agents. Long jobs that an agent starts on its own outside OpenBot still stop when the server restarts.
