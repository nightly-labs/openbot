### Fixed

- On a Linux server, the agents' browser keeps WebGL after a GPU process crash, so sites such as the Figma
  editor still open after the server starts again. Before, one crash turned off WebGL at each later start.
  The server must also be on the new version.
