import { catalog, categories, essentials, looks, scenes, shoes } from "./catalog.js";
import { budgetPlan, evaluate, limits, parseProduct, scenarioPlan, summary } from "./decision-core.js";
import { adviceRequest, parseAdvice } from "./advice.js";
import { backupJson, initial, parseBackup, putItem, readState, remember, storageKey, transfer, writeState } from "./wardrobe.js";
import {
  $, adviceView, catalogView, closetView, compareView, detailsView, drawChoices, drawDecision, drawLooks, drawSamples,
  guideView, historyView, html, icon, listView, lookView, money, photo, planView, render,
} from "./views.js";

let state;
function loadState() {
  try {
    return readState(localStorage);
  } catch {
    $("#storage-warning").hidden = false;
    return initial();
  }
}
state = loadState();
const sheet = $("#sheet");
const input = $("#product");
const price = $("#price");
const wears = $("#wears");
let mode = "note";
let example = false;
let lookFilter = "全部", closetFilter = "全部", starred = false;
let result;
let planScene, planKeys, editing, confirmAction;
let noteDraft = "", linkDraft = "";
let advice = null, activeRequest = null, toastTimer;
const adviceCache = new Map();
const sections = ["desk", "looks", "closet", "list", "guide"];
const page = () => sections.includes(location.hash.slice(1)) ? location.hash.slice(1) : "desk";
const draft = () => ({ input: input.value, price: price.value, wears: wears.value, mode, scene: state.scene, preference: state.preference });

