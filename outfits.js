import { catalog, looks } from "./catalog.js";
import { budgetPlan, findItem, identity, parseProduct } from "./decision-core.js";
import { optionalSlot, outfitId, putItem, snapshot, wearId } from "./wardrobe.js";

const same = (a, b) => a && b && identity(a.name) === identity(b.name);
const byType = (key, entry) => catalog[key].category === entry.category;
const catalogItems = Object.values(catalog);
const types = new WeakMap();
function itemKey(item) {
  if (!types.has(item)) types.set(item, parseProduct(item.name).key);
  return types.get(item);
}

export function optionsFor(state, key, selected, ownedOnly = false) {
  const seen = new Set(selected.filter(Boolean).map((item) => identity(item.name)));
  const all = ownedOnly ? state.closet : [...state.closet, ...state.list, ...catalogItems];
  return all.filter((item) => {
    if (!byType(key, item)) return false;
    const name = identity(item.name);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

// Match the exact model first within each collection. Accessories and extra layers
// are optional, so a missing cap never turns into a second bag or another shirt.
function pick(state, key, optional, selected, ownedOnly) {
  const choices = optionsFor(state, key, selected, ownedOnly);
  const owned = choices.filter((item) => state.closet.includes(item));
  const pending = choices.filter((item) => state.list.includes(item));
  const match = (items) => findItem(items, catalog[key].name) || items.find((item) => itemKey(item) === key);
  return match(owned) || (!optional && owned[0]) ||
    (!ownedOnly && (match(pending) || choices.find((item) => same(item, catalog[key])))) || null;
}

export function resolveSlot(state, item) {
  if (!item) return { item: null, status: "missing", label: "衣橱缺少" };
  const owned = findItem(state.closet, item.name);
  const pending = findItem(state.list, item.name);
  if (owned && owned.category === item.category) return { item: owned, status: "owned", label: "衣橱已有" };
  if (pending && pending.category === item.category) return { item: pending, status: "pending", label: "清单待付" };
  return { item, status: "extra", label: catalogItems.some((c) => same(c, item)) ? "参考价" : "待补充" };
}

function costOf(rows, state) {
  const active = rows.filter((row) => !row.skip);
  const owned = active.filter((row) => row.status === "owned").length;
  const missing = active.filter((row) => !row.item);
  const sum = (key) => active.reduce((total, row) => total + (row.status === key ? row.item.price || 0 : 0), 0);
  const pending = sum("pending"), extra = sum("extra");
  const unknown = active.some((row) => row.status === "extra" && !row.item.price);
  const cost = unknown || missing.length ? null : pending + extra;
  const remaining = budgetPlan(state).remaining - extra;
  return { owned, total: active.length, missing, pending, extra, cost, remaining, complete: owned === active.length };
}

export function compose(state, { index, anchor, ownedOnly = false, changes = {}, saved }) {
  const recipe = looks[index];
  const keys = recipe.items;
  const locked = anchor ? keys.findIndex((k) => k === itemKey(anchor) && byType(k, anchor)) : -1;
  const fixed = locked >= 0 ? locked : anchor ? keys.findIndex((k) => byType(k, anchor)) : -1;
  const items = keys.map((_, i) => {
    if (i === fixed) return anchor;
    if (Object.hasOwn(changes, i)) return changes[i];
    if (saved) return saved.items[i];
    return undefined;
  });
  const rows = keys.map((key, i) => {
    const optional = optionalSlot(key, i) && i !== fixed;
    if (ownedOnly && items[i] && resolveSlot(state, items[i]).status !== "owned") items[i] = undefined;
    if (items[i] === undefined) items[i] = pick(state, key, optional, items, ownedOnly);
    const resolved = resolveSlot(state, items[i]);
    return { key, optional, fixed: i === fixed, skip: optional && !resolved.item, ...resolved,
      changed: !same(resolved.item, catalog[key]) };
  });
  return { index, rows, ...costOf(rows, state), ownedOnly, changed: rows.some((row) => row.changed) };
}

export function rankedFits(state, anchor, scene = state.scene) {
  if (!anchor?.category) return [];
  const key = itemKey(anchor);
  const exactType = catalog[key]?.category === anchor.category;
  const candidates = looks.flatMap((recipe, index) => {
    if (!recipe.items.some((k) => exactType ? k === key : byType(k, anchor))) return [];
    const fit = compose(state, { index, anchor });
    const match = recipe.scenes.indexOf(scene);
    const score = (match === 0 ? 18 : match > 0 ? 15 : 0) + fit.owned / fit.total * 12 +
      (fit.complete ? 30 : fit.remaining >= 0 ? 4 : 0) + (state.savedLooks.includes(index) ? 2 : 0) -
      fit.rows.filter((row) => row.changed).length * 0.25;
    return [{ fit, score }];
  });
  const seen = new Set();
  return candidates.sort((a, b) => b.score - a.score || a.fit.index - b.fit.index).flatMap(({ fit }) => {
    const id = outfitId({ items: fit.rows.map((row) => row.item) });
    if (seen.has(id)) return [];
    seen.add(id);
    return [fit];
  });
}

export function addBatch(state, collection, items) {
  if (!items.length) return "没有可添加的单品";
  const next = { ...state, [collection]: [...state[collection]] };
  for (const item of items) {
    const error = putItem(next, collection, item);
    if (error) return error;
  }
  if (collection === "list" && budgetPlan(next).remaining < 0) return "剩余预算不足，未修改清单";
  state[collection] = next[collection];
  return "";
}

export function saveFit(state, fit) {
  if (fit.missing.length) return "请先补全搭配";
  const data = { index: fit.index, items: fit.rows.map((row) => snapshot(row.item)) };
  const id = outfitId(data);
  const found = state.outfits.findIndex((row) => outfitId(row) === id);
  if (found < 0 && state.outfits.length >= 60) return "最多保存 60 套，请先整理搭配";
  if (found >= 0) state.outfits.splice(found, 1);
  state.outfits.unshift(data);
  return "";
}

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
function logFor(fit, date) {
  return { date, index: fit.index, names: fit.rows.filter((row) => row.item).map((row) => row.item.name) };
}
export function logged(state, fit, date = today()) {
  const key = wearId(logFor(fit, date));
  return state.wearLog.some((entry) => wearId(entry) === key);
}
export function wearFit(state, fit, date = today()) {
  const items = fit.rows.filter((row) => row.item).map((row) => row.item);
  if (!fit.complete || !items.every((item) => state.closet.includes(item))) return "仅可记录衣橱已有的搭配";
  if (logged(state, fit, date)) return "今天已记录这套搭配";
  if (items.some((item) => item.count >= 99999)) return "单品已达穿着记录上限";
  for (const item of items) item.count++;
  state.wearLog.unshift(logFor(fit, date));
  state.wearLog.length = Math.min(90, state.wearLog.length);
  return "";
}
export function undoWear(state, index) {
  const log = state.wearLog[index];
  if (!log) return "找不到穿着记录";
  for (const name of log.names) {
    const item = findItem(state.closet, name);
    if (item?.count) item.count--;
  }
  state.wearLog.splice(index, 1);
  return "";
}
