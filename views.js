import { catalog, categories, essentials, looks, lookImage, pitfalls, preferences, scenes, shoes } from "./catalog.js";
import { compose } from "./outfits.js";
import { budgetPlan, compareCandidate, findItem, outfitFor, parseProduct, scenarioPlan, unitCost } from "./decision-core.js";

export const $ = (selector) => document.querySelector(selector);
export const money = (value) => value == null ? "待填写" : "¥" + value.toLocaleString("zh-CN");
const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
class Markup {
  constructor(text) { this.text = text; }
}
const escape = (value) => {
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(escape).join("");
  return String(value ?? "").replace(/[&<>"']/g, (char) => replacements[char]);
};
// Only literal template markup is trusted. Interpolations, including saved data, are escaped.
export const html = (strings, ...values) => new Markup(strings.reduce((str, part, i) => str + escape(values[i - 1]) + part, ""));
export function render(selector, value) {
  $(selector).innerHTML = escape(value);
}
export const icon = (name) => html`<svg aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
export const tool = (action, name, label, index = "") => html`<button class="icon-button" type="button" title="${label}" aria-label="${label}" data-action="${action}" data-index="${index}">${icon(name)}</button>`;
const empty = (name, text, action) => html`<div class="empty">${icon(name)}<p>${text}</p>${action}</div>`;
const help = (text) => html`<p class="hint">${text}</p>`;
const heading = (title, extra) => html`<div class="section-heading"><h1>${title}</h1>${extra}</div>`;
const tab = (group, label, active) => html`<button data-group="${group}" data-choice="${label}" aria-pressed="${active}">${label}</button>`;
const line = (label, value) => html`<div class="row"><span>${label}</span><strong>${value}</strong></div>`;

export function photo(key, category, alt = "") {
  if (!key || !Object.hasOwn(catalog, key)) {
    return html`<span class="photo placeholder">${icon(({ 上衣: "Shirt", 下装: "Layers", 鞋履: "Footprints", 配饰: "ShoppingBag" })[category] || "ScanSearch")}</span>`;
  }
  return html`<span class="photo photo-${key}" role="img" aria-label="${alt || catalog[key].name}"></span>`;
}
export function garment(item, key = parseProduct(item.name).key) {
  return item.photo ? html`<img class="photo personal" src="${item.photo}" alt="${item.name}">` :
    photo(key, item.category, item.name);
}
export function portrait(index, priority = false) {
  const look = looks[index];
  return html`<img class="look-photo" width="704" height="880" src="${lookImage(index)}"
    alt="${look.title}：${look.items.map((key) => catalog[key].name).join("、")}"
    fetchpriority="${priority ? "high" : "low"}" loading="${priority ? "eager" : "lazy"}">`;
}

export function drawGallery(result, fit, count, current, single) {
  const { item, product, owned, pending } = result;
  const selected = owned || pending || item;
  const outfit = fit && !single;
  const image = outfit ? portrait(fit.index, true) : garment(selected, product.key);
  // Keep the actual image in the DOM while updating an unrelated field.
  const preview = $("#preview");
  if (preview.imageKey !== image.text) {
    if (!outfit || preview.querySelector("img")?.getAttribute("src") !== lookImage(fit.index)) render("#preview", image);
    preview.imageKey = image.text;
  }
  $('[data-action="zoom"]').hidden = !fit && !product.key && !selected.photo;
  render("#photo-label", fit ? html`<div class="segmented" role="group" aria-label="预览方式">
    <button data-action="portrait" aria-pressed="${!single}" aria-label="上身参考" title="上身参考">上身</button>
    <button data-action="single" aria-pressed="${single}" title="${selected.photo ? "我的照片" : product.exact ? "单品" : "同类款式参考"}">${selected.photo ? "照片" : product.exact ? "单品" : "同类"}</button>
  </div>` : html`<span>${item.category ? "同类参考" : "待选单品"}</span>`);
  render("#look-switch", outfit ? html`<button class="white-button plain" data-action="fit" title="打开试搭间">
    ${looks[fit.index].title} ${icon("ArrowUpRight")}</button>
    ${count > 1 ? html`<div class="carousel">
      ${tool("prev", "ChevronLeft", "上一套")}<span>${current + 1} / ${count}</span>${tool("next", "ChevronRight", "下一套")}</div>` : ""}` : "");
}

export function kitPhotos(fit) {
  return html`<span class="kit-photos">${fit.rows.filter((row) => row.item).map(({ item, status, fixed }) =>
    html`<span class="part ${fixed ? "fixed" : ""}" title="${item.name}">${garment(item)}
      ${status === "owned" ? icon("Check") : status === "pending" ? icon("ShoppingBag") : ""}</span>`)}</span>`;
}
export function fitNote(fit) {
  if (fit.complete) return "衣橱已齐 · 无需添购";
  return `已有 ${fit.owned}/${fit.total} 件 · ${fit.cost === null ? "价格待补充" : "整套还需 " + money(fit.cost)}`;
}
function matching(fit, count) {
  return fit ? html`<div class="title-line"><b>${looks[fit.index].title}</b>
    <div class="actions">
      ${count > 1 ? html`<button class="plain link" data-action="cycle">${icon("RefreshCw")}换一套</button>` : ""}
      <button class="plain link" data-action="fit">试搭间${icon("ChevronRight")}</button>
    </div></div>
    <button class="match-items" data-action="fit" aria-label="查看整套搭配和补齐费用">
      ${kitPhotos(fit)}<span>${fitNote(fit)}${fit.extra ? "（估算）" : ""}</span>
    </button>` : html`<button class="plain link" data-action="catalog">${icon("LayoutGrid")}浏览本季单品</button>`;
}

export function drawChoices(draft) {
  const radio = (group, value, active) => html`<label><input type="radio" name="${group}" value="${value}" ${active ? "checked" : ""}><span>${value}</span></label>`;
  render("#scenes", scenes.map((scene) => radio("scene", scene, draft.scene === scene)));
  render("#preferences", preferences.map((choice) => radio("preference", choice, draft.preference === choice)));
}

export function drawDecision(result, state, isExample, fit, count) {
  const { item, ready, product, score, verdict, reason, status, cpw, after, pending, owned } = result;
  const key = product.key;
  $("#sample-price").hidden = !isExample;
  for (const button of document.querySelectorAll("#samples button[data-key]")) {
    button.setAttribute("aria-pressed", String(button.dataset.key === key));
  }
  for (const button of document.querySelectorAll('[data-action="save"],[data-action="share"],[data-action="advice"]')) {
    button.disabled = !ready;
  }
  const style = status === "buy" ? "buy" : status === "owned" ? "owned" : ready ? "caution" : "incomplete";
  const symbol = style === "buy" ? "CircleCheck" : style === "owned" ? "Shirt" : ready ? "CirclePause" : "Info";
  render("#judgment", html`<div class="judgment-title"><h3 class="verdict ${style}">${icon(symbol)}${verdict}</h3>
    <button type="button" data-action="details" class="plain link">${ready ? `匹配 ${score} 分` : "评估方式"} ${icon("ChevronRight")}</button></div>
    <p>${reason}</p>`);
  render(".quick-verdict", html`<span class="verdict ${style}">${icon(symbol)}${verdict}</span>
    <span>${cpw ? "¥" + cpw + " / 次" : "查看详情"}${icon("ArrowDown")}</span>`);
  render("#match", matching(fit, count));
  render("#impact", html`<div><span>预计每次穿着</span><strong>${cpw ? "¥" + cpw : "—"}</strong></div>
    <div><span>${owned ? "本季可用" : pending ? "更新后可用" : "加入后可用"}</span><strong class="${after < 0 && ready ? "negative" : ""}">${ready ? money(after) : "—"}</strong></div>`);
  const comparison = compareCandidate(result, state);
  const jump = comparison ? "compare" : owned ? "closet" : pending ? "list" : "add";
  const label = comparison ? pending ? "核对清单价格" : "对比清单同类款" : owned ? "查看我的衣橱" : pending ? "查看购物清单" : status === "buy" ? "加入购物清单" : "加入候选清单";
  render("#result-actions", html`
    <button data-action="${jump}" class="primary" ${ready ? "" : "disabled"}>${icon(comparison ? "Scale" : owned ? "Shirt" : pending ? "ShoppingBag" : "Plus")}${label}</button>
    ${!pending && !owned ? html`<button class="icon-button bordered" data-action="own" aria-label="已有这件，记入衣橱" title="已有这件，记入衣橱" ${item.category ? "" : "disabled"}>${icon("Shirt")}</button>` : ""}
  `);
}

export function drawSamples() {
  render("#samples", html`${["shirt", "runner", "polo", "shorts", "tee"].map((key) => html`
    <button data-action="sample" data-key="${key}" aria-label="试算${catalog[key].name}" title="${catalog[key].name}">${photo(key)}</button>`)}
    <button data-action="catalog" title="更多单品" aria-label="更多单品">${icon("LayoutGrid")}</button>`);
}

export function drawLooks(state, scene, starred, fits = [], current) {
  render("#look-filters", ["全部", ...scenes].map((s) => tab("looks", s, s === scene)));
  $(".favorites").setAttribute("aria-pressed", String(starred));
  $("#favorites-count").textContent = state.savedLooks.length ? ` (${state.savedLooks.length})` : "";
  const order = fits.map(({ index }) => index);
  const rank = (i) => i === current && scene === "全部" && !starred ? 50 : order.includes(i) ? order.indexOf(i) :
    looks[i].scenes.includes(state.scene) ? 10 : 20;
  const results = looks.map((_, i) => i).sort((a, b) => rank(a) - rank(b)).flatMap((index) => {
    const look = looks[index];
    const saved = state.savedLooks.includes(index);
    if (starred && !saved || scene !== "全部" && !look.scenes.includes(scene)) return [];
    const fit = compose(state, { index });
    return [html`<article class="look">
      <button class="look-link" data-action="look" data-index="${index}" aria-label="查看${look.title}">
        ${portrait(index)}<span class="look-caption"><b>${look.title}</b>${icon("ArrowUpRight")}</span>
        <span class="look-note">${fit.complete ? fit.changed ? "可用衣橱替代" : "衣橱已齐" :
          `${fit.changed ? "可复用 " : "已有 "}${fit.owned}/${fit.total} · 还需约 ${money(fit.cost)}`}</span>
      </button>
      <button class="heart icon-button white-button" data-action="favorite" aria-label="收藏${look.title}" aria-pressed="${saved}" title="${saved ? "取消收藏" : "收藏"}" data-index="${index}">${icon("Heart")}</button>
    </article>`];
  });
  render("#look-grid", results.length ? results : empty("Heart", "暂无符合条件的收藏", html`<button class="secondary" data-action="all-looks">查看全部搭配</button>`));
}

function smallProduct(item, detail, extra, key = parseProduct(item.name).key) {
  return html`<div class="product-row">${garment(item, key)}
    <div class="row-copy"><strong>${item.name}</strong><span>${detail}</span></div>${extra}</div>`;
}
const tryItem = (key) => html`<button class="plain link" data-action="sample" data-key="${key}">试算 ${icon("ChevronRight")}</button>`;
export function compareView(result, state) {
  const { previous, delta, remaining, replaced, combined } = compareCandidate(result, state);
  const row = (item, name) => smallProduct(item, `${name} · 预计穿 ${item.wears} 次 · ¥${unitCost(item.price, item.wears)} / 次`, html`<b>${money(item.price)}</b>`);
  return html`${row(previous, "原清单")}${row(result.item, "当前试算")}
    <h3>${delta === 0 ? "两款价格相同" : (delta > 0 ? "换款多花 " : "换款节省 ") + money(Math.abs(delta))}</h3>
    <div class="summary-rows">${line("保持原样可用", money(remaining))}
    ${line(result.pending ? "更新后可用" : "替换后可用", money(replaced))}
    ${result.pending ? "" : line("都保留后可用", money(combined))}</div>
    ${replaced < 0 ? html`<p class="negative">更新后仍将超出预算 ${money(-replaced)}。</p>` : ""}
    <div class="confirm-actions">
      ${result.pending ? html`<button class="secondary" data-action="list">保留原价</button>` : html`<button class="secondary" data-action="add">都保留</button>`}
      <button class="primary" data-action="replace">${result.pending ? "更新清单" : "替换原款"}</button>
    </div>`;
}
export function catalogView() {
  return Object.entries(catalog).map(([key, item]) => smallProduct(item, `示例 ${money(item.price)} · ${item.scenes.join(" / ")}`, tryItem(key), key));
}
export function planView(state, scene, keys) {
  const rows = scenarioPlan(state, scene, keys);
  const available = rows.filter((row) => row.status === "可补充");
  return html`<div class="rows">${rows.map(({ item, key, status }) => smallProduct(item,
    status + (status === "衣橱已有" ? "" : " · " + money(item.price)), tryItem(key), key))}</div>
    ${help("匹配优先使用已有同款或同类。建议价为示例，按顺序排入剩余预算。")}
    <button class="primary wide" data-action="plan-add" ${available.length ? "" : "disabled"}>
      ${available.length ? `添加 ${available.length} 件 · ${money(available.reduce((sum, row) => sum + row.item.price, 0))}` : "暂无预算内缺项"}</button>`;
}

export function adviceView(result, state, status, advice, fit) {
  const options = fit ? fit.rows.filter((row) => !row.fixed && row.item)
    .map((row) => ({ item: row.item, status: row.label })) : outfitFor(result, state);
  return html`<h3>${result.item.name} · ${result.scene}</h3>
    <div class="rows">${options.map(({ item, status }) => smallProduct(item, status))}</div>
    <h3>试穿检查</h3><p>${result.check}</p>
    <h3>替代方案</h3><p>${result.alternative}</p>
    <div class="advice-area"><h3>${icon("Sparkles")} AI 造型师</h3>
    ${status === "ready" ? html`<p>${advice.outfit}</p><p>${advice.tipSource === "guide" ? "本地试穿提醒：" : ""}${advice.tip}</p>
      ${help("搭配由 Cloudflare Workers AI 生成，仅作参考。")}`
      : status === "loading" ? html`<p role="status">正在生成搭配建议…</p>`
        : html`${status === "limited" ? html`<p role="status">请求较多，请稍后再试。本地建议仍然可用。</p>`
          : status === "error" ? html`<p role="status">在线建议暂不可用，已保留本地搭配。</p>` : ""}
          ${help("仅向 Cloudflare Workers AI 发送品类、颜色、场景和偏好。商品原文、链接、价格和衣橱留在本机。")}
          <button class="primary wide" data-action="generate">${icon("Sparkles")}${status === "idle" ? "生成在线搭配" : "重试在线搭配"}</button>`}
    </div>`;
}

export function detailsView(result, state) {
  const { issues, item, after, score, ready, check, alternative, warnings, matches, pending, owned } = result;
  const labels = ["风格匹配", "场景适配", "复穿潜力", "预算余量"];
  return html`${ready ? html`<h3>${item.name} · ${score} 分</h3>
    <p>${result.reason}</p>
    ${Object.values(result.scores).map((value, i) => html`<div class="meter">
      <span>${labels[i]}</span><progress value="${value}" max="100" aria-label="${labels[i]}"></progress><b>${value}</b>
    </div>`)}
    <div class="summary-rows">${line("场景参考", !result.ref ? "缺少同类参考" : matches ? "符合常见场景" : "并非常见场景")}
      ${line("风格提醒", warnings.join("、") || "未发现强烈冲突")}
      ${line("本季当前可用", money(budgetPlan(state).remaining))}
      ${pending ? line("已在清单的价格", money(pending.price)) : ""}
      ${line(owned ? "已拥有，不重复扣减" : "按当前价格计入后", money(after))}</div>
    <h3>试穿检查</h3><p>${check}</p><h3>替代方案</h3><p>${alternative}</p>`
    : html`<p>${issues.join(" ")}</p>`}
    <h3>评分依据</h3>
    <p>风格看品类、配色和明显冲突。场景看常用场合和面料线索。复穿看预计次数、场景覆盖和相似款。预算看新增开销占可用金额的比例。</p>
    ${help("四项满分各 100。平衡权重为 3:3:2:2，舒适优先为 2:4:2:2，颜值优先为 4:2:2:2。分数是本地规则参考，不是购买成功率。已有、超预算和风格风险会优先影响结论。")}`;
}

export function listView(state) {
  const plan = budgetPlan(state);
  const paid = state.closet.filter((row) => row.purchased);
  return html`${heading("购物清单", html`<button class="primary" data-action="plan">${icon("ListChecks")}按场景补齐</button>`)}
    <section class="budget-band" aria-label="本季预算">
      <div class="budget-stats">
        <button class="plain" data-action="budget" title="编辑本季预算"><span>本季预算 ${icon("Pencil")}</span><strong>${money(state.budget)}</strong></button>
        <div><span>已买 · ${paid.length} 件</span><strong>${money(plan.spent)}</strong></div>
        <div><span>待买 · ${state.list.length} 件</span><strong>${money(plan.pending)}</strong></div>
        <div class="${plan.remaining < 0 ? "negative" : ""}"><span>${plan.remaining < 0 ? "已超预算" : "可用余额"}</span><strong>${money(Math.abs(plan.remaining))}</strong></div>
      </div>
      <progress aria-label="本季预算占用" max="${Math.max(1, state.budget)}" value="${plan.total}"></progress>
      ${plan.remaining < 0 ? html`<p class="negative">${plan.spent > state.budget ? "已买金额超出预算，建议暂停加购。" : `可先推迟低优先级单品，至少减少 ${money(-plan.remaining)}。`}</p>` : ""}
    </section>
    <div class="sub-heading"><h2>待购买</h2><button class="plain link" data-action="desk">${icon("Plus")}添加单品</button></div>
    ${state.list.length ? html`<ol class="rows shopping">${state.list.map((item, i) => html`<li>
      <span class="number">${String(i + 1).padStart(2, "0")}</span>
      ${smallProduct(item, `${money(item.price)} · 预计 ¥${unitCost(item.price, item.wears)} / 次`,
        html`<div class="actions">${i > 0 ? tool("promote", "ArrowUp", "提高优先级", i) : ""}
          ${tool("edit-list", "Pencil", "编辑候选", i)}${tool("remove-list", "Trash2", "移出清单", i)}
          <button class="secondary" data-action="purchase" data-index="${i}">${icon("Check")}已买</button></div>`)}
      </li>`)}</ol>` : empty("ShoppingBag", "还没有待买单品", html`<button class="secondary" data-action="catalog">浏览本季单品</button>`)}
    ${paid.length ? html`<h2 class="sub-heading">本季已买</h2><div class="rows">${paid.map((item) =>
      smallProduct(item, `${money(item.price)} · 已记入衣橱`, html`<button class="plain link" data-index="${state.closet.indexOf(item)}" data-action="undo-buy">撤销购买</button>`))}</div>` : ""}`;
}

export function closetView(state, filter, outfits) {
  const items = state.closet.filter((item) => filter === "全部" || item.category === filter);
  return html`${heading("我的衣橱", html`<div class="actions">
    <button class="plain link" data-action="today">${icon("WandSparkles")}今天怎么穿</button>
    <button class="secondary" data-action="bulk">${icon("ListChecks")}批量录入</button>
    <button class="primary" data-action="new-item">${icon("Plus")}录入单品</button></div>`)}
    ${outfits}
    <div class="filters category-filter" role="group" aria-label="衣橱品类">${["全部", ...categories].map((name) => tab("closet", name, filter === name))}
      <span>${items.length} 件</span></div>
    ${items.length ? html`<div class="closet-grid">${items.map((item) => {
      const price = unitCost(item.price, item.count);
      const i = state.closet.indexOf(item);
      return html`<article class="closet-item">
        <button class="closet-preview" data-action="style-item" data-index="${i}" aria-label="围绕${item.name}搭配">
          ${garment(item)}<span>${icon("Layers")}试搭</span>
        </button>
        <h3>${item.name}</h3><span>${item.purchased ? "本季已买" : item.category} · ${item.price ? money(item.price) : "价格未填"}</span>
        <p>穿过 ${item.count} 次 ${price ? `· ¥${price} / 次` : ""}</p>
        <div class="actions"><button class="secondary" data-action="wear" data-index="${i}">${icon("Plus")}穿一次</button>
          ${tool("edit-closet", "Pencil", "编辑衣物", i)}${tool("remove-closet", "Trash2", "删除衣物", i)}</div></article>`;
    })}</div>` : empty("Shirt", state.closet.length ? "这个品类还没有记录" : "从常穿的第一件开始", html`<button class="secondary" data-action="new-item">${icon("Plus")}录入已有单品</button>`)}
    ${help("未添加照片时显示同类示意。穿着成本按记录的价格和实际穿着次数计算。")}`;
}

export function guideView(state) {
  const guide = [
    ["上衣", "tops", "素色打底，领型做变化。", ["shirt", "polo", "tee"]],
    ["下装", "bottoms", "保持直筒轮廓，裤脚不堆积。", ["trousers", "shorts", "jeans"]],
    ["鞋履", "shoes", "灰银连接冷色，白鞋呼应内搭。", ["runner", "trainer"]],
    ["配饰", "accessories", "包和帽择一突出，减少标识。", ["tote", "cap"]],
  ];
  return html`${heading("风格指南", html`<button class="secondary" data-action="film">${icon("Play")}夏季短片</button>`)}
    <div class="guide-intro"><h2>Clean Tech Summer</h2><p>浅蓝与白色打底，深灰和靛蓝稳定轮廓，银色鞋履提亮。先看能反复穿的基础款，再用面料和结构拉开层次。</p></div>
    <div class="sub-heading"><h2>${state.scene}优先清单</h2><button class="plain link" data-action="plan">规划采购 ${icon("ArrowRight")}</button></div>
    <div class="strip">${essentials[state.scene].map((key) => html`<button data-action="sample" data-key="${key}">
      ${photo(key)}<b>${catalog[key].name}</b><span>${findItem(state.closet, catalog[key].name) ? "已拥有" : "参考 " + money(catalog[key].price)}</span></button>`)}</div>
    <h2 class="sub-heading">按品类选购</h2>
    <div class="guide-grid">${guide.map(([name, file, intro, keys]) => html`<section>
      <img loading="lazy" width="720" height="538" src="/assets/optimized/${file}-buy-types-720.jpg" alt="${name}款式参考">
      <h3>${name}</h3><p>${intro}</p>
      ${keys.map((key) => html`<details><summary>${catalog[key].name}</summary>
        <p>${catalog[key].check}</p><p>搜索词 · ${catalog[key].search}</p>${tryItem(key)}</details>`)}
    </section>`)}</div>
    <div class="guide-bottom"><section><h2>跑鞋选择</h2><p>型号仅供试穿比较，参考价不代表实时售价。</p>
      ${shoes.map(([model, detail], i) => html`<div class="shoe-row"><h3>${model}</h3><p>${detail}</p><button data-action="shoe" data-index="${i}" class="plain link">试算这款 ${icon("ArrowRight")}</button></div>`)}</section>
      <section><h2>购买避坑</h2><img loading="lazy" width="720" height="538" src="/assets/optimized/avoid-types-720.jpg" alt="高对比、堆叠等款式对比">
        ${pitfalls.map(([title, tip]) => html`<details><summary>${title}</summary><p>${tip}</p></details>`)}</section></div>`;
}

export function historyView(state) {
  return state.history.length ? html`${help("按当前衣橱和预算重新评估。最多保留 20 条。")}
    <div class="rows">${state.history.map((row, i) => {
      const item = parseProduct(row.input);
      const when = row.createdAt ? new Date(row.createdAt).toLocaleDateString("zh-CN") : "旧记录";
      return html`<div class="history-row">${smallProduct(item, `${row.scene} · ${money(row.price)} · ${row.verdict} · ${when}`,
        html`<button class="plain link" data-action="recall" data-index="${i}">重评 ${icon("ChevronRight")}</button>`, item.key)}
        <div class="feedback"><span>这次判断有用吗？</span>${[["yes", "ThumbsUp", "有用"], ["no", "ThumbsDown", "没用"]].map(([id, name, label]) => html`
          <button class="icon-button small" data-action="feedback" data-index="${i}" data-id="${id}" aria-label="${label}" title="${label}" aria-pressed="${row.feedback === id}">${icon(name)}</button>`)}
          ${tool("remove-history", "Trash2", "删除记录", i)}</div></div>`;
    })}</div><button class="plain danger" data-action="clear-history">清空历史</button>`
    : empty("History", "暂无已保存的决策", html`<button class="secondary" data-action="desk">去决策台</button>`);
}
