### Fixed

- When an app that an agent uses asks you a question (for example "Change the labels of 1 thread?", a request to run a tool, or a sign-in link) and you do not answer it in 10 minutes, the question now shows that it expired, and the agent gets "no answer" and continues. Before, the question stayed open and the agent showed "Waiting for your answer" for hours, and a late answer could fail. A question with a password field still waits for your answer. To do the action later, ask the agent again.
- Codex agents: when Codex ends a question from an app before you answer it, the question now closes at once. Before, it stayed open and the agent kept waiting.
