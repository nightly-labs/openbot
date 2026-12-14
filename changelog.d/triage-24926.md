### Fixed

- An update that waits until the agents are idle no longer waits forever on "Waiting for channel work." when a channel task cannot start, for example a task under a paused, failed or cancelled task, a task that waits for a task that stopped, or a task in an archived channel. OpenBot also no longer waits for channel tasks whose agent waits for a usage limit reset. These tasks stay in their channel and you can continue them after the update. This also applies to servers that install updates. The server must be on the new version.
