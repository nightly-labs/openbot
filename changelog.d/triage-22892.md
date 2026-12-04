### Fixed

- Docker instances: the disk of the host no longer fills up with old OpenBot images. Before, each
  update downloaded a new image of about 1.4 GB and kept all older ones. Now `openbot-instance`
  removes the OpenBot images that no container uses after each download and start.
- **On a host with Docker instances, copy the new `docker` folder to the host, then run
  `docker image prune --filter label=org.opencontainers.image.source=https://github.com/nightly-labs/openbot`
  once.**
