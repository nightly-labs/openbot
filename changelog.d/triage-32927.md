### Fixed

- When a model service refuses a request from an OpenRouter agent or another agent with an API key, the chat now says "The model service refused the request. Select a different model, or check your access to this model at the service." Before, the chat showed the raw provider error, such as "400 Provider returned error" with its JSON details.
