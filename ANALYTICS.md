# Product analytics

OpenBot uses a self-hosted OpenPanel project for production product analytics. This document is the
contract for event meaning, attribution, privacy, and reporting. Changes to an event name, property,
or success definition require an analytics schema version bump and corresponding test updates.

## Product metric

The primary product metric is weekly accounts with at least one successful, user-originated agent
turn. Application opens and passive page views are not meaningful activity.

Guardrails are the successful-turn rate, P90 turn duration, action failure rate, and the percentage
of activated accounts that return for another successful turn within one and four weeks.

## Global properties

Every event has these low-cardinality properties:

- `surface`: `desktop`, `desktop_host`, `landing`, `web`, `mobile`, `extension`, `account_api`, or `signal`;
- `environment`: currently `production` only;
- `event_schema_version`: the integer schema generation of that surface: currently `16` on `desktop`,
  `29` on `desktop_host`, `10` on `landing`, `30` on `account_api`, `9` on `mobile`, `4` on `web`, `1` on `extension`, and `4` on
  `signal`;
- `app_version` and `platform` on desktop surfaces, and on `extension` (`platform: chrome`);
- `acquisition_source` on landing surfaces: `direct`, `search`, `social`, `github`, or `other`;
- `source_platform` on landing surfaces: an allowlisted platform name, or `unknown`.

Each surface counts its own generations, so a report filters by `surface` and that surface's current
generation. Desktop generation 16 and web generation 4 add commercial license reminder actions,
their dismissal method, and the reminder as an entry point for license purchases and sales contact.
Mobile generation 9 adds `failure_phase` and the `websocket` route to `mobile_connection_action`.
Host generation 30 adds `system_renderer_profile`. Host generation 29 adds `system_telemetry_disabled`. Host generation 28 adds `main_js_heap_mb_p95` and `main_js_heap_mb_max` on `system_resources`. Host generation 27 adds `session_start` on `system_turn_completed`. Host generation 26 does not send `workspace_ready_ms` on `system_startup` when the start showed sign-in, setup or a required update before the workspace. Host generation 25 adds `sync_ms` on `system_remote_connect`. Mobile generation 8 adds `transport` (`native` or `web_view`) on `mobile_connection_action`. Mobile generation 7 adds `mobile_app_started`. Desktop generation 15 and web generation 3 add `server_opened`. Mobile generation 6 adds `server_opened`, and `ticket_ms`, `bridge_ms`, `compatibility_ms` and `launch_ms` on `mobile_connection_action`. Host generation 24 adds `system_context_compaction`, and `context_tokens`, `context_window_tokens` and `context_compacted` on `system_turn_completed`. Host generation 23 adds `main_db_commit_ms_p95`, `main_db_commit_ms_max`, `main_db_commit_count` and `main_db_slow_commit_count` on `system_resources`. Host generation 22 adds `system_credit_media`. Desktop generation 14 adds `credits_card_action`. Signal generation 4 adds `webhook_answers_504` on `signal_capacity`. Signal generation 3 adds `network_in_bytes` and `network_out_bytes` on `signal_capacity`. Host generation 21 adds `signal_home` on `system_remote_connect`. Host generation 20 adds `window_gone_count` on `system_resources`. Host generation 19 adds `system_main_loop_profile`. Host generation 18 adds the app window heap figures (`window_js_heap_mb_p95`,
`window_js_heap_total_mb_p95`, `window_dom_heap_mb_p95`, `window_array_buffer_mb_p95`,
`window_dom_node_count_p95`) and `<group>_private_mb_p95` on `system_resources`. Host generation 17 adds the `service_<step>_ms` step times on `system_startup`. Host generation 16 adds `system_webhook_delivery`, `run_source` and the `webhook`
`trigger_type` on `system_routine_run`, and `enabled_webhook_routine_count` and `webhook_route_count`
on `system_inventory`. Desktop generation 13 adds the `webhook_route_limit` failure code on
`routine_action` and `workflow_action`. Signal generation 2 adds the webhook answers and wait times on
`signal_capacity`. Host generation 15 adds `system_remote_connect`. Host generation 14 adds `system_unclean_exit`. Host generation 13 adds `failure_code` and `cause_code` on a failed `system_turn_completed`,
and the cause codes `context_too_long`, `model_not_found`, `invalid_request`, `content_blocked`,
`turn_limit`, `empty_answer`, `provider_internal_error`, `provider_exited` and `stalled`. Host generation 12 adds the main-loop stall attribution (`main_loop_delay_max_phase`,
`main_loop_delay_max_turn_active`, `main_loop_stall_count`), `child_gone_<type>_count`,
`renderer_long_task_count` and `renderer_input_delay_ms_p95` on `system_resources`, the
`system_startup` event, and `queue_wait_ms`, `start_ms`, `provider_start_ms` and `first_output_ms` on
`system_turn_completed`. Host generation 11 adds `system_workflow_run` and `workflow_count` on `system_inventory`.
Desktop generation 12 adds `workflow_action`. Host generation 10 adds `provider_auth` on `system_turn_completed`. Desktop generation 11 adds `trigger` on the `interrupt` action of
`voice_conversation_action`. Desktop generation 10 adds the billing, license and activation events
(`hosted_server_plans_action`, `limit_reached`, `license_action`, `sales_contact_clicked`,
`billing_return_viewed`, `onboarding_step`, `usage_limit_action`, `agent_template_action`,
`mobile_connect_action`, `connector_action`, `computer_use_action`, `help_link_opened`,
`channel_action`, `server_transfer_action`, `usage_viewed` and `analytics_preference_changed`),
`method` and four actions on `provider_action`, `attachment_kinds` on `message_send`, `path` and
`skipped` on `onboarding_completed`, two `team_action` actions, and removes `maintenance_action`,
which had no sender. Web generation 2 sends the desktop product events from `/app`, with
`surface: web`; generation 1 sent only failure reports. Mobile generation 3 adds sign-in, pairing
`entry_point`, plans, onboarding, notification, Live Activity, voice and template events. Mobile generation 5 adds the step times
(`signal_socket_ms`, `signal_ms`, `channels_ms`, `auth_ms`), `route` and `vpn` on `mobile_connection_action`. Mobile generation 4 adds
`marketplace_action` for agent, skill and plugin installs and agent updates, without `listing_slug`. Desktop generation 9 adds `voice_conversation_action`, `voice_turn`, `speech_reply`,
`speech_model_action` and `speech_settings_action`. Desktop generation 8 adds `hosted_server_upsell`. Host generation 9 adds the token
properties of `system_turn_completed` and `system_token_usage`. Host generation 8 adds `system_resources`. Desktop and host generation 7 adds safe error causes and durable failure delivery. Generation 6 added the usage events below (`system_tool_used`,
`system_site_visited`, `system_routine_run`, `system_inventory`), `agent_source` and `agent_listing`
on host turn and input events, and `plugin` entities and `listing_slug` on `marketplace_action`.
Account service generation 10 adds `account_created`, `account_attributed`, the `first_touch_*`
properties on `payment_succeeded` and `revenue`, `reactivated` on `plan_started`, and `end_reason`
on `plan_ended`. Account service generation 11 adds licenses to `billing_action` and `revenue`
(`product` is `server` or `license`; a license adds `users`), `entry_point` on `checkout_started`,
and the license fields of `billing_snapshot`. Account service generation 12 adds `email_sent`.
Account service generation 13 adds the `license` kind of `email_sent`. Account service generation 14
adds `email_fallback_sent`. Account service generation 15 adds the `ready` action of
`hosted_server_action`, with `duration_ms` and the `create` reason. Account service generation 16 adds
`hosted_pool_snapshot`. Account service generation 17 adds `machine` to the `provisioned`, `ready` and
`setup_failed` actions of `hosted_server_action`, and `ready` to `hosted_pool_snapshot`. Account
service generation 18 adds `credit_action`. Account service generation 19 adds the `redeemed` action of
`credit_action` and `credit_code_redeem`. Account service generation 20 adds `account_activity_snapshot`.
Account service generation 21 adds `mailbox` on `email_sent`. Account service generation 22 adds
`reason` on the `media_released` action of `credit_action`, and a generation that the provider refused
for its content is released with `outcome: refused` (before, `failed`).
Account service generation 23 adds the `overflow_2` value of `mailbox` on `email_sent`. Account service
generation 24 adds the `overflow_3` value of `mailbox` on `email_sent`. Account service generation 25
adds `billing_history`. Account service generation 26 adds `server_usage_day`. Account service
generation 27 adds `reason` on `email_fallback_sent`. Generation 28 adds paid credit invoices to `revenue` with `product: credits`. Account service generation 29 makes Amazon SES the `primary` mailbox of `email_sent`, tries the backup mailboxes after any refusal, sends a new sign-in code in the same order as the first one, and stops sending the `resend` reason of `email_fallback_sent`.
Account service generation 30 adds the `server_ready` kind to `email_sent` and `email_fallback_sent`.

Landing reports must filter to `event_schema_version = 10`. Generation 10 adds
`billing_return_viewed` and `contact_form_submitted`. In generation 9, an iPhone or Android visitor
reports `ios` or `android`, not `macos` or `linux`, and a phone app store link counts as a download.
Generation 8 adds the article path to website
`screen_view` and the content and download-selection events below, so generation 7 cannot answer a
per-article question and must not be combined with generation 8 in one content report. Generation 5 renames the product agent throughout: the
`origin` property reports `agent` where generation 4 reported `bot`, so the two generations cannot be
combined in one report. Historical events remain available but must not
be mixed into current conversion or reliability metrics.

## Identity

- UI actions use the account captured when the action starts.
- A local host emits one lifecycle event under its owner's account.
- Clients observing a remote host do not re-emit host lifecycle.
- Landing, invitation, and pre-authentication events are anonymous.
- The account service (`account_api`) sends account, billing and hosted server events from the
  Worker, with the account ID as `profileId`. Its events never contain an email, a Stripe ID, a server ID, a name or an
  amount in another currency. The one exception is `billing_history`: it contains the Stripe
  subscription, invoice, refund and dispute IDs. Decided by the developer on 2026-11-30. It uses an OpenPanel server client (`OPENPANEL_CLIENT_ID` and
  `OPENPANEL_CLIENT_SECRET`) of the same project, and only production has these secrets. The desktop
  analytics preference does not apply to these events: the account service records a payment or a
  server change, not a UI action on the computer. `email_sent` has no account, so it has no
  `profileId`, as `billing_snapshot`.
- `credit_action` uses the account that did the action as `profileId`: the buyer of a purchase, the
  owner who moved credits, or the member who started a generation. A generation that a server pays
  with no member (a server workflow) and an expiry of a server's free credits use the account of
  the server owner. The server ID is never sent, so a report splits by `wallet` and not by server.
- A paying account is not anonymous. With a `billing_action` of `plan_started`, `plan_changed`,
  `cancel_scheduled` or `cancel_withdrawn`, and with each payment (`payment_succeeded` and `revenue`
  from the sales ledger, once per account in a drain), for a server plan or a license, and with a
  `credit_action` of `purchased`, the account service sends an OpenPanel `identify` with the account ID and the normalized account email from D1.
  The app analytics preference does not stop it. The email stays a profile trait and is not in the
  event. An account that paid before this change gets its email at its next payment or plan change;
  the identity backfill below can set it earlier. `bun run test:paid-account-identity` checks this in `check:api`.
