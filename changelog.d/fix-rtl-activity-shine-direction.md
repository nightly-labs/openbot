### Fixed

- Fix RTL "thinking/working" shine text duplication in Arabic. The shimmer overlay on agent activity labels was drawn twice in RTL because the shine layer used physical `left`/`margin-left` positioning and left-to-right keyframes. The shine now uses logical properties and a direction variable, so the sweep runs right-to-left with no duplicated text.
