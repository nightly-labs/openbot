### Fixed

- An agent that sent a request to a teammate could keep checking for the reply for hours and use a lot of provider credit. Now OpenBot tells the agent to end its turn, and stops the turn quietly after a few checks that find nothing new. The teammate's reply still continues the work.
