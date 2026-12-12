### Fixed

- Browser: an agent on a model that reads only text, such as OpenCode Seaglass Alpha Free, now reads
  pages as text, and its browser tools send it no page pictures. Before, the browser sent a picture
  that the model could not read, and the agent told you about a "Cannot read image" error. A screenshot
  that the agent saves as a file is still saved. On a joined server, the server must also be on the
  new version.
