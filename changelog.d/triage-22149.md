### Fixed

- Dictation with a local speech model shows your words sooner. Before, after a pause of more than
  1 minute, the model loaded again only after the first second of speech, so the first words came
  some seconds late. Now the model starts to load when you click the microphone, and it stays
  ready for 5 minutes after the last dictation. During these 5 minutes it keeps its memory (about
  1 GB). For dictation through a joined server, the server must also be on this version.
