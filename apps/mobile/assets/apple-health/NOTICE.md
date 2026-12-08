# Apple Health icon

`apple-health-icon.png` is Apple's Apple Health icon from `Icon-Apple-Health.dmg` in
[Apple Design Resources](https://developer.apple.com/design/resources/#technologies). It is not
under the PolyForm Noncommercial license of this repository. Apple owns it, and the "Developer
Artwork License Agreement for HealthKit" governs its use: only in the user interface of an iOS app,
by an Apple Developer Program member, unchanged, and as Apple's Human Interface Guidelines say.

- The app loads it only on iOS (`apps/mobile/src/features/chat/model/apple-health-icon.ios.ts`).
  Android and the desktop use a heart icon.
- Do not change, resize or reuse the file, and do not use it outside the iOS app.
- A maintainer accepted Apple's license and decided on 2026-12-08 to keep the file in this
  repository. That license does not allow the copy here or in the over-the-air bundles. To remove
  it, delete this folder and `apple-health-icon.ios.ts`: the card then shows the heart icon on iOS too.
