import test from "node:test";
import assert from "node:assert/strict";
import { catalog, categories, essentials, looks, scenes } from "../catalog.js";
import {
  budgetPlan, compareCandidate, evaluate, identity, numberIn, outfitFor, parseProduct, productText, risks, scenarioPlan, summary, unitCost,
} from "../decision-core.js";
import { backupJson, initial, legacyKeys, normalize, parseBackup, putItem, readState, remember, storageKey, transfer, writeState } from "../wardrobe.js";
import { adviceRequest } from "../advice.js";

const check = (draft = {}, state = initial()) => evaluate({
  input: catalog.shirt.name, price: 299, wears: 30, scene: "通勤", preference: "平衡", ...draft,
}, state);
const storage = () => {
  const map = new Map();
  return { setItem: (k, value) => map.set(k, value), getItem: (k) => map.get(k) ?? null, removeItem: (k) => map.delete(k) };
};

test("all catalog entries, scenes and eight outfit recipes resolve to valid styles", () => {
  for (const [key, row] of Object.entries(catalog)) {
    assert.equal(parseProduct(row.name).key, key);
    assert.equal(parseProduct(row.name).category, row.category);
    assert.ok(categories.includes(row.category));
    assert.ok(row.scenes.every((scene) => scenes.includes(scene)));
  }
  for (const scene of scenes) assert.ok(essentials[scene].every((key) => catalog[key].scenes.includes(scene)));
  assert.equal(looks.length, 8);
  assert.ok(looks.every((look) => look.items.every((key) => catalog[key])));
});

test("product identity survives different shoe brands, abbreviations and links", () => {
  for (const name of ["New Balance 2002R", "ASICS GEL-NYC", "NB 1906R", "HOKA Clifton 9", "Brooks Ghost"]) {
    const product = parseProduct(name);
    assert.equal(product.name, name);
    assert.equal(product.key, "runner");
  }
  assert.equal(identity("NB 1906R"), identity("New Balance 1906r 灰色"));
  assert.notEqual(identity("2002R"), identity("1906R"));
  assert.equal(identity("ASICS GEL-1130 灰银跑鞋"), identity("GEL 1130"));
});

test("find the main item before styling directions, including short English titles", () => {
  for (const [name, key] of [
    ["白 T 恤，搭配黑色西裤", "tee"], ["T-shirt white", "tee"],
    ["浅蓝开领短袖衬衫，想搭炭灰短裤和跑鞋", "shirt"], ["百搭黑色针织 Polo 搭配牛仔裤", "polo"],
    ["Polo Shirt", "polo"], ["灰色牛仔短裤", "shorts"], ["denim shorts", "shorts"], ["黑色短裤 + 白色T恤", "shorts"],
    ["棉麻衬衫，配一双大logo跑鞋", "shirt"], ["GEL-1130 想搭浅蓝衬衫", "runner"],
  ]) assert.equal(parseProduct(name).key, key, name);
  assert.deepEqual(parseProduct("素色衬衫，想搭大logo跑鞋").risks, []);
});

test("ignore host names, credentials, numeric identifiers, query secrets and fragments", () => {
  for (const url of ["https://asics.example/item.htm?id=1906R&token=secret#Polo", "javascript:alert(1)", "file:///shirt", "https://example.org/%ff", "https://shop/x?name=https%3A%2F%2Fsecret.example"]) {
    assert.equal(productText(url, "link"), "", url);
  }
  const url = "https://user:pass@shop.invalid/p/9?title=浅蓝衬衫&token=secret#personal";
  for (const mode of ["link", "note"]) assert.equal(productText(url, mode), "浅蓝衬衫");
  assert.equal(productText("https://shop.invalid/p/gel-1130-white.html?auth=should-not-survive", "link"), "gel 1130 white");
  assert.equal(productText("白色T恤 https://domain.invalid/?token=secret"), "白色T恤");
  assert.equal(productText("白色T恤 #secrethere"), "白色T恤");
  assert.equal(productText("foo@example.com"), "");
});

test("only unambiguous whole-yuan prices are extracted, explicit field wins", () => {
  for (const input of ["灰银跑鞋 ￥399", "蓝色衬衫，售价 399 元", "黑色Polo 价格399元", "跑鞋到手价:399", "直筒裤 399元"]) {
    assert.equal(parseProduct(input).price, 399);
    assert.doesNotMatch(parseProduct(input).name, /399|元/);
  }
  for (const name of ["ASICS GEL-1130", "1906R", "裤子 300-600元", "Polo 预算300元", "衬衫 99.99元", "跑鞋 ￥2,099", "跑鞋 价格389元 原价699元"]) {
    assert.equal(parseProduct(name).price, null, name);
  }
  assert.equal(check({ input: "蓝色衬衫售价399元", price: 280 }).item.price, 280);
  assert.equal(check({ input: "蓝色衬衫售价399元", price: "" }).ready, false);
});

