### Added

- Pi-route agents on local models get a native `update_plan` checklist tool, matching the one the Codex route already has. Before, the Pi route registered no planning tool, so a model like Qwen could only keep a checklist through an ad-hoc extension. The new tool validates the list, saves it into the session so progress stays auditable, and returns the formatted checklist to the model.