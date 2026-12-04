### Fixed

- ChatGPT agents on GPT-6 and other code-mode models can run commands again when the installed Codex
  is a launcher, such as an npm install or a shell script, that starts a Codex without its helper
  files. Before, each command failed with "failed to spawn code-mode host". OpenBot now uses its own
  Codex in this case, or shows Download on the ChatGPT row in Settings > Providers, unless you chose
  "Use installed version". On a joined server, the server must also be on this version.
