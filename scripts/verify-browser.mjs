import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./static-server.mjs";
import { allowedDeployment, deployment } from "./http-checks.mjs";
import { storageKey, legacyKeys } from "../wardrobe.js";

const online = !!process.env.VERIFY_URL;
const local = online ? null : await serve();
const url = local?.url || allowedDeployment(deployment);
const engine = process.env.BROWSER || "chromium";
const type = { chromium, firefox, webkit }[engine];
const channel = type === chromium && !existsSync(chromium.executablePath()) ? "chrome" : undefined;
const folder = `output/playwright/${online ? new URL(url).hostname : "local"}-${engine}`;
await mkdir(folder, { recursive: true });
const issues = [];
const scans = [];
let browser;
const axe = fileURLToPath(import.meta.resolve("axe-core"));
const sampleAdvice = { outfit: "黑色上衣配深蓝长裤和白色运动鞋，拉开明暗层次。", tip: "抬起手臂看看肩线是否平整。" };
const imagePath = (name) => `${folder}/${name}.png`;

async function newPage(width, height, setup = null) {
  const context = await browser.newContext({
    viewport: { width, height }, locale: "zh-CN", reducedMotion: "reduce",
    hasTouch: width < 660, isMobile: type !== firefox && width < 660,
  });
  if (setup) await context.addInitScript(setup);
  await context.addInitScript({ path: axe });
  await context.addInitScript(() => {
    window.cspErrors = [];
    document.addEventListener("securitypolicyviolation", (e) => window.cspErrors.push(e.violatedDirective));
  });
  const page = await context.newPage();
  page.setDefaultTimeout(online ? 16000 : 6500);
  page.on("pageerror", (err) => issues.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().endsWith("/api/agent")) issues.push(`HTTP ${res.status()} ${res.url()}`);
  });
  page.on("request", (request) => {
    if (request.url().startsWith("http") && new URL(request.url()).origin !== url) issues.push("off-origin resource");
  });
  await page.goto(url + "/", { waitUntil: "load", timeout: 45000 });
  await page.locator(".verdict").last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const action = (page, key) => page.locator(`[data-action="${key}"]:visible`).first();
const click = (page, key) => action(page, key).click();
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
const see = (page, selector, value) => page.locator(selector).filter({ hasText: value }).first().waitFor();
const nav = async (page, target) => {
  await page.locator(`nav a[href="#${target}"]`).click();
  await page.locator(`nav a[href="#${target}"][aria-current]`).waitFor();
};
// WebKit's screenshot helper injects inline CSS which violates the production CSP.
// Keep this run free of instrumentation styles; capture the other engines as usual.
const screenshot = async (page, name, fullPage = false) => type !== webkit &&
  page.screenshot({ path: imagePath(name), fullPage, animations: "disabled" });

async function audit(page, label, wcag = true) {
  // External SVG symbols are resolved asynchronously after a view is replaced.
  await page.waitForFunction(() => [...document.querySelectorAll("svg use")].every((use) =>
    !use.ownerSVGElement.getClientRects().length || use.getBBox().width > 0));
  const errors = await page.evaluate(() => {
    const failures = [...window.cspErrors];
    if (document.documentElement.scrollWidth > window.innerWidth + 1) failures.push("body overflow");
    const visible = (node) => !!node.getClientRects().length;
    const sheets = [...document.querySelectorAll("dialog[open], #sheet-content, .conditions, .result, nav, .gallery")];
    for (const node of sheets) {
      if (visible(node) && node.scrollWidth > node.clientWidth + 2) failures.push(node.className + " overflow");
    }
    for (const node of document.querySelectorAll("button,nav a")) {
      if (visible(node) && node.scrollWidth > node.clientWidth + 2) failures.push("text overflow: " + node.textContent);
    }
    return [...new Set(failures)];
  });
  for (const issue of errors) issues.push(label + ": " + issue);
  if (!wcag) return;
  const report = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return results.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")]);
  });
  scans.push(label);
  for (const [id, target] of report) issues.push(label + " " + id + ": " + target);
}

