### Fixed

- A chat that holds a very long thinking step with many tags, such as a broken tool call that the model repeated thousands of times, now opens. Before, the window stopped and opened the same chat again at each start. A thinking step longer than 8,192 characters now shows its first 8,192 characters and ends with "…".
