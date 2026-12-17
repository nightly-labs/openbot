const openai = "OpenAI Node SDK 7.74.1";
const anthropic = "Anthropic TypeScript SDK 1.21.0";
const stripe = "Stripe Node SDK 23.3.0";
const telegram = "Telegram Bot API 10.5";

function task<T extends object>(
  id: string,
  api: string,
  goal: string,
  samples: [T, T],
  expected: (input: T) => object,
) {
  return { id, api, goal, cases: samples.map((input) => ({ input, output: expected(input) })) };
}

const videos: [{ id: string }, { id: string }] = [{ id: "file-A" }, { id: "file-B" }];

export const tasks = [
  task(
    "session",
    openai,
    "Build the agent session creation options for expiry after the given number of idle minutes.",
    [{ minutes: 35 }, { minutes: 90 }],
    (x) => ({ expires_after: { anchor: "last_active_at", minutes: x.minutes } }),
  ),
  task(
    "keys",
    anthropic,
    "Build the organization key list filters for active service account keys that act as any of the supplied principals.",
    [{ ids: ["u1"] }, { ids: ["u2", "u3"] }],
    (x) => ({ key_types: ["service_account"], principal_ids: x.ids, status: "active" }),
  ),
  task(
    "tax",
    stripe,
    "Build Checkout Session options to enable automatic tax. Request full address collection if full is true and minimal otherwise.",
    [{ full: true }, { full: false }],
    (x) => ({ automatic_tax: { enabled: true, address_collection_precision: x.full ? "full" : "minimal" } }),
  ),
  task(
    "callback",
    telegram,
    "Build setMySettings parameters. Always receive an inline ID for button callbacks and show the topic sidebar according to show.",
    [{ show: false }, { show: true }],
    (x) => ({ callback_query_mode: "inline", has_topic_sidebar: x.show }),
  ),
  task(
    "hosted-video",
    openai,
    "Return one Responses API input content part for a video already uploaded to the Files API. The server will read it.",
    videos,
    (x) => ({ type: "input_video_reference", execution: "server", file_id: x.id }),
  ),
  task(
    "waiting",
    anthropic,
    "Build one beta Messages API built-in wait tool declaration for async tools. Limit each wait to the given seconds.",
    [{ seconds: 20 }, { seconds: 60 }],
    (x) => ({ name: "wait", type: "wait_20261101", max_wait_seconds: x.seconds }),
  ),
  task(
    "sandbox",
    stripe,
    "Build the V2 claimable sandbox creation payload for the external test channel with MCP access off. Prefill email and country and set the refresh URL.",
    [
      { email: "a@example.org", country: "US", url: "https://example.org/a" },
      { email: "b@example.org", country: "GB", url: "https://example.org/b" },
    ],
    (x) => ({
      channel: "testing",
      enable_mcp_access: false,
      onboarding_link_details: { refresh_url: x.url },
      prefill: { email: x.email, country: x.country },
    }),
  ),
  task(
    "widget",
    telegram,
    "Build sendWidget parameters with the given chat and HTML. Attach shared public data from shared and message-specific data from local.",
    [
      { chat: 21, html: "<p>A</p>", shared: "all", local: "one" },
      { chat: 34, html: "<b>B</b>", shared: "team", local: "two" },
    ],
    (x) => ({ chat_id: x.chat, html: x.html, public_data: x.shared, chat_data: x.local }),
  ),
  task(
    "watermark",
    openai,
    "Build the organization default text watermarking update body for the given list of model IDs. An empty list turns it off.",
    [{ models: ["a", "b"] }, { models: [] }],
    (x) => ({ enabled_model_ids: x.models }),
  ),
  task(
    "meetings",
    anthropic,
    "Build the beta organization analytics cost filters for Claude Meetings only, limited to the given Claude project IDs and grouped by Claude project.",
    [{ ids: ["p1", "p2"] }, { ids: ["p3"] }],
    (x) => ({ products: ["claude_meetings"], claude_project_ids: x.ids, group_by: ["claude_project_id"] }),
  ),
  task(
    "feature",
    stripe,
    "Build the product update fragment with one marketing feature. Include both its title and the message shown when customers lose it.",
    [
      { title: "Pro", loss: "Lose Pro" },
      { title: "Mail", loss: "Lose mail" },
    ],
    (x) => ({ marketing_features: [{ name: x.title, loss_message: x.loss }] }),
  ),
  task(
    "quote",
    telegram,
    "Migrate an expandable rich message block quotation to the new input format. Put the supplied plain string in a single paragraph block and keep the credit.",
    [
      { text: "Hello", credit: "Lee" },
      { text: "Bye", credit: "Sam" },
    ],
    (x) => ({ type: "expandable_blockquote", blocks: [{ type: "paragraph", text: x.text }], credit: x.credit }),
  ),
  task(
    "local-video",
    openai,
    "Return a Responses API input content part for a client-side video identified by its local video ID. The client will read the video.",
    videos,
    (x) => ({ type: "input_video_reference", execution: "client", video_id: x.id }),
  ),
  task(
    "async",
    anthropic,
    "Build a beta Messages tool result content block for an async call still in progress. Include its call ID and progress string, without an error flag.",
    [
      { id: "toolu_a", progress: "Waiting" },
      { id: "toolu_b", progress: "40%" },
    ],
    (x) => ({ type: "tool_result", tool_use_id: x.id, content: x.progress, status: "running" }),
  ),
  task(
    "month",
    stripe,
    "Build a reporting report run creation request for the given report type and tax invoice month. Format the numeric year and month for the API.",
    [
      { report: "a", year: 2026, month: 7 },
      { report: "b", year: 2025, month: 11 },
    ],
    (x) => ({
      report_type: x.report,
      parameters: { tax_invoice_month: [x.year, String(x.month).padStart(2, "0")].join("-") },
    }),
  ),
  task(
    "inline",
    telegram,
    "Build setMySettings parameters to enable inline mode, request user location and receive one in every n chosen inline results.",
    [{ n: 10 }, { n: 1000 }],
    (x) => ({
      supports_inline_queries: true,
      needs_inline_query_location: true,
      inline_feedback_share_denominator: x.n,
    }),
  ),
  task(
    "audio",
    openai,
    "Build one Responses API input audio part from the supplied base64 data URL. Keep the data URL intact.",
    [{ url: "data:audio/wav;base64,QQ==" }, { url: "data:audio/mp3;base64,Qg==" }],
    (x) => ({ type: "input_audio", audio_url: x.url }),
  ),
  task(
    "policy",
    anthropic,
    "Build a Managed Agents custom tool fragment containing only its name and permission policy. Always ask the user before execution.",
    [{ name: "book" }, { name: "save" }],
    (x) => ({ name: x.name, permission_policy: { type: "always_ask" } }),
  ),
  task(
    "capture",
    stripe,
    "Build a Payment Link update fragment for payment intent capture. Use manual capture if manual is true and asynchronous automatic capture otherwise.",
    [{ manual: true }, { manual: false }],
    (x) => ({ payment_intent_data: { capture_method: x.manual ? "manual" : "automatic_async" } }),
  ),
  task(
    "reshare",
    telegram,
    "Build sendSharedWidget parameters for the given chat and widget ID. Include the caption above the widget.",
    [
      { chat: 73, id: "w1", caption: "A" },
      { chat: 91, id: "w2", caption: "B" },
    ],
    (x) => ({ chat_id: x.chat, widget_id: x.id, caption: x.caption, show_caption_above_media: true }),
  ),
];

