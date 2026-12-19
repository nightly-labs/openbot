### Fixed

- An agent could wait indefinitely when a page stopped responding in the built-in browser. OpenBot now gives the page one more chance to respond. If it cannot read the page, the agent receives recovery instructions and the tab stays open. **If you use a joined server, update the server too.**
