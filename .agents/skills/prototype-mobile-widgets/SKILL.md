---
name: prototype-mobile-widgets
description: Build several different design directions (3 by default) for an iOS and Android home screen or Lock Screen widget of the mobile app as one self-contained HTML file with swatches, check that each design can be built with `expo-widgets` (WidgetKit on iOS, Glance on Android), show them to the user, and let the user choose one. Use when the user writes `$prototype-mobile-widgets <feature>`, "prototype a widget for X", or asks for design variants, options, or directions for a widget of `apps/mobile` before implementation.
---

# Prototype (mobile widgets)

Make a small number of different, clickable directions for one home screen or
Lock Screen widget of the mobile app (`apps/mobile`), on iOS and on Android.
The user opens one HTML file and switches between the directions with
swatches. The user chooses the direction. Do not implement the widget in
product code before the user chooses.

This skill is the widget form of [prototype](../prototype/SKILL.md). It is
different in three points:

1. The designs are in one self-contained HTML file with swatches. Do not use
   Storybook, and do not put the prototype in the app.
2. Each part of each design must have a part in `expo-widgets` that builds it
   on each platform that the design is for: `@expo/ui/swift-ui` in WidgetKit
   on iOS, and the widget subset of `@expo/ui/jetpack-compose` in Glance on
   Android. Check this before you show a design. Do not show a design that
   the device cannot draw.
3. The HTML frame shows what the system adds: the real widget sizes, the
   corner shape, the content margins, the home screen around the widget, and
   the rendering modes (light, dark, tinted, clear, Lock Screen, StandBy).
   List each point where the HTML can look different from the device.

Live Activities and the Dynamic Island are out of scope. Use this skill for
them only when the user asks; then the reference is
`apps/mobile/src/features/live-activity/`.

The usual call is short, for example `$prototype-mobile-widgets waiting agents`.
Get the missing details from the issue and the code. Ask only when you cannot
continue without the user.

## Inputs

- **Subject**: the text after `$prototype-mobile-widgets`, an issue number, or
  an issue URL.
- **Count**: 3 variants, unless the user gives a different number.
- **Platforms**: iOS and Android, unless the user names one. A variant for
  both platforms is one design with two renders, not two designs.
- **Sizes**: choose the widget families that fit the content (Step 3). Do not
  fill every size: Apple says to offer a size only when it adds value.
- **Style**: follow `apps/mobile/DESIGN.md`, the Apple Human Interface
  Guidelines for widgets and the Android widget guidance, unless the user says
  otherwise (for example "go wild"). When the user sets the style aside, say
  which parts you changed. System parts (the widget shape, the label under it,
  the tint and the Lock Screen look) stay as the system draws them in all
  cases.

## Step 1 — Understand the subject

1. When the subject is an issue, read it: `gh issue view <n> --comments`.
   Otherwise search open issues: `gh issue list --search "<subject>" --state open`.
   Use a match only when it is clearly the same feature.
2. Read `apps/mobile/AGENTS.md`, `apps/mobile/DESIGN.md`, and the
   [Product constraints](../../../AGENTS.md#product-constraints) of the root
   `AGENTS.md`.
3. Read the installed versions: `expo`, `expo-widgets` and `@expo/ui` in
   `apps/mobile/package.json`, and the `version` in
   `node_modules/expo-widgets/package.json`. Read the docs of that SDK:
   `https://docs.expo.dev/versions/v<major>.0.0/sdk/widgets.md`,
   `.../sdk/ui/swift-ui.md` and `.../sdk/ui/jetpack-compose.md`. Do not trust
   your memory: the Android subset changes between patch versions.
4. Read the minimum OS versions in the table "Support for Android and iOS
   versions" of `https://docs.expo.dev/versions/latest.md` (Expo SDK 58: iOS
   16.4, Android 7 when this skill was written). Each part that you use must
   work on that version, or have a fallback that you design and show.
5. Read the widget code that exists:
   - the `expo-widgets` plugin entry in `apps/mobile/app.json` (`widgets`,
     `enableAndroid`, `groupIdentifier`). When this skill was written, the app
     had no home screen widget and Android widgets were off;
   - `apps/mobile/src/features/live-activity/`: the same `'widget'` runtime,
     the `@expo/ui/swift-ui` parts that the app already uses, the pictures
     that the app draws with Skia into `widgetsDirectory`, and the props
     (text from the catalog, colors, file names) that the app sends;
   - the app screen whose data the widget shows, and its data source.
