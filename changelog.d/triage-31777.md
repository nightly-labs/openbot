### Fixed

- A webhook routine URL no longer answers 503 ("offline or busy") for an event that the computer or
  server already took. Before, when the host answered after 2.5 seconds, the sender got 503 but the
  routine still ran, and a retry with a new delivery ID ran it twice. Now the host answers as soon as
  it has saved the event, and when the relay sent the event but got no answer in time, the sender
  gets 504. Retry a 503 or a 504 with the same delivery ID: the routine does not run twice. The
  server must also be on this version for the faster answer.
