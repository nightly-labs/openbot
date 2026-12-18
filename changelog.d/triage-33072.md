### Fixed

- Show a Cursor agent's reply as a normal message when Cursor starts one more step after the reply
  and ends the turn before that step finishes. Before, the reply was inside the folded steps, and
  the last step still said "Gathering the relevant information…", so the chat looked stuck.