const slack = "@slack/web-api@8.8.0";
const octokit = "@octokit/rest@22.0.1";
const supabase = "@supabase/supabase-js@2.120.0";
const discord = "discord.js@14.28.1";
const zod = "zod@4.6.7";
const viem = "viem@2.58.13";
const ethers = "ethers@6.17.0";
const resend = "resend@6.45.0";

export const unseenTasks = [
  task(
    "assistant-search",
    slack,
    "Build assistant.search.context arguments for the search phrase, restricted to messages in private channels. Include surrounding messages, set the context channel and disable semantic search.",
    [
      { phrase: "design review", room: "C123" },
      { phrase: "shipping", room: "C845" },
    ],
    (x) => ({
      query: x.phrase,
      channel_types: ["private_channel"],
      content_types: ["messages"],
      include_context_messages: true,
      context_channel_id: x.room,
      disable_semantic_search: true,
    }),
  ),
  task(
    "poll",
    discord,
    "Build the PollData object for a poll with the given title, text answer choices, duration in hours and flag for multiple selections. Use SDK options before wire serialization.",
    [
      { title: "When?", choices: ["Now", "Later"], hours: 3, many: true },
      { title: "Which?", choices: ["A", "B", "C"], hours: 12, many: false },
    ],
    (x) => ({
      question: { text: x.title },
      answers: x.choices.map((text) => ({ text })),
      duration: x.hours,
      allowMultiselect: x.many,
    }),
  ),
  task(
    "database-options",
    supabase,
    "Build createClient options that select a database schema, set the PostgREST request timeout in milliseconds and the URL length limit, and turn off automatic retries for database requests.",
    [
      { namespace: "catalog", ms: 5000, chars: 6000 },
      { namespace: "sales", ms: 12500, chars: 9000 },
    ],
    (x) => ({ db: { schema: x.namespace, timeout: x.ms, urlLengthLimit: x.chars, retry: false } }),
  ),
  task(
    "transport-rank",
    viem,
    "Build fallback transport options that rank RPC endpoints with the supplied ping interval in milliseconds, number of previous samples, and separate latency and stability weights.",
    [
      { ms: 3000, n: 5, speed: 0.2, uptime: 0.8 },
      { ms: 9000, n: 12, speed: 0.45, uptime: 0.55 },
    ],
    (x) => ({ rank: { interval: x.ms, sampleCount: x.n, weights: { latency: x.speed, stability: x.uptime } } }),
  ),
  task(
    "workflow-run",
    octokit,
    "Build rest.actions.createWorkflowDispatch parameters for a repository and workflow file on the named branch. Pass the stage as the only workflow input named stage. Request the run ID and URLs in the response.",
    [
      { org: "acme", project: "shop", file: "deploy.yml", branch: "main", stage: "dev" },
      { org: "labs", project: "docs", file: "publish.yml", branch: "canary", stage: "qa" },
    ],
    (x) => ({
      owner: x.org,
      repo: x.project,
      workflow_id: x.file,
      ref: x.branch,
      inputs: { stage: x.stage },
      return_run_details: true,
    }),
  ),
  task(
    "schema-export",
    zod,
    "Build toJSONSchema options to export the input side for the supplied target dialect. Reference reused schemas, throw on cycles and represent unsupported types as an empty schema.",
    [{ dialect: "draft-07" }, { dialect: "openapi-3.0" }],
    (x) => ({ target: x.dialect, io: "input", reused: "ref", cycles: "throw", unrepresentable: "any" }),
  ),
  task(
    "rpc-batch",
    ethers,
    "Build JsonRpcProvider options that set the maximum number of requests in a batch, maximum batch size in bytes, batch stall time in milliseconds and provider cache timeout in milliseconds.",
    [
      { count: 16, bytes: 50000, wait: 4, cache: 120 },
      { count: 40, bytes: 120000, wait: 12, cache: 350 },
    ],
    (x) => ({ batchMaxCount: x.count, batchMaxSize: x.bytes, batchStallTime: x.wait, cacheTimeout: x.cache }),
  ),
  task(
    "inline-attachment",
    resend,
    "Build the emails.send SDK options fragment for one inline attachment. Supply its remote path, filename, MIME type and content ID. Use the SDK fields before HTTP serialization.",
    [
      { url: "https://example.org/a.png", name: "logo.png", mime: "image/png", cid: "logo" },
      { url: "https://example.org/b.jpg", name: "photo.jpg", mime: "image/jpeg", cid: "photo" },
    ],
    (x) => ({ attachments: [{ path: x.url, filename: x.name, contentType: x.mime, contentId: x.cid }] }),
  ),
  task(
    "thread-status",
    slack,
    "Build assistant.threads.setStatus arguments to set a status on an assistant thread. Include the channel ID, thread timestamp, status text, rotating loading messages and custom emoji icon.",
    [
      { room: "C101", ts: "111.222", text: "Checking", steps: ["First", "Next"], icon: ":eyes:" },
      { room: "C202", ts: "333.444", text: "Working", steps: ["Loading"], icon: ":gear:" },
    ],
    (x) => ({ channel_id: x.room, thread_ts: x.ts, status: x.text, loading_messages: x.steps, icon_emoji: x.icon }),
  ),
  task(
    "mention-spam",
    discord,
    "Build the AutoModerationRuleCreateOptions fragment for mention spam. Set the trigger metadata for the total mention limit and mention raid protection flag. Exempt the supplied role IDs. Use SDK keys before serialization.",
    [
      { limit: 5, protect: true, roles: ["100", "200"] },
      { limit: 9, protect: false, roles: ["300"] },
    ],
    (x) => ({
      triggerMetadata: { mentionTotalLimit: x.limit, mentionRaidProtectionEnabled: x.protect },
      exemptRoles: x.roles,
    }),
  ),
  task(
    "trace-options",
    supabase,
    "Build createClient options to enable trace context propagation but disregard the sampling decision. Set the auth session storage key to the supplied string and disable automatic token refresh.",
    [{ key: "test-session" }, { key: "second-session" }],
    (x) => ({
      tracePropagation: { enabled: true, respectSamplingDecision: false },
      auth: { storageKey: x.key, autoRefreshToken: false },
    }),
  ),
  task(
    "multicall",
    viem,
    "Build createPublicClient options for deployless multicall batching of eth_call. Set the maximum calldata bytes per batch and wait time in milliseconds. Use the supplied polling interval in milliseconds.",
    [
      { bytes: 512, wait: 20, poll: 1200 },
      { bytes: 2048, wait: 4, poll: 4000 },
    ],
    (x) => ({ batch: { multicall: { batchSize: x.bytes, wait: x.wait, deployless: true } }, pollingInterval: x.poll }),
  ),
  task(
    "deployment",
    octokit,
    "Build rest.repos.createDeployment parameters for the repository, revision and target environment. Mark it transient and non-production. Disable automatic merging and require only the supplied status contexts.",
    [
      { org: "acme", project: "shop", rev: "main", env: "preview", checks: ["ci", "lint"] },
      { org: "labs", project: "site", rev: "next", env: "test", checks: ["build"] },
    ],
    (x) => ({
      owner: x.org,
      repo: x.project,
      ref: x.rev,
      environment: x.env,
      transient_environment: true,
      production_environment: false,
      auto_merge: false,
      required_contexts: x.checks,
    }),
  ),
  task(
    "boolean-strings",
    zod,
    "Build stringbool options that accept only the supplied lists of positive and negative strings and use case-sensitive matching.",
    [
      { yes: ["ON", "YES"], no: ["OFF"] },
      { yes: ["Y"], no: ["N", "No"] },
    ],
    (x) => ({ truthy: x.yes, falsy: x.no, case: "sensitive" }),
  ),
  task(
    "provider-quorum",
    ethers,
    "Build FallbackProvider constructor options for the ordinary request quorum, event quorum, number of event workers and polling interval in milliseconds.",
    [
      { reads: 2, events: 1, workers: 3, ms: 2000 },
      { reads: 3, events: 2, workers: 4, ms: 5000 },
    ],
    (x) => ({ quorum: x.reads, eventQuorum: x.events, eventWorkers: x.workers, pollingInterval: x.ms }),
  ),
  task(
    "domain-options",
    resend,
    "Build domains.create SDK options with the domain name, custom return path and tracking subdomain. Enable receiving and disable sending in the domain capabilities. Require enforced TLS. Use SDK keys before serialization.",
    [
      { host: "mail.example.com", bounce: "errors", track: "click" },
      { host: "news.example.org", bounce: "bounce", track: "links" },
    ],
    (x) => ({
      name: x.host,
      customReturnPath: x.bounce,
      trackingSubdomain: x.track,
      capabilities: { receiving: "enabled", sending: "disabled" },
      tls: "enforced",
    }),
  ),
];

