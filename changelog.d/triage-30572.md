### Fixed

- In a GPT live voice call, the voice says each answer once. Before, an answer that the agent first
  wrote as a progress update was read aloud two times in a row. When OpenBot checks that the agent
  finished the work, the voice now waits for that check and says only the final answer, also in a
  Gemini live voice call. A server must also be on the new version.
