### Fixed

- A Hermes, Grok, Gemini (Antigravity), OpenCode or OMP agent no longer gets the full OpenBot instructions
  again in the chat after its idle provider process stopped. Before, each message after a pause of 10
  minutes or more added a new copy, which used more tokens and made the chat compact sooner. Hermes
  agents also keep them when an idle chat opens again. On a joined server, the server must also be on
  the new version.
- A Claude routine run that is more than 1 hour before the next scheduled run of the same agent now
  keeps its prompt cache for 5 minutes, not 1 hour. Before, each such run paid for a 1-hour cache that
  no later run used. Runs that are closer together keep the longer cache. When you set the cache time
  to 1 hour in Settings, routines keep it. On a joined server, the server must also be on the new
  version.
