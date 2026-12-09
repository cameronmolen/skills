// Finds Playwright and a Chromium for the other scripts, wherever the skill is installed.
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

const SKILL = NodePath.resolve(import.meta.dirname, "..");
export const CACHE = NodePath.join(NodeOS.homedir(), ".cache/launch-video");

// The product's own playwright-core when it has one, else the skill's cache.
export const loadChromium = () => {
  for (const base of [process.cwd(), SKILL, CACHE]) {
    try {
      return NodeModule.createRequire(NodePath.join(base, "noop.js"))("playwright-core").chromium;
    } catch {}
  }
  console.error(`playwright-core is not installed. Run once: npm i --prefix ${CACHE} playwright-core`);
  process.exit(1);
};

// Playwright's pinned revision is often not downloaded; any cached Chromium or an installed
// Chrome renders the same CSS.
export const findChrome = (chromium) => {
  if (process.env.CHROME) return process.env.CHROME;
  const pinned = chromium.executablePath();
  if (NodeFS.existsSync(pinned)) return pinned;
  const caches = [".cache/ms-playwright", "Library/Caches/ms-playwright"]
    .map((d) => NodePath.join(NodeOS.homedir(), d))
    .filter(NodeFS.existsSync);
  const builds = caches
    .flatMap((cache) =>
      NodeFS.readdirSync(cache)
        .filter((d) => /^chromium-\d+$/.test(d))
        .map((d) => ({ cache, d, rev: Number(d.split("-")[1]) })),
    )
    .sort((a, b) => b.rev - a.rev);
  const candidates = [
    ...builds.flatMap(({ cache, d }) => [
      NodePath.join(cache, d, "chrome-linux64/chrome"),
      NodePath.join(cache, d, "chrome-linux/chrome"),
      NodePath.join(
        cache,
        d,
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      ),
      NodePath.join(cache, d, "chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium"),
      NodePath.join(cache, d, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
    ]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  const found = candidates.find(NodeFS.existsSync);
  if (!found) {
    console.error(
      "No Chromium found. Set CHROME=/path/to/chrome or run `npx -y playwright install chromium`.",
    );
    process.exit(1);
  }
  return found;
};

/**
 * A headless page at the size beats are frozen at. `init` runs in every page before the app's
 * own scripts, e.g. to seed localStorage with release settings or hide a dev banner.
 */
export async function openBrowser({
  width = 1440,
  height = 720,
  colorScheme = "dark",
  args = [],
  init,
} = {}) {
  const chromium = loadChromium();
  const browser = await chromium.launch({
    executablePath: findChrome(chromium),
    args: ["--no-sandbox", ...args],
  });
  const context = await browser.newContext({ viewport: { width, height }, colorScheme });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  return { browser, context, page };
}
