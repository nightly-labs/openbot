### Fixed

- An OpenCode agent no longer makes the same failing tool call more than 100 times when it changes the arguments each time. When 8 Code Mode steps in a row fail on the same tools, OpenBot stops the turn and tells you that the agent repeated a failed step.