6. Decide the data that the widget shows, and where it comes from. The widget
   runtime cannot fetch, use hooks, or read app state. All data comes in props
   that the app writes with `updateSnapshot` (both platforms) or
   `updateTimeline` (iOS only). Note when the app can write them: in the
   foreground, from `modules/background-refresh`, or from a push. A design can
   show only data that the app has at that time.
7. Check the data rules. A widget keeps a copy of the data in the shared
   container (the App Group on iOS, the app storage on Android). The root
   `AGENTS.md` lists each copy that the phone keeps, and a new kind of copy
   needs a developer decision. Sign-out, session expiry and server removal
   must delete it. The home screen shows the widget also when the app lock is
   on. Write these points in your assumptions.
8. Take a reference screenshot (Step 5 says how): a widget of the app on the
   home screen when one exists, or else the app screen that has the data.
   Save it as `reference.png`.
9. Write down your assumptions in one short list. You show it to the user in
   Step 6.

## Step 2 — Make the build table

Make a **build table** for the feature. It has one row for each part that any
variant can show:

| Part in the design | iOS (`@expo/ui/swift-ui`) | Android (`@expo/ui/jetpack-compose` in Glance) | Minimum OS | Source |
| --- | --- | --- | --- | --- |
| Agent picture in a circle | `Image` with `uiImage`, `clipShape("circle")` | `Image` of a circle picture that the app draws | iOS 16.4, Android 7 | `agent-live-activity-widgets.ios.tsx`, `ExpoWidgetEmittableTree.kt` |
| Tap opens the chat | `widgetURL` (small), `Link` (medium, large) | none in 58.0.28 | iOS 16.4 | Expo docs, `WidgetInteractionAction.kt` |

Rules for the build table:

- Use only `expo-widgets` with `@expo/ui`. Do not plan a native WidgetKit
  target, a Kotlin `GlanceAppWidget`, or a new dependency. When a design
  needs one, it is a developer decision: say so and change the variant.
- Confirm each iOS part in the `@expo/ui/swift-ui` docs and in the installed
  types (`node_modules/@expo/ui/build/swift-ui/`). Confirm that WidgetKit can
  draw it: read Apple's data for the page
  (`curl -s https://developer.apple.com/tutorials/data/documentation/<framework>/<path>.json`)
  and the widget guidelines
  (`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/widgets.json`).
- Confirm each Android part in the installed renderer:
  `node_modules/expo-widgets/android/src/main/java/expo/modules/widgets/ExpoWidgetEmittableTree.kt`.
  `toPeekNodes` lists the components, and `toPeekModifier` lists the
  modifiers. Any other component draws the text "View not found", and any
  other modifier has no effect. In 58.0.28 the components are `Box`,
  `Button`, `FilledTonalButton`, `OutlinedButton`, `ElevatedButton`,
  `TextButton`, `Checkbox`, `CircularProgressIndicator`, `Column`, `Image`,
  `LazyColumn`, `LinearProgressIndicator`, `LoadingIndicator`,
  `RadioButton`, `Row`, `Spacer`, `Switch` and `Text`. The modifiers are
  `background`, `cornerRadius`, `fillMaxHeight`, `fillMaxSize`,
  `fillMaxWidth`, `height`, `padding`, `paddingAll`, `size`, `width`,
  `wrapContentHeight` and `wrapContentWidth`.
- When you cannot confirm a part, do not use it, and say so.
- iOS `Link` tap area: on the iOS 27.2 simulator, a grid of `Link` cells
  with a large picture (52 pt) above the name lost the tap at the center of
  the picture: the root `widgetURL` opened. A transparent shape on top did not
  help. A row `Link` (`HStack` with a 30 pt picture, text and `Spacer`) took
  the tap everywhere, also on the picture. Use rows for tap targets, two per
  line at most. Check each tap target on a device: the SpringBoard log (`log
  show --predicate 'process == "SpringBoard" AND eventMessage CONTAINS
  "CHUISWidgetRequestLaunchAction"'`) shows the URL of each tap.
