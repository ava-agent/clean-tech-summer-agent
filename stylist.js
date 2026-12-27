import { catalog, looks, scenes } from "./catalog.js";
import { budgetPlan, clean, identity, numberIn, parseProduct } from "./decision-core.js";
import { optionalSlot, outfitId } from "./wardrobe.js";
import { compose } from "./outfits.js";

const tokens = [
  ["overshirt", /工装衬衫|橄榄绿衬衫/], ["shirt", /衬衫|衬衣|开领/],
  ["polo", /polo|翻领衫/i], ["tee", /T\s*恤|[白黑灰]色?\s*T(?![a-z])|素T/i],
  ["shorts", /(?:牛仔)?(?:短裤|百慕大|五分裤)/], ["jeans", /牛仔裤|牛仔/],
  ["trousers", /西裤|直筒裤/], ["long", /长裤/],
  ["trainer", /板鞋|小白鞋|白鞋|帆布鞋/], ["runner", /跑鞋|运动鞋|复古鞋|银鞋/],
  ["cap", /帽子|棒球帽|遮阳帽|帽/], ["tote", /托特包?|包(?!含|括)/],
];
const colors = ["黑", "白", "蓝", "灰", "绿", "红", "银", "黄"];
const colorPattern = /[黑白蓝灰绿红银黄]/;
export const styleBase = (scene = "通勤", ownedOnly = false) => ({
  scene, ownedOnly, ceiling: null, want: [], avoid: [], colors: {}, lowCost: false,
});

const category = (key) => key === "long" ? "下装" : catalog[key]?.category;
const disliked = /不要|别[穿要用带戴搭背买]|不穿|不想穿|不想要|不喜欢|不带|不戴|不背|不买|避开|避免|去掉|排除|不配|不搭|不用|换掉|拒绝/;
const matchKey = (kind, key) => kind === "long" ? ["jeans", "trousers"].includes(key) : kind === key;

export function interpret(input, base = styleBase()) {
  const text = clean(input, 120).replace(/(\d),(?=\d{3}\s*(?:元|块|以内|以下|$))/, "$1");
  const next = structuredClone(base);
  const errors = [];
  let known = false;
  const scene = [
    ["通勤", /通勤|上班|办公室|开会|见客户|公司|办公/], ["约会", /约会|晚餐|咖啡|聚会|看展|相亲|吃饭/],
    ["居家", /居家|在家|宅家|家里/], ["高温", /高温|炎热|出汗|暴晒|凉快|太热|海边|沙滩|度假|[3-4]\d\s*[度°]/],
    ["长走", /长走|暴走|走路|逛街|徒步|散步|步行|公园|旅行|出游|city\s*walk/i],
  ].find(([, re]) => re.test(text))?.[0];
  if (scenes.includes(scene)) { next.scene = scene; known = true; }
  if (/只用衣橱|仅用衣橱|只穿已有|只用已有|只用现有|不买新|不买衣服|零新增|不花钱|不添购/.test(text)) {
    next.ownedOnly = true; known = true;
  }
  if (/允许添购|可以添购|允许买|可以买|可以补|优先已有/.test(text)) { next.ownedOnly = false; known = true; }
  if (/便宜|省钱|省一点|省点|低价|低预算/.test(text)) { next.lowCost = true; known = true; }
  if (/取消预算|不限预算|取消上限/.test(text)) { next.ceiling = null; known = true; }
  else {
    const amounts = Array.from(text.matchAll(/(?:新增|预算|最多|上限|不超(?:过)?|不高于|控制在|¥|花费|不多于)\s*[:为]?\s*(?:不超(?:过)?|最多|在)?\s*¥?\s*(\d+)|(\d+)\s*(?:元|块|以内|以下)/g));
    if (amounts.length) {
      const amount = numberIn(amounts[0][1] || amounts[0][2], 999999, 0);
      if (amount === null || amounts.length > 1 || /\d\s*(?:元|块)?\s*[-.,~至到]\s*\d|[0-9]\s*(?:万|千|百|k|至)/i.test(text)) {
        errors.push("请给一个明确的整元新增上限，例如“新增 500 元”。");
      } else {
        next.ceiling = amount; known = true;
      }
    } else if (/预算|新增|不超|上限/.test(text) && !/低预算|零新增/.test(text)) {
      errors.push("没有识别出金额，请注明整元新增上限。");
    }
  }
  const split = new RegExp("(" + disliked.source + "|换成|换为|改成|只穿)", "g");
  const parts = text.replace(split, ",$1")
    .split(/[,;。!?]/).filter(Boolean);
  const mentioned = new Map();
  for (const part of parts) {
    let rest = part;
    const negative = disliked.test(part);
    const found = [];
    for (const [key, re] of tokens) {
      const match = rest.match(re);
      if (!match) continue;
      const before = rest.slice(Math.max(0, match.index - 7), match.index).split(/[配搭和加与、]/).at(-1);
      const color = (before + match[0]).match(colorPattern)?.[0];
      found.push({ key, color });
      rest = rest.replace(re, " ");
    }
    if (!found.length && negative) {
      const banned = colors.filter((c) => part.includes(c + "色"));
      for (const color of banned) {
        if (!next.avoid.includes(color)) next.avoid.push(color);
        known = true;
      }
      if (/不买新|不买衣服/.test(part)) continue;
      if (!banned.length) errors.push("请明确要避开的单品或颜色，例如“不要短裤”或“不要黑色”。");
    }
    for (const { key, color } of found) {
      if (mentioned.has(key) && mentioned.get(key) !== negative) {
        errors.push("同一款式既要求保留又要求避开，请确认后再试。");
      }
      mentioned.set(key, negative);
      known = true;
      if (negative) {
        next.want = next.want.filter((k) => k !== key);
        delete next.colors[key];
        if (!next.avoid.includes(key)) next.avoid.push(key);
      } else {
        next.avoid = next.avoid.filter((k) => k !== key && !matchKey(k, key));
        if (/换成|换为|改成|改穿|换双|换条/.test(part)) {
          for (const k of next.want.filter((k) => category(k) === category(key))) delete next.colors[k];
          next.want = next.want.filter((k) => category(k) !== category(key));
        }
        if (!next.want.includes(key)) next.want.push(key);
        if (color) next.colors[key] = color;
      }
    }
  }
  if (next.want.some((key) => next.avoid.includes(next.colors[key]))) errors.push("想穿和不想穿的颜色有冲突，请确认后再试。");
  if (!known && !errors.length) errors.push("还没识别出条件。可以说“通勤穿衬衫，不要短裤”或“只用衣橱”。");
  return { intent: errors.length ? base : next, error: errors[0] || "" };
}

