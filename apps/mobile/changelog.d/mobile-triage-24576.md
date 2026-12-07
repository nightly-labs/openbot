### Fixed

- Show one reply when OpenCode tries a model step again after the connection breaks. Before, the
  chat showed the text of each failed attempt too, so the same reply showed two or more times with
  small changes in the words. Now the note "The model stopped before it finished. OpenCode tried
  again." takes the place of the failed text. The server must also be on the new version.