- Check the parts that look possible but are not:
  - **Android tap.** Upstream `expo-widgets` 58.0.28 has no action that opens
    the app: a button with a `target` only runs its `onPress`, which returns
    new props. This repository patches it
    (`patches/expo-widgets@58.0.28.patch`): the modifier
    `{ $type: "widgetURL", url }` on a `Row`, `Column`, `Box`, `Text` or
    `Image` opens the deep link. Check that the patch is still in
    `package.json` `patchedDependencies` for the installed version. Without
    it, an Android design cannot open the app or a chat.
  - **Android picker preview.** Upstream 58.0.28 writes no
    `android:previewImage` or `previewLayout`, so the widget picker shows
    only the app icon. The repository patch adds `android.previewImage` (a
    PNG path from the app root) to each widget in `app.json`. Make a preview
    PNG with sample data for each new Android widget
    (`apps/mobile/assets/widgets/`), and change it when the layout changes.
  - **Android shapes and effects.** There is no border, shadow, opacity,
    gradient, blur, clip shape or rotation. Draw a circle avatar, a ring, a
    gradient or a badge as a picture that the app writes to
    `widgetsDirectory`, as the Live Activity does with Skia. There is no
    offset either: for a picture that comes out of a corner, the app writes
    a cut copy (the top-left part, `agent-corners` in
    `model/widget-pictures.ts`) and the layout puts it at `bottomEnd`.
    `cornerRadius` has an effect only on Android 12 (API 31) and later; the
    corners are square before it.
  - **Android text.** Font weights are only normal, medium and bold
    (`toGlanceFontWeight`). The font is the system font of the launcher, not
    Inter. Sizes are in sp, so the user's font scale changes them.
  - **Android colors.** Colors are fixed values (`toGlanceColorProvider`).
    There are no Material You dynamic colors. Choose light or dark colors from
    `environment.colorScheme` when the widget draws.
  - **Android size.** There is no widget family and no timeline. The
    `environment` gives `colorScheme`, and `widgetSize` in dp only with the
    patch above (upstream 58.0.28 does not send it). The user can resize the
    widget. The layout must choose its form from `widgetSize` and work at
    each size of the resize range.
  - **Android list spacing.** The renderer ignores `verticalArrangement={{ spacedBy }}`
    on `LazyColumn` and `Column`. Give each item its own bottom `padding`.
  - **Android layout.** Glance gets no `weight` and no `spaceBetween` or
    `spaceAround` arrangement from `expo-widgets`: a `Spacer` has only a
    fixed size and cannot push content to an edge. Put content at the
    bottom or the end with a `Box` that holds a second full-size `Column` or
    `Row` with `verticalAlignment="bottom"` or `horizontalAlignment="end"`,
    or with fixed sizes.
  - **iOS interaction.** The small widget has one tap target: all of it
    (`widgetURL`). An inline Lock Screen widget also has one. A `Button` or a
    `Toggle` needs iOS 17; below it, the tap opens the app. There is no text
    input, scroll, gesture, hover or long press menu of your own.
  - **No live data.** Widgets update a limited number of times each day. Do
    not design a value that changes each second or a spinner. Show the age of
    the data. A fixed text such as "5 min ago" becomes wrong. On iOS, use
    `Text` with `date` and `dateStyle` (`relative`, `timer`, `time`): the
    system updates it. Android has no such text, so show a clock time.
  - **Motion.** Only the transition when new data comes, up to 2 seconds, on
    iOS. Nothing on Android.
  - **Rendering modes on iOS.** On the home screen the user chooses light,
    dark, tinted or clear. Tinted and clear remove the background, remove the
    colors of the content and tint it (accented mode). The Lock Screen and
    StandBy at night are monochrome (vibrant mode). Meaning must not depend on
    color only. `@expo/ui` 58 has no `widgetAccentable`, so you cannot choose
    the accent group of text. For a picture, `widgetAccentedRenderingMode`
    chooses whether it keeps its colors. Read `modifiers/widgets.d.ts` again
    for a newer version.
  - **Lock Screen families** (`accessoryCircular`, `accessoryRectangular`,
    `accessoryInline`) are iOS only. Inline is one line of text and at most one
    SF Symbol.
  - **StandBy** shows a small widget larger and without its background. The
    background must be the container background
    (`containerBackground(style, "widget")`), not a shape in the content.
  - **Pictures** come only from `widgetsDirectory` or SF Symbols. Keep them
    small: the widget extension has a low memory limit. On Android, an
    `Image` whose file does not exist draws an error text, so send a picture
    name only after the file is written.
  - **Text size on iOS.** The widget does not get the text size, but
    `dynamicTypeSize({ max })` caps it. Use it so that a list is not cut at
    the accessibility sizes.
  - **Privacy.** On a locked iPhone, the system can hide content marked with
    `privacySensitive`. Plan which text hides.
