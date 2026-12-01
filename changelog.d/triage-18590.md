### Fixed

- When a model refuses a chat for too many images after the agent did some work, the agent now continues the request in the new session one time, with the steps that are done. Before, the request failed, and an agent that sent it was told that the user must fix the cause.