- The Signal host (`signal`) sends `signal_capacity` from its capacity reporter, with the same server
  client and no `profileId`. It has counts only: no account, address, session or room.
- OpenPanel receives the central account ID as `profileId` and the normalized account email as the
  profile email. Email is not copied into individual event properties.
- Existing profiles are repaired by the controlled identity backfill when their `profileId` matches
  a current account. The backfill updates profile traits only; it does not rewrite events or merge
  unknown profiles.
- The backfill is dry-run by default: `bun run analytics:backfill -- --auth-users users.json
  --openpanel-profiles profiles.json`; pass `--apply` only after reviewing the counters. Credentials
  come from `OPENPANEL_CLIENT_ID` and `OPENPANEL_CLIENT_SECRET`, and logs contain counts only.
- Local IDs for agents, servers, members, messages, threads, turns, files, or deliveries are never
  analytics properties.

Anonymous events use a dedicated OpenPanel client that is never identified. This separation is a
privacy boundary and must be covered by a real-SDK transport test, not only an SDK mock.

Desktop analytics is enabled by default and can be disabled in General settings. The preference is
stored in the main process before analytics initialization and gates both renderer events and host
lifecycle. A malformed preference fails closed; a missing preference uses the documented default.

A server (a hosted server or server mode) shows no analytics box, so it starts with analytics off. When its owner signs in, it follows the owner's
account answer. With no answer, it follows the owner's region default: the account service saves it
(`users.analytics_region_default`, on or off) when the owner's desktop app, web client or phone app
posts to `POST /v1/me/analytics` once per start, from the request country and the time zone in the
body, with the same rule as the box. A server reads it with `GET /v1/me/analytics` at most once in 12
hours, or once an hour while the owner has no answer and no known region, and never posts its own
region. The local server that a desktop starts has no account session, so it does not read it. An owner with no answer and no known region leaves the server off. A server that
saved "off" before the account kept answers stays off, as on desktop.

From web generation 2, the web app (`/app`) sends the desktop product events with `surface: web`
and `platform: web`, through the same allowlists. It sends only from a production build on
`https://openbot.run`. The "Share product analytics" setting of the web app gates these events and
the failure reports. It is on by default, is stored in the browser, and a storage failure turns it
off. Turning analytics off on any surface first sends one `analytics_preference_changed` event.

From extension generation 1, the Chrome extension (`apps/browser-extension`) sends its own events
(below) with `surface: extension` and `platform: chrome`, from its side panel and its background
service worker. It sends only from a production build that uses `https://api.openbot.run`; a
development build sends nothing, or sends to the loopback `OPENBOT_ANALYTICS_CAPTURE_URL` given at
build time. The extension's **Link analytics to my account** switch (server menu > **Settings**) decides the
`profileId`: on, the account ID (with an `identify` that sets the email); off or signed out, a random
install ID kept in the extension's storage, rotated after 395 days. An account answer of off always
wins. Else a choice made in the extension by the same account wins; with none, the extension follows
the account's answer, and with no answer, the same region default as the web app. The panel reads the
account's answer again each time it opens. The choice also goes to the account (`PUT /v1/me/analytics`). There is no
queue: an event that fails to send is dropped. Each extension event and property is allowlisted in
`apps/browser-extension/src/analytics.ts`.

## Event catalogue

