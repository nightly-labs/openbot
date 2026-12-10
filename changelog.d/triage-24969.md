### Fixed

- An OpenCode agent on a model plan with a small tokens-per-minute limit, such as the Groq free plan,
  now tells you that the plan is too small for the agent's messages, and that you must choose another
  model or a larger plan. Before, the chat showed the provider's raw error text, which told you to
  make even a short message such as "hi" smaller.
