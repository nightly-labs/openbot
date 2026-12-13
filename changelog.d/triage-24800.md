### Fixed

- OpenBot no longer updates or checks a provider program in the background when no agent uses that provider. Before, on Windows with Smart App Control on, OpenBot updated Pi when no agent used Pi, DeepSeek, OpenRouter or Inception, and Windows showed "Part of this app has been blocked" with a "Pi update failed" message. A provider program now updates when an agent, or a backup model of an agent, starts to use it.
