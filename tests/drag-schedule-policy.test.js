const fs = require("fs");
const app = fs.readFileSync("app.js", "utf8");
const context = fs.readFileSync("DEVELOPMENT_CONTEXT.md", "utf8");

for (const marker of ["text/task-id", "text/entry-id", "copyEntryToDate", "bindProjectDrop", "bindGanttLabelReparent", "bindGanttMeetingLinkDrag", "linkMeetingToTaskByEntryId", "unlinkMeetingFromTaskByEntryId", "handleGanttMeetingLinkDrop", "bindGanttMeetingLinkDropSurface", "reparentTaskOnto", "syncAncestorStartsFromChild", "rollupActualStartDateKey", "text/gantt-reparent", "text/gantt-link-meeting", "isGanttReparentDrag", "isGanttMeetingLinkDrag", "ensureGanttTreeDepthForChild"]) {
  if (!app.includes(marker)) throw new Error(`missing drag marker: ${marker}`);
}
const linkMeetingFn = (() => {
  const start = app.indexOf("function linkMeetingToTaskByEntryId");
  if (start < 0) return "";
  const end = app.indexOf("\nfunction ", start + 1);
  return end > start ? app.slice(start, end) : app.slice(start);
})();
if (!linkMeetingFn) throw new Error("missing linkMeetingToTaskByEntryId");
if (linkMeetingFn.includes("ensureScheduleLinkedLeafTask")) {
  throw new Error("gantt meeting hang must not create a todo leaf; meetings nest under the parent as meetings");
}
if (!linkMeetingFn.includes("entry.taskId = parentId")) {
  throw new Error("gantt meeting hang must attach calendar entries directly to the target task/parent");
}
if (!/function resolveGanttRowProgress[\s\S]*getTaskDuration\(task\.id\) \+ getChildInvestedHours/s.test(app)) {
  throw new Error("parent gantt progress must include the parent's own linked meeting invest hours");
}
if (!app.includes("linkedTaskIsParent")) {
  throw new Error("parent-linked meetings must stay visible as nested rows beside child tasks");
}
if (!/payload\.entryType === "calendar"[\s\S]*String\(taskId\)\.trim\(\)/s.test(app)) {
  throw new Error("saving a meeting must keep the hang target without creating a leaf");
}
for (const rule of ["保留原记录", "会议/普通日程拖动只复制日程记录", "未来投入不计实际工时"]) {
  if (!context.includes(rule)) throw new Error(`missing product rule: ${rule}`);
}
const html = require("fs").readFileSync("index.html", "utf8");
if (!html.includes('id="taskParentTrigger"')) {
  throw new Error("dialog parent picker must remain available alongside gantt reparent drag");
}
console.log("drag schedule policy tests passed");
