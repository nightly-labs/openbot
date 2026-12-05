### Fixed

- An agent that runs a script in a web page now gets the result when a part of the page, such as a
  picture, does not finish loading. Before, the step failed with "Browser evaluate timed out." after
  the time limit, although the script had finished, and each new attempt failed the same way.
