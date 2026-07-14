import { access, readFile, stat } from "node:fs/promises";
import { constants } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const runtimeBudgetBytes = 1_000_000;

const readText = (path) => readFile(join(root, path), "utf8");
const exists = async (path) => {
  try {
    await access(join(root, path), constants.F_OK);
    return true;
  } catch {
    return false;
  }
};

const html = await readText("index.html");
const script = await readText("script.js");
const decisionCore = await readText("decision-core.js");
const css = await readText("styles.css");
const headers = await readText("_headers");
const wrangler = await readText("wrangler.jsonc");
const routes = await readText("_routes.json");
const agentFunction = await readText("functions/api/agent.js");

const refs = new Set();
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) refs.add(match[1]);
for (const match of script.matchAll(/assets\/[^"`')\s]+/g)) refs.add(match[0]);
for (const match of script.matchAll(/from\s+["'](\.\/[^"']+)["']/g)) refs.add(match[1].replace(/^\.\//, ""));

const localRefs = [...refs]
  .filter((ref) => !/^(https?:|#|mailto:|tel:|javascript:)/.test(ref))
  .map((ref) => ref.split(/[?#]/, 1)[0]);
const missing = [];
for (const ref of localRefs) {
  if (!(await exists(ref))) missing.push(ref);
}

const syntaxChecks = ["script.js", "decision-core.js"].map((file) => ({
  file,
  result: spawnSync(process.execPath, ["--check", file], { cwd: root, encoding: "utf8" }),
}));

const runtimeAssetRows = [];
for (const ref of localRefs.filter((ref) => ref.startsWith("assets/"))) {
  const info = await stat(join(root, ref));
  runtimeAssetRows.push({ ref, bytes: info.size });
}
const oversizedRuntimeAssets = runtimeAssetRows.filter((row) => row.bytes > runtimeBudgetBytes);

const textBlobs = [
  ["index.html", html],
  ["styles.css", css],
  ["script.js", script],
  ["decision-core.js", decisionCore],
];
const staleMarkers = textBlobs.flatMap(([file, text]) => {
  const matches = [...text.matchAll(/TODO|TBD|lorem|undefined|NaN/g)];
  return matches.map((match) => `${file}:${match.index}`);
});

const requiredOptimized = [
  "assets/optimized/tops-buy-types-720.jpg",
  "assets/optimized/bottoms-buy-types-720.jpg",
  "assets/optimized/shoes-buy-types-720.jpg",
  "assets/optimized/accessories-buy-types-720.jpg",
  "assets/optimized/avoid-types-720.jpg",
  "assets/optimized/silver-running-shoe-820.jpg",
  "assets/optimized/summer-tryon-contact-sheet-1100.jpg",
  "assets/optimized/clean-tech-summer-agent-hero-1600.jpg",
  "assets/optimized/clean-tech-summer-agent-promo-720.mp4",
  "assets/optimized/agent-plan-workflow.png",
];
const missingOptimized = [];
for (const ref of requiredOptimized) {
  if (!(await exists(ref))) missingOptimized.push(ref);
}

const headerChecks = [
  "Content-Security-Policy: default-src 'self'",
  "X-Content-Type-Options: nosniff",
  "Referrer-Policy: strict-origin-when-cross-origin",
  "Cache-Control: public, max-age=31536000, immutable",
  "Cache-Control: public, max-age=0, must-revalidate",
];
const missingHeaders = headerChecks.filter((needle) => !headers.includes(needle));

const productChecks = [
  ["index.html", html, "data-budget-limit"],
  ["index.html", html, "data-confidence-meter"],
  ["index.html", html, "data-agent-submit"],
  ["index.html", html, "data-closet-items"],
  ["index.html", html, "data-decision-history"],
  ["index.html", html, 'type="module"'],
  ["index.html", html, "Ark Agent Plan"],
  ["index.html", html, "clean-tech-summer-agent-promo-720.mp4"],
  ["index.html", html, "agent-plan-workflow.png"],
  ["index.html", html, 'aria-pressed="true"'],
  ["script.js", script, "getAdjustedScores"],
  ["script.js", script, 'fetch("/api/agent"'],
  ["script.js", script, "runAgentDecision"],
  ["script.js", script, "removeShoppingItem"],
  ["script.js", script, "renderClosetItems"],
  ["script.js", script, "renderDecisionHistory"],
  ["script.js", script, "closetItems"],
  ["script.js", script, "IntersectionObserver"],
  ["decision-core.js", decisionCore, "calculateBudgetPlan"],
  ["decision-core.js", decisionCore, "sanitizeDecisionHistory"],
  ["decision-core.js", decisionCore, "clean-tech-summer-agent-state-v3"],
  ["styles.css", css, ".budget-panel.is-over-budget"],
  ["styles.css", css, ".list-remove"],
  ["styles.css", css, ".closet-memory-list"],
  ["styles.css", css, ".decision-history-list"],
  ["wrangler.jsonc", wrangler, '"pages_build_output_dir": "./dist"'],
  ["wrangler.jsonc", wrangler, '"ARK_MODEL": "doubao-seed-2.0-lite"'],
  ["_routes.json", routes, '"include": ["/api/*"]'],
  ["functions/api/agent.js", agentFunction, "ARK_AGENT_PLAN_API_KEY"],
  ["functions/api/agent.js", agentFunction, "isSameOrigin"],
  ["functions/api/agent.js", agentFunction, "normalizeDecision"],
  ["functions/api/agent.js", agentFunction, "existingWardrobe"],
];
const missingProductChecks = productChecks
  .filter(([, text, needle]) => !text.includes(needle))
  .map(([file, , needle]) => `${file} missing product contract: ${needle}`);

const antiPatternChecks = [
  ["index.html", html, 'role="tablist"'],
  ["styles.css", css, "font-size: clamp("],
];
const presentAntiPatterns = antiPatternChecks
  .filter(([, text, needle]) => text.includes(needle))
  .map(([file, , needle]) => `${file} contains disallowed pattern: ${needle}`);

const failures = [
  ...missing.map((ref) => `missing local reference: ${ref}`),
  ...missingOptimized.map((ref) => `missing optimized asset: ${ref}`),
  ...oversizedRuntimeAssets.map((row) => `runtime asset exceeds ${runtimeBudgetBytes} bytes: ${row.ref} (${row.bytes})`),
  ...staleMarkers.map((marker) => `stale marker found: ${marker}`),
  ...missingHeaders.map((header) => `missing deployment header: ${header}`),
  ...missingProductChecks,
  ...presentAntiPatterns,
];
for (const { file, result } of syntaxChecks) {
  if (result.status !== 0) failures.push(`${file} syntax check failed: ${result.stderr || result.stdout}`);
}

const largestAsset = runtimeAssetRows.sort((a, b) => b.bytes - a.bytes)[0];
const summary = {
  localReferences: localRefs.length,
  optimizedAssets: requiredOptimized.length,
  largestRuntimeAsset: largestAsset,
  runtimeAssetBudgetBytes: runtimeBudgetBytes,
};

if (failures.length) {
  console.error(JSON.stringify({ ok: false, summary, failures }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ ok: true, summary }, null, 2));
