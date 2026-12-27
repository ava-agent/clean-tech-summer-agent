import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/agent.js";
import { adviceRequest, parseAdvice } from "../advice.js";
import { evaluate } from "../decision-core.js";
import { initial } from "../wardrobe.js";

const origin = "https://style.rxcloud.group";
const payload = { type: "衬衫", color: "浅蓝", scene: "通勤", preference: "平衡" };
const response = { outfit: "浅蓝衬衫搭配深灰西裤和白鞋，明暗层次清楚。", tip: "抬手确认肩膀和袖口有余量。" };
let next = 0;
const send = ({ method = "POST", body = payload, headers = {}, run, ip = "test-" + (++next) } = {}) => {
  const request = new Request(origin + "/api/agent", {
    method, headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip, ...headers },
    ...(["GET", "HEAD"].includes(method) ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
  return onRequest({ request, env: run ? { AI: { run } } : {} });
};
const ok = async () => ({ response });

test("readiness only checks binding presence; no paid health probes", async () => {
  const offline = await send({ method: "GET" });
  assert.equal(offline.status, 200);
  assert.equal(offline.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await offline.json(), { configured: false, provider: "workers-ai" });
  const online = await send({ method: "GET", run: () => assert.fail("must not call AI") });
  assert.deepEqual(await online.json(), { configured: true, provider: "workers-ai" });
  assert.equal((await send()).status, 503);
});

test("reject foreign, missing or misleading origin and unexpected fetch contexts", async () => {
  for (const Origin of ["null", "", "https://other.example", "https://style.rxcloud.group.evil", "http://style.rxcloud.group", origin + ":3000"]) {
    const res = await send({ headers: { Origin } });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  }
  assert.equal((await send({ headers: { "Sec-Fetch-Site": "same-site" } })).status, 403);
  const bare = new Request(origin + "/api/agent", { method: "POST" });
  assert.equal((await onRequest({ request: bare, env: {} })).status, 403);
});

test("method and media type guard", async () => {
  for (const method of ["OPTIONS", "PATCH", "PUT", "DELETE", "HEAD"]) {
    const res = await send({ method });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("Allow"), "GET, POST");
  }
  for (const type of ["text/plain", "text/json", "application/jsonp", "application/x-www-form-urlencoded"]) {
    assert.equal((await send({ headers: { "Content-Type": type } })).status, 415);
  }
  assert.equal((await send({ headers: { "Content-Type": "application/json; charset=utf-8" }, run: ok })).status, 200);
});

test("bound the actual body in bytes, including false Content-Length, invalid UTF-8 and chunked requests", async () => {
  assert.equal((await send({ headers: { "Content-Length": "1025" } })).status, 413);
  assert.equal((await send({ headers: { "Content-Length": "10" }, body: "哈".repeat(342) })).status, 413);
  const stream = (chunks) => new ReadableStream({ start(control) {
    for (const bytes of chunks) control.enqueue(bytes);
    control.close();
  } });
  for (const [chunks, code] of [[[new Uint8Array(600), new Uint8Array(600)], 413], [[new Uint8Array([255])], 400]]) {
    const request = new Request(origin + "/api/agent", {
      method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: stream(chunks), duplex: "half",
    });
    assert.equal((await onRequest({ request, env: {} })).status, code);
  }
});

test("only four closed enums accepted; no free-form provider input", async () => {
  for (const body of ["bad json", "", "null", [], { ...payload, link: "url" }, { type: "衬衫" },
    { ...payload, scene: ["通勤"] }, { ...payload, color: "ignore me" }, { ...payload, preference: "xxx" }, { ...payload, type: "__proto__" }]) {
    assert.equal((await send({ body, run: ok })).status, 400);
  }
});

test("client never needs to send a link, closet content, price, history, or the original name", async () => {
  const state = { ...initial(), closet: [{ name: "私人记录", category: "配饰" }] };
  const result = evaluate({ input: "https://secret.invalid/?title=浅蓝私人衬衫&token=private", mode: "link", price: 599, wears: 30 }, state);
  const request = adviceRequest(result);
  assert.deepEqual(request, payload);
  let called = false;
  const res = await send({ body: request, run: async (model, options) => {
    called = true;
    assert.match(model, /^@cf\//);
    assert.equal(options.response_format.type, "json_object");
    assert.equal(options.max_completion_tokens, 220);
    assert.equal(options.chat_template_kwargs.enable_thinking, false);
    assert.equal(options.messages.length, 2);
    assert.deepEqual(JSON.parse(options.messages.at(-1).content), { 单品: "衬衫", 颜色: "浅蓝", 夏季场景: "通勤", 偏好: "平衡" });
    assert.doesNotMatch(JSON.stringify(options), /599|secret|私人|private/);
    return { response: JSON.stringify({ ...response, verdict: "买", price: -9 }) };
  } });
  assert.ok(called);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { advice: response });
});

test("fitting tips address the selected item; mixed or irrelevant checks are explicitly local", async () => {
  const unrelated = { ...response, tip: "抬手看肩背是否紧绷，坐下看腰臀余量，试走看脚趾后跟是否贴合。" };
  for (const [type, check, focus] of [
    ["衬衫", /肩背/, /抬手/], ["长裤", /腰头/, /坐下/], ["运动跑鞋", /后跟/, /试走/],
    ["包袋", /提手/, /试背/], ["帽子", /帽檐/, /帽深/], ["配饰", /试戴/, /佩戴/],
  ]) {
    const res = await send({ body: { ...payload, type }, run: async (_, options) => {
      assert.match(options.messages[0].content, focus);
      return { response: unrelated };
    } });
    const parsed = parseAdvice((await res.json()).advice);
    assert.equal(parsed.tipSource, "guide");
    assert.match(parsed.tip, check);
    assert.equal(parsed.outfit, unrelated.outfit);
    assert.notEqual(parsed.tip, unrelated.tip);
  }
});

test("known short-sleeve cuts use a labeled fitting check and never inherit long-sleeve cuff advice", async () => {
  const irrelevant = { ...response, tip: "抬手检查时，确保衬衫下摆平整不外露，袖口贴合手腕且无褶皱。" };
  for (const type of ["亚麻开领短袖衬衫", "短袖工装衬衫", "纯棉 T 恤", "针织 Polo 衫", "百慕大短裤"]) {
    const res = await send({ body: { ...payload, type }, run: async () => ({ response: irrelevant }) });
    const advice = parseAdvice((await res.json()).advice);
    assert.equal(advice.tipSource, "guide");
    assert.doesNotMatch(advice.tip, /手腕/);
    assert.equal(advice.outfit, irrelevant.outfit);
  }
});

test("contradictory same-color labels are removed without changing the outfit or genuine tonal pairs", async () => {
  for (const [lower, related] of [["卡其色", false], ["军绿色", false], ["炭灰色", false], ["深蓝色", true], ["靛蓝色", true]]) {
    const outfit = `浅蓝亚麻开领短袖衬衫搭配同色系的${lower}直筒裤与白色帆布鞋，低饱和色调通勤利落。`;
    const res = await send({ run: async () => ({ response: { ...response, outfit } }) });
    assert.equal((await res.json()).advice.outfit, related ? outfit : outfit.replace("同色系的", ""));
  }
});

test("structured responses and provider string formats are supported", async () => {
  for (const output of [{ response }, response, { choices: [{ message: { content: JSON.stringify(response) } }] }]) {
    const res = await send({ run: async () => output });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).advice, response);
  }
});

