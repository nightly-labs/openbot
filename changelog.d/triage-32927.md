### Fixed

- When a model service refuses a request from an agent on OpenRouter, on another service with an API key, or on Pi, the chat now says "The model service refused the request. Select a different model, or check your access to this model at the service." Before, the chat showed the raw provider error, such as "400 Provider returned error" with its JSON details.
