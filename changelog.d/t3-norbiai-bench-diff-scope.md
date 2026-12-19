### Fixed

- The NorbiAI review benchmark now gives the reviewer the full repository, as in CI, and reviews each fix as its real change. Before, the reviewer could not read callers, and correct fixes counted as failures. A review that does not complete, for example after the 15-minute limit, is now recorded as a failed review, and the run continues.
