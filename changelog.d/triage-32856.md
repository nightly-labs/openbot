### Fixed

- Claude agents on the default Claude account go back to your Claude plan when you sign in to Claude again. Before, after the plan sign-in had stopped, agents kept billing your saved Anthropic API key until OpenBot restarted, and could fail with "The credit balance of the Anthropic API key is too low". An agent that is busy finishes its current work first.
