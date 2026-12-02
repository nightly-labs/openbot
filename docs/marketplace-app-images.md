# Marketplace app share images

The page of a marketplace app (`/plugins/$slug`) has its own share image when the app is listed in
`apps/auth-api/src/lib/plugin-share-images.ts`. All other apps use `/plugins/og/index.jpg`: the felt
OpenBot icon (`content-backgrounds/brand/openbot-felt-icon.png`, an OpenBot trademark) and the word
"Plugins" on a felt patch, with no third-party logo.

## Rules

- The image shows the app logo only if the company's brand rules permit this use. On 2026-12-01 the
  brand pages of all 257 catalog apps were checked. 55 apps are listed here, and Craft gave
  written consent on 2026-12-02.
- Apps that forbid logo use without permission, apps with no rules found, and apps whose conditions
  this design cannot meet (no container, solid backgrounds only, our mark more prominent) are not listed.
- The logo file is the official file, not changed: no recolor, no effects, no felt texture. Only empty
  margin around a logo can be removed.
- On the white tile, use the version that the brand gives for light backgrounds.
- An app can also be listed when the company gives written consent. Record it in the table.
- To add an app: check its brand rules, put its official icon in
  `apps/auth-api/content-backgrounds/plugins/`, add it to `plugin-share-images.ts`, add a row below,
  and run `bun run api:images`.

## Sources

