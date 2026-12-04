### Fixed

- When an agent moves to a backup model on another provider or account, its old session now stops,
  also when background helpers or commands still run in it. Before, the old session continued in the
  same task next to the new one, and a new message to the task reached only one of them.
- A model or provider change that you make in the app while background work runs now waits until
  that work ends and the agent reads its result. Your messages continue on the current model until
  then. The automatic return to the agent's own model after a usage limit waits in the same way.
