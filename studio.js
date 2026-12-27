import { catalog, looks } from "./catalog.js";
import { budgetPlan, findItem, parseProduct } from "./decision-core.js";
import { compose, logged, resolveSlot } from "./outfits.js";
import { fitNote, garment, html, icon, kitPhotos, money, portrait, tool } from "./views.js";
import { explainFit, intentLabels } from "./stylist.js";

export function bulkView(state) {
  return html`<form id="bulk-form">
    <p class="hint">只勾选确实已有的款式，不计本季支出。清单单品请在购买后确认实付金额。</p>
    <div class="bulk-grid">${Object.entries(catalog).map(([key, item]) => {
      const owned = findItem(state.closet, item.name), pending = findItem(state.list, item.name);
      return html`<label>${garment(item, key)}
        <input type="checkbox" name="key" value="${key}" ${owned || pending ? "disabled" : ""} ${owned ? "checked" : ""}>
        <span>${item.name}</span>${owned || pending ? html`<small>${owned ? "已有" : "已在清单"}</small>` : ""}
      </label>`;
    })}</div>
    <div class="confirm-actions"><button type="submit" class="primary" disabled>录入衣橱</button></div>
  </form>`;
}

export function photoInput(photo) {
  return html`<div class="photo-field">
    <label>${photo ? html`<img class="photo personal" alt="单品照片预览" src="${photo}">` : icon("Camera")}
      ${photo ? "更换照片" : "添加照片"}<input type="file" accept="image/jpeg,image/png,image/webp" id="item-file" aria-label="单品照片">
    </label>
    ${photo ? tool("remove-photo", "X", "移除照片") : html`<span class="hint">可选，仅存本机</span>`}
  </div>`;
}

export function outfitsView(state) {
  if (!state.outfits.length && !state.wearLog.length) return "";
  return html`<section class="my-looks"><div class="title-line"><h2>我的搭配 · ${state.outfits.length}</h2>
    ${state.wearLog.length ? html`<button class="plain link" data-action="logs">${icon("CalendarDays")}穿着记录 (${state.wearLog.length})</button>` : ""}</div>
    ${state.outfits.length ? html`<div class="saved-fits">${state.outfits.map((saved, id) => {
      const fit = compose(state, { index: saved.index, saved });
      return html`<article>
        <button data-action="saved-fit" data-index="${id}" class="saved-preview">
          ${kitPhotos(fit)}<b>${looks[saved.index].title}</b><span>${fitNote(fit)}</span>
        </button>
        <div class="actions">
          ${fit.complete ? html`<button class="plain link" data-action="wear-saved" data-index="${id}" ${logged(state, fit) ? "disabled" : ""}>
            ${icon("CalendarCheck")}${logged(state, fit) ? "今天已穿" : "今天穿这套"}</button>`
          : html`<button class="plain link" data-action="saved-fit" data-index="${id}">调整搭配${icon("ChevronRight")}</button>`}
          ${tool("delete-fit", "Trash2", "移除搭配", id)}
        </div>
      </article>`;
    })}</div>` : ""}
  </section>`;
}

export function logsView(state) {
  return html`<p class="hint">最近 90 次整套穿着 · 按本机日期记录</p>
    ${state.wearLog.map((entry, index) => html`<div class="row">
      <div class="row-copy"><strong>${entry.date} · ${looks[entry.index].title}</strong>
        <span>${entry.names.join(" + ")}</span></div>
      ${tool("undo-wear", "Undo2", "撤销这次穿着", index)}
    </div>`)}`;
}

