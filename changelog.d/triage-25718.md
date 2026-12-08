### Fixed

- Teams: when a teammate sent the same result again, or sent a progress update while it was still
  working, the lead agent's chat could show "received the results from its teammates, then ended
  the turn with no answer" each time. Now a repeat of a result that already showed this message, and
  a progress update while the teammate still works, end quietly. A result with new text still shows
  the message when the lead does not answer it. On a joined server, the server must also be on the
  new version.
