### Fixed

- When an agent or LLM step in a workflow gets text from two or more steps, each input now has the name
  of its step, for example "Input 1 (Brief)". An input keeps its number when its step gives empty text,
  and shows "(no text)", so the agent knows which text comes from which step in each run. A joined server
  must also be on this version.
