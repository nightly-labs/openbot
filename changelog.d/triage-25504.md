### Fixed

- A quiet Grok routine run with nothing to report now ends as soon as Grok starts to retry an empty model reply. Before, the thought panel showed "The Grok server is busy or has an error. Retry n of 15." for up to 2 minutes, and each retry was another model call. When Grok retries an empty reply in another turn, the status now says that the model sent an empty reply. On a joined server, the server must also be on this version.
