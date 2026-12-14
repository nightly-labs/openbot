### Fixed

- Start ChatGPT agent turns faster after a pause. Before, a turn that started more than 1 minute
  after the last one waited about 1 to 2 seconds while OpenBot read the command path again.
- Show an agent's answer as done as soon as it arrives. Before, after a turn that used tools, the
  chat showed the agent as working for about 4 to 30 more seconds while OpenBot checked that the
  work was finished. When the check finds open work, the agent shows as working again and continues.
