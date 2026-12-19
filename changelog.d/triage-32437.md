### Fixed

- Sites: when an update of a published site stopped before it was complete, the agent could not replace the site for 15 minutes and got "This site operation is already in progress." each time. Now the next try works after about 90 seconds, with no app update.
