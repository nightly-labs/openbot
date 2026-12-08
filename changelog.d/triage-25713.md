### Fixed

- Workflow steps now say "Run step" on their button, so it is clear that the button runs only that
  step and not the full workflow. Before, LLM, Condition and Output steps said only "Run".
- A Condition or Output step can no longer run before the steps that feed it have a result. Before,
  it ran on empty text, and a Condition step took "No" with almost no sign on the canvas.
- A gray step button now tells you why, when you point to it or move to it with the keyboard: for
  example "Run the steps before this one first" or "Write a prompt to run this step".
