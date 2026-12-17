### Fixed

- Group chats with a long history no longer freeze the window for seconds when an agent starts a turn. Before, OpenBot read the full history of the channel at each turn start to find which turns had an answer. On a 40,000-message channel, a turn start now takes about 11 ms instead of about 900 ms, and on larger databases the stalls were 4 to 59 seconds.
