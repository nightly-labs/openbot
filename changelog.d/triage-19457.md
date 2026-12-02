### Fixed

- A Hermes agent that answered a teammate and then wrote no text no longer shows "⚠️ No reply: … didn't
  produce a reply this time, even after retries" in the chat. Before, OpenBot showed this Hermes notice as the agent's reply and told you to send `continue`, although
  the work was done. When a reply is necessary and Hermes gives none, OpenBot now says that Hermes ended
  the turn with no answer, and the agent's backup models can take over.
