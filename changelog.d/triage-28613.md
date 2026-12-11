### Fixed

- A server on this computer with a large database now finishes its start. Before, OpenBot stopped it after 90 seconds while it still loaded its data, and started it again in a loop, so the server never came online. OpenBot now waits while the server reports that it is still starting, shows "Starting <name>" while it starts again, and stops it only when it sends nothing for 90 seconds.
