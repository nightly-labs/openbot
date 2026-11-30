### Fixed

- An agent no longer writes the same "still pending" message again and again after a teammate sends back a partial result. Before, the automatic check continued the agent, and each continuation only repeated the status. Now, when an automatic continuation only writes text, does no work with tools and names no next step, the agent stops after that message. When work is left, the chat says that the agent stopped and shows "Keep working". On a joined server, the server must also be on this version.
