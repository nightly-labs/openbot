### Fixed

- An OpenCode agent, or another agent that runs over ACP, could repeat the same step or the same
  thought hundreds of times until you stopped it, also when the step did not fail. OpenBot now
  stops the turn after 8 identical steps in a row, a short cycle of steps that repeats 8 times, or
  the same thought 8 times. It tells you to send the message again or choose another model.
  Steps that wait or poll, and steps that page through results, do not count.
