### Fixed

- When an agent reaches a usage limit and the provider of one of its backup models stopped starting after several failed starts, OpenBot now tries to start that provider again. When it starts, the agent continues on that backup model without a manual refresh of the providers. The chat also tells you when a paused provider is the reason that no backup model can take over. On a server, the server must also be on the new version.
