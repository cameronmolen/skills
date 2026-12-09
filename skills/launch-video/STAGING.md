# Staging frozen beats

A **staging** is the real product running locally on fictional data, walked through the story by `drive.mjs`, which freezes the page at each beat with `saveBeat`.

## Run the product

1. **Start it** with the repo's own dev or preview command, in the background, against a fresh data directory or database kept outside the checkout (e.g. `~/launch-videos/<slug>/home`). Prefer a production build or the release flags when the dev build shows dev-only UI.
2. **Seed fictional data** through the product's own paths: its seed scripts, fixtures, CLI or API. Data a real flow can't produce cheaply goes into the product's own stores (database rows, `localStorage`, IndexedDB written from the page, then a reload), never painted into pixels.
3. **Fake what costs money or touches real accounts**: LLMs, payments, email, third-party APIs. Use the product's test mocks, a replay or fixture mode if it has one, or a small local stub server the app is pointed at through its config.

Done when the app shows the story's opening state with only fictional data, and no request leaves the machine for a real account.

## Drive it

`drive.mjs` (from `new.sh`) opens a headless page with `openBrowser({ width, height, colorScheme, init })` and walks the flow, calling `beat(name)` at each moment the video needs: before an action, once typed, once the payoff shows. `init` runs before the app's scripts, e.g. to set release settings in `localStorage`. Re-run it as often as you like against the same servers; it rewrites `beats/` and writes `shots/<name>.png` to check each state.

`APP_URL=http://localhost:<port> node <dir>/drive.mjs`

- **Viewport**: 1440×720 by default. Pick the size the feature reads best at, and match `.app` in the story.
- **Gestures**: hold the mouse down, move in steps, and `beat` mid-drag to freeze the app's own drag line and highlight; animate between those beats with `Kit.reveal`.
- **Streaming UI** (a progress feed, a running job): freeze several beats on timers to catch early, mid and done states, since the UI often summarises once finished.

## Traps

- **Leaks.** Grep `beats/` for the real hostname, username, home path, emails and tokens before rendering. `snapshot.mjs` drops hidden inputs' values, but visible text, avatars and URLs stay as the app drew them.
- **Cross-origin iframes** freeze as empty boxes (`data-kit-iframe`). Stage that content same-origin or hand-build it.
- **WebGL canvases** freeze blank unless the app draws with `preserveDrawingBuffer`; take a screenshot of the canvas and place it as an image in the beat instead.
- **Scrolling panels** freeze at different scroll offsets per beat. Freeze at a viewport tall enough that nothing scrolls, or uncap the panel with `Kit.css`.
- **Transform-positioned elements** (virtualized list rows): `rise` or `pop` on one replaces its transform and it jumps. Animate an element inside it.
- **The app's own animations** (spinners, shimmer) freeze into the beat and get seeked with the story, which can leave text invisible. Cancel them in `setup()`: `Kit.beat(name).contentDocument.getAnimations().forEach((a) => a.cancel())`.
- **Hover state**: `beat` parks the pointer in a corner first; move it elsewhere if the corner hovers something.
- **Your own environment**: config read from `HOME`, the checkout's git branch, or your signed-in accounts can show up. Point `HOME` and data directories at fake ones, and keep staged projects outside this checkout.
