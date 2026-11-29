### Security

- On a joined server, an MCP server that a member adds now runs only in the agents that this member
  can manage. Before, it ran in each agent of the server, also in the agents of the owner and the
  admins. An owner or admin can still give it to more agents. At its first start on this version,
  the server also limits the servers that members added before to the agents that each member can
  manage now. This occurs one time only, so a later choice of an owner or admin stays. The server
  must also be on this version.
- On a joined server, a member no longer sees the environment values and header values of an MCP
  server that the member cannot manage. The names stay, and the values show as dots. Before, a
  member could read the keys and tokens of servers that other people added. A test of such a server
  still uses the real values on the server. The server must also be on this version.
