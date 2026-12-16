# OpenBot patches to Baileys

Upstream: <https://github.com/WhiskeySockets/Baileys>, tag `v7.0.0-rc14`, commit
`7e7b0757e3f9f3c7789fb1cfd2f241d5002a199a`. License: MIT (`LICENSE`, kept unchanged).

Copied: `src/` and `WAProto/` (without `WAProto/fix-imports.js`). Every changed line has an
`OPENBOT PATCH` comment.

## Why

Upstream Baileys imports `libsignal` (GPL-3.0) for Signal sessions and sender keys, and
`whatsapp-rust-bridge`, whose WebAssembly build contains `wacore-libsignal` (files marked
`AGPL-3.0-only`). OpenBot is PolyForm Noncommercial 1.0.0 and cannot ship either. The patches remove
both and plug in OpenBot's clean-room Signal module (`../../src/signal`, see `../../README.md`).

## Removed

- `src/Signal/libsignal.ts`: the libsignal repository. OpenBot passes its own `makeSignalRepository`.
- `src/Signal/Group/*`: the sender key code, which imported `libsignal/src/crypto` and
  `libsignal/src/curve`. Its origin could not be confirmed, so it is not kept.
- `src/__tests__/`: upstream Jest tests.

## Changed

| File | Change |
| --- | --- |
| `src/Utils/crypto.ts` | `Curve` uses `src/signal/curve.ts`. `md5` and `hkdf` use `node:crypto` (synchronous, as the bridge was). |
| `src/Utils/lt-hash.ts` | The JavaScript LT-hash of Baileys 6.7.24 (MIT), synchronous, `subtractThenAdd(base, subtract, add)`. |
| `src/Utils/chat-utils.ts` | `mutationKeys` is the HKDF expansion of Baileys 6.7.24 (`WhatsApp Mutation Keys`, 160 bytes). |
| `src/Defaults/index.ts` | No `makeSignalRepository` default; `DEFAULT_CONNECTION_CONFIG` omits it. |
| `src/Types/index.ts` | `UserFacingSocketConfig` requires `makeSignalRepository`. |
| `src/index.ts` | Exports `Signal/lid-mapping` (`LIDMappingStore`). |
| `src/Utils/messages-media.ts` | `Crypto.Decipheriv` in place of `Crypto.Decipher`, which `@types/node` 24 removed. |
| `src/Utils/messages-media.ts` | `downloadEncryptedContent` joins the download to the decrypt stream with `pipeline`, not `pipe`, so an error of the download (a connection cut in the middle of a file, `TypeError: terminated`) ends the returned stream with that error. Upstream throws it as an uncaught exception, which shows the error box of the desktop app, and the returned stream never ends, so the file download and app-state sync wait forever. Upstream issue #2750 (closed by the stale bot), PR #2716 (not merged). |
| `src/Types/optional-modules.d.ts` | New: declares the optional `link-preview-js`, which OpenBot does not install. |
| `src/Socket/socket.ts` | Handles `companion_reg_refresh`, which WhatsApp sends after the phone scans the code since July 2026: before a link, a new adv secret and the same code drawn again. Each code reads the adv secret when it is drawn. Upstream issue #2737, open PR #2765. Without it, the phone shows "Couldn't link device". |
| `src/Socket/messages-recv.ts` | `sendMessageAck` reads `creds.me?.id`, so a node before the link (such as `companion_reg_refresh`) gets its ack. Upstream issue #2738, PR #2749. |
| `src/Socket/messages-recv.ts` | The socket emits `openbot:node` (node, `true`) when the handler of a message, call, receipt or notification node starts, and (node, `false`) when it ends, online or offline. OpenBot reconnects a socket whose node waits too long: a stalled handler holds the ack, and WhatsApp then stops delivering messages while keep-alives still pass. Upstream issue #2491 (open). |
| `src/Socket/messages-recv.ts`, `src/Utils/offline-node-processor.ts` | `handleStatus` acks each top-level `<status>` stanza, online (`CB:status`) and offline (the `status` type of the offline processor). WhatsApp now sends contacts' statuses this way. Without the ack, WhatsApp ends the stream about 50 minutes later with "Stream Errored (ack)", sends the stanzas again at each connect, and holds new messages behind them. OpenBot does not read statuses, so it only acks them. Upstream issue #2858, open PR #2883. |
| `src/Socket/socket.ts` | After `offline_preview`, the socket asks for a new `offline_batch` after each 100 offline stanzas, and every 10 s, until the `offline` node comes. Upstream asks once, and WhatsApp holds all new messages while more than 100 stanzas wait. Upstream issue #2954, open PR #2926. |
| `src/Socket/socket.ts` | The `creds.update` handler announces the push name only when the update carries a new one, with `type` `unavailable` (or `available` when `markOnlineOnConnect` is on). Upstream sends a presence with no type, which means available, on each update without `me` (key uploads, account sync), so the linked device shows online and the phone stops showing notifications. Upstream PR #2789 (closed by the stale bot, not merged). |
| `src/Utils/decode-wa-message.ts`, `src/Socket/messages-recv.ts`, `src/Socket/messages-send.ts` | A copy of our own message to a bot (Meta AI or a business AI, server `@bot`) gets the bot as `remoteJid`, with no `remoteJidAlt`. Upstream files it under our own number, so a self-chat client takes text meant for the bot as a self-chat message. Its sender receipt names the bot as `recipient` and goes `to` our sending device, so WhatsApp does not deliver it again. Upstream issue #2822 (closed by the stale bot), PR #2893 (closed, not merged). |
| `src/Utils/decode-wa-message.ts` | `unwrapDeviceSentMessage` keeps the `messageContextInfo` that our phone puts beside `deviceSentMessage`, as upstream commits `793d884` and `cf1b1ed` (Baileys 7.1.1) do; an inner value wins. Upstream drops it, so the HD copy of a photo or video sent from our phone has no `messageAssociation` and OpenBot reads it as a second message. Upstream issue #2981 (closed). OpenBot issue #27376. |
| `src/Socket/messages-send.ts` | `refreshMediaConn` does not keep a failed `media_conn` query: it logs a warning and asks again. Upstream keeps the rejected promise until the socket closes, so after one failed query (such as a timeout) each file upload of the socket fails and text still sends. Upstream fixed it in PR #2579 (`safeAwaitMediaConn`), after rc14. |

## Updating from upstream

1. Download the new tag into an empty folder outside the repository.
2. Replace `src/` and `WAProto/`, then delete `src/Signal/libsignal.ts`, `src/Signal/Group/`,
   `src/__tests__/` and `WAProto/fix-imports.js`.
3. Apply each change in the table again. Drop a row when upstream has the same fix. `grep -rn "libsignal\|whatsapp-rust-bridge" src` must find
   only `OPENBOT PATCH` comments.
4. Compare upstream's dependency list with `packages/whatsapp/package.json`, and check the license
   of each new package.
5. Check that `Types/Signal.ts` (`SignalRepository`) did not change. If it did, update
   `src/signal-repository.ts`.
6. Run `bun run --cwd packages/whatsapp vendor:types`, `bun run --cwd packages/whatsapp typecheck`
   and `bun scripts/whatsapp-signal-e2e.ts`.
7. Update the tag and commit at the top of this file.
