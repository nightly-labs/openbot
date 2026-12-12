# Export skills from SkillMD

SkillMD has a public, unauthenticated read API. It returns the full bundle of each skill.

| Use | Endpoint |
| --- | --- |
| List | `GET https://api.skillmd.com/v1/skills?limit=100&offset=0` |
| Detail and safety verdict | `GET https://api.skillmd.com/v1/skills/<owner>/<name>` |
| Raw `SKILL.md` | `GET https://api.skillmd.com/api/skills/<owner>/<name>/raw` |
| Full bundle (zip) | `GET https://api.skillmd.com/api/skills/<owner>/<name>/bundle` |

The list endpoint has no verified filter. Each item has a `verified` field. The list accepts an
offset up to 1000. The detail is rate limited; the exporter retries a 429 with `Retry-After`.

`scripts/export-skillmd-skills.ts` reads the list, keeps only `verified` skills, and keeps only
licenses in the allowlist (Apache-2.0, MIT, BSD-2/3-Clause, MPL-2.0, CC0-1.0, Unlicense). It
downloads each bundle, removes the top-level folder so `SKILL.md` sits at the root, and writes:

- `marketplace/production-catalog/skillmd.json`: the manifest, one entry per skill. Commit it.
- `.openbot-build/skillmd-bundles/`: the bundles. Do not commit them.

The manifest and the bundles feed the existing production catalog:

```
bun run marketplace:skillmd:export --limit=100
bun run marketplace:build
bun run marketplace:publish:local
```

`marketplace:build` reads `skillmd.json` and the bundles from `SKILLMD_BUNDLES` or
`.openbot-build/skillmd-bundles`. It marks up to 100 skills as recommended by category.
`marketplace:publish:local` writes the local D1 and R2. Production needs an explicit approval and
`SKILLS_ADMIN_TOKEN`:

```
bun run marketplace:publish:production -- --apply --confirm-production
```

A SkillMD audit is a static safety review, not a guarantee. The manifest records the source
repository and commit, and the UI shows the source and license.
