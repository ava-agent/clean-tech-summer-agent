import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { catalog, looks } from "../catalog.js";
import { budgetPlan, identity, parseProduct } from "../decision-core.js";
import { backupJson, initial, legacyKeys, normalize, parseBackup, putItem, transfer, validPhoto } from "../wardrobe.js";
import { addBatch, compose, logged, optionsFor, rankedFits, saveFit, undoWear, wearFit } from "../outfits.js";
import { intentLabels, interpret, recommend, styleBase } from "../stylist.js";

const { shirt, tee, polo, shorts, trousers, runner, trainer, tote } = catalog;
const own = (state, ...items) => assert.equal(addBatch(state, "closet", items), "");
const date = "2026-07-08";
const ids = (fit) => fit.rows.filter((row) => row.item).map(({ item }) => identity(item.name));
const ask = (state, text, base) => {
  const { intent, error } = interpret(text, base);
  assert.equal(error, "");
  return { intent, ...recommend(state, intent) };
};

test("repository skill follows the browser's cost and privacy rules and fails closed on invalid files", async () => {
  const folder = await mkdtemp(join(tmpdir(), "summer-skill-"));
  try {
    const file = join(folder, "summer-wardrobe.json");
    const cli = fileURLToPath(new URL("../skills/clean-tech-stylist/plan.mjs", import.meta.url));
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", cwd: folder });
    const query = "上班穿衬衫，新增500元以内";
    const state = initial();
    own(state, { ...trousers, photo: "data:image/jpeg;base64,/9j/" + "a".repeat(60) }, { ...shorts, name: "PRIVATE 私人短裤" });
    putItem(state, "list", { ...runner, price: 399 });
    state.history.push({ input: "PRIVATE 私人短裤", price: 359, wears: 30, scene: state.scene,
      preference: state.preference, verdict: "暂缓", feedback: "no", createdAt: 1 });
    await writeFile(file, backupJson(state));
    const call = run("--backup", file, query, "不要短裤");
    assert.equal(call.status, 0, call.stderr);
    assert.doesNotMatch(call.stdout, /PRIVATE|data:image|feedback|history/);
    const result = JSON.parse(call.stdout);
    const browser = ask(state, "不要短裤", ask(state, query).intent);
    assert.deepEqual(result.options.map((o) => o.toPay), browser.picks.map((fit) => fit.cost));
    assert.ok(result.options.some((o) => o.pending === 399 && o.additional <= 500));
    assert.equal(JSON.parse(run("只用衣橱").stdout).options.length, 0);
    await writeFile(file, "{}");
    const invalid = run("--backup", file, query);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, "");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("commute and heat prioritize different looks around the same anchor", () => {
  const state = initial();
  const original = structuredClone(state);
  assert.equal(rankedFits(state, shirt)[0].index, 7);
  assert.equal(rankedFits(state, shirt, "高温")[0].index, 1);
  assert.equal(rankedFits(state, polo, "约会")[0].index, 2);
  for (const item of Object.values(catalog)) {
    const fits = rankedFits(state, item);
    assert.ok(fits.length);
    for (const fit of fits) {
      assert.equal(fit.rows.filter((row) => row.fixed && row.item === item).length, 1);
      assert.equal(new Set(ids(fit)).size, fit.total);
    }
  }
  assert.deepEqual(state, original);
});

test("current closet, pending and new items are disjoint, including actual edited pending prices", () => {
  const state = initial();
  own(state, { ...trousers, price: null });
  assert.equal(putItem(state, "list", { ...runner, price: 419 }), "");
  const fit = compose(state, { index: 7, anchor: shirt });
  assert.deepEqual(fit.rows.map((row) => row.status), ["extra", "owned", "pending", "extra"]);
  assert.deepEqual([fit.owned, fit.pending, fit.extra, fit.cost, fit.remaining], [1, 419, 498, 917, 1483]);
  const withoutBag = compose(state, { index: 7, anchor: shirt, changes: { 3: null } });
  assert.equal(withoutBag.cost, 718);
  assert.equal(withoutBag.total, 3);
  assert.equal(compose(state, { index: 7, anchor: { ...runner, price: 999 } }).pending, 419);
  assert.equal(compose(state, { index: 7, anchor: { ...shirt, price: null } }).cost, null);
  assert.equal(budgetPlan(state).remaining, 1981);
});

test("second layer cannot reuse the same shirt; closet-only never invents or purchases shoes", () => {
  const state = initial();
  own(state, shirt, shorts);
  putItem(state, "list", runner);
  const fit = compose(state, { index: 3, ownedOnly: true });
  assert.deepEqual(fit.missing.map(({ key }) => key), ["runner"]);
  assert.ok(fit.rows[1].skip);
  assert.equal(fit.cost, null);
  assert.equal(fit.pending, 0);
  assert.ok(wearFit(state, fit));
  assert.ok(saveFit(state, fit));
  assert.equal(transfer(state, state.list[0], "closet"), "");
  const complete = compose(state, { index: 3, ownedOnly: true });
  assert.equal(complete.complete, true);
  assert.equal(complete.cost, 0);
  assert.deepEqual(optionsFor(state, "shirt", [shirt], true), []);
});

test("exact wardrobe references beat substitutes; distinct custom variants, including the shoe swap", () => {
  const state = initial();
  own(state, { ...shirt, name: "米色亚麻衬衫" }, shirt, trousers, trainer);
  const fit = compose(state, { index: 7 });
  assert.equal(fit.rows[0].item.name, shirt.name);
  assert.equal(fit.rows[2].item.name, trainer.name);
  assert.equal(fit.rows[2].changed, true);
  const chosen = { ...shirt, name: "淡紫衬衫", price: 179 };
  const alt = compose(state, { index: 7, anchor: chosen, changes: { 2: runner, 3: null } });
  assert.equal(alt.rows[0].item, chosen);
  assert.equal(alt.extra, 748);
  assert.equal(saveFit(state, alt), "");
  assert.equal(saveFit(state, alt), "");
  assert.equal(state.outfits.length, 1);
  const saved = state.outfits[0];
  assert.deepEqual(ids(compose(state, { index: saved.index, saved })), ids(alt));
  assert.deepEqual(parseBackup(backupJson(state)), state);
});

test("batch operations are atomic on duplicates, capacity errors, and overspend", () => {
  const state = initial();
  own(state, shirt);
  const previous = structuredClone(state);
  assert.match(addBatch(state, "closet", [trainer, shirt]), /已在/);
  assert.match(addBatch(state, "list", [runner, { ...shorts, price: 2390 }]), /不足/);
  assert.deepEqual(state, previous);
  state.closet = Array.from({ length: 499 }, (_, i) => ({ ...tee, name: "T 恤 " + i }));
  assert.match(addBatch(state, "closet", [shorts, runner]), /500/);
  assert.equal(state.closet.length, 499);
});

test("a daily outfit is logged atomically, renamed, deduplicated and undone", () => {
  const state = initial();
  own(state, shirt, shorts, runner);
  const fit = compose(state, { index: 1 });
  assert.equal(saveFit(state, fit), "");
  assert.equal(wearFit(state, fit, date), "");
  assert.ok(logged(state, fit, date));
  assert.match(wearFit(state, fit, date), /已记录/);
  const renamed = { ...state.closet[1], name: "深灰五分裤" };
  assert.equal(putItem(state, "closet", renamed, state.closet[1]), "");
  assert.equal(state.outfits[0].items[1].name, renamed.name);
  assert.equal(state.wearLog[0].names[1], renamed.name);
  assert.deepEqual(state.closet.map((item) => item.count), [1, 1, 1]);
  assert.deepEqual(parseBackup(backupJson(state)), state);
  assert.equal(undoWear(state, 0), "");
  assert.deepEqual(state.closet.map((item) => item.count), [0, 0, 0]);
  state.closet[2].count = 99999;
  assert.ok(wearFit(state, compose(state, { index: 1 }), date));
  assert.deepEqual(state.closet.map((item) => item.count), [0, 0, 99999]);
  assert.ok(wearFit(state, fit, date));
});

test("returning an item cannot later undo a new wear on an identically named item", () => {
  const state = initial();
  own(state, shirt, shorts);
  putItem(state, "list", runner);
  assert.equal(transfer(state, state.list[0], "closet"), "");
  assert.equal(wearFit(state, compose(state, { index: 1 }), date), "");
  assert.equal(transfer(state, state.closet[2], "list"), "");
  assert.equal(state.wearLog.length, 0);
  assert.equal(transfer(state, state.list[0], "closet"), "");
  state.closet[2].count++;
  assert.ok(undoWear(state, 0));
  assert.deepEqual(state.closet.map((row) => row.count), [1, 1, 1]);
});

test("v4 backups and all original saved look identifiers migrate without data loss", () => {
  const old = { budget: 1200, scene: "高温", preference: "平衡", list: [], closet: [], history: [], savedLooks: [0, 2, 4, 6] };
  const text = JSON.stringify({ schema: legacyKeys[0], state: old });
  assert.deepEqual(parseBackup(text), { ...old, outfits: [], wearLog: [] });
  assert.deepEqual(looks.slice(0, 7).map((look) => look.title), ["轻松通勤", "夏日散步", "夜间约会", "周末漫游", "城市长走", "午后咖啡", "休闲黑调"]);
  const invalid = [{ index: 1, items: [shirt, shorts] }, { index: 900, items: [] }, { index: 0, items: [null, null, null] }];
  for (const value of invalid) assert.equal(parseBackup(backupJson({ ...initial(), outfits: [value] })), null);
  assert.equal(parseBackup(backupJson({ ...initial(), wearLog: [{ index: 0, date: "2025-02-29", names: ["a", "b", "c"] }] })), null);
});

test("no duplicated photo bytes in saved looks, no URL or SVG photo import", () => {
  const state = initial();
  const photo = "data:image/jpeg;base64,/9j/" + "a".repeat(60);
  assert.equal(validPhoto(photo), true);
  for (const bad of ["https://example.com/photo.jpg", "data:image/svg+xml,<svg/>", photo + "'<>", photo.repeat(2000)]) {
    assert.equal(validPhoto(bad), false);
    assert.equal(normalize({ closet: [{ ...shirt, photo: bad }] }).closet[0].photo, undefined);
  }
  own(state, { ...shirt, photo }, shorts, runner);
  assert.equal(saveFit(state, compose(state, { index: 1 })), "");
  assert.equal(backupJson(state).split(photo).length, 2);
  assert.deepEqual(parseBackup(backupJson(state)), state);
  assert.ok(putItem(state, "closet", { ...polo, photo: "bad" }));
});

test("Chinese refinements preserve requested items and avoidances, switch shoes and reject unclear budgets", () => {
  const state = initial();
  const a = ask(state, "通勤穿衬衫，不要短裤，新增不超过 1500 元");
  assert.equal(a.intent.ceiling, 1500);
  assert.equal(a.picks.length, 3);
  const b = ask(state, "换成小白鞋", a.intent);
  assert.deepEqual(b.intent.want, ["shirt", "trainer"]);
  assert.deepEqual(b.intent.avoid, ["shorts"]);
  assert.ok(b.picks.length);
  for (const fit of b.picks) {
    assert.ok(ids(fit).includes(identity(trainer.name)) && ids(fit).includes(identity(shirt.name)));
    assert.ok(!ids(fit).includes(identity(shorts.name)) && fit.extra <= 1500);
  }
  assert.ok(intentLabels(b.intent).includes("白色板鞋"));
  const c = ask(state, "换成跑鞋", b.intent);
  assert.deepEqual(c.intent.want, ["shirt", "runner"]);
  for (const text of ["名称未知", "高温，不要这双", "预算两千", "预算 200.50 元", "高温，预算 300 到 500 元", "预算100万", "新增300 到 500"]) {
    const invalid = interpret(text, a.intent);
    assert.equal(invalid.intent, a.intent);
    assert.ok(invalid.error);
  }
});

test("empty closet shortfall is explicit, then only the affordable missing top is recommended", () => {
  const state = initial();
  const text = "高温，别穿短裤，新增不超过 500 元";
  const a = ask(state, text);
  assert.equal(a.picks.length, 0);
  assert.match(a.reason, /787.*287/);
  own(state, trousers, runner);
  const b = ask(state, text);
  assert.ok(b.picks.length);
  for (const fit of b.picks) {
    assert.ok(fit.extra <= 500);
    assert.equal(fit.owned, 2);
    assert.ok(!ids(fit).includes(identity(shorts.name)));
  }
  const fail = ask(state, "只用衣橱", b.intent);
  assert.match(fail.reason, /上衣/);
  own(state, tee);
  const complete = ask(state, "只用衣橱", b.intent);
  assert.ok(complete.picks.length);
  assert.ok(complete.picks.every((fit) => fit.cost === 0 && fit.complete));
  assert.equal(complete.picks.length, 1);
});

test("common exclusions, alternate contexts and conflicting conditions are not silently inverted", () => {
  const { intent } = ask(initial(), "在家穿白T，要凉快，别要牛仔裤，避免黑色");
  assert.deepEqual(intent.avoid, ["jeans", "黑"]);
  assert.equal(intent.scene, "居家");
  assert.equal(interpret("去海边，预算 1,500 元").intent.ceiling, 1500);
  assert.equal(interpret("去海边，预算 1,500 元").intent.scene, "高温");
  assert.equal(interpret("公园里走走，换成白色低帮板鞋").intent.colors.trainer, "白");
  assert.ok(interpret("约会穿Polo，别穿Polo").error);
  assert.ok(interpret("想穿黑色Polo，避免黑色").error);
});

test("recommendations remain constrained for every scene and closet shape", () => {
  const state = initial();
  for (const item of [shorts, trainer, shirt, polo, trousers, runner, tee, tote]) {
    own(state, item);
    for (const scene of ["长走", "通勤", "高温", "约会", "居家"]) {
      const { picks } = recommend(state, styleBase(scene));
      assert.ok(picks.length >= 1 && picks.length <= 3);
      for (const fit of picks) {
        assert.equal(fit.missing.length, 0);
        assert.equal(new Set(ids(fit)).size, ids(fit).length);
        assert.ok(fit.remaining >= 0);
        assert.equal(fit.cost, fit.pending + fit.extra);
        const ordered = fit.rows.filter((r) => r.item).map((r) => parseProduct(r.item.name).category);
        assert.ok(["上衣", "下装", "鞋履"].every((name) => ordered.includes(name)));
      }
    }
  }
});
