# Catalog cache and site upload reads

Two mode vars of the account Worker decrease D1 reads. Production uses `on` for both from
2026-12-06, and preview and the test environment use `off`. With `off`, the queries are the same as
before.

E2E: `bun run test:catalog-site-reads` (`apps/auth-api/scripts/catalog-site-reads-e2e.ts`). It runs
the local Worker with a counted D1 and writes `.openbot-build/catalog-site-reads/report.json`.

## Catalog cache (`CATALOG_CACHE`)

`CATALOG_CACHE` `on` puts a cache of the Workers Cache API (`marketplace-catalog`) in front of the
public reads of the skill and agent catalog. An entry lives 60 s. The cache uses the same helper as
the [local answer cache](host-truth-shadow.md#local-answer-cache) (`truth-local-cache.ts`).

Code: `apps/auth-api/src/server/marketplace-cache.ts`, `skill-marketplace.ts` and
`agent-marketplace.ts`.

| Key | Read |
| --- | --- |
| `skills:answer:list:<filters>` | `SkillMarketplace.list` |
| `skills:answer:page:<slug>` | `SkillMarketplace.pageBySlug` |
| `skills:answer:summaries:<skillIds>` | `SkillMarketplace.summariesByIds` |
| `agents:answer:list:<filters>` | `AgentMarketplace.list` |
| `agents:answer:get:<agentId>` | `AgentMarketplace.get` |
| `agents:answer:listing:<agentId>` | `AgentMarketplace.getListing` |

The key is a SHA-256 hash. A list key holds the query, category, featured and verified filters, sort,
cursor and limit. The cache keeps only public answers. The reads for the signed-in user
(`mine`, `listMine`, `pending`, `listPending`), the icon, card, avatar and content reads, and the
install count writes do not use it.

`SkillMarketplace.get` and `getBySlug` do not use the cache. The desktop installs a skill with the
`bundleSha256` of the detail and the bundle of the content route, which reads D1. A detail that is
60 s old in another location after a version approval gives the old hash with the new bundle, and
the install fails with `error.skill.bundleMismatch`.

### Purge rules

- Each catalog write of this Worker purges its catalog (`skills:write` or `agents:write`), also
  when the write fails: submit, review, feature, verify, card, and creator avatar. Each cached
  answer of that catalog checks this key.
- A purge writes a purge mark that blocks each answer whose read started before the write or in
  the 30 s after it, and that stays for 30 s plus one TTL. A public catalog read has no bookmark and
  can go to a D1 replica that does not have the write yet. The 30 s margin keeps such an old answer
  out of the cache. A read in the margin asks D1 and is not stored. It is not confirmed that D1
  replica lag always stays below 30 s.
- A skill write does not purge the agent catalog, and an agent write does not purge the skill
  catalog.
- The Cache API is local to one location. Other locations keep the old entry until its TTL ends.
- A Cache API failure is a miss. The read then asks D1, as with `off`.

### Worst stale time

- In the location of the write: the replica lag, as with `off`, while the lag stays below 30 s.
- In other locations: 60 s.
- These changes do not purge, so they can be 60 s old in all locations: the install count, the
  name and avatar of the creator when the user changes them in the account, and the rows that a
  database cascade removes when an account is deleted.
- The public catalog routes already send `Cache-Control: public, max-age=60,
  stale-while-revalidate=300` (`publicMarketplaceJson`), so a browser can keep an answer longer.
  That is not new.

The catalog is public data. A removed or rejected skill or agent can stay in a list of another
location for at most 60 s. The install and content routes read D1 and are not cached.

## Site upload reads (`SITE_UPLOAD_BATCH_READS`)

`SITE_UPLOAD_BATCH_READS` `on` changes the D1 queries of `HostedSiteService.uploadFile` (PUT
`/v1/sites/uploads/<uploadId>/file`). It uses no cache, so no answer can be stale.

| Step | `off` | `on` |
| --- | --- | --- |
| Read the upload | `SELECT * FROM site_deployments` | one read: the upload row with a `LEFT JOIN` of its `site_upload_files` row |
| Read the file row | `SELECT size, mime_type FROM site_upload_files` | (in the read above) |
| Claim | conditional `UPDATE site_deployments` | the same |
| Check the upload again after the R2 write | `SELECT * FROM site_deployments` | (in the insert below) |
| Record the file | `INSERT ... ON CONFLICT DO UPDATE` | `INSERT ... SELECT ... WHERE EXISTS` (the upload is the user's, `uploading` and not expired) `ON CONFLICT DO UPDATE` |
| Release the claim | `UPDATE site_deployments` | the same |

A new file makes 1 read and 3 writes in place of 3 reads and 3 writes. A file that is already
uploaded makes 1 read in place of 2.

The access checks stay per request:

- The route checks the session of the user on each request (`requestUser`).
- The read, the claim and the insert check the upload row on each request. An upload that ends or is
  removed between two files stops the next request (`upload_expired` or `upload_not_found`).
- When the upload ends after the claim, the conditional insert changes no row. Then the old path
  runs: it reads the upload again, deletes the R2 object when the upload is not activating or
  active, and returns `upload_expired`.

## Rollback

Set `CATALOG_CACHE` or `SITE_UPLOAD_BATCH_READS` to `off` in `apps/auth-api/wrangler.jsonc` and
deploy. Old catalog entries end within 60 s. The upload mode has no state.

## Other finding

The D1 query `SELECT 1 FROM hosted_sites WHERE user_id = ? AND status = 'active' AND expires_at > ?
AND server_id IS NULL LIMIT 1` is in `adoptUnlinkedHostedSites`
(`apps/auth-api/src/server/hosted-site-server.ts`). Only the host register request
(POST `/v2/remote/hosts/register`) runs it, not the upload path. It already uses the replica
session.
