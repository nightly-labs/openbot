### Fixed

- An OpenCode subagent that stops with no answer now shows "Failed" with the reason "The subagent ended with
  no answer. Ask the agent to run it again." Before, it showed "Done" with no error, also when it stopped
  after its first step and did not do the task.
- The error of a failed subagent now shows in the language of the app when OpenBot wrote the text.
  Before, it showed in English.
