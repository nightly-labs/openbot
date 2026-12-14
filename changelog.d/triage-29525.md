### Fixed

- In a Gemini live voice call, a short pause in a sentence no longer splits the request into several
  chat messages, and words that the transcript gives after Gemini passes the request no longer move
  to the next message. Gemini now waits longer through a pause before it ends your turn, and OpenBot
  waits a moment for the end of the transcript before it sends the request. A reply can start about
  1 second later. This does not change how Google transcribes speech that mixes two languages. On a
  joined server, the server must also be on the new version to wait longer through a pause.
