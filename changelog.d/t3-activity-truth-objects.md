### Changed

- Let the account service keep the last use of each session in the account object of the user, and
  copy it to the database at most once in 5 minutes for each user. This is off until it is turned on.
