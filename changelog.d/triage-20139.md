### Fixed

- On Linux and macOS, when OpenBot does not have permission to remove some files in an agent's folder (for example, folders that an administrator owns), deleting the agent now says so and tells you to ask the administrator of that computer to remove them. Before, it said only "The agent data could not be removed completely. Retry deleting the agent.", and each retry failed. On a joined server, the server must also be on this version.