test("negated risk terms do not override the decision", () => {
  for (const text of ["无大 Logo", "无 logo", "小 Logo", "不紧身", "不要大logo", "不磨脚", "没有荧光"]) {
    assert.deepEqual(risks(text), [], text);
  }
  assert.deepEqual(risks("无大Logo 但是荧光"), ["强撞色"]);
  assert.equal(check({ input: "黑色Polo，大 logo" }).status, "risk");
  assert.equal(check({ input: "浅蓝无大Logo衬衫" }).status, "buy");
});

test("bad or absent input never becomes a confident buy or a fake quote", () => {
  for (const draft of [{ input: "112233" }, { input: "https://shirt.invalid/item?id=1", mode: "link" }, { input: "" }, { price: 0 }, { wears: 0 }, { price: NaN }, { price: 999999 }, { wears: "1.1" }]) {
    const result = check(draft);
    assert.equal(result.status, "incomplete");
    assert.ok(result.issues.length);
  }
  for (const value of [Infinity, "1e3", -1, 101, true, {}, [], " "]) assert.equal(numberIn(value, 100), null);
  assert.equal(check({ input: "橙色双肩包" }).status, "compare");
  assert.equal(unitCost(299, 30), "9.97");
  assert.equal(unitCost(399, 0), null);
});

test("changing context affects fit without rewriting customer data", () => {
  const result = check();
  assert.equal(result.status, "buy");
  assert.equal(result.after, 2101);
  assert.equal(result.score, 91);
  assert.equal(check({ scene: "居家" }).status, "compare");
  assert.equal(check({ wears: 3 }).status, "compare");
  assert.ok(check({ input: "黑色 Polo", preference: "颜值优先" }).score > check({ input: "黑色 Polo", preference: "舒适优先" }).score);
  assert.ok(Object.values(result.scores).every((n) => n >= 0 && n <= 100));
  assert.deepEqual(adviceRequest(result), { type: "亚麻开领短袖衬衫", color: "浅蓝", scene: "通勤", preference: "平衡" });
});

test("owned, over-budget and similar style conditions take precedence", () => {
  const state = { ...initial(), budget: 299 };
  assert.equal(check({}, state).after, 0);
  assert.equal(check({ price: 300 }, state).status, "over");
  assert.equal(putItem(state, "closet", catalog.shirt), "");
  assert.equal(check({ price: 500 }, state).status, "owned");
  assert.equal(check({ input: "白色古巴领衬衫" }, state).status, "compare");
  assert.equal(budgetPlan(state).spent, 0);
});

test("a pending item is replaced, not double counted, in projections", () => {
  const state = initial();
  assert.equal(putItem(state, "list", catalog.shirt), "");
  assert.ok(putItem(state, "closet", catalog.shirt));
  assert.ok(putItem(state, "list", catalog.shirt));
  assert.equal(check({ price: 700 }, state).after, 1700);
  assert.equal(check({}, state).after, 2101);
  assert.equal(budgetPlan(state).pending, 299);
  const similar = check({ input: "白色夏季衬衫" }, state);
  assert.equal(similar.status, "compare");
  assert.match(similar.reason, /清单/);
  assert.equal(similar.after, 1802);
});

test("purchasing, editing and undoing a purchase preserves totals", () => {
  const state = initial();
  putItem(state, "list", catalog.shirt);
  putItem(state, "list", catalog.runner);
  assert.equal(transfer(state, state.list[0], "closet"), "");
  assert.deepEqual(budgetPlan(state), { pending: 569, spent: 299, total: 868, remaining: 1532 });
  assert.equal(putItem(state, "closet", { ...state.closet[0], price: "240", count: "4" }, state.closet[0]), "");
  assert.equal(budgetPlan(state).spent, 240);
  assert.equal(unitCost(240, state.closet[0].count), "60.00");
  assert.equal(transfer(state, state.closet[0], "list"), "");
  assert.equal(state.closet.length, 0);
  assert.equal(budgetPlan(state).pending, 809);
  assert.equal(budgetPlan(state).spent, 0);
});

test("compare updating a price, replacing a style and keeping both before mutating", () => {
  const state = { ...initial(), budget: 800 };
  putItem(state, "list", catalog.shirt);
  putItem(state, "list", catalog.tee);
  const existing = state.list[0];
  assert.equal(compareCandidate(check({}, state), state), null);
  assert.equal(compareCandidate(check({ price: 250 }, state), state).replaced, 451);
  const result = check({ input: "宝蓝色衬衫", price: 500 }, state);
  assert.equal(result.status, "over");
  const preview = compareCandidate(result, state);
  assert.deepEqual(preview, { previous: existing, delta: 201, remaining: 402, combined: -98, replaced: 201 });
  assert.equal(budgetPlan(state).remaining, 402);
  assert.equal(putItem(state, "list", result.item, preview.previous), "");
  assert.equal(state.list.length, 2);
  assert.equal(state.list[0].name, "宝蓝色衬衫");
  assert.equal(budgetPlan(state).remaining, 201);
});

test("full closets reject rather than lose entries on transfer", () => {
  const state = initial();
  putItem(state, "list", catalog.shirt);
  state.closet = Array.from({ length: 500 }, (_, i) => ({ name: "旧衣物" + i, category: "上衣" }));
  assert.match(transfer(state, state.list[0], "closet"), /500/);
  assert.equal(state.list[0].name, catalog.shirt.name);
  assert.equal(state.closet.length, 500);
});

