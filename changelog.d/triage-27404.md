### Fixed

- When the free OpenCode models, OpenCode Go or a ChatGPT plan in OpenCode reach their usage limit
  and no backup model can take over, the message, the task or the routine run now waits and
  continues by itself after the limit resets. Before, it failed, and a routine set to "Wait and run
  after the reset" failed at each run. The chat shows the limit message once, and the agent moves to
  a backup model as soon as one is ready again. The free OpenCode models also count as one limit, so
  the agent no longer tries another free model that is at the same limit.
