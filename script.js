import {
  baselineList,
  buildDecisionText as buildDecisionTextCore,
  calculateBudgetPlan,
  calculateClosetGaps,
  createClosetItem,
  createDecisionRecord,
  createInitialState,
  createShoppingListForScenario,
  getAdjustedScores as adjustProfileScores,
  getConfidence as getProfileConfidence,
  legacyStorageKey,
  profileContext,
  profiles,
  pushDecisionHistory,
  resolveProfile,
  sampleInputs,
  sanitizeClosetItems,
  sanitizeDecisionHistory,
  sanitizeShoppingItems,
  shoppingCatalog,
  storageKey,
} from "./decision-core.js";

const state = createInitialState();

const query = (selector) => document.querySelector(selector);
const queryAll = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const getSelected = (group) => {
  const selected = query(`[data-choice-group="${group}"] .is-selected`);
  return selected?.dataset.value || "";
};

const setSelected = (groupName, value) => {
  const group = query(`[data-choice-group="${groupName}"]`);
  if (!group) return;
  queryAll("button", group).forEach((button) => {
    const isSelected = button.dataset.value === value;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
};

const copyText = async (text) => {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return "已复制";
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.append(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
  return "已选中";
};

const getAdjustedScores = (profileKey, profile) => {
  return adjustProfileScores(profileKey, profile, {
    scenario: state.scenario,
    comfort: state.comfort,
    budget: query("[data-budget]")?.value,
  });
};

const getConfidence = (profileKey) => getProfileConfidence(profileKey, state.scenario);

const setVerdictTone = (tone) => {
  const verdict = query("[data-verdict]");
  verdict.classList.remove("verdict--buy", "verdict--hold", "verdict--skip");
  verdict.classList.add(`verdict--${tone}`);
};

const setScores = (scores) => {
  Object.entries(scores).forEach(([key, value]) => {
    const meter = query(`[data-score="${key}"]`);
    const label = query(`[data-score-label="${key}"]`);
    if (meter) meter.value = value;
    if (label) label.textContent = value;
  });
};

const renderReasons = (reasons) => {
  const list = query("[data-reasons]");
  list.replaceChildren(
    ...reasons.map((reason) => {
      const item = document.createElement("li");
      item.textContent = reason;
      return item;
    })
  );
};

const renderRuleChips = (rules) => {
  const container = query("[data-rule-chips]");
  container.replaceChildren(
    ...rules.map((rule) => {
      const chip = document.createElement("span");
      chip.textContent = rule;
      return chip;
    })
  );
};

const renderSignals = (profile) => {
  const values = {
    category: profile.category,
    style: profile.styleSignal,
    risk: profile.riskSignal,
    next: profile.nextSignal,
  };
  Object.entries(values).forEach(([key, value]) => {
    const node = query(`[data-signal="${key}"]`);
    if (node) node.textContent = value;
  });
};

const renderDecisionMeta = (profileKey, confidenceOverride = null, feedbackOverride = "") => {
  const confidence = confidenceOverride ?? getConfidence(profileKey);
  const meter = query("[data-confidence-meter]");
  const label = query("[data-confidence]");
  const feedback = query("[data-input-feedback]");
  const context = profileContext[profileKey] || profileContext.default;
  if (meter) meter.value = confidence;
  if (label) label.textContent = `${confidence}%`;
  if (feedback) {
    feedback.textContent = feedbackOverride || (state.inputMode === "link" && profileKey === "default"
      ? "链接中未识别到商品信息，请补充商品标题、颜色、版型或材质。"
      : context.feedback);
    feedback.classList.toggle("is-warning", profileKey === "default");
  }
};

const updateProductImage = (profile) => {
  const image = query(".product-preview img");
  const lower = `${profile.productName} ${profile.productMeta}`.toLowerCase();
  const imageKey = profile.imageKey || (/衬衫|polo|上衣/.test(lower)
    ? "tops"
    : /裤|下装/.test(lower)
      ? "bottoms"
      : /配饰|戒|包|帽|袜/.test(lower)
        ? "accessories"
        : /避坑|风险/.test(lower)
          ? "avoid"
          : "shoes");
  if (imageKey === "tops") {
    image.src = "assets/optimized/tops-buy-types-720.jpg";
    image.width = 720;
    image.height = 538;
    image.alt = "上衣类型参考";
  } else if (imageKey === "bottoms") {
    image.src = "assets/optimized/bottoms-buy-types-720.jpg";
    image.width = 720;
    image.height = 538;
    image.alt = "下装类型参考";
  } else if (imageKey === "accessories") {
    image.src = "assets/optimized/accessories-buy-types-720.jpg";
    image.width = 720;
    image.height = 538;
    image.alt = "配饰类型参考";
  } else if (imageKey === "avoid") {
    image.src = "assets/optimized/avoid-types-720.jpg";
    image.width = 720;
    image.height = 538;
    image.alt = "避坑单品类型参考";
  } else {
    image.src = "assets/optimized/silver-running-shoe-820.jpg";
    image.width = 820;
    image.height = 615;
    image.alt = "灰银复古科技跑鞋单品图";
  }
};

const updateFlow = (mode) => {
  const steps = queryAll(".flow-step");
  const activeIndex = mode === "budget" ? 3 : mode === "outfit" ? 2 : 1;
  steps.forEach((step, index) => {
    step.classList.toggle("is-done", index < activeIndex);
    step.classList.toggle("is-active", index === activeIndex);
  });
};

const renderClosetGaps = (profile) => {
  const gaps = calculateClosetGaps(profile, state.closetItems);
  Object.entries(gaps).forEach(([key, value]) => {
    const meter = query(`[data-gap-meter="${key}"]`);
    const label = query(`[data-gap-label="${key}"]`);
    if (meter) meter.value = value;
    if (label) label.textContent = `${value}%`;
  });
  const note = query("[data-gap-note]");
  if (note) {
    const memory = state.closetItems.length ? `已记录 ${state.closetItems.length} 件衣橱约束。` : "尚未记录个人单品。";
    note.textContent = `${memory}${profile.gapNote}`;
  }
};

const syncClosetAction = (profile = getActiveProfile()) => {
  const button = query('[data-action="add-closet-item"]');
  if (!button) return;
  const entry = createClosetItem(profile);
  const exists = entry && state.closetItems.some((item) => item.name === entry.name);
  button.disabled = !entry || exists;
  button.textContent = !entry ? "不可记录" : exists ? "已在衣橱" : "记录当前单品";
};

const renderClosetItems = () => {
  const list = query("[data-closet-items]");
  const empty = query("[data-closet-empty]");
  const count = query("[data-closet-count]");
  if (count) count.textContent = `${state.closetItems.length} 件`;
  if (empty) empty.hidden = state.closetItems.length > 0;
  if (!list) return;
  list.replaceChildren(...state.closetItems.map((entry) => {
    const item = document.createElement("li");
    const body = document.createElement("div");
    const name = document.createElement("strong");
    const meta = document.createElement("small");
    const category = document.createElement("span");
    const remove = document.createElement("button");
    name.textContent = entry.name;
    meta.textContent = entry.meta;
    category.textContent = entry.category;
    remove.type = "button";
    remove.className = "closet-remove";
    remove.dataset.removeCloset = entry.name;
    remove.setAttribute("aria-label", `从衣橱移除${entry.name}`);
    remove.title = "移除";
    remove.textContent = "×";
    body.append(name, meta);
    item.append(body, category, remove);
    return item;
  }));
  syncClosetAction();
};

const removeClosetItem = (name) => {
  state.closetItems = state.closetItems.filter((item) => item.name !== name);
  query("[data-action-status]").textContent = `已从衣橱移除${name}。`;
  renderClosetItems();
  renderClosetGaps(getActiveProfile());
  saveState();
};

const renderBudgetSummary = () => {
  const plan = calculateBudgetPlan(state.shoppingItems, state.budgetLimit);
  const topNames = plan.topNames.join("、");
  const totalNode = query("[data-budget-total]");
  const meter = query("[data-budget-meter]");
  const note = query("[data-budget-note]");
  const panel = query(".budget-panel");
  if (totalNode) totalNode.textContent = plan.total > 0 ? `约 ${plan.total.toLocaleString("zh-CN")} 元` : "暂不计入预算";
  if (meter) {
    meter.max = plan.limit;
    meter.value = Math.min(plan.limit, plan.total);
  }
  panel?.classList.toggle("is-over-budget", plan.isOverBudget);
  if (note) {
    if (plan.isOverBudget) {
      note.textContent = `超出预算 ${plan.overage.toLocaleString("zh-CN")} 元。先保留 ${topNames || "前 2 件"}，其余顺延。`;
    } else if (plan.total > 0) {
      note.textContent = `先买 ${topNames || "前 2 件"}，当前高优先级 ${plan.highCount} 件，还可用 ${plan.remaining.toLocaleString("zh-CN")} 元。`;
    } else {
      note.textContent = "当前没有占用预算的单品，可从场景清单重新生成。";
    }
  }
};

const renderShoppingList = () => {
  const list = query("[data-shopping-list]");
  list.replaceChildren(
    ...state.shoppingItems.map((entry, index) => {
      const item = document.createElement("li");
      const rank = document.createElement("span");
      const body = document.createElement("div");
      const name = document.createElement("strong");
      const meta = document.createElement("small");
      const priority = document.createElement("em");
      const remove = document.createElement("button");
      rank.className = "list-rank";
      rank.textContent = String(index + 1);
      name.textContent = entry.name;
      meta.textContent = entry.meta;
      priority.textContent = entry.priority;
      remove.className = "list-remove";
      remove.type = "button";
      remove.dataset.removeItem = entry.name;
      remove.setAttribute("aria-label", `从购物清单移除${entry.name}`);
      remove.title = "移除";
      remove.textContent = "×";
      body.append(name, meta);
      item.append(rank, body, priority, remove);
      return item;
    })
  );
  renderBudgetSummary();
};

const removeShoppingItem = (name) => {
  state.shoppingItems = state.shoppingItems.filter((item) => item.name !== name);
  query("[data-list-state]").textContent = `已移除${name}`;
  renderShoppingList();
  saveState();
};

const saveState = () => {
  try {
    const payload = {
      input: query("[data-product-input]")?.value || "",
      budget: query("[data-budget]")?.value || "",
      inputMode: state.inputMode,
      budgetLimit: state.budgetLimit,
      scenario: state.scenario,
      comfort: state.comfort,
      shoppingItems: state.shoppingItems,
      closetItems: state.closetItems,
      decisionHistory: state.decisionHistory,
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Local storage can be blocked in privacy modes; the app still works as a stateless demo.
  }
};

const setAgentProvider = (source, label) => {
  state.agentSource = source;
  const badge = query("[data-agent-provider]");
  if (!badge) return;
  badge.textContent = label;
  badge.classList.toggle("is-online", source === "ark");
  badge.classList.toggle("is-loading", source === "loading");
};

const setAgentLoading = (isLoading) => {
  state.agentLoading = isLoading;
  const form = query("[data-agent-form]");
  const button = query("[data-agent-submit]");
  const label = query("[data-submit-label]");
  form?.setAttribute("aria-busy", String(isLoading));
  if (button) {
    button.disabled = isLoading;
    button.classList.toggle("is-loading", isLoading);
  }
  if (label) label.textContent = isLoading ? "Ark 分析中" : "开始判断";
  if (isLoading) setAgentProvider("loading", "Ark 分析中");
};

const getActiveProfile = () => state.agentProfile || profiles[state.lastProfileKey] || profiles.default;

const renderProfile = (profile, { profileKey = "default", confidence = null, feedback = "" } = {}) => {
  const budget = query("[data-budget]").value;
  query("[data-product-name]").textContent = profile.productName;
  query("[data-product-meta]").textContent = profile.productMeta;
  query("[data-product-tag]").textContent = profile.productTag;
  query("[data-product-price]").textContent = budget;
  query("[data-product-scene]").textContent = `${state.scenario} / ${state.comfort}`;
  query("[data-verdict]").textContent = profile.verdict;
  query("[data-verdict-summary]").textContent = profile.summary;
  query("[data-next-step]").textContent = profile.nextStep;
  query("[data-alternative]").textContent = profile.alternative;

  setVerdictTone(profile.tone);
  setScores(profile.scores);
  renderReasons(profile.reasons);
  renderRuleChips(profile.rules);
  renderSignals(profile);
  renderDecisionMeta(profileKey, confidence, feedback);
  updateProductImage(profile);
  renderClosetGaps(profile);
  syncClosetAction(profile);
  updateFlow("judged");
};

const evaluateProduct = ({ persist = true } = {}) => {
  state.scenario = getSelected("scenario");
  state.comfort = getSelected("comfort");
  const input = query("[data-product-input]").value;
  const [profileKey, profile] = resolveProfile(input);
  state.lastProfileKey = profileKey;
  state.agentProfile = null;
  state.agentConfidence = null;
  const localProfile = { ...profile, scores: getAdjustedScores(profileKey, profile) };
  renderProfile(localProfile, { profileKey });
  setAgentProvider("local", "本地规则");
  if (persist) saveState();
  return localProfile;
};

const renderDecisionHistory = () => {
  const list = query("[data-decision-history]");
  const empty = query("[data-history-empty]");
  const clear = query('[data-action="clear-history"]');
  if (empty) empty.hidden = state.decisionHistory.length > 0;
  if (clear) clear.hidden = state.decisionHistory.length === 0;
  if (!list) return;
  list.replaceChildren(...state.decisionHistory.map((record) => {
    const button = document.createElement("button");
    const name = document.createElement("strong");
    const meta = document.createElement("span");
    const source = record.source === "ark" ? "Ark" : "本地";
    button.type = "button";
    button.className = "history-item";
    button.dataset.historyId = record.id;
    name.textContent = record.profile.productName;
    meta.textContent = `${record.profile.verdict} · ${record.scenario} · ${source}`;
    button.append(name, meta);
    return button;
  }));
};

const rememberDecision = (profile, source) => {
  const confidence = source === "ark" ? state.agentConfidence : getConfidence(state.lastProfileKey);
  const record = createDecisionRecord({
    profile,
    input: query("[data-product-input]").value,
    inputMode: state.inputMode,
    scenario: state.scenario,
    comfort: state.comfort,
    budget: query("[data-budget]").value,
    source,
    confidence,
  });
  state.decisionHistory = pushDecisionHistory(state.decisionHistory, record);
  renderDecisionHistory();
  saveState();
};

const applyDecisionRecord = (recordId) => {
  const record = state.decisionHistory.find((item) => item.id === recordId);
  if (!record) return;
  setInputMode(record.inputMode || "note");
  query("[data-product-input]").value = record.input;
  query("[data-budget]").value = record.budget;
  setSelected("scenario", record.scenario);
  setSelected("comfort", record.comfort);
  state.scenario = record.scenario;
  state.comfort = record.comfort;
  state.agentProfile = record.profile;
  state.agentConfidence = record.confidence;
  state.lastProfileKey = "history";
  renderProfile(record.profile, {
    profileKey: "history",
    confidence: record.confidence,
    feedback: "已从本地历史载入，可调整条件后重新判断。",
  });
  setAgentProvider(record.source, record.source === "ark" ? "Ark 历史判断" : "本地历史判断");
  query("[data-action-status]").textContent = `已载入${record.profile.productName}的历史判断。`;
  saveState();
};

const runAgentDecision = async () => {
  if (state.agentLoading) return;
  const input = query("[data-product-input]").value.trim();
  if (input.length < 3) {
    evaluateProduct();
    query("[data-action-status]").textContent = "请先填写商品名称、链接或至少 3 个字符的描述。";
    return;
  }

  state.scenario = getSelected("scenario");
  state.comfort = getSelected("comfort");
  setAgentLoading(true);
  query("[data-action-status]").textContent = "正在结合风格、衣橱、场景和预算进行判断。";
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 50_000);
  try {
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        inputMode: state.inputMode,
        scenario: state.scenario,
        comfort: state.comfort,
        budget: query("[data-budget]").value,
        budgetLimit: state.budgetLimit,
        shoppingItems: state.shoppingItems.slice(0, 8).map((item) => item.name),
        closetItems: state.closetItems.slice(0, 16).map((item) => item.name),
      }),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.decision) throw new Error(result?.code || `HTTP_${response.status}`);

    state.agentProfile = result.decision;
    state.agentConfidence = result.decision.confidence;
    state.lastProfileKey = "agent";
    renderProfile(result.decision, {
      profileKey: "agent",
      confidence: result.decision.confidence,
      feedback: "Ark Agent Plan 已综合商品信息、场景、预算与衣橱缺口。",
    });
    setAgentProvider("ark", "Ark Agent Plan 在线");
    query("[data-action-status]").textContent = "在线判断已完成，可继续加入清单、查看搭配或导出。";
    rememberDecision(result.decision, "ark");
  } catch (error) {
    const localProfile = evaluateProduct();
    const reason = error?.name === "AbortError" ? "在线判断超时" : "在线判断暂不可用";
    query("[data-action-status]").textContent = `${reason}，已自动切换到本地规则判断。`;
    rememberDecision(localProfile, "local");
  } finally {
    window.clearTimeout(timeout);
    setAgentLoading(false);
  }
};

