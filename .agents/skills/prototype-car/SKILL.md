---
name: prototype-car
description: Build several different design directions (3 by default) for a car feature of the mobile app (Apple CarPlay and Android Auto) or issue as one self-contained HTML file with swatches, check that each screen is a system template that the car app category permits, show them to the user, and let the user choose one. Use when the user writes `$prototype-car <feature>`, "prototype X for CarPlay", "prototype X for Android Auto", "prototype X in the car", or asks for design variants, options, or directions for a car screen before implementation.
---

# Prototype (CarPlay and Android Auto)

Make a small number of different, clickable directions for one car feature of
the mobile app. The user opens one HTML file and switches between the
directions, the platforms and the data states with swatches. The user chooses
the direction. Do not implement the feature in product code before the user
chooses.

This skill is the car form of [prototype](../prototype/SKILL.md). It is
different in four points:

1. The designs are in one self-contained HTML file with swatches. Do not use
   Storybook, and do not put the prototype in the mobile app.
2. A car app has no free layout. CarPlay and Android Auto draw a fixed set of
   system templates, and the app gives only the data: text, images, icons and
   actions. Each car app category permits only some templates, and each
   template has limits. A design is a flow of templates with data, not a
   drawing. Do not show a design that the app cannot build with the templates
   of its category.
3. Each direction is shown on both platforms, unless the user names one. The
   same flow must work on CarPlay and on Android Auto, or the variant says
   where it is different.
4. The category of the car app is a product decision with a store approval.
   Write the category of each variant on each platform, and its approval
   risk.

The usual call is short, for example `$prototype-car talk to my agent`. Get
the missing details from the issue and the code. Ask only when you cannot
continue without the user.

## Inputs

- **Subject**: the text after `$prototype-car`, an issue number, or an issue
  URL. Known issues: #11260 (CarPlay app) and #16701 (hands-free voice chat
  with the main agent in CarPlay).
- **Count**: 3 variants, unless the user gives a different number.
- **Platforms**: CarPlay and Android Auto, unless the user names one.
- **Style**: the system draws the templates, so "go wild" or "new visual
  style" cannot change fonts, colors, layout, cards or backgrounds. It can
  change only the flow, the template choice, the content, the icons, the
  images, and the Android Auto theme colors. When the user asks for a style
  that the templates cannot show, say so in Step 6.

## Platform rules

These rules come from the sources below. They were checked on 2026-12-01.
Before each run, check again the parts that the feature uses (Step 2 says
how). When a source differs from this file, the source is correct: use it,
and say so in Step 6.

Sources:

- CarPlay Developer Guide (PDF, the version date is in its footer):
  `https://developer.apple.com/download/files/CarPlay-Developer-Guide.pdf`
- CarPlay API: `https://developer.apple.com/tutorials/data/documentation/carplay/<type>.json`
- Human Interface Guidelines for CarPlay:
  `https://developer.apple.com/tutorials/data/design/human-interface-guidelines/carplay.json`
- Android for Cars: add `.md.txt` to a page path, for example
  `https://developer.android.com/training/cars/apps.md.txt`,
  `https://developer.android.com/design/ui/cars/guides/templates/list-template.md.txt`,
  `https://developer.android.com/design/ui/cars/guides/ux-requirements/overview.md.txt`,
  `https://developer.android.com/training/cars/apps/library/template-restrictions.md.txt`,
  `https://developer.android.com/docs/quality-guidelines/car-app-quality.md.txt`.

### Categories

A car app has one category on each platform. The category sets the templates
that the app can use and the reasons that a store can refuse the app.

CarPlay (entitlement from Apple, one category in each app; only EV charging
and fueling can be combined):