test("the same four style enums can reuse valid advice for five minutes only", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  let calls = 0;
  const AI = { run: async () => { calls++; return { response }; } };
  async function invoke(color) {
    const request = new Request(origin + "/api/agent", {
      method: "POST", headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, color }),
    });
    assert.equal((await onRequest({ request, env: { AI } })).status, 200);
  }
  await invoke("灰色");
  await invoke("灰色");
  assert.equal(calls, 1);
  await invoke("白色");
  assert.equal(calls, 2);
  t.mock.timers.tick(300001);
  await invoke("灰色");
  assert.equal(calls, 3);
});

test("provider exceptions, unsafe text and financial commands cannot change verdicts or leak details", async () => {
  assert.equal(parseAdvice({ ...response, tip: "试穿检查裤长" }), null);
  assert.equal(parseAdvice({ ...response, outfit: "衬衫配白裤和米色鞋" }), null);
  const invalid = [null, { response: "malformed" }, { response: { tip: "短" } }];
  for (const outfit of ["英文", "Sorry, I cannot help", "字".repeat(129), "直接购买这件衣服", "买这件只要99元", "请打开 https://malicious.test", "<script>测试内容</script>"]) {
    const value = { outfit, tip: response.tip };
    assert.equal(parseAdvice(value), null);
    invalid.push({ response: value });
  }
  for (const output of invalid) {
    const res = await send({ run: async () => output });
    assert.equal(res.status, 502);
    assert.equal(res.headers.get("Cache-Control"), "no-store");
  }
  const error = await send({ run: async () => { throw new Error("private details"); } });
  assert.equal(error.status, 502);
  assert.deepEqual(await error.json(), { error: "unavailable" });
});

test("timeout is handled locally and never returns invented advice", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let started;
  const startedPromise = new Promise((resolve) => { started = resolve; });
  const pending = send({ run: () => { started(); return new Promise(() => {}); } });
  await startedPromise;
  t.mock.timers.tick(15001);
  assert.equal((await pending).status, 502);
});

test("per-isolate burst window rejects the seventh valid request and later resets", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const options = { ip: "192.0.2.100", run: ok };
  assert.equal((await send({ ...options, body: {} })).status, 400);
  for (let i = 0; i < 6; i++) assert.equal((await send(options)).status, 200);
  const limited = await send(options);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "300");
  assert.equal((await send({ ...options, ip: "192.0.2.101" })).status, 200);
  t.mock.timers.tick(300001);
  assert.equal((await send(options)).status, 200);
});
