### Fixed

- The dev stack commands now reject extra arguments such as `-h` or a bare process ID. Previously, `bun run dev:stop` ignored them and could stop the current worktree's stack.
