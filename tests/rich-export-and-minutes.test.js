const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ExcelJS = require("exceljs");
const RichNotePolicy = require("../rich-note-policy.js");
const RichExportPolicy = require("../rich-export-policy.js");
const ExcelExportPolicy = require("../excel-export-policy.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");

// 1. Rich note formatting, image extraction, and lossless append
const imgSrc = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const rawRich = `<div><strong>结论</strong><ul><li>完成评审</li></ul><script>alert(1)</script><img src="${imgSrc}" alt="board"></div>`;
const cleaned = RichNotePolicy.sanitizeNoteHtml(rawRich);
assert.match(cleaned, /<strong>结论<\/strong>/);
assert.match(cleaned, /<li>完成评审<\/li>/);
assert.doesNotMatch(cleaned, /<script/i);
assert.equal(RichNotePolicy.extractInlineImages(cleaned).length, 1);
assert.match(RichNotePolicy.summaryTextFromNote(cleaned), /\[含 1 张图片\]/);

const appendedRich = RichNotePolicy.appendRichNote(cleaned, "<div><strong>二次更新</strong>：已上线</div>", { prefix: "【12-01 12:30】" });
assert.equal(appendedRich.changed, true);
assert.equal(RichNotePolicy.extractInlineImages(appendedRich.value).length, 1, "appending progress must keep previous inline images");
assert.match(appendedRich.value, /【12-01 12:30】/);
assert.match(appendedRich.value, /二次更新/);

const appendedPlain = RichNotePolicy.appendRichNote("旧进度", "新进度", { prefix: "【12-01 12:30】" });
assert.equal(appendedPlain.value, "旧进度\n【12-01 12:30】 新进度");

// 2. Single-file HTML rich export
const exportData = {
  exportedAt: "2026-12-01T04:30:00.000Z",
  tasks: [{
    id: "t1",
    title: "核心交付",
    status: "in_progress",
    priority: "kpi",
    progress: 50,
    owner: "张三",
    dueDate: "2026-12-05",
    workHours: 2.5,
    businessBackground: cleaned,
    deliveryNote: appendedRich.value
  }],
  schedules: [{
    date: "2026-12-01",
    start: 10,
    end: 11,
    entryType: "calendar",
    category: "meeting",
    title: "方案定稿会",
    owner: "张三、李四",
    note: "评审核心架构",
    meetingMinutes: cleaned,
    durationHours: 1,
    plannedDurationHours: 1
  }],
  notes: [{ date: "2026-12-01", note: "重点推进交付" }]
};

const reportHtml = RichExportPolicy.buildRichHtmlReport(exportData);
assert.match(reportHtml, /今日日程 · 富文本工作报告/);
assert.match(reportHtml, /方案定稿会/);
assert.match(reportHtml, /会议结论与纪要/);
assert.match(reportHtml, /<strong>结论<\/strong>/);
assert.match(reportHtml, /data:image\/png;base64,/);
assert.doesNotMatch(reportHtml, /<script>alert\(1\)<\/script>/i);
assert.equal(RichExportPolicy.ensureHtmlPath("D:/out/report"), "D:/out/report.html");

