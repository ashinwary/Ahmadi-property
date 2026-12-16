// Measures page speed in a throttled phone-sized Chromium, the way Lighthouse's mobile test does,
// without adding Lighthouse as a dependency. Lab figures are estimates; real visitor figures
// come only after launch.
//
//   node scripts/measure-performance.mjs [base URL] [--runs 3] [--json out.json]
//
// Needs a production build running (npm run build && npm run start). Reports, per page, the median of
// the runs: server response time, Largest Contentful Paint, Cumulative Layout Shift, total blocking
// time (long tasks over 50 ms), the slowest response to a tap, and bytes sent over the network.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) ?? "http://localhost:3101").replace(/\/$/, "");
const runs = Number(args[args.indexOf("--runs") + 1] || 3) || 3;
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;

// Lighthouse's mobile settings: slow 4G and a CPU four times slower than this computer.
const network = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };
const cpuSlowdown = 4;

const pages = [
  "/", "/properties", "/properties?community=ajax&min_beds=3", "/properties/demo-1", "/communities",
  "/communities/ajax", "/buy", "/sell", "/about", "/contact", "/consultation", "/saved", "/privacy",
];

// Runs in the page before anything else: collects the figures as the browser reports them.
const observe = () => {
  const vitals = { lcp: 0, cls: 0, blocking: 0, inp: 0, lcpElement: "" };
  window.__vitals = vitals;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      vitals.lcp = entry.startTime;
      const el = entry.element;
      vitals.lcpElement = el ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.split(" ")[0] : ""}` : "";
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) vitals.cls += entry.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) vitals.blocking += Math.max(0, entry.duration - 50);
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (entry.interactionId) vitals.inp = Math.max(vitals.inp, entry.duration);
  }).observe({ type: "event", buffered: true, durationThreshold: 16 });
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const browser = await chromium.launch({ channel: "chrome" });
const results = [];

for (const path of pages) {
  const samples = [];
  for (let run = 0; run < runs; run++) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", network);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });
    let bytes = 0;
    let scriptBytes = 0;
    let requests = 0;
    const types = new Map();
    cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => {
      requests++;
      bytes += e.encodedDataLength;
      if (types.get(e.requestId) === "Script") scriptBytes += e.encodedDataLength;
    });
    await page.addInitScript(observe);

    const response = await page.goto(base + path, { waitUntil: "load" });
    if (!response?.ok()) throw new Error(`${path} answered ${response?.status()}`);
    await page.waitForLoadState("networkidle");
    // A tap on the menu button, the most common first interaction on a phone.
    const menu = page.getByRole("button", { name: /menu/i }).first();
    if (await menu.isVisible().catch(() => false)) {
      await menu.click();
      await page.waitForTimeout(300);
    }
    // Ends the LCP measurement the way a real visit would: with input.
    await page.mouse.click(1, 1);
    await page.waitForTimeout(200);
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      return { ttfb: nav.responseStart - nav.requestStart, html: nav.encodedBodySize };
    });
    const vitals = await page.evaluate(() => window.__vitals);
    samples.push({ ...timing, ...vitals, bytes, scriptBytes, requests });
    await context.close();
  }
  const pick = (key) => median(samples.map((s) => s[key]));
  const result = {
    path,
    ttfbMs: Math.round(pick("ttfb")),
    lcpMs: Math.round(pick("lcp")),
    lcpElement: samples.at(-1).lcpElement,
    cls: Number(pick("cls").toFixed(3)),
    blockingMs: Math.round(pick("blocking")),
    tapMs: Math.round(pick("inp")),
    kB: Math.round(pick("bytes") / 1024),
    scriptKB: Math.round(pick("scriptBytes") / 1024),
    htmlKB: Math.round(pick("html") / 1024),
    requests: pick("requests"),
  };
  results.push(result);
  console.log(JSON.stringify(result));
}

await browser.close();
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ base, runs, network, cpuSlowdown, results }, null, 2));

const failures = results.filter((r) => r.lcpMs > 2500 || r.cls > 0.1 || r.tapMs > 200);
console.log(failures.length ? `\n${failures.length} page(s) miss a target (LCP 2.5 s, CLS 0.1, tap 200 ms).` : "\nEvery page meets the targets (LCP 2.5 s, CLS 0.1, tap 200 ms).");
process.exitCode = failures.length ? 1 : 0;