function slot(row, i) {
  const { item, fixed, optional, changed, key, status } = row;
  const choice = item || catalog[key];
  return html`<div class="product-row slot ${status}">
    ${item ? garment(item) : html`<span class="photo placeholder">${icon(optional ? "Minus" : "Plus")}</span>`}
    <div class="row-copy">
      <strong>${item ? item.name : optional ? "不搭" + choice.name : "缺少" + choice.category}</strong>
      <span>${row.skip ? "可选" : row.label}${status === "extra" || status === "pending" ? " · " + money(item.price) : ""}
        ${fixed ? " · 当前单品" : changed && item ? " · 替代款" : ""}</span>
    </div>
    ${fixed ? html`<span class="locked" title="已固定">${icon("LockKeyhole")}</span>`
      : tool("swap", "ArrowLeftRight", "更换" + choice.name, i)}
  </div>`;
}

export function studioView(state, fit, cycle, editing) {
  const { index, ownedOnly, complete, extra, pending, cost, remaining, rows } = fit;
  const look = looks[index];
  const fresh = rows.filter((row) => row.status === "extra");
  const missing = fit.missing.map((row) => catalog[row.key].category);
  const saved = logged(state, fit);
  const available = budgetPlan(state).remaining;
  const over = remaining < 0 && extra > 0;
  const projection = fresh.length && cost !== null ? html`<span class="${over ? "negative" : ""}">
    ${over ? "超出预算 " + money(-remaining) : "加入后可用 " + money(remaining)}</span>` : "";
  return html`<div class="look-detail">
    <div class="inspiration">
      ${portrait(index, true)}
      <div class="title-line"><span class="kicker">LOOK 0${index + 1} / ${look.scenes.join(" · ")}</span>
        ${cycle ? html`<button class="plain link" data-action="fit-next">${icon("RefreshCw")}换一套</button>` : ""}</div>
      <p>${fit.changed ? "原图参考：" : ""}${look.detail}</p>
    </div>
    <div class="composition">
      <div class="title-line"><b>已有 ${fit.owned}/${fit.total} 件</b>
        <div class="segmented" role="group" aria-label="搭配范围">
          <button data-action="mix" aria-pressed="${!ownedOnly}">优先已有</button>
          <button data-action="owned-only" aria-pressed="${ownedOnly}">只用衣橱</button>
        </div>
      </div>
      <div class="rows">${rows.map(slot)}</div>
      <div class="fit-cost" aria-live="polite">
        <div class="title-line"><strong>${missing.length ? "缺少" + missing.join("、") :
          complete ? "衣橱已齐 · 无需添购" : cost === null ? "价格待补充" : "整套还需 " + money(cost)}</strong>${projection}</div>
        ${complete ? "" : missing.length ? html`<p>仅使用已录入的衣物，包帽和内搭可以省去。</p>` :
          html`<p>清单待付 ${money(pending)} · 新增 ${cost === null ? "待定" : money(extra)} · 本季可用 ${money(available)}</p>`}
      </div>
      <div class="studio-actions">
        ${missing.length ? html`<button class="primary" data-action="bulk">${icon("ListChecks")}录入已有衣物</button>` :
          complete ? html`<button class="primary" data-action="wear-fit" ${saved ? "disabled" : ""}>${icon("CalendarCheck")}${saved ? "今天已穿" : "今天穿这套"}</button>` :
          !fresh.length ? html`<button class="primary" data-action="list">查看购物清单</button>` :
          cost === null ? html`<button class="secondary" data-action="close">返回补充价格</button>` :
          html`<button class="primary" data-action="plan-add" ${over ? "disabled" : ""}>
            ${over ? "预算不足" : "加清单 · " + money(extra)}</button>`}
        ${!missing.length ? html`<button class="secondary" data-action="save-fit">${icon("Bookmark")}${editing ? "更新搭配" : "保存搭配"}</button>
          ${tool("poster", "ImageDown", "下载搭配图，含所选本机照片")}` : ""}
      </div>
    </div>
  </div>`;
}

