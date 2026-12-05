### Fixed

- When the text that goes into a workflow step is too long, the step no longer drops the end of it without a word. Each input now gets a fair part of the limit, so one long input does not push out the others. A note in the text tells the model or agent how many characters were removed, and the step result shows "The input was too long. This step did not get all of it." On a joined server, the server must also be on the new version.
