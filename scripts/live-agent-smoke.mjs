import assert from "node:assert/strict";
import { parseAdvice } from "../advice.js";
import { allowedDeployment, deployment } from "./http-checks.mjs";

const url = allowedDeployment(deployment);
const start = performance.now();
const res = await fetch(url + "/api/agent", {
  method: "POST", headers: { Origin: url, "Content-Type": "application/json" },
  body: JSON.stringify({ type: "亚麻开领短袖衬衫", color: "浅蓝", scene: "通勤", preference: "平衡" }),
  redirect: "error", signal: AbortSignal.timeout(25000),
});
assert.equal(res.status, 200, "Online provider HTTP " + res.status);
assert.equal(res.headers.get("Cache-Control"), "no-store");
const advice = parseAdvice((await res.json()).advice);
assert.ok(advice);
assert.match(advice.tip, /手臂|肩|袖|领|下摆|腋|胸|衣摆/);
assert.equal(advice.tipSource, "guide");
assert.doesNotMatch(advice.tip, /腰臀|腰头|裤|鞋|脚趾|后跟|前掌|大腿|手腕/);
console.log(JSON.stringify({ url, elapsedMs: Math.round(performance.now() - start), advice }, null, 2));
