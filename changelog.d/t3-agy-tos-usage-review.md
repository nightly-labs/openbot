### Added

- Usage shows the Gemini plan limits again: the 5-hour and weekly room of the Gemini models and of the Claude and GPT models on the plan. OpenBot reads them with the Antigravity CLI's own `/usage` command, which Google's Antigravity terms now permit. On a joined server, the server must also be on this version.

### Changed

- An account pool no longer moves agents between Gemini accounts. Google can suspend accounts that a tool switches automatically. Each Gemini agent stays on the account that you pick for it. A Gemini pool that you turned on before does nothing now, and you can turn it off.
