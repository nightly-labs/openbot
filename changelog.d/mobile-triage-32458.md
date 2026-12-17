### Fixed

- Stop now ends an agent turn that stays "working" after its provider no longer runs it, in the main chat, a side thread and a channel. Before, Stop said that it worked but the turn stayed open when older provider events of that chat did not finish, and Stop failed with "has no process running for this agent" after the agent's own provider process exited. The queued messages then waited until OpenBot restarted. On a joined server, the server must also have this version.