| Category | Entitlement | Minimum iOS | Fit for OpenBot |
| --- | --- | --- | --- |
| Voice-based conversational | `com.apple.developer.carplay-voice-based-conversation` | 26.4 | Talk to an agent. Must start in voice at launch. Must not show text or images as an answer. Holds the audio session only while voice is in use. Records audio only while the voice control template is on the screen. |
| Communication | `com.apple.developer.carplay-communication` | 14 | Short text messages between people (channels). Needs the SiriKit intents `INSendMessageIntent`, `INSearchForMessagesIntent` and `INSetMessageAttributeIntent`. Never shows the content of a message on the screen; Siri reads it. |
| Audio | `com.apple.developer.carplay-audio` | 14 | Play audio that the app makes, for example a spoken briefing. Must be primarily an audio app. |
| Widgets and Live Activities | none | 26 | A `systemSmall` widget and the `.small` Live Activity family show on CarPlay Dashboard with no CarPlay app. The mobile app has Live Activities in `apps/mobile/src/features/live-activity/`. |

Rules for all CarPlay apps: the app is designed primarily for its category;
no feature that is not related to it (settings, account setup); no gaming or
social networking; never ask the driver to pick up the iPhone, also not in an
error; all flows work without the iPhone; the app works while the iPhone is
locked.

Android Auto (manifest category on the `CarAppService`, Car App Library):

| Category | Manifest | Fit for OpenBot |
| --- | --- | --- |
| Messaging notifications | none (`MessagingStyle` notifications, `<uses name="notification"/>`) | Messages from agents and channels with voice reply and mark as read, and no app screen. Rule `MF-5`: the app must be a peer-to-peer messaging service. |
| Templated messaging | `androidx.car.app.category.MESSAGING`, Car API level 7 | Conversations with `ConversationItem` in a list. Beta: Google Play permits it only on internal and closed testing tracks. Needs the notification experience too. |
| Calling | `androidx.car.app.category.CALLING` | Voice calls. |
| Media | `androidx.car.app.category.MEDIA` | Play audio that the app makes. |
| POI, IOT, weather, navigation | `...POI`, `...IOT`, `...WEATHER`, `...NAVIGATION` | No fit for agents. |

Android Auto has no category for a voice assistant or chat bot. When a
variant needs one, write it as a blocker, not as a design.

Each variant names its category on each platform. Use the same categories in
all variants, unless the category is the difference between the directions.
When no category fits the feature on a platform, say so in the assumptions,
and do not design for that platform.

### CarPlay templates

Templates that each category can use (guide, 2026-10-13 version). A template
that the category does not permit raises an exception at runtime.

| Template | Voice-based conversational | Communication | Audio |
| --- | --- | --- | --- |
| List (`CPListTemplate`) | yes | yes | yes |
| Grid (`CPGridTemplate`) | yes | yes | yes |
| Tab bar (`CPTabBarTemplate`) | yes | yes | yes |
| Alert (`CPAlertTemplate`) | yes | yes | yes |
| Action sheet (`CPActionSheetTemplate`) | yes | yes | yes (iOS 17) |
| Voice control (`CPVoiceControlTemplate`) | yes (iOS 26.4) | iOS 27 | iOS 27 |
| Information (`CPInformationTemplate`) | yes | yes | no |
| Point of interest (`CPPointOfInterestTemplate`) | yes | no | no |
| Contact (`CPContactTemplate`) | no | yes | no |
| Now playing (`CPNowPlayingTemplate`) | no | yes (iOS 17) | yes |
| Search (`CPSearchTemplate`) | no | no | iOS 27 |
| Map (`CPMapTemplate`) | no | no | no |

Limits:

- **Depth**: the stack holds at most 3 templates for voice-based
  conversational apps and 5 for communication and audio apps. The root
  template counts. Alerts and action sheets are modal: they are not in the
  stack.
- **List**: sections and rows; a row (`CPListItem`) has a title, a detail
  text, an image, an accessory and a handler. Some cars show only 12 rows:
  design for 12. `maximumItemCount` and `maximumSectionCount` give the limit
  of the car. Other rows: image row (`CPListImageRowItem`), message row
  (`CPMessageListItem`, communication only, Siri handles the tap), assistant
  cell (Siri row, audio and communication only), header grid buttons and
  pinned elements (iOS 26). A list has an empty view with a title and a
  subtitle.
- **Grid**: at most 8 buttons, each with an icon (40 × 40 pt) and a title.
- **Tab bar**: at most 4 tabs for audio apps and 5 for the others
  (`maximumTabCount`). A tab holds a list, grid, information or point of
  interest template.
