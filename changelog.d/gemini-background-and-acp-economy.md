### Changed

- Background tasks (memory review, finish check, profile generation) for Antigravity/Gemini agents prefer cheaper Gemini models (`gemini-4-hydrogen` / `gemini-3.8-flash`) when cheaper than the agent's own model.
- Reduced redundant ACP developer-instruction refreshes and compacted finish-check and memory-review prompts to lower token consumption.
