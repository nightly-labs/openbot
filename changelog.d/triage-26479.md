### Fixed

- Tell the user why a command of a Claude agent with Workspace only cannot connect to another
  computer. Before, the Access hint said that the network stays available, but in Workspace only the
  Claude sandbox does not let commands connect directly to other computers, for example with ssh or
  to a database. A task could stop halfway, for example after a switch to a Claude backup model,
  with only "Operation not permitted" in the chat. Now the Access hint of a Claude agent says this,
  and the chat shows a warning that names Full access when a command fails for this reason. On a
  joined server, the server must also be on the new version for the warning.