const addToShoppingList = () => {
  const profile = getActiveProfile();
  const candidate = {
    ...(shoppingCatalog[profile.listItem] || {
      name: profile.listItem,
      meta: profile.meta,
      priority: profile.tone === "buy" ? "高" : "看替代",
      estimate: profile.estimate,
    }),
  };
  const exists = state.shoppingItems.some((item) => item.name === candidate.name);
  query("[data-list-state]").textContent = exists ? "已在清单中" : "已加入当前判断单品";
  if (!exists) {
    state.shoppingItems = [...state.shoppingItems, candidate];
    renderShoppingList();
  }
  query("[data-action-status]").textContent = exists ? "这件单品已经在购物清单中。" : `已加入${candidate.name}，预算已重新计算。`;
  updateFlow("budget");
  saveState();
};

const cycleFormula = () => {
  const formulas = queryAll(".formula-line");
  state.formulaIndex = (state.formulaIndex + 1) % formulas.length;
  formulas.forEach((formula, index) => {
    formula.classList.toggle("is-highlighted", index === state.formulaIndex);
  });
};

const showOutfits = () => {
  state.formulaIndex = 0;
  queryAll(".formula-line").forEach((formula, index) => {
    formula.classList.toggle("is-highlighted", index === 0);
  });
  updateFlow("outfit");
  query("[data-action-status]").textContent = "已定位到与当前风格主线匹配的搭配公式。";
  query("#formulas")?.scrollIntoView({ behavior: "smooth", block: "center" });
};

