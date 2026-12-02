(function (root, factory) {
  const policy = factory(
    typeof require === "function" ? require("./rich-note-policy.js") : root.RichNotePolicy
  );
  if (typeof module === "object" && module.exports) module.exports = policy;
  root.RichExportPolicy = policy;
})(typeof globalThis !== "undefined" ? globalThis : window, function (RichNotePolicy) {
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderRichContent(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (RichNotePolicy?.containsMarkup?.(raw)) {
      return RichNotePolicy.sanitizeNoteHtml(raw);
    }
    return escapeHtml(raw).replace(/\r?\n/g, "<br>");
  }

  function statusLabel(status) {
    return {
      unplanned: "未计划",
      planned: "计划中",
      in_progress: "进行中",
      tracking: "待跟踪",
      done: "已完成",
      closed: "已关闭"
    }[status] || String(status || "计划中");
  }

  function priorityLabel(priority) {
    return {
      general_daily: "一般日常",
      kpi: "KPI",
      follow_up: "跟踪关注",
      important_urgent: "重要紧急",
      paused: "中止暂停",
      monthly_fixed: "每月例行"
    }[priority] || "一般日常";
  }

  function formatHour(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "";
    const h = Math.floor(num);
    const m = Math.round((num - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function isMeetingEntry(entry) {
    if (!entry) return false;
    return entry.entryType === "calendar" || entry.category === "meeting";
  }

  function ensureHtmlPath(filePath) {
    const target = String(filePath || "");
    return /\.html?$/i.test(target) ? target : `${target}.html`;
  }

  function dateKeyFromAny(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return "";
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function inPeriod(dateKey, start, end) {
    if (!dateKey) return false;
    if (start && dateKey < start) return false;
    if (end && dateKey > end) return false;
    return true;
  }

  function resolveExportPeriodPreset(preset = "all", referenceDateKey = "") {
    if (preset === "all") return { preset: "all", start: "", end: "", label: "全部期间" };
    const refKey = dateKeyFromAny(referenceDateKey) || dateKeyFromAny(new Date().toISOString());
    const [year, month, day] = refKey.split("-").map(Number);
    const ref = new Date(year, (month || 1) - 1, day || 1);
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (preset === "week") {
      const dow = ref.getDay();
      const start = new Date(ref);
      start.setDate(ref.getDate() - (dow === 0 ? 6 : dow - 1));
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { preset: "week", start: fmt(start), end: fmt(end), label: `${fmt(start)} 至 ${fmt(end)}` };
    }
    if (preset === "month") {
      const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
      const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
      return { preset: "month", start: fmt(start), end: fmt(end), label: `${fmt(start)} 至 ${fmt(end)}` };
    }
    return { preset: "custom", start: refKey, end: refKey, label: `${refKey} 至 ${refKey}` };
  }

  function filterExportDataByPeriod({ tasks = [], schedules = [], notes = [], data = null, period = null } = {}) {
    const start = dateKeyFromAny(period?.start);
    const end = dateKeyFromAny(period?.end);
    if (!start && !end) {
      return { tasks, schedules, notes, data, period: null };
    }
    const filteredSchedules = (Array.isArray(schedules) ? schedules : []).filter(entry =>
      inPeriod(dateKeyFromAny(entry?.date), start, end)
    );
    const linkedTaskIds = new Set(
      filteredSchedules.map(entry => entry?.taskId).filter(Boolean)
    );
    const filteredTasks = (Array.isArray(tasks) ? tasks : []).filter(task => {
      if (!task) return false;
      if (linkedTaskIds.has(task.id)) return true;
      const dates = [
        dateKeyFromAny(task.planDate),
        dateKeyFromAny(task.dueDate),
        dateKeyFromAny(task.startedAt),
        dateKeyFromAny(task.startOverrideAt),
        dateKeyFromAny(task.completedAt),
        dateKeyFromAny(task.createdAt || task.createdAtIso)
      ];
      return dates.some(key => inPeriod(key, start, end));
    });
    const filteredNotes = (Array.isArray(notes) ? notes : []).filter(item =>
      inPeriod(dateKeyFromAny(item?.date), start, end)
    );
    let filteredStore = data;
    if (data && typeof data === "object") {
      filteredStore = {};
      Object.entries(data).forEach(([key, value]) => {
        if (key === "__meta") {
          filteredStore[key] = value;
          return;
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(key) && inPeriod(key, start, end)) {
          filteredStore[key] = value;
        }
      });
    }
    return {
      tasks: filteredTasks,
      schedules: filteredSchedules,
      notes: filteredNotes,
      data: filteredStore,
      period: {
        start: start || "",
        end: end || "",
        label: start && end ? `${start} 至 ${end}` : (start ? `${start} 起` : `截至 ${end}`)
      }
    };
  }

  function renderTaskCard(task, parentTitleMap) {
    const parentName = task.parentId ? (parentTitleMap.get(task.parentId) || task.parentId) : "";
    const bgHtml = renderRichContent(task.businessBackground);
    const deliveryHtml = renderRichContent(task.deliveryNote);
    const reasonHtml = renderRichContent(task.problemReason);
    const descHtml = renderRichContent(task.description);
    const searchText = [
      task.title,
      task.owner,
      parentName,
      statusLabel(task.status),
      priorityLabel(task.priority),
      RichNotePolicy?.plainTextFromNote?.(task.businessBackground || "") || "",
      RichNotePolicy?.plainTextFromNote?.(task.deliveryNote || "") || ""
    ].join(" ").toLowerCase();

    return `<article class="card" data-kind="task" data-search="${escapeHtml(searchText)}">
      <div class="card-head">
        <h3>${escapeHtml(task.title || "未命名任务")}</h3>
        <div class="badges">
          <span class="badge status-${escapeHtml(task.status || "planned")}">${escapeHtml(statusLabel(task.status))}</span>
          <span class="badge">${escapeHtml(priorityLabel(task.priority))}</span>
          ${Number.isFinite(Number(task.progress)) ? `<span class="badge">进度 ${Math.round(Number(task.progress))}%</span>` : ""}
          ${Number(task.workHours) > 0 ? `<span class="badge">投入 ${Number(task.workHours).toFixed(1)}h</span>` : ""}
        </div>
      </div>
      <div class="meta">
        ${task.owner ? `<span>责任人：${escapeHtml(task.owner)}</span>` : ""}
        ${parentName ? `<span>上级：${escapeHtml(parentName)}</span>` : ""}
        ${task.dueDate ? `<span>截止：${escapeHtml(task.dueDate)}${task.dueTime ? ` ${escapeHtml(task.dueTime)}` : ""}</span>` : ""}
        ${task.startedAt ? `<span>实际开始：${escapeHtml(String(task.startedAt).slice(0, 16).replace("T", " "))}</span>` : ""}
        ${task.completedAt ? `<span>完成/关闭：${escapeHtml(String(task.completedAt).slice(0, 16).replace("T", " "))}</span>` : ""}
      </div>
      ${bgHtml ? `<section class="rich-block"><h4>背景与说明</h4><div class="rich-body">${bgHtml}</div></section>` : ""}
      ${deliveryHtml ? `<section class="rich-block"><h4>进度说明 / 交付记录</h4><div class="rich-body">${deliveryHtml}</div></section>` : ""}
      ${reasonHtml ? `<section class="rich-block"><h4>问题原因</h4><div class="rich-body">${reasonHtml}</div></section>` : ""}
      ${descHtml ? `<section class="rich-block"><h4>补充说明</h4><div class="rich-body">${descHtml}</div></section>` : ""}
    </article>`;
  }

  function renderMeetingCard(entry) {
    const minutesHtml = renderRichContent(entry.meetingMinutes);
    const noteHtml = renderRichContent(entry.note);
    const timeRange = `${formatHour(entry.start)}–${formatHour(entry.end)}`;
    const searchText = [
      entry.date,
      entry.title,
      entry.owner,
      entry.note,
      RichNotePolicy?.plainTextFromNote?.(entry.meetingMinutes || "") || ""
    ].join(" ").toLowerCase();

    return `<article class="card" data-kind="meeting" data-search="${escapeHtml(searchText)}">
      <div class="card-head">
        <h3>${escapeHtml(entry.title || "未命名会议")}</h3>
        <div class="badges">
          <span class="badge status-meeting">${escapeHtml(entry.date || "")} ${escapeHtml(timeRange)}</span>
          ${Number(entry.durationHours || entry.plannedDurationHours) > 0 ? `<span class="badge">${Number(entry.durationHours || entry.plannedDurationHours).toFixed(1)}h</span>` : ""}
        </div>
      </div>
      <div class="meta">
        ${entry.owner ? `<span>参会人：${escapeHtml(entry.owner)}</span>` : ""}
      </div>
      ${noteHtml ? `<section class="rich-block"><h4>议程 / 备注</h4><div class="rich-body">${noteHtml}</div></section>` : ""}
      ${minutesHtml
        ? `<section class="rich-block minutes-block"><h4>会议结论与纪要</h4><div class="rich-body">${minutesHtml}</div></section>`
        : `<p class="empty-inline">暂未填写会议结论与纪要</p>`}
    </article>`;
  }

  function buildRichHtmlReport(data = {}) {
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const schedules = Array.isArray(data.schedules) ? data.schedules : [];
    const notes = Array.isArray(data.notes) ? data.notes : [];
    const exportedAt = String(data.exportedAt || new Date().toISOString()).slice(0, 19).replace("T", " ");
    const periodLabel = data.period?.label
      || (data.period?.start || data.period?.end
        ? `${data.period?.start || "起"} 至 ${data.period?.end || "止"}`
        : "全部期间");

    const parentTitleMap = new Map();
    tasks.forEach(task => {
      if (task?.id && task?.title) parentTitleMap.set(task.id, task.title);
    });

    const meetings = schedules
      .filter(isMeetingEntry)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || Number(b.start || 0) - Number(a.start || 0));

    const sortedTasks = [...tasks].sort((a, b) => {
      const rank = status => ({ in_progress: 0, tracking: 1, planned: 2, unplanned: 3, done: 4, closed: 5 }[status] ?? 9);
      return rank(a.status) - rank(b.status)
        || String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999"));
    });

    const sortedSchedules = [...schedules].sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || "")) || Number(b.start || 0) - Number(a.start || 0)
    );

    const sortedNotes = [...notes].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const taskCards = sortedTasks.length
      ? sortedTasks.map(task => renderTaskCard(task, parentTitleMap)).join("\n")
      : `<p class="empty">暂无任务记录</p>`;

    const meetingCards = meetings.length
      ? meetings.map(renderMeetingCard).join("\n")
      : `<p class="empty">暂无会议记录</p>`;

    const scheduleRows = sortedSchedules.length
      ? sortedSchedules.map(entry => {
        const minutesPreview = RichNotePolicy?.summaryTextFromNote?.(entry.meetingMinutes || "") || "";
        return `<tr>
          <td>${escapeHtml(entry.date || "")}</td>
          <td>${escapeHtml(formatHour(entry.start))}–${escapeHtml(formatHour(entry.end))}</td>
          <td>${escapeHtml(isMeetingEntry(entry) ? "会议" : "任务投入")}</td>
          <td>${escapeHtml(entry.title || "")}</td>
          <td>${escapeHtml(entry.owner || "")}</td>
          <td>${Number(entry.durationHours || entry.plannedDurationHours || 0).toFixed(1)}h</td>
          <td>${escapeHtml(entry.note || "")}</td>
          <td>${escapeHtml(minutesPreview)}</td>
        </tr>`;
      }).join("\n")
      : `<tr><td colspan="8" class="empty">暂无日程记录</td></tr>`;

    const noteCards = sortedNotes.length
      ? sortedNotes.map(item => `<article class="card" data-kind="note" data-search="${escapeHtml(`${item.date} ${item.note}`.toLowerCase())}">
          <div class="card-head"><h3>${escapeHtml(item.date || "")}</h3></div>
          <div class="rich-body">${renderRichContent(item.note)}</div>
        </article>`).join("\n")
      : `<p class="empty">暂无每日备注</p>`;

    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>今日日程 · 富文本工作报告</title>
<style>
  :root {
    --bg: #f6f7f4;
    --card: #ffffff;
    --ink: #1e2a24;
    --muted: #5c6b63;
    --line: #dfe5df;
    --accent: #3c6655;
    --accent-soft: #e7f0eb;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Microsoft YaHei", "PingFang SC", system-ui, -apple-system, sans-serif;
    background: var(--bg);
    color: var(--ink);
    line-height: 1.6;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: rgba(255, 255, 255, .94);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--line);
    padding: 16px 24px;
  }
  .header-inner {
    max-width: 1080px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }
  h1 { margin: 0; font-size: 20px; }
  .subtitle { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .toolbar input {
    padding: 7px 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    font-size: 13px;
    min-width: 220px;
  }
  .tab-btn, .print-btn {
    padding: 7px 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: #fff;
    color: var(--ink);
    cursor: pointer;
    font-size: 13px;
  }
  .tab-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }
  .print-btn { background: var(--accent-soft); border-color: #c7dcd0; color: var(--accent); font-weight: 600; }
  main { max-width: 1080px; margin: 20px auto 48px; padding: 0 24px; }
  .summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }
  .summary-item {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 12px 16px;
  }
  .summary-item small { display: block; color: var(--muted); font-size: 12px; }
  .summary-item strong { font-size: 22px; color: var(--accent); }
  .section { margin-bottom: 28px; }
  .section.hidden { display: none; }
  .section-title { font-size: 17px; margin: 0 0 12px; padding-bottom: 6px; border-bottom: 2px solid var(--accent-soft); }
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 16px 18px;
    margin-bottom: 12px;
    page-break-inside: avoid;
  }
  .card.is-hidden { display: none; }
  .card-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; align-items: baseline; }
  .card-head h3 { margin: 0; font-size: 15px; }
  .badges { display: flex; flex-wrap: wrap; gap: 6px; }
  .badge { font-size: 12px; padding: 2px 8px; border-radius: 999px; background: #eef2ef; color: #36473f; }
  .badge.status-in_progress { background: #e1f2eb; color: #245743; }
  .badge.status-meeting { background: #f8eedb; color: #7b531c; }
  .badge.status-done, .badge.status-closed { background: #eceef0; color: #5b646c; }
  .meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--muted); margin-top: 6px; }
  .rich-block { margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--line); }
  .rich-block h4 { margin: 0 0 6px; font-size: 12px; color: var(--accent); letter-spacing: .02em; }
  .minutes-block { background: #fbfcf9; padding: 10px 12px; border-radius: 8px; border: 1px solid #e7ede7; }
  .rich-body { font-size: 13.5px; word-break: break-word; }
  .rich-body img { display: block; max-width: 100%; height: auto; margin: 8px 0; border-radius: 8px; border: 1px solid var(--line); }
  .rich-body ul, .rich-body ol { margin: 6px 0; padding-left: 20px; }
  .rich-body blockquote { margin: 6px 0; padding: 6px 12px; border-left: 3px solid var(--accent); background: #f2f6f3; }
  .empty, .empty-inline { color: var(--muted); font-size: 13px; }
  table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; font-size: 13px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
  th { background: var(--accent); color: #fff; font-weight: 600; }
  @media print {
    header { position: static; border-bottom: 1px solid #ccc; }
    .toolbar { display: none; }
    .section.hidden { display: block !important; }
    body { background: #fff; }
  }
</style>
</head>
<body>
<header>
  <div class="header-inner">
    <div>
      <h1>今日日程 · 富文本工作报告</h1>
      <p class="subtitle">导出期间：${escapeHtml(periodLabel)} ｜ 导出时间：${escapeHtml(exportedAt)}（单文件含全部富文本与内嵌截图，可直接打印为 PDF）</p>
    </div>
    <div class="toolbar">
      <input id="searchBox" type="search" placeholder="搜索任务、会议纪要、责任人…" />
      <button type="button" class="tab-btn active" data-tab="all">全部</button>
      <button type="button" class="tab-btn" data-tab="meetings">会议纪要 (${meetings.length})</button>
      <button type="button" class="tab-btn" data-tab="tasks">任务清单 (${sortedTasks.length})</button>
      <button type="button" class="tab-btn" data-tab="schedules">日程表 (${sortedSchedules.length})</button>
      <button type="button" class="print-btn" onclick="window.print()">打印 / 另存 PDF</button>
    </div>
  </div>
</header>
<main>
  <section class="summary-grid">
    <div class="summary-item"><small>会议记录</small><strong>${meetings.length}</strong></div>
    <div class="summary-item"><small>任务总数</small><strong>${sortedTasks.length}</strong></div>
    <div class="summary-item"><small>日程记录</small><strong>${sortedSchedules.length}</strong></div>
    <div class="summary-item"><small>每日备注</small><strong>${sortedNotes.length}</strong></div>
  </section>

  <section class="section" data-section="meetings">
    <h2 class="section-title">会议结论与纪要（${meetings.length}）</h2>
    ${meetingCards}
  </section>

  <section class="section" data-section="tasks">
    <h2 class="section-title">任务清单与进度记录（${sortedTasks.length}）</h2>
    ${taskCards}
  </section>

  <section class="section" data-section="schedules">
    <h2 class="section-title">日程记录明细（${sortedSchedules.length}）</h2>
    <table>
      <thead>
        <tr>
          <th>日期</th><th>时段</th><th>类型</th><th>事项</th><th>参会人</th><th>工时</th><th>备注</th><th>会议结论与纪要</th>
        </tr>
      </thead>
      <tbody>${scheduleRows}</tbody>
    </table>
  </section>

  ${sortedNotes.length ? `<section class="section" data-section="notes">
    <h2 class="section-title">每日备注（${sortedNotes.length}）</h2>
    ${noteCards}
  </section>` : ""}
</main>
<script>
(function(){
  var buttons = document.querySelectorAll('.tab-btn');
  var sections = document.querySelectorAll('.section');
  var search = document.getElementById('searchBox');
  buttons.forEach(function(btn){
    btn.addEventListener('click', function(){
      buttons.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      var tab = btn.getAttribute('data-tab');
      sections.forEach(function(sec){
        sec.classList.toggle('hidden', tab !== 'all' && sec.getAttribute('data-section') !== tab);
      });
    });
  });
  if (search) {
    search.addEventListener('input', function(){
      var q = (search.value || '').trim().toLowerCase();
      document.querySelectorAll('.card').forEach(function(card){
        var hay = card.getAttribute('data-search') || '';
        card.classList.toggle('is-hidden', Boolean(q) && hay.indexOf(q) === -1);
      });
    });
  }
})();
</script>
</body>
</html>`;
  }

  return {
    ensureHtmlPath,
    resolveExportPeriodPreset,
    filterExportDataByPeriod,
    renderRichContent,
    buildRichHtmlReport
  };
});