| Event | Product question | Success definition |
|---|---|---|
| `desktop_app_opened` | How many accounts/devices open OpenBot? | App state and identity have loaded |
| `app_updated` | Did an update actually take effect? | A new version is observed on the next launch |
| `account_sign_in_started` | Can visitors start authentication? | A code was sent. Mobile from generation 3 adds `method: email`, `duration_ms` and `cause_code`; a resend sends it again. `result: company_sign_in` (desktop and mobile) is an email that signs in at its company provider |
| `account_sign_in_completed` | Can visitors become verified accounts? | Verified signed-in state returned. Mobile from generation 3 adds `method: email`; `method: company` is a company sign-in, and `cancelled` a closed browser |
| `account_sign_out` | Does sign-out complete? | Logout IPC returned successfully |
| `onboarding_completed` | Which provider completes setup, and by which path? | Setup state was saved. `path` is `free` (a provider on this computer), `plan` (a hosted server) or `existing` (the user opened a server that the account already has); `skipped` is true when the user skipped setup |
| `onboarding_step` | At which setup step do users stop? | A setup step was shown (`viewed`) or left with `next`, `back` or `skipped`. Desktop `step`: `existing` (the servers that the account already has), `choose`, `plan`, `computer`, `language`; mobile `step`: `hello`, `server`, `agent`, `look`, `name`, `role`, `task`, `ready`. Optional `path` as on `onboarding_completed` |
| `provider_action` | Where does provider connection fail? | `connect_started` is intent; `connect_completed` succeeds only when provider state becomes `available`. From desktop generation 10, `method` is `browser`, `code` or `api_key`; `sign_in_cancelled` (result `cancelled`) is a sign-in that the user stopped; `api_key_saved` is a saved provider API key; `custom_provider_saved` and `custom_provider_removed` send no provider |
| `agent_action` | Can accounts create and manage agents? | Persistence operation completed |
| `message_send` | Can accounts send agent and direct messages? | Send operation returned a receipt. From desktop generation 10, `attachment_kinds` lists each kind once: `image`, `document`, `spreadsheet`, `zip`, or `other`. File names and types are not sent |
| `system_turn_started` | How many host turns begin and from which origin? | Host accepted a unique turn start |
| `system_turn_completed` | Are turns reliable and fast, and how many tokens do they use? | Host emitted completion; status describes outcome. From host generation 9, a turn that this host saw start adds `token_usage` and the counts that the provider reported for the turn: `uncached_input_tokens`, `cached_input_tokens` (cache reads), `cache_write_tokens`, `output_tokens`, and `total_tokens` (the sum of the sent counts). The counts come from the usage records of the local Usage view, summed over all models of the turn; `model` is the agent's model. `system_token_usage` has the counts of each model `token_usage` is `reported`, `partial` (a count is missing and is not sent), or `unknown` (the provider reported no usage before completion; no count is sent, never 0). From host generation 10, `provider_auth` is how the turn is paid for: `subscription` (a provider plan, such as a ChatGPT plan or OpenCode Go, also when a key signs in to it), `api_key` (a key the user saved), `free` (a free model or a free plan), `custom` (an endpoint that the user added, local or remote) or `unknown`. The host reads it from the sign-in type that the provider CLI reports and from whether a key is saved; it never sends the key or the account. From host generation 12, the turn's time splits into whole milliseconds: `queue_wait_ms` (the message waited in the agent's queue, up to 7 days, for example behind another turn or a usage limit), `start_ms` (from the queue to the provider's start of the turn, which includes `provider_start_ms`), `provider_start_ms` (only when the turn had to start the provider process), and `first_output_ms` (from the provider's start of the turn to its first text, thinking or tool step). A value that the host did not see, such as for a turn that another process started, is not sent. From host generation 13, a `failed` turn adds `failure_code` and `cause_code` of the error that ended it (the same codes as on `system_operation_failed`). A failed turn with no failure signal, such as a turn stopped by an exit before the host saw an error, omits both. From host generation 24, `context_tokens` is the size of the agent's context at the end of the turn (the input of its last model step), `context_window_tokens` is the model's context window, and `context_compacted: true` shows that the context was compacted during the turn. A provider that reports no context size, or reports only an estimate, sends neither size. From host generation 27, `session_start` tells how the agent's provider session was ready for the turn: `loaded` (the session was open), `reopened` (the provider had closed the idle session and opened it again), `resumed` (OpenBot loaded the saved session again), `routine-session` (a new session for a routine run), or the reason for a new session: `new-session`, `configuration-change`, `missing-session`, `retired-session` or `provider-switch`. A turn that the host did not start, such as a turn that another process started, does not send it |
| `system_agent_input_requested` | Where do agents need human input? | Host requested a prompt answer or approval |
| `system_operation_failed` | Which host/provider area fails? | Host emitted a safe, allowlisted operation code and cause code (see [Cause codes](#cause-codes)). The host sends this once; remote observers do not repeat it |
| `notification_shown` | Which errors and warnings reach users? | An error/warning toast, shared alert or chat banner, or native error/warning alert is presented. Success, information, and confirmation dialogs are excluded |
| `client_operation_failed` | Which mobile operations fail? | An existing mobile action event reports a failed result; this diagnostic report has durable delivery |
| `system_token_usage` | Which providers and models use the tokens? | From host generation 9, one row per provider and model that has usage records in a completed turn, with that model's `token_usage` and counts as on `system_turn_completed`. `provider` and `model` name the model that used the tokens, such as a Claude subagent's model, which can differ from the agent's model; `reasoning_effort` is not sent. A turn with no usage records sends no row. At most 8 rows per turn, the largest totals first |
| `system_context_compaction` | When and how much do agents compact their context, and does the compaction work? | From host generation 24, one event for each compaction of an agent's context that ended. The agent properties (`provider`, `model`, `reasoning_effort`, `agent_source`, `agent_listing`). `trigger` is `size_limit` (OpenBot compacted at the context size of the provider), `provider` (the provider compacted by itself), `manual` (a user selected Compact now for a chat, a task or a channel) or `cache_expiry` (OpenBot compacted an idle chat before its prompt cache expired). `status` is `completed` or `failed`. `before_tokens` and `after_tokens` are the context sizes before and after, and `window_tokens` is the model's context window, when the provider reports them. `duration_ms` is the time from the start to the end of the compaction, when OpenBot saw the start. Chat text and summaries are never sent |
| `system_tool_used` | Which tools and plugins do agents use for their tasks? | One row per tool kind, plugin and tool in a completed turn, with call and failure counts (Claude reports no tool failures, so its `failed_count` is 0). `plugin` is a catalog slug, `builtin`, or `custom`; `tool` is sent only for `builtin` and catalog plugins. At most 32 rows per turn |
| `system_site_visited` | Which websites do users and agents work on? | A browser tab reached a new registrable domain. `actor` is `user` or `agent`; only the eTLD+1 is sent, and IP addresses, single-label names and names with no public suffix are dropped. An intranet host under a public domain is sent as that domain |
| `system_routine_run` | Do routine runs succeed, and which schedules are used? | A routine run that this host saw running reached `succeeded`, `failed`, `needs-attention`, `interrupted`, or `cancelled`. `run_kind` and `trigger_type` (the schedule kind, or from host generation 16 `webhook`). From host generation 16, `run_source` tells a run that is not scheduled: `test`, `script` or `webhook` |
| `system_webhook_delivery` | Who uses webhooks, how much, and how fast does the host answer? | From host generation 16, one inbound webhook request that reached this host's events service, also a test event from Routines settings (`test: true`). `owner_kind` (`agent`, `channel` or `workflow`; not sent when no route matched), `format` (`openbot` or `standard`), `result` (`started`, `ignored`, `duplicate`, `gone`, `too_large`, `unavailable`, `signed_out`, `unknown_route`, `secret_unreadable`, `bad_signature`, `bad_body` or `failed`), `ignored_reason` (`event-type`, `filter`, `inactive`, `busy` or `refused`), `status_code` (the HTTP status the sender gets), `body_bytes`, `handle_ms` (the time the host took) and `delivery_age_ms` (from the signed timestamp, which has whole seconds, to the answer; only for a request with a valid signature). At most 60 events go each minute; the next event sent has `skipped_count`, the requests that did not go. Route IDs, delivery IDs, secrets, routine names, event types and bodies are never sent |
| `system_credit_media` | How do agents use OpenBot credits for images and videos: which media models, from which provider and model, at what cost, and how often do the credits and approval cards stop them? | From host generation 22, one event for each `generate_image` or `generate_video` call of an agent, when the call ends. A call that the user stopped while a paid job runs sends its event when the result is shown. The agent properties (`provider`, `model`, `reasoning_effort`, `agent_source`, `agent_listing`) and `origin` of the turn. `media_kind`: `image` or `video`. `outcome`: `generated`, `failed` (the job failed), `not_saved` (the job finished but the file was not saved or shown), `declined` (the approval card was declined), `skipped`, `muted` or `not_asked` (the credits card was skipped, muted, or not shown because asks are muted), `short` (still not enough credits after the card), `invalid` (bad arguments), `input_failed` (a picture could not be read), `stopped` (the turn stopped before a paid job started), or `unavailable` (no account or server wallet). `media_model` is the model that ran or was planned; `agent_media_model` is the model before the user's choice in the approval; `model_source` is `agent` (the agent named a model) or `default`. `credits_cost` is the planned price and `credits_charged` the charged credits, to 0.1. `resolution`, `duration_seconds` and `audio` when the request has them; `reference_count` is the number of input pictures. A credits card adds `hold_reason` (`balance` or `agents_off`), `hold_answer` (`continued`, `enabled`, `skipped`, `muted`, `not_asked` or `stopped`) and `hold_via`. An approval card adds `approval` (`accepted` or `declined`), `approval_via` and `model_changed` (the user picked another model). `hold_via` and `approval_via` are `local` (this computer), `remote` (a joined client, the web client, the phone or a chat app) or `automatic` (the host continued after credits arrived). `duration_ms` is the time of the call, at most 1 day. Prompts, file names, paths and pictures are never sent |
| `system_workflow_run` | Do workflow runs succeed, how do they start, and which steps do they use? | From host generation 11, a workflow run that started after this host process started ended. `status` is `done`, `failed` or `stopped`; `source` is `manual`, `schedule` or `webhook`; `duration_ms` (at most 30 days, else not sent); `step_count` of the nodes that ran, and `agent_step_count`, `model_step_count` (model and condition steps), `approval_step_count` and `output_step_count`. A retry can end a run again: each outcome of a run is sent once. Titles, texts, node IDs, agents, addresses and places are never sent |
| `system_inventory` | What have accounts set up? | At most once per local day: counts of agents, enabled routines, workflows (from host generation 11, `workflow_count`), active webhook routines (from host generation 16, `enabled_webhook_routine_count`; `enabled_routine_count` stays schedule routines only), webhook routes of all owners (from host generation 16, `webhook_route_count`, against the limit of 64), custom MCP servers, local and community skills, and the slugs of catalog plugins, curated skills and curated agents |
| `system_resources` | How much CPU and memory does OpenBot use, by computer class and provider? | At most once per local day, the summary of the last closed local day that has samples. A sample is taken once a minute while the computer is awake. Memory in MB rounded to 50 and CPU percent as integers, as the 95th percentile of the samples (`_p95`) or the largest sample (`_max`), for all processes (`total_`), each process group (`main`, `window`, `browser_tab`, `gpu`, `database_host`, `voice_host`, `utility_other`) and the process tree of each provider id (`provider_<id>_`, `provider_other_` for any other child process). From host generation 28, `main_js_heap_mb_p95` and `main_js_heap_mb_max` give the 95th percentile and the largest sample of the used JavaScript heap in the main process. From host generation 18, `<group>_private_mb_p95` is the memory of a process group that no other process shares; Electron reports it only on Windows, so other platforms do not send it. From host generation 18, the main process reads the heaps of the app window renderers (the `window` group: the main window, chat windows and the hidden team connection window, not browser tabs) through the DevTools protocol at each sample, and sends their sum: `window_js_heap_mb_p95` (used V8 JavaScript heap), `window_js_heap_total_mb_p95` (V8 heap that is reserved), `window_dom_heap_mb_p95` (Blink's object heap: DOM nodes, styles and other page objects), `window_array_buffer_mb_p95` (ArrayBuffer memory outside the V8 heap) and `window_dom_node_count_p95` (DOM nodes). A sample in which a window is loading, has another debugger session or does not answer in 2 s has no window heap figures. The rest of `window_rss_mb_p95` is Blink memory outside these heaps, such as decoded images, layout and the compositor. `main_loop_delay_ms_p95` is the 95th percentile of each minute's p99 main event-loop delay; `_max` is the longest delay. From host generation 12, `main_loop_delay_max_phase` tells when the minute of the longest delay started: `startup` (less than 2 minutes after the main process started), `resume` (less than 2 minutes after a wake from sleep), `first_hour` (less than 60 minutes after the start) or `later`; the delay is in that minute or at most one minute after the bound. `main_loop_delay_max_turn_active` is true when an agent turn ran in that minute. `main_loop_stall_count` counts the minutes with a delay of 1 s or more. The histogram starts when the resource monitor starts, after the services are built, so a block before that is not measured. `db_request_ms_*`, `db_request_count` and `db_slow_request_count` (over 100 ms) time agent database statements. From host generation 23, `main_db_commit_ms_p95`, `main_db_commit_ms_max`, `main_db_commit_count` and `main_db_slow_commit_count` (over 100 ms) time each `COMMIT` of a database transaction on the main process. From host generation 12, `renderer_long_task_count` counts tasks over 200 ms in the app windows (the main window, chat windows and other app pages, not browser tabs), and `renderer_input_delay_ms_p95` is the 95th percentile of the delay before a window started to handle a key press or a pointer press; an input that the browser handled in less than 16 ms counts as 0 ms. Windows send only these counts and delays to the main process, at most once a minute: no key, target or position. `renderer_gone_count`, `child_gone_count` and `gone_<reason>_count` count processes that ended for a reason other than a clean exit, except in the minute before a quit. From host generation 20, `window_gone_count` is the part of `renderer_gone_count` from OpenBot windows (the main window, chat windows, the hidden team connection window and the other windows that OpenBot opens, such as a browser picture-in-picture window), not browser tabs. From host generation 12, `child_gone_<type>_count` splits `child_gone_count` by process type: `gpu`, `database_host`, `voice_host`, `network` (Chromium's network service), `utility_other` (another utility process) and `other` (a zygote, a sandbox helper, a plugin or an unknown process); a type with no exits is not sent. A utility process that OpenBot stops itself, such as the voice host after idle time or a database host at a statement deadline, is not counted. The peak active turns, browser tabs and provider processes; `ram_class`, `cpu_class`, `arch`, `host_kind` (`desktop` or `server`), `provider_tree_supported` (false on Windows, or when `ps` failed), and `sample_count`. A day that closes while analytics is off is dropped, never sent later |
| `system_startup` | How long does OpenBot take to start, and which step is slow? | From host generation 12, once per main process when the main window's workspace finished its first load, or 2 minutes after the window loaded (a start that stops at sign-in or setup). Not sent by the local server process that a desktop starts. `start_kind`: `cold` (the first start since the computer booted), `warm` (OpenBot started earlier since the boot), `updated` (the first start of this app version) or `unknown` (no earlier start is saved, or it was not read in time). The boot time comes from the system uptime, so after a Windows Fast Startup shut down a cold start can show as `warm`. `host_kind`: `desktop` or `server`. Times in milliseconds after the main process started, exact below 100 and at two significant digits above: `when_ready_ms` (Electron is ready), `window_ready_ms` (the main window can show), `services_ready_ms` (the services are built), `renderer_loaded_ms` (the main window loaded) and `workspace_ready_ms` (the workspace finished its first load; not sent before sign-in or setup; from host generation 26, also not sent when the start showed sign-in, setup or a required update before the workspace, so it has no time that the user spent on those screens). `slowest_service_step` is the longest service step, timed from the start of the service build (the main window is not in it): `pre-store`, `store`, `skills`, `browser`, `preferences`, `provider-detection`, `mcp-sign-in-file`, `connectors`, `computer-use`, `routines`, `messaging`, `team`, `hosted`, `remote-desktop`, `plugin-catalog`, `remote-servers`, `updates` or `host-update`, with `slowest_service_step_ms`. From host generation 17, each step also sends its own length in milliseconds, at the same precision: `service_pre_store_ms`, `service_store_ms`, `service_skills_ms`, `service_browser_ms`, `service_preferences_ms`, `service_provider_detection_ms`, `service_mcp_sign_in_file_ms`, `service_connectors_ms`, `service_computer_use_ms`, `service_routines_ms`, `service_messaging_ms`, `service_team_ms`, `service_hosted_ms`, `service_remote_desktop_ms`, `service_plugin_catalog_ms`, `service_remote_servers_ms`, `service_updates_ms` and `service_host_update_ms`. A step that has no mark is not sent, and the next step starts at the last mark before it. A time that has no mark is not sent. To find `cold` and `warm`, the host keeps the version and time of the last start in `startup-history.json` in the app data folder; that file is never sent |
| `system_unclean_exit` | How often does the OpenBot main process crash, or get killed or force-quit? | From host generation 14, at most once per start: the previous run of this computer's OpenBot (desktop app or server; a local server that the desktop app starts has no marker) ended without a clean quit. `phase`: `running` (no quit started: a crash, a force quit, a kill that cannot be caught, or a power loss), `quitting` (a quit started and its teardown did not end) or `quit_timeout` (OpenBot exited itself at the 30 s shutdown deadline). `previous_app_version`; `uptime_class` from the start to the last sign of life, which is written once a minute (`lt1m`, `lt10m`, `lt1h`, `lt8h`, `lt24h`, `ge24h`); `crash_dump_count` (0 to 10) of the local crash dumps written after that sign of life, which can also include a window or GPU process crash of the last minute; `slept` (the computer slept during the run); `ended_asleep` (the run ended while the computer slept); `os_restarted` (the computer started again after the last sign of life; a Windows Fast Startup resume does not count as a start); `host_kind` (`desktop` or `server`). An update install, a Windows session end and an OS shutdown that Electron reports are not counted. A signal that OpenBot can catch, such as `SIGTERM`, starts a clean quit. The event is sent with the subject rules of the other host events: it waits for sign-in in that start only, and a start with analytics disabled drops it. Dump contents, paths and names are never sent; a marker file that cannot be read sends nothing |
| `system_telemetry_disabled` | How many users turn off all telemetry? | From host generation 29, once when the user turns on the hidden "Turn off all telemetry" switch of the desktop app, before the app and the local host stop sending. No properties. The subject rules of the other host events apply: the account ID while analytics is linked, else the install ID before OpenBot deletes it. The host waits at most 2 seconds for it. Turning telemetry on again sends nothing |
| `system_main_loop_profile` | Which code blocks the main process when OpenBot freezes? | From host generation 19, when the longest main-loop delay of a minute is 2 s or more (not in the first two minutes after a start or a wake), OpenBot records a CPU profile of the main process for the next minute, in memory, with one sample each 20 ms. If that minute also has a delay of 2 s or more, one event is sent; else the profile is dropped. At most one profile starts in 30 minutes, and at most one event is sent in 6 hours per process. `stall_ms` and `profiled_ms` (at most 1 hour); `phase`: `first_hour` or `later`; `turn_active`; `host_kind`: `desktop` or `server`; `busy_pct`: the share of the profiled time in which the main thread was not idle; the samples in the start and stop calls of the profiler (`post` in `node:inspector`) are not counted in `busy_pct` or in the functions; for the five functions with the most own time, `top_<n>_frame`, `top_<n>_self_pct` and `top_<n>_stack` (up to 8 callers, nearest first). A frame is a function name from OpenBot's code and a place: `native`, `node:<module>`, `npm:<package>` or `app:<file name>:<line>`. A frame of other code is `(external)`. The event has no directory, URL, argument, value, query or identifier. The same summary with 20 functions stays in `logs/stall-profiles.ndjson`. |
| `system_renderer_profile` | Which code blocks an app window when it is slow? | From host generation 30, when an app window (the main window, a chat window or another app page, not a browser tab) reports 2 or more tasks over 200 ms in its minute report, the main process attaches the DevTools protocol to that window and records a CPU profile, in memory, with one sample each 20 ms, until the next report of the same window (at most 3 minutes). If that report has a task over 200 ms, one event is sent; else the profile is dropped. At most one profile starts in 30 minutes, and at most one event is sent in 6 hours per process. A profile does not start while another debugger is attached to the window; while it runs, the window heap figures of `system_resources` skip their sample. `long_tasks` (the tasks over 200 ms in the second report, at most 10,000); `main_window`; `host_kind`: `desktop` or `server`; `profiled_ms` (at most 1 hour); `busy_pct`: the share of the profiled time in which the window's main thread was not idle; for the five functions with the most own time, `top_<n>_frame`, `top_<n>_self_pct` and `top_<n>_stack` (up to 8 callers, nearest first). A frame is a function name and a place: `native` or `app:<file name>:<line>:<column>` of an OpenBot window script (the scripts are minified, so the place is the useful part). A frame of other code is `(external)`. The event has no directory, URL, argument, value, query or identifier. |
| `agent_input_action` | Can users resolve prompts and approvals? | Response IPC completed |
| `queue_action` | Can users control queued work? | Queue operation completed |
| `routine_action` | Are routines adopted and reliable? | Routine operation completed; `duration_ms` measures execution time. From desktop generation 13, a save that the host refused at the webhook route limit has `failure_code: webhook_route_limit` |
| `credits_card_action` | Which buttons do people use on the credits and approval cards of agent images and videos? | From desktop generation 14, on desktop and on the web client (`surface: web`). `card`: `hold` (the card that asks for credits) or `approval` (the card that asks to allow a paid image or video). `action`: `buy`, `enable`, `continue`, `skip`, `mute` or `unmute` on `hold`; `allow` or `set_default` on `approval`. `server_kind`: `local`, `remote` (a joined server, and always on the web client) or `unknown`. `set_default` adds `media_kind`. `continue` and `enable` add `still_short` (the agent still does not have enough credits). `buy` is sent when the buy page opens. `result` is `succeeded` or `failed`, with `failure_code: response_failed`. A decline of the approval card is an `agent_input_action` with `decision: decline`; the host answer of each card is in `system_credit_media`. Model names, prompts and amounts are never sent; see `system_credit_media` and `credit_action` |
| `workflow_action` | Are workflows adopted, and which canvas actions fail? | From desktop generation 12, a workflow operation that the user started completed. `action`: `create`, `rename`, `delete`, `run`, `run_step`, `stop_step`, `stop_run`, `retry_step`, `approve`, `reject`, `restore_version` or `rotate_webhook_secret`. `run_step` adds `node_kind` when the node is saved. `duration_ms` measures the call. Failures: `create_failed`, `update_failed`, `delete_failed`, `request_failed`, `cancel_failed`, `response_failed`, and from desktop generation 13 `webhook_route_limit` (the host refused a new webhook route at its limit). The workflow that the app makes when a server has none is not sent. Titles, texts, IDs and secrets are never sent |
| `server_opened` | How long does a server take to show its workspace after the user picks it? | From desktop generation 15, web generation 3 and mobile generation 6, once for each switch from one server to another that the user starts. `server_kind`: `local` or `remote` (always `remote` on the web client and on mobile). `connection_state`: the state of the picked server at the pick: `online`, `connecting`, `offline`, `error` or `incompatible`; mobile also sends `unknown`. `duration_ms`: from the pick until the workspace of that server is loaded from the server (desktop and web), or until its agent list shows while the server is online (mobile). `saved_ms`: from the pick until the saved copy of that workspace shows (on mobile, the agent list while the server is not online yet), sent only when a saved copy showed first. `result`: `succeeded`, or `cancelled` when the user picked another server before the workspace loaded. Server names and IDs are never sent |
| `team_action` | Does team setup and invitation convert? | Requested team operation completed. From desktop generation 10, `invite_link_copied` and `invite_qr_shown` show how an invitation is shared |
| `browser_action` | Are embedded browser controls reliable? | Browser IPC completed |
| `search_action` | Is search useful and healthy? | Search returned a safe result count |
| `remote_desktop_action` | Is Remote Desktop usable? | Session/display operation completed |
| `update_action` | Do update checks and downloads work? | Returned status is not an error; actual installs use `app_updated` |
| `marketplace_action` | Do marketplace views convert to installs/updates? | Marketplace operation completed. `entity` is `skill`, `agent`, or `plugin`; `listing_slug` names only a curated skill or agent or a catalog plugin. Mobile from generation 4 sends `install` and `update` with no `listing_slug` |
| `memory_action` | Are manual memories used? | Memory persistence operation completed |
| `voice_transcription` | Is local voice input reliable and fast? | Transcription returned text without sending it to analytics |
| `voice_conversation_action` | Do users talk to agents in the Voice pane, and for how long? | `action`: `start` (both voice models are ready; `duration_ms` includes a speech model download; fails with `load_failed`), `end` (the pane closed; `duration_ms` of the conversation and `turn_count` of sent turns), `interrupt`, `mute`, or `unmute`. From desktop generation 11, `interrupt` has `trigger`: `button` (the Stop button) or `voice` (the user spoke while the agent thought or spoke; in versions after 0.66.0, only when the turn had words). `server_kind` is `local` or `remote`; `transcription` is `local` or `cloud`. Mobile from generation 3 sends `start` and `end` only, with `server_kind: remote` and no `transcription` |
| `voice_turn` | Does a spoken turn reach the chat? | The transcribed text was handed to the send queue; delivery itself is `message_send`. `audio_duration_seconds` of the recording, `duration_ms` to transcribe, `recording_kept` (local server only). Failures: `microphone_failed`, `transcription_failed`, `no_speech` (the turn ended with no words), `send_failed`. Mobile from generation 3 sends `server_kind: remote`; iOS sends no `transcription` |
| `speech_reply` | Are spoken replies fast and listened to? | A reading ended. `trigger` is `voice_conversation`, `dictation` or `read_aloud`; `completed` is false when the user or a new turn stopped it; `first_audio_ms` from the start of the reading to its first sound, without the agent's turn; `audio_duration_seconds` of the parts that played. Failures: `load_failed` (the reply did not load), `speech_failed` |
| `speech_model_action` | Does the voice model download? | `action` `download` returned a ready model. `entry_point` is `settings` or `voice_conversation`; `duration_ms`; failures `download_failed` or `cancelled` |
| `speech_settings_action` | Is "Read replies aloud" used, and which voices? | The setting was saved. `action` is `read_replies_on`, `read_replies_off`, or `voice_changed` with `voice` (`F1`–`F5`, `M1`–`M5`) |
| `reaction_action` | Are reactions used? | Reaction operation completed |
| `hosted_site_action` | Can accounts publish, replace, and delete Hosted Sites? | A terminal Hosted Site operation result; site metadata is never sent |
| `hosted_server_upsell` | Does the hosted server offer lead to the plans without too many dismissals? | The offer shows, or the user selects "See plans" or dismisses it. `entry_point` is `routine_created`, `routines_list`, or `server_offline`; routine and server names are never sent. From web generation 2 the web app sends it too. "See plans" opens the plans with `entry_point: upsell` |
| `hosted_server_plans_action` | Do users who open the plans pick a plan, and where did they come from? | Desktop, web and mobile. `action`: `viewed`, `currency_changed`, `interval_changed`, `plan_selected`, `create_failed`, `payment_open_failed`, `retried`, `closed`, `join_opened`, or (mobile) `setup_opened`. `entry_point`: `server_rail`, `settings_billing`, `upsell`, `empty_state`, `checkout_resume`, `drawer`, `onboarding`, or (web, from the pricing page) `pricing_page`. Optional `plan`, `interval`, `currency`, `failure_code`. The checkout itself is the account service `checkout_started` with the same `entry_point` |
| `limit_reached` | How often does a limit stop a user, and what do they do next? | `kind` is `servers`, `members` or `license_users`; `action` is `shown`, `manage_clicked`, `confirmed`, `dismissed`, or `contact_clicked`. Optional `role` of the invited member |
| `license_action` | Do accounts buy and change licenses from the app? | The account service records the billing result. The app records `buy_opened`, `checkout_opened`, `users_change_requested`, `plan_change_requested`, `cancel_requested`, `cancel_kept`, `renewal_resumed`, and `over_limit_shown`. Optional fields include `result`, `direction` (`up` or `down` for a user count change) and `failure_code`. See the reminder actions below. |
| `license_action` with `entry_point: reminder` | Who sees the reminder and continues to checkout? | `reminder_shown` records a view. `reminder_dismissed` includes `dismiss_method` of `not_now`, `escape`, `outside`, or `other`. `buy_opened` records a click on Buy a license. `buy_dismissed` records a user closing the purchase dialog. `checkout_clicked` records the payment or trial button before validation. `checkout_opened` records the result of opening checkout. Use `billing_action` with `product: license` for payment results. |
| `sales_contact_clicked` | Where do users ask to talk to sales? | A contact sales link was opened. `entry_point` is `add_server`, `license`, `license_reminder`, or `members` |
| `billing_return_viewed` | Do users come back from Stripe with a completed payment? | The web app or the website showed the page after Stripe. `outcome` is `completed` or `cancelled`; `kind` is `plan`, `license` or `portal`. The website reads `kind` from the return address, which the account service sets from generation 11; an older return address has no `kind`. Its `screen_view` path is `/billing/return` with no query, so the Checkout Session ID is not sent. The page sends no `landing_viewed` and saves no first visit |
| `contact_form_submitted` | Does the website contact form reach us? | Website. `topic` is `setup`, `partnership`, `press` or `other` (an unknown topic is left out); `result` is `succeeded`, `failed` or `rate_limited`. The message, name and email are not sent |
| `usage_limit_action` | What do users do when a provider usage limit stops a turn? | `action`: `shown`, `model_switched` (with `to_provider` and `to_model`), or `waited`; `from_provider`. A custom agent model, and a model of an OpenCode custom provider, is sent as `custom` |
| `agent_template_action` | Are agent templates published, shared and installed? | `action`: `published`, `updated`, `unpublished`, `link_copied`, or `installed`; `result`; `entry_point` is `deep_link` or `in_app`. Mobile sends only `installed` with `entry_point: deep_link` |
| `mobile_connect_action` | Do users connect the phone app to the computer? | `action`: `code_shown`, `link_created`, `connected`, `cancelled`, `revoked`, or `link_revoked`; `result`; `failure_code` |
| `connector_action` | Which connectors are set up, and where do they fail? | `connector`: `slack`, `discord`, `telegram`, `whatsapp`, `github`, `onepassword`, `bitwarden`, or `protonpass`; `action`: `connect_started`, `connected`, `disconnected`, `enabled`, or `disabled`; `result`; `failure_code`. Account and workspace names are not sent |
| `computer_use_action` | Do users grant the Computer Use permissions? | `permission_opened` with `permission` `screen-recording` or `accessibility` |
| `help_link_opened` | Which help links are used? | `destination` is `discord`, `feedback`, `guides`, or `changelog` |
| `channel_action` | Are channels created and used? | `action`: `created`, `archived`, or `member_added`; `result` of the change. A failed refresh after a done change is not a failure. Channel names are not sent |
| `server_transfer_action` | Do server exports and imports work? | `action` is `export` or `import`; `result` (`cancelled` when the user closed the save dialog); `failure_code` `export_failed` or `import_failed` |
| `notification_settings_action` | Do mobile users keep notifications on? | Mobile. `action`: `enabled`, `disabled`, `preview_toggled`, `thread_replies_toggled`, `live_activities_toggled` (with `enabled`), or `permission_prompted` with `permission` `granted`, `denied` or `undetermined`, sent only when the system prompt shows |
| `live_activity_action` | Are iPhone Live Activities and Android Live Updates used? | Mobile. `action` is `started` or `ended`. A Live Activity left from an earlier launch that the app ends also sends `ended` |
| `usage_viewed` | Is the Usage view used? | Desktop and mobile. `scope` is `agent` or `server`. Desktop adds `range` (`7d`, `30d`, `90d`, `1y`) and `filtered` (an agent filter that the user selected); each change of these sends again |
| `analytics_preference_changed` | How many users turn product analytics off? | Desktop, web, mobile and extension. `enabled: false`, sent once before tracking stops. Turning analytics on sends nothing |
| `screen_view` | Which public website routes and articles are viewed in a session? | One safe view for `/`, `/join`, `/contact`, `/teams`, `/pricing`, `/download`, a `/download/<os>` page, a collection index, or a published article path, with allowlisted campaign tags and no hash |
| `landing_viewed` | How much qualified landing traffic arrives? | Non-automation production page view |
| `landing_download_clicked` | Which safe channel/placement drives downloads? | Allowlisted download link clicked. From the release with the Chrome extension card, the Chrome Web Store link reports `platform: chrome` |
| `landing_link_clicked` | Which public resources are useful? | Allowlisted public link clicked. From the release with the download pages, the Download link in the content-page header reports `destination: download_page`, not `download_section`. From the release with the contact form, `destination: contact` is a Contact link to `/contact`, and the X link reports `destination: x`. Before, both reported `contact` and opened X. From the release with the OpenBot for Teams section, its Contact us button reports `placement: teams_section`. From the release with the For Teams page, a link to `/teams` reports `destination: teams`, and a link inside that page reports `placement: teams_page`. From the release with the pricing page, a link to `/pricing` reports `destination: pricing`, and a link inside that page reports `placement: pricing_page` |
| `landing_download_selected` | Does the offered platform match the one taken? | The hero reports its detected platform once, then each manual change; `detected` separates the two |
| `content_article_opened` | Which news article or guide does a reader choose, and from where? | A link to a published article was clicked; `placement` separates an index card from the related row |
| `content_article_read` | Is an article read or abandoned? | The body reached `start`, `half`, or `end` in the viewport, at most once each per view. It measures position, not attention, and never elapsed time |
| `join_page_action` | Does the invitation web flow reach the app? | Anonymous view, download, or app-open action |
| `account_created` | How many new accounts start, and from which source? | The account service made a new account at a verified email sign-in. `sign_in_surface` is `desktop`, `mobile` or `web`. A web sign-in can add the `first_touch_*` properties |
| `account_attributed` | Which first website visit brought an account? | The account service saved the first touch of an account for the first time. `recorded_via` is `sign_in` or `checkout`, with the `first_touch_*` properties. Sent at most once for each account |
| `billing_action` | Do accounts start, pay for, change and keep paid plans? | `action`: `checkout_started`, `checkout_returned`, `checkout_expired`, `plan_started`, `payment_succeeded`, `payment_failed`, `payment_refunded`, `refund_failed`, `payment_disputed`, `dispute_lost`, `plan_changed`, `cancel_scheduled`, `cancel_withdrawn`, `plan_ended`, or `portal_opened`, as the account service stores it. Optional `plan`, `interval`, `currency`, `amount` (minor units of `currency`, from Stripe), `recovery`, and `flow` (Portal). `plan_started` can add `reactivated` (true when every earlier plan of the account had ended); `plan_ended` adds `end_reason` (`unpaid` after a failed payment, else `canceled`). `payment_succeeded` adds the `first_touch_*` properties when the account has a first touch at that time. The refund and dispute actions add `amount_usd`, `fx_rate` and `fx_date` (the rate of the refund or dispute date) when the amount is at least 1 USD cent. `refund_failed` comes only for a refund that was sent as `payment_refunded`. From account service generation 11, `product` is `server` or `license`. A server sends `plan`; a license sends `users` (1 to 10,000) and `interval: month`. `plan_changed` adds `direction` (`up` or `down`): a license by its users, a server by its monthly amount, or by the plan order when an amount is missing. `checkout_started` can add `entry_point` with the values of `hosted_server_plans_action`; a reopened Checkout that waits for payment sends `checkout_resume`. A license lifecycle event comes once for each stored change of the license, from a webhook or from the app's request, whichever stores it first. License payments and refunds come from Stripe invoices, as for servers |
| `revenue` | How much did accounts pay for servers, licenses and credits? | Verified paid invoices only. From account service generation 11, `product` is `server` or `license`, and a license adds `users`. `__revenue` and `amount_usd` in USD cents; `original_amount`, `original_currency`, `fx_rate`, `fx_date`, `plan`, `interval`, `payment_kind`, and optional `recovery` and `first_touch_*` properties. Revenue excludes tax. A paid credit invoice sends `product: credits`, the amount and currency fields, and available first-touch fields. Zero-amount invoices do not emit revenue. |
| `billing_snapshot` | What is recurring revenue at the sample time? | Daily aggregate without a profile. `snapshot_date`, `as_of`, `reported_at`, `currency`, `mrr`, `arr`, `overdue_mrr`, `paying_accounts`, `paid_servers`, `cancellations_scheduled`, `checkout_mature_accounts`, `checkout_converted_accounts`, `checkout_pending_accounts`, `skipped_subscriptions` (subscriptions left out because Stripe has no valid data for them). From account service generation 11, `mrr`, `arr`, `overdue_mrr` and `paying_accounts` count servers only; `license_mrr`, `license_accounts` and `licensed_users` count licenses; `total_mrr` and `total_arr` count both. `skipped_subscriptions` counts both. Money is USD cents. Never sum snapshots across days. |
| `billing_history` | What is the full payment and plan history of each subscription, for retention and payment segments? | From account service generation 25, one event for each stored payment fact and each stored change of a server plan or a license, with `source: live`, and one `state` event for each server subscription and license from the backfill (`apps/auth-api/scripts/billing-history-backfill.ts`), which also sends the earlier payment facts at their original time, with `source: backfill`. `event_key` is unique for each event: the payment fact key (`invoice:<invoice>:paid`, `invoice:<invoice>:failed:<attempt>`, `refund:<refund>:succeeded` or `failed`, `dispute:<dispute>:created` or `lost`), `sub:<subscription>:<action>:<change time ms>` for a plan change, or `state:<subscription>:<date>`. `action`: `payment_succeeded`, `payment_failed`, `payment_refunded`, `refund_failed`, `payment_disputed`, `dispute_lost`, `plan_started`, `plan_changed`, `cancel_scheduled`, `cancel_withdrawn`, `plan_ended`, or `state`. `product` is `server` or `license`. `subscription_id` (Stripe subscription), `invoice_id` (Stripe invoice) and `transaction_id` (the invoice, refund or dispute ID) when known. A server sends `plan`; a license sends `users`. `interval`, `currency` and `amount` (minor units of `currency`); a payment, refund or dispute adds `amount_usd`, `fx_rate` and `fx_date` when the USD amount is at least 1 cent. `status` (the Stripe subscription status), `period_end` (ISO time) and `cancel_at_period_end` (`true` or `false`) when known; backfilled payments have none of them. `payment_succeeded` adds `payment_kind` (`first_purchase`, `renewal` or `adjustment`); `payment_failed` adds `failure_reason`; `plan_ended` adds `end_reason`; `plan_changed` adds `direction`; `plan_started` adds `reactivated`. A property that is not known is left out. Use `event_key` to remove duplicates. This event does not change `billing_action` or `revenue`: do not sum it with them |
| `hosted_server_action` | Do paid hosted servers start, stay in use and come back, and how long does a start take? | `action`: `provisioned`, `ready`, `setup_failed`, `idle_stopped`, `woken`, `resized`, `plan_stopped`, `renewed`, or `deleted`, when the account service changes the server. Optional `plan`, `size`, `reason` (`create`, `message`, `restart`, `schedule` or `retention`) and `error` (an allowlisted hosted server error code). From account service generation 15, `ready` goes once for each start, when boat first reports the sandbox as usable after the account service asked for a create (`reason` `create`) or a resume (the reason of that wake). `duration_ms` is the time from that request to the report, from 0 to 2 hours; a start that took longer sends no event. The machine is then usable; OpenBot in it starts after that, so the user's whole wait is `hosted_start_wait_ms` on `system_remote_connect`. From account service generation 17, `provisioned`, `ready` and `setup_failed` have `machine`: `pool` for a machine of the Leaseweb pool, `boat` for a boat sandbox. A new server on a pool machine sends `provisioned` when it gets the machine and `ready` when OpenBot on the machine signs in, so that `duration_ms` has the start of OpenBot in it and is not the same measure as on boat: split the report by `machine`. A pool start that did not sign in sends `setup_failed` with `error` `start_failed` and `machine` `pool`, and then `provisioned` with `machine` `boat` |
| `hosted_pool_snapshot` | How many pool machines are free now, and how many are free in 7 and 30 days, in each location? | From account service generation 16, one snapshot each 5 minutes (until November 2026, each hour at minute 0), with one event for each `location` and `product` of the Leaseweb pool (`docs/hosted-servers.md#reuse-a-pool-machine`), and one with `location` and `product` `all`. `location` is a data center such as `AMS-01`, `all`, or `unknown` (a server names a machine that is not in the pool); `product` is such as `VPS02`, `all`, or `unknown`. Counts: `machines`, and one state for each machine: `free`, `to_reinstall`, `plan_ended`, `cancel_scheduled` and `in_use`; from generation 17, `ready` is the part of `free` that a new customer can get at once (`docs/hosted-servers.md#a-new-server-on-a-pool-machine`); `free_in_7d` and `free_in_30d` are the machines that are free in that time when no owner renews. No profile, server ID, machine ID or address is sent. No event when the pool has no machine |
| `server_usage_day` | How much is each server used, both hosted servers and servers that people run themselves, and who owns it? | From account service generation 26, one event for each server and each closed day (`day`, `time_zone` `Europe/Warsaw`), dated at noon UTC of that day, under the account ID of the server owner. `kind` is `hosted` (an OpenBot hosted server) or `self` (server mode or a server that the owner runs). `ai_tasks` is the number of turns that started on the server that day (a routine counts). `active_members` is the number of different members who used the server that day (a request that changes something, or typing; not a read). For each app kind (`phone`, `web`, `desktop`, `watch`, `extension`, `other`), `<kind>_members` is the number of different members who used the server from that kind of app that day, and `<kind>_messages` is the number of messages that members sent to agents, tasks, threads and channels from it. `other` is an app before this release or an app that sends no kind. `watch` counts a watch that connects to the server directly; a watch that sends through its phone counts as `phone`. A resent message with the same message ID counts once. A member who uses two apps counts in both, so the `_members` values can add up to more than `active_members`; the `_messages` values do not overlap. The owner's own use on the server computer, and typing from a session whose app is not known yet, count in `active_members` only, in no kind. Only a server sends it: hosted, server mode, or a local server; a plain desktop app does not. The server keeps the counts of the last 14 days in `server-usage.json` in its app data, and sends each closed day with the owner's session when an owner is signed in. The account service accepts a day only from the owner of the server and only up to 15 days back, and drops it when the owner's analytics answer is off. While the analytics switch of the server itself is off, the server counts nothing and drops its closed days. The event has no server ID, no member ID and no member account ID. `report_id` is the first 16 characters of a SHA-256 of the server ID and the day: it is the same for each send of one server's day and changes each day, so it does not link the days of a server. A retry after a lost response can send a day twice: count each `report_id` once, then sum over the servers of an owner. A server before this release sends nothing |
| `account_activity_snapshot` | How many different people use OpenBot each day, with each person counted once on all their computers, phones and servers? | From account service generation 20, one event for each closed day (`day`, `time_zone` `Europe/Warsaw`), dated at noon UTC of that day. It goes 15 minutes or more after the day ends. The account service deletes the rows of a day only after OpenPanel accepts the event, so a failed send goes again on the next cron run, and a day can have more than one event with the same total: use the largest `active_accounts` of the day, never the sum. `active_accounts` is the number of accounts that were active that day: the signed-in owner of a computer or server where a turn started (a routine counts), and each member with an account who used a server (a request that changes something, or typing; not a read). The host sends these account IDs to the account service once a day each, with the owner's session; the account service keeps only an owner and the active members of the owner's servers, saves one row for each account and day in D1, and deletes the rows of a day when OpenPanel accepts the total. A host with analytics off sends nothing. The account service keeps the owner unless the owner's analytics answer is off, and a member only when the member's own answer is on; turning analytics off deletes the account's rows, and rows older than 7 days are deleted without a total. A signed-out computer, a server that is not signed in, and a member who joined with a password and no account are not counted. No profile and no account ID are sent. A host before this release sends nothing, so the total is low until hosts update |
| `credit_action` | Who buys, moves and uses OpenBot credits, and on which models? | From account service generation 18, one event for each stored credit change. `action`: `checkout_started`, `purchased`, `checkout_expired`, `reversed` (a refund or a lost dispute took credits back), `moved`, `granted` (the free monthly credits of a license), `grant_expired` (unused free credits ended), `redeemed` (a credit code added free credits; the code and its ID are not sent; adds `code_uses`, `single` or `multi`, and the `campaign` of the code when it has one), `media_started`, `media_charged`, or `media_released`. `wallet` is `personal` or `server`; `credits` is the number of credits of the change, to 0.1. A checkout and a purchase add `currency` and `amount` (minor units of `currency`, from Stripe); `checkout_started` adds `early_start` (the buyer agreed to start before the withdrawal period ends); a reversal adds the refund or dispute `amount`. `moved` adds `direction` (`to_server` or `to_personal`); its `wallet` is the wallet that got the credits. The `media_*` actions add `model_id` and `kind` (`image` or `video`) of the generation. `media_started` comes when the provider accepted the job, with the held `credits` and the requested `resolution`, `duration_seconds`, `count` and `audio` when the request has them. `media_charged` has the charged `credits`; `media_released` (no charge) has the held `credits`; both add `credits_held` and `outcome` (`completed`, `failed`, `canceled`, `refused`, `abandoned` or `expired`). From generation 22, `media_released` with outcome `failed` or `refused` adds `reason`: `content_policy` (the provider refused the prompt or the input pictures for their content; outcome `refused`), `not_found` (the provider no longer knows the job), `no_output` (the job completed with no file), `unknown` (the provider sent no code), the error code of the media gateway when the provider refused the submit (outcome `refused`), or another safe lower-case error code of the provider. The provider message is never sent. Each event comes once, from the stored change, also when Stripe or the app sends the change again. A paid credit invoice also sends one `revenue` event. Free credits and wallet transfers do not add revenue. No prompt, job ID, server ID, Stripe ID or file is sent |
| `credit_code_redeem` | Do credit codes work, and does somebody guess or farm them? | From account service generation 19, one event for each try to redeem a credit code. `outcome`: `redeemed`, `invalid` (no such code), `disabled`, `expired`, `used_up` (no redemptions left), `redeemed_before` (this account used the code), `not_member` (the server wallet of a server where the account is not a member), or `rate_limited`. `wallet` is `personal` or `server`. `rate_limited` adds `limit`: `account_tries`, `network_tries`, `account_wrong`, `network_wrong` or `network_code`. When the code exists, the event adds `code_uses` (`single` or `multi`) and the `campaign` of the code when it has one; `redeemed` adds `credits`. No code, code ID, network address or server ID is sent |
| `system_remote_connect` | How long does this computer take to connect to a remote server, and which step is slow? | From host generation 15, when a connection attempt to a remote server makes its first request (`outcome` `connected`), and for the first attempt that fails after a connection, a cancel or the start (`outcome` `failed`). Later failed attempts send nothing; the next connection counts them in `failed_attempts`. A cancel sends nothing. `connection`: `first` (no attempt to that server connected earlier in this process) or `reconnect`. `session_kind`: `new`, `stored` or `reused` session. `last_phase`: the last step that finished (`start`, `session`, `ticket`, `bridge`, `signal-socket`, `signal`, `channels`, `auth`, `compatibility`, `sync`, `first-request`). `first_request`: `ok` or `error`. Milliseconds from the start of the attempt to the end of each step that finished: `session_ms`, `ticket_ms`, `bridge_ms`, `signal_socket_ms`, `signal_ms`, `channels_ms`, `auth_ms`, `compatibility_ms`, `sync_ms` and `first_request_ms` (the bridge runs beside the session and ticket requests, so the times are not in a fixed order). From host generation 25, `sync_ms` is the end of the first agent list sync on a host with live sync; a connection that reads the agent list over HTTP does not send it. `total_ms` is the attempt; `wait_ms` is from the first of the counted failed attempts (the same as `total_ms` when none failed). `hosted_start_wait_ms` is from the time this computer asked a hosted server to start until the connection. From host generation 21, `signal_home` is the Signal home that the ticket names, after the ticket step: the home id of `REMOTE_SIGNAL_HOMES` (today `a`, `b`, `us`, `au` or `sg`), `entry` when the ticket names no home (a host without a home uses the entry address, `signal.openbot.run` in production; the entry failover can move that name to another machine, so read `openbot_remote_signal_entry` for the machine at that time) or `other` when the claim is not a short lowercase name. The account service picks the home from the host's location, so a report by `signal_home` and the client `country` shows where a connection from a country goes and which step fails there. Times have two significant digits. No server ID, address, session, ticket or key is sent |
| `email_sent` | How much of the hourly quota of the SMTP mailbox (500 messages) does the account service use? | One event for each message that the account service tries to send by SMTP through the SMTP mailbox (`no_reply@openbot.run`; `hello@openbot.run` before the change to a no-reply sender), after its retries. When `no_reply@openbot.run` refuses with `rate_limited` and the overflow mailbox (`hello@openbot.run`) is set, the account service tries the overflow mailbox and sends one more event for the same message; the overflow mailbox has its own 500-message hourly quota. From account service generation 23, the account service also tries the second overflow mailbox (`signin@openbot.run`) and sends one more event for it. Since 2026-11-27 it tries `signin@openbot.run` before `hello@openbot.run`: `overflow_2` comes before `overflow` for the same message. From account service generation 24, it tries the third overflow mailbox (`sign@openbot.run`) after `signin@openbot.run` and before `hello@openbot.run`, with one more event. From account service generation 21, `mailbox` tells which mailbox the event is for: `primary` (`no_reply@openbot.run`) or `overflow` (`hello@openbot.run`), from generation 23 `overflow_2` (`signin@openbot.run`), and from generation 24 `overflow_3` (`sign@openbot.run`). Count the quota of each mailbox separately. The webhook delivery does not use the mailbox and sends none. `kind`: `sign_in_code`, `team_invite`, `contact`, `welcome` (the welcome email of the first server plan of an account), or, from account service generation 13, `license` (a license email, with replies to `licenses@openbot.run`: the first payment, a failed renewal payment, or the end of a license). From account service generation 30, `server_ready` identifies the notice to the owner of a new custom server. `result`: `accepted`; `rate_limited` (the mail server refused it for its sender limit); `unknown` (the send stopped after the server may have taken the message); or `failed` (also a message that a check stopped before the connection). Count `accepted` and `unknown` against the quota. From account service generation 29, `primary` is Amazon SES (`no_reply@openbot.run`, 50,000 messages a day and 14 a second), and the `overflow_*` mailboxes are the Private Email backup mailboxes: they also send after an SES `failed` result that another sender would not also get, not only after `rate_limited`. A new sign-in code goes in the same order as the first one. No `profileId`, address, name or content |
| `email_fallback_sent` | How often does Cloudflare Email Service send because the SMTP mailbox could not? | From account service generation 14. One event for each message that the account service sends through Cloudflare after its `email_sent` ended `rate_limited` or `failed` for a reason that any sender would not also refuse. From generation 27, a new sign-in code for an email that got one less than 10 minutes before also sends one, before any `email_sent` for that message (`reason` `resend`); count SMTP refusals only with `reason` `smtp_refused`. It does not send after an `unknown` SMTP result, because the recipient can already have the message. `kind` as on `email_sent`. `result`: `accepted`; `unknown` (no answer before the deadline); or `failed`. From account service generation 27, `reason` tells why Cloudflare sent it: `smtp_refused` (the SMTP mailboxes could not send it, as above) or `resend` (a new sign-in code for an email that got one less than 10 minutes before goes through Cloudflare first; SMTP sends it after a Cloudflare `failed` result, not after `unknown`). From account service generation 29, Cloudflare is always the last sender, also for a new sign-in code, and `reason` is always `smtp_refused`. These messages do not count against the mailbox quota. No `profileId`, address, name or content |
| `signal_capacity` | How near is the TURN relay to its allocation quota (`total-quota` in `remote/coturn/turnserver.conf`)? | One event every 5 minutes from each Signal host. `turn_host` (`turn.openbot.run`, `turn2.openbot.run` on the second Signal machine, `turn-us.openbot.run` in San Jose or `turn-au.openbot.run` in Sydney); `turn_allocations`, and `turn_allocations_udp`, `_tcp` and `_tls` for the client transports (0 when a transport has none); `signal_sockets` and `signal_peer_connections`. From generation 2, the generic webhook answers of the 5 minutes before: `webhook_answers_<status>` for `200`, `202`, `400`, `401`, `404`, `413`, `415`, `429` and `503`, `webhook_waits` (requests that Signal sent to a host and waited for), `webhook_slow_waits` (waits of 5 s or more) and `webhook_wait_ms_avg` (only when there was a wait). The first sample after the reporter starts sends no webhook values; a Signal restart starts the counts again. From generation 3, `network_in_bytes` and `network_out_bytes`: the public traffic of the machine since the last sent event, from the kernel counters of the interface of the default route. They are not in the first event after the reporter starts, and a sample that is not sent adds its traffic to the next one. Add them up for the traffic of a day or a month. From generation 4, `webhook_answers_504`: requests that Signal sent to a host that did not answer in time |
| `extension_installed` | How many browsers install or update the extension? | Extension. `reason`: `install` or `update`; an update adds `from_version` |
| `extension_opened` | How often is the side panel opened, and by signed-in users? | Extension. Once each time the side panel opens and has read its session. `signed_in` |
| `account_sign_in_completed` (extension) | Does extension sign-in work? | Extension. `method`: `web` (through openbot.run), `email`, or `app` (approved in the OpenBot app); `result`: `succeeded`, `failed` or `cancelled`; `failure_code`: `invalid_sign_in_code`, `invalid_company_sign_in_code`, `company_sign_in_required`, `auth_api_unavailable` or `unknown` |
| `account_sign_out` (extension) | Why do extension sessions end? | Extension. `reason`: `user` or `session_ended` (the account service ended the session) |
| `message_send` (extension) | Do users send messages from the side panel? | Extension. `target`: `chat`, `thread`, `new_thread` or `channel`; `result`: `succeeded` or `failed`. No text, agent or channel |
| `voice_transcription` (extension) | Does dictation in the side panel work? | Extension. `result`, `audio_duration_seconds`, and `empty: true` when the server found no words |
| `agent_action`, `channel_action`, `folder_action` (extension) | Do users make agents, channels and folders in the side panel? | Extension. `action`: `create` (agent) or `created` (channel, folder); `result`. No names |
| `agent_input_action` (extension) | Do users answer agent questions in the side panel? | Extension. `kind: prompt`, `decision: answered`, `result` |
| `x_reply_action` | Do X replies reach the X agent? | Extension. `action`: `queued` (the reply is in the outbox), `sent` (the server has it), `retry` (an attempt failed; `reached` says if it may have reached the server), `dropped` (too old to send) or `notification_opened`. `attempts` is the count of failed attempts before. No post, handle or address |
| `browser_sharing_action` | Do users remove the sites that they allowed? | Extension. `action`: `site_removed` (an "Always" site removed in the panel). No site |
| `browser_sharing_ask` | How do users answer the shared-tab questions? | Extension. `kind`: `site`, `password`, `payment`, `download` or `sign-in`; `choice`: `once`, `always`, `deny` or `timeout`. No site, agent or action detail |

## Privacy and runtime validation

Payloads are validated at runtime as well as by TypeScript. String enums are allowlisted, model and
version values use bounded safe formats, arrays are filtered and capped, and numeric values reject
non-finite, negative, or implausibly large inputs. Failure codes are static and allowlisted.

Never send message content, prompts, answers, generated content, search terms, URLs (a website is
reported only as its registrable domain), referrers, user-authored names such as a custom MCP server,
routine or skill name, file names, local paths, commands, credentials and API tokens, invitation
values, raw errors, or local identifiers. Model token counts are numbers, not credentials or
identifiers, and can be sent.
Website events use only the fixed paths `/`, `/join`, `/news`, and `/guides`, or the
path of an article published in `src/lib/news.ts` or `src/lib/guides.ts`. Article slugs are an
editor-authored closed set, not visitor input: `safeScreenPath` and the `slug` property check look
the slug up in those registries, and a path or slug that is not there reports `/` or is dropped
rather than passed through. Paths are followed by the allowlisted campaign tags `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and
`utm_term`. `landingCampaignPath` lowercases each tag and accepts at most 64 characters from
`[a-z0-9._-]`; a value outside that shape is dropped, not shortened, and no other query parameter or
hash is ever included. Session replay and automatic interaction capture remain disabled.

To check the desktop send paths, start the dev app with
`OPENBOT_ANALYTICS_CAPTURE_URL=http://localhost:47321 bun run dev`, then run
`bun run test:analytics-redaction -- --allow-mutations`. The app sends its analytics and failure
reports to that local capture server instead of OpenPanel. The script seeds a secret marker into an
agent, an MCP server, a routine and browser addresses, and checks that no captured request holds it.
It writes `.openbot-build/analytics-redaction-e2e/report.json`. A packaged build ignores the setting,
and only a loopback `http:` origin is accepted.

## Required dashboards

1. Product Health: weekly meaningful accounts, successful-turn rate, P50/P90 duration, and failures
   by provider/model/app version.
2. Activation: app opened, onboarding completed, provider available, agent created, message sent,
   and first successful user-originated turn.
3. Retention: W1 and W4 return to another successful user-originated turn.
4. Growth: landing view to download and invitation view to open/download, plus engaged sessions that
   contain a download click, an allowlisted public-link click, or an invitation open/download action;
   segment only by coarse acquisition source, placement, and platform.
   Content: article screen views, `content_article_opened` by placement, `content_article_read` at
   `end` over `start` per article, and the share of sessions that reach a download after an article.
   Download offer: `landing_download_selected` with `detected = true` against the platform of the
   following `landing_download_clicked`, which shows how often the detected platform is corrected.
5. Reliability: failed outcomes, safe failure codes, P90/P99 durations, and update/provider health.
6. Token usage: the sum of `total_tokens` and of each count on `system_token_usage`
   (`surface = desktop_host`, generation 9 and later), by provider, model, `agent_source`, `agent_listing`,
   `origin`, and day. Use `system_turn_completed` for totals per turn, and show the count of
   `token_usage = unknown` turns as its own value, not as 0. Claude counts from `app_version`
   0.47.1 and earlier are too high: the first turn after a Claude process resumed a session counted
   the whole session again. Leave out `provider = claude` rows from those versions, or show them
   apart.
7. Monetization funnel: `hosted_server_upsell` `see_plans` → `hosted_server_plans_action` `viewed`
   → `plan_selected` → account service `checkout_started` → `plan_started`, by `entry_point`. Add
   `limit_reached` by `kind` and `action`, and `sales_contact_clicked` by `entry_point`. Client
   steps use `surface` `desktop`, `web` and `mobile` at their current generations; the checkout
   steps use `account_api` generation 11 and later.
8. Licenses: `license_action` steps against account service `billing_action` with
   `product = license` (`checkout_started`, `plan_started`, `plan_changed` by `direction`,
   `cancel_scheduled`, `plan_ended`), license `revenue`, and the license fields of `billing_snapshot`.
9. Activation steps: `onboarding_step` `viewed` per `step` over the first step, by `path` and
   surface, then `onboarding_completed`, `provider_action` `connect_completed` by `method`, and the
   first `message_send`.
10. Dev: `email_sent` with `result` `accepted` or `unknown` per hour by `kind`, against the
    500-message hourly limit of the mailbox, and all results per hour by `result`. OpenPanel counts clock hours, but the mail server counts
    the last 60 minutes, so two hours below the limit can still go above it together. Add
    `email_fallback_sent` per hour by `result`: the messages that Cloudflare sent instead.
11. Dev: `signal_capacity` (`surface = signal`) per hour: the largest `turn_allocations` by
    `turn_host` against the `total-quota`, the largest per transport, and the largest
    `signal_sockets` and `signal_peer_connections`. coturn adds relayed bytes to its metrics only
    when an allocation closes, so the event has no live traffic value. From generation 2, the sum of
    `webhook_answers_429` and `webhook_answers_503` per hour shows senders that the relay or the hosts
    refused, and `webhook_wait_ms_avg` the host answer time. From generation 3, the sum of
    `network_in_bytes` and of `network_out_bytes` per day by `turn_host` ("Public traffic per Signal
    host"). The values are the traffic of the whole machine: `turn.openbot.run` and
    `turn2.openbot.run` share their machines with other services, so their values are not only Signal.
12. Performance: `hosted_server_action` `ready` (`account_api` generation 15 and later) average
    and maximum `duration_ms` by `reason` and the count per day; `system_remote_connect`
    (`desktop_host` generation 15 and later) average `total_ms`, `wait_ms` and
    `hosted_start_wait_ms`, the average time of each step, and the `failed` share by `last_phase`;
    `system_startup` `workspace_ready_ms` by `host_kind`. Percentiles come from
    `scripts/openpanel-sql.ts`.
13. Ops, "Server pool": `hosted_pool_snapshot` (`account_api` generation 16 and later). `free`,
    `free_in_7d` and `free_in_30d`, and the machines taken, by `product` and by `location` and
    `product`. `ready` (generation 17 and later) is not on the dashboard yet. The Worker sends one snapshot each 5 minutes. Each report is a bar with the `max`
    metric, the minute interval and a 30-minute range: a longer interval adds up more than one
    snapshot (`docs/hosted-servers.md#reuse-a-pool-machine`).
14. Ops, "Credits": `credit_action` (`account_api` generation 18 and later). Sum of `credits` with
    `action` `media_charged` by profile, by `model_id` and by `kind` answers who uses the most
    credits and on what; `media_released` by `outcome` shows failed and refused generations, and by `reason` (generation 22 and later) why they failed. Sum of
    `credits` with `action` `purchased` by profile and by `currency` shows the buyers; `granted`
    against `grant_expired` shows how much of the free monthly credits is used. From generation 19,
    sum of `credits` with `action` `redeemed` by `campaign` and `wallet` shows what credit codes
    give; `credit_code_redeem` by `outcome`, by `limit` (`rate_limited` only) and refused tries by
    profile show guessing and abuse. `system_credit_media`
    (`desktop_host` generation 22 and later) by `media_model`, by `provider` and `model`, and by
    `outcome` shows which agents use credits, on which models, and how often a card stops them;
    `credits_card_action` (`desktop` and `web` generation 14 and later) by `card` and `action` counts
    the card buttons.

Every dashboard must filter by the intended `surface` and that surface's current
`event_schema_version`. Website bounce
uses OpenPanel's standard single-`screen_view` definition. Do not emit synthetic screen views to
change it; use the engaged-session report for meaningful landing activity.

## Campaign attribution and processing delay

OpenPanel takes `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term` from the
query of the reported path on the event that creates the session. The landing surface sends two
events concurrently on the first page load, so the path carries the campaign tags on every event and
attribution does not depend on which request arrives first.

Sessions are written through OpenPanel's session buffer, which flushes in batches on an interval.
Campaign rows therefore appear after that flush rather than immediately; events are buffered, never
dropped. Attribution is recorded once per session: a visitor who arrives without campaign tags and
navigates to a campaign link later stays on the original session's attribution, and sessions that
were recorded before this behavior shipped are not re-attributed.

## First-touch attribution

A campaign session ends before most visitors make an account or pay. To link a payment to its first
visit, the website saves the first visit of each browser and the account service keeps it on the
account.

1. A production website page saves `openbot.first-touch.v1` in the browser's `localStorage` once:
   the `acquisition_source`, the `source_platform`, the first screen path, the UTC day, and the
   allowlisted campaign tags of that visit. A later visit does not replace it. After 90 days it is not
   read, and the next visit replaces it.
2. A sign-in in the web client (`/app`) sends it with the email code. A desktop checkout returns to
   `/billing/return?checkout=<Checkout Session ID>`, and that page sends it with the session ID. The
   account service accepts the session ID only for a checkout that it saved in the last 24 hours.
3. The account service checks every value again, saves the first value it gets for an account in the
   D1 table `account_attribution`, and sends `account_attributed`. It never replaces a saved value.
4. Later `payment_succeeded` and `revenue` events copy the saved value as `first_touch_*`
   properties.

The `first_touch_*` properties are `first_touch_source`, `first_touch_platform`,
`first_touch_landing_page`, `first_touch_date`, and the optional `first_touch_utm_source`,
`first_touch_utm_medium`, `first_touch_utm_campaign`, `first_touch_utm_content`, and
`first_touch_utm_term`. They use the same allowlists as the website properties.

Limits:

- A desktop or mobile sign-in has no browser storage, so it has no first touch until a desktop
  checkout return page sends one. The phone app does not send one.
- A browser that blocks storage, or a visitor who signs up in a different browser, gives no first
  touch.
- The first payment can be processed before the checkout return page sends the first touch. Then that
  `payment_succeeded` and `revenue` have no `first_touch_*` properties. Use `account_attributed`,
  which has the same `profileId`, to join them.
- An account made before generation 10 gets a first touch only at a later web sign-in or desktop
  checkout, and that visit can be later than its real first visit.

## Business metric mapping

The reporting team asked for these metrics. The events keep their released names; this table gives
the OpenPanel event and filter for each one. `user_id` is always the OpenPanel `profileId`, which is
the OpenBot account ID. Filter each row by its `surface` and that surface's current
`event_schema_version`.

| Metric | OpenPanel event and filter | Notes |
|---|---|---|
| `page_view` | `screen_view`, `surface = landing` | OpenPanel adds the session, the referrer and the entry page. The path carries the allowlisted `utm_*` tags |
| UTM, referrer, landing page | Session properties of `screen_view`; `acquisition_source` and `source_platform` on landing events | Session-scoped. For an account, use `first_touch_*` |
| `account_created` / `sign_up` | `account_created`, `surface = account_api` | `sign_in_surface` names the app |
| Sign in | `account_sign_in_completed`, `result = succeeded` | Desktop, and mobile from generation 3. The web app does not send it |
| `onboarding_completed` | `onboarding_completed`, `surface = desktop` or `mobile` | `preferred_provider` and `path` on desktop; `skipped` on both. `onboarding_step` gives the steps |
| First value action | First `system_turn_completed` with `origin = user` and `status = completed` for a `profileId` | The product metric |
| Engagement work | `system_turn_completed`, `origin = user` | `status` gives success or failure |
| `agent_action` | `agent_action` | `result` is `succeeded` or `failed`; `failure_code` on failure |
| Trial started | None | OpenBot has no trial period |
| Checkout started | `billing_action`, `action = checkout_started` | `product` is `server` or `license`; `entry_point` names where the plans were opened |
| `subscription_started` | `billing_action`, `action = plan_started` | `reactivated = true` is a return after churn |
| `subscription_canceled` | `billing_action`, `action = cancel_scheduled` | The plan stays open to the end of the period. `cancel_withdrawn` reverses it |
| `subscription_expired` | `billing_action`, `action = plan_ended` | `end_reason` is `canceled` or `unpaid` |
| `subscription_reactivated` | `billing_action`, `action = plan_started`, `reactivated = true` | |
| `payment_succeeded` | `billing_action`, `action = payment_succeeded` | Minor units of `currency` |
| Revenue | `revenue` | `__revenue` in USD cents, with `plan`, `interval`, `payment_kind` and `original_currency` |
| Payment failed | `billing_action`, `action = payment_failed` | |
| Refund | `billing_action`, `action = payment_refunded` | `amount_usd` in USD cents. A later `refund_failed` gives the same amount back. A refund that fails first sends neither |
| Chargeback | `billing_action`, `action = payment_disputed`; `dispute_lost` when the bank keeps the money | Only `dispute_lost` and `payment_refunded` reduce revenue |
| Net revenue from servers and licenses | Filter to server and license revenue, including older events with no product. Subtract `amount_usd` of `payment_refunded` and `dispute_lost`, and add `refund_failed` | `revenue` itself is never negative |
| Attribution to payment | `account_attributed` joined on `profileId` to `revenue`, or `first_touch_*` on `revenue` | See "First-touch attribution" |

## Quality checks

- Anonymous SDK requests must not contain `profileId` after any account was identified.
- Every identified profile request contains the central account ID and normalized email.
- Website `screen_view` events contain only an allowlisted path and allowlisted campaign tags, never
  an invitation query or a hash.
- A campaign link produces a session whose `utm_source`, `utm_medium`, and `utm_campaign` match the
  link, instead of `Direct / Not set`.
- A duplicate host turn start produces one `system_turn_started` event.
- A routine run or tool use replayed from history after a restart produces no event. A workflow run
  that started before a restart and ends after it produces no event.
- A known stored turn origin wins over a completion payload whose origin is `unknown`.
- `system_turn_completed` never exceeds starts for the same reporting window without a documented
  process restart boundary.
- Provider conversion uses `connect_completed`, never resolution of the initial connect IPC.
- An update status with phase `error` or `unsupported` is a failed action.
- Dashboard counts and profile assignment are smoke-tested after each analytics schema deployment.
- A new web sign-in after a campaign visit produces one `account_created` and one
  `account_attributed` with the same `first_touch_utm_campaign`. A second sign-in produces neither.

## Reliable error reports

The three failure events above use a separate local queue and explicit HTTP transport. Other
product events keep their existing delivery behavior. Only production clients collect reports.
The browser app uses `surface: web` and `platform: web`; it enables collection only on
`https://openbot.run`. Each surface accepts a report up to its current generation, so a report from
an earlier generation that is still in the queue is sent. Marketing remains `landing` and does not send app notification events.

A report carries a fixed `operation`, `source`, `severity`, and `cause_code`. Notifications also
carry `presentation` (`toast`, `banner`, or `alert`). Host failures retain `failure_code` and
`area`, with available provider, model, reasoning effort, and turn origin. Context is captured
when a turn starts. Account changes invalidate pending scopes; an anonymous report is never
assigned to a later account. A known structured provider code takes precedence over a narrow
message match. Unrecognized causes stay `unknown`. `invalid_upload_request` means the provider
reported that failure; it does not establish why the upload was rejected.

### Cause codes

`cause_code` is one of a fixed list. The host takes it from structured data first: the ACP error
code, a flavor's error name (such as OpenCode `errorName`), an HTTP status in the error data or at
the start of a Pi error, the stop reason, or the kind of failure the host saw. Message rules are a
fallback for errors that have no structured field. A refusal cause from an HTTP status
(`invalid_request`, `permission`, `not_found`) yields to a more specific message rule.

| Code | Meaning |
| --- | --- |
| `authentication` | The sign-in or key is missing, not valid, or expired |
| `permission` | The provider or the system refused access |
| `rate_limit` | Too many requests in a short time |
| `usage_limit` | A plan or free quota is used up |
| `billing` | Payment is required or the credits are used up |
| `network` | The provider cannot be reached |
| `timeout` | No answer in time |
| `stalled` | OpenBot ended a turn that sent no update for the stall time. A backup model does not start, because the prompt can still run |
| `storage` | A local disk failure |
| `not_found` | A resource that is not a model is missing |
| `conflict` | A state conflict (HTTP 409) |
| `provider_unavailable` | The provider is down or overloaded (HTTP 5xx) |
| `context_too_long` | The prompt is larger than the model context |
| `model_not_found` | The model does not exist or has no route |
| `invalid_request` | The provider refused the request as not valid |
| `content_blocked` | A safety filter or a refusal stopped the answer |
| `turn_limit` | The turn reached its token or request limit |
| `empty_answer` | The provider ended the turn with no visible answer |
| `provider_internal_error` | The provider reported an internal error (JSON-RPC -32603, bad output) |
| `provider_exited` | The provider process stopped |
| `invalid_upload_request`, `attachment_type_unsupported`, `attachment_too_large`, `attachment_upload_failed` | Attachment failures |
| `cancelled` | The turn or request was cancelled |
| `unknown` | No rule matched |

Codes from `context_too_long` to `provider_exited`, and `stalled`, start at host generation 13. The message rules
are shared, so desktop, web and mobile reports at earlier generations can also contain them.
`rate_limit`, `usage_limit`, `billing`, `authentication`, `network`, `timeout` and
`provider_unavailable` are user or provider limits; other codes are more likely OpenBot failures.

The random `report_id` identifies this report only. It is not a chat, agent, turn, file, or server
identifier. Reports contain no message, toast text, exception text, stack trace, command, prompt,
file name, path, or arbitrary provider code. Both disk reads and new reports pass the same
allowlist before a send. Public model families retain their model ID; other model IDs report
`custom`, and custom ACP agent model IDs are omitted. Notifications that have only display text
can report an `unknown` cause. SDK path and referrer capture are not used for these requests.

Host and mobile queues use local files; desktop renderer and web queues use IndexedDB. Web Locks
serialize browser reads, writes, and sends across tabs. Browsers without Web Locks cannot send
these reports. Reports use the app version from the build that captured the event. Each queue holds at most 1,000 reports,
1 MiB, and seven days. Expired reports and then the oldest reports are removed at these limits.
A successful write must finish before a send. Only HTTP 200 or 202 acknowledges delivery. Failed
reports remain queued and move behind other reports, so one refused report cannot block them.
Requests have a 10-second deadline. Retries use exponential delays from one second to five minutes,
with jitter. Startup, browser network recovery, mobile foreground, and mobile host reconnection
also trigger a retry. Host retries continue while its process runs.

Each surface queue belongs to one account or to an anonymous session. A stored queue from another
account is discarded at startup. Opt-out and account changes cancel active sends and clear queued reports. Re-enabling does not
restore discarded reports. The browser has its own local setting under account settings. Missing
settings use the enabled default; malformed or unreadable settings disable reporting. Storage
and transport failures are silent. No report can be guaranteed after disk failure, storage
removal, expiry, opt-out, or a crash before the first write. Delivery is at least once: if an
accepted request loses its response, a retry can send the same `report_id` again.

### Reliability report definition

Filter each surface to its current schema generation. Group failures by surface, app version,
provider, model, operation, and cause. Show `unknown` causes as their own group. Count distinct
`report_id` values for durable failure events when the query supports it; never sum
`notification_shown` with `system_operation_failed` as one failure count. Notifications count
user presentations, and host events count local failures. The same failure can have both.
Compare failed turns against existing `system_turn_completed` outcomes for a turn failure rate.
Track notification counts separately by severity and presentation. No external alerts are added.

Live project access, dashboard creation, and production delivery must be verified after
deployment.