- Sizes and spacing:
  - Text is 11 pt or larger (Apple). On Android, use the same minimum in sp.
  - A tap target is 44 × 44 pt on iOS and 48 × 48 dp on Android.
  - iOS content margins are 16 pt, or 11 pt for grouped content. Smaller on
    the Lock Screen. Use `widgetContentMargins` from the environment; do not
    set your own margins. Exception: a card inside the widget needs the
    11 pt margin. Then set `ios.contentMarginsDisabled` for the widget in
    `app.json`, add the padding in each layout, and give the Lock Screen
    families `padding({ ...environment.widgetContentMargins })`.
  - On iOS the system sets the corner radius of the widget. Inner shapes use
    the container shape. On Android 12 and later the launcher sets the
    radius (at most 28 dp); inner corners must be smaller.
- When a variant needs a part that a platform cannot draw, change the variant,
  or give it a different form on that platform and show both. Do not show it
  with a note.

## Step 3 — Choose the directions

Each direction must be a different answer to the problem, not a different
color. Change at least one of these between variants:

- Information hierarchy: the one thing that the user sees at a glance.
- Size: which families the widget offers, and what each larger size adds.
- Interaction: the tap only opens the app, a deep link for each row, or a
  button that acts in the widget (iOS 17 and later).
- Density: one big value, or a short list.
- Configuration: the same content for each user, or a setting that the user
  edits (iOS 17 and later only; Android has no configuration in
  `expo-widgets`). In `app.json`, each parameter name, enum `default` and
  enum `value` must be a Swift identifier (`^[A-Za-z_][A-Za-z0-9_]*$`), also
  for a `dynamic` enum; prebuild stops on `""`. The values that the app sends
  at runtime to a dynamic enum can be any string.

Give each direction a letter, a short name, one sentence for its idea, and
one sentence for its main cost. Do not ask the user to approve the directions.
Build them.

## Step 4 — Build the HTML file

### File

Make one self-contained file:
`.openbot-build/prototypes/<feature>/prototype.html` (git ignores
`.openbot-build/`). Put the CSS and the JavaScript inline. Do not load fonts,
scripts, images or styles from the network, and do not import repository
code. Put pictures in the file as data URIs, or draw them with CSS on iOS
only.

Put the screenshots of Step 5 in the same folder.

### Frame

Draw a part of the real home screen or Lock Screen around the widget, so that
the user sees its size next to app icons and other widgets:

- **iOS sizes.** Use the sizes in points from the "iOS dimensions" table of
  the Apple widget guidelines (Step 2 link). The default is the screen size
  of the simulator that you use for the reference. Also offer the smallest
  screen in the table that the minimum iOS version supports. Draw the app
  name label under a home screen widget. Do not invent a size.
- **Android sizes.** Use the table "Determine a size for your widget" in
  `https://developer.android.com/develop/ui/views/appwidgets/layouts`: in
  portrait, `n × m` cells are `(73n − 16) × (118m − 16)` dp on a 5 × 4
  grid. Offer the default cell size of each variant and the smallest and
  largest size of its resize range.
- **Shape.** Clip the widget with the system corner radius of the platform.
  On Android, also offer "Android 11 and earlier" with square corners.
- **Margins.** Add a "Show margins" swatch that draws the content margins and
  the tap targets over the widget.
- **Wallpaper.** Add a light, a dark and a photo wallpaper. The clear and the
  tinted modes show it through the widget.
