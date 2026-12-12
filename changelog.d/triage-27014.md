### Fixed

- A channel opens again when the app cannot read one of its stored messages. Before, that one message showed "Invalid stored channel message." in place of the channel, and after a restart it stopped the start of all agents, so other devices showed this computer as offline. Now the app repairs the message when it can. When it cannot, the channel does not show that message, and all other messages and agents work. On a joined server, the server must also be on this version.
