### Fixed

- Keep a skill that the chat review saved in the skill library when the agent cannot reload its
  skills after the install. Before, the skill stayed installed for the agent but was gone from the
  library. The review then asked to add lessons to it, and the agent could not save them.
- The chat review no longer asks to add a lesson to a skill that is not in the skill library.
