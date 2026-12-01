### Fixed

- A Claude agent turn that stops in a tool no longer stays open for hours. When an OpenBot tool gets no answer for 60 minutes, OpenBot stops that tool call and tells Claude that it failed, so Claude can continue the task in the same turn. When Claude then sends nothing, or a tool only sends "still running" signals for 60 minutes, OpenBot ends the turn and tells the user that Claude stopped responding. Later routine runs and incoming messages then start again. A turn that waits for the user, for example for an approval or an answer, stays open as before.
