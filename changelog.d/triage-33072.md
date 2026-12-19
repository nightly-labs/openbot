### Fixed

- Show an agent's reply as a normal message when the agent starts one more step after the reply and
  ends its turn before that step finishes. Before, the reply was inside the folded steps, and the
  last step still said "Gathering the relevant information…", so the chat looked stuck. This came
  from Cursor and can come from other agents that use the same connection type, such as OpenCode.
