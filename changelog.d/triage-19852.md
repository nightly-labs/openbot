### Fixed

- A file path that an agent writes as plain text in a chat no longer shows a "Shared file" button
  for its folder, or a button with half the file name, when the file name has a space or a bracket.
  These buttons gave "Shared path is a folder, not a file." on a joined server. Such a path now
  stays plain text. A plain-text path that ends in a file name with an extension keeps its button.