- **Information**: at most 10 label items and 3 actions.
- **Contact**: an image, a title, a subtitle, at most 4 actions.
- **Voice control**: one or more states; each state has title variants, an
  image of at most 150 × 150 pt that can repeat as an animation, and from
  iOS 26.4 at most 2 action buttons (`maximumActionButtonCount`) and leading
  and trailing navigation bar buttons.
- **Alert**: title variants and one or more actions. **Action sheet**: a
  title, a message and two or more actions.
- **Navigation bar**: a title, leading and trailing bar buttons with an image
  or short text. The system draws the back button.
- **Keyboard**: many cars do not show a keyboard while driving
  (`limitedUserInterfaces`). Text input is never the main way to do a task.
- **Text**: give title variants from the longest to the shortest; the system
  uses the first that fits. Do not plan a custom font, size or color.
- **Images**: SF Symbols or app images at @2x and @3x, in light and dark
  versions. Sizes: grid icon 40 pt, tab bar icon 24 pt, contact action
  button 50 pt, now playing button 20 pt, voice control image 150 pt.
- **Notifications**: only in communication, EV charging, parking, public
  safety and driving task apps. Not in voice-based conversational apps.
- **Refresh**: change the data of a shown template only for a real change of
  state. Do not show a value that changes each second.

### Android Auto templates

- **Task limit**: at most 5 templates in one task. The fifth must be a
  Navigation, Pane, Message, Media playback, Sign-in or Long message
  template. A refresh (same template type, same main content, for example a
  toggle) does not count. Back gives back the steps. A start from the
  launcher or a notification starts a new task. Keep tasks at 2 or 3 steps.
- **List** (`ListTemplate`, `SectionedItemTemplate`): rows with a title, at
  most 2 lines of secondary text while driving (more when parked), an image
  or icon, and a toggle, a radio button or a tap action. Put the text that the
  driver must read at the start. A section has a header. Do not mix radio
  rows with other rows. `ConstraintManager.CONTENT_LIMIT_TYPE_LIST` gives the
  row limit of the car. The documentation gives no minimum: put the rows
  that the driver needs first, and show the Long state with 6 rows.
- **Grid** (`GridTemplate`): items with an icon or a large image, primary
  and secondary text, and a badge. The limit is at least 6
  (`CONTENT_LIMIT_TYPE_GRID`).
- **Message** (`MessageTemplate`): at most 2 lines of text, an optional
  icon, image or loading spinner, and at most 2 buttons (one primary). Use it
  for errors, permissions and states.
- **Pane** (`PaneTemplate`): 1 to 4 rows that the driver cannot tap, at most 2
  buttons, and an optional large image.
- **Long message** (`LongMessageTemplate`): shows only when parked.
- **Tab** (`TabTemplate`): 2 to 4 tabs, each with an icon and a title. A tab
  holds a list, grid, search, pane, message, navigation or sectioned item
  template. Embedded headers are not shown.
- **Search** (`SearchTemplate`): the keyboard shows only when parked; while
  driving the driver uses speech to text.
- **Header**: a start action (app icon or back), a title and an action strip.
  The action strip has at most 2 buttons (4 on map templates), and at most
  one button has a text label. Do not show an action strip and a floating
  action button together.
- **Toggles**: only in list rows, not in buttons.
- **Theme**: the app can set `carColorPrimary`, `carColorPrimaryDark`,
  `carColorSecondary` and `carColorSecondaryDark`; the colors must meet the
  contrast rules in light and dark.
- **Quality rules**: no animation while driving (`SA-1`), images only for
  content context (`IU-1`), no text that scrolls by itself (`ST-1`), a
  button answers in 2 seconds (`DR-1`), content loads in 10 seconds
  (`DR-3`). Show content for at least 8 seconds before the app changes the
  screen by itself.
- **Phone**: when the driver must use the phone (sign-in, permission), show
  a message that tells the driver to look at the phone only when it is safe.
  This is not permitted on CarPlay.
