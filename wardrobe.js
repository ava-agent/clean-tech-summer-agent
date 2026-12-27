import { catalog, categories, looks, preferences, scenes } from "./catalog.js";
import { clean, findItem, identity, limits, numberIn, parseProduct, productText } from "./decision-core.js";

export const storageKey = "clean-tech-summer-agent-state-v5";
export const legacyKeys = ["clean-tech-summer-agent-state-v4", "clean-tech-summer-agent-state-v3", "clean-tech-summer-agent-state-v2"];
export const photoLimit = 72000;
export const backupLimit = 4_500_000;
const photoBudget = 2_400_000;
export const optionalSlot = (key, i) => catalog[key].category === "配饰" || (key === "tee" && i > 0);
export const validPhoto = (value) => typeof value === "string" && value.length <= photoLimit &&
  /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]{32,}={0,2}$/.test(value);
export const initial = () => ({
  budget: 2400, preference: preferences[0], scene: scenes[0],
  closet: [], list: [], history: [], savedLooks: [], outfits: [], wearLog: [],
});

const array = (value) => Array.isArray(value) ? value : [];
const categoryOf = (value, name) => {
  if (categories.includes(value)) return value;
  if (/鞋/.test(value)) return "鞋履";
  return parseProduct(name).category || "配饰";
};
function entry(raw, closet) {
  const name = clean(productText(raw?.name), 80);
  if (!name || !identity(name)) return null;
  const category = categoryOf(clean(raw.category), name);
  const price = numberIn(raw.price ?? raw.estimate, limits.item);
  if (!closet && !price) return null;
  const item = { name, category, price, wears: numberIn(raw.wears, limits.wears) || 30 };
  if (validPhoto(raw.photo)) item.photo = raw.photo;
  if (closet) {
    item.purchased = !!price && raw.purchased === true;
    item.count = numberIn(raw.count, 99999, 0) || 0;
  }
  return item;
}
const distinct = (items, key) => {
  const seen = new Set();
  return items.filter((item) => {
    if (!item) return false;
    const id = key(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

function record(raw) {
  if (!raw || typeof raw !== "object") return null;
  const text = productText(raw.input, raw.inputMode) || productText(raw.profile?.productName);
  if (!text) return null;
  return {
    input: text, price: numberIn(raw.price ?? raw.profile?.estimate, limits.item),
    wears: numberIn(raw.wears, limits.wears) || 30,
    scene: scenes.includes(raw.scene ?? raw.scenario) ? (raw.scene ?? raw.scenario) : scenes[0],
    preference: preferences.includes(raw.preference ?? raw.comfort) ? (raw.preference ?? raw.comfort) : preferences[0],
    createdAt: Number.isSafeInteger(raw.createdAt) && raw.createdAt > 0 && raw.createdAt < 8e15 ? raw.createdAt : 0,
    verdict: clean(raw.verdict || raw.profile?.verdict, 16),
    feedback: ["yes", "no"].includes(raw.feedback) ? raw.feedback : null,
  };
}

const recordId = (row) => [row.input, row.price, row.wears, row.scene, row.preference].join("|");

// Keep snapshots free of photos. Resolve the current item and price when a saved outfit is opened.
export function snapshot(item) {
  if (!item) return null;
  const { name, category, price, wears } = item;
  return { name, category, price, wears };
}
const uniqueNames = (items) => new Set(items.map(identity)).size === items.length;
function outfit(raw) {
  const { index, items } = raw || {};
  if (!Number.isInteger(index) || !looks[index] || !Array.isArray(items) || items.length !== looks[index].items.length) return null;
  const parts = items.map((item) => snapshot(entry(item, true)));
  if (parts.some((part, i) => {
    const key = looks[index].items[i];
    return part ? part.category !== catalog[key].category : !optionalSlot(key, i);
  }) || !uniqueNames(parts.filter(Boolean).map((part) => part.name))) return null;
  return { index, items: parts };
}
function logEntry(raw) {
  const { date, index, names } = raw || {};
  if (!Number.isInteger(index) || !looks[index] || !Array.isArray(names) || names.length < 3 || names.length > 5 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date || !names.every((n) => identity(n) && productText(n) === n) || !uniqueNames(names)) return null;
  return { date, index, names };
}
export const outfitId = ({ items }) => JSON.stringify(items.filter(Boolean).map((row) => identity(row.name)).sort());
export const wearId = ({ date, names }) => JSON.stringify([date, ...names.map(identity).sort()]);
const photoSize = (state, omit) => [...state.list, ...state.closet].reduce((total, row) =>
  total + (row !== omit && row.photo ? row.photo.length : 0), 0);

export function normalize(raw) {
  const state = initial();
  if (!raw || typeof raw !== "object") return state;
  state.budget = numberIn(raw.budget ?? raw.budgetLimit, limits.budget, 0) ?? state.budget;
  if (scenes.includes(raw.scene ?? raw.scenario)) state.scene = raw.scene ?? raw.scenario;
  if (preferences.includes(raw.preference ?? raw.comfort)) state.preference = raw.preference ?? raw.comfort;
  state.closet = distinct(array(raw.closet ?? raw.closetItems).map((row) => entry(row, true)), (row) => identity(row.name)).slice(0, limits.count);
  const owned = new Set(state.closet.map((row) => identity(row.name)));
  state.list = distinct(array(raw.list ?? raw.shoppingItems).map((row) => entry(row, false)), (row) => identity(row.name))
    .filter((row) => !owned.has(identity(row.name))).slice(0, limits.count);
  state.history = distinct(array(raw.history ?? raw.decisionHistory).map(record), recordId).slice(0, 20);
  state.savedLooks = [...new Set(array(raw.savedLooks).filter((n) => Number.isInteger(n) && n >= 0 && n < looks.length))];
  state.outfits = distinct(array(raw.outfits).map(outfit), outfitId).slice(0, 60);
  state.wearLog = distinct(array(raw.wearLog).map(logEntry), wearId)
    .filter((row) => row.names.every((name) => owned.has(identity(name)))).slice(0, 90);
  return state;
}

export function backupJson(state) {
  return JSON.stringify({ schema: storageKey, state }, null, 2);
}

// Reject lossy repairs on import. Only existing browser records use best-effort migration.
function sameData(expected, input) {
  if (expected === input) return true;
  if (!expected || !input || typeof expected !== "object" || typeof input !== "object") return false;
  if (Array.isArray(expected) !== Array.isArray(input)) return false;
  const keys = Object.keys(expected);
  return keys.length === Object.keys(input).length &&
    keys.every((key) => Object.hasOwn(input, key) && sameData(expected[key], input[key]));
}

export function parseBackup(text) {
  if (typeof text !== "string" || text.length > backupLimit) return null;
  try {
    const data = JSON.parse(text);
    if (![storageKey, legacyKeys[0]].includes(data?.schema) || !data.state) return null;
    if (data.schema === legacyKeys[0]) data.state = { outfits: [], wearLog: [], ...data.state };
    const { list, closet, history, savedLooks, outfits, wearLog } = data.state;
    if (![list, closet, history, savedLooks, outfits, wearLog].every(Array.isArray) ||
      outfits.length > 60 || wearLog.length > 90 ||
      list.length > limits.count || closet.length > limits.count || history.length > 20 || savedLooks.length > looks.length) return null;
    const state = normalize(data.state);
    return sameData(state, data.state) && photoSize(state) <= photoBudget ? state : null;
  } catch {
    return null;
  }
}

export function readState(storage) {
  for (const key of [storageKey, ...legacyKeys]) {
    const data = storage.getItem(key);
    if (data === null) continue;
    const state = normalize(JSON.parse(data));
    if (key !== storageKey) writeState(storage, state);
    return state;
  }
  return initial();
}

export function writeState(storage, state) {
  storage.setItem(storageKey, JSON.stringify(state));
  // Drop legacy copies only after the new state was saved successfully.
  for (const key of legacyKeys) storage.removeItem(key);
}

export function remember(state, result, feedback) {
  if (!result.ready) return;
  const row = record({
    input: result.product.text, price: result.item.price, wears: result.item.wears,
    scene: result.scene, preference: result.preference, createdAt: Date.now(), verdict: result.verdict,
  });
  const previous = state.history.find((item) => recordId(row) === recordId(item));
  row.feedback = feedback === undefined ? previous?.feedback || null : feedback;
  state.history = distinct([row, ...state.history], recordId).slice(0, 20);
}

export function putItem(state, collection, raw, replacing = null) {
  const closet = collection === "closet";
  const item = entry(raw, closet);
  if (raw?.photo && (!item?.photo || photoSize(state, replacing) + raw.photo.length > photoBudget)) {
    return "本机照片空间不足，请移除部分照片后再试";
  }
  if (!item || (raw.purchased && closet && !item.price)) return "请核对单品名称和价格";
  const list = state[collection];
  const existing = findItem([...state.list, ...state.closet], item.name);
  if (existing && existing !== replacing) return "这件单品已在衣橱或清单中";
  if (replacing) {
    const index = list.indexOf(replacing);
    if (index < 0) return "记录已更新，请重新选择";
    if (item.category === replacing.category) {
      for (const saved of state.outfits) {
        const part = findItem(saved.items.filter(Boolean), replacing.name);
        if (part && !saved.items.some((other) => other && other !== part && identity(other.name) === identity(item.name))) {
          Object.assign(part, snapshot(item));
        }
      }
      state.outfits = distinct(state.outfits, outfitId);
    }
    if (closet && replacing.name !== item.name) {
      for (const log of state.wearLog) {
        const names = log.names.map((name) => name === replacing.name ? item.name : name);
        if (uniqueNames(names)) log.names = names;
      }
    }
    list[index] = item;
  } else {
    if (list.length >= limits.count) return "已达 500 件，请先整理记录";
    list.push(item);
  }
  return "";
}

export function forgetWears(state, item) {
  const id = identity(item.name);
  state.wearLog = state.wearLog.filter((row) => !row.names.some((name) => identity(name) === id));
}

export function transfer(state, item, destination) {
  const buying = destination === "closet";
  const from = buying ? state.list : state.closet;
  const index = from.indexOf(item);
  if (index < 0 || (!buying && !item.purchased)) return "找不到购买记录";
  from.splice(index, 1);
  const error = putItem(state, destination, { ...item, purchased: buying });
  if (error) from.splice(index, 0, item);
  else if (!buying) forgetWears(state, item);
  return error;
}
