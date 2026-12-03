const fs = require("fs");
const app = fs.readFileSync("app.js", "utf8");
const context = fs.readFileSync("DEVELOPMENT_CONTEXT.md", "utf8");

for (const marker of ["text/task-id", "text/entry-id", "copyEntryToDate", "bindProjectDrop", "bindGanttLabelReparent", "bindGanttMeetingLinkDrag", "linkMeetingToTaskByEntryId", "unlinkMeetingFromTaskByEntryId", "handleGanttMeetingLinkDrop", "bindGanttMeetingLinkDropSurface", "reparentTaskOnto", "syncAncestorStartsFromChild", "rollupActualStartDateKey", "text/gantt-reparent", "text/gantt-link-meeting", "isGanttReparentDrag", "isGanttMeetingLinkDrag", "ensureGanttTreeDepthForChild"]) {
  if (!app.includes(marker)) throw new Error(`missing drag marker: ${marker}`);
}
if (!/function linkMeetingToTaskByEntryId[\s\S]*ensureScheduleLinkedLeafTask/s.test(app)) {
  throw new Error("gantt meeting hang on a parent must create/reuse a leaf so hours count as task invest");
}
if (!/function resolveGanttRowProgress[\s\S]*getTaskDuration\(task\.id\) \+ getChildInvestedHours/s.test(app)) {
  throw new Error("parent gantt progress must include the parent's own linked invest hours");
}
if (!app.includes("orphanParentLinkedMeetingHours")) {
  throw new Error("gantt totals must still count legacy parent-linked meeting hours");
}
for (const rule of ["保留原记录", "会议/普通日程拖动只复制日程记录", "未来投入不计实际工时"]) {
  if (!context.includes(rule)) throw new Error(`missing product rule: ${rule}`);
}
const html = require("fs").readFileSync("index.html", "utf8");
if (!html.includes('id="taskParentTrigger"')) {
  throw new Error("dialog parent picker must remain available alongside gantt reparent drag");
}
console.log("drag schedule policy tests passed");
