// Drives the product through the story and freezes a beat at each moment the video needs into
// beats/<name>.html, with a screenshot of each in shots/. Re-run it as often as you like against
// the same running app. Usage: APP_URL=http://localhost:3000 node drive.mjs
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { openBrowser } from "__SKILL__/scripts/browser.mjs";
import { saveBeat } from "__SKILL__/scripts/snapshot.mjs";

const OUT = import.meta.dirname;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
// The viewport beats are frozen at. Change story.html's .app size to match.
const WIDTH = 1440;
const HEIGHT = 720;

NodeFS.rmSync(NodePath.join(OUT, "beats"), { recursive: true, force: true });
NodeFS.mkdirSync(NodePath.join(OUT, "shots"), { recursive: true });

const { browser, page } = await openBrowser({ width: WIDTH, height: HEIGHT, colorScheme: "dark" });
const started = Date.now();
const beat = async (name) => {
  // Park the pointer in a corner so no hover state is frozen in.
  await page.mouse.move(WIDTH - 1, HEIGHT - 1);
  await page.waitForTimeout(250);
  await saveBeat(page, OUT, name);
  await page.screenshot({ path: NodePath.join(OUT, "shots", `${name}.png`) });
  console.log(`beat ${name} at ${((Date.now() - started) / 1000).toFixed(1)}s`);
};

try {
  await page.goto(APP_URL);
  // Walk the story: click, type and wait like a user, and call beat(name) at each moment the
  // video needs (before an action, once typed, once the result shows).
  await beat("start");
} catch (error) {
  await page.screenshot({ path: NodePath.join(OUT, "shots", "failure.png") });
  throw error;
} finally {
  await browser.close();
}