async function shopping(page) {
  let hits = 0;
  page.on("request", (req) => { if (req.url().endsWith("/api/agent")) hits++; });
  await see(page, "#judgment", "建议入手");
  await see(page, "#impact", "¥9.97");
  await page.locator("#price").fill("2800");
  await see(page, "#judgment", "暂缓购买");
  await see(page, "#impact", "¥-400");
  await page.locator("#price").fill("299");
  await click(page, "add");
  assert.equal((await saved(page)).list.length, 1);
  await nav(page, "list");
  await see(page, ".budget-stats", "¥2,101");
  await click(page, "edit-list");
  await page.locator("#edit-form input[name=price]").fill("270");
  await page.locator("#edit-form button").click();
  await see(page, ".budget-stats", "¥2,130");
  await click(page, "purchase");
  await page.locator("#purchase-form input").fill("249");
  await page.locator("#purchase-form button").click();
  await see(page, ".budget-stats", "¥2,151");
  await page.reload();
  await see(page, ".budget-stats", "¥2,151");
  await nav(page, "closet");
  await click(page, "wear");
  await see(page, ".closet-item", "¥249.00 / 次");
  await click(page, "new-item");
  await page.locator('#edit-form input[name="name"]').fill("深灰直筒西裤");
  await page.locator('#edit-form select').selectOption({ label: "下装" });
  await page.locator("#edit-form button").click();
  assert.equal((await saved(page)).closet.length, 2);
  await audit(page, "closet");
  await screenshot(page, "closet");
  await nav(page, "desk");
  await see(page, "#judgment", "衣橱已有");
  await click(page, "advice");
  await see(page, "#sheet", "深灰直筒西裤");
  await see(page, "#sheet", "衣橱已有");
  await page.keyboard.press("Escape");
  await nav(page, "list");
  await click(page, "undo-buy");
  await click(page, "confirm");
  const data = await saved(page);
  assert.equal(data.closet.length, 1);
  assert.equal(data.list[0].price, 249);
  await click(page, "budget");
  await page.locator("#budget-form input").fill("900");
  await page.locator("#budget-form button").click();
  await click(page, "plan");
  await see(page, "#sheet", "超出预算");
  await click(page, "plan-add");
  await see(page, ".budget-stats", "¥82");
  assert.equal((await saved(page)).list.length, 2);
  await click(page, "promote");
  assert.equal((await saved(page)).list[0].price, 569);
  await audit(page, "shopping");
  await screenshot(page, "shopping");
  await click(page, "remove-list");
  await click(page, "confirm");
  assert.equal((await saved(page)).list.length, 1);
  await nav(page, "desk");
  await click(page, "history");
  await click(page, "feedback");
  assert.equal((await saved(page)).history[0].feedback, "yes");
  await click(page, "recall");
  await see(page, "#impact", "¥601");
  await click(page, "compare");
  await see(page, "#sheet", "多花 ¥50");
  await click(page, "replace");
  assert.equal((await saved(page)).list[0].price, 299);
  await click(page, "share");
  assert.match(await page.locator(".summary").inputValue(), /深灰直筒西裤/);
  const download = page.waitForEvent("download");
  await click(page, "download");
  const dest = await (await download).path();
  assert.match(await readFile(dest, "utf8"), /预计穿 30 次/);
  await click(page, "close");
  assert.equal(hits, 0, "routine decisions should never spend AI quota");
  console.log("Shopping, budget, wear price, undo, ordering, history, export and no automatic inference passed.");
}

