### Fixed

- A self-hosted server on a Linux computer with the NVIDIA EGL library starts again. Its virtual
  displays now use the Mesa EGL library, so they do not crash, and OpenBot does not stop with
  "Missing X server or $DISPLAY".
- While the service starts OpenBot again and again, `openbot status` says so and tells you to read
  `openbot logs`. Before, it said "OpenBot is not running. Start it with: sudo openbot start".
