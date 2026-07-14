import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/agent.js";

const apiKey = process.env.ARK_AGENT_PLAN_API_KEY || process.env.OPENCLAW_AGENT_PLAN_API_KEY;
assert.ok(apiKey, "Set ARK_AGENT_PLAN_API_KEY or OPENCLAW_AGENT_PLAN_API_KEY before running the live smoke test");

const response = await onRequestPost({
  request: new Request("https://style.rxcloud.group/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://style.rxcloud.group" },
    body: JSON.stringify({
      input: "ASICS GEL-1130 灰银复古跑鞋，通勤长走，预算 300-600 元",
      inputMode: "note",
      scenario: "通勤",
      comfort: "舒适优先",
      budget: "300 - 600 元",
      budgetLimit: 2400,
      shoppingItems: ["浅蓝开领衬衫", "深灰西裤"],
    }),
  }),
  env: {
    ARK_AGENT_PLAN_API_KEY: apiKey,
    ARK_BASE_URL: "https://ark.cn-beijing.volces.com/api/plan/v3",
    ARK_MODEL: process.env.ARK_MODEL || "doubao-seed-2.0-lite",
  },
});

const body = await response.json();
assert.equal(response.status, 200, JSON.stringify(body));
assert.equal(body.ok, true);
assert.ok(body.decision?.productName);
assert.ok(["买", "暂缓", "跳过"].includes(body.decision.verdict));
assert.equal(typeof body.decision.scores?.style, "number");
assert.ok(Array.isArray(body.decision.reasons) && body.decision.reasons.length > 0);

console.log(JSON.stringify({
  ok: true,
  provider: body.provider,
  model: body.model,
  verdict: body.decision.verdict,
  confidence: body.decision.confidence,
  productName: body.decision.productName,
  reasons: body.decision.reasons.length,
}, null, 2));
