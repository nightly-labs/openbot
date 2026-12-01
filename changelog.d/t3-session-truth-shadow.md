### Changed

- The account service can keep a second copy of the sign-in sessions of each user, to prepare for
  fewer database reads. The copy is off in production. D1 still decides if a session is valid, so
  sign-in and sign-out do not change.
