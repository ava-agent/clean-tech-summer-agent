import { fittingPrompt, focusAdvice, validRequest } from "../../advice.js";

const model = "@cf/zai-org/glm-4.7-flash";
const maxBytes = 1024;
const clients = new Map();
const ttl = 5 * 60 * 1000;
const cachesByBinding = new WeakMap();

function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status, headers: {
      "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      ...headers,
    },
  });
}

// A bounded per-isolate burst guard, not a global cost cap or authentication.
function limited(key) {
  const now = Date.now();
  let window = clients.get(key);
  if (!window || window.expires <= now) {
    clients.delete(key);
    if (clients.size >= 2048) clients.delete(clients.keys().next().value);
    window = { expires: now + ttl, count: 0 };
    clients.set(key, window);
  }
  return ++window.count > 6 ? Math.ceil((window.expires - now) / 1000) : 0;
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.byteLength > maxBytes) {
        void reader.cancel().catch(() => {});
        return "oversize";
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, size)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function infer(ai, data) {
  if (!cachesByBinding.has(ai)) cachesByBinding.set(ai, new Map());
  const suggestions = cachesByBinding.get(ai);
  const { type, color, scene, preference } = data;
  const details = { 单品: type, 颜色: color, 夏季场景: scene, 偏好: preference };
  const key = JSON.stringify(details);
  const cached = suggestions.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  const options = {
    messages: [
      { role: "system", content: `你是夏季男装造型师。用指定单品和颜色搭配一套低饱和、利落的衣服。保持输入的主角款式，不增添或改写它的材质和颜色。用简体中文，只输出含两个字符串的 JSON 对象。outfit 写35至55字，包含上装、下装、鞋和一处具体穿法。用明暗或廓形说明效果，避免“同色系”“撞色”等术语。tip 写20至40字，一个动作和可观察的合适标准。${fittingPrompt(type)}不要假定衣橱，不谈体型、购买、价格、品牌、健康，不带链接。` },
      { role: "user", content: key },
    ],
    response_format: { type: "json_object" },
    chat_template_kwargs: { enable_thinking: false },
    temperature: 0.2, max_completion_tokens: 220,
  };
  const result = await ai.run(model, options);
  const body = result?.response ?? result?.choices?.[0]?.message?.content ?? result;
  const value = focusAdvice(typeof body === "string" ? JSON.parse(body) : body, type, color);
  if (value) {
    if (suggestions.size >= 128) suggestions.delete(suggestions.keys().next().value);
    suggestions.set(key, { value, expires: Date.now() + ttl });
  }
  return value;
}

export async function onRequest({ request, env }) {
  const ready = typeof env?.AI?.run === "function";
  if (request.method === "GET") return json({ provider: "workers-ai", configured: ready });
  if (request.method !== "POST") return json({ error: "method" }, 405, { Allow: "GET, POST" });
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      ![null, "same-origin"].includes(request.headers.get("Sec-Fetch-Site"))) {
    return json({ error: "origin" }, 403);
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") || "")) return json({ error: "type" }, 415);
  if (Number(request.headers.get("Content-Length")) > maxBytes) return json({ error: "size" }, 413);
  const data = await readBody(request);
  if (data === "oversize") return json({ error: "size" }, 413);
  if (!validRequest(data)) return json({ error: "input" }, 400);
  if (!ready) return json({ error: "offline" }, 503);
  const wait = limited(request.headers.get("CF-Connecting-IP") || "local");
  if (wait) return json({ error: "limited" }, 429, { "Retry-After": String(wait) });
  let timeout;
  try {
    const advice = await Promise.race([
      infer(env.AI, data),
      new Promise((resolve) => { timeout = setTimeout(() => resolve(null), 15000); }),
    ]);
    if (advice) return json({ advice });
  } catch {
    // Never return upstream messages or configuration to the browser.
  } finally {
    clearTimeout(timeout);
  }
  return json({ error: "unavailable" }, 502);
}
