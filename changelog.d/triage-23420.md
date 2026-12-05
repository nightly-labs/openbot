### Fixed

- An agent no longer moves again and again to a backup model that also fails. Before, when the last
  backup model failed, OpenBot did not remember it, and at the next error of the agent's own model it
  showed "Provider error. Switched to" that backup again. Now OpenBot skips that backup until its
  failure hold ends.
