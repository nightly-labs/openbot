### Fixed

- An OpenRouter agent could stop with a credit error, or move to a backup model, while the account still had credit. OpenBot asks OpenRouter to hold credit for a long answer, and OpenRouter refused when the balance or the key limit was below that amount. OpenBot now sends the request again with the answer length that OpenRouter says it can pay for. When the agent runs on a server, the server must also be on the new version.
