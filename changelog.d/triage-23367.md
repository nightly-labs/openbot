### Fixed

- On macOS, a Gemini agent with Workspace only no longer shows an approval card for a file write
  outside its folders. Before, Allow on that card could not work, and the write failed with an
  `EPERM` error. Now the agent says that it cannot write there, and that you can add the folder in
  its settings, under Folders. Grok, Cursor and the other agents that run in this sandbox also name
  Folders now.
