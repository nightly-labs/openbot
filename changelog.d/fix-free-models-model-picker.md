### Fixed

- Show free models in the model picker again. Models whose ID ends in `:free`, such as the free
  models of a custom ACP agent, were folded into the older-models section even when the catalog
  lists them, because the catalog match rewrote their `:free` suffix into a path segment.