function toast(text) {
  clearTimeout(toastTimer);
  const message = $("#toast");
  (sheet.open ? sheet : document.body).append(message);
  message.textContent = text;
  message.hidden = false;
  toastTimer = setTimeout(() => { message.hidden = true; }, 2800);
}
function cancelAdvice() {
  activeRequest?.abort();
  activeRequest = null;
}
function close() {
  cancelAdvice();
  if (sheet.open) sheet.close();
  sheet.className = "";
  $("#sheet-content").replaceChildren();
  confirmAction = null;
  $("#toast").hidden = true;
}
function show(title, body, style = "") {
  cancelAdvice();
  sheet.className = style;
  $("#dialog-heading").textContent = title;
  render("#sheet-content", body);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function confirmChange(title, text, action, label = "确认删除") {
  confirmAction = action;
  show(title, html`<p>${text}</p><div class="confirm-actions"><button class="secondary" data-action="close">取消</button>
    <button class="primary destructive" data-action="confirm">${label}</button></div>`);
}

function persist() {
  try {
    writeState(localStorage, state);
    $("#storage-warning").hidden = true;
  } catch {
    $("#storage-warning").hidden = false;
  }
}
function budgetHeader() {
  const { remaining } = budgetPlan(state);
  $("#budget-value").textContent = money(Math.abs(remaining));
  $("#budget-label").textContent = remaining < 0 ? "本季已超" : "本季可用";
  $(".budget").classList.toggle("negative", remaining < 0);
  $("#list-count").hidden = state.list.length === 0;
  $("#list-count").textContent = String(state.list.length);
}
function updateDecision() {
  cancelAdvice();
  result = evaluate(draft(), state);
  advice = result.ready ? adviceCache.get(JSON.stringify(adviceRequest(result))) || null : null;
  drawDecision(result, state, example);
}
function paint(navigate = false) {
  const current = page();
  const workspace = current === "desk" || current === "looks";
  document.querySelectorAll("nav a").forEach((anchor) => {
    if (anchor.hash === "#" + current) anchor.setAttribute("aria-current", "page");
    else anchor.removeAttribute("aria-current");
  });
  $("#workspace").hidden = !workspace;
  $("#page").hidden = workspace;
  budgetHeader();
  updateDecision();
  if (workspace) drawLooks(state, lookFilter, starred);
  else render("#page", current === "list" ? listView(state) : current === "closet" ? closetView(state, closetFilter) : guideView(state));
  if (navigate) {
    if (current === "looks") $("#looks").scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }
}
function navigate(target) {
  close();
  if (location.hash !== "#" + target) location.hash = target;
  else paint(true);
}
function commit(message, target) {
  persist();
  close();
  if (target) navigate(target);
  paint();
  if (message) toast(message);
}
function changeMode(nextMode) {
  if (mode === "note") noteDraft = input.value;
  else linkDraft = input.value;
  mode = nextMode;
  const link = mode === "link";
  input.maxLength = link ? 2048 : 120;
  input.value = link ? linkDraft : noteDraft;
  input.placeholder = link ? "https://… 或包含标题的商品链接" : "品类、颜色、版型或商品标题";
  input.setAttribute("aria-label", link ? "商品链接" : "商品描述");
  $("#link-note").hidden = !link;
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
}
function populate({ name, price: cost, wears: count, scene, preference }, sample = true) {
  changeMode("note");
  input.value = name;
  noteDraft = name;
  linkDraft = "";
  price.value = cost || "";
  wears.value = count;
  if (scene) state.scene = scene;
  if (preference) state.preference = preference;
  example = sample;
  drawChoices(draft());
  updateDecision();
}
function sample(key, name) {
  const item = catalog[key];
  populate({ ...item, name: name || item.name, scene: item.scenes.includes(state.scene) ? state.scene : item.scenes[0] });
  persist();
  navigate("desk");
}
function addItem(collection, replacing = null) {
  const error = putItem(state, collection, result.item, replacing);
  if (error) return toast(error);
  remember(state, result);
  commit(replacing ? "已更新购物清单" : collection === "closet" ? "已记入衣橱，不计本季消费" : "已加入购物清单");
}
function editItem(collection, index) {
  const closet = collection === "closet";
  const item = state[collection][index];
  editing = { collection, item };
  const category = item?.category || (closetFilter === "全部" ? categories[0] : closetFilter);
  show(item ? "编辑单品" : "录入已有单品", html`
    <form id="edit-form" class="form">
      <label>单品名称<input required name="name" maxlength="80" value="${item?.name}" placeholder="例如 浅灰宽松衬衫" autocomplete="off"></label>
      <label>品类<select name="category">${categories.map((name) => html`<option ${category === name ? "selected" : ""}>${name}</option>`)}</select></label>
      <label>价格（元）${closet && !item?.purchased ? " · 可选" : ""}<input type="number" name="price" min="1" max="${limits.item}" inputmode="numeric" ${closet && !item?.purchased ? "" : "required"} value="${item?.price}"></label>
      ${closet ? html`<label>已穿次数<input type="number" required name="count" min="0" max="99999" inputmode="numeric" value="${item?.count || 0}"></label>`
        : html`<label>预计穿着次数<input type="number" required name="wears" min="1" max="${limits.wears}" inputmode="numeric" value="${item.wears}"></label>`}
      <p class="hint">${closet && !item?.purchased ? "已有单品不计入本季预算。" : "修改后的金额同步计入本季预算。"}</p>
      <p id="edit-error" class="negative" role="alert" hidden></p><button type="submit" class="primary wide">保存单品</button>
    </form>`);
  $("#edit-form input").focus();
}

function showBudget() {
  const { pending, spent } = budgetPlan(state);
  show("本季预算", html`<form id="budget-form" class="form">
    <label>预算上限（元）<input type="number" inputmode="numeric" name="limit" min="0" max="${limits.budget}" required value="${state.budget}"></label>
    <div class="summary-rows"><p>已买 ${money(spent)} · 待买 ${money(pending)}</p><p id="remainder"></p></div>
    <button type="submit" class="primary wide">保存预算</button></form>`);
  const field = $("#budget-form input");
  const change = () => {
    const remaining = Number(field.value) - pending - spent;
    $("#remainder").textContent = field.validity.valid ? (remaining < 0 ? "超出 " : "可用 ") + money(Math.abs(remaining)) : "请填写有效的整数金额";
    $("#remainder").classList.toggle("negative", remaining < 0);
  };
  field.addEventListener("input", change);
  change();
  field.select();
}

function showPlan(scene) {
  planScene = scene;
  planKeys = essentials[scene];
  show("按场景补齐", html`<div class="filters plan-scenes">${scenes.map((s) => html`<button data-action="plan-scene" data-choice="${s}" aria-pressed="${scene === s}">${s}</button>`)}</div>
    ${planView(state, scene, planKeys)}`);
}
function fillPlan() {
  const rows = scenarioPlan(state, planScene, planKeys).filter((row) => row.status === "可补充");
  const next = { ...state, list: [...state.list] };
  for (const row of rows) {
    const error = putItem(next, "list", row.item);
    if (error) return toast(error);
  }
  state.list = next.list;
  commit(`已补充 ${rows.length} 件候选单品`, "list");
}
function showHistory() {
  show("决策历史", historyView(state));
}
function showAdvice(status = advice ? "ready" : "idle") {
  show("搭配建议", adviceView(result, state, status, advice));
}
async function generate() {
  if (activeRequest || !result.ready) return;
  remember(state, result);
  persist();
  showAdvice("loading");
  const controller = new AbortController();
  activeRequest = controller;
  const body = JSON.stringify(adviceRequest(result));
  const timer = setTimeout(() => controller.abort(), 20000);
  let status = "error";
  try {
    const response = await fetch("/api/agent", {
      method: "POST", headers: { "Content-Type": "application/json" }, body, signal: controller.signal,
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    });
    if (response.status === 429) status = "limited";
    if (response.ok) {
      const value = parseAdvice((await response.json()).advice);
      if (activeRequest === controller && value && !controller.signal.aborted) {
        advice = value;
        adviceCache.set(body, value);
        status = "ready";
      }
    }
  } catch {
    // The local outfit stays available on timeouts, cancellation and network errors.
  } finally {
    clearTimeout(timer);
    if (activeRequest === controller) {
      activeRequest = null;
      showAdvice(status);
    }
  }
}

function showSummary() {
  show("导出决策摘要", html`<textarea class="summary" aria-label="决策摘要" readonly rows="12">${summary(result, state, advice)}</textarea>
    <div class="confirm-actions"><button class="secondary" data-action="copy">${icon("Copy")}复制</button><button class="primary" data-action="download">${icon("Download")}下载文本</button></div>`);
}
function download(fileName, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function settings() {
  show("数据与隐私", html`<h3>本机记录</h3><p>衣橱、清单、预算、收藏和决策历史保存在此浏览器中。清理浏览器数据会移除记录。</p>
    <p>商品链接只在本机解析标题和款式词，不访问商品页。保存决策时只保留提取的文字和试算条件。</p>
    <h3>在线搭配</h3><p>只有主动生成在线搭配时，才向同站接口和 Cloudflare Workers AI 发送品类、颜色、场景和偏好。未启用第三方统计。模型建议不改动预算或购买判定。</p>
    <p class="hint">Clean Tech Summer · v0.3.0</p>
    <input type="file" id="backup-file" aria-label="选择备份文件" accept=".json,application/json" hidden>
    <div class="confirm-actions"><button class="plain danger" data-action="erase">清除记录</button>
      <button class="secondary" data-action="import">${icon("Upload")}导入</button>
      <button class="secondary" data-action="backup">${icon("Download")}导出</button></div>`);
  $("#backup-file").addEventListener("change", async ({ target }) => {
    const file = target.files[0];
    if (!file) return;
    target.value = "";
    let imported;
    try {
      if (file.size <= 1_000_000) imported = parseBackup(await file.text());
    } catch {
      // File permission or I/O errors must never clear current data.
    }
    if (!target.isConnected) return;
    if (!imported) return toast("文件无效，请选择本应用导出的 JSON 备份（不超过 1 MB）");
    confirmChange("导入本机备份",
      `衣橱 ${imported.closet.length} 件、清单 ${imported.list.length} 件、历史 ${imported.history.length} 条，本季预算 ${money(imported.budget)}。将覆盖此浏览器的现有数据。`, () => {
        try {
          writeState(localStorage, imported);
        } catch {
          return toast("本机存储不可用，未替换当前数据");
        }
        state = imported;
        adviceCache.clear();
        starred = false; closetFilter = lookFilter = "全部";
        populate(catalog.shirt);
        commit("已恢复本机备份", "closet");
      }, "确认覆盖");
  });
}

const actions = {
  close, history: showHistory, settings, budget: showBudget,
  jump: () => {
    $(".result").focus({ preventScroll: true });
    $(".result").scrollIntoView({ block: "start" });
  },
  desk: () => navigate("desk"), closet: () => navigate("closet"), list: () => navigate("list"),
  reset: () => {
    populate({ ...catalog.shirt, scene: scenes[0], preference: initial().preference });
    persist();
    toast("已重置单品和偏好");
  },
  clear: () => {
    input.value = ""; price.value = ""; example = false; updateDecision(); input.focus();
  },
  sample: ({ key }) => sample(key),
  shoe: ({ index }) => sample("runner", shoes[index][0] + " 灰银跑鞋"),
  catalog: () => show("本季单品", catalogView()),
  details: () => show("决策依据", detailsView(result, state)),
  zoom: () => show(example ? result.item.name : "同类款式参考", html`<div class="zoom">${photo(result.product.key, result.item.category)}</div>`, "large"),
  film: () => show("Clean Tech Summer", html`<video aria-label="浅蓝开领衬衫、深色短裤和灰银鞋的夏季搭配短片" controls muted playsinline preload="metadata"
    poster="/assets/optimized/clean-tech-summer-agent-hero-1600.jpg" src="/assets/optimized/clean-tech-summer-agent-promo-720.mp4"></video>`, "large"),
  favorites: () => {
    starred = !starred;
    drawLooks(state, lookFilter, starred);
  },
  "all-looks": () => {
    starred = false; lookFilter = "全部"; drawLooks(state, lookFilter, starred);
  },
  favorite: ({ index }) => {
    const id = Number(index);
    if (state.savedLooks.includes(id)) state.savedLooks = state.savedLooks.filter((n) => n !== id);
    else state.savedLooks.push(id);
    persist();
    drawLooks(state, lookFilter, starred);
    $('[data-action="favorite"][data-index="' + id + '"]')?.focus({ preventScroll: true });
  },
  look: ({ index }) => {
    const look = looks[index];
    planScene = look.scenes[0];
    planKeys = look.items;
    show(look.title, lookView(Number(index), state), "large");
  },
  add: () => addItem("list"), own: () => addItem("closet"),
  compare: () => show("清单对比", compareView(result, state)),
  replace: () => addItem("list", result.pending || result.alternativeInList),
  advice: () => showAdvice(), generate,
  save: () => { remember(state, result); persist(); toast("已保存到决策历史"); },
  share: showSummary,
  copy: async () => {
    try {
      await navigator.clipboard.writeText($(".summary").value);
      toast("已复制摘要");
    } catch {
      $(".summary")?.select();
      toast("未获剪贴板权限，已选中文本");
    }
  },
  download: () => download("summer-decision.txt", $(".summary").value, "text/plain;charset=utf-8"),
  import: () => $("#backup-file").click(),
  backup: () => download("summer-wardrobe.json", backupJson(state), "application/json"),
  erase: () => confirmChange("清除本机记录", "衣橱、清单、历史、偏好和收藏都会删除，预算将恢复默认值。", () => {
    state = initial();
    adviceCache.clear();
    starred = false; closetFilter = lookFilter = "全部";
    populate(catalog.shirt);
    commit("已清除本机记录", "desk");
  }, "清除全部"),
  recall: ({ index }) => {
    const row = state.history[index];
    populate({ ...row, name: row.input }, false);
    commit("已按当前衣橱和预算重评", "desk");
  },
  feedback: ({ index, id }) => {
    const row = state.history[index];
    row.feedback = row.feedback === id ? null : id;
    persist();
    const scroll = sheet.scrollTop;
    showHistory();
    sheet.scrollTop = scroll;
    $('[data-action="feedback"][data-index="' + index + '"][data-id="' + id + '"]').focus({ preventScroll: true });
  },
  "clear-history": () => confirmChange("清空决策历史", "已保存的决策和反馈都将删除。", () => {
    state.history = [];
    commit("已清空决策历史");
  }),
  "remove-history": ({ index }) => { state.history.splice(index, 1); persist(); showHistory(); },
  plan: () => showPlan(state.scene),
  "plan-scene": ({ choice }) => showPlan(choice),
  "plan-add": fillPlan,
  "new-item": () => editItem("closet"),
  "edit-list": ({ index }) => editItem("list", index),
  "edit-closet": ({ index }) => editItem("closet", index),
  "remove-list": ({ index }) => {
    const item = state.list[index];
    confirmChange("移出清单", `将「${item.name}」移出购物清单？`, () => {
      state.list.splice(index, 1); commit("已移出清单");
    }, "确认移出");
  },
  "remove-closet": ({ index }) => {
    const item = state.closet[index];
    confirmChange("删除衣物", `删除「${item.name}」及穿着记录？` + (item.purchased ? `本季已买金额将减少 ${money(item.price)}。` : ""), () => {
      state.closet.splice(index, 1); commit("已删除衣物");
    });
  },
  wear: ({ index }) => {
    const item = state.closet[index];
    if (item.count >= 99999) return toast("已达记录上限");
    item.count++;
    commit("已记录穿着");
  },
  promote: ({ index }) => {
    const [item] = state.list.splice(index, 1);
    state.list.splice(index - 1, 0, item);
    commit("已提高优先级");
  },
  purchase: ({ index }) => {
    const item = state.list[index];
    show("确认购买", html`<form class="form" id="purchase-form" data-index="${index}"><h3>${item.name}</h3>
      <label>实付金额（元）<input name="paid" type="number" min="1" max="${limits.item}" inputmode="numeric" required value="${item.price}"></label>
      <p class="hint">这笔金额计入本季已买，单品同时转入衣橱。</p><button type="submit" class="primary wide">确认已买</button></form>`);
  },
  "undo-buy": ({ index }) => {
    const item = state.closet[index];
    confirmChange("撤销购买", `将「${item.name}」放回清单并清除这件衣物的穿着记录？`, () => {
      const error = transfer(state, item, "list");
      if (error) return toast(error);
      commit("已放回购物清单");
    }, "撤销购买");
  },
  confirm: () => confirmAction?.(),
};

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  const { mode: nextMode, action, group, choice } = button.dataset;
  if (nextMode && nextMode !== mode) {
    changeMode(nextMode);
    example = false;
    price.value = parseProduct(input.value, mode).price || "";
    updateDecision();
    input.focus();
  } else if (group) {
    if (group === "looks") lookFilter = choice;
    if (group === "closet") closetFilter = choice;
    paint();
    $('[data-group="' + group + '"][data-choice="' + choice + '"]')?.focus({ preventScroll: true });
  } else if (action) actions[action]?.(button.dataset);
});

