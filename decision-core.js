export const storageKey = "clean-tech-summer-agent-state-v3";
export const legacyStorageKey = "clean-tech-summer-agent-state-v2";

export const sampleInputs = {
  shoe: {
    text: "ASICS GEL-1130 灰银复古跑鞋，通勤长走，预算 300-600 元",
    scenario: "通勤",
    comfort: "舒适优先",
    budget: "300 - 600 元",
  },
  shirt: {
    text: "浅蓝开领短袖衬衫，垂感面料，想搭炭灰百慕大和灰银跑鞋",
    scenario: "高温",
    comfort: "平衡",
    budget: "300 - 600 元",
  },
  polo: {
    text: "黑色针织 Polo，晚上约会穿，想搭深蓝宽直牛仔裤",
    scenario: "约会",
    comfort: "颜值优先",
    budget: "600 - 900 元",
  },
  avoid: {
    text: "oversized logo blazer thick sole statement item，厚底彩色，大 logo",
    scenario: "通勤",
    comfort: "颜值优先",
    budget: "900 元以上",
  },
};

export const shoppingCatalog = {
  "浅蓝开领衬衫": { name: "浅蓝开领衬衫", meta: "通勤 / 高温 / 复用率 92%", priority: "高", estimate: 360 },
  "灰银复古跑鞋": { name: "灰银复古跑鞋", meta: "通勤 / 长走 / 复用率 88%", priority: "高", estimate: 560 },
  "深灰西裤": { name: "深灰西裤", meta: "通勤 / 约会 / 复用率 85%", priority: "中", estimate: 420 },
  "黑色针织 Polo": { name: "黑色针织 Polo", meta: "通勤 / 约会 / 复用率 83%", priority: "中", estimate: 220 },
  "炭灰百慕大短裤": { name: "炭灰百慕大短裤", meta: "高温 / 通勤 / 复用率 86%", priority: "高", estimate: 280 },
  "白灰复古跑鞋": { name: "白灰复古跑鞋", meta: "高温 / 长走 / 轻量鞋履", priority: "高", estimate: 520 },
  "中筒袜": { name: "中筒袜", meta: "高温 / 鞋履过渡 / 小预算", priority: "中", estimate: 70 },
  "深蓝宽直牛仔": { name: "深蓝宽直牛仔", meta: "约会 / 通勤 / 稳定下装", priority: "高", estimate: 360 },
  "黑灰复古跑鞋": { name: "黑灰复古跑鞋", meta: "约会 / 长走 / 夜晚更稳", priority: "中", estimate: 540 },
  "银色素戒": { name: "银色素戒", meta: "约会 / 配饰 / 低噪音", priority: "中", estimate: 120 },
  "替代基础款": { name: "替代基础款", meta: "先看低饱和、低 logo、线条干净款", priority: "看替代", estimate: 0 },
  "待补充信息单品": { name: "待补充信息单品", meta: "补充颜色 / 版型 / 价格后再判断", priority: "暂缓", estimate: 0 },
};

export const baselineList = ["浅蓝开领衬衫", "灰银复古跑鞋", "深灰西裤", "黑色针织 Polo"];

