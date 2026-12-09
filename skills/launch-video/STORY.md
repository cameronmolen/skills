# Story anatomy

`story.html` stacks the beats and adds the motion. Everything runs on one clock in **animation seconds**: `capture.mjs` serves the directory over HTTP, loads the beats and clips, calls `setup()`, seeks to `layoutTime`, calls `placeCursor()`, then seeks every animation (in the story and inside each beat) and every clip to each frame's time. Nothing may depend on real time.

## Layout

- **Canvas** 1600×900 CSS px, rendered at device scale 1.2 to 1920×1080. The app window `.win` is 1520×760 at (40, 26).
- **Beat size.** Each beat records the viewport it was frozen at (the `kit-viewport` meta). Size `.app` and its iframes to match and scale them into the window: 1440×720 → 1.0556 (beat point (x, y) is canvas (40 + 1.0556·x, 26 + 1.0556·y)), 1600×800 → .95.
- **Theme.** The `:root` variables drive the story layer: `--bg`, `--text`, `--muted`, `--dim`, `--chip`, `--font`, `--mono`, and `--accent`, which tints the background glow, `Kit.glow` and click ripples.

## Targets

`"<beat> >> <css>"` targets an element inside a beat, `"* >> <css>"` every beat, and plain CSS the story itself. Prefer the product's `data-*`, `id` and `aria-label` attributes over generated class names; `find.mjs` prints them. A trailing `:text(words)` keeps the matches containing those words, e.g. `[role=menuitem]:text(Export)`.

## `setup()`

`Kit.beats([[name, at, fade?], ...])` gives each beat one visibility window. Then the motion, all at absolute times:

- `Kit.pop / rise / slide / stagger / type / press / punch / fadeIn / fadeOut / draw / reveal` animate elements inside a beat. `type` is a typewriter clip; `reveal` wipes in a drag line between two frozen mid-drag beats.
- `Kit.glow(target, at)` draws an accent ring on the story layer, so the app's overflow can't clip it.
- `Kit.anim(target, keyframes, { at, dur, ease })` takes raw keyframes; `Kit.visible(target, from, to, fade)` is one visibility window for any element.
- `Kit.css(beat, text)` adds CSS to a beat (`"*"` for all), e.g. to uncap a scrolling panel.
- `Kit.text(targets, value)` is a static edit to a frozen page. Report every one at handback.
- `Kit.clip(video, at, { from, rate })` plays a recorded `<video>` on the story clock (see [RECORDING.md](RECORDING.md)).

Two animations on one property of one element fight: the later one wins for its whole fill. Give an element one animation per property, as `Kit.beats` does for visibility.

## `placeCursor()`

Wrap it in `Kit.measure(() => ...)` and call `Kit.camera(steps)` and `Kit.cursor("#cur", steps)` there. Both take `{ t, on|at: target | [x, y], ... }` steps measured at `layoutTime` with the camera at rest, so pick a `layoutTime` after every entrance has finished.

- **Camera** steps centre `on` at screen height `y` (default 420, clear of the captions) at scale `s`; `on: "full"` shows the whole canvas. Repeat a step at a later `t` to hold.
- **Cursor** steps move to `at` (omit it to hold); `click: true` presses at `t` and draws a ripple; `hidden: true` fades the cursor out by `t`.

## Captions, pacing and outro

- **Captions** `.cap`: a numbered chip, a bold lead phrase and a muted rest, short enough to read in two seconds. Play them with `Kit.captions([[selector, from, to], ...])`, which throws if two overlap, since two captions crossfading read as garbled text.
- **Pacing**: `Kit.timeline([[realSeconds, animFrom, animTo], ...])` maps video time to animation time; `animFrom == animTo` holds a frame. It also sets the video's length. Slow a key interaction by giving its animation span more real seconds.
- **Outro** `.outro`: the logo and a two-line headline naming what shipped in plain words ("Move-in calendar now / skips closed days"), nothing else. Hold it about 3 s; its last frame becomes `outro.png`.