const generateList = () => {
  state.scenario = getSelected("scenario");
  state.shoppingItems = createShoppingListForScenario(state.scenario);
  query("[data-list-state]").textContent = `已按${state.scenario}场景重新排序`;
  renderShoppingList();
  updateFlow("budget");
  query("[data-action-status]").textContent = `已按${state.scenario}场景生成购物队列。`;
  saveState();
};

const restoreRecommendedList = () => {
  state.shoppingItems = baselineList.map((name) => ({ ...shoppingCatalog[name] }));
  query("[data-list-state]").textContent = "已恢复基础推荐";
  renderShoppingList();
  updateFlow("budget");
  saveState();
};

const setInputMode = (mode) => {
  state.inputMode = mode === "link" ? "link" : "note";
  queryAll("[data-input-mode]").forEach((button) => {
    const isSelected = button.dataset.inputMode === state.inputMode;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  const isLink = state.inputMode === "link";
  query("[data-input-label]").textContent = isLink ? "商品链接" : "商品描述";
  query("[data-product-input]").placeholder = isLink
    ? "粘贴包含商品名称或型号的链接，或在链接后补充标题"
    : "例如：灰银复古跑鞋，通勤长走，预算 300-600 元";
};

const resetDemo = () => {
  const sample = sampleInputs.shoe;
  setInputMode("note");
  query("[data-product-input]").value = sample.text;
  query("[data-budget]").value = sample.budget;
  query("[data-budget-limit]").value = "2400";
  setSelected("scenario", sample.scenario);
  setSelected("comfort", sample.comfort);
  state.scenario = sample.scenario;
  state.comfort = sample.comfort;
  state.budgetLimit = 2400;
  state.shoppingItems = baselineList.map((name) => ({ ...shoppingCatalog[name] }));
  query("[data-action-status]").textContent = "演示数据已重置。";
  query("[data-export-output]").hidden = true;
  renderShoppingList();
  query("[data-list-state]").textContent = "已按复用率排序";
  evaluateProduct();
};

const applySample = (key) => {
  const sample = sampleInputs[key];
  if (!sample) return;
  setInputMode("note");
  query("[data-product-input]").value = sample.text;
  query("[data-budget]").value = sample.budget;
  setSelected("scenario", sample.scenario);
  setSelected("comfort", sample.comfort);
  state.scenario = sample.scenario;
  state.comfort = sample.comfort;
  evaluateProduct();
};

const buildDecisionText = () => {
  const profile = getActiveProfile();
  const confidence = state.agentConfidence ?? getConfidence(state.lastProfileKey);
  return buildDecisionTextCore({
    profile,
    confidence,
    scenario: state.scenario,
    comfort: state.comfort,
    shoppingItems: state.shoppingItems,
    budgetLimit: state.budgetLimit,
  });
};

const exportDecision = async () => {
  const status = query("[data-action-status]");
  const output = query("[data-export-output]");
  const decisionText = buildDecisionText();
  if (output) {
    output.hidden = false;
    output.textContent = decisionText;
  }
  try {
    const result = await copyText(decisionText);
    if (status) status.textContent = `${result}：已生成本次购物决策摘要`;
  } catch {
    if (status) status.textContent = "已生成决策摘要，可在判断结果下方手动复制。";
  }
};

const addClosetItem = () => {
  const profile = getActiveProfile();
  const entry = createClosetItem(profile);
  if (!entry) {
    query("[data-action-status]").textContent = "当前判断信息不足或属于风险单品，不写入衣橱。";
    return;
  }
  if (state.closetItems.some((item) => item.name === entry.name)) {
    query("[data-action-status]").textContent = `${entry.name}已在衣橱中。`;
    return;
  }
  state.closetItems = [...state.closetItems, entry];
  query("[data-action-status]").textContent = `已把${entry.name}记入衣橱约束。`;
  renderClosetItems();
  renderClosetGaps(profile);
  saveState();
};

const restoreState = () => {
  try {
    const raw = localStorage.getItem(storageKey) || localStorage.getItem(legacyStorageKey);
    const saved = JSON.parse(raw || "null");
    if (!saved) return false;
    if (saved.input) query("[data-product-input]").value = saved.input;
    if (saved.budget) query("[data-budget]").value = saved.budget;
    setInputMode(saved.inputMode || "note");
    const savedBudgetLimit = Number(saved.budgetLimit);
    if ([1200, 1800, 2400, 3000].includes(savedBudgetLimit)) {
      state.budgetLimit = savedBudgetLimit;
      query("[data-budget-limit]").value = String(savedBudgetLimit);
    }
    if (saved.scenario) setSelected("scenario", saved.scenario);
    if (saved.comfort) setSelected("comfort", saved.comfort);
    state.scenario = saved.scenario || state.scenario;
    state.comfort = saved.comfort || state.comfort;
    state.shoppingItems = sanitizeShoppingItems(saved.shoppingItems);
    state.closetItems = sanitizeClosetItems(saved.closetItems);
    state.decisionHistory = sanitizeDecisionHistory(saved.decisionHistory);
    return true;
  } catch {
    return false;
  }
};

const clearDecisionHistory = () => {
  state.decisionHistory = [];
  renderDecisionHistory();
  query("[data-action-status]").textContent = "最近判断已清空，衣橱与购物清单保持不变。";
  saveState();
};

query("[data-agent-form]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await runAgentDecision();
});

queryAll("[data-choice-group] button").forEach((button) => {
  button.addEventListener("click", () => {
    const group = button.closest("[data-choice-group]");
    queryAll("button", group).forEach((item) => {
      const isSelected = item === button;
      item.classList.toggle("is-selected", isSelected);
      item.setAttribute("aria-pressed", String(isSelected));
    });
    evaluateProduct();
  });
});

queryAll("[data-input-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    setInputMode(button.dataset.inputMode);
    evaluateProduct();
  });
});

queryAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => applySample(button.dataset.sample));
});

query("[data-budget]")?.addEventListener("change", evaluateProduct);
query("[data-budget-limit]")?.addEventListener("change", (event) => {
  state.budgetLimit = Number(event.currentTarget.value) || 2400;
  renderBudgetSummary();
  saveState();
});

query("[data-shopping-list]")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-item]");
  if (button) removeShoppingItem(button.dataset.removeItem);
});

query("[data-closet-items]")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-closet]");
  if (button) removeClosetItem(button.dataset.removeCloset);
});

query("[data-decision-history]")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-history-id]");
  if (button) applyDecisionRecord(button.dataset.historyId);
});

queryAll("[data-action]").forEach((control) => {
  control.addEventListener("click", () => {
    const action = control.dataset.action;
    if (action === "add-to-list") addToShoppingList();
    if (action === "show-outfits") showOutfits();
    if (action === "generate-list") generateList();
    if (action === "restore-list") restoreRecommendedList();
    if (action === "cycle-formula") cycleFormula();
    if (action === "reset-demo") resetDemo();
    if (action === "add-closet-item") addClosetItem();
    if (action === "export-decision") exportDecision();
    if (action === "clear-history") clearDecisionHistory();
  });
});

queryAll(".term").forEach((button) => {
  button.addEventListener("click", async () => {
    const text = button.dataset.copy || "";
    const status = query(".copy-status");
    try {
      const result = await copyText(text);
      queryAll(".term").forEach((item) => item.classList.remove("is-copied"));
      button.classList.add("is-copied");
      if (status) status.textContent = `${result}：${text}`;
    } catch {
      if (status) status.textContent = `已选中：${text}`;
    }
    window.setTimeout(() => button.classList.remove("is-copied"), 1500);
  });
});

queryAll(".side-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    queryAll(".side-nav a").forEach((item) => {
      item.classList.remove("is-active");
      item.removeAttribute("aria-current");
    });
    link.classList.add("is-active");
    link.setAttribute("aria-current", "page");
  });
});

const sectionObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const active = query(`.side-nav a[href="#${visible.target.id}"]`);
      if (!active) return;
      queryAll(".side-nav a").forEach((item) => {
        const isActive = item === active;
        item.classList.toggle("is-active", isActive);
        if (isActive) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
    }, { rootMargin: "-20% 0px -65%", threshold: [0, 0.25, 0.6] })
  : null;

sectionObserver && queryAll("#decision-center, #shopping, #formulas, #radar, #closet, #guide")
  .forEach((section) => sectionObserver.observe(section));

restoreState();
renderShoppingList();
renderClosetItems();
renderDecisionHistory();
evaluateProduct({ persist: false });
