### Fixed

- When an agent reaches a usage limit and the provider of one of its backup models stopped starting after several failed starts, OpenBot now tries to start that provider again. When it starts, a waiting message continues on that backup model without a manual refresh of the providers. When the limit ended the message instead, the chat says that the backup provider is paused, that OpenBot tries to start it again, and that you can send the message again when it starts. On a server, the server must also be on the new version.
