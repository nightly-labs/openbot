### Fixed

- Send a picture to an Antigravity, Gemini or other ACP agent when the file name does not agree with
  the picture type, such as a PNG bank slip saved with a `.jpg` name. Before, the message failed
  with "invalid image/jpeg payload". Now OpenBot reads the picture type from the file itself. On a
  joined server, the server must also be on the new version.
