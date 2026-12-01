### Fixed

- The app no longer stops for seconds when an agent starts a turn in a channel with a long history. Before, OpenBot read and checked every message of the channel to build each turn, although the channel summary already covered almost all of them. Now it reads only the messages after the summary and looks up the few older messages it needs one by one.
