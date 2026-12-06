### Fixed

- Usage now shows an estimated cost for each Claude Haiku 5.5 turn after a session resume. Before, a
  turn whose requests added up to more than 100,000 input tokens had no cost, so the Usage total was
  too low. Now OpenBot prices each request at its own rate.
