### Fixed

- When an agent's provider program, such as Gemini, stops during a reply, the chat and the note to a teammate that waits for the result now say what the program wrote before it stopped, and tell you to send the message again. Before, they showed only "AgentProcessExitError" with an exit code and no cause. When the program ran out of memory, the text now says so.
