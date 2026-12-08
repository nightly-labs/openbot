### Fixed

- Keep agents on their backup model while a usage limit with no reset time continues, such as the
  limit of the free OpenCode models. Before, the agents went back to the exhausted model after 10
  minutes, or a few seconds after an older turn completed, said "Usage limit ended", and then failed
  again. Now each new limit keeps the backup longer, up to 4 hours, until a turn on the model works
  again.
