### Fixed

- Gemini (Antigravity) mid-turn `429 RESOURCE_EXHAUSTED` errors that say the model's quota is exhausted are now classified as a usage limit instead of a rate limit, so automatic backup models hold the exhausted model until its reset delay and Ask mode can continue interrupted work on a backup.
