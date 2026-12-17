### Fixed

- The agent dock and the Dynamic Island no longer use CPU without end when a tiling window manager, such as AeroSpace on macOS, hides them on another workspace. Before, the window manager moved them away and OpenBot moved them back many times each second, so the computer did not become idle and the battery drained faster. Now OpenBot stops after a few tries, and the window manager can hide them on the other workspaces.
