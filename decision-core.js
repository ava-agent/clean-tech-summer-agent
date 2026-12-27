import { catalog, categories, essentials, preferences, scenes } from "./catalog.js";

export const limits = { item: 99999, budget: 999999, wears: 999, count: 500 };
export const numberIn = (value, max, min = 1) => {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (!/^\d{1,8}$/.test(String(value))) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
};
export const clean = (text, max = 120) => typeof text === "string"
  ? text.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max)
  : "";

// Only keep a visible product title or readable slug. Do not store or fetch the link.
const linkText = (raw) => {
  try {
    const url = new URL(raw.startsWith("www.") ? "https://" + raw : raw);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    for (const key of ["title", "itemName", "productName", "name", "q"]) {
      const title = url.searchParams.get(key);
      if (title && !/[:/?#@&=\\%]/.test(title) && /\p{L}/u.test(title)) return clean(title);
    }
    const slug = decodeURIComponent(url.pathname.split("/").filter(Boolean).at(-1) || "")
      .replace(/\.(?:s?html?|php|aspx?)$/i, "").replace(/[-_+]/g, " ");
    return /[:/?#@&=\\%]/.test(slug) || !matchKind(slug) ? "" : clean(slug);
  } catch {
    return "";
  }
};

export function productText(input, mode = "note") {
  const text = clean(input, 2048);
  if (mode === "link") return linkText(text);
  return clean(text
    .replace(/(?:https?:\/\/|www\.)[^\s，。]+/gi, linkText)
    .replace(/\S*(?:[?&#=]|:\/\/|@)\S*/g, "")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, ""));
}

const patterns = [
  ["polo", /polo|翻领[短款袖t]/i],
  ["overshirt", /(?:工装|橄榄绿|军绿).*?衬[衫衣]|overshirt/i],
  ["tee", /t[ -]?(?:恤|shirt)|短袖\s*t|[灰白黑]色?\s*t\b|素\s*t\b|圆领短袖|\btee\b/i],
  ["shirt", /衬[衫衣]|古巴领|开领|(?:camp |linen )?shirt\b/i],
  ["shorts", /(?:牛仔)?(?:百慕大|短裤|五分裤)|bermuda|(?:denim )?shorts/i],
  ["jeans", /牛仔(?:裤|直筒|宽直)?|jeans|denim/i],
  ["trousers", /西裤|长裤|直筒裤|休闲裤|阔腿裤|宽裤|裤子|trousers|pants/i],
  ["trainer", /板鞋|小白鞋|帆布鞋|低帮鞋|trainer/i],
  ["runner", /跑鞋|运动鞋|老爹鞋|跑步鞋|sneaker|running shoe|asics|gel[ -]?(?:nyc|\d+)|new balance|nb\s?\d{3,4}|2002r|1906r|hoka|brooks/i],
  ["tote", /托特|帆布包|通勤包|\btote\b/i],
  ["cap", /棒球帽|遮阳帽|帽子|\bcap\b/i],
];
const extras = [
  ["配饰", /包|袜|手表|腰带|皮带|戒指|素戒|链|墨镜|围巾/],
  ["鞋履", /鞋|靴|乐福|loafer/i],
  ["上衣", /外套|夹克|上衣|马甲|背心|卫衣|blazer|jacket|西装(?!裤)|毛衣|防晒衣|针织衫|短袖/i],
  ["下装", /裙|裤/],
];
function matchKind(text) {
  let key;
  let start = Infinity;
  for (const [kind, pattern] of patterns) {
    const pos = text.search(pattern);
    if (pos >= 0 && pos < start) {
      key = kind;
      start = pos;
    }
  }
  return key;
}

const pricePattern = /(?:[¥￥]|(?:实付|到手价?|价格|售价|现价|标价)[: ]*)\s*(\d{1,6})(?![.\d])(?:\s*[元块])?|(?<![\d.])(\d{1,6})\s*(?:元|块)/g;
function parsePrice(text) {
  if (/预算|以内|以下|以上|起步|大约|\d\s*[-~至,.]\s*\d/.test(text.replace(/gel[ -]?\d+/gi, ""))) return null;
  const prices = [...text.matchAll(pricePattern)];
  return prices.length === 1 ? numberIn(prices[0][1] || prices[0][2], limits.item) : null;
}

const riskRules = [
  ["大标识", /大\s*(?:logo|标识|标志|印花)|满版印花|夸张图案|oversized\s+logo/i],
  ["强撞色", /荧光|高饱和|厚底彩色|强撞色|花哨|霓虹/],
  ["厚重结构", /超厚底|厚重|厚底彩色|工装大口袋|thick sole/i],
  ["活动受限", /紧身|硬底|磨脚|夹脚|闷热|不透气/],
];
export function risks(text) {
  const signals = text.replace(/(?:没有|避免|不要|不带|无|不|非|no\s+)\s*(?:大\s*(?:logo|标识|标志|印花)|荧光|高饱和|厚底彩色|强撞色|满版印花|厚重|超厚底|紧身|硬底|磨脚|夹脚|闷热|花哨|霓虹)/gi, "");
  return riskRules.filter(([, pattern]) => pattern.test(signals)).map(([name]) => name);
}

export function parseProduct(raw, mode = "note") {
  const text = productText(raw, mode);
  const subject = clean(text.split(/(?:想|打算|用来|可以|适合)搭|(?<!百)搭(?:配|一|[上件])|配[一上]|[+|]/)[0]);
  const name = clean(subject.split(/[,。;!]/)[0].replace(pricePattern, "")
    .replace(/^(?:想买|看看|这件|这款|这双|一件|一条|一双)\s*/, "").replace(/[:，、 ]+$/, ""), 80);
  const key = matchKind(name);
  const exact = Object.keys(catalog).find((k) => clean(catalog[k].name) === name);
  const category = catalog[exact || key]?.category || extras.find(([, re]) => re.test(name))?.[0];
  return { name, text, key: exact || key, exact, category, price: parsePrice(subject), risks: risks(subject) };
}

export function identity(name) {
  const value = clean(name, 80).toLowerCase().replace(/[\s\p{P}]+/gu, "");
  const model = value.match(/(?:asics)?(gel(?:1130|nyc))|(?:newbalance|nb)?(1906r|2002r)/);
  return model ? model[1] || model[2] : value.replace(/色|短袖(?=衬衫)|宽直(?=牛仔)/g, "");
}

export function budgetPlan(state) {
  const sum = (items) => items.reduce((total, item) => total + (item.price || 0), 0);
  const pending = sum(state.list);
  const spent = sum(state.closet.filter((item) => item.purchased));
  return { pending, spent, total: spent + pending, remaining: state.budget - spent - pending };
}

export function findItem(items, name) {
  const id = identity(name);
  return items.find((item) => identity(item.name) === id);
}

export function priorItem(items, key) {
  return items.find((item) => item.category === catalog[key].category && parseProduct(item.name).key === key);
}

// Cover an existing outfit slot first. A different model is a substitute, not the same purchase.
export function scenarioPlan(state, scene, keys = essentials[scene]) {
  let available = budgetPlan(state).remaining;
  return keys.map((key) => {
    const owned = priorItem(state.closet, key);
    const pending = priorItem(state.list, key);
    const item = owned || pending || catalog[key];
    const status = owned ? "衣橱已有" : pending ? "已在清单" : item.price > available ? "超出预算" : "可补充";
    if (status === "可补充") available -= item.price;
    return { key, item, status };
  });
}

const bound = (n) => Math.max(0, Math.min(100, Math.round(n)));
export const unitCost = (price, wears) => price && wears ? (price / wears).toFixed(2) : null;

export function evaluate(draft, state) {
  const product = parseProduct(draft.input, draft.mode);
  const { name, category, key, exact, risks: warnings } = product;
  const ref = catalog[key];
  const scene = scenes.includes(draft.scene) ? draft.scene : scenes[0];
  const preference = preferences.includes(draft.preference) ? draft.preference : preferences[0];
  const price = draft.price == null ? product.price : numberIn(draft.price, limits.item);
  const wears = numberIn(draft.wears, limits.wears);
  const owned = findItem(state.closet, name);
  const pending = findItem(state.list, name);
  const similar = key && priorItem(state.closet, key);
  const alternativeInList = !owned && !pending && key ? priorItem(state.list, key) : null;
  const { remaining } = budgetPlan(state);
  const after = remaining + (pending?.price || 0) - (owned ? 0 : (price || 0));
  const matches = ref?.scenes.includes(scene) ?? false;
  const cpw = unitCost(price, wears);
  const issues = [];
  if (!name || !category) issues.push(draft.mode === "link" ? "链接里没有可识别的款名，请改填商品标题。" : "补充具体品类，例如短袖衬衫或直筒裤。");
  if (!price) issues.push("请输入 1 至 99,999 元的整数价格。");
  if (!wears) issues.push("预计穿着次数应在 1 至 999 次之间。");
  const ready = !issues.length;
  const item = { name, category, price, wears };
  const muted = /灰|白|黑|蓝|银|深绿|橄榄|米色|素色|低饱和|navy|blue|black|white|grey|gray/i.test(name);
  const comfortable = /轻薄|棉|垂感|透气|亚麻|网面|直筒|宽松|缓震/.test(product.text);
  const scores = {
    style: bound((ref ? 75 : 50) + (muted ? 18 : 0) - warnings.length * 26),
    scene: bound((matches ? 86 : ref ? 52 : 45) + (comfortable ? 6 : 0) - (warnings.includes("活动受限") ? 30 : 0)),
    reuse: bound(Math.min(60, (wears || 0) * 2) + (ref?.scenes.length || 0) * 10 - (similar ? 20 : 0)),
    budget: bound(after < 0 || !price || remaining <= 0 && !pending && !owned ? 0 : 100 - 100 * (price || 0) / Math.max(1, remaining + (pending?.price || 0) + (owned ? (price || 0) : 0))),
  };
  const weights = preference === "舒适优先" ? [2, 4, 2, 2] : preference === "颜值优先" ? [4, 2, 2, 2] : [3, 3, 2, 2];
  const score = bound(Object.values(scores).reduce((sum, n, i) => sum + n * weights[i], 0) / 10);
  let status = "buy", verdict = "建议入手", reason = ref?.detail || "";
  if (!ready) {
    status = "incomplete"; verdict = "信息待补充"; reason = issues[0];
  } else if (owned) {
    status = "owned"; verdict = "衣橱已有"; reason = `你已有「${owned.name}」，先试试新搭配，省下这笔钱。`;
  } else if (after < 0) {
    status = "over"; verdict = "暂缓购买"; reason = `按这个价格，本季将超出预算 ¥${(-after).toLocaleString("zh-CN")}。先调整清单或等降价。`;
  } else if (warnings.length) {
    status = "risk"; verdict = "建议暂缓"; reason = `留意${warnings.join("、")}。这和轻盈、低饱和的夏季方向有冲突。`;
  } else if (!ref || !matches || similar || alternativeInList || score < 70 || wears < 10 || Number(cpw) > 50) {
    status = "compare"; verdict = "再比较一下";
    if (similar) reason = `衣橱里有相近的「${similar.name}」。先确认新款能否补上不同场合。`;
    else if (alternativeInList) reason = `清单里已有「${alternativeInList.name}」。两件用途相近，建议比价后留一件。`;
    else if (!ref) reason = "这类单品还没有专门的版型建议，先确认能和至少两件常穿单品搭配。";
    else if (!matches) reason = `这类款式更适合${ref.scenes.slice(0, 2).join("、")}。先看它是否满足${scene}的实际需要。`;
    else if (wears < 10 || Number(cpw) > 50) reason = `按预计穿着计算，每次约 ¥${cpw}。先找出两个会常穿的场合。`;
    else reason = "整体适配度一般，先检查配色、版型和预算占用。";
  } else if (!exact) {
    reason = `按${ref.category}款式参考，适合${scene}。${ref.check}`;
  }
  return {
    item, product, scene, preference, cpw, after, ready, issues, status, verdict, reason,
    scores, score, owned, pending, similar, alternativeInList, matches, ref, warnings,
    check: ref?.check || "试穿后再决定，先检查活动余量和面料。",
    alternative: similar && !owned ? `先穿已有的${similar.name}。` : ref?.alternative || "先从衣橱中选一件同类基础款。",
  };
}

export function compareCandidate(result, state) {
  const previous = result.pending || result.alternativeInList;
  if (!result.ready || !previous || result.owned || !state.list.includes(previous)) return null;
  const { item, pending } = result;
  if (pending && previous.price === item.price && previous.wears === item.wears) return null;
  const delta = item.price - previous.price;
  const remaining = budgetPlan(state).remaining;
  return { previous, delta, remaining, replaced: remaining - delta, combined: remaining - item.price };
}

export function outfitFor(result, state) {
  const { scene, item } = result;
  const selected = essentials[scene].filter((key) => catalog[key].category !== item.category);
  const rows = [];
  for (const category of categories.slice(0, 3)) {
    if (category === item.category) continue;
    const key = selected.find((key) => catalog[key].category === category);
    const owned = (key && priorItem(state.closet, key)) || state.closet.find((entry) => entry.category === category);
    const pending = key && priorItem(state.list, key);
    const match = owned || pending || catalog[key];
    if (match) rows.push({ item: match, status: owned ? "衣橱已有" : pending ? "已在清单" : "搭配参考" });
  }
  return rows;
}

export function summary(result, state, advice, fit) {
  const { item, verdict, reason, scene, preference, cpw, alternative, check } = result;
  const { spent, pending } = budgetPlan(state);
  return [
    "Clean Tech Summer | 单品决策",
    `${item.name} · ¥${item.price} · ${scene} · ${preference}`,
    `${verdict}：${reason}`,
    `预计穿 ${item.wears} 次，约 ¥${cpw} / 次`,
    `本季预算 ¥${state.budget}，已买 ¥${spent}，清单 ¥${pending}`,
    `搭配：${(fit?.rows || outfitFor(result, state)).map(({ item }) => item.name).join(" + ")}`,
    ...(fit && fit.cost !== null ? [`整套还需 ¥${fit.cost}（清单待付 ¥${fit.pending}，新增 ¥${fit.extra}）`] : []),
    `试穿：${check}`, `替代：${alternative}`,
    ...(advice ? [`AI 搭配建议：${advice.outfit}`, `${advice.tipSource === "guide" ? "本地" : "AI"} 试穿提醒：${advice.tip}`] : []),
  ].join("\n");
}