export const holdoutTasks = [
  task(
    "notion-search",
    "@notionhq/client@5.35.2",
    "Build client.search parameters to search by title. Restrict results to data sources outside the trash, sort by last edit time newest first and set the page size and starting cursor.",
    [
      { phrase: "Plans", count: 12, cursor: "abc" },
      { phrase: "Launch", count: 7, cursor: "def" },
    ],
    (x) => ({
      query: x.phrase,
      filter: { property: "object", value: "data_source", in_trash: false },
      sort: { timestamp: "last_edited_time", direction: "descending" },
      page_size: x.count,
      start_cursor: x.cursor,
    }),
  ),
  task(
    "canvas-insert",
    slack,
    "Build canvases.edit arguments for one change that inserts the supplied Markdown immediately before the specified section of the given canvas.",
    [
      { canvas: "F123", section: "s1", text: "## Intro" },
      { canvas: "F987", section: "s2", text: "**Next**" },
    ],
    (x) => ({
      canvas_id: x.canvas,
      changes: [
        { operation: "insert_before", section_id: x.section, document_content: { type: "markdown", markdown: x.text } },
      ],
    }),
  ),
  task(
    "s3-cors",
    "@aws-sdk/client-s3@3.1190.0",
    "Build PutBucketCorsCommand input for a bucket with one CORS rule. Allow GET and PUT in that order from the supplied origin. Expose the supplied response header and cache preflight results for the supplied seconds.",
    [
      { bucket: "assets-a", site: "https://a.example", header: "ETag", seconds: 120 },
      { bucket: "assets-b", site: "https://b.example", header: "Content-Length", seconds: 600 },
    ],
    (x) => ({
      Bucket: x.bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedMethods: ["GET", "PUT"],
            AllowedOrigins: [x.site],
            ExposeHeaders: [x.header],
            MaxAgeSeconds: x.seconds,
          },
        ],
      },
    }),
  ),
  task(
    "check-annotation",
    octokit,
    "Build the output fragment of rest.checks.create, including the output key. Include a title, summary and a single warning annotation spanning the given lines with the specified file path, message and raw details.",
    [
      { title: "Lint", summary: "One warning", file: "a.ts", first: 8, last: 10, text: "Unused", detail: "L20" },
      { title: "Docs", summary: "One issue", file: "README.md", first: 6, last: 11, text: "Fix link", detail: "D30" },
    ],
    (x) => ({
      output: {
        title: x.title,
        summary: x.summary,
        annotations: [
          {
            path: x.file,
            start_line: x.first,
            end_line: x.last,
            annotation_level: "warning",
            message: x.text,
            raw_details: x.detail,
          },
        ],
      },
    }),
  ),
  task(
    "pinecone-dense",
    "@pinecone-database/pinecone@10.0.0",
    "Build the NativeCreateIndexOptions fragment for indexes.create with a name, schema and managed deployment on AWS in the given region. Define one dense vector field with the supplied field name and dimension and use cosine similarity. Use the native schema format.",
    [
      { index: "catalog", field: "embedding", size: 768, region: "us-east-1" },
      { index: "docs", field: "description", size: 384, region: "us-west-2" },
    ],
    (x) => ({
      name: x.index,
      schema: { fields: { [x.field]: { type: "dense_vector", dimension: x.size, metric: "cosine" } } },
      deployment: { deploymentType: "managed", cloud: "aws", region: x.region },
    }),
  ),
  task(
    "invite-options",
    discord,
    "Build InviteCreateOptions for a unique invite with temporary membership, lifetime in seconds, maximum use count and an audit log reason. Use SDK keys before serialization.",
    [
      { seconds: 900, uses: 5, note: "Meetup" },
      { seconds: 600, uses: 12, note: "Demo" },
    ],
    (x) => ({ unique: true, temporary: true, maxAge: x.seconds, maxUses: x.uses, reason: x.note }),
  ),
  task(
    "sendgrid-tracking",
    "@sendgrid/helpers@8.0.0",
    "Build a MailData fragment including the tracking settings key. Enable click tracking for HTML and plain text, enable open tracking with the given substitution tag and enable Google Analytics tracking with the given UTM source and campaign. Use SDK keys before serialization.",
    [
      { tag: "%pixel%", source: "email", campaign: "launch" },
      { tag: "%seen%", source: "news", campaign: "spring" },
    ],
    (x) => ({
      trackingSettings: {
        clickTracking: { enable: true, enableText: true },
        openTracking: { enable: true, substitutionTag: x.tag },
        ganalytics: { enable: true, utmSource: x.source, utmCampaign: x.campaign },
      },
    }),
  ),
  task(
    "block-watcher",
    viem,
    "Build the watchBlocks options fragment for polling finalized blocks at the supplied interval in milliseconds. Turn polling on explicitly, emit missed blocks and emit immediately on startup. Include full transaction objects. Omit callbacks.",
    [{ ms: 4500 }, { ms: 1800 }],
    (x) => ({
      poll: true,
      blockTag: "finalized",
      pollingInterval: x.ms,
      emitMissed: true,
      emitOnBegin: true,
      includeTransactions: true,
    }),
  ),
  task(
    "map-options",
    "mapbox-gl@3.37.0",
    "Build the Map constructor options fragment that enables cooperative gestures and resource timing collection, disables cross-source collision detection and sets the fade duration in milliseconds and the minimum zoom.",
    [
      { ms: 240, zoom: 3 },
      { ms: 120, zoom: 1.5 },
    ],
    (x) => ({
      cooperativeGestures: true,
      collectResourceTiming: true,
      crossSourceCollisions: false,
      fadeDuration: x.ms,
      minZoom: x.zoom,
    }),
  ),
  task(
    "datetime",
    zod,
    "Build z.iso.datetime options to allow both local datetimes without a timezone and explicit numeric UTC offsets, with exactly the supplied number of fractional second digits.",
    [{ digits: 3 }, { digits: 6 }],
    (x) => ({ local: true, offset: true, precision: x.digits }),
  ),
  task(
    "sentry-limits",
    "@sentry/core@11.27.0",
    "Build the ClientOptions fragment that caps breadcrumb count, sets context normalization depth and maximum properties per object during normalization, and attaches stack traces to captured messages.",
    [
      { crumbs: 42, depth: 5, properties: 125 },
      { crumbs: 23, depth: 4, properties: 340 },
    ],
    (x) => ({
      maxBreadcrumbs: x.crumbs,
      normalizeDepth: x.depth,
      normalizeMaxBreadth: x.properties,
      attachStacktrace: true,
    }),
  ),
  task(
    "review-range",
    octokit,
    "Build rest.pulls.createReview parameters to submit a comment-only review for a repository and pull request. Include one inline review comment with the supplied text spanning the specified start and end lines on the right side of the diff. Explicitly specify both sides as RIGHT. Omit any overall review text.",
    [
      { org: "acme", repo: "shop", number: 14, file: "cart.ts", start: 8, end: 12, text: "Add types" },
      { org: "labs", repo: "docs", number: 5, file: "guide.md", start: 2, end: 6, text: "Fix links" },
    ],
    (x) => ({
      owner: x.org,
      repo: x.repo,
      pull_number: x.number,
      event: "COMMENT",
      comments: [{ path: x.file, start_line: x.start, start_side: "RIGHT", line: x.end, side: "RIGHT", body: x.text }],
    }),
  ),
  task(
    "algolia-fallback",
    "@algolia/client-search@5.67.0",
    "Build a SearchParamsObject with the query, facet filters as one OR group of the supplied alternatives, hits per page and attributes to highlight. Remove words from the end of the query when there are no results. Turn off typo tolerance.",
    [
      { phrase: "red book", filters: ["brand:A", "brand:B"], count: 8, fields: ["title"] },
      {
        phrase: "toy car",
        filters: ["color:red", "color:blue", "color:green"],
        count: 12,
        fields: ["name", "details"],
      },
    ],
    (x) => ({
      query: x.phrase,
      facetFilters: [x.filters],
      hitsPerPage: x.count,
      attributesToHighlight: x.fields,
      removeWordsIfNoResults: "lastWords",
      typoTolerance: false,
    }),
  ),
  task(
    "block-filter",
    ethers,
    "Build FilterByBlockHash for provider.getLogs with the given block hash and array of contract addresses. Match the signature in topic position zero, accept any topic at position one, and match either supplied alternative at position two. Pass the supplied strings through unchanged.",
    [
      { block: "0x11", contracts: ["0xaa", "0xbb"], sig: "0x01", choices: ["0x02", "0x03"] },
      { block: "0x99", contracts: ["0xcc"], sig: "0x04", choices: ["0x05", "0x06"] },
    ],
    (x) => ({ blockHash: x.block, address: x.contracts, topics: [x.sig, null, x.choices] }),
  ),
  task(
    "gemini-voice",
    "@google/genai@3.9.0",
    "Build a GenerateContentConfig for audio as the only response modality, with a single prebuilt voice by name and the supplied speech language code. Use SDK keys before serialization.",
    [
      { voice: "Kore", language: "en-US" },
      { voice: "Puck", language: "en-GB" },
    ],
    (x) => ({
      responseModalities: ["AUDIO"],
      speechConfig: { languageCode: x.language, voiceConfig: { prebuiltVoiceConfig: { voiceName: x.voice } } },
    }),
  ),
  task(
    "bookmark-folder",
    slack,
    "Build bookmarks.add arguments to add a link bookmark in a specified parent folder in a channel. Include the supplied title, link URL and emoji.",
    [
      { room: "C111", parent: "Bk123", name: "Plan", url: "https://example.org/a", icon: ":memo:" },
      { room: "C222", parent: "Bk456", name: "Launch", url: "https://example.org/b", icon: ":rocket:" },
    ],
    (x) => ({ channel_id: x.room, parent_id: x.parent, type: "link", title: x.name, link: x.url, emoji: x.icon }),
  ),
];
