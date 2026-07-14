import assert from "node:assert/strict";
import { onRequestGet, onRequestPost, __test } from "../functions/api/agent.js";

const env = {
  ARK_AGENT_PLAN_API_KEY: "test-key",
  ARK_BASE_URL: "https://ark.example/api/plan/v3",
  ARK_MODEL: "ark-code-latest",
};

const health = await onRequestGet({ env });
assert.equal(health.status, 200);
assert.equal((await health.json()).ready, true);

const invalidOrigin = await onRequestPost({
  request: new Request("https://style.rxcloud.group/api/agent", {
    method: "POST",
    headers: { Origin: "https://attacker.example" },
    body: JSON.stringify({ input: "灰银跑鞋" }),
  }),
  env,
});
assert.equal(invalidOrigin.status, 403);

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.equal(url, "https://ark.example/api/plan/v3/chat/completions");
  assert.equal(options.headers.Authorization, "Bearer test-key");
  const upstreamBody = JSON.parse(options.body);
  const userContext = JSON.parse(upstreamBody.messages.find((message) => message.role === "user").content);
  assert.deepEqual(userContext.existingWardrobe, ["白 T", "炭灰西裤"]);
  assert.match(upstreamBody.messages.find((message) => message.role === "system").content, /existingWardrobe/);
  return Response.json({
    model: "auto",
    choices: [{
      message: {
        content: "```json\n{\"productName\":\"ASICS GEL-1130\",\"productMeta\":\"灰银复古跑鞋\",\"productTag\":\"跑鞋\",\"verdict\":\"建议买\",\"summary\":\"适合通勤长走。\",\"scores\":{\"style\":88,\"reuse\":90,\"comfort\":92,\"priority\":86},\"confidence\":91,\"reasons\":[\"灰银低饱和\",\"长走友好\"],\"rules\":[\"低噪音\",\"高复用\"],\"category\":\"跑鞋\",\"styleSignal\":\"灰银\",\"riskSignal\":\"注意尺码\",\"nextSignal\":\"比价\",\"nextStep\":\"试穿后下单\",\"alternative\":\"NB 2002R\",\"gapNote\":\"补足鞋履\",\"gaps\":{\"tops\":82,\"bottoms\":74,\"shoes\":80,\"accessories\":56},\"listItem\":\"灰银复古跑鞋\",\"meta\":\"通勤 / 长走\",\"estimate\":560,\"imageKey\":\"shoes\"}\n```",
      },
    }],
  });
};

try {
  const response = await onRequestPost({
    request: new Request("https://style.rxcloud.group/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://style.rxcloud.group" },
      body: JSON.stringify({
        input: "ASICS GEL-1130 灰银复古跑鞋",
        inputMode: "note",
        scenario: "通勤",
        comfort: "舒适优先",
        budget: "300 - 600 元",
        budgetLimit: 2400,
        shoppingItems: ["浅蓝开领衬衫"],
        closetItems: ["白 T", "炭灰西裤"],
      }),
    }),
    env,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.provider, "Ark Agent Plan");
  assert.equal(body.decision.verdict, "买");
  assert.equal(body.decision.tone, "buy");
  assert.equal(body.decision.scores.comfort, 92);
  assert.equal(body.decision.imageKey, "shoes");
} finally {
  globalThis.fetch = originalFetch;
}

assert.equal(__test.validatePayload({ input: "x" }), null);
assert.equal(__test.parseModelJson("before {\"ok\":true} after").ok, true);
assert.deepEqual(__test.normalizeDecision({
  productName: "测试跑鞋",
  gaps: { tops: 1, bottoms: 0, shoes: 4, accessories: 2 },
}, { scenario: "通勤", comfort: "舒适优先" }).gaps, {
  tops: 82,
  bottoms: 74,
  shoes: 68,
  accessories: 56,
});

console.log(JSON.stringify({ ok: true, checks: 15 }, null, 2));
