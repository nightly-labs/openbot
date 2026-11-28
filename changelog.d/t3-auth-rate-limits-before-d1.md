### Fixed

- Sign in and connect to servers more reliably when many requests arrive. The account service now
  refuses too many requests from one address before it uses its database. Before, each refused
  request still wrote to the database, and a flood of requests could stop sign-in for all users.
