### Fixed

- A Hermes agent on a Google AI Ultra plan now moves to its next backup model when Google says that the
  monthly allowance in third-party apps is used up. Before, the agent showed the Hermes error as its reply
  and stayed on the spent model. With no backup model, OpenBot holds the agent at the limit, as it does
  for other plan limits.