const labelFor = (key) => ({
  shirt: "衬衫", tee: "T 恤", polo: "Polo", shorts: "短裤", trousers: "西裤", long: "长裤", jeans: "牛仔裤",
  runner: "跑鞋", trainer: "板鞋", overshirt: "工装衬衫", tote: "包", cap: "帽子",
})[key] || key + "色";
export function intentLabels(intent) {
  return [
    intent.scene, intent.ownedOnly ? "只用衣橱" : "优先已有",
    ...intent.want.map((key) => (intent.colors[key] ? intent.colors[key] + "色" : "") + labelFor(key)),
    ...intent.avoid.map((key) => "不要" + labelFor(key)),
    ...(intent.ceiling === null ? [] : ["新增 ≤ ¥" + intent.ceiling]),
    ...(intent.lowCost ? ["省钱优先"] : []),
  ];
}

export function explainFit(fit, scene) {
  const keys = fit.rows.filter(({ item }) => item).map(({ item }) => parseProduct(item.name).key);
  if (scene === "高温") {
    if (keys.includes("shorts")) return keys.includes("tee") && keys.includes("shirt") ?
      "短裤留出膝盖，衬衫可敞开，太热就少穿一层。" : "短裤配轻便上衣，坐下时检查裤脚是否紧绷。";
    return "保留长裤，优先轻薄面料，裤脚不堆在鞋面。";
  }
  if (scene === "长走") return keys.includes("runner") ?
    "跑鞋配日常袜，出门前试走一段，确认后跟不滑。" : "先试走再出门，检查前掌余量和鞋跟。";
  if (scene === "约会") return keys.includes("polo") ?
    "翻领让肩颈线条更清楚，领口解开一颗即可。" : "上衣自然放下，用利落的裤脚突出鞋型。";
  if (scene === "居家") return "先看坐下、弯腰时腰头和肩背的活动余量。";
  if (keys.includes("shorts")) return "短裤偏休闲，办公室有着装要求时换长裤。";
  if (keys.includes("shirt")) return "开领单穿更轻松，直筒裤让通勤轮廓更利落。";
  if (keys.includes("polo")) return "翻领比圆领更正式，下摆自然落在腰线下方。";
  if (keys.includes("tee")) return "素 T 搭长裤，裤脚轻触鞋面，坐下也不堆积。";
  return "上衣和下装保持清楚的腰线，出门前检查肩背余量。";
}