| App | Brand rules | Logo file |
| --- | --- | --- |
| 1inch | https://1inch.com/press-room | https://1inch.com/assets/images/landing/press-room/assets/1inch_sign_black.svg |
| aleph | https://www.getaleph.com/brand | https://getaleph.com/brand (Aleph-logo-black.svg) |
| algolia | https://algolia.frontify.com/ | https://www.algolia.com/files/live/sites/algolia-assets/files/icons/algolia-logo-for-favicon.svg |
| allo | https://www.withallo.com/media-kit | https://www.withallo.com/images/brand/allo-mark-white.svg |
| atlan | https://atlan.com/brand/logo/ | https://atlan.com/images/brand/atlan-favicon-white.png |
| bird | https://bird.com/company/brand | https://bird.com/favicon.svg (dark colour-scheme variant) |
| buildkite | https://buildkite.com/about/brand-assets/ | https://buildkite.com/_astro/buildkite-mark.D56ywXpU.svg |
| clerk | https://clerk.com/brand-assets | https://clerk.com/v2/downloads/symbol-dark.svg |
| clickup | https://clickup.com/brand | https://clickup.com/assets/brand/v4/Logomark-gradient.svg |
| close | https://close.com/brand | https://close.com/apple-touch-icon.png |
| composio | https://brand.composio.dev/guidelines | https://brand.composio.dev/logos/Logomark-Black.svg |
| context7 | https://context7.com/brand | https://context7.com/brand/context7-icon-dark.svg |
| convex | https://www.convex.dev/brand | https://www.convex.dev/resources/logos.zip (symbol-color.svg) |
| craft | https://www.craft.do/brand; written consent from Craft for this use, reported by the developer on 2026-12-02 | https://www.craft.do/images/craft-logo-pack/PNG/craft_app_icon.png |
| customerio | https://brand.customer.io/docs/logo | https://customer.io/favicon.svg |
| dart | https://www.dartai.com/brand | https://www.dartai.com/apple-touch-icon.png |
| elevenlabs | https://elevenlabs.io/brand | https://elevenlabs.io/icon.svg |
| evernote | https://evernote.com/legal/trademark-use | https://evernote.com/images/evernote-logo-icon.svg |
| firecrawl | https://www.firecrawl.dev/press-brand | https://www.firecrawl.dev/brand/firecrawl-logo.svg |
| fireflies | https://drive.google.com/drive/folders/1V2uKyl1d0yFwguRvv6d66IK9Wg0bdbSN | https://fireflies.ai/icon.png?icon.3227koqampzl_.png |
| granola | https://go.granola.ai/logo-assets | https://www.granola.ai/favicon/favicon.svg |
| hospitable | https://hospitable.com/brand | https://framerusercontent.com/images/JXdZWJdlR7H6AvJLRxqTcU8Qqo.png |
| huggingface | https://huggingface.co/brand | https://huggingface.co/datasets/huggingface/brand-assets/resolve/main/hf-logo.svg |
| ifttt | https://ifttt.com/explore/brand-guidelines | Google Play listing com.ifttt.ifttt (IFTTT, Inc.), 512 px app icon |
| linear | https://linear.app/brand | https://linear.app/brand (Linear-Brand-Assets.zip, logo-dark.svg) |
| littlebird | https://littlebird.ai/media-kit | https://littlebird.ai/media-kit (TheBird_Black.svg) |
| lovable | https://lovable.dev/brand | https://lovablebrand.lovable.app (lovable-logo-mark.png) |
| mixpanel | https://brand.mixpanel.com/logo | https://brand.mixpanel.com/assets/logos/logo-mark.svg |
| monarch | https://www.monarch.com/press | https://www.monarch.com/favicon.svg |
| mural | https://www.mural.co/brand-assets | Catalog icon, transparent margin removed |
| neon | https://neon.com/brand | https://neon.com/brand/neon-logomark-light-color.svg |
| opusclip | https://media.opus.pro/ | https://media.opus.pro (Avatar_B.svg) |
| pandadoc | https://www.pandadoc.com/press/ | https://images.ctfassets.net/a4zep9yar86b/7u7fFlrHSEZtbGbXZ43l2R/88fda46285c40d185ce96c4dc9fd85ab/pd-mark.svg |
| parallel | https://parallel.ai/brand | https://parallel.ai/brand/parallel-ai-symbol-black.svg |
| planetscale | https://planetscale.com/brand | https://planetscale.com/brand/planetscale-logo-mark-black.svg |
| posthog | https://brand.posthog.com/logo | https://brand.posthog.com/logo/posthog-logomark-square.svg |
| profound | https://www.tryprofound.com/brand | https://www.tryprofound.com/brand/isotypes/isotype-dark.svg |
| qonto | https://qonto.com/en/press/kit | https://qonto.com/en/press/kit (black symbol, white margin removed) |
| quo | https://www.quo.com/press | https://cdn.prod.website-files.com/6899ec2c2b29c1edf8c20f15/690d1eb54b67bdcacae054b6_quo-ios-256.png |
| ramp | https://ramp.com/press | https://ramp.com/apple-touch-icon.png |
| readai | https://www.read.ai/press | https://cdn.prod.website-files.com/614e5e239ea0f25fe5b6a797/615f71de842b191ea061fda6_ReadLogomark_256x256.png |
| resend | https://resend.com/brand | https://cdn.resend.com/brand/resend-icon-black.svg |
| runpod | https://www.runpod.io/brandkit | https://brand.runpod.io/assets/Runpod-black-icon.svg |
| runway | https://runway.com/brand-guidelines | https://runway.com/brand-guidelines (Runway-Brand-Guidelines.zip, Runway_Black_Symbol_SVG.svg) |
| sentry | https://sentry.io/branding/ | https://sentry-brand.storage.googleapis.com/sentry-glyph-black.svg |
| servicem8 | https://www.servicem8.com/press-media | https://cdn.prod.website-files.com/57d7ef8b3d16a9a554f037bf/57d7ef8c3d16a9a554f03886_webclip.png |
| snaptrade | https://snaptrade.com/brand | https://snaptrade.com/brand/snaptrade-icon_master.svg |
| speko | https://speko.com/brand | https://speko.com/brand/speko-mark-white.svg |
| supabase | https://supabase.com/brand-assets | https://supabase.com/brand-assets/supabase-icon-green-transparent.svg |
| superhuman | https://www.superhuman.com/media-assets | https://superhuman.com/media-resources/superhuman-logo-heart-white |
| svelte | https://github.com/sveltejs/branding | https://raw.githubusercontent.com/sveltejs/branding/master/svelte-logo.svg |
| syncro | https://syncrosecure.com/about/media-room/ | https://syncrosecure.com/about/media-room/ (Syncro-Logo-Package.zip, Syncro_S Logo Orange_800.png) |
| tavily | https://www.tavily.com/brand | https://www.tavily.com/logos/tavily-mark-offwhite.svg |
| ticktick | https://download.ticktick.app/download/press.zip | https://d107mjio2rjf74.cloudfront.net/web/static/img/apple-touch-icon-180x180.png |
| turso | https://turso.tech/brand | https://turso.tech/logokit/turso-logomark-dark.svg |
| workos | https://workos.com/brand-guidelines | https://workos.com/brand/workos-logomark-black.svg |
