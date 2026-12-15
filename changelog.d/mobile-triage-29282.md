### Fixed

- In an agent chat that members share, a member's new message, reaction or live voice request no
  longer closes a confirm card that only the server owner or an admin can answer. Before, the card
  closed, the agent got "skipped", and the owner's later choice was refused with "This prompt is no
  longer active". Now the card stays open in the chat, also when the agent asks a new question, and
  the owner's or admin's choice goes to the agent as a later message. The server must also be on the
  new version.