- **Colors.** Write each color in a CSS custom property with its platform
  name, for example `--ios-secondary-label: …;` or
  `--android-on-surface: …;`, so that Step 7 maps it back. Use the agent
  colors and the brand tokens from `apps/mobile/global.css`.
- **Typography.** iOS: the sizes of the SwiftUI text styles, with
  `font-family: "SF Pro Text", -apple-system, system-ui`. Android:
  `font-family: Roboto, system-ui`, weights 400, 500 and 700 only. Write the
  text style or the sp size beside each size in the CSS.

### Build check

Make the HTML check that each design is possible:

- Each element inside a widget has `data-ios` and `data-android` with the
  name of the part from the build table that draws it (for example
  `data-ios="Text" data-android="Text"`). Use `data-android="none"` only in a
  variant that does not show that element on Android.
- A list in the script holds the allowed names: the iOS parts of the build
  table and the Android components of Step 2.
- For Android renders, the script also reads the computed style of each
  element. It reports `box-shadow`, `border`, `opacity` less than 1, a
  gradient, `filter`, `backdrop-filter`, `transform`, `clip-path`, a font
  weight other than 400, 500 or 700, a radius on a part that is not a
  `Box`, a `Column`, a `Row`, an `Image` or a button, and a `flex-grow` or
  `justify-content: space-*` that pushes content (see Android layout).
- When a check fails, the page shows a red bar with the element and the rule,
  and logs it to the console. Do not show the variants until the bar stays
  hidden for each variant, platform, size and mode.

### Swatches

Put the swatches beside the frame, not on it. One row for each axis:

- **Variant**: `Current` (the reference screenshot, when the widget exists),
  then `A`, `B`, `C`, with the letter and the short name.
- **Platform**: iOS, Android.
- **Size**: the families of the variant on iOS (`systemSmall`,
  `systemMedium`, `systemLarge`, and the Lock Screen families), the cell
  sizes on Android.