export function swapView(state, row, options) {
  const current = row.item;
  const before = row.status === "owned" || row.skip ? 0 : current?.price;
  return html`${row.status === "pending" ? html`<p class="hint">仅比较本套还需支付的金额。换款不移除清单里的原款。</p>` : ""}
    <div class="rows">
    ${row.optional ? html`<button class="swap-choice product-row" data-action="choose" data-index="-1">
      <span class="photo placeholder">${icon("Minus")}</span><strong>省去${catalog[row.key].name}</strong></button>` : ""}
    ${options.map((item, i) => {
      const info = resolveSlot(state, item);
      const after = info.status === "owned" ? 0 : item.price;
      const delta = before != null && after != null ? after - before : 0;
      return html`<button class="swap-choice product-row" data-action="choose" data-index="${i}">
        ${garment(item, parseProduct(item.name).key)}
        <span class="row-copy"><strong>${item.name}</strong><span>${info.label}${info.status === "owned" ? "" : " · " + money(item.price)}
          ${delta ? html`<b class="${delta < 0 ? "saving" : ""}"> · ${delta < 0 ? "少付" : "多付"} ${money(Math.abs(delta))}</b>` : ""}</span></span>
        ${current && findItem([current], item.name) ? icon("Check") : icon("ChevronRight")}
      </button>`;
    })}
    ${!options.length ? html`<p>衣橱里还没有可换的${catalog[row.key].category}。</p>` : ""}
  </div><div class="confirm-actions"><button class="secondary" data-action="back-fit">返回试搭</button></div>`;
}

export function stylistView(intent, answer, error, canUndo) {
  const { picks, reason } = answer;
  const prompts = ["通勤，不要短裤", "高温，穿白 T", "约会穿黑色 Polo", "只用衣橱"];
  return html`<form id="stylist-form">
    <div class="ask">
      <input type="text" name="intent" required autocomplete="off" maxlength="120" aria-label="穿搭要求"
        placeholder="例如：通勤，新增 500 元内">
      <button type="submit" class="primary" title="生成搭配" aria-label="生成搭配">${icon("ArrowUp")}</button>
    </div>
    ${error ? html`<p class="negative" role="alert">${error}</p>` : ""}
    <div class="suggestions">${prompts.map((text, i) =>
      html`<button type="button" data-action="suggest" data-index="${i}" data-text="${text}">${text}</button>`)}
    </div>
  </form>
  <div class="title-line intent-line">
    <strong>${intentLabels(intent).join(" · ")}</strong>
    <div class="actions">${canUndo ? tool("undo-intent", "Undo2", "撤销上个条件") : ""}
      ${tool("clear-intent", "RotateCcw", "重置条件")}</div>
  </div>
  ${reason ? html`<div class="no-outfits" role="status">
    <p>${reason}</p><div class="actions">
      <button class="primary" data-action="bulk">${icon("ListChecks")}录入已有衣物</button>
      <button class="secondary" data-action="clear-intent">重置条件</button>
    </div></div>` :
    html`<div class="recommendations">${picks.map((fit, i) => {
      const look = looks[fit.index];
      const items = fit.rows.filter((row) => row.item);
      const names = items.map((row) => row.item.name);
      return html`<button data-action="try-pick" data-index="${i}">
        <span class="pick-image">${portrait(fit.index, true)}
          ${fit.changed ? html`<span>版型参考</span>` : ""}</span>
        <span class="pick-info"><span class="look-caption"><b>${look.title}</b>${icon("ArrowUpRight")}</span>
          ${kitPhotos(fit)}
          <span class="pick-copy">${names.join(" + ")}</span>
          <span class="fit-why">${explainFit(fit, intent.scene)}</span>
          <strong>${fit.complete ? "衣橱已齐 · 直接穿" : "新增 " + money(fit.extra) + (fit.pending ? " · 清单待付 " + money(fit.pending) : "")}</strong>
        </span>
      </button>`;
    })}</div>`}
  <p class="hint">本机选搭 · 款式和场景按已识别条件匹配。图片为版型参考，金额按清单和示例价估算。</p>`;
}
