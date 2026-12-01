### Changed

- The notice for an agent turn that did some steps and gave no answer is shorter: "Pi did some
  steps but did not answer. Ask the agent what it did before you try again."

### Fixed

- A Pi or API-key agent turn now keeps its answer and its status when OpenBot cannot save the turn
  to the provider history. Before, the turn showed as failed with no reason, and the no-answer
  notice did not show.