- **Screen**: the screen sizes from [Frame](#frame).
- **Mode**: iOS light, dark, tinted, clear, Lock Screen, StandBy, StandBy at
  night (red). Android light, dark, Android 11 and earlier.
- **Data**: one swatch for each state in [Data states](#data-states) that the
  widget can have.
- **Action**: only when the widget has a button. `Succeeds`, `Fails`.
- **Text size**: iOS default (Large) and at least one accessibility size up
  to AX5. Android font scale 100 % and 200 %.
- **Locked**: only when the widget shows private text. Shows the redacted
  look and the app lock state.

A swatch change updates the frame at once. The URL hash keeps the selection
(for example `#b/android/4x2/dark/stale`), so that a link opens one state. Each
swatch is a real `button` with a label, and the swatches work with the
keyboard.

### Interaction

Make each variant clickable only where the device allows it. A tap on an iOS
widget shows a small note with the deep link that the app opens. A tap on an
Android widget does nothing outside its buttons, unless Step 2 found an open
action. A button changes the widget props as its `onPress` would. A "Next
update" button moves an iOS timeline to its next entry. Do not make a control
work in a way that the device cannot copy, for example a hover state, a
scroll, a swipe or a text field.

### Data states

Use the same fixtures in all variants, so that the user compares design, not
content. Build the fixtures in the shape of the props that the app will send,
with the real types from `packages/contracts`. Choose from:

| State | What the variant shows |
| --- | --- |
| Ready | Normal data |
| Gallery preview | The sample data of the widget gallery |
| Placeholder | The system placeholder before the first data: shapes in place of text |
| Signed out | The app has no account; the widget asks the user to sign in |
| Empty | No agents or no items |
| Waiting | Agents that wait for an approval or an answer |
| Stale | Data with its age, when the app has not written for some time |
| Locked | The device is locked, or the app lock is on |
| Long | Long agent and server names, many items, other languages |
| Many servers | Items from two or more servers |

Use the real text of the app: the English strings in
`packages/i18n/src/messages/en/mobile/`. The widget runtime cannot read the
catalog, so the app sends each text in the props. Draft new copy as literals
in one `COPY` object in the script.

### Other rules

- Do not change product code, `app.json`, the contracts or the i18n catalog
  for a prototype.
- Do not add dependencies or tests for a prototype.

## Step 5 — Check and capture

1. **Reference.** Take a screenshot of the home screen on the iOS simulator
   and on the Android emulator. Use the device tools of the harness when it
   has them (in T3 Code, `device_open` and `device_screenshot`). When the app
   or its widget is not installed, take the screenshot that you can, and say
   what it misses. A new build needs a separate request from the user
   (`apps/mobile/AGENTS.md`).
2. **Render.** Open the HTML file with the browser tools of the harness (in
   T3 Code, `html_preview` and `html_render`), or with Playwright. Take a
   screenshot of each variant on each platform in Ready and in each state and
   mode that is important to the decision. Make each screenshot of the frame
   only, at the device scale (3× for current iPhones, the density of the
   emulator for Android), so that its pixel size is the same as a device
   screenshot. Save them as `a-ios-medium-ready.png`,
   `a-android-4x2-dark.png`, and so on.
3. **Compare.** Put the screenshots beside `reference.png`. The widget size,
   the corner shape, the label and the space to the icons must look the same
   as on the device. When they differ, fix the frame, not the variant.
4. **Fix.** Fix clipped text, content in the margins, tap targets that are
   too small, failed build checks, and JavaScript errors in the console.
5. **Differences.** Write the list of points where the HTML can look
   different from the device, for this widget. Always check these:
   - the font: a browser without SF Pro or the launcher font breaks lines in
     other places;
   - the text size and the font scale of the user;
   - the parts that the HTML only draws: the tinted and clear effects, the
     Lock Screen vibrancy, the StandBy scale, the launcher corner radius and
     padding;
   - the launcher grid: cell sizes change between Android devices;
   - the data: when the app can write new props, so the age of the data;
   - each platform difference of the variant (for example no tap to open on
     Android);
   - a new prop or a new kind of data copy that the variant needs.

## Step 6 — Show the variants

Write one message:

1. Your assumptions from Step 1, as a short list, with each new prop and each
   data copy that needs a developer decision.
2. The link to the HTML file (absolute path), and how to use the swatches.
3. One table: variant, idea, strengths, costs, platform differences.
4. The build table from Step 2, with each part that the variants use.
5. The list of differences from Step 5.
6. The screenshots, embedded with their absolute paths, with `reference.png`
   first.
7. Your recommendation, in one sentence, with the reason.
8. One question: which direction, or which mix (for example "B with the
   small size of A").

Then stop. Do not commit, push, or open a PR unless the user asks.

## Step 7 — After the user chooses

- **More rounds**: when the user asks for changes or a mix, change the HTML
  file and repeat Steps 5 and 6. Remove the variants that the user rejected.
- **Implement**: when the user tells you to build the chosen direction, build
  it in product code with the normal repository rules:
  - Get the developer decision on the data copy first, and add it to the
    Product constraints of the root `AGENTS.md`.
  - Add the widget to the `widgets` list of the `expo-widgets` plugin in
    `apps/mobile/app.json`, with `ios.supportedFamilies`, the `android` cell
    sizes and resize mode, and `enableAndroid: true` when Android is in
    scope. Set `initialLayout` so that the gallery shows the widget before the
    first start.
  - Write the layout as a `'widget'` component with `createWidget`: an iOS
    file with `@expo/ui/swift-ui` and an Android file with
    `@expo/ui/jetpack-compose`. Build each part with the part from the build
    table. Use the colors and the text styles that the CSS names. Declare each
    constant inside the widget function: the bundler does not copy module
    scope.
  - In the app, write the props when the data changes, the pictures to
    `widgetsDirectory`, and the text from catalog keys with `currentText()`
    ([docs/i18n.md](../../../docs/i18n.md)). Move each `COPY` string to a
    `mobile.` key. Delete the props and the pictures at sign-out, session
    expiry and server removal.
  - Lint the changed files with `biome check --write --max-diagnostics=none <paths>`.
    Do not run the mobile typecheck by hand.
  - Build and install on a simulator or emulator only on the user's request.
  - Say that the change makes a new runtime version: `app.json` and the
    widget target change, so it cannot go to the store build over the air.
  - Write release notes in `apps/mobile/changelog.d/<branch>.md`.
- **Reject**: when the user rejects all directions, delete the prototype
  folder.

Never commit the prototype HTML file or its screenshots.
