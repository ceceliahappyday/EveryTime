const fs = require("fs");
const app = fs.readFileSync("app.js", "utf8");

const required = [
  "TodoListPolicy.loadSavedFilter",
  "TodoListPolicy.saveFilter",
  "TodoListPolicy.buildTodoGroups",
  "TodoListPolicy.buildStatusSections",
  "TodoListPolicy.sortByCreatedAtAsc",
  "TodoListPolicy.resolveTaskCreatedAtIso",
  "formatTaskCreatedAtDisplay",
  "syncTaskCreatedAtDisplay",
  "lockedCreatedAtIso",
  "includeClosedTaskInTodoList",
  "ensureTaskCreatedAtIso",
  "TodoListPolicy.sortByDueDateAsc",
  "TodoListPolicy.sortByLatestInvestDesc",
  "TodoListPolicy.mergeTaskFieldUpdates",
  "removeMergedSourceTasks",
  'state.filter === "in_progress"',
  'state.filter === "all"',
  "taskListSearch",
  "continueYesterdayButton",
  "entryLinkConfirmDialog",
  "taskCloseConfirmDialog",
  "requestTaskCompletion",
  "mergeTaskIntoTarget",
  "bindTaskMergePicker",
  "renderTaskMergeOptions",
  "taskMergeSearch",
  "includeEnded: true",
  "sameTitle",
  "leafOnly: false",
  "priority-mark",
  "priorityShortLabel",
  "task-group-heading",
  "createLinkedWorkCard",
  "materializeLinkedWorkLeaf",
  "任务处理须挂接任务或新建独立任务",
  "选择挂接任务（叶子或父级）",
  "新建独立任务（本日程即任务）",
  "本时段投入内容",
  "resolveScheduleChildTitleFromEntry",
  "createStandaloneLeafFromEntry",
  "findTaskByNormalizedTitle",
  "resolveCreateUnderExistingParent",
  "text/entry-id",
  "taskListSearchTimer",
  "todoCollapsedSections"
];

required.forEach(token => {
  if (!app.includes(token)) throw new Error(`missing todo list enhancement: ${token}`);
});

const styles = fs.readFileSync("styles.css", "utf8");
if (!styles.includes(".task-list.unified-view .task-group-heading")) {
  throw new Error("unified todo headings must not overlap while scrolling");
}
if (!styles.includes('.task-search input[type="search"]')) {
  throw new Error("glass mode should provide readable task search colors");
}
if (!styles.includes("task-side-slot")) {
  throw new Error("task search and continue-yesterday should share a side-action slot");
}
if (!/\.panel-heading-lead\s*\{[^}]*flex:\s*2\s+1\s+0/s.test(styles)
  || !/\.panel-heading-actions\s*\{[^}]*flex:\s*1\s+1\s+0/s.test(styles)) {
  throw new Error("todo heading lead/actions should keep a 2:1 width ratio");
}
if (!/\.task-list-toolbar \.task-search\s*\{[^}]*flex:\s*2\s+1\s+0/s.test(styles)
  || !/\.task-list-toolbar \.task-side-slot\s*\{[^}]*flex:\s*1\s+1\s+0/s.test(styles)) {
  throw new Error("search and continue-yesterday should keep a 2:1 width ratio");
}
if (!app.includes("applyListKind") || !app.includes("syncListKindSwitch")) {
  throw new Error("todo/meeting list titles should switch via list-kind controls");
}
if (!app.includes("syncTaskPanelDensity") || !styles.includes("density-md")) {
  throw new Error("task panel should adapt layout density by width");
}
if (!app.includes("listKindDualTitlesOverflow") || !app.includes("applyListKindChromeMode")) {
  throw new Error("task panel should detect clipped dual titles and fall back to the list-kind dropdown");
}
if (!/^\.list-kind-switch\s*\{[^}]*flex:\s*0\s+0\s+auto/m.test(styles)
  && !/\.list-kind-switch\s*\{[^}]*flex:\s*0\s+0\s+auto/s.test(styles)) {
  throw new Error("list-kind dual titles must not flex-shrink into mid-glyph slices");
}
if (!/body\.in-desktop\.shell-focus \.task-panel\s*\{[^}]*width:\s*100%/s.test(styles)) {
  throw new Error("focus shell task panel must fill the workspace width");
}
if (!app.includes("shell-focus-tight") || !/shell-focus\.shell-focus-tight \.task-count-inline/.test(styles)) {
  throw new Error("tight focus shell should hide inline count so quick-add stays whole");
}
if (!/body\.in-desktop\.shell-focus \.panel-heading-actions[\s\S]*?min-width:\s*72px/s.test(styles)) {
  throw new Error("focus heading actions need a minimum slot so 新建… is not half-cut");
}
if (!/body\.in-desktop\.shell-focus\.header-chrome-collapsed \.focus-view-chrome[\s\S]*display:\s*none\s*!important/s.test(styles)) {
  throw new Error("collapsed focus chrome must not leave 显示视图 competing with progress/AI");
}
const html = fs.readFileSync("index.html", "utf8");
if (!app.includes("useKindSelect") || !html.includes('id="listKindMenu"') || !app.includes("openListKindMenu")) {
  throw new Error("minimum width should switch list kind to a custom dropdown");
}
const kindTriggerRule = styles.match(/\.list-kind-menu-trigger\s*\{[^}]*\}/);
if (!kindTriggerRule || /border-bottom/.test(kindTriggerRule[0])) {
  throw new Error("list-kind dropdown trigger must not show a bottom underline");
}
if (!/\.task-panel\.density-md \.panel-heading-row[\s\S]*?flex-direction:\s*row/.test(styles)) {
  throw new Error("density-md must keep title and quick-add on one row (scale title, do not stack)");
}
if (!html.includes('placeholder="搜索.../@人员"')) {
  throw new Error("task search placeholder should hint @人员 filtering");
}
if (!/task-list-toolbar[\s\S]*?id="taskSearchWrap"/.test(html) || !/panel-heading-actions[\s\S]*?id="quickTaskForm"/.test(html)) {
  throw new Error("search should sit in the toolbar row; quick-add should sit in the heading side slot");
}
if (/glass-mode \.task-panel \.panel-heading[\s\S]*?background:\s*rgba\(6,\s*16,\s*28/.test(styles)) {
  throw new Error("glass mode must not paint separate opaque chrome strips on task heading");
}
if (!styles.includes(".entry-parent-create-field")) {
  throw new Error("entry linking should provide a readable parent creation field");
}
if (!app.includes("matchesOwnerTokens") || !app.includes("parseOwnerSearchQuery")) {
  throw new Error("todo/meeting search should support @owner/@attendee filtering");
}
if (!html.includes('id="entryOwner"') || !html.includes("参会人")) {
  throw new Error("schedule dialog should collect attendees without crowding list cards");
}

console.log("todo list ui policy tests passed");
