(function (root, factory) {
  const policy = factory();
  if (typeof module === "object" && module.exports) module.exports = policy;
  root.ScheduleHierarchyRepairPolicy = policy;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  function normalizeTitle(title) {
    return String(title || "").trim().replace(/\s+/g, " ");
  }

  function parentIdOf(task) {
    return task?.parentId || task?.parentTaskId || task?.parentTask || task?.parent || "";
  }

  function isTaskWorkEntry(entry) {
    if (!entry) return false;
    if (entry.entryType === "calendar") return false;
    return entry.entryType === "task_work" || !!entry.taskId;
  }

  function collectTasks(data = {}) {
    const rows = [];
    Object.entries(data || {}).forEach(([dateKey, day]) => {
      (day?.tasks || []).forEach(task => rows.push({ task, dateKey, day }));
    });
    return rows;
  }

  function collectEntries(data = {}) {
    const rows = [];
    Object.entries(data || {}).forEach(([dateKey, day]) => {
      (day?.entries || []).forEach(entry => rows.push({ entry, dateKey, day }));
    });
    return rows;
  }

  function childrenByParent(taskRows) {
    const map = new Map();
    taskRows.forEach(({ task }) => {
      const pid = parentIdOf(task);
      if (!pid) return;
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(task);
    });
    return map;
  }

  function findChildByTitle(children, title) {
    const needle = normalizeTitle(title);
    if (!needle) return null;
    return (children || []).find(child => normalizeTitle(child.title) === needle) || null;
  }

  function ensureDay(data, dateKey) {
    if (!data[dateKey]) data[dateKey] = { tasks: [], entries: [], note: "" };
    data[dateKey].tasks ||= [];
    data[dateKey].entries ||= [];
    data[dateKey].note ||= "";
    return data[dateKey];
  }

  function createdAtIsoFromSchedule(dateKey, decimalHour, now = new Date()) {
    const key = String(dateKey || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      const value = Number(decimalHour);
      const hour = Number.isFinite(value) ? Math.floor(value) : 9;
      const minute = Number.isFinite(value) ? Math.round((value % 1) * 60) : 0;
      const local = new Date(
        `${key}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`
      );
      if (!Number.isNaN(local.getTime())) return local.toISOString();
      return new Date(`${key}T09:00:00`).toISOString();
    }
    return now.toISOString();
  }

  function createLeafTask({
    createId,
    title,
    parentId,
    dateKey,
    entryStart = null,
    owner = "我",
    now = new Date()
  }) {
    const createdAtIso = now.toISOString();
    return {
      id: createId(),
      title: normalizeTitle(title),
      dueDate: dateKey || "",
      dueTime: "",
      owner,
      parentId,
      description: "由历史日程投入自动拆成的下级任务，便于父任务只作为汇总节点。",
      priority: "general_daily",
      progress: 0,
      status: "planned",
      startedAt: "",
      startOverrideAt: "",
      completedAt: "",
      businessBackground: "",
      problemReason: "",
      deliveryNote: "",
      recurrence: null,
      recurrenceGroupId: "",
      createdAtIso,
      updatedAt: createdAtIso,
      createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
    };
  }

  function statusFromLinkedEntries(entryRows, now = new Date()) {
    const started = entryRows.some(({ entry, dateKey }) => {
      const start = Number(entry.start);
      if (!Number.isFinite(start)) return false;
      const parts = String(dateKey || "").split("-").map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
      const when = new Date(parts[0], parts[1] - 1, parts[2]);
      when.setHours(Math.floor(start), Math.round((start % 1) * 60), 0, 0);
      return when <= now;
    });
    return started ? "in_progress" : "planned";
  }

  function isMeetingEventTitle(title) {
    const external = (typeof globalThis !== "undefined" && globalThis.ScheduleMeetingDemotePolicy)
      || (typeof window !== "undefined" && window.ScheduleMeetingDemotePolicy);
    if (typeof external?.isMeetingEventTitle === "function") {
      return external.isMeetingEventTitle(title);
    }
    const t = normalizeTitle(title);
    if (!t) return false;
    if (!/(会议|例会|沟通会|对接会|研讨会|座谈会|讨论会|月会|周会|行政会)/.test(t)) return false;
    if (/(纪要|材料|编写|修改|准备|整理|通知|审核|更新|输出|测算|报告|方案|讲解|拉通|复盘|检查|分析|拟稿|通报)/.test(t)) return false;
    return true;
  }

  function demoteEntryToCalendar(entry) {
    if (!entry) return;
    entry.entryType = "calendar";
    entry.taskId = "";
  }

  /**
   * Only promote invests off:
   * - top-level tasks (may become containers), or
   * - tasks that already have children (confirmed non-leaves).
   * Never nest a new auto-split child under an existing child leaf — that undoes
   * merges when the survivor keeps differently titled schedule entries.
   */
  function shouldAutoSplitTask(task, childrenMap) {
    if (!task?.id) return false;
    const kids = childrenMap.get(task.id) || [];
    if (kids.length) return true;
    return !parentIdOf(task);
  }

  /**
   * Promote mismatched task_work titles into leaf children and retarget entries.
   * Calendar meetings hung on a non-leaf parent are retargeted onto a same-titled
   * leaf (hours must land on leaves); entryType stays calendar. Idempotent.
   * Meeting-event same-title blocks are demoted to calendar instead of becoming todos.
   */
  function repairPlannerData(data = {}, {
    createId = () => (globalThis.crypto?.randomUUID?.() || `leaf-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    now = new Date()
  } = {}) {
    const next = data;
    let createdChildren = 0;
    let retargetedEntries = 0;
    let demotedMeetingEntries = 0;
    const createdTitles = [];
    const retargetSamples = [];

    const refresh = () => {
      const taskRows = collectTasks(next);
      const byId = new Map(taskRows.map(row => [row.task.id, row]));
      const childrenMap = childrenByParent(taskRows);
      return { taskRows, byId, childrenMap };
    };

    let index = refresh();
    const entryRows = collectEntries(next).filter(({ entry }) => isTaskWorkEntry(entry) && entry.taskId);

    // Group mismatched work by parent task + leaf title.
    const groups = new Map();
    entryRows.forEach(row => {
      const parentRow = index.byId.get(row.entry.taskId);
      if (!parentRow) return;
      const entryTitle = normalizeTitle(row.entry.title);
      const parentTitle = normalizeTitle(parentRow.task.title);
      if (!entryTitle || entryTitle === parentTitle) {
        // Meeting time-block logged as task_work on the meeting task → calendar only.
        if (isMeetingEventTitle(parentTitle) && (!entryTitle || entryTitle === parentTitle)) {
          demoteEntryToCalendar(row.entry);
          demotedMeetingEntries += 1;
          return;
        }
        if (isMeetingEventTitle(entryTitle)) {
          demoteEntryToCalendar(row.entry);
          demotedMeetingEntries += 1;
          return;
        }
        // Work on a non-leaf with the parent's own title still needs a leaf.
        if (shouldAutoSplitTask(parentRow.task, index.childrenMap)
          && (index.childrenMap.get(parentRow.task.id) || []).length) {
          const key = `${parentRow.task.id}\0${parentTitle}`;
          if (!groups.has(key)) {
            groups.set(key, {
              parentId: parentRow.task.id,
              parent: parentRow.task,
              leafTitle: parentTitle,
              entries: []
            });
          }
          groups.get(key).entries.push(row);
        }
        return;
      }
      if (isMeetingEventTitle(entryTitle)) {
        demoteEntryToCalendar(row.entry);
        demotedMeetingEntries += 1;
        return;
      }
      // Child leaves keep differently titled invests after merge; do not re-split them.
      if (!shouldAutoSplitTask(parentRow.task, index.childrenMap)) return;
      const key = `${parentRow.task.id}\0${entryTitle}`;
      if (!groups.has(key)) {
        groups.set(key, {
          parentId: parentRow.task.id,
          parent: parentRow.task,
          leafTitle: entryTitle,
          entries: []
        });
      }
      groups.get(key).entries.push(row);
    });

    groups.forEach(group => {
      if (isMeetingEventTitle(group.leafTitle)) {
        group.entries.forEach(({ entry }) => {
          demoteEntryToCalendar(entry);
          demotedMeetingEntries += 1;
        });
        return;
      }
      index = refresh();
      const existingChildren = index.childrenMap.get(group.parentId) || [];
      let leaf = findChildByTitle(existingChildren, group.leafTitle);
      if (!leaf) {
        const firstDate = group.entries
          .map(item => item.dateKey)
          .filter(Boolean)
          .sort()[0] || Object.keys(next).sort()[0] || new Date().toISOString().slice(0, 10);
        const firstEntry = group.entries[0];
        leaf = createLeafTask({
          createId,
          title: group.leafTitle,
          parentId: group.parentId,
          dateKey: firstDate,
          entryStart: firstEntry?.entry?.start,
          owner: group.parent.owner || "我",
          now
        });
        leaf.status = statusFromLinkedEntries(group.entries, now);
        if (leaf.status === "in_progress") {
          leaf.startedAt = firstEntry
            ? createdAtIsoFromSchedule(firstEntry.dateKey, firstEntry.entry?.start, now)
            : createdAtIsoFromSchedule(firstDate, null, now);
        }
        ensureDay(next, firstDate).tasks.push(leaf);
        createdChildren += 1;
        createdTitles.push(`${normalizeTitle(group.parent.title)} › ${leaf.title}`);
        index = refresh();
      }

      group.entries.forEach(({ entry, dateKey }) => {
        if (entry.taskId === leaf.id) return;
        entry.taskId = leaf.id;
        entry.entryType = "task_work";
        retargetedEntries += 1;
        if (retargetSamples.length < 30) {
          retargetSamples.push({
            dateKey,
            title: normalizeTitle(entry.title),
            fromParent: normalizeTitle(group.parent.title),
            toLeaf: leaf.title
          });
        }
      });
    });

    // Final pass: any remaining task_work still on a non-leaf gets retargeted
    // to a same-titled child or a newly ensured leaf named after the entry.
    index = refresh();
    collectEntries(next).forEach(({ entry, dateKey }) => {
      if (!isTaskWorkEntry(entry) || !entry.taskId) return;
      const parentRow = index.byId.get(entry.taskId);
      if (!parentRow) return;
      if (!shouldAutoSplitTask(parentRow.task, index.childrenMap)) return;
      const kids = index.childrenMap.get(entry.taskId) || [];
      if (!kids.length) return;
      const entryTitle = normalizeTitle(entry.title) || normalizeTitle(parentRow.task.title);
      if (isMeetingEventTitle(entryTitle) || (
        isMeetingEventTitle(normalizeTitle(parentRow.task.title)) &&
        entryTitle === normalizeTitle(parentRow.task.title)
      )) {
        demoteEntryToCalendar(entry);
        demotedMeetingEntries += 1;
        return;
      }
      let leaf = findChildByTitle(kids, entryTitle);
      if (!leaf) {
        leaf = createLeafTask({
          createId,
          title: entryTitle,
          parentId: entry.taskId,
          dateKey,
          entryStart: entry.start,
          owner: parentRow.task.owner || "我",
          now
        });
        ensureDay(next, dateKey).tasks.push(leaf);
        createdChildren += 1;
        createdTitles.push(`${normalizeTitle(parentRow.task.title)} › ${leaf.title}`);
        index = refresh();
      }
      if (entry.taskId !== leaf.id) {
        entry.taskId = leaf.id;
        entry.entryType = "task_work";
        retargetedEntries += 1;
      }
    });

    // Calendar meetings hung directly on a parent: create/reuse a leaf by meeting
    // title and retarget so invested hours roll into the task tree (not lost).
    index = refresh();
    collectEntries(next).forEach(({ entry, dateKey }) => {
      if (entry?.entryType !== "calendar" || !entry.taskId) return;
      const parentRow = index.byId.get(entry.taskId);
      if (!parentRow) return;
      const kids = index.childrenMap.get(entry.taskId) || [];
      if (!kids.length) return;
      const leafTitle = normalizeTitle(entry.title);
      if (!leafTitle || leafTitle === normalizeTitle(parentRow.task.title)) return;
      let leaf = findChildByTitle(kids, leafTitle);
      if (!leaf) {
        leaf = createLeafTask({
          createId,
          title: leafTitle,
          parentId: entry.taskId,
          dateKey,
          entryStart: entry.start,
          owner: parentRow.task.owner || "我",
          now
        });
        leaf.description = `会议「${leafTitle}」挂到父级「${normalizeTitle(parentRow.task.title)}」时自动创建，工时计入该叶子。`;
        ensureDay(next, dateKey).tasks.push(leaf);
        createdChildren += 1;
        createdTitles.push(`${normalizeTitle(parentRow.task.title)} › ${leaf.title}`);
        index = refresh();
      }
      if (entry.taskId !== leaf.id) {
        entry.taskId = leaf.id;
        retargetedEntries += 1;
        if (retargetSamples.length < 30) {
          retargetSamples.push({
            dateKey,
            title: leafTitle,
            fromParent: normalizeTitle(parentRow.task.title),
            toLeaf: leaf.title,
            kind: "calendar"
          });
        }
      }
    });

    return {
      data: next,
      changed: createdChildren > 0 || retargetedEntries > 0 || demotedMeetingEntries > 0,
      report: {
        createdChildren,
        retargetedEntries,
        demotedMeetingEntries,
        createdTitles,
        retargetSamples
      }
    };
  }

  return {
    normalizeTitle,
    isTaskWorkEntry,
    isMeetingEventTitle,
    shouldAutoSplitTask,
    repairPlannerData
  };
});
