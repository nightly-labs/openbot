### Fixed

- The account service no longer loses a host truth sync when the platform stops slow background work. A sync round now has a time limit and sends its hosts to the retry outbox when it runs past the limit.
