# OpenBot Auth API

This TanStack Start and Solid 2 package is the central OpenBot account API. It
runs on Cloudflare Workers, stores account and authentication records in D1,
and stores account avatars in R2. Users sign in with an eight-character
one-time email code. D1 stores hashes instead of plaintext codes, session tokens,
and team authentication tickets.

## Local development

`.env.dev` is the committed encrypted development file. Local identity keys and saved overrides
stay in ignored `.openbot/dev-state.json`. A checkout without a development key starts with stable
generated local defaults. Existing state files remain valid.

The update resets values that exist only in the old generated `.env.dev`; it does not import them.
Local identity and custom settings already saved in `.openbot/dev-state.json` stay unchanged.
Set new manual overrides in the shell. The load order is shell values, saved local overrides,
decrypted development settings, then generated defaults. An explicit empty value is an override.
Shared settings do not replace the local ticket keys, auth webhook secret, report hash secret, or
skills admin token. Shell values and saved overrides can replace these local values.

The encrypted `.env.dev` holds the Stripe sandbox keys, the development `BOAT_API_KEY`, and the webhook secrets of the `test`
Worker. The boat key creates real VMs, but only when the Worker also has
`HOSTED_SERVER_TEMPLATE`. `wrangler.jsonc` sets
`HOSTED_SERVERS_ENABLED` to `true` and `HOSTED_SERVERS_ALLOWED_USER_IDS` to `*`, so a local Worker
with a template lets each local account create one. Set `HOSTED_SERVERS_ALLOWED_USER_IDS` in the
shell to limit access. A VM cannot reach a local Worker, so use `bun run dev --hosting=test` for a real server (see
[Real servers from a development build](../../docs/hosted-servers.md#real-servers-from-a-development-build)).
Set `DOTENV_PRIVATE_KEY_DEV` in your shell profile to load the shared values in every worktree.
Without this key, the Worker starts with generated local defaults and no Stripe or boat keys. Shell
values override shared values. Development commands do not read the root `.env.keys`; production
commands continue to use that file.

### Stripe sandbox

`bun run api:stripe:bootstrap` creates the six plan Prices (lookup keys `openbot_{plan}_{month|year}`),
the twelve storage add-on Prices (`openbot_storage_{plan}_{1|2}_{month|year}`, one Product for each
plan), the license Prices, the Polish VAT Tax Rate and the Customer Portal settings in the Stripe account of
`STRIPE_SECRET_KEY`.
It is safe to run again: a changed amount makes a new Price and moves the lookup key to it. The Portal
has no plan change (`subscription_update` is off); it cancels plans and updates payment methods.
`POST /v1/me/billing/storage` (and `/api/browser/v1/me/billing/storage`) with
`{subscriptionId, tier}` buys a storage tier for a server on a VPS of the operator. See
[Hosted servers](../../docs/hosted-servers.md#storage-tiers).
The bootstrap also creates the `openbot_credits` Product and one Price for each credit amount
(`openbot_credits_<n>`). `GET /v1/me/credits` returns the balance of the account and of its servers,
`POST /v1/me/credits/checkout` with `{credits, currency, serverId?}` opens a Checkout, and
`POST /v1/me/credits/transfer` with `{serverId, direction, credits}` moves credits between the account
and a server that it owns. `POST /v1/me/credits/redeem` with `{code, serverId?}` redeems a credit code
for the account or for a server that the account is a member of. The web client uses the same routes
under `/api/browser`. `bun run test:credits` checks them.

Make credit codes with `bun apps/auth-api/scripts/credit-codes.ts`:

```sh
bun apps/auth-api/scripts/credit-codes.ts create --credits 500 --count 200 --expires 2027-03-31 --campaign launch-week --note "Launch" --out ~/launch-codes.csv --production --confirm-production --apply
bun apps/auth-api/scripts/credit-codes.ts list --campaign launch-week --production
bun apps/auth-api/scripts/credit-codes.ts disable <code id> --production --confirm-production --apply
```

A code has 16 random characters from a 32-character alphabet (80 bits), for example
`7KQ2-M9XD-4TPA-HW3C`. The script shows each code one time. D1 keeps only the SHA-256 hash of the
code, so nobody can read a code back from the database. `--max-redemptions <m>` lets up to `<m>`
accounts redeem the same code, one time each (default 1). The credits are free credits that end
`--grant-days` days after the redemption (default 365). An account can redeem each code one time and
any number of different codes. `--count` makes up to 1000 codes in one run. `--campaign` (lower-case
letters, digits and dashes) groups codes in `list` and in the OpenPanel Credits dashboard. `--out`
writes the codes to a new CSV file with mode 0600 instead of the terminal. `disable` stops a code;
credits that accounts already redeemed stay.

Redemptions have hourly limits (`CREDIT_CODE_LIMITS` in `src/server/credit-codes.ts`): 30 tries and 10
wrong codes for each account, 120 tries and 30 wrong codes for each network address (IPv6 to its /64),
and 20 redemptions of one code from one network. Only a code that does not exist or is disabled is a
wrong code; a used, expired or already redeemed code counts only as a try. A try over a limit gets
`429 credit_code_attempts`.
D1 keeps only SHA-256 hashes of the counted keys in `credit_code_limits`, and the retention job deletes
old hours.
Without `--apply` the script makes no change. `--local` (the default) and `--test` work the same way.

Each account gets 10 welcome credits once, with no end date. They pay only for the models that the
media gateway gives a welcome route. The Worker reaches the media generation processor only through
the private Worker `openbot-media-gateway` (service binding `MEDIA_GATEWAY`, production only). D1 keeps
the models, prices, holds and ledger; the gateway keeps the adapters, routes and keys. Its source is
in the private repository [`openbot-hub/openbot-media-gateway`](https://github.com/openbot-hub/openbot-media-gateway):
change processors, routes and welcome routes there, then deploy that Worker. Without the
binding, as in local development, every credits model is unavailable. `bun run test:credit-media`
checks the service against a fake gateway.

Each request uses one balance. The service tries the server balance first. If it is too low,
a model with a welcome route can use the owner's welcome credits. The host does not send the
member who asked, so each active member can use these credits.

For media and Google Apps, the server can also use the original owner's paid credits if the owner
has only one active membership and is the only active member of that server. A server that changed
owners cannot use paid personal credits. The service checks the host database before each new hold. It never uses the cached server list to approve a payment.
An owner charge keeps the server ID in `credit_holds.via_server_id`. Retries use the original
hold. No transfer occurs.

The optional Worker variable `VIES_REQUESTER_VAT_ID` is the seller's EU VAT ID (for example
`PL1234567890`). With it, the EU VIES check of a buyer's VAT ID returns a consultation number, which the
Stripe customer keeps as proof of the check. Without it, the check works and has no number.
When VIES does not answer, the buyer gets reverse charge at once, the ID stays pending
(`openbot_vat_pending`), and the operators get an alert. The Worker adds the ID to the Stripe customer
again, so that Stripe checks it again. Each Checkout checks a pending ID in VIES again for at most 5
seconds, and the `customer.tax_id.updated` webhook applies Stripe's own VIES check when it finishes. When
one of them confirms the ID, the pending mark goes. When one of them says the ID is not valid, the Worker
removes the ID, the customer and its open subscriptions go back to Polish VAT, and the operators get an
alert. An ID that VIES calls not valid at the save is refused.
A buyer with a VAT ID also gives the company name and address in the billing form. The Worker saves them
on the Stripe customer with `openbot_business_saved=true`. When the customer has this mark, a VAT ID of
its country, a name and a full address, Checkout
does not ask for the address (`billing_address_collection=auto`, no `customer_update`), so the buyer
cannot change the country there. The page has `openbot_address_locked=true`, and the country check of a
paid Checkout page skips it. An old app that sends no address gets the address fields in Checkout as before.
`bun scripts/stripe-vat-migrate.ts` moves the subscriptions that used Stripe Tax to the Tax Rate; it is
a dry run unless you give `--apply`.
The Worker variable `BILLING_COUNTRY_REQUIRED=true` refuses a Checkout of an account with no billing
country (409 `billing_country_required`). `wrangler.jsonc` sets it, so production and local development
refuse. With `false`, such an account gets a Stripe Tax Checkout, so that a desktop app older than 0.72.0
can still buy. Set `BILLING_COUNTRY_REQUIRED=false` in the shell to try that path locally.

For a local Worker, forward the webhooks and set the secret that `stripe listen` prints in your
shell as `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to http://127.0.0.1:3100/v1/stripe/webhook
```

For the `test` Worker, `bun run hosting:setup --target=test` makes or updates its Stripe and boat
webhooks and writes their signing secrets to `.env.dev`. Run it with `DOTENV_PRIVATE_KEY_DEV`
set in the shell. Then run `bun run api:deploy:test`. It
also sets the allow list from `HOSTED_SERVERS_TEST_ALLOW_LIST` and the developer key
`HOSTED_SERVERS_DEVELOPER_KEY` from `.env.dev`.

`scripts/stripe-flows-e2e.ts` checks the plan flows against the sandbox and a local Worker: renewal,
failed renewal, cancel at the period end, plan change, self-serve plan change (`plan-change-self-serve`), renew, delete, another account's server, a
deleted customer, a refund, a dispute, the welcome email of a first plan, and the storage tiers
(`storage-tier`, which needs the storage Prices of the bootstrap). The `license-*`
scenarios check the license: buy, Checkout, one open Checkout page, change users, the user count,
renewal, failed renewal, currency, isolation from the server plans, and the user limit at a join. The `credits`
scenario buys the smallest credit pack and checks the invoice: Polish VAT for PL and DE, the OSS amount for DE, and no VAT
for US. Each scenario uses a Stripe
test clock and deletes it at the end. Start the Worker
with `HOSTED_SERVERS_ENABLED=true`, `HOSTED_SERVERS_ALLOWED_USER_IDS` set to the output of
`bun scripts/stripe-flows-e2e.ts --print-user-ids`, `HOSTED_SERVER_TEMPLATE=e2e-template`, and
`BOAT_API_KEY=e2e-invalid-key`, and forward the webhooks to it. Without a template, hosting is off and
each server scenario fails with `hosting_unavailable`. A value in the shell overrides `.env.dev`; without the fake key, each paid
scenario creates a real boat VM. Then, from the
repository root:

```bash
bun scripts/stripe-flows-e2e.ts --api http://127.0.0.1:<port> [scenario ...]
```

The `promotion-link` scenario makes a coupon with two promotion codes in the sandbox and checks the
Checkout pages of a discount link (`?promo=CODE`): an active code is applied, and a code that does not
fit the order or does not exist gives the code field. A copy of the Brazil partner code (BRL server plans only)
gives a discount on a BRL server page and the code field on a EUR server page and a license page. It deletes the
coupons and turns off the codes at the end.

The `invite` scenario checks the invite rewards: a referred friend gets the first-payment coupon only on the
first purchase, the coupon goes after the first paid invoice, a yearly payment gives 12 credit parts 30 days
apart, the cron (`/cdn-cgi/handler/scheduled`) sends the due parts, and a refund takes the newest unsent parts
first and then the sent credit. The scenario moves `ready_at` in D1, because the parts use the Worker clock,
not the Stripe test clock.

The `portal` scenario prints a Customer Portal cancel page and waits until you use it. Then it checks
that the plan change flow of an old app opens the Portal home, and that the Portal has no plan change. The report goes to `.openbot-build/stripe-flows-e2e.json`.

The `boat` scenario runs only when you name it. It pays for a server, waits until OpenBot in the VM
signs in and publishes the host, restarts the service to check the stored session, and deletes the
server. It needs the real `BOAT_API_KEY`, a template from `bun run hosting:template` whose
`--auth-api-url` reaches your Worker (for example a `cloudflared tunnel --url` to its port), and
`HOSTED_SERVER_TEMPLATE` set to that template. Start the Worker with
`__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.trycloudflare.com`, or Vite refuses the tunnel host. A boat
trial account allows only `small` and `default`, so use a Starter or Standard plan there.

`bun run api:deploy:test` loads the `.env.dev` values before `.env.production`. Shell
values still win, so the test Worker gets the sandbox keys and never live keys.

`.env.production` is the encrypted production file, and its private key stays in the ignored root
`.env.keys`. Production commands decrypt it only in process memory. Development commands use the
shell key described above and never read the root key file. New worktrees do not copy root
`.env.keys`; run production commands from a checkout that has the existing production key file.

```bash
bun run api:migrate:local
bun run dev:api
```

The local address is `http://127.0.0.1:3100`. The explicit development flag
returns the sign-in code in the API response. It never writes the code to logs.

Update and validate the encrypted production file with these commands:

```bash
printf '%s' '<APP_PASSWORD>' | bun run env:set:smtp
bun run env:validate:prod
```

Commit the encrypted `.env.production` and `.env.dev` files. Never commit `.env.keys` or local
state from `.openbot/`.

## Article artwork

The `/news` and `/guides` cards and social images come from a WebGL shader. A
Worker has no WebGL and a CI runner has no GPU, so the images are drawn on a
developer's machine and committed in `content-art/`. After you add an article or
change a title, run this and commit the folder:

```bash
bun run api:images
```

It draws only the images whose inputs changed and deletes images that no
article uses. `content-art/manifest.json` records a hash of the inputs of each
image. The build compares those hashes with the articles and fails when an image
is missing, out of date, or belongs to no article.

## Static social cards

Some pages use a card that a designer made in Figma and exported as a PNG. The files are in
`public/social/` and `src/lib/social-cards.ts` says which page uses which file.

| Page | File |
| --- | --- |
| `/news/<slug>`, `/providers/<slug>` | `social/news/<slug>.png`, `social/providers/<slug>.png` (1200×630) |
| `/cla` | `social/cla.png` (1600×900) |
| `/credits` | `social/credits.png` (1600×900) |
| An agent page with no card of its own | `social/marketplace-agent.png` (1600×900) |
| A skill page with no card of its own | `social/marketplace-skill.png` (1600×900) |
| `/plugins/<slug>` with an official logo | `social/plugins/<slug>.png` (1200×630) |
| Any other `/plugins/<slug>` | `social/plugins/marketplace-bg-NN.png` (1200×630) |

An article of `news` or `providers` that has no file in `ARTICLE_SOCIAL_CARDS` keeps its drawn card
from `content-art/`. To add a plugin logo card, add the PNG and the slug in
`PLUGIN_LOGO_CARD_SLUGS`. A plugin with no logo card gets card `hash(slug) % 40 + 1`, where the hash
is 32-bit FNV-1a, so a plugin always has the same card. The share card of a published agent is not
here: the desktop app draws it (see [Agent templates](../../docs/architecture/agents.md#agent-templates)).

`bun apps/auth-api/scripts/site-social-cards-e2e.ts` checks that each page head points at a file
that exists, with the size and the type that the head states.

## Home page beam

The home page beam is a SolidJS port of
[LaserFlow from React Bits](https://reactbits.dev/animations/laser-flow). Its license lets the
website use it, but does not let this public repository contain it. The port is in the private
`openbot-hub/openbot-laser-flow` repository. Git ignores its path here, and a checkout without it
builds a home page with no beam. To see the beam locally, clone it into that path:

```bash
git clone git@github.com:openbot-hub/openbot-laser-flow.git apps/auth-api/src/vendor/laser-flow
```

CI checks it out with the read-only deploy key in the `LASER_FLOW_DEPLOY_KEY` secret. Pull request
previews from forks have no beam. A production deploy, from CI or from `bun run deploy`, stops
before any change when the port is missing. Never copy the file into this repository.

## Email delivery

Production sends email in this order:

1. Amazon SES SMTP (`email-smtp.us-east-1.amazonaws.com`) is the primary delivery method. The
   `openbot.run` identity is verified in SES in `us-east-1`. The user name is the access key ID of
   the IAM user that can only send as that identity, and the password is the SES SMTP password
   made from its secret key. The quota is 50,000 messages a day and 14 a second. SES replaced Resend
   SMTP on 2026-12-11, and Resend replaced Private Email SMTP on 2026-12-08.
2. The Private Email backup mailboxes (`mail.privateemail.com`) send after any SES refusal that
   another sender would not also get.
3. Cloudflare Email Service (`EMAIL_FALLBACK`) sends when all SMTP mailboxes refuse.

`EMAIL_SMTP_HOST` names the primary host and, after a comma, the host of the backup mailboxes
(`email-smtp.us-east-1.amazonaws.com,mail.privateemail.com`). With one host, the backup mailboxes
use the primary host, as the preview and test Workers do. The SMTP user name does not have to be an
email address.

Local development sends no email at all. Generated local defaults blank all five SMTP
variables, which is what turns delivery off - `wrangler.jsonc` sets four of them
in the top-level `vars` that local `vite dev` reads, and four out of five is the
partial configuration `readSmtpConfig` rejects. The team-invitation endpoint then
answers `503 email_delivery_not_configured`; login never reaches SMTP at all,
because `AUTH_EXPOSE_DEVELOPMENT_CODE` returns its code in the API response. To
exercise real delivery locally, put a full set in the ignored `.dev.vars` file:

```dotenv
EMAIL_SMTP_HOST=email-smtp.us-east-1.amazonaws.com
EMAIL_SMTP_PORT=465
EMAIL_SMTP_USERNAME=<SES_ACCESS_KEY_ID>
EMAIL_SMTP_PASSWORD=<SES_SMTP_PASSWORD>
EMAIL_FROM=no_reply@openbot.run
EMAIL_REPLY_TO=hello@openbot.run
EMAIL_LICENSE_REPLY_TO=licenses@openbot.run
```

Sign-in codes, invitations, welcome emails and custom server notices go from `EMAIL_FROM`, the `no_reply@openbot.run`
mailbox, with `EMAIL_REPLY_TO` in `Reply-To`, so a reply goes to the team's inbox. An empty
`EMAIL_REPLY_TO` uses `EMAIL_FROM` and adds no `Reply-To`. `EMAIL_SMTP_PASSWORD` is the password of
the `EMAIL_SMTP_USERNAME` account (the SES SMTP password). The CI deploy reads it from the `EMAIL_SMTP_PASSWORD` secret of the
`cloudflare-production` GitHub Environment, not from `.env.production`: when the mailbox changes,
change both, at the time of the merge.

The first successful claim for a paid custom server queues a notice in
`custom_server_ready_emails`. Each minute the Worker checks that the owner can access the
registered server before it sends the notice. The table stores the server ID, owner ID, times,
number of attempts and status. An `accepted` status means the mail service accepted the message.
An `unknown` status means the service might have accepted it. Do not retry an uncertain send.
If the Worker cannot check the suppression list, it leaves the notice pending until the next check.

License emails (the first payment, a failed renewal payment, and the end of a license) go from
`EMAIL_LICENSE_FROM`. The SMTP account must be allowed to send as that address: on Private Email,
make it an alias of the `EMAIL_SMTP_USERNAME` mailbox. An empty value uses `EMAIL_FROM`, as production
does. A reply goes to `EMAIL_LICENSE_REPLY_TO` (`licenses@openbot.run` in production), or to the
license sender when it is empty.

When SES refuses a message (a sender limit, a refused sign-in, or a refusal of the sender or the
message), the email goes again from the backup mailbox `EMAIL_SMTP_OVERFLOW_2_USERNAME`
(`signin@openbot.run` in production), with that address as the sender. It does not go again after
`smtp_delivery_unknown`, an invalid input, or a refused recipient. Its password is the `EMAIL_SMTP_OVERFLOW_2_PASSWORD` secret, in the
same places as `EMAIL_SMTP_PASSWORD`; it is optional, and without it this mailbox is off.
When that mailbox also refuses (each Private Email mailbox sends 500 messages an hour), the email goes from the backup mailbox
`EMAIL_SMTP_OVERFLOW_3_USERNAME` (`sign@openbot.run` in production), with the
`EMAIL_SMTP_OVERFLOW_3_PASSWORD` secret, set in the same way. After that, the email goes from the backup mailbox
`EMAIL_SMTP_OVERFLOW_USERNAME` (`hello@openbot.run` in production), with the
`EMAIL_SMTP_OVERFLOW_PASSWORD` secret, set in the same way. When all mailboxes refuse, Cloudflare Email Service sends the email from
`EMAIL_FROM` (`EMAIL_FALLBACK`). Cloudflare also has a daily quota: past it, the binding refuses with
`E_DAILY_LIMIT_EXCEEDED`.

`bun run env:set:smtp` reads the SES SMTP password from standard input and encrypts it into
`.env.production` only.

### Bounces and spam reports

Resend sends `email.sent`, `email.bounced` and `email.complained` events to
`/v1/email/resend/webhook`. The route checks the Svix signature with the `RESEND_WEBHOOK_SECRET`
secret (`whsec_...`, from the webhook page in Resend) and refuses an event older than 5 minutes. It
stores each event ID once. Without the secret, the route refuses all events, and sign-in works as
before.

- A permanent bounce suppresses the address for 30 days. A spam report suppresses it with no end.
  `mail_suppressions` keeps an HMAC of the address (key from `SITE_REPORT_HASH_SECRET`), not the
  address.
- Sign-in and invitations refuse a suppressed address with `422 email_undeliverable`. Exception:
  for sign-in, an address that has an account and only a bounce gets 1 code in one UTC day, also on
  the day of the bounce, so the owner can sign in after a block by the receiving mail service. The
  count uses its own `mail_recipient_days` row (`<hash>.bounce-retry`). After that code, sign-in gets
  `429 rate_limited` until midnight UTC. A new bounce keeps the suppression. A mistyped
  domain gets `400 invalid_email` with a `suggestion`. An address gets at most 10 sign-in codes in
  one UTC day (`mail_recipient_days`). An address with no account gets 2 a day and 3 in 7 days.
- With `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` set, a refused code (`429`) also has
  `error.humanCheckToken`, a signed value that expires after 1 hour. The desktop app opens
  `/human-check#t=<token>` in its own window. The web client and the browser extension show
  `/human-check?embed=true#t=<token>` in a frame in the sign-in form; the frame page posts
  `{ type: "openbot-human-check", step, height }` to its parent. That page shows Cloudflare Turnstile and posts the answer to
  `POST /v1/auth/human-check`, which allows one more code (`mail_recipient_days.human_checks`, at
  most 3 a day). After a passed check, the clients ask for the code again. Without the secrets, the
  429 has no token. Local development uses the Turnstile
  test keys.
- The cron at minute 5 counts the events of the last 24 hours. With 50 sends or more, it posts to
  `HOSTED_POOL_ALERT_WEBHOOK_URL` at 2.4% bounces (near), 3% (warning) and 5% (critical), and at
  0.1% and 0.3% spam reports. It repeats a warning after 6 hours, and posts again when the rate goes
  below the warning level. It does not stop the sending.
- A D1 error in these checks lets the email go.

To add the webhook, create it in Resend with the three events, then set the secret with
`bunx wrangler secret put RESEND_WEBHOOK_SECRET` and encrypt it into `.env.production`. The CI
deploy keeps the current value when the GitHub secret is not set.

Amazon SES sends its events through the SNS topic in the `SES_EVENTS_TOPIC_ARN` var to
`/v1/email/ses/webhook`. The route uses the same suppression list and event count as Resend:

- It accepts only messages from that topic, with SNS signature version 2. It loads the signing
  certificate only from `https://sns.<topic region>.amazonaws.com/<name>.pem`, keeps the key in
  memory, and refuses a message older than 1 hour. It stores each SNS message ID once
  (`sns_<MessageId>`).
- A signed subscription confirmation opens the `SubscribeURL` only when it goes to the same SNS
  host and topic.
- `Send` counts as a send, a `Permanent` bounce suppresses the address for 30 days, and a
  `Complaint` suppresses it with no end. A transient bounce is not counted, because SES does not
  count it in its bounce rate. The route reads configuration set events (`eventType`) and identity
  notifications (`notificationType`).
- Without the var, the route refuses all messages with `503 webhook_unavailable`.

To connect SES in the region of the identity:

1. Make the SNS topic `openbot-ses-events` and set its `SignatureVersion` attribute to `2`.
2. Subscribe `https://openbot.run/v1/email/ses/webhook` to it over HTTPS with raw message delivery
   off. The deployed route confirms the subscription.
3. Make a configuration set with an SNS event destination for `SEND`, `BOUNCE` and `COMPLAINT` to
   that topic, and make it the default configuration set of the `openbot.run` identity.

Production does not open the SMTP socket itself. From some Cloudflare locations, such as FSD, a
socket to the mail host fails at once (#4578). The production Worker sends each email through the
`openbot-email-relay` Worker (`wrangler.email-relay.jsonc`) over the `EMAIL_RELAY` service binding.
Cloudflare places that Worker near the mail host. The relay has no route and keeps no secret: the
binding request carries the SMTP settings and the message. CI and `bun run api:deploy` deploy the
relay before the production Worker. When you change `EMAIL_SMTP_HOST` or `EMAIL_SMTP_PORT`, also
change `placement.host` in `wrangler.email-relay.jsonc`. The test Worker and local `vite dev` send
from their own socket. Workers Logs are off. To see where the relay runs, read the `colo` of its events in
`bunx wrangler tail openbot-email-relay`.

For a deployed Worker, `bun run api:deploy` decrypts `.env.production`. It sends
`EMAIL_SMTP_PASSWORD`, `SKILLS_ADMIN_TOKEN`, `REMOTE_TICKET_PRIVATE_JWK`,
`REMOTE_TICKET_PUBLIC_JWKS`, `REMOTE_AUTH_WEBHOOK_SECRET`, and `SITE_REPORT_HASH_SECRET` to
`wrangler secret put` through standard input, and `GITHUB_APP_PRIVATE_KEY` when it is set. It then
builds and deploys the Worker. Production deployment preserves `HOSTED_SERVER_TEMPLATE`; the
desktop release workflow owns that setting. Test deployment can still set its own template.

Production also requires `OPENPANEL_CLIENT_ID` and `OPENPANEL_CLIENT_SECRET` from an OpenPanel
write-only server client. Keep both in the encrypted `.env.production` for local deployment and in
the `cloudflare-production` GitHub Environment for CI. Both deployment paths check these values
before remote changes. Test deployments do not send account analytics.

`GITHUB_APP_PRIVATE_KEY` is the OpenBot GitHub App's private key as a PKCS #8 PEM. GitHub gives a
PKCS #1 key; convert it with `openssl pkcs8 -topk8 -nocrypt -in <key>.pem`. With the key, the
Worker gives the desktop installation tokens, so GitHub shows `openbotgit[bot]` as the author of an
agent's work. The key also lets `POST /v1/feedback` open an approved bug report or feature idea from the app as
an issue in `openbot-hub/openbot`, for any signed-in account, three times a minute (`FEEDBACK_RATE_LIMITER`) and 10 times a UTC day (`feedback_daily_counts` in D1). The Worker does not store or log the text. With `sameAs`, the report is a comment on that open app issue. Before the card, `POST /v1/feedback/similar` finds open app issues with a similar title, three times a minute for each account (the same limiter, with its own key); the title is in the body, so request logs do not keep it. Each report ends with a hidden owner mark
(`feedback-owner.ts`): a random value and an HMAC of it and the account ID, with a key that HKDF derives
from the app key. `POST /v1/feedback/withdraw` takes `{ number }` and, for the account whose mark ends
the text, deletes its comments on that issue or moves its issue to `FEEDBACK_WITHDRAWN_REPOSITORY`, a
private repository where the app has Issues write access. GitHub keeps every earlier version of an
edited text, so the route never edits. Without that variable, an issue answers 503
`feedback_withdraw_unavailable`; a comment can still go. A new app key makes the earlier marks invalid.
With no key, the route answers 503, the app gives the GitHub form link instead, and the desktop acts
as the signed-in user. In GitHub Actions the secret is
`OPENBOT_GITHUB_APP_PRIVATE_KEY`, because GitHub refuses secret names that start with `GITHUB_`.
Secrets are never passed as process arguments. The other values are Worker
variables. The SMTP connection uses TLS from the start and accepts only port 465.

GitHub Actions reads the remote-control secrets, `SKILLS_ADMIN_TOKEN`, `SITE_REPORT_HASH_SECRET`, and the optional
`SITE_OPERATIONS_ADMIN_TOKEN` and `SERVER_CLAIMS_ADMIN_TOKEN` from the `cloudflare-production` Environment. It includes
them in Wrangler's temporary runtime secrets file.

Cloudflare Access also protects the admin routes (`/v1/skills/admin/`, `/v1/marketplace/agents/admin/`,
`/v1/sites/admin/` and `/v2/admin/`). When the Worker variables `CF_ACCESS_TEAM_DOMAIN` (for example
`<team>.cloudflareaccess.com`) and `CF_ACCESS_ADMIN_AUD` (the AUD tag of the Access application) are
set, an admin request needs a valid `Cf-Access-Jwt-Assertion` as well as the admin token. With only
one of them set, every admin request is refused. They are not secrets: set them in `wrangler.jsonc`
`vars` only after the Access application exists. Development keeps them empty. The Access policy
allows only the operator emails, after an email code and a Cloudflare MFA step (TOTP, biometrics or a
security key). Use the independent MFA setting of Access for that step. Do not write a policy rule
that needs the `amr` claim: a sign-in with an email code has no such claim, so the rule refuses
everyone. No policy accepts a service token. Before a script calls an admin route of
`api.openbot.run`, sign in once with `cloudflared access login https://api.openbot.run/v2/admin/`.
The scripts then send the short-lived token of `cloudflared access token` in `cf-access-token`
(`scripts/cloudflare-access-headers.ts`), or the value of `CF_ACCESS_TOKEN` when it is set.

`COMPANY_SIGN_IN_SECRET` (at least 32 random bytes) turns on company sign-in (OpenID Connect and
SCIM). It encrypts each company's client secret in D1, so never change or lose it: with another
value, each company must enter its client secret again. Without it, company sign-in answers 503 and
everyone signs in with an email code. GitHub Actions reads it from the `cloudflare-production`
Environment; a local deployment reads it from the encrypted `.env.production`.

`HOSTED_ARCHIVE_KEY_SECRET` (32 random bytes in base64), `B2_WORKER_KEY_ID_EU` and
`B2_WORKER_APPLICATION_KEY_EU` are set together or not at all. They are for the archives of ended
pool servers ([plan 012](../../plans/012-pool-server-archive.md)). The first encrypts the `age` key
of each archive in `hosted_server_archives`; with another value, no archive can be restored. The B2
key reads the `openbot-pool-archive-eu` bucket and nothing else. The encrypted `.env.production` has
all three, and GitHub Actions reads them from the `cloudflare-production` Environment. When you
change one, change it in both places and deploy the Worker.
`BROWSER_EXTENSION_IDS` lists the ids of the published OpenBot browser extensions, separated by
commas (a Chrome id is 32 letters from `a` to `p`). Only they get a sign-in from the web app: the
extension opens `/app?extension=<id>&challenge=<c>&state=<s>` in its sign-in window, the person
allows it, `/api/browser/extension/code` gives a one-time code, and the extension spends it with its
verifier at `/v1/mobile-auth/company/exchange` (`platform: "unknown"`), as the phone does after a company sign-in. The extension first asks with no window (`&silent=1`,
`launchWebAuthFlow` not interactive): the web app gives the code at once when this account allowed this
extension in this browser before (`openbot.web.extension-allowed.v1` in local storage), and else answers
`login_required` or `consent_required`, and the extension opens the window. Without the variable, production gives no extension a
code; a development API (`AUTH_EXPOSE_DEVELOPMENT_CODE`) accepts any extension id, because an
unpacked extension gets its id from its folder. It is not a secret: set it in `wrangler.jsonc` `vars`
when the store gives the extension its id.

`GET /v1/browser-extension/x-rules?hash=<hex>` answers the CSS selectors that the extension uses on
X (`server/browser-extension-x-rules.ts`) as `{ hash, rules }`, with `rules: null` when the extension
already has that hash. When X changes its page, put new selectors in that file and deploy: extensions
take them within an hour, with no store review. It holds selectors only, never code.

`SERVER_CLAIMS_ADMIN_TOKEN` lets an operator sign a new server in for a user without an email code: see
[server claims](../../docs/self-hosted-server.md#sign-in-with-a-server-claim). Without it, the endpoint answers 401.
The encrypted `.env.production` has it, so `scripts/hosting/leaseweb-pool.ts custom` can sign a custom
server in for its owner. GitHub Actions reads it from the `cloudflare-production` Environment. When you
change it, change it in both places and deploy the Worker.

`STORE_REVIEW_EMAIL` and `STORE_REVIEW_CODE` give app store reviewers a sign-in that does not need an
inbox. A sign-in that starts with this one email sends no email, and its code is `STORE_REVIEW_CODE`
(8 characters from the sign-in code alphabet). The expiry, the 5 tries and the rate limits stay the
same, and every other email works as before. Set both or neither: a value that is not a valid email or
code turns the sign-in off. The account must be a member of the review server only, because each person
who has the code can sign in to it. Change the code after a review. The encrypted `.env.production`
has both values, and `scripts/deploy-auth-api.ts` puts them. The CI deploy keeps the values that the
Worker has.

Use `bun run api:deploy:test` for the isolated `openbot-auth-api-test` Worker
and the `openbot-auth-test` D1 database.

As a fallback, set `EMAIL_DELIVERY_WEBHOOK_URL` to an HTTPS endpoint. OpenBot
sends this JSON:

```json
{
  "email": "person@example.com",
  "code": "ABCD-EFGH",
  "expiresAt": 1787060000000
}
```

If `EMAIL_DELIVERY_WEBHOOK_SECRET` is set, the request includes a Bearer token.
Do not enable `AUTH_EXPOSE_DEVELOPMENT_CODE` in production.

When the provider itself refuses a message with a sender limit, the Worker
answers 429 `email_delivery_rate_limited` instead of 502, for a sign-in code and
for a team invitation. The message is never sent in that case, so the app can
ask again later. SES allows 50,000 messages a day and 14 a second, and Namecheap
Private Email allows 500 messages an hour for each backup mailbox.

Production has a fallback: the `EMAIL_FALLBACK` `send_email` binding of Cloudflare Email Service.
When no SMTP mailbox surely sent a message (a sender limit, a refusal of the sender or the message, or
a connection that stopped before `DATA`), the Worker sends the same message through Cloudflare. It
does not fall back after `smtp_delivery_unknown`, an invalid input or configuration, or a refused
recipient. The fallback uses only the time left in the 25-second delivery budget of a sign-in code,
and it does not start with less than 2 seconds left, as after three SMTP timeouts. When
Cloudflare also fails, the answer stays the SMTP failure, so a sender limit keeps its 429. Each
fallback sends an `email_fallback_sent` analytics event with `reason` `smtp_refused`.

A new sign-in code for an email that got a code less than 10 minutes before goes in the same order
as the first code: SES, then the Private Email backup mailboxes, then Cloudflare. Until 2026-12-11,
a new code went through Cloudflare first (`reason` `resend`). Before the first deploy with the binding,
onboard `openbot.run` in the Cloudflare dashboard under Email Sending, and keep
`allowed_sender_addresses` equal to `EMAIL_FROM` and `EMAIL_LICENSE_FROM`. The preview and test
Workers have no fallback.

The contact form on `/contact` posts to `/v1/contact`. The Worker sends each message to
`EMAIL_REPLY_TO` (or `EMAIL_FROM` when it is empty) through SMTP, with the visitor's address in `Reply-To`, and stores nothing.
The D1 counter of sign-in allows 3 messages for each IP address and 15 in total in each 15-minute
window, so the form cannot spend the quota that sign-in codes need. A Cloudflare rate-limit binding
counts in each location separately, so it cannot hold a total. Without SMTP the route answers 503
`email_delivery_not_configured`, and the form tells the visitor to write to `hello@openbot.run`.

## Community marketplace review

The production Worker uses the OpenBot GitHub App on the private repository
[`openbot-hub/openbot-marketplace`](https://github.com/openbot-hub/openbot-marketplace).
Give the app read and write access to contents and pull requests, and read access to Actions.
The account service excludes this repository from user tokens and webhook subscriptions.
Keep `COMMUNITY_MARKETPLACE_ENABLED` off in development and test deployments.
With no installation, submission returns `community_unavailable`. Existing listings stay readable.
Turning off the switch stops GitHub calls. The scheduled job still removes listings for closed accounts.
Local development uses the sign-in and marketplace tables in the main development database.
The deployment uses its configured D1 databases.

1. A signed-in author submits a definition to `POST /v1/marketplace/community`. The Worker opens
   a pull request from `submissions/<revision>` to `main` for `listings/<id>.json`.
   Keep the generated commit intact. Review it as untrusted data.
2. To return a submission, request changes and close the pull request without merging.
   Start the first line of the review with `OpenBot: ` to send that line to the author.
   The Worker accepts this message only from an organization member or owner.
3. To approve a submission, check the exact revision and merge it after
   `.github/workflows/review.yml` succeeds. The Worker checks the pull request, the workflow
   run and the file on `main` before publication. Direct file additions do not create listings.
4. To verify a published revision, add an empty file named `verified/<revision>` on `main`.
   Remove that file to revoke verification. Each update needs a new review and verification.
   Remove `listings/<id>.json` to take the listing off the marketplace.

An author can submit up to five items of each type and up to ten versions across all types in
24 hours. Corrections and updates count toward the daily limit. They use the existing item.

The scheduled Worker checks up to 20 pending submissions each minute. It also checks for
verification changes and removals, and retries pending updates to the agent and skill catalogs.
An identical new submission from the same account returns a conflict. For a retry, keep the same
request ID and content. For a correction or update, send the listing ID, the latest submitted
revision and a new request ID. The version must exceed the most recent published version.

An open pull request or a running validation stays in review. After a merge, the Worker allows
two minutes for the file and completed check to appear. A failed or mismatched check or file
then returns the submission for changes. If GitHub shows no run, the Worker waits up to one hour.
If GitHub is unavailable, the Worker checks again on its next scheduled run. An unrelated file
on the main branch cannot replace an approved listing or grant it a badge.

Authors can read their own status at `GET /v1/marketplace/community/mine`. Public apps, dashboards
and themes use `GET /v1/marketplace/community`. Agents and skills use their existing catalogs.
Templates can use a previous approved skill version while the skill is listed. Only the current
version can show a verification badge. Removing the listing blocks downloads of all its versions.
Copies that users installed stay on their servers. A replacement for a removed listing must have
a higher version number. The form suggests the next patch version.

Run `bun apps/auth-api/scripts/community-marketplace-e2e.ts` from the repository root.
It uses local D1 and R2 with a simulated GitHub API and writes
`.openbot-build/community-marketplace/report.json`. It needs no GitHub credentials.

## Cloudflare deployment

Production uses three deployments. They share the repository and the `openbot.run` origin.

| Worker | Requests | Output |
| --- | --- | --- |
| `openbot-web` | `/app`, `/app-assets/*` and the Apple touch icon | `apps/web/dist` |
| `openbot-landing` | Public pages, `/app-preview`, `/assets/*`, article images and feeds | `apps/landing/dist` |
| `openbot-auth-api` | `/api/*`, `/v1/*`, `/v2/*`, OAuth, SCIM, health, `/.well-known/*` and checkout returns | `apps/auth-api/dist` |

The account Worker keeps the original wildcard route and custom domains. It sends other page requests
to `LANDING`. The more specific Cloudflare routes serve static files directly. The `/app-preview*`
route takes precedence over `/app*`. A query string on `/app` stays in the browser. The browser
continues to use the same origin for its session cookie and `/api/browser/*` requests.

The production account build uses `@openbot/i18n/source-english` for API messages. It excludes
the browser translation loader from the server router. The landing site and browser app keep
the translated catalogs. The combined development server keeps its normal language settings.

The site builds HTML for news, guides, comparisons and provider pages from the public content lists.
It keeps the home page dynamic for language and referral selection. It gets current prices, public
listings, credits, referrals and public dashboard link status through the `ACCOUNT` service binding.
The public site and the browser app have no bindings to the account databases or signing keys.
Keep the public read methods compatible when the Workers run
different versions. Add a method before a page uses it. Remove a method after all callers stop using it.

The three production builds use `build:account`, `build:landing` and `build:web` in this directory.
The local server, test deployment and pull request preview still use one route tree. The production
builds generate their own route trees under `.openbot-build/`. Keep the page sources here so the
preview and production use the same routes. The preview and the static browser app use the same
page component to load the renderer and the saved language. The pull request preview has no email
password. Use it to check the signed-out screen. Use the local development server to test email sign-in.

CI checks the files in each commit since the last deployment of each Worker. It includes reverted
changes so that a late job cannot publish them again. If the deployment is older than the 64 commits
in the checkout, CI publishes that Worker. It skips newer deployments.
The first deployment needs the existing account Worker. CI publishes the
site first, then the static app, then the account Worker with its new site binding. Keep the
site and app routes in place when you roll back an individual deployment. To roll back the first
split, first restore the previous account Worker, then remove the new route assignments. Check
`/app`, `/app-preview`, `/join`, `/pricing`, `/guides` and `/health/live` after a change.

`bun run api:deploy` deploys the account service only. It needs the public site Worker in production.
Before each account deployment, Wrangler builds the objects Worker locally. The deployment script
checks the tag of the active version. It skips the upload when a single version serves all requests
and the tag matches the bundle, configuration, migrations and secrets. If the tag is missing or the
check fails, the script deploys the objects Worker. In both cases, the account Worker binds to it.

An update of the objects Worker can close live connections. Keep desktop IPC and unrelated
messages out of its bundle. The account services that it uses import the color check from
`@openbot/contracts/avatar-color` and the English billing and remote errors from
`@openbot/i18n/source-account`. Run `bun scripts/cloudflare-objects-e2e.ts` to check the bundle
and deployment decisions locally.

The service applies limits per email, per IP, per challenge, and per resend.

Before a site or browser app deployment, CI runs `scripts/keep-previous-assets.ts`. It keeps
previous code files for 24 hours so an open tab can still load them. Each deployment keeps its
own list at `/asset-history.json` or `/app-assets/asset-history.json`. If a file is missing,
the browser can reload the page to get the new code.

## Hosted sites

`/v1/sites` takes two optional headers: `OpenBot-Host-Id` and `OpenBot-Host-Token`, the machine token
of a registered server. With them, a request sees only that server's sites, and a new site counts
against the server's limit: a `server_site_limits` row, else its plan's limit, else the account's shared
pool (3 sites for each license user, else 1), within an account cap of 300. A wrong token gets 401
`host_unauthorized`. Without them, a new site goes into the account's unlinked bucket of one site;
`GET /v1/sites?scope=unlinked` lists only that bucket. `GET /v1/sites` returns `{ sites, limit, used }`, plus an optional `limitReason`: `shared` for a
server in the shared pool, `account` when the account cap is full.

## Authentication data retention

The production Worker runs once each 5 minutes. Each run delivers pending remote
authorization events and cleans up hosted sites. Both are retry paths: a request
schedules its own first attempt, so a run only repeats what failed. The midnight UTC run also deletes
expired or consumed email challenges, expired or revoked sessions, expired or
consumed team authentication tickets, and expired rate-limit records. A successful
retention run logs only aggregate deletion counts.

The `preview` and `test` environments do not install an automatic Cron Trigger.
To run the scheduled handler during local development, start the API and request
the Cloudflare scheduled-handler test route:

```bash
curl "http://127.0.0.1:3100/cdn-cgi/handler/scheduled?cron=*+*+*+*+*"
```

## Remote control plane

The Auth API stores remote hosts, memberships, invitations, and logical sessions.
It issues short-lived ES256 connection tickets. `/.well-known/jwks.json` publishes
the public key so the separate Signal service can verify tickets without a D1
request. The old Team Tunnel provisioning endpoint returns `426` and does not
create a Cloudflare Tunnel.

Set the private JWK, public JWKS, active key ID, Signal URL, and webhook secret in
the encrypted environment. The private and public keys must use ES256. The Signal
URL must point to a DNS-only host. Cloudflare carries only account and configuration
requests. It does not carry Team API or Remote Desktop data.

Two optional variables spread hosts over more than one Signal machine. When both are empty, each
ticket names `REMOTE_SIGNAL_URL`, as before.

- `REMOTE_SIGNAL_HOMES`: the Signal machines that a host can have as its home, as `id=url,id=url`,
  for example `a=wss://signal-a.openbot.run/v1/signal,b=wss://signal-b.openbot.run/v1/signal`. An ID
  has 1 to 32 characters from `a-z`, `0-9` and `-`. A URL must use `wss:`, or `ws:` when
  `REMOTE_SIGNAL_URL` uses `ws:`. An invalid value makes each ticket request fail with
  `503 remote_not_configured`. A host ticket request with `signalHome: true` gets a home, which
  `remote_hosts.signal_home` keeps, and a ticket with the `signal` claim. The host keeps its home
  until it sends that home's URL as `failedSignalUrl`. Session tickets of the host name the same
  home. Other host tickets (ingress, the webhook relay, released hosts) and hosts with no home use
  `REMOTE_SIGNAL_URL`, which stays the entry Signal. A host ticket request with `signalHome: true` can
  also send `preferredSignalHome`, the ID of the home that an owner or admin chose. The host gets that
  home when it is not the `failedSignalUrl` and its `/health/ready` answers in 2 seconds; otherwise the
  rules below choose. An ID that is not a home is ignored. `POST /v2/remote/hosts/:hostId/signal-homes`
  with the machine token lists the homes (`{ homes: [{ id, url }] }`).
- `REMOTE_SIGNAL_HOME_LOCATIONS`: the place of each home, as `id=latitude:longitude,...`, for example
  `a=60.17:24.94,us=37.34:-121.89`. Empty means no places. Otherwise it must name each home of
  `REMOTE_SIGNAL_HOMES` one time, or each ticket request fails with `503 remote_not_configured`. With
  places, a host gets one of the homes at most 1000 km farther from it than the nearest home, from the
  Cloudflare request location. A host keeps its home while that home is near; otherwise it moves at its
  next ticket. The variable has no effect when `REMOTE_SIGNAL_HOMES` is empty.
- `REMOTE_SIGNAL_REBALANCE_HOMES`: home IDs, as `id,id`. When a host sends a listed home as
  `failedSignalUrl` and that home answers `/health/ready` in 2 seconds, the ticket ignores the failure
  and the normal rules choose the home. Use it with a go-away drain to move hosts to a new near home
  and keep the others. Empty means each `failedSignalUrl` is a failure, as before. An unknown ID is
  ignored.
- `REMOTE_SIGNAL_HOME_COUNTRIES`: the homes of the hosts in a country, as `CC=id+id,...` with the
  Cloudflare country code (`request.cf.country`), for example `CN=us+au`. A host in a listed country
  gets one of its homes by the same hash, and the distance rule does not apply to it. When its home
  fails, the host moves to another home of its country; when its country has no other home, the
  distance rule chooses. A host reports only one failed home, so with two homes that are both down it
  goes between them, as with the distance rule. Empty means the distance rule for each
  country. Each ID must be a home of `REMOTE_SIGNAL_HOMES`, or each ticket request fails with
  `503 remote_not_configured`, so remove a home from this list in the same deploy. Use it where the
  network routes do not follow the map. The variable has no effect when `REMOTE_SIGNAL_HOMES` is empty.
- `REMOTE_AUTH_WEBHOOK_URLS`: each Signal that gets the auth events, as `url,url`. Empty means
  `REMOTE_AUTH_WEBHOOK_URL` only. The outbox deletes an event when each URL accepted it, and sends it
  again only to the URLs that failed.
- `SIGNAL_ENTRY_ZONE_ID` and the secret `SIGNAL_ENTRY_DNS_TOKEN`: with both and two homes, the cron
  `*/1 * * * *` moves the `REMOTE_SIGNAL_URL` name to another home when its machine stops answering
  `/health/ready` (`src/server/signal-entry-failover.ts`). The token needs only `Zone.DNS:Edit` on that
  zone. The test and preview Workers keep the zone empty, so they never change production DNS.

To deploy your own copy of this Worker with your own Signal, see
[Self-hosted remote access](../../docs/self-hosting.md).

### Live Activity and notification relay

`POST /v2/remote/hosts/:hostId/live-activity` forwards a sealed iPhone Live Activity update from a
host to Apple Push Notification service. The host seals the content for the phone, so the Worker
cannot read it. The Worker checks the host credential and `LIVE_ACTIVITY_RATE_LIMITER`, makes the
APNs payload itself, and stores and logs nothing. An update that shows an event that notifies the
member has an `alert` with the sound of the phone and "OpenBot" as its only text (iOS shows the text
on Apple Watch only); a host cannot give the text.

`POST /v2/remote/hosts/:hostId/android-live-update` forwards a sealed Android Live Update through
Firebase Cloud Messaging. It takes `{ machineToken, token, sessionId, event, sealed, timestamp,
staleAt, urgent }`, checks the host credential, its own key in `LIVE_ACTIVITY_RATE_LIMITER`
(`live-update:host:<hostId>`) and the session, and sends a data message with no readable content:
`liveUpdate`, `timestamp`, `staleAt` and `sealed`, with priority `HIGH` when `urgent`, a 15-minute
TTL and the collapse key `openbot-live-update`. It needs `FCM_SERVICE_ACCOUNT` and stores and logs
nothing.

`POST /v2/remote/hosts/:hostId/notification` forwards a sealed iPhone notification in the same way.
It has its own key in `LIVE_ACTIVITY_RATE_LIMITER`, and it sends nothing for a device session that
has ended (`RemoteControlPlane.sessionOpen`), because the host does not learn about the end. The
alert has "OpenBot" as its only text and `mutable-content`; the app opens the sealed bytes.

`POST /v2/remote/hosts/:hostId/widget-push` takes `{ machineToken, token, environment }` and sends an
empty Apple Watch widget push: `{"aps":{"content-changed":true}}`, with `apns-push-type: widgets` and
the topic of `watchWidgetPushTopic` (`<APNS_TOPIC>.watchkitapp.push-type.widgets`). watchOS then reloads
the widget, and the widget gets its data from the host over the watch direct link. It has its own key
in `LIVE_ACTIVITY_RATE_LIMITER` and stores and logs nothing. See
[Widget push](../../docs/architecture/watch-relay.md#widget-push).

`POST /v2/remote/hosts/:hostId/wear-push` takes `{ machineToken, token, urgent }` and sends a Wear OS
watch an FCM data message with no agent data: `data: { openbot: "watch-refresh" }`, priority `HIGH`
when `urgent` is true, else `NORMAL`, a 1-hour TTL and the collapse key `openbot-watch-refresh`. The
watch then gets its data from the host over the direct link. It uses the Firebase sender of the
Android notifications, has its own key in `LIVE_ACTIVITY_RATE_LIMITER` (`wear:host:<hostId>`), and
stores and logs nothing. See [Wear OS push](../../docs/architecture/watch-relay.md#wear-os-push).

`POST /v2/remote/watch/sessions` pairs an Apple Watch with the phone account session that sends it
(`watch_sessions` in D1). The body is `{ publicKey }`, the raw P-256 key of the watch. The answer is
`{ watchSessionId, token, expiresAt }`; D1 keeps only the hash of the token. The watch session ends
after 30 days, or when its phone session ends. The same key again replaces the old session, and an
account keeps at most 5. `DELETE /v2/remote/watch/sessions/:watchSessionId` revokes one.
`POST /v2/remote/watch/ticket` takes the watch token and a signed `{ hostId, ts, proof }`, checks the
membership on the host, and gives an ES256 ticket with `aud: "openbot-watch"` from the remote ticket
key. `WATCH_TICKET_RATE_LIMITER` limits each watch session to 30 tickets a minute.

The relay is off until `APNS_PRIVATE_KEY` (the `.p8` key text) and `APNS_KEY_ID` are set. Create
the key in Apple Developer > Keys with the Apple Push Notifications service, then add both to the
encrypted environment and to the `cloudflare-production` GitHub environment. `APNS_TEAM_ID` and
`APNS_TOPIC` are in `wrangler.jsonc`.

For local development, run `bun run dev:apns-key -- ~/Downloads/AuthKey_<KEY_ID>.p8`. It saves the
key in ignored development state. The local Worker runtime cannot open HTTP/2, which APNs requires, so `vite dev`
sets `APNS_ORIGIN` and forwards the Worker's request to Apple from Node
(`dev-apns-proxy.ts`). The Worker still checks the host and the limit, makes the payload and signs
the token. Only a loopback caller can use the forwarder, and the Worker accepts only a loopback
`APNS_ORIGIN`.

`POST /v2/remote/hosts/:hostId/android-notification` forwards a sealed Android notification to
Firebase Cloud Messaging in the same way, with the same limit and session check. The Worker sends a
data message with the sealed bytes and the sound only; the app opens the seal. The relay is off until
`FCM_SERVICE_ACCOUNT` is set: the service account key file (JSON) of the Firebase project of the app,
from Firebase console > Project settings > Service accounts > Generate new private key. Put it into
the encrypted environment as one line (`jq -c . <file>.json`) and into the `cloudflare-production`
GitHub environment. A deployment stops before remote changes when the value is not a service account
key file. The local Worker sends to Firebase directly.