$(".conditions").addEventListener("input", (event) => {
  const field = event.target;
  if (field === input) {
    const parsed = parseProduct(input.value, mode);
    if (example || mode === "link" || result.product.name !== parsed.name || result.product.price !== parsed.price) {
      price.value = parsed.price || "";
    }
    example = false;
  } else if (field === price) example = false;
  else if (["scene", "preference"].includes(field.name)) {
    state[field.name] = field.value;
    persist();
  }
  updateDecision();
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (form.id === "budget-form") {
    state.budget = Number(data.limit);
    commit("本季预算已更新");
  } else if (form.id === "edit-form") {
    const { collection, item } = editing;
    const error = putItem(state, collection, { ...item, ...data }, item);
    if (error) {
      $("#edit-error").hidden = false;
      $("#edit-error").textContent = error;
      return;
    }
    closetFilter = "全部";
    commit("已保存单品");
  } else if (form.id === "purchase-form") {
    const item = state.list[form.dataset.index];
    const previous = item.price;
    item.price = Number(data.paid);
    const error = transfer(state, item, "closet");
    if (error) { item.price = previous; return toast(error); }
    commit("已记入本季购买和衣橱");
  }
});

sheet.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
sheet.addEventListener("click", (event) => {
  if (event.target !== sheet) return;
  const rect = sheet.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
});
window.addEventListener("hashchange", () => { close(); paint(true); });
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  close();
  state = loadState();
  drawChoices(draft());
  paint();
  toast("本机记录已在其他页面更新");
});
drawSamples();
populate(catalog.shirt);
paint(true);
