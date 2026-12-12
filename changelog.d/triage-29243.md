### Fixed

- A Claude agent now keeps all of its instructions (AGENTS.md) after its chat is summarized. Before,
  an instruction file longer than about 10,000 characters came back only as its first lines, so the
  agent forgot most of its rules after each summary. On a joined server, the server must also be on
  the new version.
