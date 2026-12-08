### Fixed

- Workflow model steps and AI conditions no longer offer Muse models, and a step with no model no
  longer picks Muse when Muse is your preferred provider. Muse cannot run these steps. Before, the
  step failed each time with "The model could not answer. Run the step again." A saved step that
  still uses Muse now says to choose a model from a different provider.
