### Fixed

- An update or restart that waits until the agents are idle no longer waits for an agent's messages and routine runs that cannot start because its provider needs a sign-in. These messages and runs stay in the agent's queue and start after the sign-in. Before, Install did nothing until somebody signed in to the provider. On a joined server, the server must also be on the new version.
