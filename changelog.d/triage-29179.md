### Fixed

- When a ChatGPT agent fills its context again right after each compaction, for example in a long
  video review with many frames and audio clips, OpenBot now starts a fresh session two times in
  one hour, not one time, and tells the agent to load fewer pictures and clips in each step. When
  it stops a third time, the message names the likely cause and what to ask the agent, and no
  longer tells you only to change the model. On a joined server, the server must also be on the
  new version.
