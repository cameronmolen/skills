#!/usr/bin/env node
// Renders a story page frame by frame: every animation is paused and seeked, so output is deterministic.
// Usage: capture.mjs <story.html> <outDir> [--at <seconds,...>] [--fps 30]
import * as NodeFS from "node:fs";
import * as NodeHttp from "node:http";
import * as NodePath from "node:path";

import { findChrome, loadChromium } from "./browser.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const [, value] = args.splice(i, 2);
  return value;
};
const at = flag("--at");
const fps = Number(flag("--fps") ?? 30);
const [html, outDir] = args;
if (!html || !outDir) {
  console.error("usage: capture.mjs <story.html> <outDir> [--at <seconds,...>] [--fps 30]");
  process.exit(2);
}

const chromium = loadChromium();

// Served over HTTP, not file://, so the story can reach into its beat iframes.
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};
const root = NodePath.dirname(NodePath.resolve(html));
const server = NodeHttp.createServer((req, res) => {
  const file = NodePath.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root)) return void res.writeHead(403).end();
  NodeFS.readFile(file, (error, body) => {
    if (error) return void res.writeHead(404).end();
    const headers = {
      "content-type": TYPES[NodePath.extname(file)] ?? "application/octet-stream",
      "accept-ranges": "bytes",
    };
    // Chromium seeks a <video> only when its server answers byte ranges.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    if (!range) return void res.writeHead(200, headers).end(body);
    const start = range[1] ? Number(range[1]) : body.length - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
    res
      .writeHead(206, { ...headers, "content-range": `bytes ${start}-${end}/${body.length}` })
      .end(body.subarray(start, end + 1));
  });
}).listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));

// Every animation in the story and in its beat iframes, and every Kit.clip video, paused at `ms`.
const seek = async (ms) => {
  const docs = [
    document,
    ...[...document.querySelectorAll("iframe")].map((f) => f.contentDocument).filter(Boolean),
  ];
  for (const doc of docs)
    for (const a of doc.getAnimations()) {
      a.pause();
      a.currentTime = ms;
    }
  await window.Kit?.seekClips?.(ms);
};

if (!at) NodeFS.rmSync(outDir, { recursive: true, force: true });
NodeFS.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: findChrome(chromium),
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1.2,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (r) => errors.push(`failed to load ${r.url()}`));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/${NodePath.basename(html)}`);
  await page.evaluate(async () => {
    await window.Kit?.ready;
    await document.fonts.ready;
    window.setup?.();
  });
  await page.evaluate(
    async ([seekSource]) => {
      window.__seek = new Function(`return ${seekSource}`)();
      await window.__seek((window.layoutTime ?? 15) * 1000);
      window.placeCursor?.();
    },
    [seek.toString()],
  );
  if (errors.length) throw new Error(`story page errors:\n${errors.join("\n")}`);
  const total = await page.evaluate(() => window.totalDuration);
  if (!total) throw new Error("story must set window.totalDuration (Kit.timeline does this)");
  if (total < 10 || total > 30)
    throw new Error(`a launch video runs 10–30 s; Kit.timeline makes this one ${total.toFixed(1)}s`);

  const indices = at
    ? at.split(",").map((s) => Math.min(Math.round(Number(s) * fps), Math.round(total * fps) - 1))
    : [...Array(Math.round(total * fps)).keys()];
  for (const i of indices) {
    await page.evaluate((t) => window.__seek((window.warp ? window.warp(t) : t) * 1000), i / fps);
    const name = at
      ? `t${(i / fps).toFixed(2).padStart(6, "0")}.png`
      : `f${String(i).padStart(4, "0")}.png`;
    await page.screenshot({ path: NodePath.join(outDir, name) });
  }
  console.log(`${indices.length} frame(s) -> ${outDir} (video length ${total.toFixed(1)}s)`);
} finally {
  await browser.close();
  server.close();
}