async function recommendations(page) {
  await page.locator('[data-mode="link"]').click();
  await page.locator("#product").fill("https://asics.invalid/item?sku=1906R&token=secret");
  await see(page, "#judgment", "没有可识别");
  assert.equal(await action(page, "add").isDisabled(), true);
  await page.locator("#product").fill("https://shop.invalid/item?title=黑色Polo&token=secret");
  await page.locator("#price").fill("229");
  await click(page, "save");
  assert.doesNotMatch(JSON.stringify(await saved(page)), /invalid|secret/);
  await page.locator('[data-mode="note"]').click();
  await page.locator("#product").fill("New Balance 2002R，现价 530 元");
  assert.equal(await page.locator("#price").inputValue(), "530");
  await page.locator("#product").fill("黑色短裤");
  assert.equal(await page.locator("#price").inputValue(), "");
  await page.locator("#price").fill("258");
  await page.getByRole("radio", { name: "高温" }).check();
  await page.getByRole("radio", { name: "舒适优先" }).check();
  await click(page, "advice");
  await audit(page, "advice dialog");
  const calls = [];
  let release;
  const delay = new Promise((resolve) => { release = resolve; });
  await page.route("**/api/agent", async (route) => {
    const req = route.request();
    calls.push(req.postDataJSON());
    if (calls.length === 1) await delay;
    if (calls.length === 2) return route.fulfill({ status: 503, json: { error: "offline" } });
    if (calls.length === 3) return route.fulfill({ status: 429, json: { error: "limited" } });
    return route.fulfill({ status: 200, json: { advice: sampleAdvice } }).catch(() => {});
  });
  const pending = page.waitForRequest("**/api/agent");
  await click(page, "generate");
  await pending;
  assert.deepEqual(calls[0], { type: "短裤", color: "黑色", scene: "高温", preference: "舒适优先" });
  await page.keyboard.press("Escape");
  await click(page, "reset");
  release();
  await click(page, "advice");
  await click(page, "generate");
  await see(page, "#sheet", "在线建议暂不可用");
  await click(page, "generate");
  await see(page, "#sheet", "请求较多");
  await click(page, "generate");
  await see(page, "#sheet", sampleAdvice.tip);
  await click(page, "close");
  await click(page, "advice");
  await see(page, "#sheet", sampleAdvice.outfit);
  assert.equal(calls.length, 4);
  await click(page, "close");
  await click(page, "share");
  assert.match(await page.locator(".summary").inputValue(), /AI 试穿提醒/);
  await page.keyboard.press("Escape");
  await click(page, "settings");
  await audit(page, "data settings");
  const backup = page.waitForEvent("download");
  await click(page, "backup");
  const backupFile = await (await backup).path();
  const original = await saved(page);
  await page.locator("#backup-file").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await see(page, "#toast", "文件无效");
  assert.deepEqual(await saved(page), original);
  await click(page, "erase");
  await click(page, "confirm");
  assert.equal((await saved(page)).list.length, 0);
  await click(page, "advice");
  assert.equal(await action(page, "generate").isVisible(), true);
  await click(page, "close");
  await click(page, "settings");
  await page.locator("#backup-file").setInputFiles(backupFile);
  await see(page, "#sheet", "将覆盖");
  assert.equal((await saved(page)).list.length, 0);
  await click(page, "confirm");
  assert.deepEqual(await saved(page), original);
  console.log("Link privacy, stale prices, consent, cancelled response, errors, cache and data removal passed.");
}

