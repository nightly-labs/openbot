### Fixed

- A Hermes, Gemini (Antigravity), OpenCode or OMP agent no longer gets the full OpenBot instructions
  again in the chat after its idle provider process stopped. Before, each message after a pause of 10
  minutes or more added a new copy, which used more tokens and made the chat compact sooner. Hermes
  agents also keep them when an idle chat opens again. On a joined server, the server must also be on
  the new version.
