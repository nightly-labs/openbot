### Changed

- In the direct Signal mode of the account service, send a sign-out or a session end to Signal
  before it is saved, so that a stop of the service cannot lose it. The server object now sends the
  session ends that it records. This mode is still off.
