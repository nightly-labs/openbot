### Fixed

- When you change an agent to another provider while a side thread still works, the chat header now
  says "After side threads" and explains that the new model starts when the side threads finish.
  Click it and select "Keep" to cancel the change, so the waiting messages run at once on the
  current model. Before, the header said "After this turn" although no turn ran in the chat, and
  new messages stayed queued with no reason.
