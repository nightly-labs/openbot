### Fixed

- A message that a local script or an integration sends to an agent (`openbot-cli run`) no longer
  closes the agent's open question card. The card stays open until you answer it, and the message
  starts after your answer. Before, the card closed as if you had written a new message, and you had
  to ask the agent to ask again.
