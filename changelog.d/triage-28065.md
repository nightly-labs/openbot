### Fixed

- When an agent replaced the text in a rich-text editor of a web page, such as a chat box with a
  numbered list, some editors kept the old text and added the new text after it, and the agent could
  send that message. Agents now clear the editor with select all, as you do, and they do not send the
  message when the old text stays.
