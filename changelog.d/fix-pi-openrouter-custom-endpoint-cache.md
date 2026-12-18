### Fixed

- OpenRouter agents now send prompt cache markers for models that bill explicit cache writes, send prompt cache keys for OpenAI models, and keep Anthropic prompt caching active on custom and regional OpenRouter endpoints. Before, those models and custom OpenRouter endpoints sent turns without those cache fields.
