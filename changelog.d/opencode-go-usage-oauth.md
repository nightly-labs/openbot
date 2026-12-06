### Fixed

- OpenCode Go usage reads OAuth access tokens from `opencode.db` and `auth.json` and sends a `User-Agent` header so usage requests are not blocked with HTTP 403.