export const profiles = {
  shoe: {
    test: /(asics|gel|new balance|2002r|1906r|990|hoka|brooks|灰银|白灰|黑灰|复古跑鞋|跑鞋|缓震)/i,
    productName: "ASICS GEL-1130",
    productMeta: "灰银 / 复古跑鞋",
    productTag: "跑鞋",
    verdict: "买",
    tone: "buy",
    summary: "高度匹配你的风格与需求，建议入手。",
    scores: { style: 88, reuse: 85, comfort: 92, priority: 86 },
    reasons: [
      "银白色系干净百搭，适配通勤和长走场景。",
      "缓震跑鞋能保留舒适度，同时不会破坏 Clean Tech Summer 主线。",
      "可搭白 T、浅蓝开领衬衫、炭灰西裤和西装短裤。",
    ],
    listItem: "灰银复古跑鞋",
    meta: "通勤 / 长走 / 复用率 88%",
    estimate: 560,
    category: "跑鞋",
    styleSignal: "灰银 / 低噪音",
    riskSignal: "无明显风险",
    nextSignal: "加入高优先级清单",
    rules: ["银白低饱和", "通勤长走", "高复用鞋履"],
    nextStep: "加入高优先级清单，优先比价 300 - 600 元区间。",
    alternative: "New Balance 2002R 灰、ASICS GEL-NYC 白灰。",
    gapNote: "鞋履缺口会被明显补齐，可连接白 T、浅蓝衬衫和炭灰裤。",
    gaps: { tops: 82, bottoms: 74, shoes: 78, accessories: 56 },
  },
  shirt: {
    test: /(浅蓝|开领|衬衫|亚麻|垂感|短袖衬衫)/i,
    productName: "浅蓝开领衬衫",
    productMeta: "浅蓝 / 垂感短袖",
    productTag: "上衣",
    verdict: "买",
    tone: "buy",
    summary: "这是衣橱第一优先级单品，建议入手。",
    scores: { style: 94, reuse: 92, comfort: 82, priority: 95 },
    reasons: [
      "浅蓝和开领结构能把普通夏装拉到轻熟状态。",
      "可以连接白 T、炭灰短裤、深蓝牛仔和灰银跑鞋。",
      "比普通 T 更有造型，但不显行政商务。",
    ],
    listItem: "浅蓝开领衬衫",
    meta: "通勤 / 高温 / 复用率 92%",
    estimate: 360,
    category: "上衣",
    styleSignal: "浅蓝 / 轻熟",
    riskSignal: "材质需看垂感",
    nextSignal: "本季第一优先级",
    rules: ["浅蓝开领", "高温友好", "连接白 T 和灰裤"],
    nextStep: "优先看垂感、领型和袖长，避免过薄透或过商务的衬衫。",
    alternative: "浅蓝古巴领、浅灰开领短袖、低饱和蓝白条纹。",
    gapNote: "上衣层次被补齐，能把已有白 T 和下装带到轻熟状态。",
    gaps: { tops: 92, bottoms: 74, shoes: 68, accessories: 56 },
  },
  polo: {
    test: /(polo|针织|黑色上衣|藏青)/i,
    productName: "黑色针织 Polo",
    productMeta: "黑色 / 轻熟上衣",
    productTag: "上衣",
    verdict: "买",
    tone: "buy",
    summary: "适合晚上和约会场景，可以作为第二波补充。",
    scores: { style: 86, reuse: 80, comfort: 78, priority: 76 },
    reasons: [
      "黑色针织 Polo 能建立夜晚低油感，不靠粗链或紧身裤。",
      "配深蓝宽直牛仔和黑灰跑鞋更稳定。",
      "优先级略低于浅蓝衬衫和主力跑鞋。",
    ],
    listItem: "黑色针织 Polo",
    meta: "约会 / 通勤 / 复用率 80%",
    estimate: 220,
    category: "上衣",
    styleSignal: "黑色 / 夜晚轻熟",
    riskSignal: "注意不要太紧身",
    nextSignal: "第二波补充",
    rules: ["低油感黑色", "约会场景", "不靠重配饰"],
    nextStep: "等浅蓝衬衫和主力跑鞋确定后再买，版型选宽松但不塌。",
    alternative: "藏青针织 Polo、黑色开领短袖、深灰细纹短袖。",
    gapNote: "约会场景更完整，但通勤高温优先级仍低于浅蓝开领衬衫。",
    gaps: { tops: 88, bottoms: 78, shoes: 68, accessories: 60 },
  },
  avoid: {
    test: /(卡其|大logo|大 logo|logo|oversized|statement|花|荧光|厚底彩色|thick sole|紧身|粗链|硬底|乐福|软肩|blazer|工装大口袋)/i,
    productName: "高风险单品",
    productMeta: "偏离主线 / 低复用",
    productTag: "避坑",
    verdict: "暂缓",
    tone: "hold",
    summary: "这个单品有明显跑偏风险，建议先暂缓。",
    scores: { style: 42, reuse: 38, comfort: 48, priority: 30 },
    reasons: [
      "颜色、结构或视觉噪音可能偏离干净科技通勤主线。",
      "第一轮购物应优先买高复用基础件，不急着买风格负担重的单品。",
      "如果已经很喜欢，可以先找同类低饱和、低 logo、线条更干净的替代款。",
    ],
    listItem: "替代基础款",
    meta: "先看替代 / 复用率更高",
    estimate: 0,
    category: "风险单品",
    styleSignal: "高噪音 / 偏离主线",
    riskSignal: "大 logo 或厚重结构",
    nextSignal: "先找替代",
    rules: ["大 logo 风险", "厚底压比例", "低复用"],
    nextStep: "不要立刻下单，先找同色低饱和、无 logo、线条更干净的版本。",
    alternative: "炭灰西裤、低饱和跑鞋、浅蓝开领衬衫。",
    gapNote: "不建议用它补衣橱缺口，先把基础上衣和主力鞋履补齐。",
    gaps: { tops: 72, bottoms: 70, shoes: 62, accessories: 52 },
  },
  default: {
    productName: "待判断单品",
    productMeta: "信息不足 / 需要补充描述",
    productTag: "待判定",
    verdict: "暂缓",
    tone: "hold",
    summary: "信息还不够完整，建议先补充颜色、版型、材质和价格。",
    scores: { style: 60, reuse: 55, comfort: 58, priority: 50 },
    reasons: [
      "缺少颜色、版型或材质信息，Agent 无法稳定判断复用率。",
      "如果它能搭白 T、炭灰裤和灰银跑鞋，才值得进入候选。",
      "先不要因为折扣下单，补充商品描述后再判断。",
    ],
    listItem: "待补充信息单品",
    meta: "补充颜色 / 版型 / 价格",
    estimate: 0,
    category: "待判定",
    styleSignal: "信息不足",
    riskSignal: "缺少颜色/版型/材质",
    nextSignal: "补充商品信息",
    rules: ["缺少颜色", "缺少版型", "缺少价格"],
    nextStep: "补充颜色、版型、材质、价格和想搭配的已有单品后再判断。",
    alternative: "先看本季高优先级清单，不因为折扣临时加购。",
    gapNote: "信息不足，暂不纳入缺口分析。",
    gaps: { tops: 82, bottoms: 74, shoes: 68, accessories: 56 },
  },
};

