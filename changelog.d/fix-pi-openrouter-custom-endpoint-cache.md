### Fixed

- OpenRouter agents now send prompt cache markers for Alibaba Qwen models and DeepSeek V3.2, send prompt cache keys for OpenAI models, and keep Anthropic prompt caching active on custom and regional OpenRouter endpoints. Before, those models and custom OpenRouter endpoints sent turns without those cache fields.