function inventory(state, intent) {
  const seen = new Set();
  const source = intent.ownedOnly ? [state.closet] : [state.closet, state.list, Object.values(catalog)];
  const entries = [];
  for (const [sourceId, group] of source.entries()) {
    for (const item of group) {
      const id = identity(item.name);
      if (seen.has(id)) continue;
      seen.add(id);
      const key = parseProduct(item.name).key;
      if (intent.avoid.some((excluded) => colors.includes(excluded) ? item.name.includes(excluded) : matchKey(excluded, key))) continue;
      const wants = intent.want.filter((k) => matchKey(k, key) && (!intent.colors[k] || item.name.includes(intent.colors[k])));
      entries.push({ item, id, key, wants, sourceId, extra: sourceId === 2 ? item.price : 0 });
    }
  }
  return entries;
}

// Bound each slot independently. Preserve requested kinds before considering similar
// owned items and examples, so even a 500-piece closet stays interactive.
function slotChoices(entries, key, optional, intent) {
  const choices = entries.filter((p) => p.item.category === catalog[key].category &&
    (!optional || p.key === key) && (p.sourceId < 2 || p.key === key || p.wants.length ||
      key === "runner" && p.key === "trainer" || key === "trainer" && p.key === "runner"));
  const score = (p) => 100 * p.wants.length + (p.key === key ? 20 : 0) - p.sourceId * 8 -
    Math.min(4, (p.item.count || 0) / 10) - (intent.lowCost ? p.extra / 40 : 0);
  choices.sort((a, b) => score(b) - score(a));
  const kept = [];
  for (const p of choices) {
    if (!kept.some((x) => x.key === p.key && x.sourceId === p.sourceId)) kept.push(p);
    if (kept.length === 4) break;
  }
  if (optional) kept.push(null);
  return kept;
}

export function recommend(state, intent) {
  const entries = inventory(state, intent);
  const remaining = Math.max(0, budgetPlan(state).remaining);
  const ceiling = Math.min(remaining, intent.ceiling ?? Infinity);
  const results = new Map();
  let leastExtra = Infinity;
  const missing = ["上衣", "下装", "鞋履"].filter((name) => !entries.some((p) => p.item.category === name));
  const unavailable = intent.want.filter((key) => !entries.some((p) => p.wants.includes(key)));
  for (const [index, look] of looks.entries()) {
    const slots = look.items.map((key, i) => slotChoices(entries, key, optionalSlot(key, i), intent));
    const selected = [];
    function walk(i, price, score) {
      if (i < slots.length) {
        for (const part of slots[i]) {
          if (part && selected.includes(part)) continue;
          selected.push(part);
          const aligned = part?.key === look.items[i];
          const scene = part?.key && catalog[part.key].scenes.includes(intent.scene);
          const points = part ? (aligned ? 5 : -2) + (scene ? 3 : -3) + [9, 2, -5][part.sourceId] : 0;
          walk(i + 1, price + (part?.extra || 0), score + points);
          selected.pop();
        }
        return;
      }
      if (!intent.want.every((k) => selected.some((p) => p?.wants.includes(k)))) return;
      if (selected[1] && look.items[1] === "tee" && !["shirt", "overshirt"].includes(selected[0].key)) return;
      leastExtra = Math.min(leastExtra, price);
      if (price > ceiling) return;
      const items = selected.map((p) => p?.item || null);
      const id = outfitId({ items });
      const active = selected.filter(Boolean);
      const actualScore = score * 3 / active.length + (look.scenes[0] === intent.scene ? 18 : look.scenes.includes(intent.scene) ? 14 : 0) +
        (active.every((p) => p.sourceId === 0) ? 20 : 0) - price / (intent.lowCost ? 12 : 150);
      if (results.has(id) && results.get(id).score >= actualScore) return;
      results.set(id, { index, items, score: actualScore, price });
    }
    walk(0, 0, 0);
  }
  const ranked = [...results.values()].sort((a, b) => b.score - a.score || a.price - b.price || a.index - b.index);
  const picks = [], usedLooks = new Set();
  // Prefer different silhouettes to three near-identical variations of one photo.
  for (const row of ranked) {
    if (usedLooks.has(row.index)) continue;
    usedLooks.add(row.index);
    picks.push(compose(state, { index: row.index, changes: row.items, ownedOnly: intent.ownedOnly }));
    if (picks.length === 3) break;
  }
  let reason = "";
  if (!picks.length) {
    if (missing.length) reason = "缺少可用的" + missing.join("、") + "。可以先录入已有衣物。";
    else if (unavailable.length) reason = "没有符合条件的" + unavailable.map((k) => (intent.colors[k] ? intent.colors[k] + "色" : "") + labelFor(k)).join("、") + "。";
    else if (Number.isFinite(leastExtra)) reason = `按当前选品，至少还要新增 ¥${leastExtra}，超出可用上限 ¥${leastExtra - ceiling}。`;
    else reason = "暂时拼不出满足全部条件的组合，请调整指定款式。";
  }
  return { picks, reason };
}
