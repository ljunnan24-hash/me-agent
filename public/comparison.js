const byId = id => document.getElementById(id);
const pageSize = 10;
function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function button(text, action, style) {
  const el = element("button", style, text);
  el.type = "button";
  el.onclick = action;
  return el;
}
function answer(label, value, kind) {
  const box = element("article", "answer " + kind);
  box.append(element("h4", null, label), element("p", null, value));
  return box;
}
function choices(options) {
  const list = element("ol", "exam-options");
  list.type = "A";
  for (const option of options) list.append(element("li", null, option));
  return list;
}
function reviewerNote(original, modelLabel) {
  return original.replaceAll("你们", "双方").replaceAll("你", " Leo ")
    .replaceAll("候选", modelLabel).replace(/([，。；]) +/g, "$1").trim();
}
function itemDetail(group, item) {
  const content = element("div", "exam-detail");
  const decision = group.key === "decisions";
  if (item.scene) content.append(element("p", "case-scene", item.scene));
  if (item.task) content.append(element("p", "exam-task", item.task));
  if (item.options) {
    const options = element("details", "extra-detail");
    options.append(element("summary", null, "查看原题选项"), choices(item.options));
    content.append(options);
  }
  const grid = element("div", "answer-grid");
  const human = group.key === "diary" ? "后续日记记录" : "Leo 本人";
  grid.append(answer(human, item.human, "human"), answer(group.twin, item.twin, "twin"));
  if (decision) {
    content.append(grid, element("p", "exam-reason", reviewerNote(item.reason, "分身")));
    const control = element("details", "extra-detail");
    control.append(element("summary", null, "无档案对照 · 思路" + item.controlVerdict),
      answer("无档案对照", item.control, "control"), element("p", "exam-reason", reviewerNote(item.controlReason, "对照模型")));
    content.append(control);
  } else {
    grid.classList.add("short-answers");
    grid.append(answer("无档案对照", item.control, "control"));
    content.append(grid);
  }
  return content;
}

export function mountComparison() {
  const dialog = byId("compare-dialog"), strip = byId("compare-scores"), panel = byId("case-panel");
  let groups, loading = false, active = "decisions";
  const pages = new Map(), selected = new Map();
  function renderItems() {
    const group = groups.find(g => g.key === active);
    const page = pages.get(active) ?? 0;
    const count = Math.ceil(group.items.length / pageSize);
    const first = page * pageSize;
    const rows = group.items.slice(first, first + pageSize);
    const key = active + "/" + page;
    const defaultId = matchMedia("(max-width: 720px)").matches ? null : rows[0].id;
    const openId = selected.has(key) ? selected.get(key) : defaultId;
    const header = element("div", "exam-header");
    const title = element("h3", null, group.title);
    title.tabIndex = -1;
    header.append(title);
    if (count > 1) {
      const nav = element("nav", "exam-pager");
      nav.setAttribute("aria-label", group.title + "分页");
      const jump = n => {
        pages.set(active, n);
        renderItems();
        panel.querySelector("h3").focus({ preventScroll: true });
        dialog.scrollTop = 0;
      };
      const prev = button("上一页", () => jump(page - 1));
      const next = button("下一页", () => jump(page + 1));
      prev.disabled = page === 0;
      next.disabled = page + 1 === count;
      const select = element("select");
      select.setAttribute("aria-label", "跳到指定页");
      for (let i = 0; i < count; i++) select.append(new Option("第 " + (i + 1) + " / " + count + " 页", i));
      select.value = String(page);
      select.onchange = () => jump(Number(select.value));
      nav.append(prev, select, next);
      header.append(nav);
    }
    const list = element("div", "exam-list");
    for (const item of rows) {
      const detail = element("details", "exam-item");
      detail.name = "sealed-questions";
      const summary = element("summary", "exam-question");
      const result = (active === "decisions" ? "思路" : "选择") + item.verdict;
      summary.append(element("span", "exam-id", item.id), element("span", "exam-title", item.title),
        element("span", "exam-verdict " + (item.verdict === "一致" ? "same" : "diff"), result));
      const metadata = [item.theme, item.date].filter(Boolean).join(" · ");
      const body = itemDetail(group, item);
      if (metadata) body.prepend(element("p", "exam-meta", metadata));
      detail.append(summary, body);
      detail.open = item.id === openId;
      detail.addEventListener("toggle", () => {
        if (!list.isConnected) return;
        if (detail.open) selected.set(key, item.id);
        else if (selected.get(key) === item.id) selected.set(key, null);
      });
      list.append(detail);
    }
    const description = element("p", "exam-description", group.description);
    panel.replaceChildren(header, description, list);
  }

  function showGroup(key) {
    active = key;
    for (const card of strip.children) card.setAttribute("aria-pressed", String(card.dataset.group === key));
    renderItems();
  }
  async function open() {
    if (!dialog.open) dialog.showModal();
    if (groups || loading) return;
    loading = true;
    panel.textContent = "正在读取封卷…";
    try {
      const response = await fetch("/comparison.json", { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error("无法读取");
      const result = await response.json();
      strip.replaceChildren(...result.map(group => {
        const card = button("", () => showGroup(group.key), "score");
        card.dataset.group = group.key;
        const total = group.examTotal ?? group.items.length;
        const control = element("span", "score-control", "无档案对照 ");
        control.append(element("span", "score-control-value", group.controlHits + "/" + total));
        card.append(element("span", "score-name", group.title),
          element("span", "score-values", group.hits + "/" + total),
          control);
        return card;
      }));
      groups = result;
      showGroup(active);
    } catch {
      groups = null;
      strip.replaceChildren();
      panel.replaceChildren("封卷没加载上。", button("重试", open, "compare-retry"));
    } finally { loading = false; }
  }
  for (const id of ["compare-open", "chat-compare"]) {
    const trigger = byId(id);
    trigger.onclick = open;
    trigger.disabled = false;
  }
  byId("close-compare").onclick = () => dialog.close();
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
}
