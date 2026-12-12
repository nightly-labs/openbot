### Added

- A channel can run several tasks at once. The channel setting `parallelJobs` allows 1 to 8 tasks; the same agent can run up to 4 in one channel. Each parallel task keeps its own thread, and the channel summary stays shared.

### Changed

- The channel queue starts independent tasks as soon as a slot is free, keeps tasks that answer a person first, and keeps dependencies and shared resources in order.
