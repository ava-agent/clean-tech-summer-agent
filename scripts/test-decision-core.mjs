import assert from "node:assert/strict";
import {
  buildDecisionText,
  calculateBudgetPlan,
  calculateClosetGaps,
  createClosetItem,
  createDecisionRecord,
  createShoppingListForScenario,
  getAdjustedScores,
  getConfidence,
  profiles,
  pushDecisionHistory,
  resolveProfile,
  sanitizeClosetItems,
  sanitizeDecisionHistory,
  sanitizeShoppingItems,
} from "../decision-core.js";

assert.equal(resolveProfile("ASICS GEL-1130 灰银复古跑鞋")[0], "shoe");
assert.equal(resolveProfile("oversized logo blazer 搭跑鞋")[0], "avoid");
assert.equal(resolveProfile("https://shop.example/ASICS/GEL-1130?color=silver")[0], "shoe");

const commuteShoeScores = getAdjustedScores("shoe", profiles.shoe, {
  scenario: "通勤",
  comfort: "舒适优先",
  budget: "300 - 600 元",
});
assert.deepEqual(commuteShoeScores, { style: 88, reuse: 87, comfort: 95, priority: 89 });
assert.equal(getConfidence("shoe", "约会"), 86);

assert.deepEqual(
  createShoppingListForScenario("高温").map((item) => item.name),
  ["浅蓝开领衬衫", "炭灰百慕大短裤", "白灰复古跑鞋", "中筒袜"],
);

const safeShoppingItems = sanitizeShoppingItems([
  { name: "灰银跑鞋", meta: "通勤", priority: "高", estimate: 560 },
  null,
  { name: "", meta: "无效" },
]);
assert.equal(safeShoppingItems.length, 1);
assert.deepEqual(calculateBudgetPlan(safeShoppingItems, 500), {
  total: 560,
  limit: 500,
  highCount: 1,
  topNames: ["灰银跑鞋"],
  isOverBudget: true,
  remaining: 0,
  overage: 60,
});

assert.deepEqual(createClosetItem(profiles.shoe), {
  name: "ASICS GEL-1130",
  category: "跑鞋",
  meta: "灰银 / 复古跑鞋",
});
assert.equal(createClosetItem(profiles.avoid), null);
assert.equal(sanitizeClosetItems([
  { name: "白 T", category: "上衣", meta: "基础款" },
  { name: "白 T", category: "上衣", meta: "重复" },
]).length, 1);
assert.equal(calculateClosetGaps(profiles.shoe, [{ name: "跑鞋", category: "鞋履", meta: "已有" }]).shoes, 82);

const record = createDecisionRecord({
  profile: profiles.shoe,
  input: "https://shop.example/shoe",
  inputMode: "link",
  scenario: "通勤",
  comfort: "舒适优先",
  budget: "300 - 600 元",
  source: "ark",
  confidence: 91,
  now: 1000,
});
assert.match(record.id, /^1000-/);
assert.equal(record.inputMode, "link");
assert.equal(record.source, "ark");
assert.equal(sanitizeDecisionHistory([record])[0].inputMode, "link");

const newerRecord = { ...record, id: "new", createdAt: 2000 };
assert.deepEqual(pushDecisionHistory([record], newerRecord).map((item) => item.id), ["new"]);
const cappedHistory = Array.from({ length: 8 }, (_, index) => ({
  ...record,
  id: String(index),
  profile: { ...profiles.shoe, productName: `鞋 ${index}` },
}));
assert.equal(pushDecisionHistory(cappedHistory, { ...record, profile: { ...profiles.shirt } }).length, 6);

const summary = buildDecisionText({
  profile: profiles.shoe,
  confidence: 91,
  scenario: "通勤",
  comfort: "舒适优先",
  shoppingItems: safeShoppingItems,
  budgetLimit: 1200,
});
assert.match(summary, /预算：560 \/ 1,200 元/);
assert.match(summary, /灰银跑鞋 - 高/);

console.log(JSON.stringify({ ok: true, checks: 19 }, null, 2));
