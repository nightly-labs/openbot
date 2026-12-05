### Changed

- Prepare the account service to send a sign-out or a session end directly to Signal, with fewer
  database writes. Signal keeps each such event on disk, so that a session that ended stays refused
  after a Signal restart. This mode is off until it is turned on for the account service.
