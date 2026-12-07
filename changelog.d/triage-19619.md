### Fixed

- A Claude agent no longer asks for the same API key again and again when you write in the chat
  while its key card is open. Before, your message stopped the card's request, the agent got only
  "interrupted", and it opened a new card that the next message closed again. Now the agent reads
  your message and does what it says.
