### Fixed

- On a Mac, OpenBot now watches the memory of the computer. Before, agents could start dev servers, browsers and subagents until the Mac ran out of memory and froze. Now, when macOS reports low memory, new agent messages wait in the queue with a message that tells you what happens, and OpenBot closes agent work that has been quiet for 30 minutes and idle browser tabs. The waiting messages start when memory is free again.
