### Fixed

- When you paste a long text in a message, the agent now gets the text itself, not only the attached `pasted-text.txt` file. Before, some models did not open the file and said that they could see only its name and size. The agent gets up to 100,000 characters of pasted text for each message; a longer text stays in the file, and the agent reads it from there.
