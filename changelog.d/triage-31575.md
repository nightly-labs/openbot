### Fixed

- When you import agents from Hermes profiles, a transfer file or an agent export, identical copies
  of a skill now share one skill in the library. Before, each copy added a new version, and the
  agents imported first showed "Update" for the same text.
- When an imported agent has a different copy of a skill that the library already has, the agent
  now keeps its own text under a new name, such as "report 2", and the import summary names it.
  Before, the copy imported last replaced the shared skill, and the other agents were offered an
  "Update" to it, also when it was older or shorter. When you import a linked Hermes profile again,
  its edited skill still updates that agent's own copy when no other agent uses that skill.
