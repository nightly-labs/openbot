### Changed

- Chat and message search hide the notice when an agent continues automatically to its next step. They still show when you need to send a message to continue.

### Fixed

- The automatic check now uses the agent's saved instructions. It could ask an agent to use a source its rules excluded and then show a stop message.
- An agent could repeat its reply after it saved a rule for future requests. OpenBot now checks whether the user also asked for work now. For both fixes on a joined server, update the server too.