export const profileContext = {
  shoe: { confidence: 92, scenarios: ["通勤", "长走", "高温"], feedback: "已识别品牌、鞋型、颜色与使用场景。" },
  shirt: { confidence: 90, scenarios: ["通勤", "高温", "约会"], feedback: "已识别颜色、领型、品类与搭配线索。" },
  polo: { confidence: 86, scenarios: ["约会", "通勤"], feedback: "已识别颜色、材质方向与使用场景。" },
  avoid: { confidence: 95, scenarios: [], feedback: "已命中大 logo、厚底或高噪音等避坑信号。" },
  default: { confidence: 48, scenarios: [], feedback: "信息不足，请补充颜色、版型、材质、价格或商品标题。" },
};

const budgetCeilings = {
  "300 - 600 元": 600,
  "600 - 900 元": 900,
  "900 元以上": Number.POSITIVE_INFINITY,
};

const clampScore = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
const cleanText = (value, maxLength = 180) => typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export const createInitialState = () => ({
  scenario: "通勤",
  comfort: "舒适优先",
  inputMode: "note",
  budgetLimit: 2400,
  formulaIndex: 0,
  shoppingItems: baselineList.map((name) => ({ ...shoppingCatalog[name] })),
  closetItems: [],
  decisionHistory: [],
  lastProfileKey: "shoe",
  agentProfile: null,
  agentConfidence: null,
  agentSource: "local",
  agentLoading: false,
});

