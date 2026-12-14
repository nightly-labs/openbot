### Fixed

- After a password or code fill fails and the user selects "I'm done" on the browser card, the agent
  now waits until the page has loaded again before it continues. Its next look at the page no longer
  fails with "protected during authentication". When the page cannot load again, the agent tells the
  user that the step must be done again.
