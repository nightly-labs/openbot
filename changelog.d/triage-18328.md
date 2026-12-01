### Fixed

- On a Mac, a Codex agent with Workspace only access can now run commands and write files when the OpenBot folder, or a folder in its path, is a link to another place, for example to an external disk. Before, each command failed with "symlinked writable roots are not supported". When the link is in a folder where a Workspace only agent can write, the agent now tells you to remove the link or to choose Ask first or Full access. On a joined server, the server must also be on this version.