export const resolveProfile = (input) => {
  let text = cleanText(input, 2_000);
  if (!text) return ["default", profiles.default];
  try {
    const url = new URL(text);
    text = decodeURIComponent(`${url.hostname} ${url.pathname} ${url.search}`).replace(/[-_/+.=%]+/g, " ");
  } catch {
    // Plain descriptions are evaluated directly.
  }
  const priority = ["avoid", "shirt", "polo", "shoe"];
  const key = priority.find((profileKey) => profiles[profileKey].test?.test(text)) || "default";
  return [key, profiles[key]];
};

export const getAdjustedScores = (profileKey, profile, context) => {
  const scores = { ...profile.scores };
  const profileInfo = profileContext[profileKey] || profileContext.default;
  const sceneMatches = profileInfo.scenarios.includes(context.scenario);
  if (profileKey !== "avoid" && profileKey !== "default") {
    scores.priority += sceneMatches ? 3 : -8;
    scores.reuse += sceneMatches ? 2 : -4;
  }
  if (context.comfort === "舒适优先") scores.comfort += profileKey === "shoe" ? 3 : profileKey === "polo" ? -4 : 1;
  if (context.comfort === "颜值优先") {
    scores.style += profileKey === "polo" || profileKey === "shirt" ? 3 : 1;
    scores.comfort -= 2;
  }
  const productBudget = budgetCeilings[context.budget] || Number.POSITIVE_INFINITY;
  if (profile.estimate > productBudget) scores.priority -= 12;
  return Object.fromEntries(Object.entries(scores).map(([key, value]) => [key, clampScore(value)]));
};

export const getConfidence = (profileKey, scenario) => {
  const context = profileContext[profileKey] || profileContext.default;
  const scenePenalty = context.scenarios.length && !context.scenarios.includes(scenario) ? 6 : 0;
  return clampScore(context.confidence - scenePenalty);
};

export const createShoppingListForScenario = (scenario) => {
  const order = scenario === "约会"
    ? ["黑色针织 Polo", "深蓝宽直牛仔", "黑灰复古跑鞋", "银色素戒"]
    : scenario === "高温"
      ? ["浅蓝开领衬衫", "炭灰百慕大短裤", "白灰复古跑鞋", "中筒袜"]
      : baselineList;
  return order.map((name) => ({ ...shoppingCatalog[name] }));
};

export const sanitizeShoppingItems = (value) => {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).flatMap((item) => {
    const name = cleanText(item?.name, 80);
    const meta = cleanText(item?.meta, 120);
    if (!name || !meta) return [];
    return [{ name, meta, priority: cleanText(item.priority, 20) || "中", estimate: Math.max(0, Math.min(20_000, Number(item.estimate) || 0)) }];
  });
};

export const calculateBudgetPlan = (items, budgetLimit) => {
  const safeItems = sanitizeShoppingItems(items);
  const limit = Math.max(300, Math.min(20_000, Number(budgetLimit) || 2400));
  const total = safeItems.reduce((sum, item) => sum + item.estimate, 0);
  const highCount = safeItems.filter((item) => item.priority === "高").length;
  return {
    total,
    limit,
    highCount,
    topNames: safeItems.slice(0, 2).map((item) => item.name),
    isOverBudget: total > limit,
    remaining: Math.max(0, limit - total),
    overage: Math.max(0, total - limit),
  };
};

const categoryGapKey = (category) => {
  if (/上衣|衬衫|polo/i.test(category)) return "tops";
  if (/下装|裤/i.test(category)) return "bottoms";
  if (/鞋|跑鞋/i.test(category)) return "shoes";
  if (/配饰|戒|帽|袜|包/i.test(category)) return "accessories";
  return "";
};