- **Microphone**: `CarAudioRecord` records from the car microphone after the
  driver gives permission. The app must get audio focus first and must show
  an entry point, for example a microphone action.
- **Messaging notifications**: a `MessagingStyle` notification with a reply
  action (`RemoteInput`, the driver speaks the reply) and a mark-as-read
  action. The system reads the message aloud.

## Step 1 — Understand the subject

1. When the subject is an issue, read it: `gh issue view <n> --comments`.
   Otherwise search open issues: `gh issue list --search "<subject>" --state open`.
   Use a match only when it is clearly the same feature.
2. Read `apps/mobile/AGENTS.md` and the root `AGENTS.md` section "Joined
   servers": the car app shows data of the servers that the phone uses, and
   it must work with a joined server.
3. Read the phone code for the feature in `apps/mobile/src/features/`, for
   example `chat/` and `voice/` (live voice and dictation), `agents/`,
   `channels/`, `live-activity/`, `push-notifications/`. Note:
   - what the user can do now, and with which control;
   - the data that the screen shows, and its source;
   - each state that the screen has (see [Data states](#data-states)).
4. Find the data that the car app can read while the phone is locked. CarPlay
   is mostly used with a locked iPhone. Keychain items with
   `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (for example the session in
   `features/auth/api/mobile-auth.ts`) cannot be read then;
   `shared/lib/locked-keychain.ts` uses `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`.
   Write each value that a variant needs and that the locked phone cannot
   read.
5. Choose the category on each platform from [Categories](#categories).
   Write the reason and the approval risk.
6. Read the current car app: the CarPlay app (direction B, "Home with
   tabs") is in `apps/mobile/modules/car-play/`, `apps/mobile/plugins/with-car-play.js`
   and `apps/mobile/src/features/car-play/`; see `docs/architecture/car-play.md`.
   The Android Auto app is in `apps/mobile/modules/car-play/android` (see the same doc). Take a
   screenshot of the current car screen as
   Step 5 says and save it as `reference.png`; when you cannot, say so.
7. Write down your assumptions in one short list. You show it to the user in
   Step 6.

## Step 2 — Make the build table

Make a **build table** with one row for each part that any variant shows:

| Part in the design | CarPlay template and API | Minimum iOS | Android Auto template and API | Car API level | Source |
| --- | --- | --- | --- | --- | --- |
| Agent list, 12 rows | `CPListTemplate`, `CPListItem` | 14 | `ListTemplate`, `Row` | 1 | guide p. 19; list-template |
| Listening state with Stop | `CPVoiceControlTemplate`, `CPVoiceControlState.actionButtons` | 26.4 | `MessageTemplate` with a loading icon and a Stop button, `CarAudioRecord` | 5 | guide p. 27; apps.md.txt |

Rules for the build table:

- Each part maps to a template of the category on each platform, or the row
  says "CarPlay only" or "Android Auto only" with the reason.
- Confirm each template, property and limit that the variant uses in the
  sources of [Platform rules](#platform-rules). For the CarPlay API, read
  `metadata.platforms` (`introducedAt`, `deprecatedAt`) and the paragraphs
  of the JSON page. The CarPlay guide is a PDF. To read it, extract its text
  with PDFKit; do not install a tool:

  ```sh
  mkdir -p /tmp/carplay-guide && curl -sL -o /tmp/carplay-guide/guide.pdf https://developer.apple.com/download/files/CarPlay-Developer-Guide.pdf
  cat > /tmp/carplay-guide-text.swift <<'EOF'
  import PDFKit
  let d = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
  var s = ""
  for i in 0..<d.pageCount { s += "\n---- page \(i + 1)\n" + (d.page(at: i)?.string ?? "") }
  try! s.write(toFile: CommandLine.arguments[2], atomically: true, encoding: .utf8)
  EOF
  swift /tmp/carplay-guide-text.swift /tmp/carplay-guide/guide.pdf /tmp/carplay-guide/guide.txt
  ```

  The text of a table loses its columns. To read a table, draw the page as
  a picture with `PDFPage.thumbnail(of:for:)` and look at it.
- When you cannot confirm a part, do not use it, and say so.
- Check the parts that look possible but are not:
  - a custom view, card, chart, progress ring, waveform or chat bubble;
  - a custom font, text size, text color or background;
  - a scrolling transcript of the conversation, or the text of a message
    or an answer on the screen (CarPlay communication and voice-based
    conversational apps; on Android Auto only the system shows a message);
  - a text field or keyboard as the main way to do a task;
  - a third button in a CarPlay voice control state or an Android Auto
    message, or more tabs, grid items, rows or actions than the limits;
  - a fourth CarPlay template in a voice-based conversational app, or a
    sixth Android Auto step;
  - a template that the category does not permit, for example a contact or
    now playing template in a voice-based conversational CarPlay app;
  - a wake word ("Hey OpenBot"): the driver must open the app or tap a
    control;
  - an action on the phone screen while the car is connected;
  - an animation on Android Auto while driving;
  - a live value that changes each second.
- When a variant needs a part that you cannot build, change the variant. Do
  not show it with a note.

## Step 3 — Choose the directions

Each direction must be a different answer to the problem, not a different
color. Change at least one of these between variants:

- Entry: the app opens in voice, on a list, or the feature has no app screen
  (notification, Live Activity, widget).
- Flow: the number of templates to finish the task, and which template ends
  it.
- Category: only when the category is the question, for example
  voice-based conversational against communication.
- Attention: what the driver must look at, and what the driver only hears.

Give each direction a letter, a short name, one sentence for its idea, and
one sentence for its main cost. Do not ask the user to approve the
directions. Build them.

## Step 4 — Build the HTML file

### File

Make one self-contained file:
`.openbot-build/prototypes/<feature>/prototype.html` (git ignores
`.openbot-build/`). Put the CSS and the JavaScript inline. Do not load fonts,
scripts, images or styles from the network, and do not import repository
code. Put pictures (agent avatars, the reference screenshot) in the file as
data URIs, or draw them with CSS or inline SVG.

Put the screenshots of Step 5 in the same folder.

### Templates as data

Write each variant as data, not as HTML. A variant is a set of screens, and
each screen is one template object:

```js
const VARIANTS = {
  a: {
    name: "Voice first",
    category: { carplay: "voice-based-conversational", androidAuto: "messaging" },
    root: "listen",
    screens: {
      listen: { template: "voiceControl", states: [{ id: "listening", titleVariants: ["Listening…"], image: "wave", actions: [{ title: "Stop", go: "pop" }] }] },
      agents: { template: "list", title: "Agents", sections: [{ items: (data) => data.agents.map((a) => ({ text: a.name, detailText: a.state, image: a.avatar, go: "listen" })) }] },
    },
  },
};
```

Write one renderer for each platform. It draws each template in the system
style of that platform: CarPlay or Android Auto. A variant has no own HTML,
CSS or layout inside the car screen. When a template that you need is not in
the renderer, add it to the renderer for both platforms, from the template
anatomy in the sources.

The renderer checks the [Platform rules](#platform-rules) each time that it
draws a screen, for the category of the variant:

- the template is permitted in the category;
- the stack depth (CarPlay) and the task steps (Android Auto), with the
  refresh, back and reset rules;
- the limits on rows, grid items, tabs, actions, buttons and lines of text;
- the parked-only content and the keyboard while driving.

When a check fails, the renderer draws a red error strip over the car screen
with the rule and its source, and writes it to the console. Do not show a
variant with an error.

### Car frame

Draw the car screen, not a phone or a browser page:

- **Size.** The frame has a size swatch. Offer the common screen sizes from
  the Human Interface Guidelines (800 × 480, 960 × 540, 1280 × 720 and
  1920 × 720 px) for CarPlay, and the video resolutions of the Android Auto
  Desktop Head Unit (800 × 480, 1280 × 720 and 1920 × 1080 px,
  `https://developer.android.com/training/cars/testing/dhu.md.txt`) for
  Android Auto. The default is 800 × 480: the smallest screen, where text
  is cut first. When you have a screenshot from the CarPlay Simulator or the
  Desktop Head Unit, measure the scale and the margins from it.
- **System chrome.** Draw it as an overlay that the variant cannot change:
  - CarPlay: the side bar with the clock, the signal, the recent apps and
    the home button (at the bottom on a wide screen), and the navigation bar
    with the system back button;
  - Android Auto: the system bar with the clock, the launcher, the
    notifications and the microphone of the assistant, and the template
    header with the start action.
- **Appearance.** Light and dark for each platform. The system colors only;
  the CarPlay app sets no colors, and the Android Auto app sets only its
  theme colors. Write each color with its system name in a CSS custom
  property, for example `--carplay-label-secondary: …;`.
- **Typography.** The system fonts: `-apple-system, "SF Pro", system-ui` for
  CarPlay, `"Google Sans", Roboto, system-ui` for Android Auto. The template
  sets the size; the variant cannot change it.
- **Status beside the frame.** Show the CarPlay stack depth (for example
  `2 / 3`), the Android Auto task steps (`3 / 5`), the category and the
  parked or driving state.

### Swatches

Put the swatches beside the car frame, not on it. One row for each axis:

- **Variant**: `Current` (the reference screenshot, when the feature exists),
  then `A`, `B`, `C`, with the letter and the short name.
- **Platform**: `CarPlay` and `Android Auto`.
- **Data**: one swatch for each state in [Data states](#data-states) that the
  feature can have.
- **Action**: only when the feature sends a command. `Succeeds`, `Fails`,
  `Slow`, with the real error text of the mobile app.
- **Drive**: `Driving` and `Parked`. Driving limits lists, text and the
  keyboard, and hides parked-only templates.
- **Screen size**: the sizes from [Car frame](#car-frame).
- **Appearance**: `Light` and `Dark`.

A swatch change updates the frame at once. The URL hash keeps the selection
(for example `#b/android-auto/offline/driving/800x480/dark`), so that a link
opens one state. Each swatch is a real `button` with a label, and the
swatches work with the keyboard.

### Interaction

Make each variant clickable inside the frame: a row or a button opens the
next template, the back button goes back, an alert opens over the template,
and a list scrolls with the mouse wheel. Put the controls that are not taps
on the car screen beside the frame:

- voice: buttons that give a prepared spoken request, and a caption that
  shows what the car speaks (the caption is outside the car screen, because
  the car does not show it). You can also speak it with `speechSynthesis`.
- a notification or a heads-up notification that arrives: a button that
  shows the CarPlay notification banner or the Android Auto heads-up
  notification in the system style;
- the steering wheel voice button and the rotary knob, when the variant uses
  them.

Do not make a control work in a way that the platform cannot copy, for
example a hover state, a long press, a swipe action or a drag.

### Data states

Use the same fixtures in all variants, so that the user compares design, not
content. Build them from the data shapes of the mobile app (agents, channels,
waits, servers) with real names. Choose from:

| State | What the variant shows |
| --- | --- |
| Ready | Normal data |
| Signed out | The phone app is signed out. CarPlay: say it without asking the driver to pick up the iPhone. Android Auto: a message that tells the driver to use the phone only when it is safe. |
| Phone locked | Only the data that the locked phone can read (Step 1) |
| Offline | The phone has no network, or the host does not answer |
| Empty | No agents or no channels on the server |
| Waiting | Agents that wait for an approval or an answer |
| Voice | Listening, thinking, speaking, did not understand, and an interruption by a call or navigation prompt |
| Long | Long agent and server names, many agents above the list limit, other languages |
| Many servers | Agents from two or more servers |

Use the real text of the mobile app for each state: the English strings in
`packages/i18n/src/messages/en/mobile/`. Draft new copy as literals in one
`COPY` object in the script, with title variants from long to short.

### Other rules

- Do not change product code, the contracts, the i18n catalog or the mobile
  app for a prototype.
- Do not add dependencies or tests for a prototype.

## Step 5 — Check and capture

1. **Reference.** When a car app exists, take a screenshot in the CarPlay
   Simulator (Xcode Device Hub with an iPhone on USB, or the standalone
   CarPlay Simulator) or the Android Auto Desktop Head Unit. Both need a
   build of the app, and a build needs a separate request from the user
   (`apps/mobile/AGENTS.md`). Without a car app, compare the frame with the
   template pictures in the CarPlay guide (draw the pages with PDFKit) and in
   the Android for Cars design guides.
2. **Render.** Open the HTML file with the browser tools of the harness (in
   T3 Code, `html_preview` and `html_render`), or with Playwright. Take a
   screenshot of each variant on each platform in Ready and in each data
   state that is important to the decision, at 800 × 480 and at one wide size.
   Make each screenshot of the car frame only. Save them as
   `a-carplay-ready.png`, `a-android-auto-offline-1920x720.png`, and so on.
3. **Rules.** Go through each screen of each variant on each platform, in
   Driving and in Parked. The renderer must show no error strip, and the
   console must have no errors.
4. **Fix.** Fix text that the template cuts in a bad place, a flow that ends
   in the wrong template, and JavaScript errors.
5. **Differences.** Write the list of points where the HTML can look
   different from the real car, for this feature. Always check these:
   - the system draws the templates: fonts, sizes, spacing, colors and
     the cut of the text change with the car, the screen and the iOS or
     Android Auto version;
   - the car can lower the limits (12 rows on CarPlay, the `ConstraintManager`
     values on Android Auto) and can turn off the keyboard;
   - voice, Siri, the assistant, audio focus, the steering wheel button and
     the rotary knob, which the HTML only simulates;
   - the data that the locked phone cannot read;
   - the store approval: the CarPlay entitlement and the Android Auto category
     review;
   - a template or a property that needs a newer iOS or Car API level than
     the phones of the users have.

## Step 6 — Show the variants

Write one message:

1. Your assumptions from Step 1, as a short list, with the category on each
   platform, its approval risk, and each value that the locked phone cannot
   read.
2. The link to the HTML file (absolute path), and how to use the swatches.
3. One table: variant, idea, strengths, costs, category, CarPlay depth and
   Android Auto steps of the main task.
4. The build table from Step 2, with each part that the variants use.
5. The list of differences from Step 5, and each rule of this file that a
   source changed.
6. The screenshots, embedded with their absolute paths, with `reference.png`
   first when it exists.
7. Your recommendation, in one sentence, with the reason.
8. One question: which direction, or which mix (for example "B with the
   entry of A").

Then stop. Do not commit, push, or open a PR unless the user asks.

## Step 7 — After the user chooses

- **More rounds**: when the user asks for changes or a mix, change the HTML
  file and repeat Steps 5 and 6. Remove the variants that the user rejected.
- **Implement**: when the user tells you to build the chosen direction, build
  it in product code with the normal repository rules:
  - Ask before you request a CarPlay entitlement or send an Android Auto
    build to a Google Play track: the user owns these accounts.
  - CarPlay: a CarPlay scene (`CPTemplateApplicationScene` in the scene
    manifest) and its delegate in Swift, in the iOS app, added with a config
    plugin in `apps/mobile/plugins/` (see `with-watch-targets.js`) and an Expo
    module in `apps/mobile/modules/`. The entitlement needs a provisioning
    profile with the CarPlay capability.
  - Android Auto: a `CarAppService` with its `Session` and `Screen` classes in
    Kotlin, `androidx.car.app` (Apache 2.0), `automotive_app_desc.xml`, the
    category in the intent filter and `androidx.car.app.minCarApiLevel`, added
    with a config plugin (see `with-wear-app.js`). Override
    `createHostValidator()`.
  - Build each part with the template from the build table. Read the data
    from the phone app state and its host connection, so that the car app works
    with a joined server.
  - Move each `COPY` string to a `mobile.car.` catalog key
    ([docs/i18n.md](../../../docs/i18n.md)), with title variants where the
    template takes them.
  - Say that the change makes a new runtime version: native code changes,
    so it cannot go to the store build over the air.
  - Test in the CarPlay Simulator and the Desktop Head Unit only on the user's
    request.
  - Write release notes in `apps/mobile/changelog.d/<branch>.md`.
- **Reject**: when the user rejects all directions, delete the prototype
  folder.

Never commit the prototype HTML file or its screenshots.