test("all queued items count, including the thirteenth; zero is a valid budget", () => {
  const list = Array.from({ length: 35 }, (_, i) => ({ name: "黑色上衣" + i, price: 100 }));
  const state = normalize({ list, budget: 0 });
  assert.equal(state.list.length, 35);
  assert.equal(budgetPlan(state).remaining, -3500);
});

test("scene plan covers similar styles, keeps other rows and respects the budget", () => {
  const state = { ...initial(), budget: 460 };
  putItem(state, "closet", { ...catalog.shirt, name: "米白棉麻衬衫" });
  putItem(state, "list", catalog.tee);
  const before = structuredClone(state);
  const plan = scenarioPlan(state, "通勤");
  assert.deepEqual(plan.map((row) => row.status), ["衣橱已有", "可补充", "超出预算", "已在清单", "超出预算"]);
  assert.deepEqual(state, before);
  assert.equal(scenarioPlan(state, "居家").length, 2);
});

test("outfit suggestions distinguish owned, planned and reference pieces", () => {
  const state = initial();
  putItem(state, "closet", catalog.jeans);
  putItem(state, "list", catalog.runner);
  const matches = outfitFor(check(), state);
  assert.deepEqual(matches.map((row) => row.status), ["衣橱已有", "已在清单"]);
  assert.equal(matches[0].item.name, catalog.jeans.name);
  assert.ok(outfitFor(check(), initial()).every((row) => row.status === "搭配参考"));
});

test("v2 and v3 storage migrates prices, filters unsafe URLs and drops stale profiles", () => {
  for (const key of legacyKeys) {
    const memory = storage();
    memory.setItem(key, JSON.stringify({
      budgetLimit: 3200, comfort: "舒适优先", scenario: "长走",
      shoppingItems: [{ name: "浅蓝开领衬衫", estimate: 360 }, null],
      closetItems: [{ name: "ASICS GEL-1130", category: "跑鞋" }],
      decisionHistory: [{ input: "https://store.invalid/?title=衬衫&key=secret", inputMode: "link", profile: { estimate: 360, productName: "衬衫", verdict: "买" } }],
    }));
    const state = readState(memory);
    assert.equal(state.budget, 3200);
    assert.equal(state.closet[0].category, "鞋履");
    assert.equal(state.list[0].price, 360);
    assert.equal(state.history[0].input, "衬衫");
    assert.equal(memory.getItem(key), null);
    assert.doesNotMatch(memory.getItem(storageKey), /secret|profile|https/);
    assert.deepEqual(readState(memory), state);
  }
});

test("malformed state is bounded, deduplicated and safe to use", () => {
  const bad = normalize({ closet: [{ name: "黑色Polo" }, { name: "黑色Polo" }], budget: -1,
    list: [{ name: "黑色Polo", price: 10 }, { name: "衬衫", price: "no" }, null],
    savedLooks: [-1, 0, 0, 6, 8, "3"], history: [null, {}, { input: "T恤", createdAt: 1e33 }] });
  assert.equal(bad.closet.length, 1);
  assert.equal(bad.list.length, 0);
  assert.deepEqual(bad.savedLooks, [0, 6]);
  assert.equal(bad.history[0].createdAt, 0);
  assert.deepEqual(normalize(null), initial());
  const memory = storage();
  memory.setItem(storageKey, "{bad");
  assert.throws(() => readState(memory), SyntaxError);
});

test("history replays preferences, limits repeated entries and has no raw link", () => {
  const state = initial();
  const result = check({ mode: "link", input: "https://shop.invalid/item?title=黑色Polo&token=password" });
  remember(state, result, "yes");
  remember(state, result);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].feedback, "yes");
  assert.doesNotMatch(JSON.stringify(state), /password|https:/);
  assert.doesNotMatch(summary(result, state), /password|https:/);
  assert.match(summary(result, state), /¥299/);
  const memory = storage();
  writeState(memory, state);
  assert.deepEqual(readState(memory), state);
  for (let price = 1; price <= 24; price++) remember(state, check({ price }));
  assert.equal(state.history.length, 20);
  assert.equal(state.history[0].price, 24);
});

test("backups round-trip and reject incompatible, lossy or corrupt input", () => {
  const state = initial();
  putItem(state, "list", catalog.shirt);
  putItem(state, "closet", catalog.polo);
  remember(state, check(), "yes");
  state.savedLooks.push(3);
  const text = backupJson(state);
  assert.deepEqual(parseBackup(text), state);
  for (const input of ["bad", "{}", "x".repeat(1_000_001), text.replace(storageKey, "other-app"),
    backupJson({ ...state, budget: -1 }), backupJson({ ...state, list: [...state.list, ...state.list] }),
    backupJson({ ...state, savedLooks: [100] }), backupJson({ ...state, closet: [{ price: 5 }] })]) {
    assert.equal(parseBackup(input), null);
  }
});
