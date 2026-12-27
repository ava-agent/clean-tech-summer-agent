import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import "./build-pages.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = join(root, "dist");
const read = (name) => readFile(join(dir, name), "utf8");
const paths = (await readdir(dir, { recursive: true })).map((p) => p.replaceAll("\\", "/"));
const names = new Set(paths);
const icons = await read("icons.svg");
let total = 0;
let modules = 0;
for (const file of names) {
  const stats = await stat(join(dir, file));
  if (!stats.isFile()) continue;
  total += stats.size;
  assert.ok(stats.size > 0 && stats.size < 1_000_000, "file size: " + file);
  assert.doesNotMatch(file, /(^|\/)\.|\.map$|(^|\/)(scripts|functions|node_modules|output|docs)\//);
  if (!/\.(js|css|html)$/.test(file)) continue;
  const content = await read(file);
  assert.doesNotMatch(content, /ARK_AGENT_PLAN|OPENCLAW|CLOUDFLARE_API_TOKEN|TODO|FIXME/);
  for (const [, ref] of content.matchAll(/(?:href="|src="|poster="|url\("|from ")(\/[^"]+|\.\/[^"]+)"/g)) {
    if (ref.includes("$" + "{")) continue;
    const [target, id] = ref.replace(/^\.?\//, "").split("#");
    if (target) assert.ok(names.has(target), file + " -> " + target);
    if (id && target === "icons.svg") assert.ok(icons.includes('id="' + id + '"'), id);
  }
  if (file.endsWith(".js")) {
    modules++;
    execFileSync(process.execPath, ["--check", join(dir, file)]);
  }
}
assert.ok(total < 2_000_000, "total artifact budget exceeded");
execFileSync(process.execPath, ["--check", join(root, "functions/api/agent.js")]);
assert.deepEqual(JSON.parse(await read("_routes.json")), { version: 1, include: ["/api/agent"], exclude: [] });
const config = JSON.parse(await readFile(join(root, "wrangler.jsonc"), "utf8"));
assert.equal(config.pages_build_output_dir, "./dist");
assert.equal(config.ai.binding, "AI");
const headers = await read("_headers");
assert.match(headers, /script-src 'self'/);
assert.match(headers, /connect-src 'self'/);
assert.match(headers, /frame-ancestors 'none'/);
assert.doesNotMatch(headers, /unsafe-inline|unsafe-eval/);
console.log(`Checked ${modules} client modules, Function, routes, CSP and references; ${total.toLocaleString("en-US")} bytes in dist.`);
