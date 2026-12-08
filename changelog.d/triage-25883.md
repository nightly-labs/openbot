### Fixed

- A Slack mention of OpenBot now reaches the Slack Orchestrator also when Slack writes it with the app's bot ID. This happens when a person selects the OpenBot app entry in the "@" list, mostly in the Slack phone app. Before, the message got no :eyes: reaction and no reply, and the channel history showed a raw ID such as "@B0…". A sleeping hosted server now also wakes for such a mention when Signal runs this release.
