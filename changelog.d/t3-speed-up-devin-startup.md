### Changed

- A message to an agent whose provider stopped while idle now starts sooner. OpenBot does not wait
  for the model list again, and it uses the provider program that it found before when that file
  did not change. A Devin agent now keeps its provider running for 30 minutes without work, as a
  Codex agent does, so it starts less often. This also applies to a "Workspace only" agent.
