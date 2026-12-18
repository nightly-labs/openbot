### Fixed

- An agent no longer calls a tool again and again with wrong arguments without end. Before, the turn stopped only when the agent repeated the exact same call, so an agent that changed its arguments a little on each try kept failing until you clicked Stop. Now, after 8 failed calls in a row to the same tool, OpenBot stops the turn and tells you that the agent repeated a failed step. Terminal commands do not count.