// 3. UI & IPC wiring checks
assert.match(html, /id="entryMeetingMinutes"/, "meeting dialog must expose rich meeting minutes editor");
assert.match(html, /data-auto-ocr="1"/, "meeting minutes editor must auto-OCR pasted screenshots");
assert.match(html, /data-ocr-as-minutes="1"/, "meeting OCR text must be stored as minutes");
assert.match(html, /会议内容与纪要/, "meeting primary field must be rich content + minutes");
assert.match(html, /id="taskDeliveryNote"[^>]*contenteditable="true"/s, "task deliveryNote must be rich contenteditable");
assert.match(html, /id="progressQuickNote"[^>]*contenteditable="true"/s, "progressQuickNote must be rich contenteditable");
assert.match(html, /<option value="html">/, "export dialog must offer rich HTML export");
assert.match(html, /id="exportRangePreset"/, "export dialog must offer export period preset");
assert.match(html, /id="exportPeriodStart"/, "export dialog must expose export start date");
assert.match(html, /id="exportPeriodEnd"/, "export dialog must expose export end date");
assert.match(app, /ingestImagesIntoRichNote/, "rich editors must share paste/drop image ingest + OCR");
assert.match(
  app,
  /getElementById\("entryNoteField"\)\?\.classList\.toggle\("hidden", isMeeting\)/,
  "meeting dialog hides plain note in favor of rich minutes"
);
assert.match(app, /识别并写入纪要/, "meeting OCR button must say it writes minutes");
assert.match(
  app,
  /derive from rich minutes when empty/,
  "saving a meeting derives schedule-block note from rich minutes when empty"
);
assert.match(app, /【会议纪要】/, "OCR for meetings must label extracted text as 会议纪要");

// 3b. Period filtering checks
const weekPreset = RichExportPolicy.resolveExportPeriodPreset("week", "2026-12-01");
assert.equal(weekPreset.start, "2026-11-30");
assert.equal(weekPreset.end, "2026-12-06");
const monthPreset = RichExportPolicy.resolveExportPeriodPreset("month", "2026-12-01");
assert.equal(monthPreset.start, "2026-12-01");
assert.equal(monthPreset.end, "2026-12-31");

const scoped = RichExportPolicy.filterExportDataByPeriod({
  tasks: [
    ...exportData.tasks,
    { id: "t_old", title: "十月旧任务", planDate: "2026-10-01", dueDate: "2026-10-10", createdAt: "2026-10-01T01:00:00.000Z" }
  ],
  schedules: [
    ...exportData.schedules,
    { date: "2026-10-05", start: 9, end: 10, title: "十月例会", entryType: "calendar" }
  ],
  notes: [
    ...exportData.notes,
    { date: "2026-10-05", note: "十月备注" }
  ],
  data: {
    __meta: { version: 1 },
    "2026-10-05": { tasks: [], entries: [] },
    "2026-12-01": { tasks: [], entries: [] }
  },
  period: { start: "2026-12-01", end: "2026-12-07" }
});
assert.equal(scoped.tasks.length, 1);
assert.equal(scoped.tasks[0].id, "t1");
assert.equal(scoped.schedules.length, 1);
assert.equal(scoped.notes.length, 1);
assert.ok(scoped.data.__meta);
assert.ok(scoped.data["2026-12-01"]);
assert.equal(scoped.data["2026-10-05"], undefined);
const scopedHtml = RichExportPolicy.buildRichHtmlReport({ ...exportData, period: scoped.period });
assert.match(scopedHtml, /导出期间：2026-12-01 至 2026-12-07/);
assert.match(app, /review-delivery-note rich-note-editor/, "batch progress review cards must use rich editors");
assert.match(app, /ocrImagesInRichNoteEditor/, "rich editors must expose optional AI OCR");
assert.match(preload, /aiOcrImage/, "preload must expose aiOcrImage IPC");
assert.match(main, /ipcMain\.handle\("ai:ocr-image"/, "main must handle ai:ocr-image");

// 4. Excel export includes 会议结论与纪要 column
(async () => {
  const written = await ExcelExportPolicy.writeExcelFile("D:/tmp/minutes-check.xlsx", exportData);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(written.buffer);
  const schedSheet = workbook.getWorksheet("日程记录");
  const headerValues = schedSheet.getRow(1).values;
  assert.ok(headerValues.includes("会议结论与纪要"), "Excel 日程记录 sheet must include 会议结论与纪要 column");
  const row2 = schedSheet.getRow(2).values.join(" ");
  assert.match(row2, /结论/);
  assert.match(row2, /含 1 张图片/);
  console.log("rich export and meeting minutes tests passed");
})().catch(error => {
  console.error(error);
  process.exit(1);
});
