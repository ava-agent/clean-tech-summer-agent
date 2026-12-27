import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { extname } from "node:path";

const dist = new URL("../dist/", import.meta.url);
export const production = "https://style.rxcloud.group";
export const deployment = process.env.VERIFY_URL?.replace(/\/$/, "") || production;

export function allowedDeployment(url) {
  const parsed = new URL(url);
  assert.equal(parsed.origin, url);
  assert.match(url, /^https:\/\/(?:style\.rxcloud\.group|(?:[a-z0-9-]+\.)?clean-tech-summer-agent\.pages\.dev)$/);
  return url;
}

const digest = (body) => createHash("sha256").update(body).digest("hex");
const types = {
  ".js": /^(?:application|text)\/javascript/, ".css": /^text\/css/, ".html": /^text\/html/,
  ".webp": /^image\/webp/, ".jpg": /^image\/jpeg/, ".svg": /^image\/svg\+xml/,
  ".mp4": /^video\/mp4/, ".woff2": /^font\/woff2/, ".txt": /^text\/plain/,
};
async function get(url, options = {}) {
  for (let n = 0; ; n++) {
    try {
      const res = await fetch(url, { ...options, redirect: "manual", signal: AbortSignal.timeout(18000) });
      if (res.status < 500 || n >= 2 || options.method) return res;
      await res.body?.cancel();
    } catch (error) {
      if (n >= 2 || options.method) throw error;
    }
  }
}

export async function verify(url, online) {
  if (online) allowedDeployment(url);
  const files = (await readdir(dist, { recursive: true })).map((file) => file.replaceAll("\\", "/"))
    .filter((file) => types[extname(file)] && file !== "404.html").sort();
  let bytes = 0;
  for (const file of files) {
    const path = file === "index.html" ? "/" : "/" + file;
    const res = await get(url + path);
    assert.equal(res.status, 200, path + " status " + res.status);
    const served = Buffer.from(await res.arrayBuffer());
    const local = await readFile(new URL(file, dist));
    assert.equal(digest(served), digest(local), "deployed bytes differ: " + path);
    assert.match(res.headers.get("Content-Type") || "", types[extname(file)], path + " media type");
    bytes += served.length;
    if (path === "/") {
      assert.match(res.headers.get("Content-Security-Policy") || "", /script-src 'self'/);
      assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
      assert.equal(res.headers.get("Referrer-Policy"), "no-referrer");
      assert.equal(res.headers.get("X-Frame-Options"), "DENY");
      assert.match(res.headers.get("Cache-Control") || "", /no-cache|max-age=0/);
    }
  }
  console.log(`Verified ${files.length} responses and SHA-256 digests (${bytes} bytes) at ${url}.`);
  // These are deliberately absent build outputs, not probes of any other host.
  for (const path of ["/missing-page", "/package.json", "/scripts/build-pages.mjs", "/_headers", "/_routes.json"]) {
    const res = await get(url + path);
    assert.equal(res.status, 404, path + " should not be public");
    await res.body?.cancel();
  }
  const agent = url + "/api/agent";
  const health = await get(agent);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("cache-control"), "no-store");
  assert.deepEqual(await health.json(), { provider: "workers-ai", configured: online });
  const checks = [
    ["https://invalid.example", "application/json", "{}", 403],
    [url, "text/plain", "invalid", 415],
    [url, "application/json", "{}", 400],
    [url, "application/json", " ".repeat(1025), 413],
  ];
  if (!online) checks.push([url, "application/json", JSON.stringify({ type: "衬衫", color: "浅蓝", scene: "通勤", preference: "平衡" }), 503]);
  for (const [origin, type, body, status] of checks) {
    const res = await get(agent, { method: "POST", headers: { Origin: origin, "Content-Type": type }, body });
    assert.equal(res.status, status, "expected " + status + " but got " + res.status);
    assert.equal(res.headers.get("Cache-Control"), "no-store");
    await res.body?.cancel();
  }
  console.log(`HTTP headers, not-found handling, provider binding and ${checks.length} request checks passed. No inference made.`);
}
