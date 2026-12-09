---
name: launch-video
description: Make a 10–30 second launch video of a feature or release, built from the real product with added motion.
disable-model-invocation: true
argument-hint: "[feature, PR, branch, or release]"
---

# Launch video

A launch video is 10–30 seconds, never longer or shorter: the product goes through one **story** in one to three **beats**, the camera punches in on each, a caption names it, and an outro card closes. A release with several features gets one numbered beat per feature, at most three; pick the strongest and name the rest in the announcement post. Frames render one by one in headless Chromium, so the output is deterministic: a 1920×1080, 30 fps MP4 plus `outro.png`.

Every beat is a real screen of the product, from one of three sources, mixed freely in one story:

- **Frozen** (the default for web UIs): drive the running app with Playwright and freeze the page at each beat into `beats/<name>.html`. The story animates the real DOM, so re-staging updates the video. See [STAGING.md](STAGING.md).
- **Hand-built**: a `beats/<name>.html` written by hand from the real component's markup, styles, icons and strings, for what staging can't reach (a CLI's output, a screen behind paid infrastructure). It drifts as the product changes, so keep it for gaps.
- **Recorded**: a screen recording of a native, mobile or desktop app, cut and played as a `<video>` on the story clock. See [RECORDING.md](RECORDING.md).

`<skill>` below is this file's directory. The scripts need Node 20.11+, `ffmpeg` on PATH, `playwright-core` (the product's own, or `npm i --prefix ~/.cache/launch-video playwright-core` once), and a Chromium (Playwright's cache, Google Chrome, or `CHROME=/path`).

## Workflow

1. **Learn the feature** from `$ARGUMENTS`: read the PRs, release notes or diff, and the components it touches. Write the one thing a user can now do that they couldn't before, in the user's words. Find the brand in the repo: production logo, palette and fonts (CSS tokens, theme config). Done when you have that sentence and the brand, or a list of what the repo doesn't hold.
2. **Write the story** before any code: who the user is, what they want, and the beats that get them there, each with its caption and its **payoff** (the visible result). Show the user the story, captions, outro headline and anything step 1 couldn't find, and wait for their go-ahead: the angle is theirs to pick, and staging is expensive to redo.
3. **Create the working directory**: `<skill>/scripts/new.sh ~/launch-videos/<slug> [logo]` writes `story.html`, `kit.js` and `drive.mjs`. Set `story.html`'s `:root` variables and `@font-face` to the product's palette and fonts, and fill in the outro (see [STORY.md](STORY.md)).
4. **Stage the beats**: [STAGING.md](STAGING.md) for frozen beats, [RECORDING.md](RECORDING.md) for clips. Done when every beat the story names exists and its screenshot shows the intended state.
5. **Animate**: one `<iframe data-beat>` per beat, then `setup()` and `placeCursor()`, per [STORY.md](STORY.md). `node <skill>/scripts/find.mjs <dir>/beats/<name>.html "<text>"` prints selectors and boxes for targets.
6. **Probe** with contact sheets, fix, repeat: `<skill>/scripts/sheet.sh <dir> 1,4.5,8,12,16,21,26`, then Read `sheet.png`, and the full-size frames in `<dir>/probe/` for small text. Times are video seconds; a probe takes about 2 s a frame. Done when every payoff, caption and the outro meet the quality bar at full size.
7. **Render**: `<skill>/scripts/render.sh <dir> <product>-<slug>` writes `<product>-<slug>.mp4` and `outro.png`. A 30 s video takes 3–6 minutes; run it in the background.
8. **Hand back** the video and outro embedded (`![...](/abs/path.mp4)`), the caption copy, a draft announcement post, every `Kit.text` edit, and anything you assumed rather than verified.

## Quality bar

- **The real product's look.** Every pixel the story moves is the real UI; mock only what can't be staged, rebuilt from the real component.
- **Punchier than the product.** Pops, glows, punch-ins and typing are welcome on top of the real UI.
- **Readable on a phone.** Captions are 40px; zoom the camera 1.5–1.9× onto whatever the beat is about. Text under ~14px after zoom: zoom further or cut it.
- **Slow enough to follow.** Slow key interactions to 0.6–0.8× and hold 0.8–1.5 s after each payoff, so the viewer sees the result before the next beat starts.
- **Every beat does something.** Show a real action and its visible result; a screen that only scrolls is not a beat. A multi-step beat follows one task through, so its steps read as one flow.
- **A realistic example**: something a user would really do, with the product's own tools rather than a workaround.
- **Distinct features read as distinct**: two features get two numbered captions and two separate payoffs.
- **The production brand**: production logo, palette and fonts, with the accent color only where the product uses it. Dev badges, staging banners and debug toolbars stay out.
- **Only shipped things.** Before showing a screen, check it ships enabled. Feature-flagged, beta or unannounced work stays out, even as background UI, unless the user asked for it; then the caption or post says where to turn it on. Ask when unsure.
- **Fictional demo data**: made-up people at `@example.com`, a fictional organization, project and machine name. Real customers, teammates, emails, repos, hostnames, tokens and the user's own data never appear.
- **Timing is checked, not assumed.** Typing finishes before the cursor clicks, a tooltip appears before it is read, and card text fits. The contact sheet catches these; full-size frames catch the rest.

## Delivery checklist

- [ ] 1920×1080, 30 fps, 10–30 s (`capture.mjs` refuses anything else).
- [ ] Every beat checked in a contact sheet and at full size.
- [ ] Beats grepped for the real hostname, username, emails and tokens; no unshipped feature on screen.
- [ ] `outro.png` embedded in the reply with the video.