async function mobileFlows(page) {
  await screenshot(page, "mobile");
  await audit(page, "mobile dashboard");
  await click(page, "jump");
  const top = await page.locator(".result").evaluate((node) => node.getBoundingClientRect().top);
  assert.ok(top < 30);
  await click(page, "details");
  await see(page, "#sheet", "评分依据");
  await click(page, "close");
  await click(page, "own");
  await nav(page, "looks");
  await page.locator('[data-group="looks"][data-choice="高温"]').click();
  assert.equal(await page.locator(".look").count(), 3);
  await click(page, "favorite");
  await click(page, "favorites");
  assert.equal(await page.locator(".look").count(), 1);
  await click(page, "look");
  await see(page, "#sheet", "衣橱已有");
  await see(page, "#sheet", "LOOK 02");
  await audit(page, "mobile look dialog");
  await screenshot(page, "mobile-look");
  await click(page, "plan-add");
  await see(page, ".budget-stats", "待买 · 2 件");
  await audit(page, "mobile shopping");
  await screenshot(page, "mobile-shopping");
  await nav(page, "guide");
  await audit(page, "mobile guide");
  await click(page, "film");
  const video = page.locator("video");
  await video.evaluate(async (v) => { await v.play(); });
  await page.waitForFunction(() => document.querySelector("video").currentTime > 0.1);
  const film = await video.evaluate((v) => ({ width: v.videoWidth, height: v.videoHeight, duration: v.duration }));
  // On Windows WebKit reports the scaled viewport size for a playing video.
  assert.ok(film.width > 0 && film.height > 0 && Math.abs(film.width / film.height - 16 / 9) < 0.02);
  assert.ok(film.duration > 5.9 && film.duration < 6.2);
  if (type !== webkit) assert.deepEqual([film.width, film.height], [1280, 720]);
  await click(page, "close");
  await click(page, "shoe");
  await see(page, "#judgment", "再比较一下");
  assert.match(await page.locator("#product").inputValue(), /ASICS GEL-1130/);
  await page.locator("#price").fill("499");
  await click(page, "compare");
  await see(page, "#sheet", "节省 ¥70");
  await audit(page, "mobile comparison");
  await screenshot(page, "mobile-comparison");
  await click(page, "replace");
  const list = (await saved(page)).list;
  assert.equal(list.length, 2);
  assert.equal(list[1].price, 499);
  assert.match(list[1].name, /1130/);
  console.log("Mobile jump, look filtering, favorites, scene additions, playable film and shoe action passed.");
}

async function migrate() {
  const page = await newPage(1280, 860, () => {
    localStorage.setItem("clean-tech-summer-agent-state-v3", JSON.stringify({
      budgetLimit: 800, closetItems: [{ name: "<img src=x onerror=alert(1)>深灰直筒西裤", category: "下装" }],
      shoppingItems: [{ name: "灰银复古跑鞋", estimate: 569 }], scenario: "约会",
    }));
  });
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), legacyKeys[0]), null);
  await see(page, "#budget-value", "¥231");
  await nav(page, "closet");
  assert.equal(await page.locator(".closet-item img").count(), 0);
  const other = await page.context().newPage();
  await other.goto(url + "/#list");
  await click(other, "budget");
  await other.locator("#budget-form input").fill("1400");
  await other.locator("#budget-form button").click();
  await page.waitForFunction(() => document.querySelector("#budget-value").textContent === "¥831");
  await page.context().close();
  const blocked = await newPage(390, 844, () => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("disabled"); } });
  });
  await blocked.locator("#storage-warning").waitFor();
  await click(blocked, "add");
  await nav(blocked, "list");
  await see(blocked, ".budget-stats", "¥2,101");
  await blocked.context().close();
  console.log("Legacy migration, no HTML injection, multi-tab changes and blocked storage passed.");
}

try {
  browser = await type.launch({ headless: true, channel });
  console.log(`${url} | ${engine} ${browser.version()} | ${folder}`);
  const desktop = await newPage(1440, 960);
  await audit(desktop, "desktop dashboard");
  await screenshot(desktop, "desktop", true);
  for (const width of [320, 360, 390, 430, 600, 661, 760, 768, 820, 981, 1024, 1280, 1600]) {
    await desktop.setViewportSize({ width, height: 880 });
    await audit(desktop, "width " + width, false);
    if ([320, 768, 1024, 1280].includes(width)) await screenshot(desktop, "width-" + width);
  }
  await desktop.setViewportSize({ width: 1440, height: 960 });
  await shopping(desktop);
  await recommendations(desktop);
  await desktop.context().close();
  const mobile = await newPage(390, 844);
  await mobileFlows(mobile);
  await mobile.context().close();
  if (!online) await migrate();
  console.log(`${scans.length} automated WCAG scans, 14 widths and network checks completed.`);
  assert.deepEqual(issues, []);
} finally {
  if (issues.length) console.error(JSON.stringify([...new Set(issues)], null, 2));
  await browser?.close();
  await local?.stop();
}
