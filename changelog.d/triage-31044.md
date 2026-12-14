### Fixed

- A link from an agent to the server of one of its apps opens again. Before, when an app saved the
  address of that server, such as the address of an n8n server, the chat showed the start of each
  link to that server as "•••" and opened the link as a missing workspace file. The saved address
  must have no path, query or password, and its setting name must not be a secret name such as a key
  or a token. All other saved app values stay hidden in replies. This also applies to Muse agents.
  On a joined server, the server must also be on the new version.
- A link that contains a hidden value ("•••" or "[redacted]") shows as plain text. Before, the chat
  opened it as a missing workspace file or opened a wrong web address.
