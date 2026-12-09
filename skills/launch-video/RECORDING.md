# Recorded clips

For a native, mobile or desktop app, record the real app on a simulator, emulator or desktop, cut the recording into one clip, and play it as a `<video>` inside the story. The story's camera, captions, glows and outro work on it as on a frozen beat.

## Record

1. **Stage** the app as in [STAGING.md](STAGING.md): fictional data, fake paid services, nothing from your own accounts.
2. **Dry-run** the flow once to learn tap coordinates and timing.
3. **Record** each beat with the platform's recorder: the T3 Code device tools when present (`record start` / `record stop` on the command `device_open` returns), else `xcrun simctl io booted recordVideo`, `adb shell screenrecord`, or `screencapture -v` on macOS. Pause between taps so each one reads. Retakes leave debris (extra records, threads, notifications); delete it before the next take.

Done when each beat has a recording whose payoff is on screen and held.

## Cut

`node <skill>/scripts/cut.mjs <spec.json>` joins segments into one clip and prints where each segment starts in the output, which are the beat times for `setup()`. Paths are relative to the spec.

```json
{
  "out": "clip.webm",
  "size": [416, 904],
  "fade": 0.2,
  "segments": [{ "src": "beat1.mov", "from": 1.2, "to": 6.5, "speed": 1 }],
  "boxes": [{ "src": "beat1.mov", "x": 0, "y": 0, "w": 416, "h": 40, "from": 2, "to": null, "color": "black" }]
}
```

- Speed up typing and loading (2.5–6.5×); keep taps and payoffs at 1–1.3×.
- `boxes` paint over a region from `from` to `to` (`null`: to the end), e.g. a debug label or a real carrier name. Use the background's color.
- Write `.webm`: every Chromium can seek VP9, while H.264 `.mp4` plays only in Chrome builds with proprietary codecs.

## Place

Put the clip inside `.cam` so the camera moves it, in a frame styled like the device (rounded corners, a bezel drawn in CSS), and drive it from `setup()`:

```html
<div class="device" id="phone"><video id="clip1" src="clip.webm" preload="auto"></video></div>
```

```js
Kit.visible("#phone", 0.5, 12, 0.3);
Kit.clip("#clip1", 0.5, { from: 0, rate: 1 });
```

`Kit.clip` holds the first frame before `at` and the last frame after the clip ends. Captions, numbered copy beside the device, and `Kit.glow` on the device frame carry the beat.

## Traps

- **Real data in the recording**: notification banners, status-bar carrier names, sidebars listing other accounts. Record with them hidden or cover them with `boxes`.
- **The on-screen keyboard** hides and reappears while text is typed. Keep typed text short, speed it up in the cut, and record the after-state as a second clip.
- **zsh** reads `$S[x]` as an array subscript and breaks ffmpeg filter graphs; let `cut.mjs` build them.