export const createClosetItem = (profile) => {
  const name = cleanText(profile?.productName, 80);
  const category = cleanText(profile?.category || profile?.productTag, 40);
  if (!name || name === "待判断单品" || /风险|待判定/.test(category)) return null;
  return { name, category: category || "单品", meta: cleanText(profile.productMeta, 100) || "已记录单品" };
};

export const sanitizeClosetItems = (value) => {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.slice(0, 24).flatMap((item) => {
    const name = cleanText(item?.name, 80);
    if (!name || seen.has(name)) return [];
    seen.add(name);
    return [{ name, category: cleanText(item.category, 40) || "单品", meta: cleanText(item.meta, 100) || "已记录单品" }];
  });
};

export const calculateClosetGaps = (profile, closetItems) => {
  const gaps = { ...(profile?.gaps || profiles.default.gaps) };
  for (const item of sanitizeClosetItems(closetItems)) {
    const key = categoryGapKey(item.category);
    if (key) gaps[key] = Math.min(100, Number(gaps[key] || 0) + 4);
  }
  return gaps;
};

export const createDecisionRecord = ({ profile, input, inputMode, scenario, comfort, budget, source, confidence, now = Date.now() }) => ({
  id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
  createdAt: now,
  input: cleanText(input, 2_000),
  inputMode: inputMode === "link" ? "link" : "note",
  scenario: cleanText(scenario, 20) || "通勤",
  comfort: cleanText(comfort, 20) || "舒适优先",
  budget: cleanText(budget, 30) || "300 - 600 元",
  source: source === "ark" ? "ark" : "local",
  confidence: clampScore(confidence),
  profile: JSON.parse(JSON.stringify(profile)),
});

export const sanitizeDecisionHistory = (value) => {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 6).flatMap((record) => {
    if (!record?.profile || !cleanText(record.profile.productName, 80)) return [];
    return [{
      id: cleanText(record.id, 80) || String(record.createdAt || Date.now()),
      createdAt: Number(record.createdAt) || Date.now(),
      input: cleanText(record.input, 2_000),
      inputMode: record.inputMode === "link" ? "link" : "note",
      scenario: cleanText(record.scenario, 20) || "通勤",
      comfort: cleanText(record.comfort, 20) || "舒适优先",
      budget: cleanText(record.budget, 30) || "300 - 600 元",
      source: record.source === "ark" ? "ark" : "local",
      confidence: clampScore(record.confidence),
      profile: record.profile,
    }];
  });
};

export const pushDecisionHistory = (history, record) => {
  const existing = sanitizeDecisionHistory(history).filter((item) => item.profile.productName !== record.profile.productName);
  return [record, ...existing].slice(0, 6);
};

export const buildDecisionText = ({ profile, confidence, scenario, comfort, shoppingItems, budgetLimit }) => {
  const plan = calculateBudgetPlan(shoppingItems, budgetLimit);
  const topItems = sanitizeShoppingItems(shoppingItems)
    .slice(0, 4)
    .map((item, index) => `${index + 1}. ${item.name} - ${item.priority}`)
    .join("\n");
  const reasons = (profile.reasons || []).map((reason) => reason.replace(/[。；]+$/u, "")).join("；");
  return [
    "Clean Tech Summer 决策摘要",
    `单品：${profile.productName}（${profile.productMeta}）`,
    `结论：${profile.verdict}`,
    `置信度：${confidence}%`,
    `场景：${scenario} / ${comfort}`,
    `预算：${plan.total.toLocaleString("zh-CN")} / ${plan.limit.toLocaleString("zh-CN")} 元`,
    `理由：${reasons}`,
    `下一步：${profile.nextStep}`,
    `替代：${profile.alternative}`,
    "购物队列：",
    topItems,
  ].join("\n");
};
