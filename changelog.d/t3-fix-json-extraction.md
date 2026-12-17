### Fixed

- Memory review, agent profile generation and channel routing now read the model's answer when the model writes `{}` or other braces before it. Before, the app used the empty `{}` or failed, so a review saved nothing and a channel request went to the lead.
