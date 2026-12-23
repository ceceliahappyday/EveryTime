const WORK_HOURS_STORAGE_KEY = "today-planner-work-hours";
const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const MONTH_WEEKDAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const STORAGE_KEY = "today-planner-v1";
const CN_HOLIDAYS = {
  "2026-01-01": { name: "元旦", type: "holiday" },
  "2026-02-15": { name: "除夕", type: "holiday" },
  "2026-02-16": { name: "春节", type: "holiday" },
  "2026-02-17": { name: "春节", type: "holiday" },
  "2026-02-18": { name: "春节", type: "holiday" },
  "2026-02-19": { name: "春节", type: "holiday" },
  "2026-02-20": { name: "春节", type: "holiday" },
  "2026-02-21": { name: "春节", type: "holiday" },
  "2026-02-22": { name: "春节", type: "holiday" },
  "2026-02-14": { name: "调休上班", type: "workday" },
  "2026-02-28": { name: "调休上班", type: "workday" },
  "2026-04-04": { name: "清明节", type: "holiday" },
  "2026-04-05": { name: "清明节", type: "holiday" },
  "2026-04-06": { name: "清明节", type: "holiday" },
  "2026-05-01": { name: "劳动节", type: "holiday" },
  "2026-05-02": { name: "劳动节", type: "holiday" },
  "2026-05-03": { name: "劳动节", type: "holiday" },
  "2026-05-04": { name: "劳动节", type: "holiday" },
  "2026-05-05": { name: "劳动节", type: "holiday" },
  "2026-04-26": { name: "调休上班", type: "workday" },
  "2026-05-09": { name: "调休上班", type: "workday" },
  "2026-06-19": { name: "端午节", type: "holiday" },
  "2026-06-20": { name: "端午节", type: "holiday" },
  "2026-06-21": { name: "端午节", type: "holiday" },
  "2026-09-25": { name: "中秋节", type: "holiday" },
  "2026-09-26": { name: "中秋节", type: "holiday" },
  "2026-09-27": { name: "中秋节", type: "holiday" },
  "2026-10-01": { name: "国庆节", type: "holiday" },
  "2026-10-02": { name: "国庆节", type: "holiday" },
  "2026-10-03": { name: "国庆节", type: "holiday" },
  "2026-10-04": { name: "国庆节", type: "holiday" },
  "2026-10-05": { name: "国庆节", type: "holiday" },
  "2026-10-06": { name: "国庆节", type: "holiday" },
  "2026-10-07": { name: "国庆节", type: "holiday" },
  "2026-09-20": { name: "调休上班", type: "workday" },
  "2026-10-10": { name: "调休上班", type: "workday" }
};

const initialTaskFilter = typeof TodoListPolicy !== "undefined" ? TodoListPolicy.loadSavedFilter() : "in_progress";
const state = {
  selectedDate: toDateKey(new Date()),
  listKind: initialTaskFilter === "meeting" ? "meeting" : "todo",
  filter: initialTaskFilter === "meeting" ? "in_progress" : initialTaskFilter,
  lastTodoFilter: initialTaskFilter === "meeting" ? "in_progress" : initialTaskFilter,
  meetingFilter: "all",
  taskListSearch: "",
  showContinueYesterdayOnly: false,
  attentionAlarmTaskIds: [],
  /** id → dueDate snapshot when the reminder overlay was opened (detect 本轮已调整). */
  attentionAlarmDueBaseline: {},
  reminderSettings: null,
  taskView: "day",
  /** Desktop: right-hand schedule/gantt surface shown (false = todo-only focus shell). */
  scheduleRevealed: false,
  projectScale: "day",
  projectScrollLeft: null,
  projectRowsScrollTop: 0,
  selectedGanttTaskId: "",
  selectedGanttTaskIds: new Set(),
  ganttSelectionAnchorId: "",
  selectedListKeys: new Set(),
  listSelectionAnchorKey: "",
  projectHorizontalSyncing: false,
  projectAnchorDate: null,
  projectWindowStart: null,
  projectWindowEnd: null,
  projectGanttExtending: false,
  projectGanttLastExtend: null,
  projectViewNeedsAnchor: false,
  projectCollapsedGroups: new Set(),
  ganttCollapsedGroups: new Set(),
  ganttArrangeConfig: null,
  ganttArrangePreview: null,
  ganttArrangeAbort: null,
  ganttArrangeKeepOpen: false,
  ganttViewPreview: null,
  ganttFilterKeepOpen: false,
  ganttColumnsKeepOpen: false,
  ganttSettingsKeepOpen: false,
  ganttColFilterKeepOpen: "",
  ganttFilterAbort: null,
  ganttColumnsAbort: null,
  ganttSettingsAbort: null,
  ganttColFilterAbort: null,
  projectCollapsedSections: new Set(),
  projectCollapsedTasks: new Set(),
  todoCollapsedSections: new Set(),
  editingTaskId: null,
  editingParentTaskId: null,
  lockedTaskParentId: "",
  editingEntryId: null,
  highlightTaskId: "",
  editingEntryDateKey: null,
  taskSubtaskDrafts: [],
  selectedColor: "sage",
  morningStart: ScheduleHoursPolicy?.DEFAULT_MORNING_START ?? 8.5,
  morningEnd: ScheduleHoursPolicy?.DEFAULT_MORNING_END ?? 12,
  afternoonStart: ScheduleHoursPolicy?.DEFAULT_AFTERNOON_START ?? 13.5,
  afternoonEnd: ScheduleHoursPolicy?.DEFAULT_AFTERNOON_END ?? 18,
  workStartHour: ScheduleHoursPolicy?.DEFAULT_WORK_START ?? 8.5,
  workEndHour: ScheduleHoursPolicy?.DEFAULT_WORK_END ?? 18,
  workdayHours: 8,
  profileName: "",
  ganttLabelWidth: null,
  data: loadData()
};

const el = {};
let toastTimer;
let lastAttentionAlarmPromptKey = "";
const ATTENTION_ALARM_VIEWED_KEY = "today-planner-attention-alarm-viewed";
let timelineScrollBarTimer;
let projectGanttScrollTimer;
let taskListScrollBarTimer;
let persistentWritesEnabled = false;
let saveDataTimer = null;
const SAVE_DATA_DEBOUNCE_MS = 450;
const AI_CHAT_MAX_MESSAGES = 40;
const AI_CHAT_KEEP_TABLES = 4;
let lastTickTodayKey = toDateKey(new Date());
let pendingEntrySave = null;
/** 日程表单：选已有叶子时自动填入的事项名，用于判断可否被覆盖。 */
let entryTitleAutoFilledFromTaskId = "";
let pendingCloseTaskId = null;
let pendingSuccessorRollback = null;
let successorDialogCommitted = false;
let syncingAttentionMode = false;
let taskListSearchTimer = null;
let ganttSearchTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  [
    "todaySummary", "monthLabel", "monthPickerButton", "datePicker", "dateControls", "dateNavPrev", "dateNavNext",
    "appVersionBadge",
    "taskPanel", "todayButton", "weekDays", "taskCount", "taskList", "taskListSearch", "taskSearchWrap", "continueYesterdayButton", "unplannedCount", "openCount", "doneCount", "closedCount", "memoCount", "meetingCount", "exportButton",
    "dueReminderDock", "dueReminderDockTitle", "dueReminderDockHint",
    "plannedHours", "progressLabel", "progressBar", "scheduleTitle", "loggedHours", "freeHours",
    "timeline", "timelineWrap", "projectGanttChrome", "quickAddButton", "quickTaskForm", "quickTaskInput", "taskAddTrigger", "panelAiImageInput", "workspaceSplitHandle", "viewSwitcher",
    "taskTabs", "meetingTabs", "allCount", "meetingAllCount", "meetingPlannedCount", "meetingDoingCount", "meetingEndedCount",
    "taskViewTitle", "listKindTodo", "listKindMeeting", "listKindMenu", "listKindMenuButton", "listKindMenuLabel", "listKindMenuPanel", "taskDialog", "taskEditForm", "taskDialogEyebrow", "taskDialogTitle",
    "taskDetailSummary", "followUpDraftHint", "taskDialogScroll", "taskDialogCloseButton", "taskDialogCancelButton",
    "taskCreateKindField", "taskCreateKind",
    "taskTabsWrap", "taskTabsMore", "taskTabsMoreButton", "taskTabsMoreMenu",
    "taskTitleInput", "taskDueDateTime", "taskDueRescheduleHint", "taskDueNudgeRow", "taskDueNudgeWeek", "taskDueNudgeMonth", "taskMeetingEndField", "taskMeetingEndDateTime", "taskOwner", "taskCategory", "taskParentField", "taskParent", "taskParentTrigger", "taskParentPopup", "taskParentSearch", "taskParentOptions", "taskParentCombobox", "taskPriority",
    "taskProgress", "taskProgressValue", "taskProgressField", "taskStatus", "taskStatusDisplay", "taskStatusField", "taskMonthlyRecurring", "taskRecurringUntil",
    "taskFollowUpOption", "taskFollowUpTracking", "taskFollowUpTrackingLabel",
    "recurringOptions", "taskActualStart", "taskActualEnd", "taskActualTimeRow", "taskCreatedStatusRow", "taskCreatedAtDisplay", "taskCreatedAtField",
    "taskBusinessBackground", "taskProblemReason", "taskDeliveryNote", "businessBackgroundLabel",
    "problemReasonLabel", "taskDescription", "taskTitleField", "taskTitleCaption", "taskDueDateField", "taskDeliveryField",
    "taskSubtaskList", "taskSubtaskDraftInput", "taskSubtasksSection",
    "deleteTaskButton", "closeTaskButton", "mergeTaskButton", "entryDialog", "entryForm", "entryEyebrow", "entryDialogTitle", "entryTitle", "entryType",
    "entryLinkConfirmDialog", "entryLinkConfirmTitle", "entryLinkConfirmMessage", "entryLinkConfirmOptions", "entryLinkConfirmCancel", "entryLinkConfirmCreate",
    "taskCloseConfirmDialog", "taskCloseConfirmTitle", "taskCloseConfirmMessage", "taskCloseCompletedAt", "taskCloseCompletionNote", "taskCloseHistory", "taskCloseOnlyButton", "taskCloseSuccessorButton",
    "taskMergeDialog", "taskMergeForm", "taskMergeMessage", "taskMergeTarget", "taskMergeSearch", "taskMergeOptions",
    "appConfirmDialog", "appConfirmForm", "appConfirmTitle", "appConfirmMessage", "appConfirmCancel", "appConfirmOk",
    "entryTaskLink", "entryTaskCombobox", "entryTaskTrigger", "entryTaskPopup", "entryTaskSearch", "entryTaskOptions", "entryStart", "entryEnd", "entryOwner", "entryNote", "entryMeetingMinutesField", "entryMeetingMinutes", "entryCategoryField", "entryCategory", "colorPicker", "deleteEntryButton", "dayNoteButton",
    "dayNoteText", "noteDialog", "noteForm", "dayNoteInput", "toast",
    "updateProgress", "updateProgressText", "updateProgressBar",
    "exportDialog", "exportForm", "exportFormat", "exportRangePreset", "exportPeriodRange", "exportPeriodStart", "exportPeriodEnd", "importButton", "minimizeWindow", "maximizeWindow", "closeWindow", "aiAssistantButton", "aiDialog", "aiForm", "aiPrompt", "aiPeriodStart", "aiPeriodEnd", "aiResult", "aiStatus", "aiCopyButton", "aiExportTablesButton", "aiQuickActions",
    "aiChatLog", "aiClearChatButton", "aiAttachment", "aiAttachmentPreview", "aiAttachmentClear", "aiImageInput", "aiAttachImageButton", "aiSubmitButton", "aiScreenshotHintButton",
    "taskAiDropzone", "taskAiDropzoneBody", "taskAiDropzoneStatus", "taskAiImageInput", "taskAiPickImageButton",
    "aiBatchDraftDialog", "aiBatchDraftForm", "aiBatchDraftTitle", "aiBatchDraftHint", "aiBatchDraftList", "aiBatchSelectAllButton", "aiBatchCreateButton",
    "progressReviewButton", "progressReviewDialog", "progressReviewForm", "progressReviewSearch", "progressReviewCount", "progressReviewList", "progressReviewApplyButton",
    "progressQuickDialog", "progressQuickForm", "progressQuickTitle", "progressQuickStats", "progressQuickNote", "progressQuickHistory",
    "taskPanelToggle",
    "focusViewChrome", "focusViewButton", "focusViewMenu",
    "glassToggleButton",
    "topbarMain", "headerToolsSlot", "headerTools", "headerOverflow", "headerMoreButton", "headerMoreMenu", "headerChromeMenu", "headerChromeMaximize", "headerPinnedActions", "headerActions",
    "settingsButton", "settingsDialog", "settingsForm", "settingsDialogScroll", "settingsCategoryList", "addCategoryButton", "settingsPaneTitle", "settingsNavList",
    "settingProfileName", "settingGlass", "settingPinned", "settingLocked", "settingStartAtLogin",
    "settingMorningStart", "settingMorningEnd", "settingAfternoonStart", "settingAfternoonEnd", "settingWorkHoursSummary",
    "settingDueReminderEnabled", "settingDueReminderAttention", "settingDueReminderLead1", "settingDueReminderLead3",
    "settingDueReminderLead7", "settingDueReminderOverdueDaily",
    "settingAiEnabled", "settingAiApiKey", "settingAiProvider", "settingAiBaseUrl", "settingAiModel", "settingAiStorageHint", "aiDetectModelsButton", "aiKeyStatus",
    "settingsAppVersion", "checkUpdateButton", "settingsDataPath", "settingsExportPath"
  ].forEach(id => el[id] = document.getElementById(id));

  await initPersistentStorage();
  await loadDesktopProfileName();
  if (!state.reminderSettings) applyReminderSettingsFromRaw({});
  migrateData();
  const startupOwnerMigrations = applyProfileName(state.profileName, { migrateOwners: true });
  ensureEntryTaskLinks();
  ensureRecurringTasksForVisibleRange();
  persistentWritesEnabled = true;
  saveData();
  applyStoredWorkHours();
  fillWorkHourSettingOptions();
  fillTimeOptions();
  bindEvents();
  bindUiScale();
  bindWindowResize();
  bindHeaderOverflow();
  bindTaskPanelToggle();
  bindFocusViewMenu();
  applyTaskPanelWidth(loadTaskPanelWidth());
  bindWorkspaceSplitResize();
  await initDesktop();
  if (startupOwnerMigrations > 0) saveData();
  bindUpdateProgress();
  renderAppVersion();
  render();
  requestAnimationFrame(scrollToWorkday);
  maybePromptAttentionAlarms();
  bindPlannerPersistenceLifecycle();
  setInterval(() => {
    if (document.querySelector("dialog[open]")) {
      maybePromptAttentionAlarms();
      return;
    }
    // Avoid full UI rebuilds every minute — they spike heap via DOM tear-down.
    syncTaskStatusesThrottled(true);
    const todayKey = toDateKey(new Date());
    if (todayKey !== lastTickTodayKey) {
      lastTickTodayKey = todayKey;
      render();
    }
    maybePromptAttentionAlarms();
  }, 60000);
});

function loadData() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}

function clearLocalPlannerMirror() {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
}

function writeLocalPlannerMirror(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data || {})); } catch {}
}

function pruneEmptyPlannerDays(data = state.data) {
  Object.keys(data || {}).forEach(key => {
    if (!isPlannerDateKey(key)) return;
    const day = data[key];
    if (!day || typeof day !== "object") return;
    const hasTasks = Array.isArray(day.tasks) && day.tasks.length > 0;
    const hasEntries = Array.isArray(day.entries) && day.entries.length > 0;
    const hasNote = Boolean(day.note && String(day.note).trim());
    if (!hasTasks && !hasEntries && !hasNote) delete data[key];
  });
  return data;
}

function flushPlannerDataToDisk() {
  if (saveDataTimer) {
    clearTimeout(saveDataTimer);
    saveDataTimer = null;
  }
  if (!persistentWritesEnabled || !window.desktopAPI?.savePlannerData) return Promise.resolve(false);
  pruneEmptyPlannerDays(state.data);
  return window.desktopAPI.savePlannerData(state.data).then(() => {
    // Desktop file store owns persistence — drop Chromium's second full copy.
    clearLocalPlannerMirror();
    return true;
  }).catch(() => {
    writeLocalPlannerMirror(state.data);
    return false;
  });
}

function bindPlannerPersistenceLifecycle() {
  if (!window.desktopAPI?.savePlannerData) return;
  const flush = () => { flushPlannerDataToDisk(); };
  window.addEventListener("beforeunload", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);
}

async function initPersistentStorage() {
  if (!window.desktopAPI?.loadPlannerData) return;
  const persisted = await window.desktopAPI.loadPlannerData();
  if (!persisted || typeof persisted !== "object") return;
  // Always reassign: chooseFresher also unions tombstones and purges resurrected tasks.
  state.data = chooseFresherPlannerData(state.data, persisted);
  invalidateTaskLookupCaches();
  pruneEmptyPlannerDays(state.data);
  // Persist the merged store once, then free the localStorage twin.
  try {
    await window.desktopAPI.savePlannerData(state.data);
    clearLocalPlannerMirror();
  } catch {
    writeLocalPlannerMirror(state.data);
  }
}

async function loadDesktopProfileName() {
  if (!window.desktopAPI?.getSettings) return "";
  try {
    const settings = await window.desktopAPI.getSettings();
    const name = String(settings?.profileName || "").trim().slice(0, 40);
    state.profileName = name;
    applyReminderSettingsFromRaw(settings);
    return name;
  } catch {
    return "";
  }
}

function applyReminderSettingsFromRaw(raw = {}) {
  state.reminderSettings = typeof TaskReminderPolicy?.normalizeSettings === "function"
    ? TaskReminderPolicy.normalizeSettings(raw || {})
    : null;
}

function getReminderSettings() {
  if (state.reminderSettings) return state.reminderSettings;
  return typeof TaskReminderPolicy?.normalizeSettings === "function"
    ? TaskReminderPolicy.normalizeSettings({})
    : {};
}

function fillDueReminderSettingsForm(settings = {}) {
  const cfg = typeof TaskReminderPolicy?.normalizeSettings === "function"
    ? TaskReminderPolicy.normalizeSettings(settings)
    : getReminderSettings();
  const lead = new Set(cfg.dueReminderLeadDays || [0]);
  if (el.settingDueReminderEnabled) el.settingDueReminderEnabled.checked = cfg.dueRemindersEnabled !== false;
  if (el.settingDueReminderAttention) el.settingDueReminderAttention.checked = cfg.dueReminderIncludeAttention !== false;
  if (el.settingDueReminderLead1) el.settingDueReminderLead1.checked = lead.has(1);
  if (el.settingDueReminderLead3) el.settingDueReminderLead3.checked = lead.has(3);
  if (el.settingDueReminderLead7) el.settingDueReminderLead7.checked = lead.has(7);
  if (el.settingDueReminderOverdueDaily) {
    el.settingDueReminderOverdueDaily.checked = cfg.dueReminderOverdueDaily !== false;
  }
}

function readDueReminderSettingsFromForm() {
  return typeof TaskReminderPolicy?.settingsFromForm === "function"
    ? TaskReminderPolicy.settingsFromForm({
      enabled: el.settingDueReminderEnabled?.checked !== false,
      includeAttention: el.settingDueReminderAttention?.checked !== false,
      lead1: el.settingDueReminderLead1?.checked !== false,
      lead3: Boolean(el.settingDueReminderLead3?.checked),
      lead7: Boolean(el.settingDueReminderLead7?.checked),
      overdueDaily: el.settingDueReminderOverdueDaily?.checked !== false
    })
    : getReminderSettings();
}

function isPlannerDateKey(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(key || ""));
}

function getPlannerMeta(data = state.data) {
  if (!data || typeof data !== "object") return { savedAt: "", removedTaskIds: [] };
  if (!data.__meta || typeof data.__meta !== "object" || Array.isArray(data.__meta)) {
    data.__meta = { savedAt: "", removedTaskIds: [] };
  }
  if (!Array.isArray(data.__meta.removedTaskIds)) data.__meta.removedTaskIds = [];
  return data.__meta;
}

function plannerSavedAtMs(data) {
  const stamp = String(getPlannerMeta(data).savedAt || "").trim();
  const ms = Date.parse(stamp);
  return Number.isFinite(ms) ? ms : 0;
}

function rememberRemovedTaskIds(ids = [], data = state.data) {
  const meta = getPlannerMeta(data);
  const set = new Set((meta.removedTaskIds || []).filter(Boolean));
  (ids || []).filter(Boolean).forEach(id => set.add(String(id)));
  meta.removedTaskIds = [...set].slice(-800);
  return meta.removedTaskIds;
}

function mergePlannerRemovedTaskIdsFrom(otherData, targetData = state.data) {
  const otherIds = getPlannerMeta(otherData).removedTaskIds || [];
  if (!otherIds.length) return;
  rememberRemovedTaskIds(otherIds, targetData);
}

function unionPlannerRemovedTaskIds(...stores) {
  const set = new Set();
  stores.forEach(data => {
    (getPlannerMeta(data).removedTaskIds || []).forEach(id => {
      if (id) set.add(String(id));
    });
  });
  return [...set].slice(-800);
}

function purgeRememberedRemovedTasks(data = state.data) {
  const removed = new Set((getPlannerMeta(data).removedTaskIds || []).filter(Boolean));
  if (!removed.size) return 0;
  let purged = 0;
  Object.entries(data || {}).forEach(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return;
    const before = (day.tasks || []).length;
    day.tasks = (day.tasks || []).filter(task => {
      if (!removed.has(task?.id)) return true;
      purged += 1;
      return false;
    });
    if ((day.tasks || []).length !== before && state.editingTaskId && removed.has(state.editingTaskId)) {
      state.editingTaskId = null;
    }
  });
  return purged;
}

/** Prefer newer savedAt; if missing, prefer more tombstones / fewer records; always union+purge. */
function chooseFresherPlannerData(localData, diskData) {
  const localMs = plannerSavedAtMs(localData);
  const diskMs = plannerSavedAtMs(diskData);
  let chosen;
  if (diskMs && localMs) chosen = diskMs >= localMs ? diskData : localData;
  else if (diskMs && !localMs) chosen = diskData;
  else if (localMs && !diskMs) chosen = localData;
  else {
    const localRemoved = (getPlannerMeta(localData).removedTaskIds || []).length;
    const diskRemoved = (getPlannerMeta(diskData).removedTaskIds || []).length;
    if (localRemoved !== diskRemoved) {
      chosen = localRemoved > diskRemoved ? localData : diskData;
    } else {
      const localCount = countPlannerRecords(localData);
      const diskCount = countPlannerRecords(diskData);
      if (localCount !== diskCount) chosen = localCount < diskCount ? localData : diskData;
      else chosen = diskCount > 0 ? diskData : localData;
    }
  }
  getPlannerMeta(chosen).removedTaskIds = unionPlannerRemovedTaskIds(localData, diskData, chosen);
  purgeRememberedRemovedTasks(chosen);
  return chosen;
}

function migrateData() {
  Object.entries(state.data).forEach(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return;
    day.tasks ||= [];
    day.entries ||= [];
    day.note ||= "";
    day.entries.forEach(entry => {
      entry.entryType ||= entry.taskId ? "task_work" : "calendar";
      entry.note ||= "";
      entry.owner ||= "";
    });
    day.tasks.forEach(task => {
      task.parentId ||= task.parentTaskId || task.parentTask || task.parent || "";
      task.dueDate ??= dateKey;
      task.dueTime ??= `${String(ScheduleHoursPolicy?.DEFAULT_WORK_END ?? 18).padStart(2, "0")}:00`;
      task.owner ||= getDefaultOwner();
      task.parentId ||= "";
      task.description ||= "";
      task.category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
        ? TaskCategoryPolicy.resolveTaskCategory(task)
        : (task.category || "work");
      task.color = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
        ? TaskCategoryPolicy.resolveTaskColor(task)
        : (task.color || "sage");
      task.priority = migratePriority(task.priority);
      // monthly_fixed is UI-only; never persist it. Repair any earlier mistaken writes.
      if (task.priority === "monthly_fixed") task.priority = "general_daily";
      task.progress = Number(task.progress || (task.status === "done" ? 100 : 0));
      const knownStatuses = new Set(["planned", "in_progress", "tracking", "done", "closed"]);
      if (!knownStatuses.has(task.status)) task.status = "planned";
      task.startedAt ||= "";
      task.completedAt ||= "";
      if (typeof TodoListPolicy?.ensureTaskCreatedAtIso === "function") {
        TodoListPolicy.ensureTaskCreatedAtIso(task, { storageDateKey: dateKey });
      } else {
        task.createdAtIso ||= new Date(`${dateKey}T09:00:00`).toISOString();
      }
      task.updatedAt ||= task.createdAtIso;
      task.businessBackground ||= "";
      task.problemReason ||= "";
      task.deliveryNote ||= "";
      task.dueRescheduleCount = Math.max(0, Number(task.dueRescheduleCount) || 0);
      task.recurrence ||= null;
      task.recurrenceGroupId ||= "";
      task.followUpFromTaskId ||= "";
      task.successorFromTaskId ||= "";
      task.memoFromTaskId ||= "";
      task.setupIncomplete = Boolean(task.setupIncomplete);
      if (typeof TaskStatusPolicy?.normalizeAttentionTask === "function") {
        TaskStatusPolicy.normalizeAttentionTask(task);
      } else {
        task.attentionOnly = Boolean(task.attentionOnly);
      }
      if (task.status === "closed") {
        task.status = "done";
        task.completedAt ||= task.updatedAt || new Date().toISOString();
      }
      if (task.completedAt && !task.attentionOnly && !TaskStatusPolicy.isTrackingStatus(task)) {
        task.status = "done";
        task.progress = 100;
      }
      task.startOverrideAt ||= "";
    });
  });
  // Second pass: sync entry category/color after all tasks are normalized.
  Object.entries(state.data).forEach(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return;
    (day.entries || []).forEach(entry => {
      const linkedTask = entry.taskId ? findTask(entry.taskId)?.task : null;
      entry.category = typeof TaskCategoryPolicy?.resolveEntryCategory === "function"
        ? TaskCategoryPolicy.resolveEntryCategory(entry, linkedTask)
        : (entry.category || (entry.entryType === "calendar" ? "meeting" : "work"));
      entry.color = typeof TaskCategoryPolicy?.colorForCategory === "function"
        ? TaskCategoryPolicy.colorForCategory(entry.category)
        : (entry.color || "sage");
    });
  });
  purgeRememberedRemovedTasks(state.data);
  if (typeof ScheduleHierarchyRepairPolicy?.repairPlannerData === "function") {
    ScheduleHierarchyRepairPolicy.repairPlannerData(state.data, {
      createId: () => crypto.randomUUID(),
      now: new Date()
    });
  }
  if (typeof ScheduleMeetingDemotePolicy?.demoteMeetingEventTasks === "function") {
    ScheduleMeetingDemotePolicy.demoteMeetingEventTasks(state.data);
  }
  collapseAttentionSuccessorDuplicates();
  backfillHistoricalTaskTimelines();
  backfillInvestmentProgressHistory();
  saveData();
}

/**
 * One-shot style history repair (idempotent):
 * 1) append past schedule notes into task.deliveryNote
 * 2) recompute open-task progress from invested / scheduled hours
 */
function backfillInvestmentProgressHistory() {
  const noteItems = [];
  Object.entries(state.data || {}).forEach(([dateKey, day]) => {
    (day.entries || []).forEach(entry => {
      if (!entry?.taskId) return;
      noteItems.push({
        taskId: entry.taskId,
        dateKey,
        start: entry.start,
        end: entry.end,
        note: entry.note || "",
        title: entry.title || ""
      });
    });
  });
  noteItems.sort((a, b) =>
    String(a.dateKey).localeCompare(String(b.dateKey))
    || Number(a.start) - Number(b.start)
    || String(a.note || a.title || "").localeCompare(String(b.note || b.title || ""))
  );
  let changed = false;
  noteItems.forEach(item => {
    if (applyInvestmentNoteToTask(item.taskId, item)) changed = true;
  });
  getAllTasks().forEach(({ task }) => {
    if (!task?.id) return;
    if (["done", "closed"].includes(task.status)) {
      if (Number(task.progress) !== 100) {
        task.progress = 100;
        changed = true;
      }
      return;
    }
    const previous = Number(task.progress) || 0;
    const next = computeScheduleDerivedProgress(task);
    if (next == null) return;
    // Keep any higher manual value; lift stale zeros up to schedule-derived progress.
    const merged = Math.max(previous, next);
    if (merged !== previous) {
      task.progress = merged;
      changed = true;
    }
  });
  return changed;
}

/** Re-scan all tasks on upgrade: fill missing created/started/completed times when inferrable. */
function backfillHistoricalTaskTimelines() {
  if (typeof TaskTimelineBackfillPolicy?.ensureTaskTimelineBackfill !== "function") return false;
  const isEnded = typeof TaskStatusPolicy?.isEndedStatus === "function"
    ? TaskStatusPolicy.isEndedStatus
    : status => status === "done" || status === "closed";
  let changed = false;
  Object.entries(state.data || {}).forEach(([dateKey, day]) => {
    (day.tasks || []).forEach(task => {
      if (!task?.id) return;
      const schedule = getTaskScheduleInfo(task.id);
      if (TaskTimelineBackfillPolicy.ensureTaskTimelineBackfill(task, {
        storageDateKey: dateKey,
        firstInvestIso: schedule?.firstStartIso || "",
        lastInvestEndIso: lastTaskScheduleEndIso(task.id),
        dueDateTimeIso: dueDateTimeToIso,
        isEndedStatus: isEnded,
        ensureCreatedAt: typeof TodoListPolicy?.ensureTaskCreatedAtIso === "function"
          ? t => TodoListPolicy.ensureTaskCreatedAtIso(t, { storageDateKey: dateKey })
          : null
      })) changed = true;
    });
  });
  return changed;
}

function collapseAttentionSuccessorDuplicates() {
  if (typeof TaskStatusPolicy?.attentionSuccessorIdsToRemove !== "function") return;
  const tasks = getAllTasks().map(({ task }) => task);
  const removeIds = new Set(TaskStatusPolicy.attentionSuccessorIdsToRemove(tasks));
  if (!removeIds.size) return;
  const retarget = new Map();
  tasks.forEach(task => {
    if (!removeIds.has(task.id)) return;
    const sourceId = task.successorFromTaskId || task.followUpFromTaskId || task.memoFromTaskId;
    if (sourceId) retarget.set(task.id, sourceId);
  });
  const sourceIds = new Set(retarget.values());
  tasks.forEach(task => {
    if (sourceIds.has(task.id) && !removeIds.has(task.id)) {
      TaskStatusPolicy.reopenAsAttentionMark(task);
    }
  });
  Object.values(state.data || {}).forEach(day => {
    (day.entries || []).forEach(entry => {
      const sourceId = retarget.get(entry.taskId);
      if (sourceId) entry.taskId = sourceId;
    });
  });
  removeIds.forEach(id => removeTaskRecordById(id));
}

function ensureEntryTaskLinks() {
  // Historical entries without a task link remain calendar-only records.
  // New task links are created explicitly from the entry type selector.
}

function saveData() {
  invalidateRecurringCatalogCache();
  invalidateTaskScheduleEntriesIndex();
  invalidateCalendarEntryCaches();
  invalidateTaskLookupCaches();
  getPlannerMeta(state.data).savedAt = new Date().toISOString();
  pruneEmptyPlannerDays(state.data);
  if (window.desktopAPI?.savePlannerData) {
    if (!persistentWritesEnabled) return;
    if (saveDataTimer) clearTimeout(saveDataTimer);
    saveDataTimer = setTimeout(() => {
      saveDataTimer = null;
      flushPlannerDataToDisk();
    }, SAVE_DATA_DEBOUNCE_MS);
    return;
  }
  writeLocalPlannerMirror(state.data);
}

function countPlannerRecords(data) {
  return Object.entries(data || {}).reduce((sum, [dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return sum;
    return sum + (day.tasks?.length || 0) + (day.entries?.length || 0) + (day.note ? 1 : 0);
  }, 0);
}

function getDay(key = state.selectedDate) {
  if (!state.data[key]) state.data[key] = { tasks: [], entries: [], note: "" };
  return state.data[key];
}

let allTaskRecordsCache = null;
let uniqueTasksCache = null;
let taskRecordByIdCache = null;
let childTasksCache = new Map();
let taskDurationCache = null;
let taskScheduledHoursCache = null;
let taskProgressNotesCache = null;

function invalidateTaskLookupCaches() {
  allTaskRecordsCache = null;
  uniqueTasksCache = null;
  taskRecordByIdCache = null;
  childTasksCache = new Map();
  taskDurationCache = null;
  taskScheduledHoursCache = null;
  taskProgressNotesCache = null;
}

function getAllTasks() {
  if (allTaskRecordsCache) return allTaskRecordsCache;
  allTaskRecordsCache = Object.entries(state.data).flatMap(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return [];
    return (day.tasks || []).map(task => ({ task, dateKey }));
  });
  return allTaskRecordsCache;
}

function getUniqueTasksList() {
  if (uniqueTasksCache) return uniqueTasksCache;
  uniqueTasksCache = uniqueTasks(getAllTasks().map(({ task }) => task));
  return uniqueTasksCache;
}

function findTask(id) {
  if (!id) return undefined;
  if (!taskRecordByIdCache) {
    taskRecordByIdCache = new Map();
    getAllTasks().forEach(item => {
      if (item?.task?.id && !taskRecordByIdCache.has(item.task.id)) {
        taskRecordByIdCache.set(item.task.id, item);
      }
    });
  }
  return taskRecordByIdCache.get(id);
}

function findTaskRecords(id) {
  return getAllTasks().filter(item => item.task.id === id);
}

function updateTaskRecords(id, updater) {
  findTaskRecords(id).forEach(({ task }) => updater(task));
}

function bindEvents() {
  bindDialogDismissControls();
  ensureGanttContextMenu();
  el.exportButton.addEventListener("click", () => {
    syncExportPeriodInputs(el.exportRangePreset?.value || "all");
    el.exportDialog.showModal();
  });
  el.exportRangePreset?.addEventListener("change", () => {
    syncExportPeriodInputs(el.exportRangePreset.value || "all");
  });
  el.exportPeriodStart?.addEventListener("change", () => {
    if (el.exportRangePreset && el.exportRangePreset.value !== "custom") {
      el.exportRangePreset.value = "custom";
    }
  });
  el.exportPeriodEnd?.addEventListener("change", () => {
    if (el.exportRangePreset && el.exportRangePreset.value !== "custom") {
      el.exportRangePreset.value = "custom";
    }
  });
  el.importButton?.addEventListener("click", () => importAllData());
  el.progressReviewButton.addEventListener("click", openProgressReview);
  el.progressReviewSearch?.addEventListener("input", () => filterProgressReviewCards());
  el.progressReviewApplyButton?.addEventListener("click", () => {
    saveProgressReview({ closeDialog: false });
  });
  el.progressReviewForm.addEventListener("submit", event => {
    event.preventDefault();
    saveProgressReview({ closeDialog: true });
  });
  el.progressQuickForm?.addEventListener("submit", event => {
    event.preventDefault();
    saveProgressQuickUpdate();
  });
  el.exportForm.addEventListener("submit", event => {
    event.preventDefault();
    const rawFormat = el.exportFormat?.value;
    const format = rawFormat === "xlsx" ? "xlsx" : (rawFormat === "html" ? "html" : "json");
    const preset = el.exportRangePreset?.value || "all";
    let period = null;
    if (preset !== "all") {
      const start = String(el.exportPeriodStart?.value || "").trim();
      const end = String(el.exportPeriodEnd?.value || "").trim();
      if (!start && !end) {
        showToast("请选择导出的开始或结束日期");
        return;
      }
      if (start && end && start > end) {
        showToast("开始日期不能晚于结束日期");
        return;
      }
      period = { start, end };
    }
    el.exportDialog.close();
    void exportAllData(format, period).catch(error => {
      console.error(error);
      showToast(`导出失败：${error?.message || error || "未知错误"}`);
    });
  });
  el.quickAddButton?.addEventListener("click", () => openNewFromQuickAdd("", { forceDialog: true }));
  el.quickTaskForm.addEventListener("submit", event => {
    event.preventDefault();
    quickCreateIncompleteFromInput();
  });
  el.taskAddTrigger?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    // 「+」仍可打开完整表单（含会议）；回车新建走待完善捷径。
    openNewFromQuickAdd("", { forceDialog: true });
  });
  el.quickTaskInput?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    quickCreateIncompleteFromInput();
  });
  el.taskCreateKind?.addEventListener("change", () => syncTaskCreateKindUi());
  el.panelAiImageInput?.addEventListener("change", async () => {
    const file = el.panelAiImageInput.files?.[0];
    el.panelAiImageInput.value = "";
    if (file) await extractAndCreateTaskFromImage({ file, source: "task-dialog" });
  });
  el.taskPanel?.addEventListener("paste", event => {
    handlePanelScreenshotPaste(event);
  });

  el.viewSwitcher.addEventListener("click", event => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    applyTaskView(button.dataset.view, { expand: false });
  });

  el.taskTabs.addEventListener("click", event => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;
    applyTaskFilter(button.dataset.filter);
  });
  el.meetingTabs?.addEventListener("click", event => {
    const button = event.target.closest("button[data-meeting-filter]");
    if (!button) return;
    applyMeetingFilter(button.dataset.meetingFilter);
  });
  el.taskTabsMoreMenu?.addEventListener("click", event => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;
    applyTaskFilter(button.dataset.filter);
    closeTaskTabsMoreMenu();
  });
  el.taskTabsMoreButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    const open = el.taskTabsMoreMenu?.hidden;
    if (open) openTaskTabsMoreMenu();
    else closeTaskTabsMoreMenu();
  });
  document.addEventListener("pointerdown", event => {
    if (el.taskTabsMore?.contains(event.target)) return;
    closeTaskTabsMoreMenu();
  });
  window.addEventListener("resize", () => {
    syncTaskPanelDensity();
    adaptTaskTabsOverflow();
  }, { passive: true });
  if (typeof ResizeObserver === "function") {
    if (el.taskPanel) {
      new ResizeObserver(() => {
        syncTaskPanelDensity();
        adaptTaskTabsOverflow();
      }).observe(el.taskPanel);
    } else if (el.taskTabsWrap) {
      new ResizeObserver(() => adaptTaskTabsOverflow()).observe(el.taskTabsWrap);
    }
  }

  el.taskListSearch?.addEventListener("input", () => {
    state.taskListSearch = el.taskListSearch.value;
    state.showContinueYesterdayOnly = false;
    clearAttentionAlarmSession();
    el.continueYesterdayButton?.classList.remove("active");
    el.taskSearchWrap?.classList.toggle("has-query", Boolean((el.taskListSearch.value || "").trim()));
    clearTimeout(taskListSearchTimer);
    taskListSearchTimer = setTimeout(() => {
      const selectionStart = el.taskListSearch.selectionStart;
      if (state.taskView === "project") renderProjectSurface();
      else renderTasks();
      el.taskListSearch.focus({ preventScroll: true });
      if (selectionStart !== null) el.taskListSearch.setSelectionRange(selectionStart, selectionStart);
    }, state.taskView === "project" ? 280 : 120);
  });
  el.taskListSearch?.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    let changed = false;
    if ((el.taskListSearch.value || "").trim()) {
      el.taskListSearch.value = "";
      state.taskListSearch = "";
      el.taskSearchWrap?.classList.remove("has-query");
      changed = true;
    }
    if (state.attentionAlarmTaskIds?.length) {
      clearAttentionAlarmSession();
      changed = true;
    }
    if (!changed) return;
    if (state.taskView === "project") renderProjectSurface();
    else renderTasks();
  });
  el.dueReminderDock?.addEventListener("click", () => openAttentionAlarmList());

  el.continueYesterdayButton?.addEventListener("click", () => {
    state.listKind = "todo";
    clearAttentionAlarmSession();
    state.showContinueYesterdayOnly = !state.showContinueYesterdayOnly;
    el.continueYesterdayButton.classList.toggle("active", state.showContinueYesterdayOnly);
    if (state.showContinueYesterdayOnly) {
      state.filter = "all";
      state.lastTodoFilter = "all";
      TodoListPolicy.saveFilter(state.filter);
      el.taskTabs.querySelectorAll("button").forEach(item => item.classList.toggle("active", item.dataset.filter === "all"));
    }
    renderTasks();
  });

  el.listKindTodo?.addEventListener("click", () => applyListKind("todo"));
  el.listKindMeeting?.addEventListener("click", () => applyListKind("meeting"));
  el.listKindMenuButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    if (el.listKindMenuPanel?.hidden) openListKindMenu();
    else closeListKindMenu();
  });
  el.listKindMenuPanel?.addEventListener("click", event => {
    const button = event.target.closest("button[data-list-kind]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    applyListKind(button.dataset.listKind === "meeting" ? "meeting" : "todo");
    closeListKindMenu();
  });
  document.addEventListener("pointerdown", event => {
    if (el.listKindMenu?.contains(event.target)) return;
    if (el.listKindMenuPanel?.contains(event.target)) return;
    closeListKindMenu();
  });
  window.addEventListener("resize", () => {
    if (!el.listKindMenuPanel?.hidden) positionListKindMenuPanel();
  }, { passive: true });

  el.mergeTaskButton?.addEventListener("click", () => openTaskMergeDialog());
  bindTaskMergePicker();
  el.taskMergeForm?.addEventListener("submit", event => {
    event.preventDefault();
    mergeTaskIntoTarget(state.editingTaskId, el.taskMergeTarget.value);
  });
  el.entryLinkConfirmCancel?.addEventListener("click", () => cancelPendingEntryLinkConfirm());
  el.entryLinkConfirmDialog?.addEventListener("cancel", event => {
    event.preventDefault();
    cancelPendingEntryLinkConfirm();
  });
  el.entryLinkConfirmCreate?.addEventListener("click", () => {
    if (!pendingEntrySave) return;
    const { resolve, entryPayload, createMode } = pendingEntrySave;
    if (createMode === "parent") {
      const parentTitle = el.entryLinkConfirmOptions.querySelector("#entryParentTaskTitle")?.value.trim() || "";
      if (!parentTitle) return showToast("请输入父级任务名称");
      if (TodoListPolicy.normalizeTitle(parentTitle) === TodoListPolicy.normalizeTitle(entryPayload.title)) {
        return showToast("父级任务名称需要与当前具体事项不同");
      }
      const existingParent = findTaskByNormalizedTitle(parentTitle);
      if (existingParent) {
        const existingLeaf = findLeafUnderParentByTitle(existingParent.id, entryPayload.title);
        if (existingLeaf) {
          pendingEntrySave = null;
          el.entryLinkConfirmDialog.close();
          showToast(`已关联到「${existingParent.title}」下的已有子待办，未重复创建`);
          resolve(existingLeaf.id);
          return;
        }
      }
      const task = createParentAndLeafFromEntryPayload(entryPayload, parentTitle);
      showToast(existingParent
        ? `已在已有父级「${existingParent.title}」下新建「${task.title}」`
        : `已新建父级「${parentTitle}」并挂入「${task.title}」`);
      pendingEntrySave = null;
      el.entryLinkConfirmDialog.close();
      resolve(task.id);
      return;
    }
    if (createMode === "under_parent") {
      const parentId = pendingEntrySave.selectedParentId
        || el.entryLinkConfirmOptions.querySelector(".entry-link-confirm-option[aria-selected='true']")?.dataset.taskId
        || "";
      if (!parentId) return showToast("请先选择要挂入的父级任务");
      const parent = findTask(parentId)?.task;
      if (!parent) return showToast("未找到所选父级，请重新选择");
      if (TodoListPolicy.normalizeTitle(parent.title) === TodoListPolicy.normalizeTitle(entryPayload.title)) {
        return showToast("父级名称不能与当前事项相同");
      }
      const linkedId = resolveCreateUnderExistingParent(entryPayload, parent.title);
      pendingEntrySave = null;
      el.entryLinkConfirmDialog.close();
      resolve(linkedId);
      return;
    }
    if (createMode === "similar_top_level" || createMode === "top_level") {
      const dateKey = state.editingEntryDateKey || state.selectedDate;
      const leaf = createStandaloneLeafFromEntry(entryPayload, dateKey);
      pendingEntrySave = null;
      el.entryLinkConfirmDialog.close();
      resolve(leaf.id);
      return;
    }
    // Similar-task dialog after「在已有父级下新建」：仍要新建 → 选父级再挂子任务
    const payload = entryPayload;
    const resolveFn = resolve;
    pendingEntrySave = null;
    el.entryLinkConfirmDialog.close();
    promptEntryCreateUnderParent(payload).then(resolveFn);
  });

  el.previousWeek = el.dateNavPrev;
  el.nextWeek = el.dateNavNext;

  el.dateNavPrev?.addEventListener("click", () => navigateCalendar(-1));
  el.dateNavNext?.addEventListener("click", () => navigateCalendar(1));
  el.todayButton.addEventListener("click", () => goToTodayDayView());
  el.monthPickerButton.addEventListener("click", () => el.datePicker.showPicker ? el.datePicker.showPicker() : el.datePicker.click());
  el.datePicker.addEventListener("change", () => el.datePicker.value && selectDate(fromDateKey(el.datePicker.value)));

  document.addEventListener("keydown", event => {
    if (!NavigationPolicy.shouldShowDateNav(state.taskView)) return;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest("dialog[open], input, textarea, select, [contenteditable='true']")) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateCalendar(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateCalendar(1);
    } else if (event.key === "t" || event.key === "T") {
      event.preventDefault();
      selectDate(new Date());
    }
  });

  el.taskEditForm.addEventListener("submit", event => {
    event.preventDefault();
    // Only the primary save button should create/update tasks.
    if (event.submitter?.hasAttribute?.("data-close-dialog")) {
      closeDialogById(event.submitter.getAttribute("data-close-dialog"));
      return;
    }
    saveTask();
  });
  el.taskDialogCloseButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    closeDialogById("taskDialog");
  });
  el.taskDialogCancelButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    closeDialogById("taskDialog");
  });
  el.taskDialog?.addEventListener("close", () => {
    if (!successorDialogCommitted) abandonPendingSuccessorRollback();
    successorDialogCommitted = false;
    if (suppressParentReviewAdvance) return;
    if (parentReviewAdvanceOnClose) {
      parentReviewAdvanceOnClose = false;
      scheduleParentReviewAdvance();
      return;
    }
    if (parentReviewPausedForFollowUp) {
      parentReviewPausedForFollowUp = false;
      scheduleParentReviewAdvance();
    }
  });
  el.deleteTaskButton.addEventListener("click", deleteEditingTask);
  el.closeTaskButton.addEventListener("click", closeEditingTask);
  el.taskCloseOnlyButton?.addEventListener("click", () => confirmCloseTaskChoice("only"));
  el.taskCloseSuccessorButton?.addEventListener("click", () => confirmCloseTaskChoice("successor"));
  el.taskFollowUpTracking?.addEventListener("change", () => syncAttentionMode("checkbox"));
  el.taskCloseConfirmDialog?.addEventListener("close", () => {
    const cancelledId = pendingCloseTaskId;
    pendingCloseTaskId = null;
    if (cancelledId && parentReviewResumeTaskId === cancelledId) {
      parentReviewResumeTaskId = null;
      pendingParentReviewQueue.unshift(cancelledId);
      scheduleParentReviewAdvance();
    }
  });
  el.taskProgress.addEventListener("input", () => el.taskProgressValue.textContent = `${el.taskProgress.value}%`);
  el.taskStatus.addEventListener("change", () => {
    syncAttentionMode("status");
    updateProgressAvailability();
  });
  el.taskParent.addEventListener("change", updateParentRequirements);
  bindTaskParentCombobox();
  el.taskPriority.addEventListener("change", () => {
    syncMonthlyRecurringFromPriority();
    updateRecurringOptions();
    restoreTaskStatusOptions({
      status: el.taskStatus?.value || "planned",
      priority: el.taskPriority.value
    });
    updateProgressAvailability();
  });
  el.taskMonthlyRecurring?.addEventListener("change", updateRecurringOptions);
  bindFlexibleDateTimeInput(el.taskDueDateTime, { kind: () => (isCreateMeetingKind() ? "start" : "end") });
  bindFlexibleDateTimeInput(el.taskMeetingEndDateTime, { kind: "end" });
  bindFlexibleDateTimeInput(el.taskActualStart, { kind: "start" });
  bindFlexibleDateTimeInput(el.taskActualEnd, { kind: "end" });
  bindFlexibleDateTimeInput(el.taskCloseCompletedAt, { kind: "end" });
  [
    el.taskDueDateTime,
    el.taskMeetingEndDateTime,
    el.taskActualStart,
    el.taskActualEnd,
    el.taskCloseCompletedAt
  ].forEach(input => bindDateTimeNudgeShortcuts(input));
  document.querySelectorAll("[data-datetime-nudge][data-datetime-nudge-target]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      const target = document.getElementById(button.dataset.datetimeNudgeTarget || "");
      applyDateTimeNudge(target, button.dataset.datetimeNudge === "month" ? "month" : "week");
    });
  });
  bindRichNoteEditor(el.taskBusinessBackground);
  bindRichNoteEditor(el.taskDeliveryNote);
  bindRichNoteEditor(el.entryMeetingMinutes);
  bindRichNoteEditor(el.progressQuickNote);
  bindWorkHourDateTimeDefault(el.taskActualStart, "start");
  bindWorkHourDateTimeDefault(el.taskActualEnd, "end");
  // 目标完成 / 会议开始：点选输入框时同样先带出当天+默认工时，与实际开始/结束一致。
  bindWorkHourDateTimeDefault(el.taskDueDateTime, () => (isCreateMeetingKind() ? "start" : "end"));
  bindWorkHourDateTimeDefault(el.taskMeetingEndDateTime, "end");
  document.querySelectorAll("[data-datetime-target]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      openDateTimePickerForInput(button.dataset.datetimeTarget, button);
    });
  });
  el.taskDueDateTime?.addEventListener("change", () => {
    ensureDueDateTimeUsesWorkEnd();
    const dueDate = getTaskDueParts().dueDate;
    if (isMonthlyPrioritySelected() && dueDate) {
      const currentUntil = el.taskRecurringUntil.value;
      if (!currentUntil || currentUntil < dueDate.slice(0, 7)) {
        el.taskRecurringUntil.value = defaultRecurringUntil(dueDate);
      }
    }
    if (!isCreateMeetingKind() || !el.taskMeetingEndDateTime) return;
    const startParts = parseDateTimeLocalParts(el.taskDueDateTime.value || "");
    const endParts = parseDateTimeLocalParts(el.taskMeetingEndDateTime.value || "");
    if (!startParts.dateKey || startParts.hour == null) return;
    const endEmpty = !String(el.taskMeetingEndDateTime.value || "").trim();
    const endInvalid = endParts.dateKey === startParts.dateKey && endParts.hour != null && endParts.hour <= startParts.hour;
    if (endEmpty || endInvalid) {
      el.taskMeetingEndDateTime.value = "";
      ensureMeetingEndDefault();
    }
  });
  el.taskSubtaskDraftInput?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    commitTaskSubtaskDraft();
  });
  el.taskActualStart?.addEventListener("change", () => {
    syncDerivedTaskStatusFromTimes();
  });
  el.taskActualEnd.addEventListener("change", () => {
    syncDerivedTaskStatusFromTimes();
  });

  el.entryForm.addEventListener("submit", event => {
    event.preventDefault();
    saveEntry();
  });
  el.entryDialog.addEventListener("close", () => {
    state.editingEntryId = null;
    state.editingEntryDateKey = null;
  });
  el.entryType.addEventListener("change", updateEntryTypeControls);
  bindEntryTaskCombobox();
  el.entryStart.addEventListener("change", () => {
    if (Number(el.entryEnd.value) <= Number(el.entryStart.value)) {
      el.entryEnd.value = Math.min(Number(el.entryStart.value) + 1, 24);
    }
  });
  el.colorPicker?.addEventListener("click", event => {
    const button = event.target.closest("button[data-color]");
    if (!button) return;
    state.selectedColor = button.dataset.color;
    el.colorPicker.querySelectorAll("button").forEach(item => item.classList.toggle("selected", item === button));
    syncEntryCategoryFromColor(state.selectedColor);
  });
  el.entryCategory?.addEventListener("change", () => {
    syncSelectedColorFromCategory();
  });
  el.deleteEntryButton.addEventListener("click", () => {
    cancelEditingEntry();
  });

  el.dayNoteButton.addEventListener("click", openNoteDialog);
  el.dayNoteText.addEventListener("click", openNoteDialog);
  el.noteForm.addEventListener("submit", event => {
    event.preventDefault();
    getDay().note = el.dayNoteInput.value.trim();
    saveData();
    el.noteDialog.close();
    render();
    showToast("当天备注已保存");
  });
  el.timelineWrap.addEventListener("scroll", () => {
    clearTimeout(timelineScrollBarTimer);
    el.timelineWrap.classList.add("is-scrolling");
    timelineScrollBarTimer = setTimeout(() => el.timelineWrap.classList.remove("is-scrolling"), 700);
  }, { passive: true });
  window.addEventListener("dragend", clearScheduleDragOver);
  window.addEventListener("drop", clearScheduleDragOver);
  // Bubble backup when a card-level bind is missing. Do not open on pointerup —
  // that races ahead of contextmenu and can swallow the working Gantt-style path.
  el.taskList.addEventListener("contextmenu", event => {
    if (event.defaultPrevented) return;
    const card = event.target?.closest?.(
      ".task-card[data-task-id], .project-card[data-task-id], .task-card[data-entry-id]"
    );
    if (!card) return;
    if (card.dataset.taskId) {
      const task = findTask(card.dataset.taskId)?.task;
      showListItemContextMenu(event, {
        kind: "task",
        id: card.dataset.taskId,
        open: task ? () => openTaskDialog(task) : null
      });
      return;
    }
    if (card.dataset.entryId) {
      showListItemContextMenu(event, {
        kind: "entry",
        id: card.dataset.entryId
      });
    }
  });
  el.taskList.addEventListener("scroll", () => {
    clearTimeout(taskListScrollBarTimer);
    el.taskList.classList.add("is-scrolling");
    taskListScrollBarTimer = setTimeout(() => el.taskList.classList.remove("is-scrolling"), 700);
  }, { passive: true });
}

function enableNativePicker(input) {
  input?.addEventListener("click", () => {
    try { input.showPicker?.(); } catch {}
  });
}

let uiScaleResizeTimer = 0;
let shellLayoutDragActive = false;
let shellLayoutDragWidth = 0;
let shellLayoutObserverWidth = 0;

// Dual-pane becomes unusable below this; auto-collapse to todo-only (联动隐藏视图).
const SHELL_FOCUS_MAX_WIDTH = 720;
// Focus chrome keeps 显示视图 + date + progress/AI all visible (no hide-into-☰).
// Full chrome + dual list titles need ~360–380; default 400 leaves edge padding.
const FOCUS_SHELL_WIDTH = 400;
const FOCUS_SHELL_MIN_HEIGHT = 640;
const FOCUS_SHELL_MIN_WIDTH = 380;
const SCHEDULE_REVEALED_STORAGE_KEY = "today-planner-schedule-revealed";
const VIEW_EXPAND_WIDTHS = {
  day: 920,
  week: 920,
  month: 1000,
  project: 1200
};
/** Settings dialog needs ~820×640 + chrome; expand host window instead of crushing the pane. */
const SETTINGS_HOST_MIN_WIDTH = 860;
const SETTINGS_HOST_MIN_HEIGHT = 700;
let settingsHostRestoreBounds = null;
let scheduleAutoHideLock = false;

function measureLayoutWidth() {
  const docWidth = document.documentElement?.clientWidth;
  const bodyWidth = document.body?.clientWidth;
  const inner = window.innerWidth;
  // Prefer layout viewport over innerWidth — Electron setBounds can leave
  // innerWidth stale for a frame (or longer) after a live drag.
  const width = docWidth || bodyWidth || inner || 0;
  return Math.round(width);
}

function syncShellLayoutClasses(widthHint) {
  const desktop = document.body.classList.contains("in-desktop");
  const width = Number.isFinite(widthHint) ? widthHint : measureLayoutWidth();
  const wasFocus = document.body.classList.contains("shell-focus");
  const narrow = desktop && width < 1180;
  const compact = desktop && width < 960;
  // Todo-only shell is driven by scheduleRevealed (视图显隐), not raw width —
  // so revealing a view can expand the window without remounting the left list.
  const focus = desktop && !state.scheduleRevealed;
  document.body.classList.toggle("shell-narrow", narrow);
  document.body.classList.toggle("shell-compact-topbar", compact);
  document.body.classList.toggle("shell-focus", focus);
  document.body.classList.toggle("schedule-revealed", desktop && state.scheduleRevealed);
  if (!focus) {
    document.body.classList.remove("task-panel-open");
    closeFocusViewMenu();
  }
  syncFocusViewButtonChrome();
  syncFocusSurfaceVisibility(focus, compact);
  if (wasFocus !== focus) {
    updateDateNavigationChrome();
    syncListKindSwitch();
  }
  // Focus toggle changes task-panel width from full-window ↔ split column;
  // density/tabs must resync or search/继续昨天 get clipped under the schedule.
  requestAnimationFrame(() => {
    syncTaskPanelDensity();
    adaptTaskTabsOverflow();
  });
  syncHeaderOverflow();
}

function syncFocusSurfaceVisibility(focus, compact) {
  const schedule = document.querySelector(".schedule-panel");
  const weekStrip = document.querySelector(".week-strip");
  // Hide schedule whenever the surface is collapsed (视图 off), regardless of width.
  const hideSchedule = !state.scheduleRevealed;
  if (schedule) {
    schedule.hidden = hideSchedule;
    schedule.setAttribute("aria-hidden", hideSchedule ? "true" : "false");
  }
  if (weekStrip) {
    const modeHidesWeek = document.body.classList.contains("month-mode")
      || document.body.classList.contains("week-mode")
      || document.body.classList.contains("project-mode");
    weekStrip.hidden = !!(hideSchedule || compact || modeHidesWeek);
  }
}

function maybeAutoHideScheduleForWidth(width) {
  if (scheduleAutoHideLock) return false;
  if (!document.body.classList.contains("in-desktop")) return false;
  if (!state.scheduleRevealed) return false;
  if (!Number.isFinite(width) || width >= SHELL_FOCUS_MAX_WIDTH) return false;
  scheduleAutoHideLock = true;
  try {
    hideScheduleSurface();
  } finally {
    scheduleAutoHideLock = false;
  }
  return true;
}

function scheduleShellLayoutSync(widthHint) {
  if (shellLayoutDragActive) {
    if (maybeAutoHideScheduleForWidth(shellLayoutDragWidth)) return;
    syncShellLayoutClasses(shellLayoutDragWidth);
    return;
  }
  const width = Number.isFinite(widthHint) ? widthHint : measureLayoutWidth();
  if (maybeAutoHideScheduleForWidth(width)) return;
  syncShellLayoutClasses(widthHint);
}

function applyUiScale() {
  const scale = UiScalePolicy?.uiScaleForWindow?.({
    width: measureLayoutWidth(),
    height: window.innerHeight,
    compact: document.body.classList.contains("compact")
  }) ?? 1;
  document.documentElement.style.setProperty("--ui-scale", scale.toFixed(3));
  const chromeScale = UiScalePolicy?.chromeScaleForWindow?.({
    width: measureLayoutWidth(),
    height: window.innerHeight,
    compact: document.body.classList.contains("compact")
  }) ?? 1;
  document.documentElement.style.setProperty("--chrome-scale", chromeScale.toFixed(3));
  scheduleShellLayoutSync();
}

function syncHeaderChromeCollapse(collapsed) {
  const on = !!collapsed;
  document.body.classList.toggle("header-chrome-collapsed", on);
  if (el.headerChromeMenu) {
    el.headerChromeMenu.hidden = !on;
    el.headerChromeMenu.setAttribute("aria-hidden", on ? "false" : "true");
  }
  if (!el.headerMoreButton) return;
  if (on) {
    el.headerMoreButton.textContent = "☰";
    el.headerMoreButton.title = "菜单";
    el.headerMoreButton.setAttribute("aria-label", "菜单");
  } else {
    el.headerMoreButton.textContent = "⋯";
    el.headerMoreButton.title = "更多操作";
    el.headerMoreButton.setAttribute("aria-label", "更多操作");
  }
}

function syncHeaderOverflow() {
  if (!el.headerTools || !el.headerToolsSlot || !el.headerMoreMenu || !el.headerMoreButton) return;
  const desktop = document.body.classList.contains("in-desktop");
  const actions = el.headerActions;
  const topbar = document.querySelector(".topbar");
  const menuWasOpen = el.headerMoreMenu.getAttribute("aria-hidden") !== "true"
    && !el.headerMoreMenu.hasAttribute("hidden");
  const chromeCollapse = desktop && document.body.classList.contains("shell-focus");

  const restoreToolsToSlot = () => {
    if (el.headerTools.parentElement !== el.headerToolsSlot) {
      el.headerToolsSlot.appendChild(el.headerTools);
    }
    setHeaderMoreButtonVisible(false);
    document.body.classList.remove("header-tools-overflow");
    syncHeaderChromeCollapse(false);
  };

  if (!desktop || !actions || !topbar) {
    restoreToolsToSlot();
    closeHeaderOverflowMenu();
    return;
  }

  // Measure with tools restored inline (Priority+ / overflow-toolbar pattern).
  restoreToolsToSlot();
  void topbar.offsetWidth;

  const gap = Number.parseFloat(getComputedStyle(actions).gap) || 6;
  const visibleWidth = node => {
    if (!node) return 0;
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return 0;
    return Math.ceil(node.getBoundingClientRect().width) || node.offsetWidth || 0;
  };

  const moreWidth = 34;
  const toolsWidth = visibleWidth(el.headerTools);
  const settingsWidth = chromeCollapse ? 0 : visibleWidth(el.settingsButton);
  // Progress + AI stay pinned on the main chrome; always reserve their width.
  const pinnedActionsWidth = visibleWidth(el.headerPinnedActions);
  const panelToggle = el.taskPanelToggle;
  const toggleWidth = visibleWidth(panelToggle);
  const viewWidth = chromeCollapse ? 0 : visibleWidth(el.viewSwitcher);
  // Focus keeps 显示视图 on the bar (only settings/window chrome collapse into ☰).
  const focusViewWidth = visibleWidth(el.focusViewChrome || el.focusViewButton);
  const windowWidth = chromeCollapse ? 0 : visibleWidth(document.querySelector(".window-controls"));
  const brandWidth = visibleWidth(document.querySelector(".brand"));
  const dateWidth = visibleWidth(el.topbarMain || document.querySelector(".topbar-main"));
  const topbarPad = (() => {
    const style = getComputedStyle(topbar);
    return (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
  })();
  const topbarGap = Number.parseFloat(getComputedStyle(topbar).columnGap) || 10;

  // Budget left after reserved chrome that must never clip.
  const reservedTrailing = settingsWidth + pinnedActionsWidth + focusViewWidth + moreWidth + windowWidth + gap * 3;
  const reservedLeading = viewWidth + brandWidth + dateWidth;
  const reservedGaps = topbarGap * 3;
  const availableForTools = topbar.clientWidth - topbarPad - reservedLeading - reservedTrailing - reservedGaps - toggleWidth;
  const toolsNeedRoom = toolsWidth > 0 && availableForTools < toolsWidth + gap;

  const forceOverflow = chromeCollapse
    || document.body.classList.contains("shell-narrow")
    || document.body.classList.contains("shell-compact-topbar")
    || measureLayoutWidth() < 1180
    || toolsNeedRoom;

  if (forceOverflow) {
    // Keep chrome menu after tools so the tray reads tools → view/settings → window.
    if (el.headerChromeMenu && el.headerChromeMenu.parentElement !== el.headerMoreMenu) {
      el.headerMoreMenu.appendChild(el.headerChromeMenu);
    }
    if (el.headerTools.parentElement !== el.headerMoreMenu) {
      el.headerMoreMenu.insertBefore(el.headerTools, el.headerChromeMenu || null);
    }
    setHeaderMoreButtonVisible(true);
    document.body.classList.add("header-tools-overflow");
    syncHeaderChromeCollapse(chromeCollapse);
  }

  if (!forceOverflow && menuWasOpen) closeHeaderOverflowMenu();
  else if (forceOverflow && menuWasOpen) openHeaderOverflowMenu();
}

function setHeaderMoreButtonVisible(visible) {
  if (!el.headerMoreButton) return;
  el.headerMoreButton.hidden = !visible;
  el.headerMoreButton.setAttribute("aria-hidden", visible ? "false" : "true");
  el.headerMoreButton.classList.toggle("is-visible", visible);
}

function openHeaderOverflowMenu() {
  if (!el.headerMoreMenu || !el.headerMoreButton) return;
  if (!document.body.classList.contains("header-tools-overflow")) return;
  if (el.headerTools && el.headerTools.parentElement !== el.headerMoreMenu) {
    el.headerMoreMenu.appendChild(el.headerTools);
  }
  if (el.headerMoreMenu.parentElement !== document.body) {
    document.body.appendChild(el.headerMoreMenu);
  }
  el.headerMoreMenu.hidden = false;
  el.headerMoreMenu.setAttribute("aria-hidden", "false");
  el.headerMoreButton.setAttribute("aria-expanded", "true");
  positionHeaderOverflowMenu();
}

function positionHeaderOverflowMenu() {
  if (!el.headerMoreMenu || !el.headerMoreButton || el.headerMoreMenu.hidden) return;
  const rect = el.headerMoreButton.getBoundingClientRect();
  const menu = el.headerMoreMenu;
  menu.style.position = "fixed";
  menu.style.top = `${Math.round(rect.bottom + 6)}px`;
  menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
  menu.style.left = "auto";
  menu.style.zIndex = "5000";
}

function closeHeaderOverflowMenu() {
  if (!el.headerMoreMenu || !el.headerMoreButton) return;
  el.headerMoreMenu.hidden = true;
  el.headerMoreMenu.setAttribute("aria-hidden", "true");
  el.headerMoreButton.setAttribute("aria-expanded", "false");
}

function toggleHeaderOverflowMenu() {
  if (!el.headerMoreMenu || !el.headerMoreButton) return;
  if (!document.body.classList.contains("header-tools-overflow")) {
    // Space is tight enough to show the control; force a resync then open.
    syncHeaderOverflow();
    if (!document.body.classList.contains("header-tools-overflow")) return;
  }
  if (el.headerMoreMenu.hidden) openHeaderOverflowMenu();
  else closeHeaderOverflowMenu();
}

function bindHeaderOverflow() {
  if (!el.headerMoreButton) return;
  el.headerMoreButton.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    toggleHeaderOverflowMenu();
  });
  el.headerTools?.addEventListener("click", event => {
    if (!document.body.classList.contains("header-tools-overflow")) return;
    const button = event.target.closest("button");
    if (!button || button.id === "glassToggleButton") return;
    closeHeaderOverflowMenu();
  });
  el.headerChromeMenu?.addEventListener("click", event => {
    const button = event.target.closest("[data-chrome-action]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const action = button.dataset.chromeAction;
    if (action === "view") {
      closeHeaderOverflowMenu();
      if (state.scheduleRevealed) {
        hideScheduleSurface();
        return;
      }
      // Re-open the view picker anchored to the hamburger after the tray closes.
      requestAnimationFrame(() => {
        if (el.focusViewMenu?.hidden === false) return;
        openFocusViewMenu();
      });
      return;
    }
    if (action === "settings") {
      closeHeaderOverflowMenu();
      openSettingsDialog();
      return;
    }
    if (action === "minimize") {
      closeHeaderOverflowMenu();
      window.desktopAPI?.minimize?.();
      return;
    }
    if (action === "maximize") {
      closeHeaderOverflowMenu();
      el.maximizeWindow?.click();
      return;
    }
    if (action === "close") {
      closeHeaderOverflowMenu();
      window.desktopAPI?.quit?.();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (el.headerMoreButton?.contains(event.target)) return;
    if (el.headerMoreMenu?.contains(event.target)) return;
    if (el.headerOverflow?.contains(event.target)) return;
    if (el.focusViewMenu?.contains(event.target)) return;
    closeHeaderOverflowMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeHeaderOverflowMenu();
  });
  window.addEventListener("resize", () => {
    syncHeaderOverflow();
    positionHeaderOverflowMenu();
  }, { passive: true });
  const topbar = document.querySelector(".topbar");
  if (topbar && typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => {
      syncHeaderOverflow();
      positionHeaderOverflowMenu();
    });
    observer.observe(topbar);
  }
  syncHeaderOverflow();
}

function updateGlassToggleChrome(glass) {
  if (!el.glassToggleButton) return;
  const on = !!glass;
  el.glassToggleButton.setAttribute("aria-pressed", on ? "true" : "false");
  el.glassToggleButton.classList.toggle("is-active", on);
  el.glassToggleButton.title = on ? "关闭玻璃背景" : "开启玻璃背景";
}

function refreshAfterGlassModeChange() {
  if (typeof render !== "function") return;
  try { render(); } catch (_) { /* boot may not be ready */ }
}

async function toggleGlassMode() {
  if (!window.desktopAPI) return;
  const next = !document.body.classList.contains("glass-mode");
  if (window.desktopAPI.saveSettings) {
    const saved = await window.desktopAPI.saveSettings({ glass: next });
    document.body.classList.toggle("glass-mode", !!saved?.glass);
    if (el.settingGlass) el.settingGlass.checked = !!saved?.glass;
    updateGlassToggleChrome(saved?.glass);
    refreshAfterGlassModeChange();
    showToast(saved?.glass ? "已开启玻璃背景" : "已关闭玻璃背景");
    return;
  }
  const glass = await window.desktopAPI.toggleGlass?.();
  if (glass !== undefined) {
    document.body.classList.toggle("glass-mode", !!glass);
    updateGlassToggleChrome(glass);
    refreshAfterGlassModeChange();
  }
}

function bindTaskPanelToggle() {
  el.taskPanelToggle?.addEventListener("click", () => {
    if (!document.body.classList.contains("shell-focus")) return;
    const open = document.body.classList.toggle("task-panel-open");
    el.taskPanelToggle.setAttribute("aria-pressed", open ? "true" : "false");
    el.taskPanelToggle.title = open ? "收起待办清单" : "显示待办清单";
  });
}

function closeFocusViewMenu() {
  if (!el.focusViewMenu || !el.focusViewButton) return;
  el.focusViewMenu.hidden = true;
  el.focusViewMenu.setAttribute("aria-hidden", "true");
  el.focusViewButton.setAttribute("aria-expanded", "false");
  if (el.focusViewChrome && el.focusViewMenu.parentElement !== el.focusViewChrome) {
    el.focusViewChrome.appendChild(el.focusViewMenu);
  }
}

function syncFocusViewButtonChrome() {
  if (!el.focusViewButton) return;
  const label = state.scheduleRevealed ? "隐藏视图" : "显示视图";
  if (el.focusViewButton.textContent !== label) {
    el.focusViewButton.textContent = label;
  }
  if (state.scheduleRevealed) {
    el.focusViewButton.title = "隐藏右侧日程 / 甘特，回到待办清单";
    el.focusViewButton.setAttribute("aria-label", "隐藏视图");
    el.focusViewButton.setAttribute("aria-pressed", "true");
  } else {
    el.focusViewButton.title = "显示视图：选择日 / 周 / 月 / 项目";
    el.focusViewButton.setAttribute("aria-label", "显示视图");
    el.focusViewButton.setAttribute("aria-pressed", "false");
  }
  const overflowViewLabel = el.headerChromeMenu?.querySelector?.('[data-chrome-action="view"] span');
  if (overflowViewLabel && overflowViewLabel.textContent !== label) {
    overflowViewLabel.textContent = label;
  }
}

function openFocusViewMenu() {
  if (!el.focusViewMenu || !el.focusViewButton) return;
  if (state.scheduleRevealed) return;
  if (!document.body.classList.contains("in-desktop")) return;
  el.focusViewMenu.hidden = false;
  el.focusViewMenu.setAttribute("aria-hidden", "false");
  el.focusViewButton.setAttribute("aria-expanded", "true");
  const anchor = document.body.classList.contains("header-chrome-collapsed")
    && el.headerMoreButton
    && !el.headerMoreButton.hidden
    ? el.headerMoreButton
    : el.focusViewButton;
  const rect = anchor.getBoundingClientRect();
  const menu = el.focusViewMenu;
  if (menu.parentElement !== document.body) document.body.appendChild(menu);
  menu.style.position = "fixed";
  menu.style.top = `${Math.round(rect.bottom + 6)}px`;
  menu.style.right = `${Math.max(8, Math.round(window.innerWidth - rect.right))}px`;
  menu.style.left = "auto";
  menu.style.zIndex = "5000";
}

function toggleFocusViewMenu() {
  if (!el.focusViewMenu) return;
  if (el.focusViewMenu.hidden) openFocusViewMenu();
  else closeFocusViewMenu();
}

function expandWindowForView(view) {
  const targetWidth = VIEW_EXPAND_WIDTHS[view] || VIEW_EXPAND_WIDTHS.day;
  const width = Math.max(window.outerWidth || window.innerWidth, targetWidth);
  const height = Math.max(window.outerHeight || window.innerHeight, 700);
  if (window.desktopAPI?.setWindowBounds) {
    window.desktopAPI.setWindowBounds({
      x: window.screenX,
      y: window.screenY,
      width,
      height
    });
    return;
  }
  try {
    window.resizeTo(width, height);
  } catch {}
}

function shrinkWindowToFocusShell() {
  const height = Math.max(
    FOCUS_SHELL_MIN_HEIGHT,
    Math.min(window.outerHeight || FOCUS_SHELL_MIN_HEIGHT, 900)
  );
  if (window.desktopAPI?.setWindowBounds) {
    window.desktopAPI.setWindowBounds({
      x: window.screenX,
      y: window.screenY,
      width: FOCUS_SHELL_WIDTH,
      height
    });
    return;
  }
  try {
    window.resizeTo(FOCUS_SHELL_WIDTH, height);
  } catch {}
}

function loadScheduleRevealedPreference() {
  try {
    return localStorage.getItem(SCHEDULE_REVEALED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveScheduleRevealedPreference(revealed) {
  try {
    localStorage.setItem(SCHEDULE_REVEALED_STORAGE_KEY, revealed ? "1" : "0");
  } catch {
    /* ignore quota / private mode */
  }
}

function revealScheduleSurface(view = state.taskView || "day") {
  const nextView = view || "day";
  state.scheduleRevealed = true;
  saveScheduleRevealedPreference(true);
  applyTaskView(nextView, { expand: true });
}

function hideScheduleSurface() {
  if (!state.scheduleRevealed && document.body.classList.contains("shell-focus")) {
    closeFocusViewMenu();
    return;
  }
  closeFocusViewMenu();
  state.scheduleRevealed = false;
  saveScheduleRevealedPreference(false);
  // Project mode CSS hides .task-panel; week/month skip the focus-shell grid.
  // Collapse must return to day so the todo list is actually painted again.
  if (state.taskView !== "day") {
    state.taskView = "day";
    state.projectViewNeedsAnchor = false;
    state.projectWindowStart = null;
    state.projectWindowEnd = null;
    state.projectGanttLastExtend = null;
    el.viewSwitcher?.querySelectorAll("button[data-view]").forEach(item => {
      item.classList.toggle("active", item.dataset.view === "day");
    });
  }
  shrinkWindowToFocusShell();
  syncShellLayoutClasses(FOCUS_SHELL_WIDTH);
  render();
}

function applyTaskView(view, { expand = false } = {}) {
  const previousView = state.taskView;
  state.taskView = view;
  state.projectViewNeedsAnchor = state.taskView === "project" && previousView !== "project";
  if (state.projectViewNeedsAnchor) state.projectAnchorDate = toDateKey(new Date());
  if (state.taskView === "project") {
    state.projectWindowStart = null;
    state.projectWindowEnd = null;
    state.projectGanttLastExtend = null;
  }
  el.viewSwitcher?.querySelectorAll("button[data-view]").forEach(item => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  if (expand) {
    state.scheduleRevealed = true;
    saveScheduleRevealedPreference(true);
    expandWindowForView(view);
  }
  syncShellLayoutClasses();
  render({ scope: "view" });
}

function bindFocusViewMenu() {
  if (!el.focusViewButton || !el.focusViewMenu) return;
  el.focusViewButton.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    // 视图 = show/hide: when schedule is open, click collapses back to todo-only.
    if (state.scheduleRevealed) {
      hideScheduleSurface();
      return;
    }
    toggleFocusViewMenu();
  });
  el.focusViewMenu.addEventListener("click", event => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    event.preventDefault();
    closeFocusViewMenu();
    revealScheduleSurface(button.dataset.view);
  });
  document.addEventListener("pointerdown", event => {
    if (el.focusViewButton?.contains(event.target)) return;
    if (el.focusViewMenu?.contains(event.target)) return;
    closeFocusViewMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeFocusViewMenu();
  });
}

function topbarWindowChromeTarget(target) {
  return !target?.closest?.(
    "button, input, select, a, label, textarea, option, .window-controls, .header-view-switcher, .focus-view-chrome, .header-actions, .header-overflow, .date-controls, .header-tools, .soft-button, .icon-button, .date-picker-button"
  );
}

function bindTopbarWindowChrome(runToggleMaximize) {
  const topbar = document.querySelector(".topbar");
  if (!topbar || !window.desktopAPI?.setWindowBounds) return;
  let drag = null;

  topbar.addEventListener("dblclick", event => {
    if (!topbarWindowChromeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    runToggleMaximize?.();
  });

  topbar.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    if (!topbarWindowChromeTarget(event.target)) return;
    drag = {
      pointerId: event.pointerId,
      startScreenX: event.screenX,
      startScreenY: event.screenY,
      originX: window.screenX,
      originY: window.screenY,
      width: window.outerWidth,
      height: window.outerHeight,
      moved: false,
      restoring: false
    };
    try { topbar.setPointerCapture(event.pointerId); } catch {}
  });

  topbar.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.pointerId || drag.restoring) return;
    const dx = event.screenX - drag.startScreenX;
    const dy = event.screenY - drag.startScreenY;
    if (!drag.moved && (dx * dx + dy * dy) < 25) return;
    drag.moved = true;
    if (document.body.classList.contains("window-maximized")) {
      drag.restoring = true;
      Promise.resolve(runToggleMaximize?.()).then(() => {
        drag = {
          pointerId: event.pointerId,
          startScreenX: event.screenX,
          startScreenY: event.screenY,
          originX: window.screenX,
          originY: window.screenY,
          width: window.outerWidth,
          height: window.outerHeight,
          moved: true,
          restoring: false
        };
      }).catch(() => { if (drag) drag.restoring = false; });
      return;
    }
    window.desktopAPI.setWindowBounds({
      x: Math.round(drag.originX + dx),
      y: Math.round(drag.originY + dy),
      width: drag.width,
      height: drag.height
    });
  });

  const endDrag = event => {
    if (!drag) return;
    if (event && event.pointerId != null && event.pointerId !== drag.pointerId) return;
    drag = null;
  };
  topbar.addEventListener("pointerup", endDrag);
  topbar.addEventListener("pointercancel", endDrag);
  topbar.addEventListener("lostpointercapture", endDrag);
}

function bindWindowResize() {
  if (!window.desktopAPI?.setWindowBounds && !window.desktopAPI?.resizeBy) return;
  const minWidth = FOCUS_SHELL_MIN_WIDTH;
  const minHeight = 520;
  document.querySelectorAll(".app-shell [data-resize-edge], .app-shell [data-resize-axis]").forEach(handle => {
    handle.addEventListener("pointerdown", event => {
      event.preventDefault();
      event.stopPropagation();
      const edge = handle.dataset.resizeEdge || ({
        x: "right",
        y: "bottom",
        both: "se"
      }[handle.dataset.resizeAxis] || "se");
      const startX = event.screenX;
      const startY = event.screenY;
      const startBounds = {
        x: window.screenX,
        y: window.screenY,
        width: window.outerWidth,
        height: window.outerHeight
      };
      const frameChromeX = Math.max(0, startBounds.width - measureLayoutWidth());
      shellLayoutDragActive = true;
      shellLayoutDragWidth = measureLayoutWidth();
      handle.setPointerCapture(event.pointerId);
      const move = moveEvent => {
        const dx = moveEvent.screenX - startX;
        const dy = moveEvent.screenY - startY;
        let x = startBounds.x;
        let y = startBounds.y;
        let width = startBounds.width;
        let height = startBounds.height;
        const resizeEast = edge === "right" || edge === "ne" || edge === "se";
        const resizeWest = edge === "left" || edge === "nw" || edge === "sw";
        const resizeSouth = edge === "bottom" || edge === "se" || edge === "sw";
        const resizeNorth = edge === "top" || edge === "ne" || edge === "nw";
        if (resizeEast) width = startBounds.width + dx;
        if (resizeWest) {
          width = startBounds.width - dx;
          x = startBounds.x + dx;
        }
        if (resizeSouth) height = startBounds.height + dy;
        if (resizeNorth) {
          height = startBounds.height - dy;
          y = startBounds.y + dy;
        }
        if (width < minWidth) {
          if (resizeWest) x -= minWidth - width;
          width = minWidth;
        }
        if (height < minHeight) {
          if (resizeNorth) y -= minHeight - height;
          height = minHeight;
        }
        if (window.desktopAPI.setWindowBounds) {
          window.desktopAPI.setWindowBounds({ x, y, width, height });
        } else {
          window.desktopAPI.resizeBy(width, height);
        }
        // Live drag must not wait for a possibly-stale window.innerWidth / resize event.
        shellLayoutDragWidth = Math.max(0, width - frameChromeX);
        // Narrow past dual-pane comfort → same as 隐藏视图 (snap to todo-only shell).
        if (maybeAutoHideScheduleForWidth(shellLayoutDragWidth)) {
          try { handle.releasePointerCapture(moveEvent.pointerId); } catch {}
          finish();
          return;
        }
        syncShellLayoutClasses(shellLayoutDragWidth);
      };
      const finish = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", finish);
        handle.removeEventListener("pointercancel", finish);
        shellLayoutDragActive = false;
        // Keep the drag target width first — a stale resize/innerWidth must not
        // briefly restore the wide split layout after narrowing.
        syncShellLayoutClasses(shellLayoutDragWidth);
        requestAnimationFrame(() => {
          syncShellLayoutClasses();
          requestAnimationFrame(() => {
            syncShellLayoutClasses();
            applyUiScale();
          });
        });
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", finish);
      handle.addEventListener("pointercancel", finish);
    });
  });
}

function updateMaximizeChrome(maximized) {
  const on = !!maximized;
  if (el.maximizeWindow) {
    el.maximizeWindow.classList.toggle("is-maximized", on);
    el.maximizeWindow.title = on ? "向下还原" : "最大化";
    el.maximizeWindow.setAttribute("aria-label", on ? "向下还原" : "最大化");
    el.maximizeWindow.textContent = on ? "❐" : "□";
  }
  if (el.headerChromeMaximize) {
    const label = el.headerChromeMaximize.querySelector("span");
    if (label) label.textContent = on ? "向下还原" : "最大化";
    el.headerChromeMaximize.classList.toggle("is-maximized", on);
  }
  document.body.classList.toggle("window-maximized", on);
}

function bindUiScale() {
  applyUiScale();
  const onViewportResize = () => {
    // During custom edge-drag, trust the target width; stale window resize
    // events are what made wide→narrow differ from a cold narrow open.
    scheduleShellLayoutSync();
    clearTimeout(uiScaleResizeTimer);
    uiScaleResizeTimer = setTimeout(() => {
      if (shellLayoutDragActive) return;
      const scale = UiScalePolicy?.uiScaleForWindow?.({
        width: measureLayoutWidth(),
        height: window.innerHeight,
        compact: document.body.classList.contains("compact")
      }) ?? 1;
      document.documentElement.style.setProperty("--ui-scale", scale.toFixed(3));
      const chromeScale = UiScalePolicy?.chromeScaleForWindow?.({
        width: measureLayoutWidth(),
        height: window.innerHeight,
        compact: document.body.classList.contains("compact")
      }) ?? 1;
      document.documentElement.style.setProperty("--chrome-scale", chromeScale.toFixed(3));
    }, 80);
  };
  window.addEventListener("resize", onViewportResize, { passive: true });
  window.visualViewport?.addEventListener("resize", onViewportResize, { passive: true });
  if (typeof ResizeObserver === "function") {
    shellLayoutObserverWidth = measureLayoutWidth();
    const observer = new ResizeObserver(() => {
      const next = measureLayoutWidth();
      if (Math.abs(next - shellLayoutObserverWidth) < 1) return;
      shellLayoutObserverWidth = next;
      onViewportResize();
    });
    observer.observe(document.documentElement);
  }
}

async function initDesktop() {
  if (!window.desktopAPI) return;
  document.body.classList.add("in-desktop");
  const desktopSettings = await window.desktopAPI.getSettings?.();
  document.body.classList.remove("compact");
  localStorage.removeItem("today-planner-compact");
  if (desktopSettings?.profileName != null) {
    const migrated = applyProfileName(desktopSettings.profileName, { migrateOwners: true });
    if (migrated > 0) saveData();
  }
  if (desktopSettings) applyStoredWorkHours(desktopSettings);
  const pinned = await window.desktopAPI.getPinned();
  document.body.classList.toggle("pinned", pinned);
  const syncLock = locked => {
    document.body.classList.toggle("desktop-locked", !!locked);
  };
  const syncGlass = (glass, { rerender = true } = {}) => {
    document.body.classList.toggle("glass-mode", glass);
    updateGlassToggleChrome(glass);
    if (el.settingGlass) el.settingGlass.checked = !!glass;
    if (rerender) refreshAfterGlassModeChange();
  };
  syncGlass(await window.desktopAPI.getGlass(), { rerender: false });
  window.desktopAPI.onGlassChanged(glass => syncGlass(glass, { rerender: true }));
  syncLock(await window.desktopAPI.getLocked());
  window.desktopAPI.onLockChanged(syncLock);
  window.desktopAPI.onNotifyClicked?.(payload => {
    if (payload?.kind === "attention-alarm") openAttentionAlarmList();
  });
  el.minimizeWindow.addEventListener("click", () => window.desktopAPI.minimize());
  const runToggleMaximize = async () => {
    if (!window.desktopAPI?.toggleMaximize) return false;
    const maximized = await window.desktopAPI.toggleMaximize();
    updateMaximizeChrome(maximized);
    applyUiScale();
    return maximized;
  };
  el.maximizeWindow?.addEventListener("click", () => { runToggleMaximize(); });
  bindTopbarWindowChrome(runToggleMaximize);
  window.desktopAPI.onMaximizeChanged?.(maximized => {
    updateMaximizeChrome(maximized);
    applyUiScale();
  });
  updateMaximizeChrome(await window.desktopAPI.isMaximized?.().catch(() => false));
  window.desktopAPI.onShellWidthChanged?.(width => {
    if (!Number.isFinite(width) || width <= 0) return;
    // Authoritative content width from main process — beats stale renderer innerWidth.
    if (shellLayoutDragActive) {
      shellLayoutDragWidth = width;
      syncShellLayoutClasses(width);
      return;
    }
    syncShellLayoutClasses(width);
  });
  el.closeWindow.addEventListener("click", () => window.desktopAPI.quit());
  el.glassToggleButton?.addEventListener("click", () => toggleGlassMode());
  el.settingsButton?.addEventListener("click", openSettingsDialog);
  bindSettingsNav();
  el.settingGlass?.addEventListener("change", async () => {
    if (!window.desktopAPI?.saveSettings) return;
    const saved = await window.desktopAPI.saveSettings({ glass: el.settingGlass.checked });
    document.body.classList.toggle("glass-mode", !!saved?.glass);
    updateGlassToggleChrome(saved?.glass);
    refreshAfterGlassModeChange();
    showToast(saved?.glass ? "已开启玻璃背景" : "已关闭玻璃背景");
  });
  el.checkUpdateButton?.addEventListener("click", async () => {
    if (!window.desktopAPI?.checkForUpdates) {
      showToast("当前环境不支持检查更新");
      return;
    }
    showToast("正在检查更新…");
    try {
      await window.desktopAPI.checkForUpdates();
    } catch (error) {
      showToast(error?.message || "检查更新失败");
    }
  });
  el.aiAssistantButton?.addEventListener("click", openAiDialog);
  el.aiQuickActions?.addEventListener("click", event => {
    const screenshotHint = event.target.closest("#aiScreenshotHintButton, [data-ai-mode='screenshot']");
    if (screenshotHint) {
      el.aiStatus.textContent = "请粘贴或附加一张截图，然后发送；将直接创建 1 条待办。";
      el.aiImageInput?.click();
      return;
    }
    const button = event.target.closest("[data-ai-prompt]");
    if (!button) return;
    el.aiPrompt.value = button.dataset.aiPrompt;
    if (button.textContent.includes("本周")) setAiRangeForWeek();
    el.aiPrompt.focus();
  });
  el.aiForm?.addEventListener("submit", event => { event.preventDefault(); submitAiAssistant(); });
  el.aiCopyButton?.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    const text = getAiCopyText();
    if (!text) {
      showToast("暂无可复制的 AI 结果");
      return;
    }
    const ok = await copyTextToClipboard(text);
    showToast(ok ? "AI 结果已复制" : "复制失败，请手动选择文本复制");
  });
  el.aiExportTablesButton?.addEventListener("click", () => exportLatestAiTables());
  el.aiClearChatButton?.addEventListener("click", () => clearAiChat());
  el.aiAttachImageButton?.addEventListener("click", () => el.aiImageInput?.click());
  el.aiImageInput?.addEventListener("change", async () => {
    const file = el.aiImageInput.files?.[0];
    el.aiImageInput.value = "";
    if (file) await setAiAttachmentFromFile(file);
  });
  el.aiAttachmentClear?.addEventListener("click", clearAiAttachment);
  el.aiPrompt?.addEventListener("paste", event => handleAiImagePaste(event));
  el.aiPrompt?.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    if (event.isComposing || event.keyCode === 229) return;
    // Enter / Ctrl+Enter / Cmd+Enter 发送；Shift+Enter 换行
    if (event.shiftKey && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    submitAiAssistant();
  });
  el.aiDialog?.addEventListener("dragover", event => {
    if (![...event.dataTransfer?.types || []].includes("Files")) return;
    event.preventDefault();
  });
  el.aiDialog?.addEventListener("drop", async event => {
    const file = [...(event.dataTransfer?.files || [])].find(item => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    await setAiAttachmentFromFile(file);
  });
  bindTaskAiDropzone();
  bindAiBatchDraftDialog();
  el.settingsForm?.addEventListener("submit", event => {
    event.preventDefault();
    saveDesktopSettings();
  });
  el.addCategoryButton?.addEventListener("click", event => {
    event.preventDefault();
    closeCategoryColorPalette();
    TaskCategoryPolicy?.createCategory?.({
      label: "新分类",
      color: TaskCategoryPolicy.DEFAULT_COLOR || "#638576"
    });
    renderSettingsCategoryList({ focusLast: true });
    refreshCategorySelects();
  });
  bindSettingsCategoryListInteractions();
  el.settingsDialog?.addEventListener("close", () => {
    closeCategoryColorPalette();
    restoreSettingsHostSize();
    resetSecretInputVisibility(el.settingsDialog);
  });
  bindSecretInputToggles(document);
  document.addEventListener("pointerdown", event => {
    const palette = document.getElementById("categoryColorPalette");
    if (!palette) return;
    if (palette.contains(event.target) || event.target.closest?.("[data-category-open-palette]")) return;
    closeCategoryColorPalette();
  });
  el.aiDetectModelsButton?.addEventListener("click", () => refreshAiProviderModels({ forceList: true }));
  el.settingAiApiKey?.addEventListener("change", () => refreshAiProviderModels({ forceList: true }));
  el.settingAiProvider?.addEventListener("change", () => {
    syncAiBaseUrlPlaceholder();
    refreshAiProviderModels({ forceList: true });
  });
  el.settingAiBaseUrl?.addEventListener("change", () => {
    refreshAiProviderModels({ forceList: true });
  });
  // Restore last 视图 preference so a wide shell never looks like “日程被清空”.
  const preferSchedule = loadScheduleRevealedPreference();
  state.scheduleRevealed = preferSchedule;
  if (preferSchedule) {
    expandWindowForView(state.taskView || "day");
    syncShellLayoutClasses();
  } else {
    shrinkWindowToFocusShell();
    syncShellLayoutClasses(FOCUS_SHELL_WIDTH);
  }
  // in-desktop is required for shell-* classes; sync after desktop boot so a
  // cold narrow window matches a later wide→narrow drag.
  applyUiScale();
  syncFocusViewButtonChrome();
  syncFocusSurfaceVisibility(!state.scheduleRevealed, document.body.classList.contains("shell-compact-topbar"));
}

async function renderAppVersion() {
  const version = await window.desktopAPI?.getVersion?.().catch(() => "") || "";
  const label = version ? `v${version}` : "网页版";
  if (el.appVersionBadge) el.appVersionBadge.textContent = label;
  if (el.settingsAppVersion) el.settingsAppVersion.textContent = label;
}

function hideUpdateProgressBanner() {
  if (!el.updateProgress) return;
  try {
    if (typeof el.updateProgress.hidePopover === "function" && el.updateProgress.matches?.(":popover-open")) {
      el.updateProgress.hidePopover();
    }
  } catch (_) { /* ignore */ }
  el.updateProgress.classList.add("hidden");
  el.updateProgress.classList.remove("done", "error");
  if (el.updateProgressBar) el.updateProgressBar.style.width = "0%";
}

function showUpdateProgressBanner() {
  if (!el.updateProgress) return;
  el.updateProgress.classList.remove("hidden");
  try {
    if (typeof el.updateProgress.showPopover === "function") el.updateProgress.showPopover();
  } catch (_) { /* ignore */ }
}

function bindUpdateProgress() {
  window.desktopAPI?.onUpdateProgress?.(payload => {
    if (!el.updateProgress || !payload) return;
    if (payload.state === "idle") {
      hideUpdateProgressBanner();
      return;
    }
    const percent = Math.max(0, Math.min(100, Number(payload.percent || 0)));
    el.updateProgress.classList.remove("done", "error");
    el.updateProgress.classList.toggle("done", payload.state === "downloaded");
    el.updateProgress.classList.toggle("error", payload.state === "error");
    el.updateProgressText.textContent = payload.message || (
      payload.state === "checking" ? "正在检查更新…" : `正在下载更新… ${Math.round(percent)}%`
    );
    el.updateProgressBar.style.width = `${percent}%`;
    showUpdateProgressBanner();
    if (payload.state === "downloaded" || payload.state === "error") {
      setTimeout(() => hideUpdateProgressBanner(), 6500);
    }
  });
}

const SETTINGS_PANE_TITLES = {
  account: "账号设置",
  basic: "基本设置",
  ai: "AI 助手",
  tasks: "任务设置",
  about: "关于"
};

function getDefaultOwner() {
  const name = String(state.profileName || "").trim();
  return name || "我";
}

function ownerFieldPlaceholder(meeting = false) {
  const self = String(state.profileName || "").trim();
  if (meeting) {
    return self
      ? `例如：${self}、王芳、李明（多人用逗号分隔）`
      : "例如：王芳、李明（多人用逗号分隔）";
  }
  return self ? `例如：${self}、王芳` : "例如：王芳";
}

function isLegacySelfOwner(owner) {
  return String(owner || "").trim() === "我";
}

function applyProfileName(name, { migrateOwners = false } = {}) {
  const next = String(name || "").trim().slice(0, 40);
  state.profileName = next;
  const brandName = document.querySelector(".settings-nav-brand strong");
  if (brandName) brandName.textContent = next || "今日日程";
  const brandSub = document.querySelector(".settings-nav-brand span");
  if (brandSub) brandSub.textContent = "DailyPlanner · 桌面设置";
  if (!migrateOwners || !next || next === "我") return 0;
  let changed = 0;
  getAllTasks().forEach(({ task }) => {
    if (isLegacySelfOwner(task.owner)) {
      task.owner = next;
      changed += 1;
    }
  });
  Object.values(state.data || {}).forEach(day => {
    (day.entries || []).forEach(entry => {
      if (isLegacySelfOwner(entry.owner)) {
        entry.owner = next;
        changed += 1;
      }
    });
  });
  return changed;
}

function bindSettingsNav() {
  el.settingsNavList?.addEventListener("click", event => {
    const button = event.target?.closest?.("[data-settings-pane]");
    if (!button) return;
    event.preventDefault();
    selectSettingsPane(button.dataset.settingsPane);
  });
}

function selectSettingsPane(paneId = "account") {
  const id = SETTINGS_PANE_TITLES[paneId] ? paneId : "account";
  el.settingsDialog?.querySelectorAll?.("[data-settings-pane]").forEach(button => {
    button.classList.toggle("is-active", button.dataset.settingsPane === id);
  });
  el.settingsDialog?.querySelectorAll?.("[data-settings-panel]").forEach(panel => {
    panel.classList.toggle("is-active", panel.dataset.settingsPanel === id);
  });
  if (el.settingsPaneTitle) el.settingsPaneTitle.textContent = SETTINGS_PANE_TITLES[id];
  el.settingsDialogScroll?.scrollTo?.(0, 0);
}

function ensureSettingsHostSize() {
  if (!window.desktopAPI?.setWindowBounds) return;
  const width = Math.round(window.outerWidth || measureLayoutWidth() || 0);
  const height = Math.round(window.outerHeight || window.innerHeight || 0);
  if (width >= SETTINGS_HOST_MIN_WIDTH && height >= SETTINGS_HOST_MIN_HEIGHT) {
    settingsHostRestoreBounds = null;
    return;
  }
  settingsHostRestoreBounds = {
    x: Math.round(window.screenX || 0),
    y: Math.round(window.screenY || 0),
    width: Math.max(FOCUS_SHELL_MIN_WIDTH, width || FOCUS_SHELL_WIDTH),
    height: Math.max(FOCUS_SHELL_MIN_HEIGHT, height || FOCUS_SHELL_MIN_HEIGHT)
  };
  window.desktopAPI.setWindowBounds({
    x: settingsHostRestoreBounds.x,
    y: settingsHostRestoreBounds.y,
    width: Math.max(width, SETTINGS_HOST_MIN_WIDTH),
    height: Math.max(height, SETTINGS_HOST_MIN_HEIGHT)
  });
}

function restoreSettingsHostSize() {
  const prev = settingsHostRestoreBounds;
  settingsHostRestoreBounds = null;
  if (!prev || !window.desktopAPI?.setWindowBounds) return;
  window.desktopAPI.setWindowBounds(prev);
  requestAnimationFrame(() => {
    syncShellLayoutClasses(prev.width);
    requestAnimationFrame(() => {
      syncShellLayoutClasses();
      applyUiScale();
    });
  });
}

async function openSettingsDialog() {
  if (!window.desktopAPI) return;
  const [settings, paths] = await Promise.all([
    window.desktopAPI.getSettings?.(),
    window.desktopAPI.getPaths?.()
  ]);
  if (el.settingProfileName) el.settingProfileName.value = settings?.profileName || state.profileName || "";
  applyProfileName(el.settingProfileName?.value || state.profileName || "", { migrateOwners: false });
  el.settingGlass.checked = !!settings?.glass;
  updateGlassToggleChrome(settings?.glass);
  el.settingPinned.checked = !!settings?.pinned;
  el.settingLocked.checked = !!settings?.locked;
  el.settingStartAtLogin.checked = !!settings?.startAtLogin;
  applyStoredWorkHours(settings || null);
  fillDueReminderSettingsForm(settings || {});
  selectSettingsPane("account");
  el.settingAiEnabled.checked = !!settings?.aiEnabled;
  el.settingAiApiKey.value = "";
  el.settingAiApiKey.placeholder = settings?.aiConfigured
    ? "已配置（输入新 Key 可替换）"
    : "粘贴 OpenAI / OpenRouter / DeepSeek / Anthropic / Gemini 等 Key";
  await ensureAiProviderCatalog();
  fillAiProviderOptions(providerOptionsForSettings(), settings?.aiProvider || "openai");
  if (el.settingAiBaseUrl) {
    el.settingAiBaseUrl.value = settings?.aiBaseUrl || "";
  }
  syncAiBaseUrlPlaceholder();
  fillAiModelSuggestions(settings?.aiModel ? [settings.aiModel] : [], { value: settings?.aiModel || "" });
  if (el.settingAiStorageHint) {
    el.settingAiStorageHint.textContent = paths?.dataFile
      ? `模型配置与 Key 保存在本机：${paths.dataFile}`
      : "模型配置保存在本机用户数据目录的设置文件中。";
  }
  el.aiKeyStatus.textContent = settings?.aiConfigured
    ? "API Key 已配置。可点击「测试连接」验证并加载模型候选。"
    : "API Key 未配置。填写 Key 后选择供应商并测试连接。";
  el.settingsAppVersion.textContent = el.appVersionBadge?.textContent || await window.desktopAPI.getVersion?.().then(version => `v${version}`).catch(() => "读取失败");
  el.settingsDataPath.textContent = paths?.dataFile || "当前用户数据目录";
  el.settingsExportPath.textContent = paths?.exportDir || "文档目录";
  renderSettingsCategoryList();
  ensureSettingsHostSize();
  el.settingsDialog.showModal();
  if (settings?.aiConfigured) {
    refreshAiProviderModels({ providerId: settings.aiProvider || "", selectedModel: settings.aiModel || "" }).catch(() => {});
  }
}

function renderSettingsCategoryList({ focusLast = false } = {}) {
  if (!el.settingsCategoryList || typeof TaskCategoryPolicy?.listCategories !== "function") return;
  closeCategoryColorPalette();
  el.settingsCategoryList.innerHTML = TaskCategoryPolicy.listCategories().map(item => {
    const hex = TaskCategoryPolicy.normalizeColor?.(item.color) || item.color || "#638576";
    const remove = item.builtin
      ? ""
      : `<button type="button" class="settings-category-remove" data-category-remove aria-label="删除分类" title="删除分类">×</button>`;
    return `<div class="settings-category-row" data-category-id="${escapeHtml(item.id)}" draggable="false">
      <span class="settings-category-drag" data-category-drag role="button" tabindex="0" aria-label="拖动调整顺序" title="拖动调整顺序"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><circle cx="5" cy="3.5" r="1.35"/><circle cx="11" cy="3.5" r="1.35"/><circle cx="5" cy="8" r="1.35"/><circle cx="11" cy="8" r="1.35"/><circle cx="5" cy="12.5" r="1.35"/><circle cx="11" cy="12.5" r="1.35"/></svg></span>
      <button type="button" class="settings-category-swatch" data-category-open-palette style="background:${escapeHtml(hex)}" aria-label="选择颜色" title="点击选择颜色（Excel 色板）"></button>
      <input type="text" data-category-label maxlength="24" value="${escapeHtml(item.label)}" placeholder="分类名称" aria-label="分类名称" />
      ${remove || `<span class="settings-category-remove-spacer" aria-hidden="true"></span>`}
    </div>`;
  }).join("");
  if (focusLast) {
    const lastInput = el.settingsCategoryList.querySelector(".settings-category-row:last-child [data-category-label]");
    lastInput?.focus?.();
    lastInput?.select?.();
    lastInput?.scrollIntoView?.({ block: "nearest" });
  }
}

function bindSettingsCategoryListInteractions() {
  const list = el.settingsCategoryList;
  if (!list || list.dataset.categoryInteractionsBound === "1") return;
  list.dataset.categoryInteractionsBound = "1";
  let dragId = "";

  list.addEventListener("input", event => {
    const row = event.target.closest?.("[data-category-id]");
    if (!row || !event.target.matches?.("[data-category-label]")) return;
    TaskCategoryPolicy?.upsertCategory?.({
      id: row.dataset.categoryId,
      label: event.target.value
    });
    refreshCategorySelects();
  });

  list.addEventListener("click", event => {
    const openPalette = event.target.closest?.("[data-category-open-palette]");
    const removeBtn = event.target.closest?.("[data-category-remove]");
    const row = event.target.closest?.("[data-category-id]");
    if (!row) return;
    const id = row.dataset.categoryId;
    if (openPalette) {
      event.preventDefault();
      event.stopPropagation();
      openCategoryColorPalette(openPalette, id);
      return;
    }
    if (removeBtn) {
      event.preventDefault();
      closeCategoryColorPalette();
      TaskCategoryPolicy?.removeCategory?.(id);
      renderSettingsCategoryList();
      refreshCategorySelects();
    }
  });

  const clearRowDraggable = () => {
    list.querySelectorAll(".settings-category-row[draggable='true']").forEach(row => {
      if (!row.classList.contains("is-dragging")) row.draggable = false;
    });
  };

  list.addEventListener("pointerdown", event => {
    const handle = event.target.closest?.("[data-category-drag]");
    const row = event.target.closest?.(".settings-category-row");
    if (!handle || !row) return;
    row.draggable = true;
  });
  list.addEventListener("pointerup", clearRowDraggable);
  list.addEventListener("pointercancel", clearRowDraggable);

  list.addEventListener("dragstart", event => {
    const row = event.target.closest?.(".settings-category-row");
    // Handle pointerdown enables draggable; block accidental drags from inputs/buttons.
    if (!row || !list.contains(row) || !row.draggable) {
      event.preventDefault();
      return;
    }
    dragId = row.dataset.categoryId || "";
    if (!dragId) {
      event.preventDefault();
      return;
    }
    row.classList.add("is-dragging");
    closeCategoryColorPalette();
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", dragId);
  });

  list.addEventListener("dragend", event => {
    const row = event.target.closest?.(".settings-category-row");
    row?.classList.remove("is-dragging");
    if (row) row.draggable = false;
    list.querySelectorAll(".settings-category-row.is-drop-target").forEach(item => {
      item.classList.remove("is-drop-target", "drop-before", "drop-after");
    });
    dragId = "";
  });

  list.addEventListener("dragover", event => {
    const row = event.target.closest?.(".settings-category-row");
    if (!row || !dragId || row.dataset.categoryId === dragId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const rect = row.getBoundingClientRect();
    const before = event.clientY < rect.top + rect.height / 2;
    list.querySelectorAll(".settings-category-row.is-drop-target").forEach(item => {
      item.classList.remove("is-drop-target", "drop-before", "drop-after");
    });
    row.classList.add("is-drop-target", before ? "drop-before" : "drop-after");
  });

  list.addEventListener("drop", event => {
    const row = event.target.closest?.(".settings-category-row");
    if (!row || !dragId) return;
    event.preventDefault();
    const targetId = row.dataset.categoryId;
    if (!targetId || targetId === dragId) return;
    const ids = [...list.querySelectorAll(".settings-category-row")]
      .map(item => item.dataset.categoryId)
      .filter(Boolean);
    const from = ids.indexOf(dragId);
    let to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const rect = row.getBoundingClientRect();
    const before = event.clientY < rect.top + rect.height / 2;
    ids.splice(from, 1);
    to = ids.indexOf(targetId);
    if (to < 0) return;
    ids.splice(before ? to : to + 1, 0, dragId);
    TaskCategoryPolicy?.reorderCategories?.(ids);
    renderSettingsCategoryList();
    refreshCategorySelects();
    render();
  });
}

function closeCategoryColorPalette() {
  document.getElementById("categoryColorPalette")?.remove();
}

function openCategoryColorPalette(anchor, categoryId) {
  if (!TaskCategoryPolicy || !anchor || !categoryId) return;
  const existing = document.getElementById("categoryColorPalette");
  if (existing?.dataset.categoryId === categoryId) {
    closeCategoryColorPalette();
    return;
  }
  closeCategoryColorPalette();
  const current = TaskCategoryPolicy.normalizeColor(
    TaskCategoryPolicy.findCategory?.(categoryId)?.color || TaskCategoryPolicy.DEFAULT_COLOR
  );
  const themeRows = TaskCategoryPolicy.THEME_PALETTE || [];
  const standard = TaskCategoryPolicy.STANDARD_PALETTE || [];
  const themeHtml = themeRows.map(row => (
    `<div class="category-color-palette-row">${row.map(hex => {
      const value = TaskCategoryPolicy.normalizeColor(hex);
      const light = value === "#FFFFFF" || value === "#FFF2CC" || value === "#FFFF00";
      return `<button type="button" class="category-color-palette-cell${value === current ? " selected" : ""}${light ? " is-light" : ""}" data-pick-color="${value}" style="background:${value}" title="${value}" aria-label="${value}"></button>`;
    }).join("")}</div>`
  )).join("");
  const standardHtml = standard.map(hex => {
    const value = TaskCategoryPolicy.normalizeColor(hex);
    return `<button type="button" class="category-color-palette-cell${value === current ? " selected" : ""}" data-pick-color="${value}" style="background:${value}" title="${value}" aria-label="${value}"></button>`;
  }).join("");
  const palette = document.createElement("div");
  palette.id = "categoryColorPalette";
  palette.className = "category-color-palette";
  palette.dataset.categoryId = categoryId;
  palette.innerHTML = `
    <div class="category-color-palette-label">主题颜色</div>
    <div class="category-color-palette-theme">${themeHtml}</div>
    <div class="category-color-palette-label">标准颜色</div>
    <div class="category-color-palette-row category-color-palette-standard">${standardHtml}</div>
  `;
  palette.addEventListener("click", event => {
    const cell = event.target.closest?.("[data-pick-color]");
    if (!cell) return;
    event.preventDefault();
    event.stopPropagation();
    TaskCategoryPolicy.upsertCategory?.({ id: categoryId, color: cell.dataset.pickColor });
    syncCategoryColorAcrossData(categoryId);
    closeCategoryColorPalette();
    renderSettingsCategoryList();
    refreshCategorySelects();
    render();
  });
  // <dialog> 在顶层：色板必须挂在设置弹窗内，挂 body 会被挡住且点不到
  const host = el.settingsDialog || document.body;
  host.appendChild(palette);
  const hostRect = host.getBoundingClientRect?.() || { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const rect = anchor.getBoundingClientRect();
  const pad = 8;
  const width = palette.offsetWidth || 220;
  const height = palette.offsetHeight || 220;
  let left = rect.left;
  let top = rect.bottom + 6;
  const maxRight = Math.min(window.innerWidth, hostRect.right) - pad;
  const maxBottom = Math.min(window.innerHeight, hostRect.bottom) - pad;
  const minLeft = Math.max(pad, hostRect.left + pad);
  if (left + width > maxRight) left = maxRight - width;
  if (top + height > maxBottom) top = Math.max(pad, rect.top - height - 6);
  if (left < minLeft) left = minLeft;
  palette.style.left = `${Math.round(left)}px`;
  palette.style.top = `${Math.round(top)}px`;
}

function applyCategoryColorStyle(node, color) {
  if (!node) return;
  const tokens = typeof TaskCategoryPolicy?.colorTokens === "function"
    ? TaskCategoryPolicy.colorTokens(color, { glass: document.body.classList.contains("glass-mode") })
    : { entry: color || "#638576", entryBg: "#e3eee7" };
  node.style.setProperty("--entry", tokens.entry);
  node.style.setProperty("--entry-bg", tokens.entryBg);
  node.style.setProperty("--chip", tokens.entry);
}

function fillCategorySelect(select, { selected = "work", includeMeeting = true } = {}) {
  if (!select) return selected;
  const html = typeof TaskCategoryPolicy?.categoryOptionsHtml === "function"
    ? TaskCategoryPolicy.categoryOptionsHtml(selected, { includeMeeting })
    : "";
  if (html) {
    select.innerHTML = html;
    if (selected && [...select.options].some(option => option.value === selected)) {
      select.value = selected;
    }
  }
  return select.value || selected;
}

function refreshCategorySelects() {
  const taskSelected = el.taskCategory?.value || "work";
  const entrySelected = el.entryCategory?.value || "work";
  const includeMeeting = el.taskCreateKind?.value === "meeting"
    || TaskCategoryPolicy?.resolveTaskCategory?.(findTask(state.editingTaskId)?.task) === "meeting";
  fillCategorySelect(el.taskCategory, { selected: taskSelected, includeMeeting });
  fillCategorySelect(el.entryCategory, { selected: entrySelected, includeMeeting: true });
}

function bindSecretInputToggles(root = document) {
  root.querySelectorAll(".secret-input-wrap").forEach(wrap => {
    if (wrap.dataset.secretBound === "1") return;
    const input = wrap.querySelector("input");
    const toggle = wrap.querySelector(".secret-input-toggle");
    if (!input || !toggle) return;
    wrap.dataset.secretBound = "1";
    toggle.addEventListener("click", () => {
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      toggle.classList.toggle("is-revealed", reveal);
      toggle.setAttribute("aria-pressed", reveal ? "true" : "false");
      const label = reveal ? "隐藏 Key" : "显示 Key";
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
    });
  });
}

function resetSecretInputVisibility(root = document) {
  root.querySelectorAll(".secret-input-wrap").forEach(wrap => {
    const input = wrap.querySelector("input");
    const toggle = wrap.querySelector(".secret-input-toggle");
    if (input) input.type = "password";
    if (!toggle) return;
    toggle.classList.remove("is-revealed");
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", "显示 Key");
    toggle.title = "显示 Key";
  });
}

const aiProviderCatalogState = { list: [] };

async function ensureAiProviderCatalog() {
  if (aiProviderCatalogState.list.length) return aiProviderCatalogState.list;
  try {
    const list = await window.desktopAPI?.aiListProviders?.();
    if (Array.isArray(list) && list.length) aiProviderCatalogState.list = list;
  } catch {
    aiProviderCatalogState.list = [];
  }
  return aiProviderCatalogState.list;
}

function findAiProviderMeta(providerId = "") {
  const id = String(providerId || "").trim();
  return aiProviderCatalogState.list.find(item => item.id === id) || null;
}

function providerOptionsForSettings(detected = []) {
  if (detected?.length > 1) return detected;
  if (aiProviderCatalogState.list.length) {
    return aiProviderCatalogState.list.map(({ id, name }) => ({ id, name }));
  }
  return detected?.length ? detected : [{ id: "openai", name: "OpenAI" }];
}

function syncAiBaseUrlPlaceholder() {
  if (!el.settingAiBaseUrl || String(el.settingAiBaseUrl.value || "").trim()) return;
  const meta = findAiProviderMeta(el.settingAiProvider?.value || "openai");
  if (meta?.baseUrl) el.settingAiBaseUrl.placeholder = meta.baseUrl;
}

function fillAiProviderOptions(providers = [], selectedId = "") {
  if (!el.settingAiProvider) return;
  const list = providers.length ? providers : [{ id: "openai", name: "OpenAI" }];
  el.settingAiProvider.innerHTML = list
    .map(item => `<option value="${escapeHtml(item.id)}"${item.id === selectedId ? " selected" : ""}>${escapeHtml(item.name)}</option>`)
    .join("");
  if (selectedId && ![...el.settingAiProvider.options].some(option => option.value === selectedId)) {
    el.settingAiProvider.add(new Option(selectedId, selectedId, true, true));
  }
}

function fillAiModelSuggestions(models = [], { value = "" } = {}) {
  if (!el.settingAiModel) return;
  const datalist = document.getElementById("settingAiModelSuggestions");
  const saved = String(value || el.settingAiModel.value || "").trim();
  const list = [...new Set(
    (models || []).map(model => String(model || "").trim()).filter(Boolean).concat(saved ? [saved] : [])
  )];
  if (datalist) {
    datalist.innerHTML = list.map(model => `<option value="${escapeHtml(model)}"></option>`).join("");
  }
  if (saved) el.settingAiModel.value = saved;
}

async function refreshAiProviderModels({ forceList = false, providerId = "", selectedModel = "" } = {}) {
  if (!window.desktopAPI?.aiDetectProvider || !window.desktopAPI?.aiListModels) return;
  await ensureAiProviderCatalog();
  const apiKey = el.settingAiApiKey?.value?.trim() || "";
  el.aiKeyStatus.textContent = forceList ? "正在测试连接并加载模型…" : (el.aiKeyStatus.textContent || "正在测试连接…");
  try {
    const detected = await window.desktopAPI.aiDetectProvider({
      apiKey,
      providerId: providerId || el.settingAiProvider?.value || "",
      aiBaseUrl: el.settingAiBaseUrl?.value?.trim() || ""
    });
    const selectedProvider = detected.inferredProviderId || detected.providerId || providerId || el.settingAiProvider?.value || "openai";
    fillAiProviderOptions(
      providerOptionsForSettings(detected.providers || []),
      selectedProvider
    );
    syncAiBaseUrlPlaceholder();
    if (!detected.configured && !apiKey) {
      el.aiKeyStatus.textContent = detected.message || "API Key 未配置";
      return;
    }
    const listed = await window.desktopAPI.aiListModels({
      apiKey,
      providerId: el.settingAiProvider?.value || detected.providerId || "",
      aiBaseUrl: el.settingAiBaseUrl?.value?.trim() || ""
    });
    fillAiProviderOptions(
      providerOptionsForSettings(listed.providers || detected.providers || []),
      listed.providerId || detected.providerId || el.settingAiProvider?.value || ""
    );
    const currentModel = el.settingAiModel?.value?.trim() || "";
    fillAiModelSuggestions(listed.models || [], {
      value: currentModel || selectedModel || listed.selectedModel || ""
    });
    el.aiKeyStatus.textContent = [detected.message, listed.message].filter(Boolean).join(" · ");
  } catch (error) {
    el.aiKeyStatus.textContent = error?.message || "识别服务商失败";
  }
}

async function saveDesktopSettings() {
  if (!window.desktopAPI?.saveSettings) return;
  const profileName = String(el.settingProfileName?.value || "").trim().slice(0, 40);
  const nextSettings = {
    profileName,
    glass: el.settingGlass.checked,
    pinned: el.settingPinned.checked,
    locked: el.settingLocked.checked,
    compact: false,
    startAtLogin: el.settingStartAtLogin.checked,
    morningStart: Number(el.settingMorningStart?.value ?? state.morningStart),
    morningEnd: Number(el.settingMorningEnd?.value ?? state.morningEnd),
    afternoonStart: Number(el.settingAfternoonStart?.value ?? state.afternoonStart),
    afternoonEnd: Number(el.settingAfternoonEnd?.value ?? state.afternoonEnd),
    aiEnabled: el.settingAiEnabled.checked,
    aiProvider: el.settingAiProvider?.value || "openai",
    aiBaseUrl: el.settingAiBaseUrl?.value?.trim() || "",
    aiModel: el.settingAiModel?.value?.trim() || "",
    ...(el.settingAiApiKey.value.trim() ? { aiApiKey: el.settingAiApiKey.value.trim() } : {}),
    ...readDueReminderSettingsFromForm()
  };
  const saved = await window.desktopAPI.saveSettings(nextSettings);
  applyReminderSettingsFromRaw(saved);
  const migrated = applyProfileName(saved?.profileName ?? profileName, { migrateOwners: true });
  applyWorkHours({
    morningStart: saved?.morningStart ?? nextSettings.morningStart,
    morningEnd: saved?.morningEnd ?? nextSettings.morningEnd,
    afternoonStart: saved?.afternoonStart ?? nextSettings.afternoonStart,
    afternoonEnd: saved?.afternoonEnd ?? nextSettings.afternoonEnd
  });
  document.body.classList.toggle("glass-mode", !!saved?.glass);
  updateGlassToggleChrome(saved?.glass);
  document.body.classList.remove("compact");
  document.body.classList.toggle("pinned", !!saved?.pinned && !saved?.locked);
  document.body.classList.toggle("desktop-locked", !!saved?.locked);
  localStorage.removeItem("today-planner-compact");
  applyUiScale();
  if (migrated > 0) saveData();
  el.settingsDialog.close();
  render();
  let toast = migrated > 0 ? `设置已保存，已更新 ${migrated} 处责任人` : "设置已保存";
  if (nextSettings.startAtLogin) {
    const applied = saved?.startAtLoginApplied !== undefined
      ? !!saved.startAtLoginApplied
      : !!saved?.startAtLogin;
    const isDevPreview = /开发预览/.test(document.title || "");
    if (isDevPreview) {
      toast = "设置已保存。开机自启请在安装版「今日日程」里勾选；开发预览不会改系统启动项";
    } else if (!applied) {
      toast = "设置已保存并记下开机自启，但系统启动项未写入成功，请重试或在任务管理器「启动应用」中确认 DailyPlanner";
    } else if (migrated <= 0) {
      toast = "设置已保存，已启用开机自启（DailyPlanner）";
    }
  }
  showToast(toast);
}

function setAiRangeForWeek() {
  const date = fromDateKey(state.selectedDate);
  const monday = getMonday(date);
  const end = new Date(monday); end.setDate(end.getDate() + 6);
  el.aiPeriodStart.value = toDateKey(monday);
  el.aiPeriodEnd.value = toDateKey(end);
}

let aiChatMessages = [];
let aiPendingAttachment = null;
let aiExtractBusy = false;
let aiAskBusy = false;

function trimAiChatMemory() {
  if (aiChatMessages.length > AI_CHAT_MAX_MESSAGES) {
    aiChatMessages = aiChatMessages.slice(-AI_CHAT_MAX_MESSAGES);
  }
  let keptTables = 0;
  for (let i = aiChatMessages.length - 1; i >= 0; i -= 1) {
    const item = aiChatMessages[i];
    if (!item || !Array.isArray(item.tables) || !item.tables.length) continue;
    keptTables += 1;
    if (keptTables > AI_CHAT_KEEP_TABLES) item.tables = [];
  }
}

function openAiDialog() {
  const date = fromDateKey(state.selectedDate);
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  if (!String(el.aiPeriodStart?.value || "").trim()) el.aiPeriodStart.value = toDateKey(first);
  if (!String(el.aiPeriodEnd?.value || "").trim()) el.aiPeriodEnd.value = toDateKey(last);
  el.aiPrompt.value = "";
  clearAiAttachment();
  syncAiExportTablesButton();
  renderAiChatLog();
  el.aiStatus.textContent = aiChatMessages.length
    ? "可继续提问；对话显示在上方。"
    : "在下方输入后发送；对话显示在上方消息区。";
  if (el.aiResult) el.aiResult.classList.add("hidden");
  el.aiDialog.showModal();
  setTimeout(() => el.aiPrompt?.focus(), 40);
}

function clearAiChat() {
  aiChatMessages = [];
  if (el.aiResult) {
    el.aiResult.textContent = "";
    el.aiResult.classList.add("hidden");
  }
  renderAiChatLog();
  syncAiExportTablesButton();
  el.aiStatus.textContent = "对话已清空。可继续提问。";
}

function renderAiChatLog() {
  if (!el.aiChatLog) return;
  el.aiChatLog.innerHTML = "";
  aiChatMessages.forEach((item, index) => {
    const bubble = document.createElement("div");
    const role = item.role === "user" ? "user" : "assistant";
    bubble.className = `ai-chat-bubble ai-chat-${role}`;
    if (item.pending) bubble.classList.add("is-pending");
    bubble.dataset.aiChatIndex = String(index);
    bubble.textContent = String(item.text || "");
    el.aiChatLog.appendChild(bubble);
  });
  el.aiChatLog.scrollTop = el.aiChatLog.scrollHeight;
}

function appendAiChat(role, text, meta = {}) {
  const tables = Array.isArray(meta.tables) ? meta.tables : [];
  const content = String(text || "").trim();
  const message = {
    role,
    text: content,
    tables,
    pending: Boolean(meta.pending)
  };
  aiChatMessages.push(message);
  trimAiChatMemory();
  if (role === "assistant" && !message.pending && el.aiResult) {
    el.aiResult.textContent = content;
  }
  renderAiChatLog();
  syncAiExportTablesButton();
  return aiChatMessages.length - 1;
}

function updateAiChat(index, text, meta = {}) {
  const item = aiChatMessages[index];
  if (!item) return;
  item.text = String(text || "").trim();
  item.pending = Boolean(meta.pending);
  if (Object.prototype.hasOwnProperty.call(meta, "tables")) {
    item.tables = Array.isArray(meta.tables) ? meta.tables : [];
  }
  trimAiChatMemory();
  if (item.role === "assistant" && !item.pending && el.aiResult) {
    el.aiResult.textContent = item.text;
  }
  renderAiChatLog();
  syncAiExportTablesButton();
}

function getAiCopyText() {
  const assistants = aiChatMessages
    .filter(item => item.role === "assistant" && !item.pending)
    .map(item => item.text)
    .filter(text => String(text || "").trim());
  if (assistants.length) return assistants[assistants.length - 1];
  return el.aiResult?.textContent?.trim() || "";
}

async function copyTextToClipboard(text = "") {
  const value = String(text || "");
  if (!value) return false;
  if (window.desktopAPI?.writeClipboardText) {
    try {
      await window.desktopAPI.writeClipboardText(value);
      return true;
    } catch {
      /* fall through */
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    area.style.top = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function getLatestAiTables() {
  for (let i = aiChatMessages.length - 1; i >= 0; i -= 1) {
    const tables = aiChatMessages[i]?.tables;
    if (tables?.length) return tables;
  }
  return [];
}

function syncAiExportTablesButton() {
  const tables = getLatestAiTables();
  if (!el.aiExportTablesButton) return;
  el.aiExportTablesButton.classList.toggle("hidden", !tables.length);
  el.aiExportTablesButton.textContent = tables.length
    ? `下载 Excel（${tables.length} 张表）`
    : "下载 Excel";
}

function buildFallbackAiTables(context = {}, question = "") {
  const tasks = Array.isArray(context.tasks) ? context.tasks : [];
  if (!tasks.length) return [];
  const openOnly = /未完成/.test(question);
  const list = openOnly
    ? tasks.filter(task => !["done", "closed"].includes(task.status))
    : tasks;
  if (!list.length) return [];
  return [{
    name: openOnly ? "未完成任务" : "任务明细",
    headers: ["任务", "状态", "优先级", "责任人", "截止日期", "计划工时", "投入工时"],
    rows: list.map(task => [
      task.title || "",
      statusLabel(task.status),
      priorityLabel(task.priority),
      task.owner || "",
      task.dueDate || "",
      Number(task.scheduledHours || 0),
      Number(task.actualHours || 0)
    ])
  }];
}

async function exportAiTables(tables = []) {
  const list = Array.isArray(tables) ? tables : [];
  if (!list.length) {
    showToast("当前没有可下载的表格");
    return;
  }
  const filename = `DailyPlanner-AI表格-${toDateKey(new Date())}.xlsx`;
  if (!window.desktopAPI?.exportTables) {
    showToast("请在桌面版下载 Excel 表格");
    return;
  }
  try {
    const saved = await window.desktopAPI.exportTables(filename, list);
    showToast(saved ? "Excel 表格已保存" : "已取消保存");
  } catch (error) {
    showToast(error?.message || "表格导出失败");
  }
}

function exportLatestAiTables() {
  return exportAiTables(getLatestAiTables());
}

function clearAiAttachment() {
  aiPendingAttachment = null;
  if (el.aiAttachment) el.aiAttachment.classList.add("hidden");
  if (el.aiAttachmentPreview) el.aiAttachmentPreview.removeAttribute("src");
}

function aiAttachmentPreviewSrc(attachment) {
  if (!attachment?.base64) return "";
  const mime = attachment.mimeType || "image/jpeg";
  return `data:${mime};base64,${attachment.base64}`;
}

async function setAiAttachmentFromFile(file) {
  try {
    aiPendingAttachment = await readImageAsAttachment(file);
    if (el.aiAttachmentPreview) el.aiAttachmentPreview.src = aiAttachmentPreviewSrc(aiPendingAttachment);
    el.aiAttachment?.classList.remove("hidden");
    el.aiStatus.textContent = "已附加截图。发送后将直接创建 1 条待办。";
  } catch (error) {
    showToast(error?.message || "无法读取图片");
  }
}

function handleAiImagePaste(event) {
  const items = [...(event.clipboardData?.items || [])];
  const imageItem = items.find(item => item.type.startsWith("image/"));
  if (!imageItem) return;
  const file = imageItem.getAsFile();
  if (!file) return;
  event.preventDefault();
  setAiAttachmentFromFile(file);
}

function clipAiText(value = "", max = 360) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function buildAiContext(startKey, endKey) {
  const allTasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  const titleById = new Map(allTasks.map(task => [task.id, task.title || ""]));
  // Match slimContextForLlm caps so we never materialize oversized session detail.
  const maxTaskDetails = 120;
  const maxEntryRows = 220;
  const maxDayNotes = 40;
  const tasks = allTasks.map((task, index) => {
    const entries = getTaskScheduleEntries(task.id).filter(item => item.dateKey >= startKey && item.dateKey <= endKey);
    const scheduledHours = entries.reduce((sum, item) => sum + (item.entry.end - item.entry.start), 0);
    const actualHours = entries.reduce((sum, item) => sum + getEntryInvestedHours(item.dateKey, item.entry), 0);
    const recurrence = task.recurrence && typeof task.recurrence === "object"
      ? {
        frequency: task.recurrence.frequency || "",
        dayOfMonth: task.recurrence.dayOfMonth ?? "",
        until: task.recurrence.until || ""
      }
      : null;
    const includeNotes = index < maxTaskDetails;
    return {
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      owner: task.owner,
      category: task.category || "",
      description: clipAiText(task.description, 240),
      dueDate: task.dueDate || "",
      dueTime: task.dueTime || "",
      parentId: task.parentId || "",
      parentTitle: titleById.get(task.parentId) || "",
      attentionOnly: Boolean(task.attentionOnly),
      setupIncomplete: Boolean(task.setupIncomplete),
      progress: Number(task.progress || 0),
      startedAt: task.startedAt || "",
      // createdAt is display clock only; createdAtIso is the real create timestamp.
      createdAtIso: task.createdAtIso || "",
      createdAt: task.createdAt || "",
      updatedAt: task.updatedAt || "",
      completedAt: task.completedAt || "",
      businessBackground: clipAiText(task.businessBackground, 280),
      problemReason: clipAiText(task.problemReason, 200),
      deliveryNote: clipAiText(task.deliveryNote, 280),
      recurrence,
      recurrenceGroupId: task.recurrenceGroupId || "",
      followUpFromTaskId: task.followUpFromTaskId || "",
      successorFromTaskId: task.successorFromTaskId || "",
      scheduleCount: entries.length,
      scheduledHours: Number(scheduledHours.toFixed(2)),
      actualHours: Number(actualHours.toFixed(2)),
      notes: includeNotes
        ? entries.slice(0, 40).map(item => ({
          date: item.dateKey,
          start: formatTime(item.entry.start),
          end: formatTime(item.entry.end),
          hours: Number(getEntryInvestedHours(item.dateKey, item.entry).toFixed(2)),
          note: clipAiText(item.entry.note, 160)
        }))
        : []
    };
  });
  const entries = [];
  for (const [date, day] of Object.entries(state.data)) {
    if (!(date >= startKey && date <= endKey)) continue;
    for (const entry of (day.entries || [])) {
      entries.push({
        id: entry.id || "",
        date,
        title: entry.title,
        entryType: entry.entryType || "calendar",
        category: entry.category || "",
        start: formatTime(entry.start),
        end: formatTime(entry.end),
        hours: Number(getEntryInvestedHours(date, entry).toFixed(2)),
        isMeeting: isGanttMeetingEntry(entry),
        note: clipAiText(entry.note, 200),
        owner: entry.owner || "",
        taskId: entry.taskId || "",
        taskTitle: entry.taskId ? (titleById.get(entry.taskId) || "") : ""
      });
      if (entries.length >= maxEntryRows) break;
    }
    if (entries.length >= maxEntryRows) break;
  }
  const dayNotes = [];
  for (const [date, day] of Object.entries(state.data)) {
    if (!(date >= startKey && date <= endKey && day.note)) continue;
    dayNotes.push({ date, note: clipAiText(day.note, 400) });
    if (dayNotes.length >= maxDayNotes) break;
  }
  const context = {
    period: { start: startKey, end: endKey },
    tasks,
    calendarEntries: entries,
    dayNotes
  };
  if (typeof AiQueryPolicy !== "undefined" && AiQueryPolicy.buildAiMetrics) {
    context.metrics = AiQueryPolicy.buildAiMetrics(context);
  }
  return context;
}

function setAiBusy(busy = false) {
  aiAskBusy = Boolean(busy);
  if (el.aiPrompt) el.aiPrompt.disabled = aiAskBusy || aiExtractBusy;
  if (el.aiSubmitButton) el.aiSubmitButton.disabled = aiAskBusy || aiExtractBusy;
}

async function submitAiAssistant() {
  if (aiExtractBusy || aiAskBusy || el.aiPrompt?.disabled) return;
  if (aiPendingAttachment) {
    await extractAndCreateTaskFromImage({
      attachment: aiPendingAttachment,
      note: el.aiPrompt.value.trim(),
      source: "ai-dialog"
    });
    return;
  }
  await askAi();
}

async function askAi() {
  const question = el.aiPrompt.value.trim();
  if (!question) {
    el.aiStatus.textContent = "请先输入问题，或附加截图后发送。";
    return;
  }
  if (!window.desktopAPI?.aiAsk) {
    el.aiStatus.textContent = "请在桌面版使用 AI 助手。";
    return;
  }
  const todayKey = toDateKey(new Date());
  const relative = (typeof AiQueryPolicy !== "undefined" && AiQueryPolicy.resolveRelativePeriod)
    ? AiQueryPolicy.resolveRelativePeriod(question, todayKey)
    : null;
  const startKey = relative?.start || el.aiPeriodStart.value || "1900-01-01";
  const endKey = relative?.end || el.aiPeriodEnd.value || "2999-12-31";
  const rangeLabel = relative
    ? `${relative.label}（${startKey} 至 ${endKey}）`
    : `${startKey} 至 ${endKey}`;
  if (relative) {
    el.aiPeriodStart.value = startKey;
    el.aiPeriodEnd.value = endKey;
  }
  const context = buildAiContext(startKey, endKey);
  const metrics = context.metrics
    || (typeof AiQueryPolicy !== "undefined" && AiQueryPolicy.buildAiMetrics
      ? AiQueryPolicy.buildAiMetrics(context)
      : null);
  const intent = (typeof AiQueryPolicy !== "undefined" && AiQueryPolicy.classifyAiIntent)
    ? AiQueryPolicy.classifyAiIntent(question)
    : "summary";
  const priorMessages = aiChatMessages.filter(item => !item.pending);

  appendAiChat("user", question);
  el.aiPrompt.value = "";
  const pendingIndex = appendAiChat("assistant", "正在请求 AI…", { pending: true });
  setAiBusy(true);
  el.aiStatus.textContent = relative
    ? `已按${relative.label}（${startKey}～${endKey}）整理数据并请求 AI…`
    : "正在整理本地任务数据并请求 AI…";

  try {
    const llmContext = (typeof AiQueryPolicy !== "undefined" && AiQueryPolicy.slimContextForLlm)
      ? AiQueryPolicy.slimContextForLlm(context, metrics, priorMessages)
      : { ...context, metrics, conversation: priorMessages };
    const result = await window.desktopAPI.aiAsk({
      question,
      rangeLabel,
      context: llmContext
    });
    const rawText = typeof result === "string" ? result : (result?.text || "");
    const parsed = (typeof AiAnswerPolicy !== "undefined" && AiAnswerPolicy.parseAssistantAnswer)
      ? AiAnswerPolicy.parseAssistantAnswer(rawText)
      : { displayText: rawText, tables: [] };
    let tables = parsed.tables || [];
    if (!tables.length && (AiAnswerPolicy?.wantsTableExport?.(question) || /表格|明细|清单|汇总/.test(question))) {
      tables = buildFallbackAiTables(context, question);
    }
    if (!tables.length && intent === "stats" && typeof AiQueryPolicy?.buildStatsTables === "function") {
      tables = AiQueryPolicy.buildStatsTables(context);
    }
    if (!tables.length && intent === "list" && typeof AiQueryPolicy?.formatLocalListAnswer === "function") {
      tables = AiQueryPolicy.formatLocalListAnswer(context, question).tables || [];
    }
    let displayText = parsed.displayText || rawText || "AI 没有返回可显示的结果。";
    // 模型常把明细只放进 everytime-tables；聊天区补全可读列表，避免只剩标题。
    if (tables.length && typeof AiAnswerPolicy?.enrichDisplayTextWithTables === "function") {
      displayText = AiAnswerPolicy.enrichDisplayTextWithTables(displayText, tables);
    }
    updateAiChat(pendingIndex, displayText, { tables, pending: false });
    el.aiStatus.textContent = tables.length
      ? `已完成。可下载 Excel（${tables.length} 张表）。可继续提问。`
      : "已完成。可继续提问。";
  } catch (error) {
    const message = error?.message || "AI 请求失败";
    el.aiStatus.textContent = message;
    updateAiChat(pendingIndex, `${message}\n请检查设置中的 API Key、模型名称和网络连接。`, { pending: false });
  } finally {
    setAiBusy(false);
    el.aiPrompt?.focus();
  }
}

function bindTaskAiDropzone() {
  const zone = el.taskAiDropzone;
  const body = el.taskAiDropzoneBody;
  if (!zone || !body) return;
  el.taskAiPickImageButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    el.taskAiImageInput?.click();
  });
  body.addEventListener("click", () => el.taskAiImageInput?.click());
  body.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      el.taskAiImageInput?.click();
    }
  });
  el.taskAiImageInput?.addEventListener("change", async () => {
    const file = el.taskAiImageInput.files?.[0];
    el.taskAiImageInput.value = "";
    if (file) await extractAndCreateTaskFromImage({ file, source: "task-dialog" });
  });
  zone.addEventListener("dragover", event => {
    if (![...event.dataTransfer?.types || []].includes("Files")) return;
    event.preventDefault();
    zone.classList.add("dragover");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
  zone.addEventListener("drop", async event => {
    zone.classList.remove("dragover");
    const file = [...(event.dataTransfer?.files || [])].find(item => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    await extractAndCreateTaskFromImage({ file, source: "task-dialog" });
  });
  el.taskDialog?.addEventListener("paste", event => {
    if (el.taskAiDropzone?.classList.contains("hidden")) return;
    const items = [...(event.clipboardData?.items || [])];
    const imageItem = items.find(item => item.type.startsWith("image/"));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    event.preventDefault();
    extractAndCreateTaskFromImage({ file, source: "task-dialog" });
  });
}

function setTaskAiDropzoneStatus(message = "", kind = "") {
  if (!el.taskAiDropzoneStatus) return;
  const text = String(message || "").trim();
  el.taskAiDropzoneStatus.textContent = text;
  el.taskAiDropzoneStatus.classList.toggle("hidden", !text);
  el.taskAiDropzoneStatus.classList.toggle("busy", kind === "busy");
  el.taskAiDropzoneStatus.classList.toggle("error", kind === "error");
}

async function readImageAsAttachment(fileOrBlob, { forAiExtract = false } = {}) {
  if (!fileOrBlob) throw new Error("未找到图片");
  const type = String(fileOrBlob.type || "").toLowerCase();
  if (type && !type.startsWith("image/")) throw new Error("请选择图片文件");
  const dataUrl = await compressImageToDataUrl(fileOrBlob, forAiExtract
    ? { maxEdge: 2400, maxWidth: 3600, maxHeight: 2200, maxBytes: 2.2 * 1024 * 1024 }
    : {});
  const parsed = (typeof AiTaskDraftPolicy !== "undefined" && AiTaskDraftPolicy.stripDataUrl)
    ? AiTaskDraftPolicy.stripDataUrl(dataUrl)
    : (() => {
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
      return { mimeType: match?.[1] || "image/png", base64: match?.[2] || "" };
    })();
  if (!parsed.base64) throw new Error("图片读取失败");
  // Keep a single base64 payload; preview rebuilds the data URL when needed.
  return {
    mimeType: parsed.mimeType || type || "image/png",
    base64: parsed.base64
  };
}

function compressImageToDataUrl(fileOrBlob, { maxEdge = 1600, maxWidth = 0, maxHeight = 0, maxBytes = 1.2 * 1024 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(fileOrBlob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
      if (maxWidth > 0 && image.width > maxWidth) scale = Math.min(scale, maxWidth / image.width);
      if (maxHeight > 0 && image.height > maxHeight) scale = Math.min(scale, maxHeight / image.height);
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("无法压缩图片"));
        return;
      }
      ctx.drawImage(image, 0, 0, width, height);
      let quality = 0.86;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length > maxBytes * 1.37 && quality > 0.5) {
        quality -= 0.08;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(dataUrl);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("图片加载失败"));
    };
    image.src = objectUrl;
  });
}

function isSetupIncompleteTask(task) {
  return Boolean(task?.setupIncomplete);
}

function ensureTaskReadyForSchedule(task, { openDialog = true } = {}) {
  if (!task || !isSetupIncompleteTask(task)) return true;
  showToast("任务尚未创建完整，请先补充信息后再投入日程");
  if (openDialog) {
    requestAnimationFrame(() => openTaskDialog(task, { mode: "setupIncomplete" }));
  }
  return false;
}

function promoteSetupIncompleteSections(sections = []) {
  const incomplete = [];
  const seen = new Set();
  sections.forEach(section => {
    section.tasks = (section.tasks || []).filter(item => {
      if (!item || item.entryId || item.kind === "meeting") return true;
      if (!isSetupIncompleteTask(item)) return true;
      if (!seen.has(item.id)) {
        seen.add(item.id);
        incomplete.push(item);
      }
      return false;
    });
  });
  const next = sections.filter(section => section.tasks.length);
  if (incomplete.length) {
    incomplete.sort((a, b) => String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || "")));
    next.unshift({ key: "setupIncomplete", label: "待完善", tasks: incomplete });
  }
  return next;
}

function resolveAiDraftKind(draft = {}) {
  const raw = String(draft.kind || "").trim().toLowerCase();
  if (raw === "meeting") return "meeting";
  if (raw === "task") return "task";
  if (typeof AiTaskDraftPolicy?.normalizeItemKind === "function") {
    return AiTaskDraftPolicy.normalizeItemKind(draft, draft.title);
  }
  return "task";
}

function buildIncompleteTaskSkeleton(title = "", { fromAi = false } = {}) {
  const now = new Date();
  return {
    id: crypto.randomUUID(),
    title: String(title || "").trim().slice(0, 80),
    dueDate: "",
    dueTime: "",
    owner: getDefaultOwner(),
    parentId: "",
    description: "",
    category: "work",
    color: typeof TaskCategoryPolicy?.colorForCategory === "function"
      ? TaskCategoryPolicy.colorForCategory("work")
      : "sage",
    priority: "general_daily",
    progress: 0,
    status: "planned",
    startedAt: "",
    startOverrideAt: "",
    completedAt: "",
    businessBackground: "",
    problemReason: "",
    deliveryNote: "",
    dueRescheduleCount: 0,
    recurrence: null,
    recurrenceGroupId: "",
    createdFromAiScreenshot: Boolean(fromAi),
    setupIncomplete: true,
    createdAtIso: now.toISOString(),
    updatedAt: now.toISOString(),
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
}

function createIncompleteTask(title = "", { persist = true, fromAi = false } = {}) {
  const task = buildIncompleteTaskSkeleton(title, { fromAi });
  if (!task.title) throw new Error(fromAi ? "截图中未能识别出待办名称" : "请先填写待办名称");
  getDay(state.selectedDate).tasks.unshift(task);
  if (persist) {
    state.listKind = "todo";
    state.filter = "all";
    TodoListPolicy.saveFilter?.(state.filter);
    saveData();
    render();
  }
  return { type: "task", task, title: task.title };
}

function createTaskFromAiDraft(draft = {}, { persist = true } = {}) {
  // Screenshot / batch create only commits the title; user fills the rest later.
  return createIncompleteTask(draft.title, { persist, fromAi: true });
}

function quickCreateIncompleteFromInput() {
  const title = String(el.quickTaskInput?.value || "").trim();
  if (!title) {
    el.quickTaskInput?.focus();
    return null;
  }
  if (el.quickTaskInput) el.quickTaskInput.value = "";
  const created = createIncompleteTask(title, { persist: true, fromAi: false });
  requestAnimationFrame(() => el.quickTaskInput?.focus());
  return created;
}

function createMeetingFromAiDraft(draft = {}, { persist = true } = {}) {
  const title = String(draft.title || "").trim().slice(0, 80);
  if (!title) throw new Error("截图中未能识别出会议名称");
  const dateKey = String(draft.dueDate || "").trim() || state.selectedDate;
  const workStart = Number(ScheduleHoursPolicy?.DEFAULT_WORK_START ?? 9);
  const schedule = typeof AiTaskDraftPolicy?.resolveMeetingScheduleRange === "function"
    ? AiTaskDraftPolicy.resolveMeetingScheduleRange(draft, { defaultDurationHours: 1, maxEndHour: 22 })
    : null;
  let start = schedule?.start ?? workStart;
  let end = schedule?.end ?? Math.min(22, start + 1);
  if (!schedule) {
    const dueTime = String(draft.dueTime || "").trim();
    if (dueTime) {
      const hour = Number(dueTime.slice(0, 2));
      if (Number.isFinite(hour)) start = Math.max(0, Math.min(21, hour));
    }
    end = Math.min(22, start + 1);
  }
  const entry = {
    id: crypto.randomUUID(),
    title,
    entryType: "calendar",
    start,
    end,
    owner: String(draft.owner || "").trim().slice(0, 80),
    note: String(draft.businessBackground || "").trim().slice(0, 800),
    color: "amber",
    taskId: "",
    createdFromAiScreenshot: true
  };
  getDay(dateKey).entries.push(entry);
  if (persist) {
    state.listKind = "meeting";
    state.meetingFilter = "all";
    saveData();
    render();
  }
  return { type: "meeting", entry, dateKey, title };
}

function createItemsFromAiDrafts(drafts = []) {
  const created = [];
  drafts.forEach(draft => {
    try {
      const kind = resolveAiDraftKind(draft);
      if (kind === "meeting") created.push(createMeetingFromAiDraft(draft, { persist: false }));
      else created.push(createTaskFromAiDraft(draft, { persist: false }));
    } catch {}
  });
  if (!created.length) throw new Error("没有可创建的事项");
  const hasTask = created.some(item => item.type === "task");
  const hasMeeting = created.some(item => item.type === "meeting");
  if (hasTask && !hasMeeting) {
    state.listKind = "todo";
    state.filter = "all";
    TodoListPolicy.saveFilter?.(state.filter);
  } else if (hasMeeting && !hasTask) {
    state.listKind = "meeting";
    state.meetingFilter = "all";
  } else {
    state.listKind = "todo";
    state.filter = "all";
    TodoListPolicy.saveFilter?.(state.filter);
  }
  saveData();
  render();
  return created;
}

function createTasksFromAiDrafts(drafts = []) {
  return createItemsFromAiDrafts(drafts);
}

function summarizeAiCreatedItems(created = []) {
  const tasks = created.filter(item => item.type === "task");
  const meetings = created.filter(item => item.type === "meeting");
  const parts = [];
  if (tasks.length) parts.push(`${tasks.length} 条待办`);
  if (meetings.length) parts.push(`${meetings.length} 条会议`);
  return parts.join("、") || "0 条";
}

let pendingAiBatchDrafts = [];
let pendingAiBatchSource = "task-dialog";
let pendingParentReviewQueue = [];
let parentReviewAdvanceOnClose = false;
let suppressParentReviewAdvance = false;
let parentReviewResumeTaskId = null;
let parentReviewPausedForFollowUp = false;

function beginParentReviewQueue(tasks = []) {
  pendingParentReviewQueue = (tasks || []).map(task => task?.id).filter(Boolean);
  parentReviewResumeTaskId = null;
  openNextParentReviewTask();
}

function scheduleParentReviewAdvance() {
  if (!pendingParentReviewQueue.length) {
    parentReviewAdvanceOnClose = false;
    return;
  }
  requestAnimationFrame(() => openNextParentReviewTask());
}

function openNextParentReviewTask() {
  while (pendingParentReviewQueue.length) {
    const id = pendingParentReviewQueue.shift();
    const task = findTask(id)?.task;
    if (!task || TaskStatusPolicy.isEndedStatus(task.status)) continue;
    openTaskDialog(task, {
      mode: "parentReview",
      queueLeft: pendingParentReviewQueue.length
    });
    return true;
  }
  parentReviewAdvanceOnClose = false;
  return false;
}

function priorityOptionsHtml(selected = "general_daily") {
  const safeSelected = selected === "follow_up" ? "general_daily" : selected;
  return [
    ["general_daily", "一般日常"],
    ["kpi", "KPI"],
    ["important_urgent", "重要紧急"],
    ["paused", "中止暂停"]
  ].map(([value, label]) =>
    `<option value="${value}"${value === safeSelected ? " selected" : ""}>${label}</option>`
  ).join("");
}

function getAiBatchParentCandidateTasks() {
  return uniqueTasks(getAllTasks().map(({ task }) => task));
}

function suggestAiBatchParent(title = "", priority = "") {
  if (typeof TaskOptionPolicy?.suggestParentForTitle !== "function") return null;
  return TaskOptionPolicy.suggestParentForTitle({
    title,
    priority,
    tasks: getAiBatchParentCandidateTasks(),
    isHiddenFutureRecurringInstance
  });
}

function aiBatchParentOptionsHtml(selectedId = "", extraIds = []) {
  const tasks = getAiBatchParentCandidateTasks();
  const byId = new Map(tasks.map(task => [task.id, task]));
  const browse = TaskOptionPolicy.parentPickerBrowseCandidates({
    tasks,
    selectedId,
    isHiddenFutureRecurringInstance,
    limit: 60
  }).map(item => item.task);
  const seen = new Set();
  const list = [];
  const push = task => {
    if (!task?.id || seen.has(task.id) || ["done", "closed"].includes(task.status)) return;
    if (isHiddenFutureRecurringInstance(task)) return;
    seen.add(task.id);
    list.push(task);
  };
  if (selectedId && byId.has(selectedId)) push(byId.get(selectedId));
  (extraIds || []).forEach(id => {
    if (id && byId.has(id)) push(byId.get(id));
  });
  browse.forEach(push);
  return [
    `<option value="">不选择，作为顶层任务</option>`,
    ...list.flatMap(task => {
      const path = TaskOptionPolicy.taskHierarchyPath({ task, tasks }) || String(task.title || "").trim();
      if (!TodoListPolicy.hasDisplayTitle(path)) return [];
      const selected = task.id === selectedId ? " selected" : "";
      return [`<option value="${escapeHtml(task.id)}"${selected}>${escapeHtml(path)}</option>`];
    })
  ].join("");
}

function syncAiBatchSharedParentOptions(preferredIds = []) {
  if (!el.aiBatchSharedParent) return;
  const current = el.aiBatchSharedParent.value || "";
  el.aiBatchSharedParent.innerHTML = aiBatchParentOptionsHtml(current, preferredIds);
  if (current && [...el.aiBatchSharedParent.options].some(option => option.value === current)) {
    el.aiBatchSharedParent.value = current;
  }
}

function openAiBatchDraftDialog(drafts = [], source = "task-dialog") {
  pendingAiBatchDrafts = drafts.map(draft => ({
    kind: resolveAiDraftKind(draft),
    title: String(draft.title || "").trim(),
    dueDate: draft.dueDate || "",
    dueTime: draft.dueTime || "",
    endTime: draft.endTime || "",
    owner: draft.owner || "",
    businessBackground: draft.businessBackground || "",
    confidence: draft.confidence,
    selected: true
  }));
  pendingAiBatchSource = source;
  if (el.aiBatchDraftTitle) {
    el.aiBatchDraftTitle.textContent = drafts.length > 1
      ? `确认 ${drafts.length} 条事项`
      : "确认事项";
  }
  if (el.aiBatchDraftHint) {
    const meetingCount = drafts.filter(item => resolveAiDraftKind(item) === "meeting").length;
    el.aiBatchDraftHint.textContent = meetingCount === drafts.length && drafts.length > 1
      ? `识别到 ${drafts.length} 场会议，确认后将写入对应日期的日程（可在日/周历查看）。`
      : "请核对名称与类型（任务 / 会议）。任务会进待办顶部待完善；会议会写入日程。";
  }
  renderAiBatchDraftList();
  el.aiBatchDraftDialog?.showModal();
}

function renderAiBatchDraftList() {
  if (!el.aiBatchDraftList) return;
  el.aiBatchDraftList.innerHTML = pendingAiBatchDrafts.map((draft, index) => `
    <section class="ai-batch-card ai-batch-card-title-only" data-index="${index}">
      <div class="ai-batch-card-top">
        <label class="ai-batch-select">
          <input type="checkbox" data-field="selected" ${draft.selected ? "checked" : ""} />
          <span>创建此条</span>
        </label>
        <span class="form-hint">把握 ${Math.round((Number(draft.confidence) || 0) * 100)}%</span>
      </div>
      <label>
        <span>类型</span>
        <select data-field="kind">
          <option value="task"${draft.kind !== "meeting" ? " selected" : ""}>任务</option>
          <option value="meeting"${draft.kind === "meeting" ? " selected" : ""}>会议</option>
        </select>
      </label>
      <label><span>名称</span><input type="text" data-field="title" maxlength="80" value="${escapeHtml(draft.title || "")}" /></label>
    </section>
  `).join("");
}

function collectAiBatchDraftsFromForm() {
  if (!el.aiBatchDraftList) return [];
  return [...el.aiBatchDraftList.querySelectorAll(".ai-batch-card")].map(card => {
    const read = field => card.querySelector(`[data-field="${field}"]`);
    const selected = Boolean(read("selected")?.checked);
    const title = String(read("title")?.value || "").trim().slice(0, 80);
    const index = Number(card.dataset.index);
    const base = pendingAiBatchDrafts[index] || {};
    return {
      selected,
      kind: String(read("kind")?.value || base.kind || "task") === "meeting" ? "meeting" : "task",
      title,
      dueDate: base.dueDate || "",
      dueTime: base.dueTime || "",
      endTime: base.endTime || "",
      owner: base.owner || "",
      businessBackground: base.businessBackground || "",
      confidence: base.confidence
    };
  }).filter(item => item.selected && item.title);
}

function bindAiBatchDraftDialog() {
  el.aiBatchSelectAllButton?.addEventListener("click", () => {
    el.aiBatchDraftList?.querySelectorAll('[data-field="selected"]').forEach(input => {
      input.checked = true;
    });
  });
  el.aiBatchDraftForm?.addEventListener("submit", event => {
    event.preventDefault();
    const drafts = collectAiBatchDraftsFromForm();
    if (!drafts.length) {
      showToast("请至少勾选一条有效事项");
      return;
    }
    try {
      const created = createItemsFromAiDrafts(drafts);
      el.aiBatchDraftDialog?.close();
      const summary = summarizeAiCreatedItems(created);
      showToast(`已创建 ${summary}`);
      if (pendingAiBatchSource === "ai-dialog") {
        appendAiChat("assistant", `已从截图创建 ${summary}。任务会置顶待完善；会议已写入对应日期日程。`);
        el.aiStatus.textContent = `已创建 ${summary}。`;
      }
    } catch (error) {
      showToast(error?.message || "创建失败");
    }
  });
}

async function extractAndCreateTaskFromImage({ file = null, attachment = null, note = "", source = "task-dialog" } = {}) {
  if (aiExtractBusy) {
    showToast("正在解析截图，请稍候");
    return null;
  }
  if (!window.desktopAPI?.aiExtractTask) {
    const message = "请在桌面版使用截图解析";
    if (source === "task-dialog") setTaskAiDropzoneStatus(message, "error");
    else el.aiStatus.textContent = message;
    showToast(message);
    return null;
  }
  aiExtractBusy = true;
  if (source === "task-dialog") setTaskAiDropzoneStatus("正在识别截图中的任务/会议…", "busy");
  else {
    el.aiStatus.textContent = "正在识别截图中的任务/会议…";
    appendAiChat("user", note ? `${note}\n（附截图）` : "（附截图，请提取任务或会议）");
  }
  try {
    const image = attachment || await readImageAsAttachment(file, { forAiExtract: true });
    const result = await window.desktopAPI.aiExtractTask({
      note,
      imageBase64: image.base64,
      mimeType: image.mimeType,
      today: state.selectedDate || toDateKey(new Date())
    });
    const drafts = Array.isArray(result?.drafts)
      ? result.drafts
      : (result?.draft ? [result.draft] : (result?.title ? [result] : []));
    if (!drafts.length) throw new Error("截图中未能识别出事项");
    if (el.taskDialog?.open) el.taskDialog.close();
    clearAiAttachment();
    if (source === "ai-dialog") el.aiPrompt.value = "";
    setTaskAiDropzoneStatus("");
    if (drafts.length === 1) {
      const created = createItemsFromAiDrafts([drafts[0]]);
      const item = created[0];
      const confidence = Number(drafts[0].confidence);
      const hint = Number.isFinite(confidence) && confidence < 0.55 ? "（把握较低，请核对）" : "";
      if (item.type === "meeting") {
        showToast(`已创建会议「${item.title}」${hint}`);
        if (source === "ai-dialog") {
          appendAiChat("assistant", `已识别为会议并创建「${item.title}」，可在会议清单或日/周/月历中查看。`);
          el.aiStatus.textContent = "已从截图创建会议。";
        }
      } else {
        showToast(`已创建待办「${item.title}」，请到清单顶部补充信息${hint}`);
        if (source === "ai-dialog") {
          appendAiChat("assistant", `已识别为待办并创建「${item.title}」（仅名称）。已置顶并用黄色感叹号标记，点进去即可补充信息。`);
          el.aiStatus.textContent = "已从截图创建待完善待办。";
        }
      }
      return created;
    }
    if (source === "ai-dialog") {
      appendAiChat("assistant", `识别到 ${drafts.length} 条事项（含任务/会议），请核对类型与名称后创建。`);
      el.aiStatus.textContent = `识别到 ${drafts.length} 条，请确认后创建。`;
    }
    if (source === "task-dialog") {
      setTaskAiDropzoneStatus(`识别到 ${drafts.length} 条，请在确认窗口勾选后创建。`, "busy");
    }
    openAiBatchDraftDialog(drafts, source);
    return drafts;
  } catch (error) {
    const message = String(error?.message || "截图解析失败")
      .replace(/^Error invoking remote method '[^']+': Error: /, "")
      .replace(/^Error invoking remote method '[^']+': /, "")
      .replace(/^Error: /, "");
    if (source === "task-dialog") setTaskAiDropzoneStatus(message, "error");
    else {
      el.aiStatus.textContent = message;
      appendAiChat("assistant", message);
    }
    showToast(message);
    return null;
  } finally {
    aiExtractBusy = false;
  }
}

let lastTaskStatusSyncAt = 0;
let pendingScheduleRender = 0;

function syncTaskStatusesThrottled(soft = false) {
  const now = Date.now();
  if (soft && now - lastTaskStatusSyncAt < 8000) return;
  lastTaskStatusSyncAt = now;
  syncTaskStatuses();
}

function renderViewChrome() {
  const date = fromDateKey(state.selectedDate);
  updateDateNavigationChrome();
  el.datePicker.value = state.selectedDate;
  el.scheduleTitle.textContent = state.taskView === "project" ? "项目进度 · 甘特总览" :
    state.taskView === "month" ? `${date.getFullYear()}年${date.getMonth() + 1}月 · 月历` :
    state.taskView === "week" ? `${getMonday(date).getMonth() + 1}月${getMonday(date).getDate()}日起 · 周历` :
    `${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAY_NAMES[date.getDay()]}`;
  el.todaySummary.textContent = isToday(date) ? "专注当下，把事情一件件做好" : `查看 ${date.getMonth() + 1}月${date.getDate()}日 的工作安排`;
  document.body.classList.toggle("month-mode", state.taskView === "month");
  document.body.classList.toggle("week-mode", state.taskView === "week");
  document.body.classList.toggle("project-mode", state.taskView === "project");
  syncFocusSurfaceVisibility(
    document.body.classList.contains("shell-focus"),
    document.body.classList.contains("shell-compact-topbar")
  );
  el.viewSwitcher?.querySelectorAll("button[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === state.taskView);
  });
}

function queueRenderSchedule() {
  if (pendingScheduleRender) cancelAnimationFrame(pendingScheduleRender);
  el.timeline.className = "timeline project-gantt-pending";
  el.timeline.innerHTML = `<div class="empty-state" aria-busy="true">正在加载项目甘特…</div>`;
  pendingScheduleRender = requestAnimationFrame(() => {
    pendingScheduleRender = requestAnimationFrame(() => {
      pendingScheduleRender = 0;
      renderSchedule();
    });
  });
}

function render(options = {}) {
  const scope = options.scope === "view" ? "view" : "full";
  if (scope === "full") invalidateRecurringCatalogCache();
  syncTaskStatusesThrottled(scope === "view");
  ensureRecurringTasksForVisibleRange();
  renderViewChrome();
  renderWeek();
  if (scope !== "view") renderTasks();
  if (scope === "view") queueRenderSchedule();
  else {
    if (pendingScheduleRender) {
      cancelAnimationFrame(pendingScheduleRender);
      pendingScheduleRender = 0;
    }
    renderSchedule();
  }
  renderDayNote();
}

function renderWeek() {
  const monday = getMonday(fromDateKey(state.selectedDate));
  el.weekDays.innerHTML = "";
  const visibleIndexes = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const key = toDateKey(date);
    if (!ScheduleHoursPolicy.shouldShowWeekColumn({
      dayIndex: i,
      hasActivity: dayHasScheduleActivity(key) || key === state.selectedDate
    })) continue;
    visibleIndexes.push(i);
    const day = state.data[key];
    const button = document.createElement("button");
    button.className = "day-button";
    if (i >= 5) button.classList.add("weekend");
    if (key === state.selectedDate) button.classList.add("active");
    if (isToday(date)) button.classList.add("is-today");
    if (day && (day.tasks?.length || day.entries?.length || day.note)) button.classList.add("has-data");
    button.innerHTML = `<span class="day-number">${date.getDate()}</span><span class="day-name">
      <strong>${WEEKDAY_NAMES[date.getDay()]}</strong>
      <span>${date.getMonth() + 1}月</span></span><i class="day-dot"></i>`;
    button.addEventListener("click", () => selectDate(date));
    el.weekDays.appendChild(button);
  }
  el.weekDays.style.gridTemplateColumns = `repeat(${Math.max(visibleIndexes.length, 1)}, minmax(0, 1fr))`;
}

function taskDatesForView() {
  if (state.taskView === "day") return [state.selectedDate];
  if (state.taskView === "week") {
    const monday = getMonday(fromDateKey(state.selectedDate));
    return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(monday, i)));
  }
  return [];
}

function renderUnifiedTodoList() {
  const allTasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  const allLeafTasks = RecurringPolicy.dedupeRecurringTasksForProject(
    allTasks.filter(task =>
      !isHiddenRecurringCatalogInstance(task) ||
      (isOngoingTask(task) && !RecurringPolicy.isMonthlyRecurringTask(task))
    ),
    RecurringPolicy.currentMonthKey()
  ).filter(isTodoListTask);
  const workLeafTasks = allLeafTasks.filter(isWorkLeafTask);
  const memoLeafTasks = allLeafTasks.filter(belongsInMemoList);
  const meetingItems = getMeetingListItems();
  const meetingMode = state.listKind === "meeting";

  updateTaskStats(workLeafTasks, memoLeafTasks, meetingItems);
  updateMeetingFilterCounts(meetingItems);

  const query = (state.taskListSearch || el.taskListSearch?.value || "").trim();
  const ownerSearch = TaskOptionPolicy.parseOwnerSearchQuery?.(query) || { ownerTokens: [], textQuery: query };
  const hasListSearch = Boolean(ownerSearch.textQuery || ownerSearch.ownerTokens?.length);
  if (state.attentionAlarmTaskIds?.length) syncAttentionAlarmTaskIds();
  const hasAttentionAlarmList = Boolean(state.attentionAlarmTaskIds?.length);
  const overlayMode = hasListSearch || state.showContinueYesterdayOnly || hasAttentionAlarmList;

  const searchAllTasks = () => {
    let hits;
    if (ownerSearch.textQuery) {
      hits = TaskOptionPolicy.searchTaskCandidates({
        tasks: allLeafTasks,
        query: ownerSearch.textQuery,
        selectedId: "",
        includeEnded: true,
        isHiddenFutureRecurringInstance: task => isHiddenRecurringCatalogInstance(task),
        statusText: task => statusLabel(task.status),
        dateText: task => task.dueDate || "未计划"
      }).map(item => item.task);
    } else {
      hits = [...allLeafTasks];
    }
    if (ownerSearch.ownerTokens?.length) {
      hits = hits.filter(task =>
        TaskOptionPolicy.matchesOwnerTokens?.(task.owner, ownerSearch.ownerTokens)
      );
    }
    return hits;
  };

  let visibleTasks = meetingMode && !overlayMode
    ? []
    : allLeafTasks.filter(task => matchesUnifiedTaskFilter(task, state.filter));
  if (hasListSearch) {
    visibleTasks = searchAllTasks();
  }

  syncListKindSwitch();
  syncTaskPanelDensity();
  el.taskList.className = "task-list unified-view";
  el.taskList.innerHTML = "";
  el.taskPanel?.classList.toggle("is-meeting-list", meetingMode && !overlayMode);
  el.taskPanel?.classList.toggle("is-overlay-list", overlayMode);
  const hideTodoTabs = meetingMode || (overlayMode && !hasAttentionAlarmList);
  if (el.taskTabs) el.taskTabs.hidden = hideTodoTabs;
  if (el.meetingTabs) el.meetingTabs.hidden = !meetingMode || overlayMode;
  el.taskTabs?.querySelectorAll("button").forEach(item =>
    item.classList.toggle("active", item.dataset.filter === state.filter)
  );
  el.meetingTabs?.querySelectorAll("button[data-meeting-filter]").forEach(item =>
    item.classList.toggle("active", item.dataset.meetingFilter === state.meetingFilter)
  );
  el.continueYesterdayButton?.classList.toggle("active", state.showContinueYesterdayOnly);
  if (meetingMode || hideTodoTabs) {
    closeTaskTabsMoreMenu();
    if (el.taskTabsMore) el.taskTabsMore.hidden = true;
  } else {
    requestAnimationFrame(() => adaptTaskTabsOverflow());
  }

  const entriesByDate = getWorkEntriesByDate();
  const yesterdayKey = shiftDateKey(state.selectedDate, -1);
  let linkedWorkItems = TodoListPolicy.parentLinkedWorkItems({
    entriesByDate,
    tasks: allTasks,
    selectedDate: state.selectedDate,
    yesterdayKey,
    hasChildTasks
  });
  if (hasListSearch) {
    if (ownerSearch.textQuery) {
      const normalizedQuery = TaskOptionPolicy.normalizeSearchText(ownerSearch.textQuery);
      const keywords = normalizedQuery.split(" ").filter(Boolean);
      linkedWorkItems = linkedWorkItems.filter(item => {
        const searchable = TaskOptionPolicy.normalizeSearchText(`${item.title} ${item.parentTitle} 进行中 ${item.dateKey}`);
        return keywords.every(keyword => searchable.includes(keyword));
      });
    }
    if (ownerSearch.ownerTokens?.length) {
      linkedWorkItems = linkedWorkItems.filter(item => {
        const parentOwner = findTask(item.taskId)?.task?.owner || "";
        return TaskOptionPolicy.matchesOwnerTokens?.(parentOwner, ownerSearch.ownerTokens);
      });
    }
  } else if (!["all", "in_progress"].includes(state.filter) && !state.showContinueYesterdayOnly) {
    linkedWorkItems = [];
  }

  let sections;
    if (hasListSearch) {
    visibleTasks = visibleTasks.filter(task => includeClosedTaskInTodoList(task, allTasks));
    const taskHits = visibleTasks;
    const meetingHits = getMeetingListItems({ query });
    sections = [];
    if (taskHits.length || linkedWorkItems.length) {
      sections.push({
        key: "search-tasks",
        label: "待办",
        tasks: [...taskHits, ...linkedWorkItems]
      });
    }
    if (meetingHits.length) {
      sections.push({
        key: "search-meetings",
        label: `会议（${meetingHits.length}）`,
        tasks: meetingHits
      });
    }
  } else if (hasAttentionAlarmList) {
    const idSet = new Set(state.attentionAlarmTaskIds);
    const byId = new Map(uniqueTasks(allTasks).filter(task => idSet.has(task.id) && isTodoListTask(task)).map(task => [task.id, task]));
    const alarmTasks = state.attentionAlarmTaskIds.map(id => byId.get(id)).filter(Boolean);
    const todayKey = toDateKey(new Date());
    const reminderDeps = getReminderPolicyDeps();
    const grouped = typeof TaskReminderPolicy?.groupAttentionAlarmOverlay === "function"
      ? TaskReminderPolicy.groupAttentionAlarmOverlay(alarmTasks, todayKey, getReminderSettings(), reminderDeps)
      : [];
    sections = [
      { key: "attention-alarm", label: `目标完成提醒（${alarmTasks.length}）`, tasks: [], tier: "exit" },
      ...grouped
    ];
  } else if (state.showContinueYesterdayOnly) {
    const groups = TodoListPolicy.buildTodoGroups({
      tasks: workLeafTasks,
      selectedDate: state.selectedDate,
      yesterdayKey,
      entriesByDate,
      isOngoingTask,
      isUnplannedTask,
      hasChildTasks: taskId => hasChildTasks(taskId),
      includeSections: true
    });
    const continueTasks = [
      ...(groups.continueYesterday || []),
      ...linkedWorkItems.filter(item => item.isFromYesterday)
    ];
    const yesterdayMeetings = getMeetingListItems({ recentDays: 2, futureDays: 0 })
      .filter(item => item.dateKey === yesterdayKey);
    sections = [];
    if (continueTasks.length) {
      sections.push({ key: "continueYesterday", label: "继续昨天", tasks: continueTasks });
    }
    if (yesterdayMeetings.length) {
      sections.push({ key: "yesterday-meetings", label: "昨天的会议", tasks: yesterdayMeetings });
    }
  } else if (meetingMode) {
    const meetings = getMeetingListItems({ query }).filter(item =>
      state.meetingFilter === "all" || getMeetingPhase(item) === state.meetingFilter
    );
    if (state.meetingFilter === "all") {
      sections = TodoListPolicy.buildMeetingAllSections(meetings, {
        getPhase: item => item.phase || getMeetingPhase(item)
      });
    } else {
      const sorted = TodoListPolicy.sortMeetingsByScheduleAsc(meetings);
      const totalInvested = sorted.reduce((sum, item) => sum + item.investedHours, 0);
      const phaseLabel = {
        planned: "计划中的会议",
        in_progress: "进行中的会议",
        ended: "已结束的会议"
      }[state.meetingFilter] || "会议";
      sections = sorted.length
        ? [{
          key: "meeting",
          label: `${phaseLabel}（合计 ${trimNumber(totalInvested)}h）`,
          tasks: sorted
        }]
        : [];
    }
  } else if (state.filter === "memo") {
    const memos = TodoListPolicy.sortByDueDateAsc(memoLeafTasks);
    sections = memos.length
      ? [{ key: "memo", label: "待跟踪", tasks: memos }]
      : [];
  } else if (state.filter === "all") {
    const workVisible = visibleTasks.filter(task => includeClosedTaskInTodoList(task, allTasks));
    sections = TodoListPolicy.buildStatusSections({
      tasks: workVisible,
      entriesByDate,
      isOngoingTask,
      isUnplannedTask,
      isAttentionOnly: belongsInMemoList,
      isEndedStatus: status => TaskStatusPolicy.isEndedStatus(status)
    });
    if (linkedWorkItems.length) {
      const inProgress = sections.find(section => section.key === "in_progress");
      if (inProgress) inProgress.tasks.push(...linkedWorkItems);
      else sections.unshift({ key: "in_progress", label: "进行中", tasks: linkedWorkItems });
    }
  } else {
    const workVisible = visibleTasks.filter(task => includeClosedTaskInTodoList(task, allTasks));
    const orderedVisible = state.filter === "unplanned" || state.filter === "ended"
      ? TodoListPolicy.sortByCreatedAtAsc(workVisible)
      : state.filter === "in_progress"
        ? TodoListPolicy.sortByLatestInvestDesc(workVisible, entriesByDate)
        : TodoListPolicy.sortByDueDateAsc(workVisible);
    const filterLabels = {
      unplanned: "未计划",
      planned: "计划中",
      in_progress: "进行中",
      ended: "已关闭"
    };
    sections = orderedVisible.length
      ? [{
        key: state.filter,
        label: filterLabels[state.filter] || "",
        tasks: orderedVisible
      }]
      : [];
    if (state.filter === "in_progress" && linkedWorkItems.length) {
      const inProgress = sections.find(section => section.key === "in_progress");
      if (inProgress) inProgress.tasks.push(...linkedWorkItems);
      else sections.push({ key: "in_progress", label: "进行中", tasks: linkedWorkItems });
    }
  }

  if (!overlayMode && !meetingMode) {
    sections = promoteSetupIncompleteSections(sections);
  }

  const renderedCount = sections.reduce((sum, section) => sum + section.tasks.length, 0);
  el.taskCount.textContent = String(renderedCount);

  if (!renderedCount) {
    el.taskList.innerHTML = `<div class="empty-state">${state.showContinueYesterdayOnly
      ? "昨天没有可继续的任务或会议"
      : hasListSearch
        ? "没有匹配的待办或会议"
        : hasAttentionAlarmList
          ? `这些目标完成提醒任务已处理，或不在当前清单<br><button type="button" class="soft-button" id="clearAttentionAlarmFilter">返回全部任务</button>`
          : state.filter === "memo" && !meetingMode
          ? "暂无待跟踪事项<br>在进行中的待办上勾选「仅关注」即可标记，不会关闭任务"
          : meetingMode
            ? `当前分类没有会议<br><button type="button" class="soft-button empty-create-meeting" id="emptyCreateMeeting">新建会议</button>`
            : "当前分类没有待办任务"}</div>`;
    el.taskList.querySelector("#emptyCreateMeeting")?.addEventListener("click", () => openNewFromQuickAdd("", { kind: "meeting" }));
    el.taskList.querySelector("#clearAttentionAlarmFilter")?.addEventListener("click", () => applyTaskFilter("all"));
    paintListSelection();
    syncDueReminderDock();
    return;
  }

  sections.forEach(section => {
    const alarmExit = section.key === "attention-alarm";
    const alarmTierHeading = String(section.key || "").startsWith("attention-alarm-");
    const collapsible = !overlayMode && Boolean(section.label) && (
      (meetingMode && state.meetingFilter === "all") ||
      (!meetingMode && state.filter === "all")
    );
    const collapsed = collapsible && state.todoCollapsedSections.has(section.key);
    if (section.label && (section.tasks.length || alarmExit)) {
      const heading = document.createElement(collapsible || alarmExit ? "button" : "div");
      heading.className = `task-group-heading${alarmExit ? " attention-alarm-exit" : ""}${alarmTierHeading ? ` attention-alarm-tier ${section.tier || ""}` : ""}`;
      if (collapsible) {
        heading.type = "button";
        heading.setAttribute("aria-expanded", String(!collapsed));
      } else if (alarmExit) {
        heading.type = "button";
        heading.title = "返回全部任务";
      }
      heading.innerHTML = alarmExit
        ? `<strong>${escapeHtml(section.label)}</strong><span>返回全部任务</span>`
        : `<strong>${collapsible ? `<i>${collapsed ? "▸" : "▾"}</i>` : ""}${escapeHtml(section.label)}</strong><span>${section.tasks.length} 项</span>`;
      if (alarmExit) {
        heading.addEventListener("click", () => applyTaskFilter("all"));
      } else if (collapsible) {
        heading.addEventListener("click", () => {
          if (collapsed) state.todoCollapsedSections.delete(section.key);
          else state.todoCollapsedSections.add(section.key);
          renderTasks();
        });
      }
      el.taskList.appendChild(heading);
    }
    if (collapsed) return;
    section.tasks.forEach(item => {
      if (item.kind === "meeting") el.taskList.appendChild(createMeetingCard(item));
      else if (item.entryId) el.taskList.appendChild(createLinkedWorkCard(item));
      else el.taskList.appendChild(createTaskCard(item, { reminderTier: section.tier || "" }));
    });
  });
  paintListSelection();
  syncDueReminderDock();
}

function getWorkEntriesByDate() {
  const map = {};
  Object.entries(state.data).forEach(([dateKey, day]) => {
    map[dateKey] = (day.entries || []).filter(entry => entry.entryType === "task_work");
  });
  return map;
}

function getMeetingPhase(item, now = new Date()) {
  const start = scheduledDateTime(item.dateKey, item.start);
  const end = scheduledDateTime(item.dateKey, item.end);
  if (now < start) return "planned";
  if (now < end) return "in_progress";
  return "ended";
}

function getMeetingListItems({ query = "", recentDays = 90, futureDays = 30 } = {}) {
  const selected = fromDateKey(state.selectedDate);
  const minKey = toDateKey(addDays(selected, -recentDays));
  const maxKey = toDateKey(addDays(selected, futureDays));
  const ownerSearch = TaskOptionPolicy.parseOwnerSearchQuery?.(query) || { ownerTokens: [], textQuery: query };
  const normalizedQuery = ownerSearch.textQuery
    ? TaskOptionPolicy.normalizeSearchText(ownerSearch.textQuery)
    : "";
  const keywords = normalizedQuery.split(" ").filter(Boolean);
  return getAllCalendarEntries()
    .filter(({ dateKey, entry }) => {
      if (dateKey < minKey || dateKey > maxKey) return false;
      const title = String(entry.title || "").trim();
      if (!TodoListPolicy.hasDisplayTitle(title)) return false;
      if (ownerSearch.ownerTokens?.length &&
          !TaskOptionPolicy.matchesOwnerTokens?.(entry.owner, ownerSearch.ownerTokens)) {
        return false;
      }
      if (!keywords.length) return true;
      const searchable = TaskOptionPolicy.normalizeSearchText(
        `${title} ${dateKey} ${entry.note || ""} ${entry.owner || ""} 会议`
      );
      return keywords.every(keyword => searchable.includes(keyword));
    })
    .map(({ dateKey, entry }) => {
      const item = {
        kind: "meeting",
        entryId: entry.id,
        dateKey,
        title: String(entry.title || "").trim(),
        note: entry.note || "",
        owner: entry.owner || "",
        start: entry.start,
        end: entry.end,
        investedHours: getEntryInvestedHours(dateKey, entry),
        plannedHours: Math.max(0, Number(entry.end) - Number(entry.start))
      };
      item.phase = getMeetingPhase(item);
      return item;
    })
    .sort(TodoListPolicy.compareMeetingScheduleAsc);
}

function updateMeetingFilterCounts(meetingItems = []) {
  const groups = { all: meetingItems.length, planned: 0, in_progress: 0, ended: 0 };
  meetingItems.forEach(item => {
    const phase = item.phase || getMeetingPhase(item);
    if (groups[phase] != null) groups[phase] += 1;
  });
  if (el.meetingAllCount) el.meetingAllCount.textContent = groups.all;
  if (el.meetingPlannedCount) el.meetingPlannedCount.textContent = groups.planned;
  if (el.meetingDoingCount) el.meetingDoingCount.textContent = groups.in_progress;
  if (el.meetingEndedCount) el.meetingEndedCount.textContent = groups.ended;
  if (el.meetingCount) el.meetingCount.textContent = groups.all;
}

function createMeetingCard(item) {
  const card = document.createElement("article");
  card.className = "task-card meeting-card has-priority";
  card.dataset.entryId = item.entryId;
  const timeText = `${formatTime(item.start)}–${formatTime(item.end)}`;
  const investText = `${trimNumber(item.investedHours)}h`;
  card.title = `${item.title} · ${item.dateKey} ${timeText} · 已投入 ${investText}`;
  card.innerHTML = `
    <span class="meeting-dot" aria-hidden="true"></span>
    <div class="task-body">
      <strong>${escapeHtml(item.title)}</strong>
      <span class="task-description">${escapeHtml(item.dateKey)} · ${escapeHtml(timeText)}</span>
    </div>
    <span class="priority-mark meeting-invest" title="已投入工时">${escapeHtml(investText)}</span>`;
  const openMeeting = () => {
    const found = findEntry(item.entryId);
    if (found) openEntryDialog(found.entry.start, found.entry, found.dateKey);
  };
  bindListSelectableCard(card, "entry", item.entryId, { onActivate: openMeeting });
  bindLeftButtonDragGate(card, {
    ignoreSelector: "button, a, input, select, textarea"
  });
  bindCardContextMenu(card, () => ({
    kind: "entry",
    id: item.entryId,
    open: openMeeting
  }));
  card.addEventListener("dragstart", event => {
    if (isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
    card.classList.add("dragging");
    event.dataTransfer.setData("text/entry-id", item.entryId);
    event.dataTransfer.effectAllowed = "copy";
  });
  card.addEventListener("dragend", () => {
    card.classList.remove("dragging");
    clearDragHighlights();
  });
  return card;
}

function shiftDateKey(dateKey, deltaDays) {
  const date = fromDateKey(dateKey);
  return toDateKey(addDays(date, deltaDays));
}

function taskHasWorkHistory(taskId) {
  return TodoListPolicy.hasWorkHistory(taskId, getWorkEntriesByDate());
}

function isSupersededClosedWorkTask(task, pool = getAllTasks().map(({ task: item }) => item)) {
  return typeof TaskStatusPolicy?.isSupersededByOpenFollowOn === "function"
    && TaskStatusPolicy.isSupersededByOpenFollowOn(task, pool);
}

function matchesUnifiedTaskFilter(task, filter) {
  if (filter === "memo") return belongsInMemoList(task);
  if (filter !== "ended" && isSupersededClosedWorkTask(task)) return false;
  // 仅关注/待跟踪仍可能保持 in_progress 状态，但列表只进「待跟踪」栏。
  if (filter === "in_progress") return isOngoingTask(task) && !belongsInMemoList(task);
  if (filter === "all") return true;
  if (filter === "ended") return task.status === "done" || task.status === "closed";
  if (taskHasWorkHistory(task.id) && isOngoingTask(task) && !belongsInMemoList(task)) {
    return filter === "in_progress";
  }
  return matchesFilter(task, filter);
}

function renderTasks() {
  renderUnifiedTodoList();
  return;

  const titles = { day: "当天待办", week: "本周待办", month: "月度计划", project: "项目清单" };
  el.taskViewTitle.textContent = titles[state.taskView];
  el.taskList.className = `task-list ${state.taskView}-view`;
  el.taskList.innerHTML = "";
  el.taskTabs.classList.remove("hidden");
  el.taskTabs.querySelectorAll("button").forEach(item => item.classList.toggle("active", item.dataset.filter === state.filter));
  const allVisibleTasks = RecurringPolicy.dedupeRecurringTasksForDisplay(getAllTasks()
    .map(({ task }) => task)
    .filter(task => !isHiddenFutureRecurringInstance(task)));

  if (state.taskView === "project") {
    renderProjectTaskList(allVisibleTasks);
    return;
  }

  if (state.filter === "all") {
    const allTasks = orderedTasks(allVisibleTasks.filter(isTodoListTask));
    updateTaskStats(allTasks);
    if (!allTasks.length) {
      el.taskList.innerHTML = `<div class="empty-state">还没有任务</div>`;
      return;
    }
    allTasks.forEach(task => el.taskList.appendChild(createTaskCard(task)));
    return;
  }

  if (state.taskView === "month") {
    const monthTasks = tasksInMonth(fromDateKey(state.selectedDate));
    updateTaskStats(monthTasks.concat(allVisibleTasks.filter(isUnplannedTask)));
    if (state.filter === "unplanned") {
      const unplannedTasks = TodoListPolicy.sortByCreatedAtDesc(allVisibleTasks.filter(isUnplannedTask));
      if (unplannedTasks.length) {
        const heading = document.createElement("div");
        heading.className = "task-group-heading";
        heading.innerHTML = `<strong>未计划</strong><span>${unplannedTasks.length} 项</span>`;
        el.taskList.appendChild(heading);
        unplannedTasks.forEach(task => el.taskList.appendChild(createTaskCard(task)));
      } else {
        el.taskList.innerHTML = `<div class="empty-state">还没有未计划任务</div>`;
      }
      return;
    }
    const grouped = {};
    const monthDates = datesInMonth(fromDateKey(state.selectedDate));
    const tasksByDate = Object.fromEntries(monthDates.map(dateKey => [dateKey, tasksForDateScope(dateKey)]));
    const monthCanonicalTasks = RecurringPolicy.dedupeRecurringTasksForDisplay(
      uniqueTasks(Object.values(tasksByDate).flat())
    );
    const canonicalIds = new Set(monthCanonicalTasks.map(task => task.id));
    monthDates.forEach(dateKey => {
      const tasks = tasksByDate[dateKey]
        .filter(task => canonicalIds.has(task.id))
        .filter(task => matchesFilter(task, state.filter));
      if (tasks.length) grouped[dateKey] = tasks;
    });
    Object.keys(grouped).sort().forEach(key => {
      const date = fromDateKey(key);
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAY_NAMES[date.getDay()]}</strong><span>${grouped[key].length} 项</span>`;
      el.taskList.appendChild(heading);
      orderedTasks(grouped[key]).forEach(task => el.taskList.appendChild(createTaskCard(task)));
    });
    if (!Object.keys(grouped).length) el.taskList.innerHTML = `<div class="empty-state">本月当前分类没有任务</div>`;
    return;
  }

  const dates = taskDatesForView();
  const scopedTasks = uniqueTasks(dates.flatMap(key => tasksForDateScope(key)));
  updateTaskStats(scopedTasks.concat(allVisibleTasks.filter(isUnplannedTask)));
  let rendered = 0;

  if (state.filter === "unplanned") {
    const unplannedTasks = TodoListPolicy.sortByCreatedAtDesc(allVisibleTasks.filter(isUnplannedTask));
    if (unplannedTasks.length) {
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>未计划</strong><span>${unplannedTasks.length} 项</span>`;
      el.taskList.appendChild(heading);
      unplannedTasks.forEach(task => {
        el.taskList.appendChild(createTaskCard(task));
        rendered++;
      });
    }
    if (!rendered) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "还没有未计划任务<br>直接在上方输入待办即可快速记录";
      el.taskList.appendChild(empty);
    }
    return;
  }

  if (state.taskView === "day" && state.filter === "planned") {
    const todayTasks = tasksForDateScope(state.selectedDate).filter(task => matchesFilter(task, state.filter));
    const futureTasks = getAllTasks()
      .map(({ task }) => task)
      .filter(task => matchesFilter(task, "planned") && task.dueDate > state.selectedDate)
      .filter(task => !todayTasks.some(todayTask => todayTask.id === task.id))
      .filter(task => !isHiddenFutureRecurringInstance(task))
      .sort((a, b) => `${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`));
    if (todayTasks.length) {
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>当天计划</strong><span>${todayTasks.length} 项</span>`;
      el.taskList.appendChild(heading);
      orderedTasks(todayTasks).forEach(task => {
        el.taskList.appendChild(createTaskCard(task));
        rendered++;
      });
    }
    if (futureTasks.length) {
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>可提前安排</strong><span>${futureTasks.length} 项</span>`;
      el.taskList.appendChild(heading);
      orderedTasks(futureTasks).forEach(task => {
        el.taskList.appendChild(createTaskCard(task));
        rendered++;
      });
    }
    if (!rendered) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "当前没有计划中的任务<br>未来计划任务会显示在“可提前安排”里";
      el.taskList.appendChild(empty);
    }
    return;
  }
  if (state.taskView === "day" && state.filter === "in_progress") {
    const activeTasks = orderedTasks(getAllTasks()
      .map(({ task }) => task)
      .filter(task => isTodoListTask(task) && isOngoingTask(task)));
    updateTaskStats(activeTasks.concat(allVisibleTasks.filter(isUnplannedTask)));
    if (activeTasks.length) {
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>进行中的任务（可继续安排）</strong><span>${activeTasks.length} 项</span>`;
      el.taskList.appendChild(heading);
      activeTasks.forEach(task => el.taskList.appendChild(createTaskCard(task)));
    } else {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "当前没有进行中的任务<br>把任务拖入日程后，会在这里持续显示直到关闭";
      el.taskList.appendChild(empty);
    }
    return;
  }
  dates.forEach(key => {
    const tasks = tasksForDateScope(key).filter(task => matchesFilter(task, state.filter));
    if (state.taskView === "week") {
      const date = fromDateKey(key);
      const heading = document.createElement("div");
      heading.className = "task-group-heading";
      heading.innerHTML = `<strong>${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAY_NAMES[date.getDay()]}</strong><span>${tasks.length} 项</span>`;
      el.taskList.appendChild(heading);
    }
    orderedTasks(tasks).forEach(task => {
      el.taskList.appendChild(createTaskCard(task));
      rendered++;
    });
  });

  if (!rendered) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = state.filter === "planned" ? "当前范围还没有计划中的任务<br>只有截止时间、尚未排入日程的任务会显示在这里" :
      state.filter === "in_progress" ? "拖入具体日程后，任务会显示在这里" : "已完成和已关闭的任务会统一显示在这里";
    el.taskList.appendChild(empty);
  }
}

function orderedTasks(tasks) {
  const ids = new Set(tasks.map(task => task.id));
  const result = [];
  const visited = new Set();
  const byDue = (a, b) => `${a.dueDate || "9999-12-31"} ${a.dueTime || ""}`.localeCompare(`${b.dueDate || "9999-12-31"} ${b.dueTime || ""}`);
  const appendBranch = task => {
    if (!task || visited.has(task.id)) return;
    visited.add(task.id);
    result.push(task);
    tasks.filter(child => child.parentId === task.id).sort(byDue).forEach(appendBranch);
  };
  tasks.filter(task => !task.parentId || !ids.has(task.parentId)).sort(byDue).forEach(appendBranch);
  tasks.filter(task => !visited.has(task.id)).sort(byDue).forEach(appendBranch);
  return result;
}

function renderProjectTaskList(tasks) {
  el.taskTabs.classList.remove("hidden");
  const allProjects = getProjectSummaries(tasks);
  const projects = ProjectCollapsePolicy.filterProjectsForStatus(allProjects, state.filter);
  el.taskCount.textContent = projects.length;
  updateProjectStats(allProjects);
  const totalHours = projects.reduce((sum, project) => sum + project.totalHours, 0);
  const avgProgress = projects.length
    ? Math.round(projects.reduce((sum, project) => sum + ProjectSummaryPolicy.projectProgressPercent(project), 0) / projects.length)
    : 0;
  el.plannedHours.textContent = formatHours(totalHours);
  el.progressLabel.textContent = `${avgProgress}%`;
  el.progressBar.style.width = `${avgProgress}%`;
  if (!projects.length) {
    el.taskList.innerHTML = `<div class="empty-state">还没有项目<br>创建主计划或待办后，会在这里形成项目总览</div>`;
    return;
  }
  projectStatusGroups(projects).forEach(group => {
    if (!group.projects.length) return;
    const collapsed = state.projectCollapsedGroups.has(group.status);
    const heading = document.createElement("button");
    heading.className = `task-group-heading project-status-heading ${group.status}`;
    heading.type = "button";
    heading.innerHTML = `<strong><i>${collapsed ? "▸" : "▾"}</i>${group.label}</strong><span>${group.projects.length} 项</span>`;
    heading.addEventListener("click", () => toggleProjectGroup(group.status));
    el.taskList.appendChild(heading);
    if (collapsed) return;
    group.projects.forEach(project => el.taskList.appendChild(createProjectCard(project)));
  });
}

function updateProjectStats(projects) {
  const counts = projectStatusGroups(projects).reduce((result, group) => {
    result[group.status] = group.projects.length;
    return result;
  }, {});
  el.unplannedCount.textContent = counts.unplanned || 0;
  el.openCount.textContent = counts.planned || 0;
  el.doneCount.textContent = counts.in_progress || 0;
  el.closedCount.textContent = counts.ended || 0;
  el.allCount.textContent = projects.length;
}

function createProjectCard(project) {
  const card = document.createElement("article");
  card.className = `project-card project-card-compact ${project.status}`;
  card.dataset.taskId = project.parent.id;
  card.innerHTML = `
    <div>
      <strong><button class="task-check project-task-check" title="标记任务已关闭"></button>${escapeHtml(project.parent.title)}</strong>
    </div>
    <button class="task-menu" title="查看项目详情">•••</button>`;
  const openProject = () => openTaskDialog(project.parent);
  const check = card.querySelector(".project-task-check");
  check.classList.toggle("completed", ["done", "closed"].includes(project.parent.status));
  check.addEventListener("click", event => {
    event.stopPropagation();
    requestTaskCompletion(project.parent);
  });
  card.querySelector(".task-menu").addEventListener("click", event => {
    event.stopPropagation();
    clearListSelection();
    openProject();
  });
  bindListSelectableCard(card, "task", project.parent.id, {
    ignoreSelector: ".task-check, .task-menu, button",
    onActivate: () => {
      // Keep single-click as select-only for project cards; open on double-click / menu.
      selectListItem("task", project.parent.id);
    }
  });
  bindCardContextMenu(card, () => ({
    kind: "task",
    id: project.parent.id,
    open: openProject
  }));
  card.addEventListener("dblclick", openProject);
  return card;
}

function toggleProjectGroup(status) {
  if (state.projectCollapsedGroups.has(status)) state.projectCollapsedGroups.delete(status);
  else state.projectCollapsedGroups.add(status);
  renderTasks();
}

function toggleGanttGroup(status) {
  captureProjectGanttRowsScroll();
  if (state.ganttCollapsedGroups.has(status)) state.ganttCollapsedGroups.delete(status);
  else state.ganttCollapsedGroups.add(status);
  renderSchedule();
}

function projectStatusGroups(projects) {
  return [
    { status: "in_progress", label: "进行中的项目", projects: projects.filter(project => project.status === "in_progress") },
    { status: "planned", label: "计划中的项目", projects: projects.filter(project => project.status === "planned") },
    { status: "unplanned", label: "未计划项目", projects: projects.filter(project => project.status === "unplanned") },
    { status: "ended", label: "已关闭项目", projects: projects.filter(project => project.status === "ended") }
  ];
}

function projectStatusLabel(status) {
  return { unplanned: "未计划", planned: "计划中", in_progress: "进行中", tracking: "待跟踪", ended: "已关闭" }[status] || "计划中";
}

function taskParentIdForTree(task) {
  return String(task?.parentId || task?.parentTaskId || task?.parentTask || task?.parent || "").trim();
}

function getProjectSummaries(tasks = getAllTasks().map(({ task }) => task)) {
  const visible = RecurringPolicy.dedupeRecurringTasksForProject(
    uniqueTasks(tasks).filter(task => !isHiddenFutureRecurringInstance(task)),
    RecurringPolicy.currentMonthKey()
  );
  const visibleIds = new Set(visible.map(task => task.id));
  const taskById = new Map(visible.map(task => [task.id, task]));
  const visibleParentId = task => taskParentIdForTree(task);
  const hasVisibleParent = task => {
    let parentId = visibleParentId(task);
    const visited = new Set();
    while (parentId && !visited.has(parentId)) {
      if (visibleIds.has(parentId)) return true;
      visited.add(parentId);
      parentId = visibleParentId(taskById.get(parentId));
    }
    return false;
  };
  const roots = visible
    .filter(task => !hasVisibleParent(task))
    .sort((a, b) => `${a.dueDate || "9999-12-31"} ${a.dueTime || ""}`.localeCompare(`${b.dueDate || "9999-12-31"} ${b.dueTime || ""}`));
  return roots.map(root => {
    const descendants = getDescendantTasks(root.id).filter(task => visibleIds.has(task.id));
    const children = descendants.length ? descendants : [root];
    const descendantIds = new Set(descendants.map(task => task.id));
    const leafTasks = descendants.filter(task =>
      !descendants.some(candidate => candidate.parentId === task.id && descendantIds.has(candidate.id))
    );
    const summaryTasks = leafTasks.length ? leafTasks : [root];
    return ProjectSummaryPolicy.summarizeProject({
      parent: root,
      children,
      summaryTasks,
      getTaskDuration,
      getTaskScheduledHours
    });
  });
}

function getDescendantTasks(parentId, visited = new Set()) {
  if (!parentId || visited.has(parentId)) return [];
  visited.add(parentId);
  return getChildTasks(parentId).flatMap(child => [child, ...getDescendantTasks(child.id, visited)]);
}

let taskScheduleEntriesIndex = null;

function invalidateTaskScheduleEntriesIndex() {
  taskScheduleEntriesIndex = null;
  taskDurationCache = null;
  taskScheduledHoursCache = null;
  taskProgressNotesCache = null;
}

function buildTaskScheduleEntriesIndex() {
  const index = new Map();
  Object.entries(state.data).forEach(([dateKey, day]) => {
    (day.entries || []).forEach(entry => {
      const id = String(entry?.taskId || "").trim();
      if (!id) return;
      if (!index.has(id)) index.set(id, []);
      index.get(id).push({ dateKey, entry });
    });
  });
  index.forEach(list => {
    list.sort((a, b) => `${a.dateKey} ${a.entry.start}`.localeCompare(`${b.dateKey} ${b.entry.start}`));
  });
  return index;
}

function getTaskScheduleEntries(taskId) {
  const id = String(taskId || "").trim();
  if (!id) return [];
  if (!taskScheduleEntriesIndex) taskScheduleEntriesIndex = buildTaskScheduleEntriesIndex();
  return taskScheduleEntriesIndex.get(id) || [];
}

const GANTT_LABEL_WIDTH_DEFAULT = 240;
const GANTT_LABEL_WIDTH_MIN = 160;
const GANTT_LABEL_WIDTH_MAX = 520;
const GANTT_LABEL_WIDTH_KEY = "today-planner-gantt-label-width";
const GANTT_LABEL_WIDTH = GANTT_LABEL_WIDTH_DEFAULT;

function clampGanttLabelWidth(width) {
  const value = Number(width);
  if (!Number.isFinite(value)) return GANTT_LABEL_WIDTH_DEFAULT;
  return Math.min(GANTT_LABEL_WIDTH_MAX, Math.max(GANTT_LABEL_WIDTH_MIN, Math.round(value)));
}

function getGanttLabelWidth() {
  if (state.ganttLabelWidth == null) state.ganttLabelWidth = loadGanttLabelWidth();
  return state.ganttLabelWidth;
}

function loadGanttLabelWidth() {
  try {
    return clampGanttLabelWidth(localStorage.getItem(GANTT_LABEL_WIDTH_KEY));
  } catch {
    return GANTT_LABEL_WIDTH_DEFAULT;
  }
}

function saveGanttLabelWidth(width) {
  const next = clampGanttLabelWidth(width);
  state.ganttLabelWidth = next;
  try { localStorage.setItem(GANTT_LABEL_WIDTH_KEY, String(next)); } catch {}
  return next;
}

function clearGanttLabelResizeSession() {
  document.body.classList.remove("gantt-label-resizing");
  document.querySelectorAll(".project-gantt-resize-handle.is-dragging").forEach(node => {
    node.classList.remove("is-dragging");
  });
}

function bindGanttLabelResize(handle, splits = []) {
  if (!handle) return;
  const targets = (Array.isArray(splits) ? splits : [splits]).filter(Boolean);
  handle.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = getGanttLabelWidth();
    handle.classList.add("is-dragging");
    document.body.classList.add("gantt-label-resizing");
    try { handle.setPointerCapture(event.pointerId); } catch {}
    const applyWidth = width => {
      const next = `${width}px`;
      targets.forEach(split => split.style.setProperty("--gantt-label-width", next));
    };
    const onMove = moveEvent => {
      const next = clampGanttLabelWidth(startWidth + (moveEvent.clientX - startX));
      state.ganttLabelWidth = next;
      applyWidth(next);
    };
    const finish = () => {
      clearGanttLabelResizeSession();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", finish);
      document.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", finish);
      saveGanttLabelWidth(state.ganttLabelWidth);
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", finish);
    document.addEventListener("pointercancel", finish);
    window.addEventListener("blur", finish);
  });
}

const TASK_PANEL_WIDTH_DEFAULT = 280;
const TASK_PANEL_WIDTH_MIN = 200;
const TASK_PANEL_WIDTH_MAX = 480;
const TASK_PANEL_WIDTH_KEY = "today-planner-task-panel-width";
/**
 * Dual「待办清单 / 会议清单」only after the row can hold full labels beside quick-add.
 * Focus shell (~280–300) also paints an inline count; the old 268px floor hard-clipped
 * 「会议清单」mid-glyph and crushed the add field. Keep a floor above the focus shell
 * and verify with a fit check (titles or a too-narrow actions slot).
 */
const LIST_KIND_DROPDOWN_MAX_WIDTH = 320;
/** Minimum heading actions width before dual titles must yield to the dropdown. */
const LIST_KIND_ACTIONS_MIN_WIDTH = 56;
/** Width where title/add chrome reach their comfortable full size. */
const TASK_PANEL_SCALE_FULL_WIDTH = 420;

function clampTaskPanelWidth(width) {
  const value = Number(width);
  if (!Number.isFinite(value)) return TASK_PANEL_WIDTH_DEFAULT;
  return Math.min(TASK_PANEL_WIDTH_MAX, Math.max(TASK_PANEL_WIDTH_MIN, Math.round(value)));
}

function loadTaskPanelWidth() {
  try {
    return clampTaskPanelWidth(localStorage.getItem(TASK_PANEL_WIDTH_KEY));
  } catch {
    return TASK_PANEL_WIDTH_DEFAULT;
  }
}

function saveTaskPanelWidth(width) {
  const next = clampTaskPanelWidth(width);
  state.taskPanelWidth = next;
  try { localStorage.setItem(TASK_PANEL_WIDTH_KEY, String(next)); } catch {}
  return next;
}

function applyTaskPanelWidth(width) {
  const next = clampTaskPanelWidth(width);
  state.taskPanelWidth = next;
  document.documentElement.style.setProperty("--task-panel-width", `${next}px`);
  syncTaskPanelDensity();
  return next;
}

function taskPanelScaleProgress(width) {
  const span = Math.max(1, TASK_PANEL_SCALE_FULL_WIDTH - TASK_PANEL_WIDTH_MIN);
  return Math.min(1, Math.max(0, (width - TASK_PANEL_WIDTH_MIN) / span));
}

function applyListKindChromeMode(useKindSelect) {
  if (el.taskViewTitle) el.taskViewTitle.hidden = useKindSelect;
  if (el.listKindMenu) {
    el.listKindMenu.hidden = !useKindSelect;
    if (!useKindSelect) closeListKindMenu();
  }
  el.taskPanel?.classList.toggle("density-sm", useKindSelect);
}

function listKindDualTitlesOverflow() {
  const switchEl = el.taskViewTitle;
  if (!switchEl || switchEl.hidden) return false;
  const lead = switchEl.closest(".panel-heading-lead") || switchEl.parentElement;
  if (switchEl.scrollWidth > switchEl.clientWidth + 1) return true;
  if (lead && lead.scrollWidth > lead.clientWidth + 1) return true;
  const actions = lead?.parentElement?.querySelector(".panel-heading-actions");
  if (actions && actions.clientWidth + 0.5 < LIST_KIND_ACTIONS_MIN_WIDTH) return true;
  return false;
}

function syncTaskPanelDensity() {
  const panel = el.taskPanel;
  if (!panel) return;
  const width = panel.clientWidth || state.taskPanelWidth || TASK_PANEL_WIDTH_DEFAULT;
  const t = taskPanelScaleProgress(width);
  // Narrow baseline matches the best-looking min column; widen in step with 新增事项.
  const titleSize = Math.round((14 + t * 6) * 10) / 10; // 14 → 20
  const addFont = Math.round((12 + t * 2.5) * 10) / 10; // 12 → 14.5
  const sideActionRem = (4.35 + t * 1.15).toFixed(2); // ~4.35 → 5.5
  const toolbarH = Math.round(28 + t * 4); // 28 → 32
  const quickBtn = Math.round(26 + t * 4); // 26 → 30
  panel.style.setProperty("--task-title-size", `${titleSize}px`);
  panel.style.setProperty("--task-add-font-size", `${addFont}px`);
  panel.style.setProperty("--task-side-action-w", `${sideActionRem}rem`);
  panel.style.setProperty("--task-toolbar-h", `${toolbarH}px`);
  panel.style.setProperty("--quick-add-size", `${quickBtn}px`);
  panel.classList.toggle("density-md", width < 360);
  panel.classList.toggle("density-xs", width < 230);
  // Prefer dual titles when there is room; fall back to dropdown if the row still clips
  // (shell-focus inline count, larger badge numbers, scaled type).
  let useKindSelect = width < LIST_KIND_DROPDOWN_MAX_WIDTH;
  applyListKindChromeMode(useKindSelect);
  if (!useKindSelect && listKindDualTitlesOverflow()) {
    useKindSelect = true;
    applyListKindChromeMode(true);
  }
  if (el.listKindTodo) el.listKindTodo.textContent = "待办清单";
  if (el.listKindMeeting) el.listKindMeeting.textContent = "会议清单";
  syncListKindMenu();
  if (el.continueYesterdayButton) {
    const label = el.continueYesterdayButton.querySelector(".task-side-label");
    if (label) label.textContent = width < 230 ? "昨天" : "继续昨天";
  }
  syncQuickAddChrome(width);
}

function syncQuickAddChrome(width = el.taskPanel?.clientWidth || state.taskPanelWidth || TASK_PANEL_WIDTH_DEFAULT) {
  // Add / search / continue-yesterday stay the same in todo and meeting lists.
  if (el.quickTaskInput && document.activeElement !== el.quickTaskInput) {
    el.quickTaskInput.placeholder = width < 320 ? "新建…" : "输入标题，回车新建";
    el.quickTaskInput.setAttribute("aria-label", "输入待办标题后回车快速新建，稍后可补充信息");
  }
  if (el.taskAddTrigger) {
    el.taskAddTrigger.title = "打开完整新建表单";
    el.taskAddTrigger.setAttribute("aria-label", "打开完整新建表单");
  }
  if (el.taskListSearch && !(el.taskListSearch.value || "").trim()) {
    el.taskListSearch.placeholder = width < 230 ? "搜索.../@" : "搜索.../@人员";
    el.taskListSearch.setAttribute("aria-label", "搜索全部待办与会议，或 @人员（责任人/参会人）");
  }
}

function bindWorkspaceSplitResize() {
  const handle = el.workspaceSplitHandle;
  if (!handle || handle.dataset.bound === "1") return;
  handle.dataset.bound = "1";
  handle.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    if (document.body.classList.contains("shell-focus")) return;
    if (document.body.classList.contains("project-mode")) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = state.taskPanelWidth ?? loadTaskPanelWidth();
    handle.classList.add("is-dragging");
    document.body.classList.add("workspace-split-resizing");
    handle.setPointerCapture(event.pointerId);
    const onMove = moveEvent => {
      applyTaskPanelWidth(startWidth + (moveEvent.clientX - startX));
      adaptTaskTabsOverflow();
    };
    const onUp = upEvent => {
      handle.classList.remove("is-dragging");
      document.body.classList.remove("workspace-split-resizing");
      try { handle.releasePointerCapture(upEvent.pointerId); } catch {}
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      saveTaskPanelWidth(state.taskPanelWidth);
      requestAnimationFrame(() => adaptTaskTabsOverflow());
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  });
}

function projectTimelineBuckets(projects, scale = "day", meetings = []) {
  if (!state.projectWindowStart || !state.projectWindowEnd) resetProjectGanttWindow(scale);
  return buildGanttTimelineBuckets(state.projectWindowStart, state.projectWindowEnd, scale);
}

function buildGanttTimelineBuckets(startKey, endKey, scale = "day") {
  if (scale === "year") return buildMonthTimelineBuckets(startKey, endKey);
  if (scale === "quarter") return buildWeekTimelineBuckets(startKey, endKey);
  return buildDayTimelineBuckets(startKey, endKey, scale);
}

function buildWeekTimelineBuckets(startKey, endKey) {
  const buckets = [];
  let cursor = fromDateKey(startKey);
  const end = fromDateKey(endKey);
  if (!cursor || !end || Number.isNaN(+cursor) || Number.isNaN(+end)) return buckets;
  cursor = getMonday(cursor);
  while (cursor <= end) {
    const weekEnd = addDays(cursor, 6);
    const startDay = cursor.getDate();
    const endDay = weekEnd.getDate();
    buckets.push({
      key: toDateKey(cursor),
      label: `${startDay}日-${endDay}日`,
      dayCount: 7,
      dateKey: toDateKey(cursor),
      endDateKey: toDateKey(weekEnd)
    });
    cursor = addDays(cursor, 7);
    if (buckets.length > 24) break;
  }
  return buckets;
}

function buildMonthTimelineBuckets(startKey, endKey) {
  const buckets = [];
  let cursor = String(startKey || "").slice(0, 7);
  const end = String(endKey || "").slice(0, 7);
  if (!cursor || !end) return buckets;
  while (cursor <= end) {
    const [, month] = cursor.split("-").map(Number);
    buckets.push({
      key: cursor,
      label: `${month}月`,
      dayCount: ProjectViewPolicy.daysInMonthKey?.(cursor) || 30
    });
    cursor = ProjectViewPolicy.shiftMonthKey(cursor, 1);
    if (buckets.length > 36) break;
  }
  return buckets;
}

function buildDayTimelineBuckets(startKey, endKey, scale = "day") {
  const buckets = [];
  const weekdayShort = ["日", "一", "二", "三", "四", "五", "六"];
  for (let cursor = fromDateKey(startKey); cursor <= fromDateKey(endKey); cursor = addDays(cursor, 1)) {
    const key = toDateKey(cursor);
    const monthDay = `${cursor.getMonth() + 1}/${cursor.getDate()}`;
    const label = scale === "day"
      ? monthDay
      : `${cursor.getDate()} ${weekdayShort[cursor.getDay()]}`;
    buckets.push({ key, label, dayCount: 1, dateKey: key });
  }
  return buckets;
}

function resetProjectGanttWindow(scale = state.projectScale) {
  const centerDateKey = state.projectAnchorDate || toDateKey(new Date());
  const viewportWidth = getGanttChartViewportWidth();
  const visibleDayCount = typeof ProjectViewPolicy.visibleDayCountForViewport === "function"
    ? ProjectViewPolicy.visibleDayCountForViewport(viewportWidth, ProjectViewPolicy.GANTT_MIN_DAY_PX)
    : 31;
  const window = ProjectViewPolicy.initialGanttWindow({
    scale,
    centerDateKey,
    visibleDayCount,
    addDays,
    getMonday,
    fromDateKey,
    toDateKey
  });
  state.projectWindowStart = window.startKey;
  state.projectWindowEnd = window.endKey;
  state.projectGanttLastExtend = null;
}

function getProjectGanttScroller() {
  return el.projectGanttScroll || el.timelineWrap;
}

function handleProjectGanttScroll() {
  const scroller = getProjectGanttScroller();
  clearTimeout(projectGanttScrollTimer);
  scroller.classList.add("is-scrolling");
  projectGanttScrollTimer = setTimeout(() => scroller.classList.remove("is-scrolling"), 700);
  maybeExtendProjectGanttWindow();
  state.projectScrollLeft = scroller.scrollLeft;
  syncProjectGanttChartOffset(scroller.scrollLeft);
}

function getProjectGanttRowsWrap() {
  return el.timeline?.querySelector?.(".project-gantt-rows-wrap") || null;
}

function captureProjectGanttRowsScroll() {
  const rowsWrap = getProjectGanttRowsWrap();
  if (rowsWrap) state.projectRowsScrollTop = rowsWrap.scrollTop;
  return state.projectRowsScrollTop || 0;
}

function restoreProjectGanttRowsScroll(scrollTop = state.projectRowsScrollTop) {
  const top = Math.max(0, Number(scrollTop) || 0);
  state.projectRowsScrollTop = top;
  const apply = () => {
    const rowsWrap = getProjectGanttRowsWrap();
    if (rowsWrap) rowsWrap.scrollTop = top;
  };
  apply();
  requestAnimationFrame(apply);
}

function maybeExtendProjectGanttWindow() {
  // Fixed-size windows use axis arrows instead of infinite edge extend.
}

function shiftProjectGanttWindow(direction = "future") {
  if (state.taskView !== "project") return;
  if (!state.projectWindowStart || !state.projectWindowEnd) resetProjectGanttWindow(state.projectScale);
  const savedRowsTop = captureProjectGanttRowsScroll();
  const viewportWidth = getGanttChartViewportWidth();
  const visibleDayCount = typeof ProjectViewPolicy.visibleDayCountForViewport === "function"
    ? ProjectViewPolicy.visibleDayCountForViewport(viewportWidth, ProjectViewPolicy.GANTT_MIN_DAY_PX)
    : 31;
  const shifted = ProjectViewPolicy.shiftGanttWindow({
    scale: state.projectScale,
    startKey: state.projectWindowStart,
    endKey: state.projectWindowEnd,
    direction,
    visibleDayCount,
    addDays,
    fromDateKey,
    toDateKey,
    getMonday
  });
  state.projectWindowStart = shifted.startKey;
  state.projectWindowEnd = shifted.endKey;
  if (state.projectScale === "year") {
    state.projectAnchorDate = `${shifted.startKey}-01`;
  } else if (state.projectScale === "month") {
    // Anchor mid-month so the full calendar month window stays stable.
    const mid = addDays(fromDateKey(shifted.startKey), 14);
    state.projectAnchorDate = toDateKey(mid);
  } else {
    state.projectAnchorDate = shifted.startKey;
  }
  state.projectViewNeedsAnchor = false;
  state.projectScrollLeft = 0;
  renderSchedule();
  restoreProjectGanttRowsScroll(savedRowsTop);
}

function getGanttChartViewportWidth() {
  const labelWidth = getGanttLabelWidth();
  const shellWidth = el.timelineWrap?.clientWidth || el.timeline?.clientWidth || 720;
  return Math.max(240, shellWidth - labelWidth - 20);
}

function taskTimelineDateKeys(task) {
  return [
    task.dueDate,
    task.startedAt ? toDateKey(new Date(task.startedAt)) : "",
    task.startOverrideAt ? toDateKey(new Date(task.startOverrideAt)) : "",
    task.completedAt ? toDateKey(new Date(task.completedAt)) : "",
    ...getTaskScheduleEntries(task.id).map(item => item.dateKey)
  ].filter(Boolean);
}

function projectBucketKey(dateKey, scale = "day") {
  if (!dateKey) return "";
  if (typeof ProjectViewPolicy?.currentBucketKey === "function") {
    return ProjectViewPolicy.currentBucketKey(dateKey, scale, { getMonday, fromDateKey, toDateKey });
  }
  if (scale === "year") return dateKey.slice(0, 7);
  return dateKey;
}

function taskTimelineSpan(task, buckets, scale = "day") {
  const points = taskTimelineDateKeys(task);
  const first = points.length ? points.sort()[0] : buckets[0]?.key;
  const last = task.completedAt ? toDateKey(new Date(task.completedAt)) : (task.dueDate || points.sort().at(-1) || first);
  const span = ProjectViewPolicy.progressSpan?.({
    startDateKey: first,
    endDateKey: last,
    isEnded: true,
    progress: 100,
    buckets,
    projectBucketKey: dateKey => projectBucketKey(dateKey, scale),
    scale,
    getMonday,
    fromDateKey
  });
  return {
    left: (span?.leftRatio || 0) * 100,
    width: Math.max((span?.widthRatio || 1) * 100, 4)
  };
}

function getReminderPolicyDeps() {
  return {
    isEndedStatus: status => TaskStatusPolicy.isEndedStatus(status),
    isAttentionOnlyFn: task => TaskStatusPolicy.isAttentionOnly(task)
  };
}

function isSessionAdjustedReminder(task) {
  if (!task?.id || !state.attentionAlarmDueBaseline) return false;
  if (!Object.prototype.hasOwnProperty.call(state.attentionAlarmDueBaseline, task.id)) return false;
  const baseline = String(state.attentionAlarmDueBaseline[task.id] || "").slice(0, 10);
  const due = String(task.dueDate || "").slice(0, 10);
  return baseline !== due;
}

function resolveReminderMark(task, { reminderTier = "", todayKey = toDateKey(new Date()) } = {}) {
  const settings = getReminderSettings();
  const deps = getReminderPolicyDeps();
  const due = String(task.dueDate || "").slice(0, 10);
  const daysUntil = due && typeof TaskReminderPolicy?.dayDiff === "function"
    ? TaskReminderPolicy.dayDiff(todayKey, due)
    : NaN;
  let tier = reminderTier && reminderTier !== "exit" ? reminderTier : "";
  if (!tier) {
    if (!TaskStatusPolicy.isAttentionOnly?.(task)) return null;
    if (typeof TaskReminderPolicy?.classifyDueReminder === "function") {
      tier = TaskReminderPolicy.classifyDueReminder(task, todayKey, settings, deps) || "";
    } else if (TaskStatusPolicy.isAttentionAlarmDue?.(task, todayKey, settings)) {
      tier = due && due < todayKey ? "overdue" : "due_today";
    }
  }
  if (!tier || tier === "adjusted") return null;
  const sessionAdjusted = isSessionAdjustedReminder(task);
  const baseTitle = typeof TaskReminderPolicy?.tierLabel === "function"
    ? TaskReminderPolicy.tierLabel(tier, daysUntil)
    : (tier === "overdue" ? "已逾期" : tier === "due_today" ? "今天到期" : "即将到期");
  const title = sessionAdjusted
    ? `本轮已调整（${baseTitle || "仍在提醒范围"}）`
    : (baseTitle || "目标完成提醒");
  return { tier, title, daysUntil, sessionAdjusted };
}

function createTaskCard(task, { reminderTier = "" } = {}) {
  const incomplete = isSetupIncompleteTask(task);
  const visualStatus = isUnplannedTask(task) ? "unplanned" : task.status;
  const priority = task.priority || "general_daily";
  const statusBadge = incomplete ? null : TaskStatusPolicy.listSideBadge(task);
  const showPriority = !statusBadge && !incomplete && priority !== "general_daily";
  const sideBadge = statusBadge
    || (showPriority
      ? { className: `priority-mark ${priority}`, text: priorityShortLabel(priority), title: priorityLabel(priority) }
      : null);
  // Badge already shows 跟踪 — don't repeat 「· 跟踪」 in the name.
  const displayTitle = TaskStatusPolicy.listDisplayTitle?.(task) || String(task.title || "").trim();
  const reminderMark = !incomplete ? resolveReminderMark(task, { reminderTier }) : null;
  const alarmTitle = reminderMark?.title || "";
  const card = document.createElement("article");
  const reminderClass = reminderMark
    ? ` attention-alarm-due reminder-${reminderMark.tier}${reminderMark.sessionAdjusted ? " reminder-adjusted" : ""}`
    : "";
  card.className = `task-card ${visualStatus}${incomplete ? " setup-incomplete" : ""}${reminderClass}`;
  if (state.highlightTaskId && state.highlightTaskId === task.id) card.classList.add("is-just-linked");
  card.dataset.taskId = task.id;
  // Incomplete tasks stay drag-capable only so dragstart can toast + open the form.
  // Gate drag behind left-button press so right-click contextmenu is not swallowed.
  const canDragCard = () => incomplete || (
    visualStatus === "unplanned"
    || TaskStatusPolicy.isSchedulableStatus(task.status)
    || TaskStatusPolicy.isAttentionOnly?.(task)
  );
  if (incomplete) card.title = `${displayTitle}（待完善：请先补充信息，完善前不能投入日程）`;
  else if (reminderMark) card.title = `${displayTitle}（${alarmTitle}）`;
  else if (TaskStatusPolicy.isAttentionOnly?.(task)) card.title = `${displayTitle}（已标记待跟踪，到期当天会红色感叹号提醒）`;
  else card.title = displayTitle;
  if (sideBadge) card.classList.add("has-priority");
  const alarmMark = reminderMark
    ? (reminderMark.sessionAdjusted
      ? `<span class="task-attention-alarm reminder-adjusted" title="${escapeHtml(alarmTitle)}" aria-label="${escapeHtml(alarmTitle)}"><span class="task-attention-restore" aria-hidden="true">↻</span></span>`
      : `<span class="task-attention-alarm reminder-${escapeHtml(reminderMark.tier)}" title="${escapeHtml(alarmTitle)}" aria-label="${escapeHtml(alarmTitle)}"><span class="task-attention-alarm-mark" aria-hidden="true">!</span></span>`)
    : "";
  card.innerHTML = incomplete
    ? `<button class="task-setup-warning" type="button" title="待完善信息，点击补充" aria-label="待完善信息">
        <span class="task-setup-warning-mark" aria-hidden="true">!</span>
      </button>
      <div class="task-body">
        <strong>${escapeHtml(displayTitle)}</strong>
      </div>`
    : `<button class="task-check" type="button" title="标记完成" aria-label="标记完成"></button>
      <div class="task-body">
        <strong>${escapeHtml(displayTitle)}</strong>
        ${alarmMark}
      </div>
      ${sideBadge ? `<span class="${sideBadge.className}" title="${escapeHtml(sideBadge.title)}">${escapeHtml(sideBadge.text)}</span>` : ""}`;

  const openTask = () => openTaskDialog(task, incomplete ? { mode: "setupIncomplete" } : {});
  if (incomplete) {
    card.querySelector(".task-setup-warning")?.addEventListener("click", event => {
      event.stopPropagation();
      openTask();
    });
  } else {
    card.querySelector(".task-check")?.addEventListener("click", event => {
      event.stopPropagation();
      requestTaskCompletion(task);
    });
  }
  bindListSelectableCard(card, "task", task.id, { onActivate: openTask });
  bindLeftButtonDragGate(card, {
    canDrag: canDragCard,
    ignoreSelector: ".task-check, .task-setup-warning, .task-menu, button, a, input, select, textarea"
  });
  bindCardContextMenu(card, () => ({
    kind: "task",
    id: task.id,
    task,
    open: openTask
  }));
  card.addEventListener("dragstart", event => {
    if (isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
    if (incomplete) {
      event.preventDefault();
      ensureTaskReadyForSchedule(task);
      return;
    }
    card.classList.add("dragging");
    event.dataTransfer.setData("text/task-id", task.id);
    event.dataTransfer.effectAllowed = "copy";
  });
  card.addEventListener("dragend", () => card.classList.remove("dragging"));
  return card;
}

function createLinkedWorkCard(item) {
  const card = document.createElement("article");
  card.className = "task-card in_progress linked-work-card";
  card.dataset.entryId = item.entryId;
  card.title = `${item.title} · 所属计划：${item.parentTitle || ""}`;
  card.innerHTML = `
    <button class="task-check" type="button" title="标记此投入事项完成" aria-label="标记完成"></button>
    <div class="task-body">
      <strong>${escapeHtml(item.title)}</strong>
    </div>`;
  card.querySelector(".task-check").addEventListener("click", event => {
    event.stopPropagation();
    const task = materializeLinkedWorkLeaf(item);
    if (task) requestTaskCompletion(task);
  });
  const openConcreteTask = event => {
    event?.stopPropagation();
    const task = materializeLinkedWorkLeaf(item);
    if (task) {
      saveData();
      render();
      openTaskDialog(task);
    }
  };
  bindListSelectableCard(card, "entry", item.entryId, { onActivate: openConcreteTask });
  bindLeftButtonDragGate(card, {
    ignoreSelector: ".task-check, button, a, input, select, textarea"
  });
  bindCardContextMenu(card, () => ({
    kind: "entry",
    id: item.entryId,
    open: () => openConcreteTask()
  }));
  card.addEventListener("dragstart", event => {
    if (isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
    card.classList.add("dragging");
    event.dataTransfer.setData("text/entry-id", item.entryId);
    event.dataTransfer.effectAllowed = "copy";
  });
  card.addEventListener("dragend", () => {
    card.classList.remove("dragging");
    clearDragHighlights();
  });
  return card;
}

function materializeLinkedWorkLeaf(item) {
  const tasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  let leaf = tasks.find(task =>
    task.parentId === item.taskId &&
    TodoListPolicy.normalizeTitle(task.title) === TodoListPolicy.normalizeTitle(item.title) &&
    isTodoListTask(task)
  );
  if (!leaf) {
    leaf = createTaskFromEntryPayload({
      title: item.title,
      end: 18
    }, item.dateKey, "由历史父级投入转换为可独立管理的具体待办。");
    leaf.parentId = item.taskId;
  }
  Object.values(state.data).forEach(day => {
    (day.entries || []).forEach(entry => {
      if (entry.taskId === item.taskId &&
          entry.entryType === "task_work" &&
          TodoListPolicy.normalizeTitle(entry.title) === TodoListPolicy.normalizeTitle(item.title)) {
        entry.taskId = leaf.id;
      }
    });
  });
  refreshTaskStatusForId(leaf.id);
  saveData();
  return leaf;
}

function updateTaskStats(tasks, memoTasks = [], meetingItems = []) {
  tasks = uniqueTasks(tasks).filter(isWorkLeafTask);
  const memos = uniqueTasks(memoTasks).filter(belongsInMemoList);
  const meetings = Array.isArray(meetingItems) ? meetingItems : [];
  const groups = {
    unplanned: tasks.filter(isUnplannedTask),
    planned: tasks.filter(task =>
      task.status === "planned" && !isUnplannedTask(task) && !isContainerOnlyTask(task)),
    inProgress: tasks.filter(task =>
      (task.status === "in_progress" || isOngoingTask(task)) && !belongsInMemoList(task)),
    ended: tasks.filter(task => task.status === "done" || task.status === "closed"),
    memo: memos,
    meeting: meetings
  };
  el.unplannedCount.textContent = groups.unplanned.length;
  el.openCount.textContent = groups.planned.length;
  el.doneCount.textContent = groups.inProgress.length;
  el.closedCount.textContent = groups.ended.length;
  if (el.memoCount) el.memoCount.textContent = groups.memo.length;
  if (el.meetingCount) el.meetingCount.textContent = groups.meeting.length;
  el.allCount.textContent = tasks.length;
  el.taskCount.textContent = tasks.length;
  // 当天计划 = 上午+下午工作时段合计（不含午休）；完成进度 = 当日已投入 / 工作日时长。
  const workDayHours = Math.max(0.5, Number(state.workdayHours) || getConfiguredWorkdayHours());
  const invested = taskDatesForView().reduce((sum, key) => {
    const day = getDay(key);
    return sum + (day.entries || []).reduce((sub, entry) => sub + getEntryInvestedHours(key, entry), 0);
  }, 0);
  const progress = Math.max(0, Math.min(100, Math.round(invested / workDayHours * 100)));
  el.progressLabel.textContent = `${progress}%`;
  el.progressBar.style.width = `${progress}%`;
  el.plannedHours.textContent = formatHours(workDayHours);
}

function tasksInMonth(date) {
  return uniqueTasks(datesInMonth(date).flatMap(key => tasksForDateScope(key)))
    .filter(task => !isHiddenFutureRecurringInstance(task));
}

function datesInMonth(date) {
  const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  return Object.keys(state.data)
    .filter(key => key.startsWith(prefix))
    .concat(Array.from({ length: new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate() }, (_, i) =>
      `${prefix}-${String(i + 1).padStart(2, "0")}`
    ))
    .filter((key, index, arr) => arr.indexOf(key) === index)
    .sort();
}

function taskHasInvestOnDate(taskId, dateKey) {
  if (!taskId || !dateKey) return false;
  return (getDay(dateKey).entries || []).some(entry => entry.taskId === taskId);
}

function dueDateTimeToIso(task) {
  if (!task?.dueDate) return "";
  const time = String(task.dueTime || defaultWorkEndTime() || "18:00").trim();
  const parts = parseFlexibleDateTime(`${task.dueDate} ${time}`);
  if (!parts?.dateKey) return "";
  const merged = `${parts.dateKey} ${parts.time || time}`;
  return fromLocalDateTimeInput(merged);
}

/** 末次已开始（实际投入）结束时刻；未开始的未来排期不计，进行中时段封顶到 now。 */
function lastTaskScheduleEndIso(taskId, now = new Date()) {
  let best = "";
  const nowIso = now instanceof Date ? now.toISOString() : new Date().toISOString();
  getTaskScheduleEntries(taskId).forEach(({ dateKey, entry }) => {
    const startAt = scheduledDateTime(dateKey, entry.start);
    if (!(startAt instanceof Date) || Number.isNaN(startAt.getTime()) || startAt > now) return;
    const end = Number(entry.end);
    const start = Number(entry.start);
    const hour = Number.isFinite(end) ? end : start;
    if (!Number.isFinite(hour)) return;
    let iso = scheduledDateTimeIso(dateKey, hour);
    if (iso > nowIso) iso = nowIso;
    if (!best || iso > best) best = iso;
  });
  return best;
}

function suggestTaskCloseCompletedAtInput(task, now = new Date()) {
  if (!task) return "";
  const schedule = task.id ? getTaskScheduleInfo(task.id, now) : null;
  const startedAtIso = typeof TaskActualStartPolicy?.resolveActualStartIso === "function"
    ? TaskActualStartPolicy.resolveActualStartIso(task, { firstInvestIso: schedule?.firstStartIso || "" })
    : (task.startOverrideAt || task.startedAt || schedule?.firstStartIso || "");
  const iso = typeof ScheduleDayPolicy?.pickDefaultCompletionIso === "function"
    ? ScheduleDayPolicy.pickDefaultCompletionIso(task, {
      lastInvestEndIso: lastTaskScheduleEndIso(task.id, now),
      startedAtIso,
      dueDateTimeIso: dueDateTimeToIso,
      createdAtIso: task.createdAtIso || "",
      nowIso: now.toISOString()
    })
    : "";
  return iso ? toLocalDateTimeInput(iso) : "";
}

function taskTimelineValidationContext(task, { completedAtIso = "", rawInput = "" } = {}) {
  if (!task) return { ok: false, message: "任务不存在" };
  const startedAt = task.startOverrideAt || task.startedAt || getTaskScheduleInfo(task.id)?.firstStartIso || "";
  return typeof ScheduleDayPolicy?.validateCompletionTimeline === "function"
    ? ScheduleDayPolicy.validateCompletionTimeline({
      completedAtIso,
      rawInput,
      startedAtIso: startedAt,
      dueAtIso: dueDateTimeToIso(task),
      lastInvestEndIso: lastTaskScheduleEndIso(task.id),
      createdAtIso: task.createdAtIso || task.createdAt || "",
      nowIso: new Date().toISOString()
    })
    : { ok: Boolean(completedAtIso), message: completedAtIso ? "" : "请填写实际完成时间" };
}

function promptCompletionTimelineConfirm(timeline, { title = "完成时间确认", confirmLabel = "仍要保存", onProceed }) {
  const message = String(timeline?.confirm || "").trim();
  if (!message) {
    onProceed();
    return;
  }
  void appConfirm({ title, message, confirmLabel }).then(ok => {
    if (ok) onProceed();
  });
}

function fillTaskCloseHistoryPreview(task) {
  const preview = typeof TaskWorkPolicy?.recentProgressPreview === "function"
    ? TaskWorkPolicy.recentProgressPreview(plainTextFromDeliveryNote(task?.deliveryNote || ""), 3)
    : [];
  if (!el.taskCloseHistory) return;
  if (preview.length) {
    el.taskCloseHistory.hidden = false;
    el.taskCloseHistory.innerHTML = `<span>最近进度</span><pre>${escapeHtml(preview.join("\n"))}</pre>`;
  } else {
    el.taskCloseHistory.hidden = true;
    el.taskCloseHistory.innerHTML = "";
  }
}

function reopenCloseConfirmWithTimeError(task, message, completionNote = "", resumeAfterClose = false) {
  showToast(message, 3600);
  pendingCloseTaskId = task?.id || "";
  if (resumeAfterClose && task?.id) parentReviewResumeTaskId = task.id;
  if (el.taskCloseCompletionNote) el.taskCloseCompletionNote.value = String(completionNote || "");
  fillTaskCloseHistoryPreview(task);
  if (el.taskCloseCompletedAt) {
    el.taskCloseCompletedAt.classList.add("field-error");
    el.taskCloseCompletedAt.focus();
  }
  el.taskCloseConfirmDialog?.showModal();
}

function tasksForDateScope(dateKey) {
  const seen = new Set();
  const tasks = [];
  const push = task => {
    if (!task || isHiddenFutureRecurringInstance(task)) return;
    if (seen.has(task.id)) return;
    seen.add(task.id);
    tasks.push(task);
  };
  getAllTasks().forEach(({ task, dateKey: storageKey }) => {
    const visible = typeof ScheduleDayPolicy?.taskVisibleInDateScope === "function"
      ? ScheduleDayPolicy.taskVisibleInDateScope({
        task,
        dateKey,
        storageKey,
        hasInvestOnDate: taskHasInvestOnDate(task.id, dateKey),
        startedOnDate: isTaskStartedOnDate(task, dateKey),
        completedOnDate: ScheduleDayPolicy.completedDateKey(task, toDateKey) === dateKey,
        dueOnDate: task.dueDate === dateKey,
        isEndedStatus: status => TaskStatusPolicy.isEndedStatus(status),
        isHiddenFuture: isHiddenFutureRecurringInstance
      })
      : false;
    if (visible) push(task);
  });
  return RecurringPolicy.dedupeRecurringTasksForDisplay(uniqueTasks(tasks));
}

function isTaskStartedOnDate(task, dateKey) {
  if (!task) return false;
  const startIso = task.startOverrideAt || task.startedAt;
  if (!startIso) return false;
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return false;
  return toDateKey(start) === dateKey;
}

function uniqueTasks(tasks) {
  return [...new Map(tasks.filter(Boolean).map(task => [task.id, task])).values()];
}

function isHiddenFutureRecurringInstance(task) {
  if (!task?.recurrenceGroupId || task.recurrence?.frequency !== "monthly") return false;
  const currentMonth = RecurringPolicy.currentMonthKey();
  const taskMonth = task.dueDate?.slice(0, 7);
  if (!taskMonth || taskMonth === currentMonth) return false;
  if (["done", "closed", "in_progress"].includes(task.status)) return false;
  return RecurringPolicy.isFutureRecurringInstance(taskMonth, currentMonth);
}

let recurringCatalogKeepIdsCache = null;
function getRecurringCatalogKeepIds() {
  if (recurringCatalogKeepIdsCache) return recurringCatalogKeepIdsCache;
  const tasks = getAllTasks().map(({ task }) => task);
  recurringCatalogKeepIdsCache = RecurringPolicy.canonicalRecurringKeepIds(
    tasks,
    RecurringPolicy.currentMonthKey()
  ).keepIds;
  return recurringCatalogKeepIdsCache;
}

function invalidateRecurringCatalogCache() {
  recurringCatalogKeepIdsCache = null;
}

function isHiddenRecurringCatalogInstance(task, options = {}) {
  if (!RecurringPolicy.isMonthlyRecurringTask?.(task) && !(task?.recurrence?.frequency === "monthly" && task.dueDate)) {
    return false;
  }
  if (options.keepCurrentLinked && options.selectedId && task.id === options.selectedId) return false;
  // Day/month cells still need future-only hiding; catalog/pickers collapse to one logical task.
  if (isHiddenFutureRecurringInstance(task)) return true;
  return RecurringPolicy.isNonCanonicalRecurringInstance(task, getRecurringCatalogKeepIds());
}

function renderMonthCalendar() {
  const selected = fromDateKey(state.selectedDate);
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  const calendar = document.createElement("div");
  calendar.className = "month-calendar";
  ["日", "一", "二", "三", "四", "五", "六"].forEach(name => {
    const head = document.createElement("div");
    head.className = "month-weekday";
    head.textContent = name;
    calendar.appendChild(head);
  });
  for (let i = 0; i < 42; i++) {
    const date = addDays(start, i);
    const key = toDateKey(date);
    const tasks = (state.data[key]?.tasks || []).filter(task => !isHiddenFutureRecurringInstance(task));
    const cell = document.createElement("div");
    cell.className = "month-cell";
    if (date.getMonth() !== selected.getMonth()) cell.classList.add("outside");
    if (key === state.selectedDate) cell.classList.add("selected");
    if (isToday(date)) cell.classList.add("today");
    cell.innerHTML = `<span class="month-date">${date.getDate()}</span>
      <div class="month-task-dots">${tasks.slice(0, 6).map(task => `<i class="${task.status === "done" ? "done" : ""}"></i>`).join("")}</div>
      ${tasks.length ? `<div class="month-more">${tasks.length} 项</div>` : ""}`;
    cell.addEventListener("click", () => selectDate(date));
    calendar.appendChild(cell);
  }
  el.taskList.appendChild(calendar);
}

function taskStatusDisplayLabel(status) {
  return {
    planned: "计划中",
    in_progress: "进行中",
    tracking: "计划中",
    done: "已关闭",
    closed: "已关闭"
  }[status] || "计划中";
}

function syncTaskStatusDisplay() {
  if (!el.taskStatusDisplay) return;
  el.taskStatusDisplay.value = taskStatusDisplayLabel(el.taskStatus?.value || "planned");
}

function setDerivedTaskStatus(status) {
  if (!el.taskStatus) return;
  const next = status === "closed" ? "done" : status;
  el.taskStatus.innerHTML = `
    <option value="planned">计划中</option>
    <option value="in_progress">进行中</option>
    <option value="tracking" hidden>待跟踪</option>
    <option value="done">已完成 / 已关闭</option>`;
  el.taskStatus.value = ["planned", "in_progress", "tracking", "done"].includes(next) ? next : "planned";
  syncTaskStatusDisplay();
}

function restoreTaskStatusOptions(task) {
  let currentStatus = task?.status || el.taskStatus?.value || "planned";
  if (currentStatus === "closed") currentStatus = "done";
  if (
    task?.completedAt
    && !task.attentionOnly
    && !TaskStatusPolicy.isTrackingStatus?.(task)
    && !TaskStatusPolicy.isEndedStatus(task?.status)
  ) {
    currentStatus = "done";
  }
  if (!task?.completedAt && currentStatus === "done" && !TaskStatusPolicy.isEndedStatus(task?.status)) {
    currentStatus = "planned";
  }
  if (currentStatus === "tracking") {
    currentStatus = (task?.startedAt || task?.startOverrideAt) ? "in_progress" : "planned";
  }
  // 状态由实际开始 / 关闭时间推算，详情里只读展示。
  setDerivedTaskStatus(currentStatus);
}

function syncDerivedTaskStatusFromTimes() {
  const endRaw = String(el.taskActualEnd?.value || "").trim();
  if (endRaw) {
    setDerivedTaskStatus("done");
    updateProgressAvailability();
    return;
  }
  const startRaw = String(el.taskActualStart?.value || "").trim();
  setDerivedTaskStatus(startRaw ? "in_progress" : "planned");
  updateProgressAvailability();
}

function handlePanelScreenshotPaste(event) {
  const items = [...(event.clipboardData?.items || [])];
  const imageItem = items.find(item => item.type?.startsWith("image/"));
  if (!imageItem) return;
  // Don't steal paste from AI chat / dialogs that handle images themselves.
  if (el.aiDialog?.open || el.taskDialog?.open || el.entryDialog?.open) return;
  const file = imageItem.getAsFile();
  if (!file) return;
  event.preventDefault();
  extractAndCreateTaskFromImage({ file, source: "task-dialog" });
}

function openNewFromQuickAdd(presetTitle = "", { kind = "task", forceDialog = false } = {}) {
  const title = String(presetTitle || el.quickTaskInput?.value || "").trim();
  if (el.quickTaskInput) el.quickTaskInput.value = "";
  // Default path: title + Enter creates a stub (setupIncomplete). Full dialog
  // only when explicitly asked (「+」/会议) or when creating a meeting.
  if (!forceDialog && kind !== "meeting" && title) {
    createIncompleteTask(title, { persist: true, fromAi: false });
    requestAnimationFrame(() => el.quickTaskInput?.focus());
    return;
  }
  openTaskDialog(null, {
    createKind: kind === "meeting" ? "meeting" : "task",
    presetTitle: title
  });
}

function openNewMeetingFromQuickAdd(presetTitle = "") {
  openNewFromQuickAdd(presetTitle, { kind: "meeting" });
}

function openNewTaskFromQuickAdd(presetTitle = "") {
  openNewFromQuickAdd(presetTitle, { kind: "task" });
}

function isCreateMeetingKind() {
  return !state.editingTaskId && el.taskCreateKind?.value === "meeting";
}

function syncTaskCreateKindUi() {
  const creating = !state.editingTaskId;
  const meeting = creating && el.taskCreateKind?.value === "meeting";
  el.taskCreateKindField?.classList.toggle("hidden", !creating);
  el.taskMeetingEndField?.classList.toggle("hidden", !meeting);
  el.taskEditForm?.classList.toggle("create-kind-meeting", meeting);
  el.taskFollowUpOption?.classList.toggle("hidden", meeting);
  const dueCaption = el.taskDueDateField?.querySelector(".task-due-label-row > span:first-child")
    || el.taskDueDateField?.querySelector("span");
  if (dueCaption) dueCaption.textContent = meeting ? "开始日期时间" : "目标完成时间";
  if (!meeting) {
    el.taskMeetingEndField?.classList.add("hidden");
    if (el.taskMeetingEndDateTime) el.taskMeetingEndDateTime.value = "";
  }
  if (!creating) {
    // 编辑任务时清掉上一次「新建会议」残留的结束时间栏与文案
    el.taskMeetingEndField?.classList.add("hidden");
    el.taskEditForm?.classList.remove("create-kind-meeting");
    el.taskFollowUpOption?.classList.remove("hidden");
    if (el.taskMeetingEndDateTime) el.taskMeetingEndDateTime.value = "";
    if (dueCaption) dueCaption.textContent = "目标完成时间";
    syncDueDateNudgeRow();
    return;
  }
  if (el.taskDialogEyebrow) el.taskDialogEyebrow.textContent = meeting ? "NEW MEETING" : "NEW TASK";
  if (el.taskDialogTitle) el.taskDialogTitle.textContent = meeting ? "新建会议" : "新建待办";
  if (el.taskTitleCaption) el.taskTitleCaption.textContent = meeting ? "会议名称" : "待办名称";
  if (el.taskTitleInput) {
    el.taskTitleInput.placeholder = meeting ? "会议主题是什么？" : "需要完成什么？";
  }
  if (meeting) {
    updateDueRescheduleHint(null);
    ensureMeetingEndDefault();
  }
  syncDueDateNudgeRow();
  const ownerLabel = el.taskOwner?.closest("label")?.querySelector("span");
  if (ownerLabel) ownerLabel.textContent = meeting ? "参会人" : "责任人员";
  if (el.taskOwner) {
    el.taskOwner.maxLength = meeting ? 80 : 30;
    el.taskOwner.placeholder = ownerFieldPlaceholder(meeting);
  }
  const parentLabel = el.taskParentField?.querySelector(":scope > span");
  if (parentLabel) parentLabel.textContent = meeting ? "关联待办" : "归属上级任务";
  if (el.taskParentTrigger) {
    el.taskParentTrigger.textContent = meeting ? "搜索并关联待办（可选）…" : "搜索并选择上级任务…";
  }
  const bgLabel = el.businessBackgroundLabel?.querySelector("span");
  if (bgLabel) bgLabel.textContent = meeting ? "会议说明（可选）" : "背景与说明";
  if (el.taskCategory) {
    el.taskCategory.disabled = meeting;
    const selected = meeting
      ? "meeting"
      : (el.taskCategory.value === "meeting" ? "work" : (el.taskCategory.value || "work"));
    syncTaskCategoryOptions({ includeMeeting: meeting, selected });
  }
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatDateTimeDisplay(dateKey = "", time = "") {
  if (!dateKey) return "";
  const safeTime = normalizeTimeInput(time) || defaultWorkEndTime();
  return `${String(dateKey).replace(/-/g, "/")} ${safeTime}`;
}

function parseFlexibleDateTime(value = "") {
  const raw = String(value || "").trim().replace(/\s+/g, " ");
  if (!raw) return { dateKey: "", time: "", hour: null, minute: 0, display: "" };
  // Compact: YYYYMMDDHHmm / YYYYMMDDHHmmss / YYYYMMDD
  let match = raw.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?$/);
  if (match) {
    return finalizeFlexibleDateTimeParts(
      Number(match[1]), Number(match[2]), Number(match[3]),
      Number(match[4]), Number(match[5]), raw
    );
  }
  match = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (match) {
    return finalizeFlexibleDateTimeParts(
      Number(match[1]), Number(match[2]), Number(match[3]),
      null, 0, raw
    );
  }
  // Separated: 2026/10/10 09:10 | 2026-10-10T09:10 | 2026.10.10 9:10
  match = raw.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:[T\s]+(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (!match) {
    // Compact with optional space before time: 20261010 0910 / 2026101009:10
    match = raw.match(/^(\d{4})(\d{2})(\d{2})(?:\s+(\d{1,2})(?::?(\d{2}))?)?$/);
  }
  if (!match) return { dateKey: "", time: "", hour: null, minute: 0, raw };
  const hour = match[4] == null || match[4] === "" ? null : Number(match[4]);
  const minute = match[5] == null || match[5] === "" ? 0 : Number(match[5]);
  return finalizeFlexibleDateTimeParts(
    Number(match[1]), Number(match[2]), Number(match[3]),
    hour, minute, raw
  );
}

function finalizeFlexibleDateTimeParts(year, month, day, hour, minute, raw = "") {
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return { dateKey: "", time: "", hour: null, minute: 0, raw };
  }
  if (hour != null && (hour < 0 || hour > 23 || minute < 0 || minute > 59)) {
    return { dateKey: "", time: "", hour: null, minute: 0, raw };
  }
  const dateKey = `${year}-${pad2(month)}-${pad2(day)}`;
  const time = hour == null ? "" : `${pad2(hour)}:${pad2(minute || 0)}`;
  return {
    dateKey,
    time,
    hour: hour == null ? null : hour,
    minute: hour == null ? 0 : (minute || 0),
    display: formatDateTimeDisplay(dateKey, time || defaultWorkEndTime()),
    raw
  };
}

function parseDateTimeLocalParts(value = "") {
  const parsed = parseFlexibleDateTime(value);
  return {
    dateKey: parsed.dateKey || "",
    hour: parsed.hour,
    minute: parsed.minute || 0
  };
}

function normalizeDateTimeInputValue(input, { defaultKind = "end", fillTime = true } = {}) {
  if (!input) return null;
  const parsed = parseFlexibleDateTime(input.value || "");
  if (!parsed.dateKey) return null;
  const time = parsed.time || (fillTime ? (defaultKind === "start" ? defaultWorkStartTime() : defaultWorkEndTime()) : "");
  input.value = formatDateTimeDisplay(parsed.dateKey, time);
  return { dateKey: parsed.dateKey, time, hour: parsed.hour, minute: parsed.minute };
}

function bindFlexibleDateTimeInput(input, { kind = "end" } = {}) {
  if (!input || input.dataset.flexibleDateTimeBound === "1") return;
  input.dataset.flexibleDateTimeBound = "1";
  const resolveKind = () => (typeof kind === "function" ? kind() : kind);
  input.addEventListener("blur", () => {
    const raw = String(input.value || "").trim();
    if (!raw) {
      input.classList.remove("field-error");
      return;
    }
    if (raw === ">" || raw === ">>") return;
    const before = raw;
    normalizeDateTimeInputValue(input, { defaultKind: resolveKind(), fillTime: true });
    const after = String(input.value || "").trim();
    const parsed = parseFlexibleDateTime(after || before);
    if (!parsed?.dateKey) {
      input.classList.add("field-error");
      showToast("时间格式无法识别，请用类似 2026/11/05 17:00", 3200);
      return;
    }
    input.classList.remove("field-error");
  });
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    normalizeDateTimeInputValue(input, { defaultKind: resolveKind(), fillTime: true });
    input.blur();
  });
}

function syncDueDateNudgeRow() {
  // 可编辑日期框统一常驻 > / >>；会议开始/结束同样可用。
  if (!el.taskDueNudgeRow) return;
  el.taskDueNudgeRow.hidden = false;
}

function defaultTimeForDateTimeNudge(input) {
  const id = input?.id || "";
  if (id === "taskActualStart") return defaultWorkStartTime();
  if (id === "taskDueDateTime" && isCreateMeetingKind()) return defaultWorkStartTime();
  return defaultWorkEndTime();
}

/** Push an editable datetime by one week or one month from current value (or today). */
function applyDateTimeNudge(input, unit = "week") {
  if (!input || input.readOnly || input.disabled) return;
  const parsed = parseFlexibleDateTime(input.value || "");
  const seedDate = parsed.dateKey || state.selectedDate || toDateKey(new Date());
  const seedTime = parsed.time || defaultTimeForDateTimeNudge(input);
  const nextDate = unit === "month"
    ? toDateKey(addMonths(fromDateKey(seedDate), 1))
    : toDateKey(addDays(fromDateKey(seedDate), 7));
  input.value = formatDateTimeDisplay(nextDate, seedTime);
  input.dataset.dueNudgeBase = `${nextDate}|${seedTime}`;
  input.classList.remove("field-error");
  input.dispatchEvent(new Event("change", { bubbles: true }));
  const label = input.getAttribute("aria-label") || "日期时间";
  showToast(unit === "month" ? `${label}已推后一个月` : `${label}已推后一周`, 2200);
}

function applyDueDateNudge(unit = "week") {
  applyDateTimeNudge(el.taskDueDateTime, unit);
}

/** Type `>` → +1 week, `>>` → +1 month (from current value or today). */
function bindDateTimeNudgeShortcuts(input) {
  if (!input || input.dataset.dueNudgeBound === "1") return;
  input.dataset.dueNudgeBound = "1";
  let nudgeTimer = null;
  const snapshotBase = () => {
    const parsed = parseFlexibleDateTime(input.value || "");
    const dateKey = parsed.dateKey || state.selectedDate || toDateKey(new Date());
    const time = parsed.time || defaultTimeForDateTimeNudge(input);
    input.dataset.dueNudgeBase = `${dateKey}|${time}`;
  };
  input.addEventListener("focus", snapshotBase);
  input.addEventListener("input", () => {
    const raw = String(input.value || "").trim();
    if (raw !== ">" && raw !== ">>") {
      if (nudgeTimer) {
        clearTimeout(nudgeTimer);
        nudgeTimer = null;
      }
      return;
    }
    if (nudgeTimer) clearTimeout(nudgeTimer);
    const apply = () => {
      nudgeTimer = null;
      const token = String(input.value || "").trim();
      if (token !== ">" && token !== ">>") return;
      applyDateTimeNudge(input, token === ">>" ? "month" : "week");
    };
    if (raw === ">>") apply();
    else nudgeTimer = setTimeout(apply, 280);
  });
}

function bindDueDateNudgeShortcuts(input) {
  bindDateTimeNudgeShortcuts(input);
}

function addMonths(date, months) {
  const copy = new Date(date);
  const day = copy.getDate();
  copy.setMonth(copy.getMonth() + Number(months || 0));
  if (copy.getDate() !== day) copy.setDate(0);
  return copy;
}

function resolveDateTimePickerKind(inputId = "") {
  if (inputId === "taskActualStart") return "start";
  if (inputId === "taskDueDateTime" && isCreateMeetingKind()) return "start";
  return "end";
}

function openDateTimePickerForInput(inputId, anchorEl = null) {
  const input = inputId ? document.getElementById(inputId) : null;
  if (!input) return;
  const kind = resolveDateTimePickerKind(inputId);
  const parsed = parseFlexibleDateTime(input.value || "");
  const seed = parsed.dateKey
    ? `${parsed.dateKey}T${parsed.time || (kind === "start" ? defaultWorkStartTime() : defaultWorkEndTime())}`
    : defaultLocalDateTimeSeed(kind);
  // Must live inside the field wrap (and thus the open dialog top-layer);
  // a body-fixed ghost input makes Chromium/Electron drop the popup at (0,0).
  const wrap = input.closest(".datetime-input-wrap")
    || (anchorEl instanceof Element ? anchorEl.closest(".datetime-input-wrap") : null)
    || input.parentElement;
  if (!wrap) return;
  wrap.querySelectorAll(".datetime-native-picker-anchor").forEach(node => node.remove());

  const picker = document.createElement("input");
  picker.type = "datetime-local";
  picker.step = "60";
  picker.value = seed;
  picker.className = "datetime-native-picker-anchor";
  picker.setAttribute("aria-hidden", "true");
  picker.tabIndex = -1;
  wrap.appendChild(picker);

  let settled = false;
  const cleanup = () => {
    if (settled) return;
    settled = true;
    picker.remove();
  };
  const apply = () => {
    if (picker.value) {
      const [dateKey = "", timePart = ""] = picker.value.split("T");
      input.value = formatDateTimeDisplay(dateKey, normalizeTimeInput(timePart));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    cleanup();
  };
  picker.addEventListener("change", apply, { once: true });
  // Delay blur cleanup: showPicker needs a turn to take focus; early remove
  // tears the popup down / leaves it stranded at the window corner.
  setTimeout(() => {
    if (settled) return;
    picker.addEventListener("blur", () => setTimeout(cleanup, 180), { once: true });
  }, 120);

  requestAnimationFrame(() => {
    if (settled || !picker.isConnected) return;
    try {
      if (typeof picker.showPicker === "function") picker.showPicker();
      else picker.click();
    } catch {
      try { picker.click(); } catch { cleanup(); }
    }
  });
}

function ensureMeetingEndDefault() {
  if (!el.taskMeetingEndDateTime) return;
  let startParts = parseDateTimeLocalParts(el.taskDueDateTime?.value || "");
  if (!startParts.dateKey || startParts.hour == null) {
    const dateKey = state.selectedDate || toDateKey(new Date());
    const workStart = Number(ScheduleHoursPolicy?.DEFAULT_WORK_START ?? 9);
    const hour = Math.min(21, Math.max(workStart, new Date().getHours()));
    if (!String(el.taskDueDateTime?.value || "").trim()) {
      el.taskDueDateTime.value = formatDateTimeDisplay(dateKey, `${pad2(hour)}:00`);
    }
    startParts = parseDateTimeLocalParts(el.taskDueDateTime?.value || "");
  }
  if (!startParts.dateKey || startParts.hour == null) return;
  if (String(el.taskMeetingEndDateTime.value || "").trim()) return;
  const endHour = Math.min(22, startParts.hour + 1);
  el.taskMeetingEndDateTime.value = formatDateTimeDisplay(
    startParts.dateKey,
    `${pad2(endHour)}:${pad2(startParts.minute || 0)}`
  );
}

function applyTaskFilter(filter) {
  if (!filter || filter === "meeting") return;
  state.listKind = "todo";
  state.lastTodoFilter = filter;
  state.filter = filter;
  state.showContinueYesterdayOnly = false;
  clearAttentionAlarmSession();
  TodoListPolicy.saveFilter(state.filter);
  el.taskTabs?.querySelectorAll("button[data-filter]").forEach(item => {
    item.classList.toggle("active", item.dataset.filter === filter);
  });
  el.taskTabsMoreMenu?.querySelectorAll("button[data-filter]").forEach(item => {
    item.classList.toggle("active", item.dataset.filter === filter);
  });
  // Left status tabs only reshape the todo list; day/week/month calendars stay unfiltered.
  renderTasks();
  adaptTaskTabsOverflow();
}

function applyMeetingFilter(filter) {
  if (!filter) return;
  state.listKind = "meeting";
  state.meetingFilter = filter;
  state.showContinueYesterdayOnly = false;
  clearAttentionAlarmSession();
  renderTasks();
}

function applyListKind(kind) {
  if (kind === "meeting") {
    state.listKind = "meeting";
    state.showContinueYesterdayOnly = false;
    clearAttentionAlarmSession();
    if (!state.meetingFilter) state.meetingFilter = "all";
    renderTasks();
    return;
  }
  state.listKind = "todo";
  const restore = state.lastTodoFilter && state.lastTodoFilter !== "meeting"
    ? state.lastTodoFilter
    : "in_progress";
  applyTaskFilter(restore);
}

function syncListKindMenu() {
  const meeting = state.listKind === "meeting";
  if (el.listKindMenuLabel) el.listKindMenuLabel.textContent = meeting ? "会议清单" : "待办清单";
  el.listKindMenuPanel?.querySelectorAll("button[data-list-kind]").forEach(item => {
    const kind = item.dataset.listKind === "meeting" ? "meeting" : "todo";
    const active = kind === (meeting ? "meeting" : "todo");
    item.textContent = kind === "meeting" ? "会议清单" : "待办清单";
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", String(active));
  });
}

function positionListKindMenuPanel() {
  const panel = el.listKindMenuPanel;
  const trigger = el.listKindMenuButton;
  if (!panel || !trigger) return;
  const rect = trigger.getBoundingClientRect();
  const width = Math.max(96, Math.ceil(rect.width) + 24);
  let left = Math.round(rect.left);
  left = Math.min(left, Math.max(8, window.innerWidth - width - 8));
  panel.style.position = "fixed";
  panel.style.left = `${left}px`;
  panel.style.top = `${Math.round(rect.bottom + 4)}px`;
  panel.style.minWidth = `${width}px`;
  panel.style.right = "auto";
  panel.style.zIndex = "5000";
}

function closeListKindMenu() {
  if (!el.listKindMenuPanel || !el.listKindMenuButton) return;
  el.listKindMenuPanel.hidden = true;
  el.listKindMenuButton.setAttribute("aria-expanded", "false");
  el.listKindMenu?.classList.remove("is-open");
  if (el.listKindMenuPanel.parentElement !== el.listKindMenu && el.listKindMenu) {
    el.listKindMenu.appendChild(el.listKindMenuPanel);
  }
}

function openListKindMenu() {
  if (!el.listKindMenuPanel || !el.listKindMenuButton || el.listKindMenu?.hidden) return;
  syncListKindMenu();
  // Escape task-panel overflow:hidden / container containment so the menu can receive clicks.
  document.body.appendChild(el.listKindMenuPanel);
  el.listKindMenuPanel.hidden = false;
  positionListKindMenuPanel();
  el.listKindMenuButton.setAttribute("aria-expanded", "true");
  el.listKindMenu?.classList.add("is-open");
}

function syncListKindSwitch() {
  const meeting = state.listKind === "meeting";
  el.listKindTodo?.classList.toggle("active", !meeting);
  el.listKindMeeting?.classList.toggle("active", meeting);
  el.listKindTodo?.setAttribute("aria-selected", String(!meeting));
  el.listKindMeeting?.setAttribute("aria-selected", String(meeting));
  syncListKindMenu();
  el.taskPanel?.classList.toggle("is-meeting-list", meeting);
  if (el.taskListSearch) {
    el.taskListSearch.setAttribute(
      "aria-label",
      meeting ? "搜索会议标题，或 @参会人" : "搜索待办标题，或 @责任人"
    );
  }
  syncQuickAddChrome();
}

function closeTaskTabsMoreMenu() {
  if (!el.taskTabsMoreMenu || !el.taskTabsMoreButton) return;
  el.taskTabsMoreMenu.hidden = true;
  el.taskTabsMoreButton.setAttribute("aria-expanded", "false");
  el.taskTabsMore?.classList.remove("is-open");
}

function openTaskTabsMoreMenu() {
  if (!el.taskTabsMoreMenu || !el.taskTabsMoreButton) return;
  el.taskTabsMoreMenu.hidden = false;
  el.taskTabsMoreButton.setAttribute("aria-expanded", "true");
  el.taskTabsMore?.classList.add("is-open");
}

function adaptTaskTabsOverflow() {
  const wrap = el.taskTabsWrap;
  const tabs = el.taskTabs;
  const more = el.taskTabsMore;
  const menu = el.taskTabsMoreMenu;
  const moreBtn = el.taskTabsMoreButton;
  if (!wrap || !tabs || !more || !menu || !moreBtn) return;

  // Meeting tabs are a separate strip; never show the todo overflow "⋯" there.
  if (state.listKind === "meeting" || tabs.hidden) {
    closeTaskTabsMoreMenu();
    more.hidden = true;
    return;
  }

  const buttons = [...tabs.querySelectorAll("button[data-filter]")];
  if (!buttons.length) return;

  const preferredCollapse = new Set(["ended", "memo"]);
  buttons.forEach(btn => { btn.hidden = false; });
  more.hidden = true;
  closeTaskTabsMoreMenu();
  menu.innerHTML = "";
  moreBtn.textContent = "⋯";
  moreBtn.setAttribute("aria-label", "更多");
  moreBtn.classList.remove("has-active");

  const available = wrap.clientWidth;
  if (available <= 0) return;

  const gap = 2;
  const measureRow = (list) => list.reduce((sum, btn, i) => sum + btn.offsetWidth + (i ? gap : 0), 0);

  // 1) Prefer showing every tab when they fit.
  if (measureRow(buttons) <= available) return;

  // 2) Default overflow: only tuck 已结束 + 待跟踪.
  const primary = buttons.filter(btn => !preferredCollapse.has(btn.dataset.filter));
  const secondary = buttons.filter(btn => preferredCollapse.has(btn.dataset.filter));
  more.hidden = false;
  const moreWidth = more.offsetWidth + gap;
  const primaryWidth = measureRow(primary);

  let hiddenButtons = [];
  if (primaryWidth + moreWidth <= available) {
    secondary.forEach(btn => { btn.hidden = true; });
    hiddenButtons = secondary;
  } else {
    // 3) Still too tight: keep primary filters that fit, then more.
    secondary.forEach(btn => { btn.hidden = true; });
    hiddenButtons = [...secondary];
    let used = 0;
    let fit = 0;
    for (let i = 0; i < primary.length; i += 1) {
      const next = used + primary[i].offsetWidth + (i ? gap : 0);
      if (next + moreWidth > available) break;
      used = next;
      fit = i + 1;
    }
    fit = Math.max(1, fit);
    primary.forEach((btn, index) => {
      if (index >= fit) {
        btn.hidden = true;
        hiddenButtons.push(btn);
      }
    });
  }

  // Keep the active filter visible in the primary row when possible.
  const activeFilter = state.filter;
  const activeBtn = buttons.find(btn => btn.dataset.filter === activeFilter);
  if (activeBtn?.hidden) {
    activeBtn.hidden = false;
    hiddenButtons = hiddenButtons.filter(btn => btn !== activeBtn);
    // If active was a preferred-collapse tab, hide another primary to make room.
    if (preferredCollapse.has(activeFilter)) {
      const victims = primary.filter(btn => !btn.hidden && btn !== activeBtn);
      const victim = victims.at(-1);
      if (victim && measureRow(buttons.filter(b => !b.hidden)) + moreWidth > available) {
        victim.hidden = true;
        if (!hiddenButtons.includes(victim)) hiddenButtons.push(victim);
      }
    }
  }

  hiddenButtons = buttons.filter(btn => btn.hidden);
  if (!hiddenButtons.length) {
    more.hidden = true;
    return;
  }

  more.hidden = false;
  menu.innerHTML = hiddenButtons.map(btn => {
    const filter = btn.dataset.filter;
    const active = filter === activeFilter ? " active" : "";
    return `<button type="button" role="option" class="task-tabs-more-item${active}" data-filter="${filter}">${btn.innerHTML}</button>`;
  }).join("");

  if (hiddenButtons.some(btn => btn.dataset.filter === activeFilter)) {
    moreBtn.classList.add("has-active");
  }
}

function openTaskDialog(task = null, options = {}) {
  state.editingTaskId = task?.id || null;
  state.taskSubtaskDrafts = [];
  const followUpDraft = options.mode === "followUp";
  const successorDraft = options.mode === "successor";
  const parentReview = options.mode === "parentReview";
  const setupIncomplete = options.mode === "setupIncomplete" || isSetupIncompleteTask(task);
  if (parentReview) {
    parentReviewAdvanceOnClose = true;
  } else if (followUpDraft || successorDraft) {
    parentReviewAdvanceOnClose = false;
  } else {
    pendingParentReviewQueue = [];
    parentReviewAdvanceOnClose = false;
    parentReviewResumeTaskId = null;
    parentReviewPausedForFollowUp = false;
  }
  el.taskEditForm?.classList.toggle("follow-up-draft", followUpDraft || successorDraft || parentReview || setupIncomplete);
  if (el.followUpDraftHint) {
    if (parentReview) {
      const left = Number(options.queueLeft) || 0;
      el.followUpDraftHint.textContent = left
        ? `请补充上级任务（也可继续完善其余字段）。保存或关闭后将打开下一条，还剩 ${left} 条。`
        : "请补充上级任务（也可继续完善其余字段）。这是批量创建的最后一条。";
      el.followUpDraftHint.classList.remove("hidden");
    } else if (setupIncomplete) {
      el.followUpDraftHint.textContent = "截图识别只创建了名称。请补充上级、目标时间等信息后保存，黄色感叹号会消失。";
      el.followUpDraftHint.classList.remove("hidden");
    } else if (followUpDraft) {
      el.followUpDraftHint.textContent = "请确认待办名称与目标完成日期，并补充背景说明。上级任务已与关闭任务保持一致。";
      el.followUpDraftHint.classList.remove("hidden");
    } else if (successorDraft) {
      el.followUpDraftHint.textContent = "已继承原任务的优先级与上级。默认是一般后续任务；勾选「仅关注」只是打跟踪标记，不会再关一次。";
      el.followUpDraftHint.classList.remove("hidden");
    } else {
      el.followUpDraftHint.classList.add("hidden");
    }
  }
  el.taskTitleField?.classList.toggle("follow-up-focus", followUpDraft || successorDraft);
  el.taskDueDateField?.classList.toggle("follow-up-focus", followUpDraft || successorDraft || setupIncomplete);
  el.businessBackgroundLabel?.classList.toggle("follow-up-focus", followUpDraft || successorDraft);
  el.taskParentField?.classList.toggle("follow-up-focus", parentReview || setupIncomplete || followUpDraft || successorDraft);
  el.taskParentCombobox?.classList.toggle("follow-up-focus", parentReview || setupIncomplete || followUpDraft || successorDraft);
  el.taskDialogEyebrow.textContent = followUpDraft
    ? "FOLLOW-UP"
    : successorDraft
      ? "SUCCESSOR"
      : parentReview
        ? "补充上级"
        : setupIncomplete
          ? "待完善"
          : (task ? "EDIT TASK" : "NEW TASK");
  el.taskDialogTitle.textContent = followUpDraft
    ? "完善备忘提醒"
    : successorDraft
      ? "完善后续任务"
      : parentReview
        ? "补充上级任务"
        : setupIncomplete
          ? "完善待办信息"
          : (task ? "编辑待办" : "新建待办");
  el.taskAiDropzone?.classList.toggle("hidden", Boolean(task) || followUpDraft || successorDraft || parentReview || setupIncomplete);
  setTaskAiDropzoneStatus("");
  if (el.taskCreateKind) {
    el.taskCreateKind.value = options.createKind === "meeting" ? "meeting" : "task";
  }
  if (el.taskMeetingEndDateTime) el.taskMeetingEndDateTime.value = "";
  el.taskTitleInput.value = TaskStatusPolicy.listDisplayTitle?.(task?.title || options.presetTitle || "")
    || task?.title
    || options.presetTitle
    || "";
  if (task?.dueDate) setTaskDueDateTime(task.dueDate, task.dueTime || "");
  else if (options.presetDueDate) setTaskDueDateTime(options.presetDueDate, options.presetDueTime || "");
  else setTaskDueDateTime("", "");
  el.taskOwner.value = task?.owner || (options.createKind === "meeting" ? "" : getDefaultOwner());
  if (el.taskCategory) {
    const meetingCreate = options.createKind === "meeting";
    const includeMeeting = meetingCreate
      || Boolean(task && TaskCategoryPolicy?.resolveTaskCategory?.(task) === "meeting");
    const selected = typeof TaskCategoryPolicy?.normalizeCategory === "function"
      ? TaskCategoryPolicy.normalizeCategory(
        task?.category || (meetingCreate ? "meeting" : ""),
        { meeting: meetingCreate && !task }
      )
      : (task?.category || (meetingCreate ? "meeting" : "work"));
    syncTaskCategoryOptions({ includeMeeting, selected });
    el.taskCategory.disabled = meetingCreate && !task;
  }
  const isMonthly = task?.recurrence?.frequency === "monthly" || task?.priority === "monthly_fixed";
  // 「跟踪关注」已从优先级下拉移除；仅关注改由任务状态「待跟踪」/后续窗勾选表达。
  const rawPriority = isMonthly ? "monthly_fixed" : (task?.priority || "general_daily");
  el.taskPriority.value = rawPriority === "follow_up" ? "general_daily" : rawPriority;
  syncMonthlyRecurringFromPriority();
  // 先按投入重算进度，再填滑条，避免打开详情时仍显示旧百分比、保存又把自动进度盖掉。
  if (task?.id && refreshTaskStatusForId(task.id)) saveData();
  const statusTask = task?.id ? (findTask(task.id)?.task || task) : task;
  el.taskProgress.value = statusTask?.progress || 0;
  el.taskProgressValue.textContent = `${statusTask?.progress || 0}%`;
  const meetingCreate = options.createKind === "meeting" || el.taskCreateKind?.value === "meeting";
  // 仅关注 = 待跟踪的唯一入口（任务表单显示；会议隐藏）
  el.taskFollowUpOption?.classList.toggle("hidden", meetingCreate);
  if (el.taskFollowUpTracking) {
    el.taskFollowUpTracking.checked = followUpDraft
      || TaskStatusPolicy.isAttentionOnly?.(statusTask)
      || TaskStatusPolicy.isTrackingStatus(statusTask)
      || statusTask?.priority === "follow_up";
  }
  restoreTaskStatusOptions(statusTask);
  if (!meetingCreate) syncAttentionMode("checkbox");
  const scheduleForStart = statusTask?.id ? getTaskScheduleInfo(statusTask.id) : null;
  const displayActualStart = typeof TaskActualStartPolicy?.resolveActualStartIso === "function"
    ? TaskActualStartPolicy.resolveActualStartIso(statusTask || {}, { firstInvestIso: scheduleForStart?.firstStartIso || "" })
    : (statusTask?.startOverrideAt || statusTask?.startedAt || "");
  el.taskActualStart.value = toLocalDateTimeInput(displayActualStart);
  if (el.taskDueDateField) {
    el.taskDueDateField.title = "请人工填写；到期与提前天数在设置中配置提醒。快捷：> 推后一周，>> 推后一个月";
  }
  el.taskActualEnd.value = toLocalDateTimeInput(statusTask?.completedAt);
  if (!meetingCreate) syncDerivedTaskStatusFromTimes();
  // UI merges background / reason / description; originals stay in data until user saves.
  setRichNoteEditorValue(el.taskBusinessBackground, mergeTaskContextText(task));
  el.taskProblemReason.value = task?.problemReason || "";
  setRichNoteEditorValue(el.taskDeliveryNote, task?.deliveryNote || "");
  el.taskDescription.value = task?.description || "";
  el.taskRecurringUntil.value = task?.recurrence?.until || defaultRecurringUntil(task?.dueDate || state.selectedDate);
  fillParentOptions(task);
  const lockParent = Boolean(options.lockParent && options.parentId && !task);
  const parentId = task?.parentId || task?.parentTaskId || task?.parentTask || task?.parent
    || (!task && options.parentId) || "";
  setTaskParentFieldLocked(false);
  if (parentId) chooseTaskParentOption(parentId);
  else {
    el.taskParent.value = "";
    syncTaskParentTrigger();
  }
  el.deleteTaskButton.classList.toggle("hidden", !task);
  el.mergeTaskButton?.classList.toggle("hidden", !task);
  el.closeTaskButton.classList.toggle("hidden", !task || followUpDraft || successorDraft);
  el.closeTaskButton.textContent = task && TaskStatusPolicy.isEndedStatus(task.status) ? "恢复任务" : "关闭任务";
  // Re-apply parent after status/priority sync (combobox trigger can reset during option rebuild).
  if (parentId) chooseTaskParentOption(parentId);
  if (el.businessBackgroundLabel?.querySelector("span")) {
    el.businessBackgroundLabel.querySelector("span").textContent = (followUpDraft || successorDraft)
      ? "背景与说明（来自已关闭任务）"
      : "背景与说明";
  }
  updateDueRescheduleHint(task);
  syncDueDateNudgeRow();
  el.taskDeliveryField?.classList.remove("follow-up-focus");
  if (el.taskTitleCaption) {
    el.taskTitleCaption.textContent = (followUpDraft || successorDraft) ? "待办名称（可修改）" : "待办名称";
  }
  updateProgressAvailability();
  // updateProgressAvailability 在非进行中时会清零；进行中则恢复投入推算后的进度。
  if (el.taskStatus?.value === "in_progress") {
    el.taskProgress.value = statusTask?.progress || 0;
    el.taskProgressValue.textContent = `${statusTask?.progress || 0}%`;
  }
  updateParentRequirements();
  updateRecurringOptions();
  renderTaskSubtasks(task);
  renderTaskDetailSummary(statusTask || task);
  syncTaskCreatedAtDisplay(statusTask);
  // Keep create/edit focused on input fields: summary cards + subtasks are redundant here.
  el.taskDetailSummary?.classList.add("hidden");
  el.taskSubtasksSection?.classList.add("hidden");
  if (task || followUpDraft || successorDraft || parentReview || setupIncomplete || lockParent) {
    el.taskCreateKindField?.classList.add("hidden");
    el.taskEditForm?.classList.remove("create-kind-meeting");
    el.taskMeetingEndField?.classList.add("hidden");
    if (el.taskMeetingEndDateTime) el.taskMeetingEndDateTime.value = "";
    const dueCaption = el.taskDueDateField?.querySelector(".task-due-label-row > span:first-child")
      || el.taskDueDateField?.querySelector("span");
    if (dueCaption) dueCaption.textContent = "目标完成时间";
  } else {
    syncTaskCreateKindUi();
  }
  // Lock after create-kind UI sync so labels/trigger are not overwritten.
  if (lockParent) setTaskParentFieldLocked(true, parentId);
  el.taskDialogScroll?.scrollTo?.(0, 0);
  el.taskDialog.showModal();
  setTimeout(() => {
    if (parentReview) {
      el.taskParentTrigger?.focus?.();
      el.taskParentTrigger?.click?.();
    } else if (followUpDraft || successorDraft) {
      el.taskTitleInput.focus();
      el.taskTitleInput.select?.();
    } else {
      el.taskTitleInput.focus();
    }
  }, 50);
}

function openTaskDialogForDate(dateKey) {
  state.selectedDate = dateKey;
  openTaskDialog();
  setTaskDueDateTime(dateKey, defaultWorkEndTime());
  el.taskRecurringUntil.value = defaultRecurringUntil(dateKey);
  updateRecurringOptions();
  renderWeek();
}

function renderTaskDetailSummary(task) {
  el.taskDetailSummary.classList.toggle("hidden", !task);
  if (!task) {
    el.taskDetailSummary.innerHTML = "";
    return;
  }
  const allTasks = getAllTasks().map(({ task }) => task);
  const hierarchyPath = TaskOptionPolicy.taskHierarchyPath({ task, tasks: allTasks, separator: " › " });
  const ownDuration = getTaskDuration(task.id);
  const childDuration = hasChildTasks(task.id) ? getChildInvestedHours(task.id) : 0;
  const duration = ownDuration + childDuration;
  const schedule = getTaskScheduleInfo(task.id);
  const latestProgress = latestTaskProgressNote(task.id);
  const createdAtText = formatTaskCreatedAtDisplay(task);
  const rows = [
    ["状态", statusLabel(task.status)],
    ["优先级", priorityLabel(task.priority)],
    ...(createdAtText ? [["创建时间", `${createdAtText}（不可修改）`]] : []),
    ["责任人", task.owner || "未指定"],
    ["目标", formatDue(task)],
    ["任务层级", hierarchyPath || "顶层任务"],
    ["实际开始", task.startedAt ? formatDateTime(task.startedAt) : "未开始"],
    ["实际完成", task.completedAt ? formatDateTime(task.completedAt) : "未完成"],
    ["累计投入", duration
      ? (childDuration > 0 && ownDuration > 0
        ? `${formatHours(duration)}（含下级 ${formatHours(childDuration)}）`
        : childDuration > 0
          ? `${formatHours(duration)}（下级投入）`
          : formatHours(duration))
      : "0 小时"],
    ["进度", `${task.progress || 0}%`]
  ];
  if (schedule?.firstStartIso) rows.push(["最早安排", formatDateTime(schedule.firstStartIso)]);
  if (latestProgress?.note) rows.push(["最近进展", latestProgress.note]);
  if (task.followUpFromTaskId) {
    const source = findTask(task.followUpFromTaskId)?.task;
    rows.push(["跟踪来源", source?.title || task.followUpFromTaskId]);
  }
  el.taskDetailSummary.innerHTML = rows.map(([label, value]) =>
    `<div><span>${label}</span><strong>${escapeHtml(String(value))}</strong></div>`
  ).join("");
}

function fillParentOptions(editingTask) {
  state.editingParentTaskId = editingTask?.id || "";
  el.taskParent.innerHTML = `<option value="">不选择，作为顶层任务</option>`;
  const tasks = getAllTasks().map(({ task }) => task);
  TaskOptionPolicy.parentTaskOptionCandidates({
    tasks,
    editingTaskId: editingTask?.id || "",
    isHiddenFutureRecurringInstance: task => isHiddenRecurringCatalogInstance(task)
  }).forEach(task => {
    const path = TaskOptionPolicy.taskHierarchyPath({ task, tasks, separator: " › " });
    const date = task.dueDate ? task.dueDate.slice(5) : "未计划";
    el.taskParent.add(new Option(`${date} · ${path}`, task.id));
  });
  if (el.taskParentSearch) el.taskParentSearch.value = "";
  renderTaskParentOptions("");
  syncTaskParentTrigger();
}

let taskParentActiveIndex = 0;
function bindTaskParentCombobox() {
  if (!el.taskParentTrigger) return;
  el.taskParentTrigger.addEventListener("click", toggleTaskParentPopup);
  el.taskParentSearch?.addEventListener("input", () => {
    taskParentActiveIndex = 0;
    renderTaskParentOptions(el.taskParentSearch.value);
  });
  el.taskParentSearch?.addEventListener("keydown", event => {
    const options = el.taskParentOptions?.querySelectorAll('[role="option"]') || [];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      taskParentActiveIndex = Math.max(0, Math.min(Math.max(0, options.length - 1), taskParentActiveIndex + (event.key === "ArrowDown" ? 1 : -1)));
      updateTaskParentActiveOption(options);
    } else if (event.key === "Enter" && options[taskParentActiveIndex]) {
      event.preventDefault();
      chooseTaskParentOption(options[taskParentActiveIndex].dataset.value || "");
    } else if (event.key === "Escape") {
      closeTaskParentPopup();
    }
  });
  document.addEventListener("click", event => {
    if (!el.taskParentCombobox?.contains(event.target)) closeTaskParentPopup();
  });
}

function isTaskParentFieldLocked() {
  return Boolean(state.lockedTaskParentId);
}

function setTaskParentFieldLocked(locked, parentId = "") {
  const nextId = locked ? String(parentId || state.lockedTaskParentId || el.taskParent?.value || "") : "";
  state.lockedTaskParentId = nextId;
  const on = Boolean(locked && nextId);
  if (!on) state.lockedTaskParentId = "";
  el.taskParentField?.classList.toggle("is-locked", on);
  el.taskParentCombobox?.classList.toggle("is-locked", on);
  if (el.taskParentTrigger) {
    el.taskParentTrigger.disabled = on;
    el.taskParentTrigger.setAttribute("aria-disabled", on ? "true" : "false");
    el.taskParentTrigger.title = on ? "已从甘特图指定上级，此处不可改选" : "";
  }
  if (on) {
    chooseTaskParentOption(nextId);
    closeTaskParentPopup();
  }
}

function toggleTaskParentPopup() {
  if (isTaskParentFieldLocked()) return;
  if (el.taskParentPopup?.classList.contains("hidden")) openTaskParentPopup();
  else closeTaskParentPopup();
}

function openTaskParentPopup() {
  if (!el.taskParentPopup || isTaskParentFieldLocked()) return;
  el.taskParentPopup.classList.remove("hidden");
  el.taskParentTrigger?.setAttribute("aria-expanded", "true");
  taskParentActiveIndex = 0;
  renderTaskParentOptions(el.taskParentSearch?.value || "");
  setTimeout(() => el.taskParentSearch?.focus(), 20);
}

function closeTaskParentPopup() {
  el.taskParentPopup?.classList.add("hidden");
  el.taskParentTrigger?.setAttribute("aria-expanded", "false");
}

function syncTaskParentTrigger() {
  if (!el.taskParentTrigger) return;
  const selectedId = el.taskParent?.value || "";
  if (!selectedId) {
    el.taskParentTrigger.textContent = "搜索并选择上级任务…";
    return;
  }
  const tasks = getAllTasks().map(({ task }) => task);
  const task = tasks.find(item => item.id === selectedId);
  if (!task) {
    el.taskParentTrigger.textContent = "搜索并选择上级任务…";
    return;
  }
  const meta = TaskOptionPolicy.hierarchyMeta({ task, tasks });
  const date = task.dueDate ? task.dueDate.slice(5) : "未计划";
  el.taskParentTrigger.textContent = `${meta.kind} · ${date} · ${meta.path}`;
}

function renderTaskParentOptions(query = "") {
  if (!el.taskParentOptions) return;
  const tasks = getAllTasks().map(({ task }) => task);
  const selectedId = el.taskParent?.value || "";
  const results = TaskOptionPolicy.parentPickerSearchCandidates({
    tasks,
    editingTaskId: state.editingParentTaskId || state.editingTaskId || "",
    selectedId,
    query,
    isHiddenFutureRecurringInstance: task => isHiddenRecurringCatalogInstance(task, { keepCurrentLinked: true, selectedId }),
    statusText: task => statusLabel(task.status),
    dateText: task => (task.dueDate ? task.dueDate.slice(5) : "未计划")
  });
  const clearSelected = !selectedId;
  const clearOption = `<button type="button" class="entry-task-option${clearSelected ? " active" : ""}" role="option" aria-selected="${clearSelected}" data-value="">
    <strong>不选择，作为顶层任务</strong>
    <span><b>顶层</b> · 不挂接上级</span>
  </button>`;
  const items = results.map(({ task, meta }) => {
    const date = task.dueDate ? task.dueDate.slice(5) : "未计划";
    const selected = selectedId === task.id;
    return `<button type="button" class="entry-task-option${selected ? " active" : ""}" role="option" aria-selected="${selected}" data-value="${escapeHtml(task.id)}" title="${escapeHtml(meta.path)}">
      <strong>${escapeHtml(task.title)}</strong>
      <span><b>第${meta.depth}层${meta.kind}</b>${meta.parentPath ? ` · ${escapeHtml(meta.parentPath)}` : ""}</span>
      <small>${escapeHtml(statusLabel(task.status))} · ${escapeHtml(date)}${selected ? " · ✓ 已选择" : ""}</small>
    </button>`;
  }).join("");
  const hint = String(query || "").trim()
    ? ""
    : `<div class="entry-task-no-results">默认只显示顶层与计划节点，输入关键词可搜索全部可挂接任务</div>`;
  el.taskParentOptions.innerHTML = clearOption + items + (results.length ? hint : `<div class="entry-task-no-results">${String(query || "").trim() ? "没有匹配的上级任务" : "暂无可挂接上级，可先创建顶层任务"}</div>`);
  el.taskParentOptions.querySelectorAll('[role="option"]').forEach(option => {
    option.addEventListener("click", () => chooseTaskParentOption(option.dataset.value || ""));
  });
  updateTaskParentActiveOption(el.taskParentOptions.querySelectorAll('[role="option"]'));
}

function updateTaskParentActiveOption(options) {
  options.forEach((option, index) => option.classList.toggle("active", index === taskParentActiveIndex));
  options[taskParentActiveIndex]?.scrollIntoView({ block: "nearest" });
}

function chooseTaskParentOption(value) {
  if (isTaskParentFieldLocked() && value !== state.lockedTaskParentId) return;
  const exists = Array.from(el.taskParent.options).some(option => option.value === value);
  if (!exists && value) {
    const tasks = getAllTasks().map(({ task }) => task);
    const task = tasks.find(item => item.id === value);
    if (task) {
      const path = TaskOptionPolicy.taskHierarchyPath({ task, tasks, separator: " › " });
      const date = task.dueDate ? task.dueDate.slice(5) : "未计划";
      el.taskParent.add(new Option(`${date} · ${path}`, task.id));
    }
  }
  el.taskParent.value = value;
  el.taskParent.dispatchEvent(new Event("change"));
  syncTaskParentTrigger();
  closeTaskParentPopup();
  updateParentRequirements();
}

function isAttentionModeUi() {
  return !el.taskFollowUpOption?.classList.contains("hidden");
}

/**
 * 「仅关注」= 进行中任务上的跟踪标记，不改工作状态、不关闭任务。
 */
function syncAttentionMode(source = "checkbox") {
  if (syncingAttentionMode) return;
  syncingAttentionMode = true;
  try {
    const attentionUi = isAttentionModeUi();
    let attentionOnly = Boolean(el.taskFollowUpTracking?.checked);
    if (source === "status" && attentionUi) {
      attentionOnly = el.taskStatus?.value === TaskStatusPolicy.TRACKING_STATUS;
      if (el.taskFollowUpTracking) el.taskFollowUpTracking.checked = attentionOnly;
    }
    if (el.taskFollowUpTracking && attentionUi) el.taskFollowUpTracking.checked = attentionOnly;
    if (el.taskStatus?.value === TaskStatusPolicy.TRACKING_STATUS) {
      const nextStatus = getAutomaticTaskStatusForPayload(state.editingTaskId, {
        startOverrideAt: fromLocalDateTimeInput(el.taskActualStart?.value || "")
      });
      restoreTaskStatusOptions({ status: nextStatus });
    }
    updateProgressAvailability();
  } finally {
    syncingAttentionMode = false;
  }
}

function syncAttentionOnlyChoice() {
  syncAttentionMode("checkbox");
}

function removeTaskRecordById(taskId) {
  if (!taskId) return false;
  let removed = false;
  Object.keys(state.data || {}).forEach(dateKey => {
    const day = state.data[dateKey];
    if (!day?.tasks?.length) return;
    const next = day.tasks.filter(task => task.id !== taskId);
    if (next.length !== day.tasks.length) {
      day.tasks = next;
      removed = true;
    }
  });
  return removed;
}

function restoreTaskFromCloseSnapshot(sourceId, snapshot = {}) {
  if (!sourceId) return;
  updateTaskRecords(sourceId, record => {
    if (Object.prototype.hasOwnProperty.call(snapshot, "status")) record.status = snapshot.status;
    if (Object.prototype.hasOwnProperty.call(snapshot, "completedAt")) record.completedAt = snapshot.completedAt;
    if (Object.prototype.hasOwnProperty.call(snapshot, "progress")) record.progress = snapshot.progress;
    if (Object.prototype.hasOwnProperty.call(snapshot, "deliveryNote")) record.deliveryNote = snapshot.deliveryNote;
    if (Object.prototype.hasOwnProperty.call(snapshot, "startedAt")) record.startedAt = snapshot.startedAt;
    record.updatedAt = new Date().toISOString();
  });
}

function abandonPendingSuccessorRollback() {
  const pending = pendingSuccessorRollback;
  if (!pending?.sourceId || !pending?.successorId) {
    pendingSuccessorRollback = null;
    return;
  }
  pendingSuccessorRollback = null;
  parentReviewPausedForFollowUp = false;
  restoreTaskFromCloseSnapshot(pending.sourceId, pending.snapshot || {});
  removeTaskRecordById(pending.successorId);
  saveData();
  render();
  showToast("已取消关闭并新建后续，原任务保持未关闭");
}

function saveMeetingFromCreateDialog() {
  el.taskEditForm.querySelectorAll(".field-error").forEach(field => field.classList.remove("field-error"));
  const title = el.taskTitleInput.value.trim();
  if (!title) return showTaskFieldError(el.taskTitleInput, "请填写会议名称");
  ensureMeetingEndDefault();
  const startParts = parseDateTimeLocalParts(el.taskDueDateTime?.value || "");
  const endParts = parseDateTimeLocalParts(el.taskMeetingEndDateTime?.value || "");
  if (!startParts.dateKey || startParts.hour == null) {
    return showTaskFieldError(el.taskDueDateTime, "请填写开始日期时间");
  }
  if (!endParts.dateKey || endParts.hour == null) {
    return showTaskFieldError(el.taskMeetingEndDateTime, "请填写结束日期时间");
  }
  if (endParts.dateKey !== startParts.dateKey) {
    return showTaskFieldError(el.taskMeetingEndDateTime, "会议开始与结束需在同一天");
  }
  const start = Math.max(0, Math.min(21, startParts.hour));
  let end = Math.max(0, Math.min(22, endParts.hour));
  if (endParts.minute > 0 && end < 22) end = Math.min(22, end + 1);
  if (end <= start) return showTaskFieldError(el.taskMeetingEndDateTime, "结束时间必须晚于开始时间");
  const dateKey = startParts.dateKey || state.selectedDate;
  const hangTaskId = String(el.taskParent?.value || "").trim();
  if (hangTaskId) {
    const linked = findTask(hangTaskId)?.task;
    if (!linked) {
      return showTaskFieldError(el.taskParentTrigger || el.taskParent, "请选择有效任务");
    }
    if (TaskStatusPolicy.isEndedStatus?.(linked.status)) {
      return showTaskFieldError(el.taskParentTrigger || el.taskParent, "已结束任务不能挂接");
    }
  }
  const entry = {
    id: crypto.randomUUID(),
    title: title.slice(0, 80),
    entryType: "calendar",
    start,
    end,
    owner: (el.taskOwner?.value || "").trim().slice(0, 80),
    note: plainTextFromDeliveryNote(safeReadRichNote(el.taskBusinessBackground)).slice(0, 800),
    color: "amber",
    taskId: ""
  };
  const taskId = hangTaskId
    ? ensureScheduleLinkedLeafTask(hangTaskId, entry, dateKey)
    : "";
  if (hangTaskId && !taskId) return;
  entry.taskId = taskId;
  getDay(dateKey).entries.push(entry);
  if (taskId) {
    refreshTaskStatusForId(taskId);
    applyInvestmentNoteToTask(taskId, {
      dateKey,
      start: entry.start,
      end: entry.end,
      note: entry.note || "",
      title: entry.title || ""
    });
    focusLinkedTaskFilter(taskId);
  }
  state.listKind = "meeting";
  state.meetingFilter = "all";
  state.taskSubtaskDrafts = [];
  saveData();
  el.taskDialog.close();
  render();
  showToast("会议已添加");
}

function saveTask() {
  el.taskEditForm.querySelectorAll(".field-error").forEach(field => field.classList.remove("field-error"));
  if (isCreateMeetingKind()) return saveMeetingFromCreateDialog();
  if (isAttentionModeUi()) syncAttentionMode("checkbox");
  syncMonthlyRecurringFromPriority();
  const editing = state.editingTaskId ? findTask(state.editingTaskId) : null;
  const monthlySelected = isMonthlyPrioritySelected();
  const dueParts = getTaskDueParts();
  const attentionOnly = isAttentionModeUi() && Boolean(el.taskFollowUpTracking?.checked);
  let businessBackground = "";
  try {
    businessBackground = getRichNoteEditorValue(el.taskBusinessBackground);
  } catch (error) {
    return showTaskFieldError(el.taskBusinessBackground, error?.message || "背景与说明过大，请减少图片后再保存");
  }
  let deliveryNote = editing?.task?.deliveryNote || "";
  if (el.taskDeliveryNote) {
    try {
      deliveryNote = getRichNoteEditorValue(el.taskDeliveryNote);
    } catch (error) {
      return showTaskFieldError(el.taskDeliveryNote, error?.message || "进度说明过大，请减少图片后再保存");
    }
  }
  const payload = {
    title: TaskStatusPolicy.stripTrackingTitleSuffix?.(el.taskTitleInput.value.trim())
      || el.taskTitleInput.value.trim(),
    dueDate: dueParts.dueDate,
    dueTime: dueParts.dueTime,
    owner: el.taskOwner.value.trim() || "未指定",
    parentId: state.lockedTaskParentId || el.taskParent.value,
    category: typeof TaskCategoryPolicy?.normalizeCategory === "function"
      ? TaskCategoryPolicy.normalizeCategory(el.taskCategory?.value, { meeting: false })
      : (el.taskCategory?.value || "work"),
    color: typeof TaskCategoryPolicy?.colorForCategory === "function"
      ? TaskCategoryPolicy.colorForCategory(el.taskCategory?.value || "work")
      : "sage",
    // 仅关注只打标；工作状态与优先级保持用户选择
    priority: resolvePersistedPriority(monthlySelected, editing?.task),
    // 百分比按投入/计划自动算；滑条只读展示，避免手工拖拽盖掉自动进度。
    progress: editing?.task
      ? getTaskProgressBreakdown(editing.task).progress
      : Math.max(0, Math.min(100, Number(el.taskProgress.value) || 0)),
    attentionOnly,
    status: el.taskStatus.value,
    startedAt: "",
    startOverrideAt: "",
    completedAt: fromLocalDateTimeInput(el.taskActualEnd.value),
    businessBackground,
    // Consolidated into businessBackground on save so reopen won't duplicate.
    problemReason: "",
    // 进度说明可编辑（支持富文本与截图）；改期日志也会追加到此。交付拆解仍用下级任务。
    deliveryNote,
    recurrence: monthlySelected ? {
      frequency: "monthly",
      dayOfMonth: dueParts.dueDate ? Number(dueParts.dueDate.slice(-2)) : null,
      until: el.taskRecurringUntil.value
    } : null,
    description: ""
  };
  if (!payload.title) return showTaskFieldError(el.taskTitleInput, "请填写待办名称");
  if (payload.parentId && state.editingTaskId) {
    const tasks = getAllTasks().map(({ task }) => task);
    const invalidParentIds = new Set([state.editingTaskId, ...TaskOptionPolicy.descendantTaskIds({ tasks, parentId: state.editingTaskId })]);
    if (invalidParentIds.has(payload.parentId)) return showTaskFieldError(el.taskParent, "不能选择自己或下级任务作为上级");
  }
  if (payload.dueTime && !payload.dueDate) return showTaskFieldError(el.taskDueDateTime, "填写目标时间时，请同时选择目标日期");
  if (payload.dueDate && !payload.dueTime) payload.dueTime = defaultWorkEndTime();
  if (editing?.task && typeof DueReschedulePolicy?.applyOnSave === "function") {
    const reschedule = DueReschedulePolicy.applyOnSave({
      previousDueDate: editing.task.dueDate || "",
      previousDueTime: editing.task.dueTime || "",
      nextDueDate: payload.dueDate || "",
      nextDueTime: payload.dueTime || "",
      previousCount: editing.task.dueRescheduleCount,
      deliveryNote: plainTextFromDeliveryNote(payload.deliveryNote || ""),
      now: new Date(),
      maxChars: RichNotePolicy?.MAX_TEXT_CHARS || 4000,
      // 与详情框展示一致：缺省时间按下班点比较，避免「仅补上默认 18:00」被当成改期。
      defaultTime: defaultWorkEndTime()
    });
    payload.dueRescheduleCount = reschedule.count;
    if (reschedule.changed) {
      const addedLine = reschedule.noteLine || String(reschedule.deliveryNote || "").split(/\r?\n/).pop() || "";
      if (RichNotePolicy?.containsMarkup?.(payload.deliveryNote || "") && addedLine) {
        const merged = RichNotePolicy.appendRichNote(payload.deliveryNote, addedLine);
        payload.deliveryNote = merged.changed ? merged.value : payload.deliveryNote;
      } else {
        payload.deliveryNote = reschedule.deliveryNote;
      }
      if (el.taskDeliveryNote) setRichNoteEditorValue(el.taskDeliveryNote, payload.deliveryNote);
    }
  } else {
    payload.dueRescheduleCount = Math.max(0, Number(editing?.task?.dueRescheduleCount) || 0);
  }
  if (payload.recurrence && !payload.dueDate) return showTaskFieldError(el.taskDueDateTime, "每月例行任务需要选择首次目标日期");
  if (payload.recurrence && !payload.recurrence.until) {
    return showTaskFieldError(el.taskRecurringUntil, "请选择月度规则有效至哪个月");
  }
  if (payload.recurrence && payload.recurrence.until < payload.dueDate.slice(0, 7)) {
    return showTaskFieldError(el.taskRecurringUntil, "结束月份不能早于首次截止月份");
  }
  const actualStartRaw = String(el.taskActualStart?.value || "").trim();
  const parsedActualStart = fromLocalDateTimeInput(actualStartRaw);
  const editingTaskForStart = state.editingTaskId ? findTask(state.editingTaskId)?.task : null;
  const scheduleInfoForStart = state.editingTaskId ? getTaskScheduleInfo(state.editingTaskId) : null;
  if (parsedActualStart) {
    payload.startedAt = parsedActualStart;
    payload.startOverrideAt = parsedActualStart;
  } else {
    const autoStart = typeof TaskActualStartPolicy?.resolveActualStartIso === "function"
      ? TaskActualStartPolicy.resolveActualStartIso(editingTaskForStart || {}, {
        firstInvestIso: scheduleInfoForStart?.firstStartIso || ""
      })
      : "";
    if (autoStart) payload.startedAt = autoStart;
  }
  if (attentionOnly) {
    payload.attentionOnly = true;
    payload.completedAt = "";
    if (payload.status === TaskStatusPolicy.TRACKING_STATUS || TaskStatusPolicy.isEndedStatus(payload.status)) {
      payload.status = getAutomaticTaskStatusForPayload(state.editingTaskId, payload);
    }
  } else if (payload.completedAt) {
    payload.attentionOnly = false;
    payload.status = "done";
    payload.progress = 100;
  } else if (!TaskStatusPolicy.isEndedStatus(payload.status)) {
    payload.attentionOnly = false;
    payload.status = getAutomaticTaskStatusForPayload(state.editingTaskId, payload);
  }
  const effectiveStartedAt = payload.startedAt || getTaskScheduleInfo(state.editingTaskId)?.firstStartIso || "";
  const actualEndRaw = String(el.taskActualEnd?.value || "").trim();
  const startOrder = typeof ScheduleDayPolicy?.validateStartEndOrder === "function"
    ? ScheduleDayPolicy.validateStartEndOrder({
      startIso: payload.startedAt,
      endIso: payload.completedAt,
      rawStart: actualStartRaw,
      rawEnd: actualEndRaw
    })
    : { ok: true };
  if (!startOrder.ok) return showTaskFieldError(el.taskActualEnd, startOrder.message);
  if (actualEndRaw && !payload.completedAt) {
    return showTaskFieldError(el.taskActualEnd, "实际完成时间格式无法识别，请检查日期与时间");
  }
  if (payload.completedAt || actualEndRaw || payload.status === "done" || payload.status === "closed") {
    const editingTask = state.editingTaskId ? findTask(state.editingTaskId)?.task : null;
    const timeline = taskTimelineValidationContext(editingTask, {
      completedAtIso: payload.completedAt,
      rawInput: actualEndRaw
    });
    if (!timeline.ok) return showTaskFieldError(el.taskActualEnd, timeline.message);
    return promptCompletionTimelineConfirm(timeline, {
      confirmLabel: "仍要保存",
      onProceed: () => commitTaskSaveAfterValidation(payload, { effectiveStartedAt, actualEndRaw, attentionOnly })
    });
  }
  commitTaskSaveAfterValidation(payload, { effectiveStartedAt, actualEndRaw, attentionOnly });
}

function commitTaskSaveAfterValidation(payload, { effectiveStartedAt = "", actualEndRaw = "", attentionOnly = false } = {}) {
  if (payload.status === "in_progress" && !payload.startedAt) {
    payload.startedAt = getTaskScheduleInfo(state.editingTaskId)?.firstStartIso || new Date().toISOString();
  }
  if (["done", "closed"].includes(payload.status) && !payload.completedAt && !actualEndRaw) {
    payload.completedAt = new Date().toISOString();
  }
  if (["done", "closed"].includes(payload.status) && !payload.startedAt) payload.startedAt = effectiveStartedAt;
  if (payload.status === "done") {
    payload.progress = 100;
    payload.attentionOnly = false;
  }
  if (payload.status === "planned" || payload.status === TaskStatusPolicy.TRACKING_STATUS) payload.progress = 0;
  // 进行中：投入推算与手动滑条取较高值，避免旧滑条 0% 盖掉已投入进度。
  if (state.editingTaskId && payload.status === "in_progress") {
    const editing = findTask(state.editingTaskId)?.task;
    const computed = editing
      ? computeScheduleDerivedProgress({ ...editing, status: "in_progress" })
      : null;
    if (computed != null) payload.progress = Math.max(Number(payload.progress) || 0, computed);
  }

  let parentIdForChildren = state.editingTaskId;
  if (state.editingTaskId) {
    const found = findTask(state.editingTaskId);
    if (!found) return;
    if (!["done", "closed"].includes(payload.status)) payload.completedAt = "";
    const lockedCreatedAtIso = found.task.createdAtIso || "";
    const lockedCreatedAt = found.task.createdAt || "";
    Object.assign(found.task, payload);
    if (lockedCreatedAtIso) {
      found.task.createdAtIso = lockedCreatedAtIso;
      if (lockedCreatedAt) found.task.createdAt = lockedCreatedAt;
    }
    found.task.setupIncomplete = false;
    found.task.updatedAt = new Date().toISOString();
    syncLinkedEntriesCategory(found.task.id, payload.category, payload.color);
    const targetTaskDate = payload.dueDate || found.dateKey || state.selectedDate;
    if (found.dateKey !== targetTaskDate) {
      state.data[found.dateKey].tasks = state.data[found.dateKey].tasks.filter(item => item.id !== found.task.id);
      getDay(targetTaskDate).tasks.push(found.task);
    }
    parentIdForChildren = found.task.id;
  } else {
    const newTasks = buildRecurringTasks(payload);
    newTasks.forEach(task => getDay(task.dueDate || state.selectedDate).tasks.push(task));
    parentIdForChildren = newTasks[0]?.id || "";
  }
  createDraftChildTasks(parentIdForChildren, payload.dueDate || state.selectedDate);
  state.taskSubtaskDrafts = [];
  if (pendingSuccessorRollback && state.editingTaskId === pendingSuccessorRollback.successorId) {
    successorDialogCommitted = true;
    pendingSuccessorRollback = null;
  }
  saveData();
  el.taskDialog.close();
  render();
  if (payload.attentionOnly && !payload.dueDate) {
    showToast("已标记关注。补上目标完成日期后，到期当天会红色感叹号提醒", 4200);
  } else {
    showToast(state.editingTaskId ? "待办已更新" :
      payload.recurrence ? "月度规则已建立，本月实例已生成" :
      payload.parentId ? "子计划已建立" : "主计划已建立");
  }
  if (payload.attentionOnly) maybePromptAttentionAlarms();
}

function showTaskFieldError(field, message) {
  field.classList.add("field-error");
  field.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => field.focus({ preventScroll: true }), 180);
  showToast(message);
}

let progressQuickTaskId = "";

function formatProgressStatsHtml(task) {
  if (task?.id) refreshTaskStatusForId(task.id);
  const live = task?.id ? (findTask(task.id)?.task || task) : task;
  const next = getTaskProgressBreakdown(live);
  const pct = Math.max(0, Math.min(100, Number(next.progress) || 0));
  const invested = formatHours(next.investedHours || 0);
  const plan = Number(next.planHours) > 0 ? formatHours(next.planHours) : "—";
  const basis = next.kind === "parent"
    ? "进度 = 自身+下级投入 ÷ 下级预计/排期工时合计（不按日历天数重复计）"
    : (getTaskEstimateHours(live) > 0
      ? "进度 = 实际投入 ÷ 任务预计工时"
      : "进度 = 实际投入 ÷ 本任务已排期工时（请先排进日程；并行任务互不抢同一天的 8 小时）");
  return `<strong>${pct}%</strong>
    <span>投入 ${escapeHtml(invested)} / 计划 ${escapeHtml(plan)}</span>
    <small>${escapeHtml(basis)}；未关闭最高 95%</small>`;
}

function openProgressQuickUpdate(task) {
  if (!canOpenProgressQuickUpdate(task) || !el.progressQuickDialog) return;
  progressQuickTaskId = task.id;
  if (el.progressQuickTitle) el.progressQuickTitle.textContent = task.title || "更新进度";
  if (el.progressQuickStats) el.progressQuickStats.innerHTML = formatProgressStatsHtml(task);
  setRichNoteEditorValue(el.progressQuickNote, "");
  const preview = typeof TaskWorkPolicy?.recentProgressPreview === "function"
    ? TaskWorkPolicy.recentProgressPreview(summaryTextFromRichNote(task.deliveryNote || ""), 3)
    : [];
  if (el.progressQuickHistory) {
    if (preview.length) {
      el.progressQuickHistory.hidden = false;
      el.progressQuickHistory.innerHTML = `<span>最近记录</span><pre>${escapeHtml(preview.join("\n"))}</pre>`;
    } else {
      el.progressQuickHistory.hidden = true;
      el.progressQuickHistory.innerHTML = "";
    }
  }
  el.progressQuickDialog.showModal();
  setTimeout(() => el.progressQuickNote?.focus?.(), 40);
}

function saveProgressQuickUpdate() {
  const found = findTask(progressQuickTaskId);
  if (!found?.task) {
    el.progressQuickDialog?.close();
    progressQuickTaskId = "";
    return;
  }
  let noteHtml = "";
  try {
    noteHtml = getRichNoteEditorValue(el.progressQuickNote);
  } catch (error) {
    showToast(error?.message || "本次进度说明过大，请减少图片后重试");
    return;
  }
  if (!noteHtml || (RichNotePolicy?.isEffectivelyEmpty?.(noteHtml))) {
    showToast("请填写本次进度说明");
    el.progressQuickNote?.focus?.();
    return;
  }
  const appended = appendRichProgressNote(found.task.deliveryNote || "", noteHtml, new Date());
  updateTaskRecords(found.task.id, task => {
    if (appended.changed) task.deliveryNote = appended.deliveryNote;
  });
  refreshTaskStatusForId(found.task.id);
  saveData();
  el.progressQuickDialog.close();
  progressQuickTaskId = "";
  render();
  showToast("已追加本次进度说明；百分比按投入/计划自动计算");
}

function openProgressReview() {
  const allTasks = getAllTasks().map(({ task }) => task);
  const isActive = task => task.status === "in_progress";
  const isAttention = task => Boolean(
    TaskStatusPolicy.isAttentionOnly?.(task)
    || TaskStatusPolicy.isTrackingStatus?.(task)
  );
  const isPlanned = task => task.status === "planned" && !isAttention(task);
  const hasInvestedWork = task => taskHasWorkHistory(task.id) || getTaskDuration(task.id) > 0;
  const activeTasks = TodoListPolicy.progressReviewCandidates({
    tasks: allTasks,
    hasChildTasks,
    isActive,
    isAttention,
    isPlanned,
    hasInvestedWork,
    sortBy: (a, b) => {
      const rank = task => {
        if (isAttention(task)) return 0;
        if (isActive(task)) return 1;
        return 2;
      };
      return rank(a) - rank(b)
        || `${a.dueDate || ""} ${a.dueTime || ""}`.localeCompare(`${b.dueDate || ""} ${b.dueTime || ""}`)
        || String(a.title || "").localeCompare(String(b.title || ""));
    }
  });

  if (el.progressReviewSearch) el.progressReviewSearch.value = "";
  el.progressReviewList.innerHTML = "";
  if (!activeTasks.length) {
    el.progressReviewList.innerHTML = `<div class="empty-state">当前没有可更新的叶子任务<br>可更新：进行中、待跟踪/仅关注、计划中（含无投入）<br>父计划不在此列表</div>`;
    setProgressReviewActionsDisabled(true);
    if (el.progressReviewCount) el.progressReviewCount.textContent = "0";
  } else {
    setProgressReviewActionsDisabled(false);
    activeTasks.forEach(task => {
      refreshTaskStatusForId(task.id);
      const live = findTask(task.id)?.task || task;
      const parentPath = TaskOptionPolicy.hierarchyMeta({ task: live, tasks: allTasks }).parentPath;
      const breakdown = getTaskProgressBreakdown(live);
      const invested = breakdown.investedHours || 0;
      const kindLabel = isAttention(live)
        ? "待跟踪"
        : (isActive(live) ? (invested > 0 ? "进行中·有投入" : "进行中·无投入") : "计划中");
      const card = document.createElement("section");
      card.className = "progress-review-card";
      card.dataset.taskId = live.id;
      card.dataset.searchText = [
        live.title,
        live.owner,
        parentPath,
        plainTextFromDeliveryNote(live.deliveryNote || ""),
        kindLabel
      ].join(" ");
      const planLabel = Number(breakdown.planHours) > 0 ? formatHours(breakdown.planHours) : "—";
      const metaParts = [
        `截止 ${formatDue(live)}`,
        Number(live.dueRescheduleCount) > 0 ? `改期 ${Number(live.dueRescheduleCount)} 次` : "",
        live.owner ? `责任人 ${live.owner}` : "",
        parentPath ? `归属 ${parentPath}` : "",
        `投入 ${formatHours(invested)}`,
        `排期/预计 ${planLabel}`,
        `自动 ${Math.max(0, Math.min(100, Number(breakdown.progress) || 0))}%`
      ].filter(Boolean);
      const preview = typeof TaskWorkPolicy?.recentProgressPreview === "function"
        ? TaskWorkPolicy.recentProgressPreview(plainTextFromDeliveryNote(live.deliveryNote || ""), 2)
        : [];
      card.innerHTML = `
        <div class="review-head">
          <h4>${escapeHtml(live.title)}</h4>
          <span class="review-kind">${escapeHtml(kindLabel)}</span>
        </div>
        <div class="review-meta">${metaParts.map(part => `<span>${escapeHtml(part)}</span>`).join("")}</div>
        ${preview.length ? `<div class="review-history" title="最近进度说明">${escapeHtml(preview.join(" · "))}</div>` : ""}
        <div class="review-note-label rich-note-field">
          <span class="rich-note-field-label">本次说明</span>
          <div class="review-delivery-note rich-note-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="本次说明" data-rich-toolbar="1" data-placeholder="写完保存即追加；支持加粗、列表与粘贴截图；不改历史"></div>
        </div>`;
      el.progressReviewList.appendChild(card);
      bindRichNoteEditor(card.querySelector(".review-delivery-note"));
    });
  }
  filterProgressReviewCards();
  el.progressReviewDialog.showModal();
  requestAnimationFrame(() => {
    if (el.progressReviewScroll) el.progressReviewScroll.scrollTop = 0;
    el.progressReviewSearch?.focus?.();
  });
}

function filterProgressReviewCards() {
  const query = String(el.progressReviewSearch?.value || "").trim();
  const cards = [...(el.progressReviewList?.querySelectorAll(".progress-review-card") || [])];
  let visible = 0;
  cards.forEach(card => {
    const task = { title: card.dataset.searchText || "" };
    const show = typeof TodoListPolicy?.matchesProgressReviewQuery === "function"
      ? TodoListPolicy.matchesProgressReviewQuery(task, query)
      : !query || String(card.dataset.searchText || "").toLowerCase().includes(query.toLowerCase());
    card.classList.toggle("is-filtered-out", !show);
    if (show) visible += 1;
  });
  if (el.progressReviewCount) {
    el.progressReviewCount.textContent = cards.length
      ? (query ? `${visible}/${cards.length}` : String(cards.length))
      : "0";
  }
  const empty = el.progressReviewList?.querySelector(".progress-review-filter-empty");
  if (empty) empty.remove();
  if (cards.length && visible === 0) {
    const tip = document.createElement("div");
    tip.className = "empty-state progress-review-filter-empty";
    tip.textContent = "没有匹配的任务，试试改关键词";
    el.progressReviewList.appendChild(tip);
  }
  setProgressReviewActionsDisabled(cards.length === 0);
}

function setProgressReviewActionsDisabled(disabled) {
  const submit = el.progressReviewForm?.querySelector('button[type="submit"]');
  if (submit) submit.disabled = disabled;
  if (el.progressReviewApplyButton) el.progressReviewApplyButton.disabled = disabled;
}

function saveProgressReview({ closeDialog = true } = {}) {
  const now = new Date();
  const nowIso = now.toISOString();
  const savedCards = [];
  let overflowError = "";
  el.progressReviewList.querySelectorAll(".progress-review-card").forEach(card => {
    const found = findTask(card.dataset.taskId);
    if (!found) return;
    const noteField = card.querySelector(".review-delivery-note");
    let noteHtml = "";
    try {
      noteHtml = noteField?.isContentEditable
        ? getRichNoteEditorValue(noteField)
        : String(noteField?.value || "").trim();
    } catch (error) {
      overflowError = error?.message || "本次说明过大，请减少图片后重试";
      return;
    }
    if (!noteHtml || RichNotePolicy?.isEffectivelyEmpty?.(noteHtml)) return;
    const appended = appendRichProgressNote(found.task.deliveryNote || "", noteHtml, now);
    if (appended.changed) {
      updateTaskRecords(found.task.id, task => {
        task.deliveryNote = appended.deliveryNote;
      });
    }
    refreshTaskStatusForId(found.task.id);
    found.task.updatedAt = nowIso;
    savedCards.push(card);
  });
  if (overflowError) {
    showToast(overflowError);
    return;
  }
  if (!savedCards.length) {
    showToast("请先填写至少一条本次说明");
    const firstNote = el.progressReviewList?.querySelector(
      ".progress-review-card:not(.is-filtered-out) .review-delivery-note"
    );
    try { firstNote?.focus?.(); } catch { /* ignore */ }
    return;
  }
  saveData();
  if (closeDialog) {
    el.progressReviewDialog.close();
    render();
    showToast(`已保存 ${savedCards.length} 条并关闭：说明已追加，进度按投入/计划自动计算`);
    return;
  }
  // 不关闭：本次已写说明的条目从当前列表移除；下次打开更新进度再全量列出。
  savedCards.forEach(card => card.remove());
  const remaining = el.progressReviewList?.querySelectorAll(".progress-review-card") || [];
  if (!remaining.length) {
    el.progressReviewList.innerHTML = `<div class="empty-state">本轮已全部更新完<br>关闭后再次打开「更新进度」可继续批量填写</div>`;
  }
  filterProgressReviewCards();
  render();
  if (el.progressReviewDialog && !el.progressReviewDialog.open) {
    try { el.progressReviewDialog.showModal(); } catch { /* ignore */ }
  }
  showToast(
    remaining.length
      ? `已更新 ${savedCards.length} 条，本轮列表还剩 ${remaining.length} 条可继续写`
      : `已更新 ${savedCards.length} 条，本轮列表已清空`
  );
}

function formatDateTime(iso) {
  const date = new Date(iso);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatTaskCreatedAtDisplay(task) {
  const storageDateKey = task?.id ? findTask(task.id)?.dateKey || "" : "";
  const iso = typeof TodoListPolicy?.resolveTaskCreatedAtIso === "function"
    ? TodoListPolicy.resolveTaskCreatedAtIso(task, { storageDateKey })
    : "";
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return formatDateTimeDisplay(
    toDateKey(date),
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  );
}

function syncTaskCreatedAtDisplay(task) {
  const show = Boolean(task?.id);
  el.taskCreatedAtField?.classList.toggle("hidden", !show);
  el.taskCreatedStatusRow?.classList.toggle("has-created-at", show);
  if (!el.taskCreatedAtDisplay) return;
  if (!show) {
    el.taskCreatedAtDisplay.value = "";
    return;
  }
  const text = formatTaskCreatedAtDisplay(task);
  el.taskCreatedAtDisplay.value = text || "—";
}

function includeClosedTaskInTodoList(task, allTasks) {
  if (!isSupersededClosedWorkTask(task, allTasks)) return true;
  return TaskStatusPolicy.isEndedStatus(task?.status);
}

function deleteTaskById(taskId, { closeDialog = false } = {}) {
  const found = findTask(taskId);
  if (!found) return false;
  const pending = pendingSuccessorRollback?.successorId === found.task.id
    ? pendingSuccessorRollback
    : null;
  if (pending) {
    successorDialogCommitted = true;
    pendingSuccessorRollback = null;
    parentReviewPausedForFollowUp = false;
    restoreTaskFromCloseSnapshot(pending.sourceId, pending.snapshot || {});
  }
  getAllTasks().forEach(({ task }) => {
    if (task.parentId === found.task.id) task.parentId = "";
  });
  state.data[found.dateKey].tasks = state.data[found.dateKey].tasks.filter(task => task.id !== found.task.id);
  rememberRemovedTaskIds([found.task.id]);
  Object.entries(state.data || {}).forEach(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return;
    (day.entries || []).forEach(entry => {
      if (entry.taskId === found.task.id) entry.taskId = "";
    });
  });
  saveData();
  if (closeDialog && el.taskDialog?.open) el.taskDialog.close();
  if (state.editingTaskId === taskId) state.editingTaskId = null;
  render();
  showToast(pending
    ? "已取消后续并恢复原任务为未关闭"
    : "待办已删除，原有日程记录已保留");
  return true;
}

function confirmDeleteTask(task) {
  if (!task?.id) return false;
  const childCount = getChildTasks(task.id).length;
  const message = childCount
    ? `确定删除「${task.title}」？\n其下 ${childCount} 个子任务将变为顶层任务；关联日程会保留但取消挂接。`
    : `确定删除「${task.title}」？\n关联日程会保留但取消挂接。`;
  void appConfirm({
    title: "删除任务",
    message,
    confirmLabel: "删除",
    danger: true
  }).then(ok => {
    if (!ok) return;
    deleteTaskById(task.id, { closeDialog: state.editingTaskId === task.id });
  });
  return true;
}

function deleteEditingTask() {
  const found = findTask(state.editingTaskId);
  if (!found) return;
  confirmDeleteTask(found.task);
}

function openNewChildTaskFromGantt(parentTask) {
  if (!parentTask?.id) return;
  openTaskDialog(null, { parentId: parentTask.id, lockParent: true });
}

function cancelEditingEntry() {
  if (!state.editingEntryId) return;
  const dateKey = state.editingEntryDateKey || state.selectedDate;
  const day = getDay(dateKey);
  const deleted = day.entries.find(entry => entry.id === state.editingEntryId);
  if (!deleted) {
    showToast("未找到要取消的日程");
    return;
  }
  day.entries = day.entries.filter(entry => entry.id !== state.editingEntryId);
  if (deleted?.taskId) {
    const linked = findTask(deleted.taskId)?.task;
    if (linked && !["done", "closed"].includes(linked.status)) {
      applyAutomaticTaskStatus(linked);
      linked.updatedAt = new Date().toISOString();
    }
  }
  state.editingEntryId = null;
  state.editingEntryDateKey = null;
  saveData();
  el.entryDialog.close();
  render();
  showToast("已取消日程安排，关联待办已回到待办栏");
}

function clearProjectGanttChrome() {
  if (!el.projectGanttChrome) return;
  el.projectGanttChrome.innerHTML = "";
  el.projectGanttChrome.classList.add("hidden");
}

function ensureProjectGanttToolbar(statusProjects = [], ganttView = getGanttViewConfig()) {
  const existing = el.projectGanttChrome?.querySelector?.(".project-gantt-toolbar");
  if (existing) {
    existing.querySelectorAll(".project-scale-switcher button").forEach(button => {
      button.classList.toggle("active", button.dataset.scale === state.projectScale);
    });
    const search = existing.querySelector("[data-gantt-search]");
    const query = state.taskListSearch || "";
    if (search && search.value !== query) search.value = query;
    el.projectGanttChrome.classList.remove("hidden");
    return existing;
  }
  return mountProjectGanttToolbar(statusProjects, ganttView);
}

function mountProjectGanttToolbar(statusProjects = [], ganttView = getGanttViewConfig()) {
  const toolbar = document.createElement("div");
  toolbar.className = "project-gantt-toolbar";
  toolbar.innerHTML = `<div class="project-gantt-toolbar-main">
      <strong>甘特粒度</strong>
      <div class="project-scale-switcher">
        <button type="button" data-scale="day">日</button>
        <button type="button" data-scale="week">周</button>
        <button type="button" data-scale="month">月</button>
        <button type="button" data-scale="quarter">季</button>
        <button type="button" data-scale="year">年</button>
      </div>
      <div class="gantt-period-nav" role="group" aria-label="时间窗口">
        <button type="button" class="gantt-period-button" data-period="past" title="${escapeHtml(ganttAxisNavTitle(state.projectScale, "past"))}">‹</button>
        <button type="button" class="gantt-period-button is-today" data-period="today" title="回到今天">今天</button>
        <button type="button" class="gantt-period-button" data-period="future" title="${escapeHtml(ganttAxisNavTitle(state.projectScale, "future"))}">›</button>
      </div>
      <label class="gantt-toolbar-search">
        <input type="search" data-gantt-search autocomplete="off" placeholder="搜索任务…/@人员" aria-label="在甘特图中搜索任务，或 @人员" title="与左侧搜索相同；匹配任务会高亮显示，上级任务保留为上下文" value="${escapeHtml(state.taskListSearch || "")}"/>
      </label>
    </div>
    <div class="gantt-legend">
      <span><i class="legend-span"></i>起止区间</span>
      <span><i class="legend-invested"></i>实际投入</span>
      <span><i class="legend-meeting"></i>会议投入</span>
      <span><i class="legend-end"></i>结束</span>
      <span><i class="legend-cutoff"></i>目标截止</span>
      <span><i class="legend-today"></i>今天</span>
    </div>`;
  toolbar.querySelectorAll(".project-scale-switcher button").forEach(button => {
    button.classList.toggle("active", button.dataset.scale === state.projectScale);
    button.addEventListener("click", () => {
      state.projectScale = button.dataset.scale;
      state.projectAnchorDate = toDateKey(new Date());
      state.projectViewNeedsAnchor = true;
      state.projectWindowStart = null;
      state.projectWindowEnd = null;
      state.projectGanttLastExtend = null;
      state.projectScrollLeft = 0;
      renderSchedule();
    });
  });
  toolbar.querySelectorAll("[data-period]").forEach(button => {
    button.addEventListener("click", () => {
      if (button.dataset.period === "today") jumpProjectGanttToToday();
      else shiftProjectGanttWindow(button.dataset.period === "past" ? "past" : "future");
    });
  });
  bindGanttFilterPanel(toolbar, statusProjects, ganttView);
  bindGanttColumnsPanel(toolbar, ganttView);
  bindGanttSettingsPanel(toolbar, ganttView);
  bindGanttArrangePanel(toolbar);
  bindGanttToolbarSearch(toolbar);
  el.projectGanttChrome.innerHTML = "";
  el.projectGanttChrome.appendChild(toolbar);
  el.projectGanttChrome.classList.remove("hidden");
  return toolbar;
}

function getTaskListOwnerSearch() {
  const query = (state.taskListSearch || el.taskListSearch?.value || "").trim();
  return TaskOptionPolicy.parseOwnerSearchQuery?.(query) || { ownerTokens: [], textQuery: query, textTokens: [] };
}

function hasTaskListSearchQuery(ownerSearch = getTaskListOwnerSearch()) {
  return Boolean(ownerSearch.textQuery || ownerSearch.ownerTokens?.length);
}

function buildGanttSearchMatcher(tasks = getAllTasks().map(({ task }) => task)) {
  const ownerSearch = getTaskListOwnerSearch();
  if (!hasTaskListSearchQuery(ownerSearch)) {
    return { hasSearch: false, ownerSearch, matchIds: new Set(), matchesTask: () => true };
  }
  let candidates = uniqueTasks(tasks);
  if (ownerSearch.textQuery) {
    candidates = TaskOptionPolicy.searchTaskCandidates({
      tasks: candidates,
      query: ownerSearch.textQuery,
      selectedId: "",
      includeEnded: true,
      isHiddenFutureRecurringInstance: task => isHiddenRecurringCatalogInstance(task),
      statusText: task => statusLabel(task.status),
      dateText: task => task.dueDate || "未计划"
    }).map(item => item.task);
  }
  if (ownerSearch.ownerTokens?.length) {
    candidates = candidates.filter(task =>
      TaskOptionPolicy.matchesOwnerTokens?.(task.owner, ownerSearch.ownerTokens)
    );
  }
  const matchIds = new Set(candidates.map(task => task.id).filter(Boolean));
  return {
    hasSearch: true,
    ownerSearch,
    matchIds,
    matchesTask: task => Boolean(task?.id && matchIds.has(task.id))
  };
}

function meetingMatchesGanttSearch(meeting, searchMatcher) {
  if (!searchMatcher?.hasSearch) return true;
  const linkedId = String(meeting?.linkedTaskId || "").trim();
  if (linkedId && searchMatcher.matchIds.has(linkedId)) return true;
  const textQuery = searchMatcher.ownerSearch?.textQuery || "";
  if (!textQuery) return false;
  const keywords = TaskOptionPolicy.normalizeSearchText(textQuery).split(" ").filter(Boolean);
  if (!keywords.length) return false;
  const searchable = TaskOptionPolicy.normalizeSearchText(meeting?.title || "");
  return keywords.every(keyword => searchable.includes(keyword));
}

function syncTaskListSearchFromGantt(value = "") {
  state.taskListSearch = value;
  if (el.taskListSearch && el.taskListSearch.value !== value) el.taskListSearch.value = value;
  el.taskSearchWrap?.classList.toggle("has-query", Boolean(String(value || "").trim()));
}

function bindGanttToolbarSearch(toolbar) {
  const input = toolbar?.querySelector?.("[data-gantt-search]");
  if (!input) return;
  const commitSearchRender = () => {
    const selectionStart = input.selectionStart;
    renderProjectSurface();
    const next = el.projectGanttChrome?.querySelector?.("[data-gantt-search]");
    next?.focus({ preventScroll: true });
    if (selectionStart !== null && next) next.setSelectionRange(selectionStart, selectionStart);
  };
  input.addEventListener("input", () => {
    syncTaskListSearchFromGantt(input.value);
    clearTimeout(ganttSearchTimer);
    ganttSearchTimer = setTimeout(commitSearchRender, 280);
  });
  input.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (!(input.value || "").trim()) return;
    syncTaskListSearchFromGantt("");
    clearTimeout(ganttSearchTimer);
    commitSearchRender();
  });
}

function renderProjectSurface() {
  invalidateTaskScheduleEntriesIndex();
  renderTasks();
  renderSchedule();
}

function renderSchedule() {
  el.timeline.className = "timeline";
  // Week view sets an inline column count; clear it so day/month/project regain CSS layout.
  el.timeline.style.gridTemplateColumns = "";
  el.timeline.style.minHeight = "";
  if (state.taskView !== "project") {
    el.projectGanttScroll = null;
    el.projectGanttChartTrack = null;
    el.projectGanttDaysTrack = null;
    clearProjectGanttChrome();
  }
  if (state.taskView === "project") return renderProjectSchedule();
  if (state.taskView === "week") return renderWeekSchedule();
  if (state.taskView === "month") return renderMonthSchedule();
  renderDayTimeline();
}

let allCalendarEntriesCache = null;
let calendarMeetingSummariesCache = null;

function invalidateCalendarEntryCaches() {
  allCalendarEntriesCache = null;
  calendarMeetingSummariesCache = null;
}

function getAllCalendarEntries() {
  if (allCalendarEntriesCache) return allCalendarEntriesCache;
  allCalendarEntriesCache = Object.entries(state.data).flatMap(([dateKey, day]) =>
    (day.entries || [])
      .filter(entry => entry.entryType === "calendar" || !entry.taskId)
      .map(entry => ({ dateKey, entry }))
  ).sort((a, b) => `${a.dateKey} ${a.entry.start}`.localeCompare(`${b.dateKey} ${b.entry.start}`));
  return allCalendarEntriesCache;
}

function resolveMeetingLinkedTaskId(entries = []) {
  const counts = new Map();
  (entries || []).forEach(({ entry }) => {
    const id = String(entry?.taskId || "").trim();
    if (!id) return;
    counts.set(id, (counts.get(id) || 0) + 1);
  });
  if (!counts.size) return "";
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

function getCalendarMeetingSummaries() {
  if (calendarMeetingSummariesCache) return calendarMeetingSummariesCache;
  const groups = new Map();
  getAllCalendarEntries().forEach(({ dateKey, entry }) => {
    const title = String(entry.title || "").trim();
    if (!TodoListPolicy.hasDisplayTitle(title)) return;
    const linkedTaskId = String(entry.taskId || "").trim();
    const key = `${TodoListPolicy.normalizeTitle(title)}::${linkedTaskId}`;
    const current = groups.get(key) || { title, linkedTaskId, entries: [], totalHours: 0 };
    current.entries.push({ dateKey, entry });
    current.totalHours += getEntryInvestedHours(dateKey, entry);
    if (!current.linkedTaskId && linkedTaskId) current.linkedTaskId = linkedTaskId;
    groups.set(key, current);
  });
  const summaries = [...groups.values()]
    .map(meeting => ({
      ...meeting,
      linkedTaskId: meeting.linkedTaskId || resolveMeetingLinkedTaskId(meeting.entries)
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "zh-CN") || String(a.linkedTaskId).localeCompare(String(b.linkedTaskId)));
  calendarMeetingSummariesCache = summaries;
  return calendarMeetingSummariesCache;
}

function appendGanttRowPair(labelContainer, chartContainer, pair) {
  if (!pair?.labelRow || !pair?.chartRow) return;
  labelContainer.appendChild(pair.labelRow);
  chartContainer.appendChild(pair.chartRow);
}

function appendGanttGroupHeading(labelContainer, chartContainer, group, onToggle) {
  const collapsed = state.ganttCollapsedGroups.has(group.status);
  const depth = Math.max(0, Number(group.depth) || 0);
  const heading = document.createElement("button");
  heading.className = "project-gantt-group-heading";
  heading.type = "button";
  heading.style.setProperty("--group-depth", String(depth));
  heading.dataset.depth = String(depth);
  heading.innerHTML = `<strong><span class="gantt-fold-toggle${collapsed ? " is-collapsed" : ""}" aria-hidden="true"></span>${escapeHtml(group.label)}</strong><span>${group.count} 项</span>`;
  heading.addEventListener("click", onToggle);
  labelContainer.appendChild(heading);
  const spacer = document.createElement("div");
  spacer.className = "project-gantt-group-chart-spacer";
  spacer.style.setProperty("--group-depth", String(depth));
  spacer.dataset.depth = String(depth);
  chartContainer.appendChild(spacer);
  return !collapsed;
}

function getSavedGanttArrangeConfig() {
  if (!state.ganttArrangeConfig) {
    state.ganttArrangeConfig = typeof GanttArrangePolicy?.loadConfig === "function"
      ? GanttArrangePolicy.loadConfig()
      : null;
  }
  return state.ganttArrangeConfig || GanttArrangePolicy?.defaultConfig?.() || {
    dimensions: [
      { id: "taskTree", enabled: true },
      { id: "taskStatus", enabled: true },
      { id: "owner", enabled: false },
      { id: "priority", enabled: false }
    ],
    treeDepth: null
  };
}

function getGanttArrangeConfig() {
  if (state.ganttArrangePreview) {
    return typeof GanttArrangePolicy?.normalizeConfig === "function"
      ? GanttArrangePolicy.normalizeConfig(state.ganttArrangePreview)
      : state.ganttArrangePreview;
  }
  return getSavedGanttArrangeConfig();
}

function saveGanttArrangeConfig(config) {
  state.ganttArrangePreview = null;
  state.ganttArrangeConfig = typeof GanttArrangePolicy?.saveConfig === "function"
    ? GanttArrangePolicy.saveConfig(config)
    : config;
  return state.ganttArrangeConfig;
}

function meetingPhaseBucket(meeting) {
  const now = new Date();
  const phases = (meeting?.entries || []).map(({ dateKey, entry }) => getMeetingPhase({
    dateKey,
    start: entry?.start,
    end: entry?.end
  }, now));
  if (phases.includes("in_progress")) return "in_progress";
  if (phases.length && phases.every(phase => phase === "ended")) return "ended";
  if (phases.includes("planned")) return "planned";
  return "planned";
}

function resolveMeetingCategory(meeting = {}) {
  const counts = new Map();
  (meeting.entries || []).forEach(({ entry }) => {
    const linkedTask = entry?.taskId ? findTask(entry.taskId)?.task : null;
    const category = typeof TaskCategoryPolicy?.resolveEntryCategory === "function"
      ? TaskCategoryPolicy.resolveEntryCategory(entry, linkedTask)
      : (entry?.category || "meeting");
    counts.set(category, (counts.get(category) || 0) + 1);
  });
  if (!counts.size) return "meeting";
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0][0];
}

/** Linked meetings already paint on their task row (meetingSegments); skip a second gantt row. */
function meetingGanttRowSuppressed(meeting) {
  const linkedId = String(
    meeting?.linkedTaskId || resolveMeetingLinkedTaskId(meeting?.entries) || ""
  ).trim();
  if (!linkedId) return false;
  return Boolean(findTask(linkedId)?.task);
}

function meetingGanttRowId(meeting, parentTaskId = "") {
  const title = String(meeting?.title || "").trim();
  const parentId = String(
    parentTaskId
    || meeting?.linkedTaskId
    || resolveMeetingLinkedTaskId(meeting?.entries)
    || ""
  ).trim();
  return `meeting:${TodoListPolicy.normalizeTitle(title)}:${parentId || "root"}`;
}

function findMeetingSummaryByGanttRowId(rowId) {
  const id = String(rowId || "").trim();
  if (!id.startsWith("meeting:")) return null;
  return getCalendarMeetingSummaries().find(meeting => meetingGanttRowId(meeting) === id) || null;
}

function entryIdsForMeetingSummary(meeting) {
  return (meeting?.entries || []).map(({ entry }) => String(entry?.id || "").trim()).filter(Boolean);
}

function buildMeetingArrangeRows(meetings = []) {
  return meetings.map(meeting => {
    const owners = [...new Set(
      (meeting.entries || [])
        .map(({ entry }) => String(entry?.owner || "").trim())
        .filter(Boolean)
    )];
    const phase = meetingPhaseBucket(meeting);
    const status = phase === "ended" ? "done" : phase;
    const category = resolveMeetingCategory(meeting);
    const color = typeof TaskCategoryPolicy?.colorForCategory === "function"
      ? TaskCategoryPolicy.colorForCategory(category)
      : "#AA7B39";
    const parentTaskId = String(meeting.linkedTaskId || resolveMeetingLinkedTaskId(meeting.entries) || "").trim();
    const rowId = meetingGanttRowId(meeting, parentTaskId);
    return {
      kind: "meeting",
      meeting,
      parentTaskId,
      task: {
        id: rowId,
        title: meeting.title,
        status,
        owner: owners[0] || "未指定",
        priority: "general_daily",
        category,
        color,
        parentId: parentTaskId
      },
      rootId: parentTaskId || "",
      isParent: false,
      depth: 0,
      projectStatus: phase,
      projectStatusLabel: "",
      descendantTasks: [],
      progress: null,
      collapsed: false
    };
  });
}

function buildGanttArrangeSections(projects, meetings = []) {
  const allMeetingRows = buildMeetingArrangeRows(meetings);
  const linkedMeetingRows = allMeetingRows.filter(row => row.parentTaskId);
  const unlinkedMeetingRows = allMeetingRows.filter(row => !row.parentTaskId);
  const decorateRows = rows => (rows || []).map(row => {
    if (row.kind === "meeting") {
      return { ...row, progress: null, collapsed: false };
    }
    const isParent = Boolean(row.isParent || getChildTasks(row.task?.id).length);
    return {
      ...row,
      isParent,
      progress: isParent ? resolveGanttRowProgress(row.task, { isParent: true }).progress : null,
      collapsed: isParent
        ? state.projectCollapsedSections.has(row.task.id) || state.projectCollapsedTasks.has(row.task.id)
        : state.projectCollapsedTasks.has(row.task.id)
    };
  });
  const decorateSection = section => ({
    ...section,
    rows: decorateRows(section.rows),
    children: (section.children || []).map(decorateSection)
  });
  const attachLinkedMeetings = sections => {
    if (!linkedMeetingRows.length || typeof GanttArrangePolicy?.attachMeetingRowsUnderTasks !== "function") {
      return { sections, leftovers: linkedMeetingRows };
    }
    const leftovers = GanttArrangePolicy.attachMeetingRowsUnderTasks(sections, linkedMeetingRows, {
      collapsedSections: state.projectCollapsedSections,
      collapsedTasks: state.projectCollapsedTasks
    });
    return { sections, leftovers };
  };
  const ganttRowCollapseFlag = (taskId, isParent) => {
    if (!taskId) return false;
    if (isParent) {
      return state.projectCollapsedSections.has(taskId) || state.projectCollapsedTasks.has(taskId);
    }
    return state.projectCollapsedTasks.has(taskId);
  };
  const applyGanttCollapseToSections = (sections = []) => sections.map(section => {
    const next = {
      ...section,
      rows: (section.rows || []).map(row => {
        if (row.kind === "meeting") return row;
        const taskId = row.task?.id;
        const isParent = Boolean(row.isParent || (taskId && getChildTasks(taskId).length));
        return {
          ...row,
          isParent,
          collapsed: ganttRowCollapseFlag(taskId, isParent)
        };
      }),
      children: applyGanttCollapseToSections(section.children || [])
    };
    if (section.parentRow?.task?.id) {
      next.parentRow = {
        ...section.parentRow,
        collapsed: ganttRowCollapseFlag(section.parentRow.task.id, true)
      };
    }
    return next;
  });
  const appendFlatMeetings = (sections, meetingRows) => {
    if (!meetingRows.length) return sections;
    const byStatus = new Map(sections.map(section => [section.status || section.key, section]));
    meetingRows.forEach(row => {
      const key = row.projectStatus || "planned";
      if (!byStatus.has(key)) {
        const section = {
          key,
          status: key,
          label: GanttArrangePolicy?.statusLabel?.(key) || key,
          rows: [],
          children: []
        };
        byStatus.set(key, section);
        sections.push(section);
      }
      byStatus.get(key).rows.push(row);
    });
    return sections;
  };

  if (typeof GanttArrangePolicy?.buildSections !== "function") {
    const taskSections = projectStatusGroups(projects)
      .filter(group => group.projects.length)
      .map(group => ({
        key: group.status,
        status: group.status,
        label: group.label,
        rows: group.projects.flatMap(project => {
          const progress = resolveGanttRowProgress(project.parent, { isParent: true }).progress;
          if (ProjectCollapsePolicy.shouldRenderSingleRow(project)) {
            const parentHasChildren = getChildTasks(project.parent.id).length > 0;
            return [{
              task: project.parent,
              rootId: project.parent.id,
              isParent: parentHasChildren,
              depth: 0,
              progress: parentHasChildren ? progress : null
            }];
          }
          const sectionCollapsed = state.projectCollapsedSections.has(project.parent.id);
          const rows = [{
            task: project.parent,
            rootId: project.parent.id,
            isParent: true,
            depth: 0,
            progress,
            collapsed: sectionCollapsed,
            projectStatusLabel: projectStatusLabel(project.status)
          }];
          if (!sectionCollapsed) {
            ProjectCollapsePolicy.visibleTreeItems({
              tasks: project.children,
              collapsedIds: state.projectCollapsedTasks
            }).forEach(task => {
              let depth = 1;
              let current = task;
              const visited = new Set();
              while (current?.parentId && current.parentId !== project.parent.id && !visited.has(current.id)) {
                visited.add(current.id);
                depth += 1;
                current = (project.children || []).find(item => item.id === current.parentId) || null;
                if (!current) break;
              }
              rows.push({
                task,
                rootId: project.parent.id,
                isParent: getChildTasks(task.id).length > 0,
                depth,
                progress: getChildTasks(task.id).length
                  ? resolveGanttRowProgress(task, { isParent: true }).progress
                  : null
              });
            });
          }
          return rows;
        }),
        children: []
      }));
    const collapsedTaskSections = applyGanttCollapseToSections(taskSections);
    const attached = attachLinkedMeetings(collapsedTaskSections);
    const withMeetings = appendFlatMeetings(attached.sections, [...unlinkedMeetingRows, ...attached.leftovers]);
    return withMeetings.map(decorateSection).filter(section =>
      (section.rows || []).length || (section.children || []).length
    );
  }

  const sections = GanttArrangePolicy.buildSections({
    projects,
    config: getGanttArrangeConfig(),
    collapsedSections: state.projectCollapsedSections,
    collapsedTasks: state.projectCollapsedTasks,
    visibleTreeItems: args => ganttVisibleTreeItems(args),
    shouldRenderSingleRow: project => ProjectCollapsePolicy.shouldRenderSingleRow(project),
    classifyProjectStatus: tasks => ProjectSummaryPolicy.classifyProjectStatus(tasks),
    getChildTasks,
    resolveCategory: task => TaskCategoryPolicy?.resolveTaskCategory?.(task) || task?.category || "work",
    categoryLabel: id => TaskCategoryPolicy?.labelForCategory?.(id) || id,
    categoryOrderIndex: id => (
      typeof TaskCategoryPolicy?.categoryOrderIndex === "function"
        ? TaskCategoryPolicy.categoryOrderIndex(id)
        : 0
    ),
    extraRows: unlinkedMeetingRows
  });
  const collapsedSections = applyGanttCollapseToSections(sections);
  const attached = attachLinkedMeetings(collapsedSections);
  const withLeftovers = appendFlatMeetings(attached.sections, attached.leftovers);
  return withLeftovers.map(decorateSection);
}

function bindGanttFilterPanel(toolbar, projects = [], ganttView = getGanttViewConfig()) {
  if (state.ganttFilterAbort) state.ganttFilterAbort.abort();
  state.ganttFilterAbort = new AbortController();
  const { signal } = state.ganttFilterAbort;
  document.querySelectorAll("body > .gantt-filter-panel").forEach(node => node.remove());
  const keepOpen = Boolean(state.ganttFilterKeepOpen);
  state.ganttFilterKeepOpen = false;
  const draftSource = keepOpen && state.ganttViewPreview ? state.ganttViewPreview : getSavedGanttViewConfig();
  const investedOnly = Boolean(draftSource.investedOnly);
  const showMeetings = draftSource.showMeetings !== false;
  let activeCount = 0;
  if (Boolean(ganttView.investedOnly)) activeCount += 1;
  if (ganttView.showMeetings === false) activeCount += 1;
  const wrap = document.createElement("div");
  wrap.className = "gantt-arrange-wrap gantt-filter-wrap";
  wrap.innerHTML = `
    <button type="button" class="gantt-arrange-button" aria-expanded="false" aria-haspopup="true">筛选${activeCount ? ` · ${activeCount}` : ""}</button>
    <div class="gantt-arrange-panel gantt-filter-panel" hidden>
      <strong>时间与会议</strong>
      <p class="form-hint">状态 / 分类 / 责任人 / 优先级请在「显示列」开启后，于左侧列头筛选。</p>
      <label class="checkbox-setting gantt-filter-invested">
        <input type="checkbox" data-invested-only ${investedOnly ? "checked" : ""}/>
        <span>仅显示当前窗口内有投入时间的任务</span>
      </label>
      <label class="checkbox-setting">
        <input type="checkbox" data-show-meetings ${showMeetings ? "checked" : ""}/>
        <span>显示会议行</span>
      </label>
      <div class="gantt-arrange-actions">
        <button type="button" class="soft-button" data-filter-clear>恢复默认</button>
        <button type="button" class="primary-button" data-filter-apply>应用</button>
      </div>
    </div>`;
  const button = wrap.querySelector(".gantt-arrange-button");
  const panel = wrap.querySelector(".gantt-filter-panel");
  const positionPanel = () => {
    const rect = button.getBoundingClientRect();
    const width = Math.min(320, Math.max(260, window.innerWidth - 24));
    let left = Math.min(Math.round(rect.left), Math.max(8, window.innerWidth - width - 8));
    panel.style.position = "fixed";
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.round(rect.bottom + 6)}px`;
    panel.style.width = `${width}px`;
    panel.style.zIndex = "6000";
  };
  const closePanel = () => {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (panel.parentElement === document.body) wrap.appendChild(panel);
  };
  const showPanel = () => {
    document.body.appendChild(panel);
    panel.hidden = false;
    positionPanel();
    button.setAttribute("aria-expanded", "true");
  };
  const readDraft = () => ({
    investedOnly: Boolean(panel.querySelector("[data-invested-only]")?.checked),
    showMeetings: Boolean(panel.querySelector("[data-show-meetings]")?.checked)
  });
  const previewFromPanel = () => {
    state.ganttFilterKeepOpen = true;
    previewGanttViewConfig(readDraft());
  };
  const discardAndClose = () => {
    closePanel();
    discardGanttViewPreview();
  };
  const applyDraft = () => {
    state.ganttFilterKeepOpen = false;
    commitGanttViewPreview(readDraft());
    closePanel();
    renderSchedule();
  };
  button.addEventListener("click", event => {
    event.stopPropagation();
    if (panel.hidden) showPanel();
    else discardAndClose();
  }, { signal });
  panel.querySelector("[data-filter-clear]")?.addEventListener("click", () => {
    const invested = panel.querySelector("[data-invested-only]");
    if (invested) invested.checked = false;
    const meetings = panel.querySelector("[data-show-meetings]");
    if (meetings) meetings.checked = true;
    previewFromPanel();
  }, { signal });
  panel.querySelector("[data-filter-apply]")?.addEventListener("click", () => {
    applyDraft();
  }, { signal });
  panel.addEventListener("change", event => {
    if (!event.target.closest("[data-invested-only], [data-show-meetings]")) return;
    previewFromPanel();
  }, { signal });
  document.addEventListener("pointerdown", event => {
    if (panel.hidden || !panel.isConnected) return;
    if (panel.contains(event.target) || button.contains(event.target)) return;
    discardAndClose();
  }, { capture: true, signal });
  toolbar.querySelector(".project-gantt-toolbar-main")?.appendChild(wrap);
  if (keepOpen) requestAnimationFrame(() => showPanel());
}

function bindGanttColumnsPanel(toolbar, ganttView = getGanttViewConfig()) {
  if (state.ganttColumnsAbort) state.ganttColumnsAbort.abort();
  state.ganttColumnsAbort = new AbortController();
  const { signal } = state.ganttColumnsAbort;
  document.querySelectorAll("body > .gantt-columns-panel").forEach(node => node.remove());
  const keepOpen = Boolean(state.ganttColumnsKeepOpen);
  state.ganttColumnsKeepOpen = false;
  const columnOptions = GanttViewPolicy?.LABEL_COLUMN_OPTIONS || [
    { id: "status", label: "状态" },
    { id: "priority", label: "优先级" },
    { id: "owner", label: "责任人" },
    { id: "category", label: "分类" }
  ];
  const draftSource = keepOpen && state.ganttViewPreview ? state.ganttViewPreview : getSavedGanttViewConfig();
  const columns = typeof GanttViewPolicy?.normalizeLabelColumns === "function"
    ? GanttViewPolicy.normalizeLabelColumns(draftSource.labelColumns)
    : { status: false, priority: false, owner: false, category: false };
  const activeCount = typeof GanttViewPolicy?.activeLabelColumnCount === "function"
    ? GanttViewPolicy.activeLabelColumnCount(ganttView)
    : columnOptions.filter(item => columns[item.id]).length;
  const wrap = document.createElement("div");
  wrap.className = "gantt-arrange-wrap gantt-columns-wrap";
  wrap.innerHTML = `
    <button type="button" class="gantt-arrange-button" aria-expanded="false" aria-haspopup="true">显示列${activeCount ? ` · ${activeCount}` : ""}</button>
    <div class="gantt-arrange-panel gantt-columns-panel" hidden>
      <strong>左侧显示列</strong>
      <p class="form-hint">勾选后即时预览；点「应用」才保存，关闭未应用则恢复。</p>
      <ul class="gantt-filter-list gantt-filter-inline">
        ${columnOptions.map(item => `<li><label><input type="checkbox" data-label-column="${escapeHtml(item.id)}" ${columns[item.id] ? "checked" : ""}/> ${escapeHtml(item.label)}</label></li>`).join("")}
      </ul>
      <div class="gantt-arrange-actions">
        <button type="button" class="soft-button" data-columns-clear>仅任务名</button>
        <button type="button" class="primary-button" data-columns-apply>应用</button>
      </div>
    </div>`;
  const button = wrap.querySelector(".gantt-arrange-button");
  const panel = wrap.querySelector(".gantt-columns-panel");
  const positionPanel = () => {
    const rect = button.getBoundingClientRect();
    const width = Math.min(300, Math.max(240, window.innerWidth - 24));
    let left = Math.min(Math.round(rect.left), Math.max(8, window.innerWidth - width - 8));
    panel.style.position = "fixed";
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.round(rect.bottom + 6)}px`;
    panel.style.width = `${width}px`;
    panel.style.zIndex = "6000";
  };
  const closePanel = () => {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (panel.parentElement === document.body) wrap.appendChild(panel);
  };
  const showPanel = () => {
    document.body.appendChild(panel);
    panel.hidden = false;
    positionPanel();
    button.setAttribute("aria-expanded", "true");
  };
  const readColumns = () => {
    const next = { status: false, priority: false, owner: false, category: false };
    panel.querySelectorAll("[data-label-column]:checked").forEach(input => {
      if (input.dataset.labelColumn in next) next[input.dataset.labelColumn] = true;
    });
    return next;
  };
  const buildColumnsPatch = (next) => {
    const base = state.ganttViewPreview || getSavedGanttViewConfig();
    const prevCols = typeof GanttViewPolicy?.normalizeLabelColumns === "function"
      ? GanttViewPolicy.normalizeLabelColumns(base.labelColumns)
      : {};
    const patch = { labelColumns: next };
    if (!next.status) patch.statusFilter = [];
    else if (!prevCols.status && next.status && !(base.statusFilter || []).length) {
      patch.statusFilter = [...(GanttViewPolicy?.DEFAULT_STATUS_FILTER || ["planned", "in_progress"])];
    }
    if (!next.owner) patch.ownerFilter = [];
    if (!next.category) patch.categoryFilter = [];
    if (!next.priority) patch.priorityFilter = [];
    return patch;
  };
  const previewFromPanel = () => {
    state.ganttColumnsKeepOpen = true;
    previewGanttViewConfig(buildColumnsPatch(readColumns()));
  };
  const discardAndClose = () => {
    closePanel();
    discardGanttViewPreview();
  };
  const applyDraft = () => {
    state.ganttColumnsKeepOpen = false;
    commitGanttViewPreview(buildColumnsPatch(readColumns()));
    closePanel();
    renderSchedule();
  };
  button.addEventListener("click", event => {
    event.stopPropagation();
    if (panel.hidden) showPanel();
    else discardAndClose();
  }, { signal });
  panel.querySelector("[data-columns-clear]")?.addEventListener("click", () => {
    panel.querySelectorAll("[data-label-column]").forEach(input => { input.checked = false; });
    previewFromPanel();
  }, { signal });
  panel.querySelector("[data-columns-apply]")?.addEventListener("click", () => {
    applyDraft();
  }, { signal });
  panel.addEventListener("change", event => {
    if (!event.target.closest("[data-label-column]")) return;
    previewFromPanel();
  }, { signal });
  document.addEventListener("pointerdown", event => {
    if (panel.hidden || !panel.isConnected) return;
    if (panel.contains(event.target) || button.contains(event.target)) return;
    discardAndClose();
  }, { capture: true, signal });
  toolbar.querySelector(".project-gantt-toolbar-main")?.appendChild(wrap);
  if (keepOpen) requestAnimationFrame(() => showPanel());
}

function ganttColumnFilterOptions(columnId, projects = []) {
  if (columnId === "status") {
    return (GanttViewPolicy?.STATUS_FILTER_OPTIONS || []).map(item => ({ id: item.id, label: item.label }));
  }
  if (columnId === "priority") {
    return (GanttViewPolicy?.PRIORITY_FILTER_OPTIONS || []).map(item => ({ id: item.id, label: item.label }));
  }
  if (columnId === "category") {
    const categories = typeof TaskCategoryPolicy?.listCategories === "function"
      ? TaskCategoryPolicy.listCategories().filter(item => item.id !== "meeting")
      : [];
    return categories.map(item => ({ id: item.id, label: item.label }));
  }
  if (columnId === "owner") {
    const allTasks = projects.flatMap(project => [project.parent, ...(project.children || [])]);
    const owners = typeof GanttViewPolicy?.collectOwners === "function"
      ? GanttViewPolicy.collectOwners(allTasks, TaskOptionPolicy?.splitOwnerMembers)
      : [];
    return owners.map(name => ({ id: name, label: name }));
  }
  return [];
}

function ganttColumnSelectedFilterIds(columnId, ganttView = getGanttViewConfig()) {
  if (columnId === "status") return [...(ganttView.statusFilter || [])];
  if (columnId === "priority") return [...(ganttView.priorityFilter || [])];
  if (columnId === "category") return [...(ganttView.categoryFilter || [])];
  if (columnId === "owner") return [...(ganttView.ownerFilter || [])];
  return [];
}

function bindGanttLabelColumnFilters(labelHeader, projects = [], ganttView = getGanttViewConfig()) {
  document.querySelectorAll("body > .gantt-col-filter-panel").forEach(node => node.remove());
  const reopenId = String(state.ganttColFilterKeepOpen || "");
  state.ganttColFilterKeepOpen = "";
  labelHeader.querySelectorAll(".gantt-label-col-head[data-label-column]").forEach(head => {
    const columnId = head.dataset.labelColumn;
    const label = head.textContent.trim();
    const active = typeof GanttViewPolicy?.columnFilterActiveCount === "function"
      ? GanttViewPolicy.columnFilterActiveCount(ganttView, columnId)
      : 0;
    head.classList.add("is-filterable");
    head.innerHTML = `<button type="button" class="gantt-col-filter-btn${active ? " is-active" : ""}" data-col-filter="${escapeHtml(columnId)}" title="筛选${escapeHtml(label)}">
      <span>${escapeHtml(label)}</span>
      <i aria-hidden="true">${active ? "▾" : "▾"}</i>
    </button>`;
    const button = head.querySelector(".gantt-col-filter-btn");
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      openGanttColumnFilterPanel(button, columnId, projects, ganttView);
    });
  });
  if (reopenId) {
    const button = labelHeader.querySelector(`[data-col-filter="${reopenId}"]`);
    if (button) {
      requestAnimationFrame(() => openGanttColumnFilterPanel(button, reopenId, projects, getGanttViewConfig()));
    }
  }
}

function openGanttColumnFilterPanel(anchor, columnId, projects = [], ganttView = getGanttViewConfig()) {
  if (state.ganttColFilterAbort) state.ganttColFilterAbort.abort();
  state.ganttColFilterAbort = new AbortController();
  const { signal } = state.ganttColFilterAbort;
  document.querySelectorAll("body > .gantt-col-filter-panel").forEach(node => node.remove());
  const options = ganttColumnFilterOptions(columnId, projects);
  const selected = new Set(ganttColumnSelectedFilterIds(columnId, ganttView));
  const panel = document.createElement("div");
  panel.className = "gantt-arrange-panel gantt-col-filter-panel";
  panel.innerHTML = `
    <strong>筛选${escapeHtml((GanttViewPolicy?.LABEL_COLUMN_OPTIONS || []).find(item => item.id === columnId)?.label || "")}</strong>
    <ul class="gantt-filter-list">
      ${options.length
    ? options.map(item => `<li><label><input type="checkbox" data-filter-id="${escapeHtml(item.id)}" ${selected.has(item.id) ? "checked" : ""}/> ${escapeHtml(item.label)}</label></li>`).join("")
    : `<li class="form-hint">暂无可选项</li>`}
    </ul>
    <div class="gantt-arrange-actions">
      <button type="button" class="soft-button" data-col-filter-clear>全部</button>
      <button type="button" class="primary-button" data-col-filter-apply>应用</button>
    </div>`;
  document.body.appendChild(panel);
  const rect = anchor.getBoundingClientRect();
  const width = Math.min(240, Math.max(180, window.innerWidth - 24));
  panel.style.position = "fixed";
  panel.style.width = `${width}px`;
  panel.style.left = `${Math.min(Math.round(rect.left), Math.max(8, window.innerWidth - width - 8))}px`;
  panel.style.top = `${Math.round(rect.bottom + 4)}px`;
  panel.style.zIndex = "6100";
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    panel.remove();
    if (state.ganttColFilterAbort) {
      state.ganttColFilterAbort.abort();
      state.ganttColFilterAbort = null;
    }
  };
  const readIds = () => [...panel.querySelectorAll("[data-filter-id]:checked")].map(input => input.dataset.filterId);
  const buildPatch = (ids) => {
    const patch = {};
    if (columnId === "status") patch.statusFilter = ids;
    if (columnId === "priority") patch.priorityFilter = ids;
    if (columnId === "category") patch.categoryFilter = ids;
    if (columnId === "owner") patch.ownerFilter = ids;
    return patch;
  };
  const previewFromPanel = () => {
    state.ganttColFilterKeepOpen = columnId;
    previewGanttViewConfig(buildPatch(readIds()));
  };
  const discardAndClose = () => {
    close();
    discardGanttViewPreview();
  };
  const applyDraft = () => {
    state.ganttColFilterKeepOpen = "";
    commitGanttViewPreview(buildPatch(readIds()));
    close();
    renderSchedule();
  };
  panel.querySelector("[data-col-filter-clear]")?.addEventListener("click", () => {
    panel.querySelectorAll("[data-filter-id]").forEach(input => { input.checked = false; });
    previewFromPanel();
  }, { signal });
  panel.querySelector("[data-col-filter-apply]")?.addEventListener("click", () => {
    applyDraft();
  }, { signal });
  panel.addEventListener("change", event => {
    if (!event.target.closest("[data-filter-id]")) return;
    previewFromPanel();
  }, { signal });
  const onDoc = event => {
    if (!panel.isConnected) return;
    if (panel.contains(event.target) || anchor.contains(event.target)) return;
    discardAndClose();
  };
  setTimeout(() => {
    if (signal.aborted) return;
    document.addEventListener("pointerdown", onDoc, { capture: true, signal });
  }, 0);
}

function bindGanttSettingsPanel(toolbar, ganttView = getGanttViewConfig()) {
  if (state.ganttSettingsAbort) state.ganttSettingsAbort.abort();
  state.ganttSettingsAbort = new AbortController();
  const { signal } = state.ganttSettingsAbort;
  document.querySelectorAll("body > .gantt-settings-panel").forEach(node => node.remove());
  const keepOpen = Boolean(state.ganttSettingsKeepOpen);
  state.ganttSettingsKeepOpen = false;
  const draftSource = keepOpen && state.ganttViewPreview ? state.ganttViewPreview : getSavedGanttViewConfig();
  const modes = GanttViewPolicy?.HOLIDAY_MODES || [];
  const wrap = document.createElement("div");
  wrap.className = "gantt-arrange-wrap gantt-settings-wrap";
  wrap.innerHTML = `
    <button type="button" class="gantt-arrange-button" aria-expanded="false" aria-haspopup="true">甘特设置</button>
    <div class="gantt-arrange-panel gantt-settings-panel" hidden>
      <strong>假期显示</strong>
      <label class="gantt-settings-field">模式
        <select data-holiday-mode>
          ${modes.map(item => `<option value="${item.id}" ${item.id === draftSource.holidayMode ? "selected" : ""}>${escapeHtml(item.label)}</option>`).join("")}
        </select>
      </label>
      <label class="checkbox-setting">
        <input type="checkbox" data-exclude-holidays ${draftSource.excludeHolidaysFromDays ? "checked" : ""}/>
        <span>计算天数时排除假期</span>
      </label>
      <p class="form-hint">勾选或切换后即时预览；点「应用」才保存。</p>
      <div class="gantt-arrange-actions">
        <button type="button" class="primary-button" data-settings-apply>应用</button>
      </div>
    </div>`;
  const button = wrap.querySelector(".gantt-arrange-button");
  const panel = wrap.querySelector(".gantt-settings-panel");
  const positionPanel = () => {
    const rect = button.getBoundingClientRect();
    const width = Math.min(320, Math.max(260, window.innerWidth - 24));
    let left = Math.min(Math.round(rect.left), Math.max(8, window.innerWidth - width - 8));
    panel.style.position = "fixed";
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.round(rect.bottom + 6)}px`;
    panel.style.width = `${width}px`;
    panel.style.zIndex = "6000";
  };
  const closePanel = () => {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (panel.parentElement === document.body) wrap.appendChild(panel);
  };
  const showPanel = () => {
    document.body.appendChild(panel);
    panel.hidden = false;
    positionPanel();
    button.setAttribute("aria-expanded", "true");
  };
  const readDraft = () => ({
    holidayMode: panel.querySelector("[data-holiday-mode]")?.value || "weekend_holiday",
    excludeHolidaysFromDays: Boolean(panel.querySelector("[data-exclude-holidays]")?.checked)
  });
  const previewFromPanel = () => {
    state.ganttSettingsKeepOpen = true;
    previewGanttViewConfig(readDraft());
  };
  const discardAndClose = () => {
    closePanel();
    discardGanttViewPreview();
  };
  const applyDraft = () => {
    state.ganttSettingsKeepOpen = false;
    commitGanttViewPreview(readDraft());
    closePanel();
    renderSchedule();
  };
  button.addEventListener("click", event => {
    event.stopPropagation();
    if (panel.hidden) showPanel();
    else discardAndClose();
  }, { signal });
  panel.querySelector("[data-settings-apply]")?.addEventListener("click", () => {
    applyDraft();
  }, { signal });
  panel.addEventListener("change", event => {
    if (!event.target.closest("[data-holiday-mode], [data-exclude-holidays]")) return;
    previewFromPanel();
  }, { signal });
  document.addEventListener("pointerdown", event => {
    if (panel.hidden || !panel.isConnected) return;
    if (panel.contains(event.target) || button.contains(event.target)) return;
    discardAndClose();
  }, { capture: true, signal });
  toolbar.querySelector(".project-gantt-toolbar-main")?.appendChild(wrap);
  if (keepOpen) requestAnimationFrame(() => showPanel());
}

function bindGanttArrangePanel(toolbar) {
  if (state.ganttArrangeAbort) state.ganttArrangeAbort.abort();
  state.ganttArrangeAbort = new AbortController();
  const { signal } = state.ganttArrangeAbort;
  // 面板曾挂到 body，重绘时可能留下无监听的孤儿层（勿清筛选/设置面板）
  document.querySelectorAll("body > .gantt-arrange-panel:not(.gantt-filter-panel):not(.gantt-settings-panel):not(.gantt-columns-panel)")
    .forEach(node => node.remove());
  const wrap = document.createElement("div");
  wrap.className = "gantt-arrange-wrap";
  const keepOpen = Boolean(state.ganttArrangeKeepOpen);
  state.ganttArrangeKeepOpen = false;
  const initial = keepOpen && state.ganttArrangePreview
    ? state.ganttArrangePreview
    : getSavedGanttArrangeConfig();
  wrap.innerHTML = `
    <button type="button" class="gantt-arrange-button" aria-expanded="false" aria-haspopup="true">排列</button>
    <div class="gantt-arrange-panel" hidden>
      <strong>显示字段（可勾选 / 拖动调整顺序）</strong>
      <ul class="gantt-arrange-list"></ul>
      <label class="gantt-arrange-depth">展开深度
        <select data-arrange-depth>
          <option value="all">全部</option>
          <option value="0">仅顶层</option>
          <option value="1">到第 1 层</option>
          <option value="2">到第 2 层</option>
          <option value="3">到第 3 层</option>
        </select>
      </label>
      <div class="gantt-arrange-actions">
        <button type="button" class="soft-button" data-arrange-reset>恢复默认</button>
        <button type="button" class="primary-button" data-arrange-apply>应用</button>
      </div>
    </div>`;
  const button = wrap.querySelector(".gantt-arrange-button");
  const panel = wrap.querySelector(".gantt-arrange-panel");
  const list = wrap.querySelector(".gantt-arrange-list");
  const depthSelect = panel.querySelector("[data-arrange-depth]");
  const resetButton = panel.querySelector("[data-arrange-reset]");
  const applyButton = panel.querySelector("[data-arrange-apply]");
  let draft = GanttArrangePolicy.normalizeConfig(initial);
  let arrangeDragId = "";
  const dragHandleSvg = `<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><circle cx="5" cy="3.5" r="1.35"/><circle cx="11" cy="3.5" r="1.35"/><circle cx="5" cy="8" r="1.35"/><circle cx="11" cy="8" r="1.35"/><circle cx="5" cy="12.5" r="1.35"/><circle cx="11" cy="12.5" r="1.35"/></svg>`;

  const renderList = () => {
    list.innerHTML = draft.dimensions.map(dim => {
      const meta = GanttArrangePolicy.dimensionMeta(dim.id);
      return `<li class="gantt-arrange-row" data-dim-id="${dim.id}" draggable="false">
        <span class="gantt-arrange-drag" data-arrange-drag role="button" tabindex="0" aria-label="拖动调整顺序" title="拖动调整顺序">${dragHandleSvg}</span>
        <label><input type="checkbox" data-dim-enabled ${dim.enabled ? "checked" : ""}/> ${escapeHtml(meta.label)}</label>
      </li>`;
    }).join("");
    depthSelect.value = draft.treeDepth == null ? "all" : String(draft.treeDepth);
  };
  renderList();

  const positionPanel = () => {
    const rect = button.getBoundingClientRect();
    const width = Math.min(340, Math.max(280, window.innerWidth - 24));
    let left = Math.round(rect.left);
    left = Math.min(left, Math.max(8, window.innerWidth - width - 8));
    let top = Math.round(rect.bottom + 6);
    panel.style.position = "fixed";
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.width = `${width}px`;
    panel.style.right = "auto";
    panel.style.zIndex = "6000";
    requestAnimationFrame(() => {
      const panelRect = panel.getBoundingClientRect();
      if (panelRect.bottom > window.innerHeight - 8) {
        panel.style.top = `${Math.max(8, Math.round(rect.top - panelRect.height - 6))}px`;
      }
    });
  };
  const closePanel = () => {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (panel.parentElement === document.body && wrap) wrap.appendChild(panel);
  };
  const showPanel = () => {
    document.body.appendChild(panel);
    panel.hidden = false;
    positionPanel();
    button.setAttribute("aria-expanded", "true");
  };
  const previewDraft = () => {
    state.ganttArrangePreview = GanttArrangePolicy.normalizeConfig(draft);
    state.ganttArrangeKeepOpen = true;
    renderSchedule();
  };
  const discardAndClose = () => {
    const hadPreview = Boolean(state.ganttArrangePreview);
    state.ganttArrangePreview = null;
    state.ganttArrangeKeepOpen = false;
    draft = GanttArrangePolicy.normalizeConfig(getSavedGanttArrangeConfig());
    renderList();
    closePanel();
    if (hadPreview) renderSchedule();
  };
  const openPanel = () => {
    state.ganttArrangePreview = null;
    draft = GanttArrangePolicy.normalizeConfig(getSavedGanttArrangeConfig());
    renderList();
    showPanel();
  };
  const applyDraft = () => {
    state.ganttArrangeKeepOpen = false;
    saveGanttArrangeConfig(draft);
    closePanel();
    renderSchedule();
  };

  button.addEventListener("click", event => {
    event.stopPropagation();
    if (panel.hidden) openPanel();
    else discardAndClose();
  });
  document.addEventListener("pointerdown", event => {
    if (panel.hidden) return;
    if (wrap.contains(event.target) || panel.contains(event.target)) return;
    discardAndClose();
  }, { signal });
  window.addEventListener("keydown", event => {
    if (panel.hidden || event.key !== "Escape") return;
    event.preventDefault();
    discardAndClose();
  }, { signal });
  window.addEventListener("resize", () => {
    if (!panel.hidden) positionPanel();
  }, { signal });
  const clearArrangeRowDraggable = () => {
    list.querySelectorAll(".gantt-arrange-row[draggable='true']").forEach(row => {
      if (!row.classList.contains("is-dragging")) row.draggable = false;
    });
  };
  list.addEventListener("pointerdown", event => {
    const handle = event.target.closest?.("[data-arrange-drag]");
    const row = event.target.closest?.(".gantt-arrange-row");
    if (!handle || !row) return;
    row.draggable = true;
  }, { signal });
  list.addEventListener("pointerup", clearArrangeRowDraggable, { signal });
  list.addEventListener("pointercancel", clearArrangeRowDraggable, { signal });
  list.addEventListener("dragstart", event => {
    const row = event.target.closest?.(".gantt-arrange-row");
    if (!row || !list.contains(row) || !row.draggable) {
      event.preventDefault();
      return;
    }
    arrangeDragId = row.dataset.dimId || "";
    if (!arrangeDragId) {
      event.preventDefault();
      return;
    }
    row.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", arrangeDragId);
  }, { signal });
  list.addEventListener("dragend", event => {
    const row = event.target.closest?.(".gantt-arrange-row");
    row?.classList.remove("is-dragging");
    if (row) row.draggable = false;
    list.querySelectorAll(".gantt-arrange-row.is-drop-target").forEach(item => {
      item.classList.remove("is-drop-target", "drop-before", "drop-after");
    });
    arrangeDragId = "";
  }, { signal });
  list.addEventListener("dragover", event => {
    const row = event.target.closest?.(".gantt-arrange-row");
    if (!row || !arrangeDragId || row.dataset.dimId === arrangeDragId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const rect = row.getBoundingClientRect();
    const before = event.clientY < rect.top + rect.height / 2;
    list.querySelectorAll(".gantt-arrange-row.is-drop-target").forEach(item => {
      item.classList.remove("is-drop-target", "drop-before", "drop-after");
    });
    row.classList.add("is-drop-target", before ? "drop-before" : "drop-after");
  }, { signal });
  list.addEventListener("drop", event => {
    const row = event.target.closest?.(".gantt-arrange-row");
    if (!row || !arrangeDragId) return;
    event.preventDefault();
    const targetId = row.dataset.dimId;
    if (!targetId || targetId === arrangeDragId) return;
    const ids = draft.dimensions.map(dim => dim.id);
    const from = ids.indexOf(arrangeDragId);
    let to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const rect = row.getBoundingClientRect();
    const before = event.clientY < rect.top + rect.height / 2;
    const copy = draft.dimensions.slice();
    const [moved] = copy.splice(from, 1);
    to = copy.findIndex(dim => dim.id === targetId);
    if (to < 0) return;
    copy.splice(before ? to : to + 1, 0, moved);
    draft = { ...draft, dimensions: copy };
    renderList();
    previewDraft();
  }, { signal });
  list.addEventListener("change", event => {
    const input = event.target.closest("[data-dim-enabled]");
    if (!input) return;
    const id = input.closest("[data-dim-id]")?.dataset.dimId;
    draft = {
      ...draft,
      dimensions: draft.dimensions.map(dim => dim.id === id ? { ...dim, enabled: input.checked } : dim)
    };
    previewDraft();
  }, { signal });
  depthSelect.addEventListener("change", () => {
    draft = {
      ...draft,
      treeDepth: depthSelect.value === "all" ? null : Number(depthSelect.value)
    };
    previewDraft();
  }, { signal });
  resetButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    draft = GanttArrangePolicy.defaultConfig();
    applyDraft();
  }, { signal });
  applyButton?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    applyDraft();
  }, { signal });
  panel.addEventListener("pointerdown", event => event.stopPropagation(), { signal });
  panel.addEventListener("click", event => event.stopPropagation(), { signal });
  toolbar.querySelector(".project-gantt-toolbar-main")?.appendChild(wrap);
  if (keepOpen) requestAnimationFrame(() => showPanel());
}

function getSavedGanttViewConfig() {
  return typeof GanttViewPolicy?.loadConfig === "function"
    ? GanttViewPolicy.loadConfig()
    : {
      holidayMode: "weekend_holiday",
      excludeHolidaysFromDays: false,
      ownerFilter: [],
      categoryFilter: [],
      statusFilter: ["planned", "in_progress"],
      priorityFilter: [],
      investedOnly: false,
      showMeetings: true,
      labelColumns: { status: false, priority: false, owner: false, category: false }
    };
}

function getGanttViewConfig() {
  if (state.ganttViewPreview) {
    return typeof GanttViewPolicy?.normalizeConfig === "function"
      ? GanttViewPolicy.normalizeConfig(state.ganttViewPreview)
      : state.ganttViewPreview;
  }
  return getSavedGanttViewConfig();
}

function clearGanttViewPreviewFlags() {
  state.ganttViewPreview = null;
  state.ganttFilterKeepOpen = false;
  state.ganttColumnsKeepOpen = false;
  state.ganttSettingsKeepOpen = false;
  state.ganttColFilterKeepOpen = "";
}

function previewGanttViewConfig(patch = {}) {
  const base = state.ganttViewPreview || getSavedGanttViewConfig();
  state.ganttViewPreview = typeof GanttViewPolicy?.normalizeConfig === "function"
    ? GanttViewPolicy.normalizeConfig({ ...base, ...patch })
    : { ...base, ...patch };
  renderSchedule();
  return state.ganttViewPreview;
}

function commitGanttViewPreview(patch = {}) {
  const base = state.ganttViewPreview || getSavedGanttViewConfig();
  const next = typeof GanttViewPolicy?.normalizeConfig === "function"
    ? GanttViewPolicy.normalizeConfig({ ...base, ...patch })
    : { ...base, ...patch };
  clearGanttViewPreviewFlags();
  GanttViewPolicy?.saveConfig?.(next);
  return next;
}

function discardGanttViewPreview() {
  if (!state.ganttViewPreview) return false;
  clearGanttViewPreviewFlags();
  renderSchedule();
  return true;
}

function getEnabledGanttLabelColumns(ganttView = getGanttViewConfig()) {
  return typeof GanttViewPolicy?.enabledLabelColumns === "function"
    ? GanttViewPolicy.enabledLabelColumns(ganttView)
    : [];
}

function getEffectiveGanttLabelWidth(ganttView = getGanttViewConfig()) {
  const base = getGanttLabelWidth();
  const extra = getEnabledGanttLabelColumns(ganttView).length * 72;
  return Math.min(GANTT_LABEL_WIDTH_MAX, Math.max(base, GANTT_LABEL_WIDTH_MIN + extra));
}

function ganttLabelColumnCellsHtml(valuesById = {}, enabledColumns = []) {
  return enabledColumns.map(col => {
    const text = String(valuesById[col.id] || "").trim() || "—";
    return `<span class="gantt-label-col" data-label-column="${escapeHtml(col.id)}" title="${escapeHtml(text)}">${escapeHtml(text)}</span>`;
  }).join("");
}

function ganttTaskLabelColumnValues(task) {
  const categoryId = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
    ? TaskCategoryPolicy.resolveTaskCategory(task)
    : (task?.category || "");
  const categoryText = typeof TaskCategoryPolicy?.labelForCategory === "function"
    ? TaskCategoryPolicy.labelForCategory(categoryId)
    : categoryId;
  return {
    status: statusLabel(task?.status || "planned"),
    priority: priorityShortLabel(task?.priority || "general_daily"),
    owner: String(task?.owner || "").trim() || "—",
    category: String(categoryText || "").trim() || "—"
  };
}

function saveGanttViewConfig(patch = {}) {
  const base = getSavedGanttViewConfig();
  const next = GanttViewPolicy?.normalizeConfig?.({
    ...base,
    ...patch
  }) || { ...base, ...patch };
  clearGanttViewPreviewFlags();
  GanttViewPolicy?.saveConfig?.(next);
  return next;
}

function taskInvestedDateKeys(task) {
  return getTaskScheduleEntries(task?.id)
    .filter(item => getEntryInvestedHours(item.dateKey, item.entry) > 0)
    .map(item => item.dateKey);
}

function meetingInvestedDateKeys(meeting) {
  return (meeting?.entries || [])
    .filter(({ dateKey, entry }) => getEntryInvestedHours(dateKey, entry) > 0)
    .map(({ dateKey }) => dateKey);
}

function meetingHasInvestedInGanttWindow(meeting, windowInfo = {}) {
  const investedDateKeys = meetingInvestedDateKeys(meeting);
  if (typeof GanttViewPolicy?.taskHasInvestedInWindow === "function") {
    return GanttViewPolicy.taskHasInvestedInWindow({
      investedDateKeys,
      startKey: windowInfo.startKey || state.projectWindowStart || "",
      endKey: windowInfo.endKey || state.projectWindowEnd || "",
      scale: windowInfo.scale || state.projectScale
    });
  }
  return investedDateKeys.length > 0;
}

function taskMatchesGanttViewFilters(task, ganttView = {}, windowInfo = {}) {
  if (typeof GanttViewPolicy?.taskMatchesFilters === "function") {
    const members = typeof GanttViewPolicy.effectiveMemberFilters === "function"
      ? GanttViewPolicy.effectiveMemberFilters(ganttView)
      : {
        ownerFilter: ganttView.ownerFilter || [],
        categoryFilter: ganttView.categoryFilter || [],
        statusFilter: ganttView.statusFilter || [],
        priorityFilter: ganttView.priorityFilter || []
      };
    return GanttViewPolicy.taskMatchesFilters(task, {
      ...members,
      investedOnly: Boolean(ganttView.investedOnly),
      investedDateKeys: taskInvestedDateKeys(task),
      startKey: windowInfo.startKey || state.projectWindowStart || "",
      endKey: windowInfo.endKey || state.projectWindowEnd || "",
      scale: windowInfo.scale || state.projectScale,
      splitOwnerMembers: TaskOptionPolicy?.splitOwnerMembers,
      resolveCategory: taskItem => (
        typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
          ? TaskCategoryPolicy.resolveTaskCategory(taskItem)
          : (taskItem?.category || "")
      )
    });
  }
  return true;
}

function filterProjectsByGanttView(projects, ganttView = getGanttViewConfig(), windowInfo = {}, searchMatcher = buildGanttSearchMatcher()) {
  return projects.map(project => {
    if (typeof GanttViewPolicy?.filterProjectTree === "function") {
      const filtered = GanttViewPolicy.filterProjectTree({
        parent: project.parent,
        children: project.children || [],
        matchesTask: task =>
          taskMatchesGanttViewFilters(task, ganttView, windowInfo) &&
          searchMatcher.matchesTask(task)
      });
      if (!filtered.keep) return null;
      return {
        ...project,
        children: filtered.children,
        ganttMatchIds: filtered.matchIds,
        ganttContextIds: filtered.contextIds
      };
    }
    const children = (project.children || []).filter(task =>
      taskMatchesGanttViewFilters(task, ganttView, windowInfo) && searchMatcher.matchesTask(task)
    );
    const parentMatches = taskMatchesGanttViewFilters(project.parent, ganttView, windowInfo)
      && searchMatcher.matchesTask(project.parent);
    if (!parentMatches && !children.length) return null;
    return { ...project, children };
  }).filter(Boolean);
}

function filterProjectsByGanttOwner(projects, ownerFilter = []) {
  return filterProjectsByGanttView(projects, {
    ...getGanttViewConfig(),
    ownerFilter,
    categoryFilter: [],
    priorityFilter: [],
    statusFilter: [],
    investedOnly: false
  });
}

function jumpProjectGanttToToday() {
  state.projectAnchorDate = toDateKey(new Date());
  state.projectViewNeedsAnchor = true;
  state.projectWindowStart = null;
  state.projectWindowEnd = null;
  state.projectGanttLastExtend = null;
  state.projectScrollLeft = 0;
  renderSchedule();
}

function ganttAxisNavTitle(scale, direction = "future") {
  const past = direction === "past";
  if (scale === "year") return past ? "上一年" : "下一年";
  if (scale === "quarter") return past ? "上一季（12周）" : "下一季（12周）";
  if (scale === "month") return past ? "上一月" : "下一月";
  if (scale === "week") return past ? "上一周" : "下一周";
  return past ? "前一天" : "后一天";
}

function ganttBucketHolidayClass(bucket, holidayMode, scale = state.projectScale) {
  // Quarter uses week columns — avoid painting whole weeks as weekend blocks.
  if (scale === "quarter" || scale === "year" || holidayMode === "off") return "";
  const dateKey = bucket?.dateKey || (String(bucket?.key || "").length === 10 ? bucket.key : "");
  if (!dateKey || typeof GanttViewPolicy?.isHolidayColumn !== "function") return "";
  return GanttViewPolicy.isHolidayColumn({
    dateKey,
    holidayMode,
    holidays: CN_HOLIDAYS,
    fromDateKey
  }) ? " is-holiday" : "";
}

function bindGanttSyncedHorizontalScroll(daysViewport, chartPane) {
  if (!daysViewport || !chartPane) return;
  let syncing = false;
  const sync = (from, to) => {
    if (syncing) return;
    syncing = true;
    to.scrollLeft = from.scrollLeft;
    state.projectScrollLeft = from.scrollLeft;
    syncing = false;
  };
  daysViewport.addEventListener("scroll", () => sync(daysViewport, chartPane), { passive: true });
  chartPane.addEventListener("scroll", () => sync(chartPane, daysViewport), { passive: true });
}

function applyGanttAxisTrackWidths({
  daysTrack,
  header,
  chartTrack,
  body,
  holidayLane,
  layout,
  gridTemplateColumns
}) {
  const widthPx = `${Math.max(1, Math.round(layout.contentWidth))}px`;
  const fill = Boolean(layout.fillWidth);
  [daysTrack, header, chartTrack, body, holidayLane].filter(Boolean).forEach(node => {
    node.classList.toggle("is-fill-width", fill);
    node.classList.toggle("is-fixed-unit", !fill);
    node.style.width = fill ? "100%" : widthPx;
    node.style.minWidth = fill ? "100%" : widthPx;
    if (node === header || node === holidayLane) {
      node.style.gridTemplateColumns = gridTemplateColumns;
    }
  });
}

function renderProjectSchedule() {
  clearGanttLabelResizeSession();
  invalidateTaskLookupCaches();
  const ganttView = getGanttViewConfig();
  const allProjects = getProjectSummaries();
  // Gantt shows every status group by default; left-panel status tabs do not apply here.
  const statusProjects = ProjectCollapsePolicy.filterProjectsForStatus(allProjects, "all");
  if (!state.projectWindowStart || !state.projectWindowEnd) resetProjectGanttWindow(state.projectScale);
  const windowInfo = {
    startKey: state.projectWindowStart,
    endKey: state.projectWindowEnd,
    scale: state.projectScale
  };
  const searchMatcher = buildGanttSearchMatcher(getAllTasks().map(({ task }) => task));
  const projects = filterProjectsByGanttView(statusProjects, ganttView, windowInfo, searchMatcher);
  const sourceMeetings = getCalendarMeetingSummaries();
  let meetings = ganttView.showMeetings === false
    ? []
    : sourceMeetings.filter(meeting => !meetingGanttRowSuppressed(meeting));
  if (ganttView.investedOnly && meetings.length) {
    meetings = meetings.filter(meeting => meetingHasInvestedInGanttWindow(meeting, windowInfo));
  }
  if (searchMatcher.hasSearch && meetings.length) {
    meetings = meetings.filter(meeting => meetingMatchesGanttSearch(meeting, searchMatcher));
  }
  el.timeline.innerHTML = "";
  el.timeline.className = "project-gantt";
  // Keep toolbar/filter even when the filtered result is empty, so users can recover.
  ensureProjectGanttToolbar(statusProjects, ganttView);
  if (!projects.length && !meetings.length) {
    el.projectGanttScroll = null;
    el.projectGanttChartTrack = null;
    el.projectGanttDaysTrack = null;
    const hasSource = statusProjects.length > 0 || sourceMeetings.length > 0;
    const filterActive = typeof GanttViewPolicy?.activeFilterCount === "function"
      ? GanttViewPolicy.activeFilterCount(ganttView) > 0
      : false;
    const searchActive = searchMatcher.hasSearch;
    if (hasSource || filterActive || searchActive) {
      el.timeline.innerHTML = `<div class="empty-state gantt-empty-filtered">
        <p>${searchActive ? "没有符合搜索条件的任务" : "当前筛选下没有可展示的任务"}</p>
        <div class="gantt-empty-actions">
          ${searchActive ? `<button type="button" class="soft-button" data-gantt-clear-search>清除搜索</button>` : ""}
          <button type="button" class="soft-button" data-gantt-open-filter>调整筛选</button>
          <button type="button" class="primary-button" data-gantt-reset-filters>恢复默认筛选</button>
        </div>
      </div>`;
      el.timeline.querySelector("[data-gantt-clear-search]")?.addEventListener("click", () => {
        syncTaskListSearchFromGantt("");
        render();
      });
      el.timeline.querySelector("[data-gantt-reset-filters]")?.addEventListener("click", () => {
        const defaults = GanttViewPolicy?.defaultConfig?.() || {};
        saveGanttViewConfig({
          ownerFilter: [],
          categoryFilter: [],
          priorityFilter: [],
          statusFilter: defaults.statusFilter || ["planned", "in_progress"],
          investedOnly: false,
          showMeetings: true
        });
        renderSchedule();
      });
      el.timeline.querySelector("[data-gantt-open-filter]")?.addEventListener("click", () => {
        el.projectGanttChrome?.querySelector?.(".gantt-filter-wrap .gantt-arrange-button")?.click();
      });
    } else {
      el.timeline.innerHTML = `<div class="empty-state">当前状态下还没有可展示的项目进度</div>`;
    }
    el.loggedHours.textContent = "0h";
    el.freeHours.textContent = "—";
    return;
  }
  const buckets = projectTimelineBuckets(projects, state.projectScale, meetings);
  const taskHours = projects.reduce((sum, project) => sum + project.totalHours, 0);
  const meetingHours = meetings.reduce((sum, meeting) => sum + meeting.totalHours, 0);
  el.loggedHours.textContent = `${trimNumber(taskHours + meetingHours)}h`;
  el.freeHours.textContent = meetings.length
    ? `${projects.length} 项 · ${meetings.length} 会议`
    : `${projects.length} 项`;

  const arrangeConfig = getGanttArrangeConfig();
  const taskTreeOutline = typeof GanttArrangePolicy?.isTreeEnabled === "function"
    && GanttArrangePolicy.isTreeEnabled(arrangeConfig);
  const ganttRoot = document.createElement("div");
  ganttRoot.className = `project-gantt-root${taskTreeOutline ? " is-task-tree" : ""}`;
  const enabledLabelColumns = getEnabledGanttLabelColumns(ganttView);
  const labelWidthCss = `${getEffectiveGanttLabelWidth(ganttView)}px`;

  const headerSplit = document.createElement("div");
  headerSplit.className = "project-gantt-header-split";
  headerSplit.style.setProperty("--gantt-label-width", labelWidthCss);
  headerSplit.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));

  const labelHeader = document.createElement("div");
  labelHeader.className = `project-gantt-label-header${enabledLabelColumns.length ? " has-columns" : ""}`;
  labelHeader.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));
  if (enabledLabelColumns.length) {
    labelHeader.innerHTML = `<span class="gantt-label-col gantt-label-col-title">任务</span>${
      enabledLabelColumns.map(col =>
        `<span class="gantt-label-col gantt-label-col-head" data-label-column="${escapeHtml(col.id)}">${escapeHtml(col.label)}</span>`
      ).join("")
    }`;
    bindGanttLabelColumnFilters(labelHeader, statusProjects, ganttView);
  } else {
    labelHeader.textContent = "项目 / 任务";
  }

  const headerResize = document.createElement("div");
  headerResize.className = "project-gantt-resize-handle";
  headerResize.title = "拖动调整任务栏宽度";
  headerResize.setAttribute("role", "separator");
  headerResize.setAttribute("aria-orientation", "vertical");
  headerResize.setAttribute("aria-label", "调整甘特任务栏宽度");

  const daysViewport = document.createElement("div");
  daysViewport.className = "project-gantt-days-viewport";
  const daysTrack = document.createElement("div");
  daysTrack.className = "project-gantt-days-track";
  el.projectGanttDaysTrack = daysTrack;
  const header = document.createElement("div");
  header.className = `project-gantt-days scale-${state.projectScale}`;
  const ganttContentWidth = getGanttChartViewportWidth();
  const axisMetrics = ProjectViewPolicy.axisMetrics?.(buckets, state.projectScale) || {
    totalDays: buckets.length || 1,
    gridTemplateColumns: `repeat(${Math.max(1, buckets.length)}, minmax(0, 1fr))`
  };
  const layout = typeof ProjectViewPolicy.axisLayout === "function"
    ? ProjectViewPolicy.axisLayout({
      scale: state.projectScale,
      bucketCount: buckets.length,
      viewportWidth: ganttContentWidth,
      minDayPx: ProjectViewPolicy.GANTT_MIN_DAY_PX
    })
    : { mode: "fill", contentWidth: ganttContentWidth, fillWidth: true, unitPx: ganttContentWidth / Math.max(1, buckets.length) };
  const gridTemplateColumns = layout.fillWidth
    ? (state.projectScale === "year"
      ? (axisMetrics.gridTemplateColumns || `repeat(${Math.max(1, buckets.length)}, minmax(0, 1fr))`)
      : `repeat(${Math.max(1, buckets.length)}, minmax(0, 1fr))`)
    : `repeat(${Math.max(1, buckets.length)}, ${Math.max(1, Math.round(layout.unitPx))}px)`;
  const todayKey = toDateKey(new Date());
  const todayBucketKey = projectBucketKey(todayKey, state.projectScale);
  const todayOffset = taskTimelineOffset(todayKey, buckets, state.projectScale);
  const holidayMode = ganttView.holidayMode;
  // Dot sits on the axis seam; the thin line lives only in the task chart (avoids a split line).
  header.innerHTML = `${todayOffset === null ? "" : `<u class="gantt-today-dot" style="left:${todayOffset}%" title="今天"></u>`}${buckets.map(bucket => {
    const classes = [
      bucket.key === todayBucketKey ? "is-today" : "",
      ganttBucketHolidayClass(bucket, holidayMode, state.projectScale).trim()
    ].filter(Boolean).join(" ");
    return `<span${classes ? ` class="${classes}"` : ""}>${bucket.label}</span>`;
  }).join("")}`;
  daysTrack.appendChild(header);
  daysViewport.appendChild(daysTrack);
  headerSplit.append(labelHeader, headerResize, daysViewport);

  const rowsWrap = document.createElement("div");
  rowsWrap.className = "project-gantt-rows-wrap";
  rowsWrap.addEventListener("scroll", () => {
    state.projectRowsScrollTop = rowsWrap.scrollTop;
  }, { passive: true });

  const split = document.createElement("div");
  split.className = "project-gantt-split";
  split.style.setProperty("--gantt-label-width", labelWidthCss);
  split.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));
  bindGanttLabelResize(headerResize, [headerSplit, split]);

  const labelPane = document.createElement("div");
  labelPane.className = `project-gantt-label-pane${enabledLabelColumns.length ? " has-columns" : ""}`;
  labelPane.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));
  const labelBody = document.createElement("div");
  labelBody.className = "project-gantt-label-body";
  labelPane.appendChild(labelBody);

  const resizeHandle = document.createElement("div");
  resizeHandle.className = "project-gantt-resize-handle";
  resizeHandle.title = "拖动调整任务栏宽度";
  resizeHandle.setAttribute("role", "separator");
  resizeHandle.setAttribute("aria-orientation", "vertical");
  resizeHandle.setAttribute("aria-label", "调整甘特任务栏宽度");
  bindGanttLabelResize(resizeHandle, [headerSplit, split]);

  const chartPane = document.createElement("div");
  chartPane.className = `project-gantt-chart-pane scale-${state.projectScale}${layout.fillWidth ? "" : " is-hscroll"}`;
  // Axis follows chart scroll; hide its own bar to avoid double scrollbars.
  daysViewport.classList.toggle("is-hscroll-sync", !layout.fillWidth);

  const chartTrack = document.createElement("div");
  chartTrack.className = "project-gantt-chart-track";
  el.projectGanttChartTrack = chartTrack;
  chartTrack.style.transform = "none";
  if (todayOffset !== null) {
    const chartToday = document.createElement("u");
    chartToday.className = "gantt-today-line is-chart";
    chartToday.style.left = `${todayOffset}%`;
    chartToday.title = "今天";
    chartTrack.appendChild(chartToday);
  }
  let holidayLane = null;
  if (state.projectScale !== "year") {
    holidayLane = document.createElement("div");
    holidayLane.className = "gantt-holiday-lane";
    holidayLane.innerHTML = buckets.map(bucket => {
      const holidayClass = ganttBucketHolidayClass(bucket, holidayMode, state.projectScale).trim();
      return `<i class="${holidayClass}"></i>`;
    }).join("");
    chartTrack.appendChild(holidayLane);
  }

  const body = document.createElement("div");
  body.className = "project-gantt-body";
  applyGanttAxisTrackWidths({
    daysTrack,
    header,
    chartTrack,
    body,
    holidayLane,
    layout,
    gridTemplateColumns
  });

  const contextOnlyIds = new Set(
    projects.flatMap(project => [...(project.ganttContextIds || [])])
  );
  const ganttSections = buildGanttArrangeSections(projects, meetings);
  const appendSectionRows = (rows, labelGroup, chartGroup, indentBase = 0) => {
    (rows || []).forEach(row => {
      if (row.kind === "meeting") {
        if (isGanttMeetingRowHidden(row)) return;
        appendGanttRowPair(
          labelGroup,
          chartGroup,
          createCalendarGanttRow(row.meeting, buckets, state.projectScale, {
            rowId: row.task?.id,
            groupIndent: indentBase,
            treeDepth: Math.max(0, Number(row.depth) || 0),
            category: row.task?.category,
            treeOutline: taskTreeOutline,
            enabledLabelColumns
          })
        );
        return;
      }
      const projectRootId = row.rootId || row.task?.id || "";
      if (isHiddenByCollapsedGanttAncestor(row.task, projectRootId)) return;
      const investedItems = row.isParent
        ? [row.task, ...(row.descendantTasks || [])].flatMap(task =>
          getTaskScheduleEntries(task.id)
            .filter(item => getEntryInvestedHours(item.dateKey, item.entry) > 0)
        )
        : undefined;
      appendGanttRowPair(labelGroup, chartGroup, createProjectGanttRow(
        row.task,
        buckets,
        state.projectScale,
        row.rootId || row.task.id,
        {
          progress: row.progress,
          investedItems,
          isParent: Boolean(row.isParent),
          collapsed: Boolean(row.collapsed),
          indentBase,
          treeDepth: row.depth,
          treeOutline: taskTreeOutline,
          filterContextOnly: contextOnlyIds.has(row.task.id),
          enabledLabelColumns
        }
      ));
    });
  };
  const renderArrangeSection = (group, labelParent, chartParent) => {
    const children = Array.isArray(group.children) ? group.children : [];
    const rows = Array.isArray(group.rows) ? group.rows : [];
    const count = typeof GanttArrangePolicy?.countSectionRows === "function"
      ? GanttArrangePolicy.countSectionRows(group)
      : (rows.length + children.reduce((sum, child) => sum + (child.rows?.length || 0), 0));
    if (!count) return;
    const depth = Math.max(0, Number(group.depth) || 0);
    const silent = Boolean(group.silent) || !String(group.label || "").trim();
    let expanded = true;
    if (!silent) {
      expanded = appendGanttGroupHeading(labelParent, chartParent, {
        status: group.status || group.key,
        label: group.label,
        count,
        depth
      }, () => toggleGanttGroup(group.status || group.key));
    }
    if (!expanded) return;
    if (rows.length) {
      const labelGroup = document.createElement("div");
      labelGroup.className = `project-gantt-label-group ${group.status || group.key}`;
      const chartGroup = document.createElement("section");
      chartGroup.className = `project-gantt-chart-group ${group.status || group.key}`;
      chartGroup.style.width = "100%";
      appendSectionRows(rows, labelGroup, chartGroup, silent ? depth : depth + 1);
      labelParent.appendChild(labelGroup);
      chartParent.appendChild(chartGroup);
    }
    children.forEach(child => renderArrangeSection(child, labelParent, chartParent));
  };
  ganttSections.forEach(group => renderArrangeSection(group, labelBody, body));

  chartTrack.appendChild(body);
  chartPane.appendChild(chartTrack);
  split.appendChild(labelPane);
  split.appendChild(resizeHandle);
  split.appendChild(chartPane);
  rowsWrap.appendChild(split);

  el.projectGanttScroll = layout.fillWidth ? null : chartPane;
  // Keep axis + chart in the same scrollport so scrollbar gutter cannot skew columns.
  rowsWrap.prepend(headerSplit);
  ganttRoot.appendChild(rowsWrap);
  bindGanttBlankContextMenu(ganttRoot);
  el.timeline.appendChild(ganttRoot);
  if (!layout.fillWidth) {
    bindGanttSyncedHorizontalScroll(daysViewport, chartPane);
    let restoreLeft = Math.max(0, Number(state.projectScrollLeft) || 0);
    // First paint / scale change: prefer centering today inside a scrollable month/week.
    if (state.projectViewNeedsAnchor && todayBucketKey) {
      const todayIndex = buckets.findIndex(bucket => bucket.key === todayBucketKey);
      if (todayIndex >= 0 && typeof ProjectViewPolicy.centeredScrollLeft === "function") {
        restoreLeft = ProjectViewPolicy.centeredScrollLeft({
          buckets,
          anchorKey: todayBucketKey,
          bucketWidth: layout.unitPx,
          viewportWidth: ganttContentWidth
        });
      }
    }
    daysViewport.scrollLeft = restoreLeft;
    chartPane.scrollLeft = restoreLeft;
    state.projectScrollLeft = restoreLeft;
  } else {
    state.projectScrollLeft = 0;
  }
  state.projectViewNeedsAnchor = false;
  const syncBucketDropWidth = () => {
    const contentWidth = layout.fillWidth
      ? (chartPane.clientWidth || ganttContentWidth)
      : layout.contentWidth;
    bindProjectDrop(body, buckets, contentWidth, state.projectScale);
    bindGanttMeetingLinkDropSurface(labelBody);
  };
  syncBucketDropWidth();
  requestAnimationFrame(() => {
    syncBucketDropWidth();
    restoreProjectGanttRowsScroll(state.projectRowsScrollTop);
    paintGanttSelection();
  });
}

function ganttSegmentPolicyArgs(buckets, scale) {
  return {
    buckets,
    projectBucketKey: dateKey => projectBucketKey(dateKey, scale),
    scale,
    getMonday,
    fromDateKey
  };
}

function ganttSegmentLabel(segment, buckets) {
  if (segment.startIndex === undefined) return "有投入";
  return buckets[segment.startIndex].label === buckets[segment.endIndex].label
    ? buckets[segment.startIndex].label
    : `${buckets[segment.startIndex].label} ~ ${buckets[segment.endIndex].label}`;
}

function mapGanttSegments(segments, buckets) {
  return segments.map(segment => ({
    left: segment.leftRatio * 100,
    width: segment.widthRatio * 100,
    label: ganttSegmentLabel(segment, buckets)
  }));
}

function syncProjectGanttChartOffset(scrollLeft = state.projectScrollLeft || 0) {
  const next = Math.max(0, Number(scrollLeft) || 0);
  const offset = `translateX(-${next}px)`;
  if (el.projectGanttChartTrack) el.projectGanttChartTrack.style.transform = offset;
  if (el.projectGanttDaysTrack) el.projectGanttDaysTrack.style.transform = offset;
}

function setProjectScrollLeft(value) {
  const next = Math.max(0, Number(value) || 0);
  const scroller = getProjectGanttScroller();
  if (scroller) scroller.scrollLeft = next;
  state.projectScrollLeft = next;
  syncProjectGanttChartOffset(next);
}

function getTaskPlanWorkHours(task) {
  if (!task) return 0;
  const excludeHolidays = Boolean(getGanttViewConfig().excludeHolidaysFromDays);
  return ScheduleHoursPolicy.workdayPlanHoursBetween?.({
    startIso: task.createdAtIso || task.startedAt || task.updatedAt || "",
    dueDate: task.dueDate || "",
    dueTime: task.dueTime || "",
    morningStart: state.morningStart,
    morningEnd: state.morningEnd,
    afternoonStart: state.afternoonStart,
    afternoonEnd: state.afternoonEnd,
    workStartHour: state.workStartHour,
    workEndHour: state.workEndHour,
    skipWeekends: true,
    holidays: excludeHolidays ? CN_HOLIDAYS : null
  }) || 0;
}

function getChildInvestedHours(taskId) {
  return getDescendantTasks(taskId).reduce((sum, child) => sum + getTaskDuration(child.id), 0);
}

function resolveGanttRowProgress(task, { isParent = false, progress = null } = {}) {
  if (isParent) {
    const childInvested = getChildInvestedHours(task.id);
    const planHours = getTaskProgressPlanHours(task);
    const nextProgress = progress == null
      ? ProjectSummaryPolicy.parentPlanProgressPercent({
        status: task.status,
        childInvestedHours: childInvested,
        planHours
      })
      : Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
    return {
      kind: "parent",
      progress: nextProgress,
      childInvested,
      planHours,
      investedHours: childInvested,
      scheduledHours: getChildScheduledHours(task.id)
    };
  }
  const investedHours = getTaskDuration(task.id);
  const scheduledHours = getTaskScheduledHours(task.id);
  const planHours = getTaskProgressPlanHours(task);
  const nextProgress = progress == null
    ? ProjectSummaryPolicy.taskProgressPercent({
      status: task.status,
      investedHours,
      scheduledHours,
      estimateHours: getTaskEstimateHours(task)
    })
    : Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  return {
    kind: "leaf",
    progress: nextProgress,
    investedHours,
    planHours,
    scheduledHours,
    notes: getTaskProgressNotes(task.id).map(item => item.note).filter(Boolean)
  };
}

function ganttProgressBarText(info = {}) {
  if (info.kind === "parent") {
    const invested = trimNumber(info.childInvested || 0);
    const plan = trimNumber(info.planHours || 0);
    const pct = Math.max(0, Math.min(100, Math.round(Number(info.progress) || 0)));
    if (!(Number(info.planHours) > 0 || Number(info.childInvested) > 0 || pct > 0)) {
      return { short: "", full: "" };
    }
    const short = Number(info.planHours) > 0
      ? `${invested}h/${plan}h · ${pct}%`
      : `${invested}h · ${pct}%`;
    const full = Number(info.planHours) > 0
      ? `子任务已投入 ${invested} 小时 / 计划 ${plan} 工作小时 · 进度 ${pct}%`
      : `子任务已投入 ${invested} 小时 · 进度 ${pct}%`;
    return { short, full };
  }
  const invested = trimNumber(info.investedHours || 0);
  const notes = [...new Set((info.notes || []).map(note => String(note || "").trim()).filter(Boolean))];
  const parts = [];
  if (Number(info.investedHours) > 0) parts.push(`${invested}h`);
  parts.push(...notes);
  const short = parts.join(" · ");
  const full = [
    Number(info.investedHours) > 0 ? `已投入 ${invested} 小时` : "",
    ...notes.map(note => `完成事项：${note}`)
  ].filter(Boolean).join(" · ");
  return { short, full };
}

function fitGanttProgressLabel(el, fullText) {
  if (!el) return;
  const text = String(fullText || "");
  if (!text) {
    el.remove();
    return;
  }
  // Prefer CSS ellipsis over JS layout measurement on large boards.
  el.textContent = text;
}

function listSelectionKey(kind, id) {
  return `${kind}:${id}`;
}

function ensureListSelectionSet() {
  if (!(state.selectedListKeys instanceof Set)) state.selectedListKeys = new Set();
  return state.selectedListKeys;
}

function ensureGanttSelectionSet() {
  if (!(state.selectedGanttTaskIds instanceof Set)) state.selectedGanttTaskIds = new Set();
  return state.selectedGanttTaskIds;
}

function clearListSelection() {
  const keys = ensureListSelectionSet();
  if (!keys.size && !state.listSelectionAnchorKey) return;
  keys.clear();
  state.listSelectionAnchorKey = "";
  paintListSelection();
}

function visibleListSelectionKeys() {
  // Prefer left list order; fall back to overview lines when list has no selectables.
  const fromList = el.taskList
    ? [...el.taskList.querySelectorAll(".task-card[data-task-id], .task-card[data-entry-id], .project-card[data-task-id]")]
    : [];
  const source = fromList.length
    ? fromList
    : [...(el.timeline?.querySelectorAll?.(".week-task-line[data-task-id], .week-task-line[data-entry-id], .month-task-line[data-task-id], .month-task-line[data-entry-id]") || [])];
  return source.map(node => {
    if (node.dataset.taskId) return listSelectionKey("task", node.dataset.taskId);
    if (node.dataset.entryId) return listSelectionKey("entry", node.dataset.entryId);
    return "";
  }).filter(Boolean);
}

function paintListSelection() {
  const keys = ensureListSelectionSet();
  const paintNode = node => {
    let key = "";
    if (node.dataset.taskId) key = listSelectionKey("task", node.dataset.taskId);
    else if (node.dataset.entryId) key = listSelectionKey("entry", node.dataset.entryId);
    node.classList.toggle("is-selected", Boolean(key && keys.has(key)));
  };
  el.taskList?.querySelectorAll?.(".task-card, .project-card").forEach(paintNode);
  el.timeline?.querySelectorAll?.(".week-task-line, .month-task-line").forEach(paintNode);
}

function toggleListSelection(kind, id) {
  selectListItem(kind, id, { additive: true });
}

/** Ctrl/Cmd toggles; Shift selects a contiguous range from the anchor. */
function selectListItem(kind, id, { additive = false, range = false } = {}) {
  if (!kind || !id) return;
  const keys = ensureListSelectionSet();
  const key = listSelectionKey(kind, id);
  if (range) {
    const ordered = visibleListSelectionKeys();
    const anchor = state.listSelectionAnchorKey && ordered.includes(state.listSelectionAnchorKey)
      ? state.listSelectionAnchorKey
      : (ordered.includes(key) ? key : "");
    const start = ordered.indexOf(anchor || key);
    const end = ordered.indexOf(key);
    if (start >= 0 && end >= 0) {
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      if (!additive) keys.clear();
      for (let i = lo; i <= hi; i += 1) keys.add(ordered[i]);
      if (!state.listSelectionAnchorKey) state.listSelectionAnchorKey = ordered[lo];
      paintListSelection();
      return;
    }
  }
  if (additive) {
    if (keys.has(key)) keys.delete(key);
    else keys.add(key);
  } else {
    keys.clear();
    keys.add(key);
  }
  state.listSelectionAnchorKey = key;
  paintListSelection();
}

function isListMultiSelectEvent(event) {
  return Boolean(event && (event.ctrlKey || event.metaKey || event.shiftKey));
}

/**
 * Only arm HTML5 drag after a left-button press. Keeping `draggable=true` always
 * lets Chromium/Electron swallow right-click `contextmenu` on todo rows.
 */
function bindLeftButtonDragGate(card, { canDrag = () => true, ignoreSelector = "button, a, input, select, textarea" } = {}) {
  if (!card) return;
  let armed = false;
  const sync = () => {
    const on = Boolean(armed && (typeof canDrag !== "function" || canDrag()));
    card.draggable = on;
    card.classList.toggle("is-drag-armed", on);
    card.style.setProperty("-webkit-user-drag", on ? "element" : "none");
  };
  card.draggable = false;
  card.classList.remove("is-drag-armed");
  card.style.setProperty("-webkit-user-drag", "none");
  card.addEventListener("pointerdown", event => {
    if (event.button !== 0) {
      armed = false;
      sync();
      return;
    }
    if (event.target?.closest?.(ignoreSelector)) {
      armed = false;
      sync();
      return;
    }
    armed = true;
    sync();
  }, true);
  const disarm = () => {
    if (!armed && !card.draggable) return;
    armed = false;
    sync();
  };
  card.addEventListener("pointerup", disarm, true);
  card.addEventListener("pointercancel", disarm, true);
  card.addEventListener("dragend", disarm);
  card.addEventListener("dragstart", event => {
    if (!armed || event.button === 2 || (event.buttons & 2) === 2) {
      event.preventDefault();
      disarm();
    }
  }, true);
}

function bindCardContextMenu(card, focusFactory) {
  if (!card || typeof focusFactory !== "function") return;
  let openedByContextMenu = false;
  // Match Gantt: primary path is `contextmenu`.
  card.addEventListener("contextmenu", event => {
    const focus = focusFactory(event);
    if (!focus?.kind || !focus?.id) return;
    openedByContextMenu = true;
    event.preventDefault();
    event.stopPropagation();
    showListItemContextMenu(event, focus);
  });
  // If drag suppressed contextmenu, open once after the click sequence finishes.
  card.addEventListener("mouseup", event => {
    if (event.button !== 2) return;
    openedByContextMenu = false;
    const focus = focusFactory(event);
    if (!focus?.kind || !focus?.id) return;
    const screenX = event.screenX;
    const screenY = event.screenY;
    const clientX = event.clientX;
    const clientY = event.clientY;
    window.setTimeout(() => {
      if (openedByContextMenu) return;
      showListItemContextMenu({
        screenX,
        screenY,
        clientX,
        clientY,
        preventDefault() {},
        stopPropagation() {}
      }, focus);
    }, 80);
  });
}

/**
 * Apply multi-select on pointerdown so draggable cards do not swallow Ctrl/Shift+click.
 * Returns true when the event was handled as multi-select.
 */
function applyListMultiSelectEvent(event, kind, id) {
  if (!isListMultiSelectEvent(event) || event.button != null && event.button !== 0) return false;
  event.preventDefault();
  event.stopPropagation();
  selectListItem(kind, id, {
    additive: event.ctrlKey || event.metaKey,
    range: event.shiftKey
  });
  return true;
}

const GANTT_ROW_SELECTION_IGNORE = ".task-tree-toggle, .gantt-add-child, .gantt-col-filter-btn, .project-gantt-resize-handle, button, input, select, textarea, a";

/** Pointerdown multi-select for draggable gantt rows (mirrors task list cards). */
function applyGanttMultiSelectEvent(event, taskId) {
  if (!taskId || !isListMultiSelectEvent(event) || event.button != null && event.button !== 0) return false;
  if (event.target?.closest?.(GANTT_ROW_SELECTION_IGNORE)) return false;
  event.preventDefault();
  event.stopPropagation();
  clearListSelection();
  selectGanttTaskRow(taskId, {
    additive: event.ctrlKey || event.metaKey,
    range: event.shiftKey
  });
  return true;
}

function bindListSelectableCard(card, kind, id, { onActivate = null, ignoreSelector = ".task-check, .task-setup-warning, .task-menu, button, a, input, select, textarea" } = {}) {
  if (!card || !kind || !id) return;
  let suppressActivate = false;
  card.addEventListener("pointerdown", event => {
    if (event.target?.closest?.(ignoreSelector)) return;
    if (!applyListMultiSelectEvent(event, kind, id)) return;
    suppressActivate = true;
  });
  card.addEventListener("dragstart", event => {
    if (suppressActivate || isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
  }, true);
  card.addEventListener("click", event => {
    if (event.target?.closest?.(ignoreSelector)) return;
    if (suppressActivate) {
      suppressActivate = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isListMultiSelectEvent(event)) {
      applyListMultiSelectEvent(event, kind, id);
      return;
    }
    clearListSelection();
    state.listSelectionAnchorKey = listSelectionKey(kind, id);
    if (typeof onActivate === "function") onActivate(event);
  });
}

function paintGanttSelection() {
  const ids = ensureGanttSelectionSet();
  el.timeline?.querySelectorAll?.(".project-gantt-row-label.is-selected, .project-gantt-row-chart.is-selected")
    .forEach(node => node.classList.remove("is-selected"));
  ids.forEach(id => {
    if (!id) return;
    el.timeline?.querySelectorAll?.(`[data-task-id="${CSS.escape(id)}"]`).forEach(node => {
      if (node.classList.contains("project-gantt-row-label") || node.classList.contains("project-gantt-row-chart")) {
        node.classList.add("is-selected");
      }
    });
  });
}

function visibleGanttTaskIds() {
  const labels = el.timeline?.querySelectorAll?.(".project-gantt-row-label[data-task-id]") || [];
  return [...labels].map(node => node.dataset.taskId).filter(Boolean);
}

function bindGanttMeetingRowSelection(labelRow, chartRow, rowId) {
  const id = String(rowId || "").trim();
  if (!id || !labelRow || !chartRow) return;
  let suppressGanttRowActivate = false;
  const onGanttRowPointerDown = event => {
    if (event.target?.closest?.(GANTT_ROW_SELECTION_IGNORE)) return;
    if (!applyGanttMultiSelectEvent(event, id)) return;
    suppressGanttRowActivate = true;
  };
  labelRow.addEventListener("pointerdown", onGanttRowPointerDown);
  const selectRow = event => {
    if (suppressGanttRowActivate) {
      suppressGanttRowActivate = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isListMultiSelectEvent(event)) {
      applyGanttMultiSelectEvent(event, id);
      return;
    }
    clearListSelection();
    selectGanttTaskRow(id, { additive: false, range: false });
  };
  labelRow.addEventListener("click", selectRow);
}

function selectGanttTaskRow(taskId, options = {}) {
  const nextId = String(taskId || "");
  const ids = ensureGanttSelectionSet();
  const additive = Boolean(options.additive);
  const range = Boolean(options.range);
  if (!nextId) {
    ids.clear();
    state.selectedGanttTaskId = "";
    state.ganttSelectionAnchorId = "";
    paintGanttSelection();
    return;
  }
  if (range) {
    const ordered = visibleGanttTaskIds();
    const anchor = state.ganttSelectionAnchorId && ordered.includes(state.ganttSelectionAnchorId)
      ? state.ganttSelectionAnchorId
      : nextId;
    const start = ordered.indexOf(anchor);
    const end = ordered.indexOf(nextId);
    if (start >= 0 && end >= 0) {
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      if (!additive) ids.clear();
      for (let i = lo; i <= hi; i += 1) ids.add(ordered[i]);
      if (!state.ganttSelectionAnchorId) state.ganttSelectionAnchorId = ordered[lo];
      state.selectedGanttTaskId = nextId;
      paintGanttSelection();
      return;
    }
  }
  if (additive) {
    if (ids.has(nextId)) ids.delete(nextId);
    else ids.add(nextId);
  } else {
    ids.clear();
    ids.add(nextId);
  }
  state.ganttSelectionAnchorId = nextId;
  state.selectedGanttTaskId = nextId || [...ids][0] || "";
  paintGanttSelection();
}

function categorySubmenuButtonsHtml() {
  const cats = typeof TaskCategoryPolicy?.listCategories === "function"
    ? TaskCategoryPolicy.listCategories()
    : [];
  return cats.map(item => {
    const hex = typeof TaskCategoryPolicy.normalizeColor === "function"
      ? TaskCategoryPolicy.normalizeColor(item.color)
      : (item.color || "#638576");
    return `<button type="button" role="menuitem" data-category-id="${escapeHtml(item.id)}"><i class="cat-swatch" style="background:${escapeHtml(hex)}" aria-hidden="true"></i>${escapeHtml(item.label)}</button>`;
  }).join("");
}

function categoryMenuFlyoutHtml() {
  return `<div class="menu-item-with-submenu" role="none">
      <button type="button" class="menu-submenu-trigger" role="menuitem" aria-haspopup="true">分类<span class="menu-caret" aria-hidden="true">▸</span></button>
      <div class="gantt-context-submenu" role="menu">${categorySubmenuButtonsHtml()}</div>
    </div>`;
}

const BULK_PRIORITY_OPTIONS = [
  ["general_daily", "一般日常"],
  ["kpi", "KPI"],
  ["important_urgent", "重要紧急"],
  ["paused", "中止暂停"]
];

function prioritySubmenuButtonsHtml() {
  return BULK_PRIORITY_OPTIONS.map(([value, label]) =>
    `<button type="button" role="menuitem" data-priority-id="${escapeHtml(value)}">${escapeHtml(label)}</button>`
  ).join("");
}

function priorityMenuFlyoutHtml() {
  return `<div class="menu-item-with-submenu" role="none">
      <button type="button" class="menu-submenu-trigger" role="menuitem" aria-haspopup="true">任务级别<span class="menu-caret" aria-hidden="true">▸</span></button>
      <div class="gantt-context-submenu" role="menu">${prioritySubmenuButtonsHtml()}</div>
    </div>`;
}

function collectBulkSelectionTargets(listKeys = [], ganttTaskIds = []) {
  const taskIds = [];
  const entryIds = [];
  const seenTasks = new Set();
  const seenEntries = new Set();
  for (const key of listKeys) {
    const idx = String(key).indexOf(":");
    if (idx < 0) continue;
    const kind = key.slice(0, idx);
    const id = key.slice(idx + 1);
    if (kind === "task") {
      if (!id || seenTasks.has(id) || !findTask(id)?.task) continue;
      seenTasks.add(id);
      taskIds.push(id);
    } else if (kind === "entry") {
      if (!id || seenEntries.has(id) || !findEntry(id)?.entry) continue;
      seenEntries.add(id);
      entryIds.push(id);
    }
  }
  for (const taskId of ganttTaskIds) {
    const id = String(taskId || "");
    if (!id) continue;
    if (id.startsWith("meeting:")) {
      entryIdsForMeetingSummary(findMeetingSummaryByGanttRowId(id)).forEach(entryId => {
        if (!entryId || seenEntries.has(entryId) || !findEntry(entryId)?.entry) return;
        seenEntries.add(entryId);
        entryIds.push(entryId);
      });
      continue;
    }
    if (seenTasks.has(id) || !findTask(id)?.task) continue;
    seenTasks.add(id);
    taskIds.push(id);
  }
  return { taskIds, entryIds };
}

function applyPriorityToSelection(priorityId, { listKeys = [], ganttTaskIds = [] } = {}) {
  const allowed = new Set(BULK_PRIORITY_OPTIONS.map(([value]) => value));
  if (!allowed.has(priorityId)) return;
  const priority = migratePriority(priorityId);
  const label = priorityLabel(priority);
  const { taskIds } = collectBulkSelectionTargets(listKeys, ganttTaskIds);
  if (!taskIds.length) {
    showToast("任务级别仅适用于待办任务");
    return;
  }
  taskIds.forEach(id => {
    updateTaskRecords(id, task => {
      task.priority = priority;
    });
  });
  saveData();
  render();
  showToast(`已将 ${taskIds.length} 项设为「${label}」`);
}

function applyCategoryToSelection(categoryId, { listKeys = [], ganttTaskIds = [] } = {}) {
  if (!categoryId || typeof TaskCategoryPolicy?.colorForCategory !== "function") return;
  const category = typeof TaskCategoryPolicy.normalizeCategory === "function"
    ? TaskCategoryPolicy.normalizeCategory(categoryId)
    : categoryId;
  const color = TaskCategoryPolicy.colorForCategory(category);
  const label = typeof TaskCategoryPolicy.labelForCategory === "function"
    ? TaskCategoryPolicy.labelForCategory(category)
    : category;
  const { taskIds, entryIds } = collectBulkSelectionTargets(listKeys, ganttTaskIds);
  let count = 0;

  taskIds.forEach(id => {
    updateTaskRecords(id, task => {
      task.category = category;
      task.color = color;
    });
    syncLinkedEntriesCategory(id, category, color);
    count += 1;
  });
  entryIds.forEach(id => {
    const found = findEntry(id);
    if (!found?.entry) return;
    found.entry.category = category;
    found.entry.color = color;
    count += 1;
  });

  if (!count) {
    showToast("没有可修改的项");
    return;
  }
  saveData();
  render();
  showToast(`已将 ${count} 项设为「${label}」`);
}

/** Prefer fill bar; fall back to invested segments / span so leaf text remains visible. */
function ganttBarLabelGeometry(actual) {
  const fill = Number(actual?.span?.fill) || 0;
  if (actual?.span && fill >= 1.5) {
    return { left: actual.span.left, width: fill };
  }
  if (actual?.segments?.length) {
    const left = Math.min(...actual.segments.map(segment => Number(segment.left) || 0));
    const right = Math.max(...actual.segments.map(segment => (Number(segment.left) || 0) + (Number(segment.width) || 0)));
    if (right - left >= 1.5) return { left, width: right - left };
  }
  if (actual?.span && Number(actual.span.width) >= 1.5) {
    return { left: actual.span.left, width: actual.span.width };
  }
  return null;
}

function createProjectGanttRow(task, buckets, scale = "day", rootId = "", options = {}) {
  const taskTitle = String(task?.title || "").trim();
  if (!TodoListPolicy.hasDisplayTitle(taskTitle)) return null;
  const hasChildTasks = getChildTasks(task.id).length > 0;
  const isParentRow = Boolean(options.isParent || hasChildTasks);
  const progressInfo = resolveGanttRowProgress(task, {
    isParent: isParentRow,
    progress: options.progress
  });
  const actual = taskActualTimelineParts(task, buckets, scale, {
    ...options,
    progress: progressInfo.progress
  });
  const cutoff = task.dueDate ? taskTimelineOffset(task.dueDate, buckets, scale) : null;
  const showDueFlag = cutoff !== null;
  const collapsed = options.isParent ? Boolean(options.collapsed) : state.projectCollapsedTasks.has(task.id);
  const progressText = ganttProgressBarText(progressInfo);
  const selected = ensureGanttSelectionSet().has(task.id) || state.selectedGanttTaskId === task.id;
  const filterContextOnly = Boolean(options.filterContextOnly);
  const enabledLabelColumns = options.enabledLabelColumns || getEnabledGanttLabelColumns();
  const labelRow = document.createElement("div");
  const hopDepth = getTaskDepth(task, rootId);
  const arrangeDepth = Math.max(0, Number(options.treeDepth) || 0);
  const treeDepth = Math.max(hopDepth, arrangeDepth);
  const groupIndent = Math.max(0, Number(options.indentBase) || 0);
  const treeOutline = Boolean(options.treeOutline);
  let foldPrefix = "";
  if (hasChildTasks) {
    foldPrefix = `<button class="project-collapse-button task-tree-toggle gantt-fold-toggle${collapsed ? " is-collapsed" : ""}" type="button" aria-expanded="${collapsed ? "false" : "true"}" aria-label="${collapsed ? "展开子任务" : "折叠子任务"}"></button>`;
  } else if (treeOutline && treeDepth > 0) {
    foldPrefix = `<span class="gantt-tree-rail" aria-hidden="true"></span>`;
  }
  labelRow.className = `project-gantt-row-label ${task.status}${isParentRow ? " is-parent" : ""}${treeOutline ? " is-tree-node" : ""}${selected ? " is-selected" : ""}${filterContextOnly ? " is-filter-context" : ""}${enabledLabelColumns.length ? " has-columns" : ""}`;
  labelRow.style.setProperty("--task-depth", String(treeDepth));
  labelRow.style.setProperty("--gantt-group-indent", String(groupIndent));
  labelRow.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));
  labelRow.dataset.depth = String(treeDepth);
  labelRow.dataset.treeDepth = String(treeDepth);
  labelRow.dataset.taskId = task.id;
  labelRow.title = "单击高亮整行；Ctrl+单击多选；悬停显示＋新建子任务；右键可编辑/更新进度/分类；拖到其他名称可改挂接；双击编辑；右侧时间条仅展示";
  labelRow.innerHTML = `<div class="project-gantt-title is-title-pin">
        ${foldPrefix}
        <strong title="${escapeHtml(taskTitle)}">${escapeHtml(taskTitle)}</strong>
        <button type="button" class="gantt-add-child" title="在此任务下新建子任务" aria-label="在此任务下新建子任务">＋</button>
      </div>${ganttLabelColumnCellsHtml(ganttTaskLabelColumnValues(task), enabledLabelColumns)}`;
  const chartRow = document.createElement("div");
  chartRow.className = `project-gantt-row-chart is-chart-readonly ${task.status}${isParentRow ? " is-parent" : ""}${selected ? " is-selected" : ""}${filterContextOnly ? " is-filter-context" : ""}`;
  chartRow.dataset.taskId = task.id;
  const taskCategoryColor = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
    ? TaskCategoryPolicy.resolveTaskColor(task)
    : (task.color || "#4f8fd6");
  applyCategoryColorStyle(chartRow, taskCategoryColor);
  bindGanttLabelReparent(labelRow, task);
  const meetingSegments = actual.meetingSegments || [];
  const hasEntryLabels = actual.segments.some(segment => segment.label)
    || meetingSegments.some(segment => segment.label);
  const labelGeometry = progressText.short ? ganttBarLabelGeometry(actual) : null;
  // Leaf rows: label each invest bar (hours · note). Parents keep plan-% on the span.
  const showProgressLabel = Boolean(labelGeometry) && (isParentRow || !hasEntryLabels);
  const endClass = actual.end?.overdue ? "is-late" : "is-ontime";
  chartRow.innerHTML = `<div class="project-gantt-lane">
      ${actual.span ? `<i class="gantt-span-track" style="left:${actual.span.left}%;width:${actual.span.width}%" title="起止区间"></i>` : ""}
      ${showProgressLabel ? `<span class="gantt-progress-pct" style="left:${labelGeometry.left}%;width:${labelGeometry.width}%" title="${escapeHtml(progressText.full || progressText.short)}">${escapeHtml(progressText.short)}</span>` : ""}
      ${actual.segments.map(segment => `<i class="gantt-actual-bar" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label || "实际投入")}"></i>
      ${!isParentRow && segment.label ? `<span class="gantt-progress-pct gantt-entry-label" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label)}">${escapeHtml(segment.label)}</span>` : ""}`).join("")}
      ${meetingSegments.map(segment => `<i class="gantt-meeting-bar" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label || "会议投入")}"></i>
      ${!isParentRow && segment.label ? `<span class="gantt-progress-pct gantt-entry-label" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label)}">${escapeHtml(segment.label)}</span>` : ""}`).join("")}
      ${actual.startTick ? `<u class="gantt-start-tick" style="left:${actual.startTick.offset}%" title="实际开始：${actual.startTick.dateKey}"></u>` : ""}
      ${actual.end ? `<u class="gantt-end-marker ${endClass}" style="left:${actual.end.offset}%" title="结束：${actual.end.dateKey}"></u>` : ""}
      ${showDueFlag ? `<u class="gantt-cutoff-flag" style="left:${cutoff}%" title="${escapeHtml(ganttCutoffTitle(task))}"></u>` : ""}
    </div>`;
  if (showProgressLabel) {
    fitGanttProgressLabel(chartRow.querySelector(".gantt-progress-pct:not(.gantt-entry-label)"), progressText.short);
  }
  chartRow.querySelectorAll(".gantt-entry-label").forEach(node => fitGanttProgressLabel(node, node.textContent));
  const openTask = () => openTaskDialog(task);
  let suppressGanttRowActivate = false;
  const onGanttRowPointerDown = event => {
    if (event.target?.closest?.(GANTT_ROW_SELECTION_IGNORE)) return;
    if (!applyGanttMultiSelectEvent(event, task.id)) return;
    suppressGanttRowActivate = true;
  };
  labelRow.addEventListener("pointerdown", onGanttRowPointerDown);
  const selectRow = event => {
    if (event.target?.closest?.(".task-tree-toggle, .gantt-add-child")) return;
    if (suppressGanttRowActivate) {
      suppressGanttRowActivate = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isListMultiSelectEvent(event)) {
      applyGanttMultiSelectEvent(event, task.id);
      return;
    }
    clearListSelection();
    selectGanttTaskRow(task.id, { additive: false, range: false });
  };
  labelRow.querySelector(".task-tree-toggle")?.addEventListener("click", event => {
    event.stopPropagation();
    const isProjectRoot = Boolean(options.isParent && (!rootId || task.id === rootId));
    if (isProjectRoot) toggleProjectSection(task.id);
    else toggleProjectTask(task.id);
  });
  labelRow.querySelector(".gantt-add-child")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    openNewChildTaskFromGantt(task);
  });
  labelRow.addEventListener("click", selectRow);
  labelRow.addEventListener("dblclick", openTask);
  chartRow.addEventListener("pointerdown", onGanttRowPointerDown);
  chartRow.addEventListener("click", selectRow);
  chartRow.addEventListener("dblclick", openTask);
  bindGanttRowContextMenu(labelRow, task);
  bindGanttRowContextMenu(chartRow, task);
  return { labelRow, chartRow };
}

let ganttContextMenuEl = null;
let ganttContextMenuTaskId = "";
let contextMenuListKeys = null;
let listContextMenuOpen = null;
let contextMenuOpenedAt = 0;

function positionGanttContextMenu(menu, event) {
  contextMenuOpenedAt = Date.now();
  menu.classList.remove("hidden");
  menu.classList.add("is-open");
  menu.hidden = false;
  menu.removeAttribute("hidden");
  menu.style.cssText = [
    "position:fixed",
    "display:block",
    "visibility:visible",
    "opacity:1",
    "pointer-events:auto",
    "z-index:2147483646",
    "min-width:168px",
    "max-height:none",
    "overflow-y:visible"
  ].join(";");
  const pad = 8;
  const anchorX = Number(event?.clientX);
  const anchorY = Number(event?.clientY);
  const place = () => {
    if (!menu.classList.contains("is-open")) return;
    const rect = menu.getBoundingClientRect();
    const maxHeight = Math.max(160, window.innerHeight - pad * 2);
    let width = Math.max(rect.width || 0, 168);
    let height = rect.height || 140;
    if (height > maxHeight) {
      menu.style.maxHeight = `${maxHeight}px`;
      menu.style.overflowY = "auto";
      height = maxHeight;
    }
    let left = Number.isFinite(anchorX) ? anchorX : pad;
    let top = Number.isFinite(anchorY) ? anchorY : pad;
    if (left + width > window.innerWidth - pad) left = window.innerWidth - width - pad;
    if (top + height > window.innerHeight - pad) top = window.innerHeight - height - pad;
    menu.style.left = `${Math.max(pad, left)}px`;
    menu.style.top = `${Math.max(pad, top)}px`;
  };
  place();
  requestAnimationFrame(place);
}

function shouldIgnoreContextMenuDismiss() {
  return Date.now() - contextMenuOpenedAt < 450;
}

function positionContextSubmenu(host) {
  const submenu = host?.querySelector?.(":scope > .gantt-context-submenu");
  if (!submenu) return;
  const pad = 8;
  submenu.classList.remove("is-flip-up", "is-flip-left");
  submenu.style.maxHeight = "";
  submenu.style.visibility = "hidden";
  submenu.style.display = "block";
  void submenu.offsetWidth;
  let rect = submenu.getBoundingClientRect();
  if (rect.right > window.innerWidth - pad) submenu.classList.add("is-flip-left");
  void submenu.offsetWidth;
  rect = submenu.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();
  const availDown = Math.max(80, window.innerHeight - pad - (hostRect.top - 4));
  const availUp = Math.max(80, hostRect.bottom + 4 - pad);
  const needed = Math.max(rect.height, submenu.scrollHeight || 0);
  if (needed > availDown && availUp > availDown) {
    submenu.classList.add("is-flip-up");
    submenu.style.maxHeight = `${Math.min(360, availUp)}px`;
  } else {
    submenu.style.maxHeight = `${Math.min(360, availDown)}px`;
  }
  submenu.style.visibility = "";
  submenu.style.display = "";
}

function ensureGanttContextMenu() {
  if (ganttContextMenuEl) return ganttContextMenuEl;
  ganttContextMenuEl = document.createElement("div");
  ganttContextMenuEl.id = "ganttContextMenu";
  ganttContextMenuEl.className = "gantt-context-menu hidden";
  ganttContextMenuEl.setAttribute("role", "menu");
  document.body.appendChild(ganttContextMenuEl);
  ganttContextMenuEl.addEventListener("mouseover", event => {
    const host = event.target?.closest?.(".menu-item-with-submenu");
    if (!host || !ganttContextMenuEl.contains(host)) return;
    if (ganttContextMenuEl._submenuHost === host) return;
    ganttContextMenuEl._submenuHost = host;
    positionContextSubmenu(host);
  });
  ganttContextMenuEl.addEventListener("click", event => {
    const fromList = Array.isArray(contextMenuListKeys);
    const listKeys = fromList ? [...contextMenuListKeys] : [];
    const ganttTaskIds = fromList ? [] : [...ensureGanttSelectionSet()];
    const categoryBtn = event.target?.closest?.("[data-category-id]");
    if (categoryBtn) {
      event.preventDefault();
      event.stopPropagation();
      const categoryId = categoryBtn.dataset.categoryId;
      hideGanttContextMenu();
      applyCategoryToSelection(categoryId, { listKeys, ganttTaskIds });
      return;
    }
    const priorityBtn = event.target?.closest?.("[data-priority-id]");
    if (priorityBtn) {
      event.preventDefault();
      event.stopPropagation();
      const priorityId = priorityBtn.dataset.priorityId;
      hideGanttContextMenu();
      applyPriorityToSelection(priorityId, { listKeys, ganttTaskIds });
      return;
    }
    if (event.target?.closest?.(".menu-submenu-trigger, .menu-item-with-submenu")) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const listActionBtn = event.target?.closest?.("[data-list-action]");
    if (listActionBtn) {
      event.preventDefault();
      event.stopPropagation();
      const action = listActionBtn.dataset.listAction;
      const open = listContextMenuOpen;
      const entryId = ganttContextMenuEl?.dataset?.entryId || "";
      hideGanttContextMenu();
      if (action === "edit") {
        if (typeof open === "function") open();
        else if (entryId) {
          const found = findEntry(entryId);
          if (found?.entry) openEntryDialog(found.entry.start, found.entry, found.dateKey);
        }
      } else if (action === "delete" && entryId) {
        confirmDeleteCalendarEntry(entryId);
      }
      return;
    }
    const button = event.target?.closest?.("[data-gantt-action]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const action = button.dataset.ganttAction;
    const task = findTask(ganttContextMenuTaskId)?.task;
    const mergeIds = fromList
      ? listKeys.filter(key => String(key).startsWith("task:")).map(key => String(key).slice(5)).filter(Boolean)
      : [...ganttTaskIds];
    hideGanttContextMenu();
    if (action === "add-root") {
      openTaskDialog(null, { createKind: "task" });
      return;
    }
    if (action === "merge-selection") {
      mergeSelectedTasksIntoNew(mergeIds);
      return;
    }
    if (!task) return;
    if (action === "edit") openTaskDialog(task);
    else if (action === "update-progress") openProgressQuickUpdate(task);
    else if (action === "add-child") openNewChildTaskFromGantt(task);
    else if (action === "close") requestTaskCompletion(task);
    else if (action === "delete") confirmDeleteTask(task);
  });
  // Only left-click outside dismisses; ignore the opening right-click sequence.
  document.addEventListener("mousedown", event => {
    if (!ganttContextMenuEl || ganttContextMenuEl.classList.contains("hidden")) return;
    if (ganttContextMenuEl.contains(event.target)) return;
    if (event.button !== 0) return;
    if (shouldIgnoreContextMenuDismiss()) return;
    hideGanttContextMenu();
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (ganttContextMenuEl && !ganttContextMenuEl.classList.contains("hidden")) {
      hideGanttContextMenu();
      return;
    }
    if (event.target?.closest?.("dialog[open], input, textarea, select, [contenteditable='true']")) return;
    if (ensureListSelectionSet().size) clearListSelection();
    if (ensureGanttSelectionSet().size) selectGanttTaskRow("");
  });
  return ganttContextMenuEl;
}

function hideGanttContextMenu() {
  if (!ganttContextMenuEl) return;
  ganttContextMenuEl._submenuHost = null;
  ganttContextMenuEl.querySelectorAll(".gantt-context-submenu").forEach(node => {
    node.classList.remove("is-flip-up", "is-flip-left");
    node.style.maxHeight = "";
    node.style.display = "";
    node.style.visibility = "";
  });
  ganttContextMenuEl.style.cssText = "";
  ganttContextMenuEl.className = "gantt-context-menu hidden";
  ganttContextMenuEl.hidden = true;
  ganttContextMenuEl.setAttribute("hidden", "");
  ganttContextMenuTaskId = "";
  contextMenuListKeys = null;
  listContextMenuOpen = null;
  if (ganttContextMenuEl) delete ganttContextMenuEl.dataset.entryId;
}

function taskContextActionsMenuHtml({ multi = false, ended = false, canMerge = false, canUpdateProgress = false } = {}) {
  const singleActions = multi
    ? ""
    : [
      `<button type="button" role="menuitem" data-gantt-action="edit">编辑</button>`,
      canUpdateProgress
        ? `<button type="button" role="menuitem" data-gantt-action="update-progress">更新进度…</button>`
        : "",
      `<button type="button" role="menuitem" data-gantt-action="add-child">新建子任务</button>`
    ].join("");
  const endActions = multi
    ? ""
    : `<button type="button" role="menuitem" data-gantt-action="close">${ended ? "恢复任务" : "关闭任务"}</button>
    <button type="button" role="menuitem" data-gantt-action="delete" class="is-danger">删除…</button>`;
  return `${singleActions}
    ${categoryMenuFlyoutHtml()}
    ${priorityMenuFlyoutHtml()}
    ${canMerge ? `<button type="button" role="menuitem" data-gantt-action="merge-selection">合并为一条…</button>` : ""}
    ${endActions}`;
}

/** Meeting/entry menu: same chrome as todo, actions that apply to calendar rows. */
function entryContextActionsMenuHtml({ multi = false } = {}) {
  return `${multi ? "" : `<button type="button" role="menuitem" data-list-action="edit">编辑</button>`}
    ${categoryMenuFlyoutHtml()}
    ${multi ? "" : `<button type="button" role="menuitem" data-list-action="delete" class="is-danger">删除…</button>`}`;
}

function confirmDeleteCalendarEntry(entryId) {
  const found = findEntry(entryId);
  if (!found?.entry) {
    showToast("未找到该会议");
    return;
  }
  const title = String(found.entry.title || "").trim() || "该会议";
  appConfirm({
    title: "删除会议",
    message: `确定删除「${title}」？此操作不可撤销。`,
    confirmLabel: "删除",
    danger: true
  }).then(ok => {
    if (!ok) return;
    const day = getDay(found.dateKey);
    const deleted = day.entries.find(entry => entry.id === entryId);
    day.entries = day.entries.filter(entry => entry.id !== entryId);
    if (deleted?.taskId) {
      const linked = findTask(deleted.taskId)?.task;
      if (linked && !["done", "closed"].includes(linked.status)) {
        applyAutomaticTaskStatus(linked);
        linked.updatedAt = new Date().toISOString();
      }
    }
    if (state.editingEntryId === entryId) {
      state.editingEntryId = null;
      state.editingEntryDateKey = null;
      el.entryDialog?.close?.();
    }
    saveData();
    render();
    showToast("会议已删除");
  });
}

function canOpenProgressQuickUpdate(task) {
  if (!task?.id) return false;
  if (TaskStatusPolicy.isEndedStatus?.(task.status)) return false;
  return true;
}

function buildNativeTaskContextMenuItems({
  multi = false,
  ended = false,
  canMerge = false,
  canUpdateProgress = false
} = {}) {
  const categories = (typeof TaskCategoryPolicy?.listCategories === "function"
    ? TaskCategoryPolicy.listCategories()
    : (state.categories || []))
    .map(item => ({
      id: `category:${item.id}`,
      label: String(item.label || item.id || "")
    }))
    .filter(item => item.label);
  const priorities = BULK_PRIORITY_OPTIONS.map(([value, label]) => ({
    id: `priority:${value}`,
    label
  }));
  const items = [];
  if (!multi) {
    items.push({ id: "edit", label: "编辑" });
    if (canUpdateProgress) items.push({ id: "update-progress", label: "更新进度…" });
    items.push({ id: "add-child", label: "新建子任务" });
    items.push({ type: "separator" });
  }
  if (categories.length) items.push({ label: "分类", submenu: categories });
  if (priorities.length) items.push({ label: "任务级别", submenu: priorities });
  if (canMerge) items.push({ id: "merge-selection", label: "合并为一条…" });
  if (!multi) {
    items.push({ type: "separator" });
    items.push({ id: "close", label: ended ? "恢复任务" : "关闭任务" });
    items.push({ id: "delete", label: "删除…" });
  }
  return items;
}

async function runNativeContextMenuAction(action, {
  task = null,
  listKeys = null,
  ganttTaskIds = [],
  open = null
} = {}) {
  if (!action) return;
  if (String(action).startsWith("category:")) {
    applyCategoryToSelection(String(action).slice("category:".length), {
      listKeys: listKeys || [],
      ganttTaskIds
    });
    return;
  }
  if (String(action).startsWith("priority:")) {
    applyPriorityToSelection(String(action).slice("priority:".length), {
      listKeys: listKeys || [],
      ganttTaskIds
    });
    return;
  }
  if (action === "merge-selection") {
    const mergeIds = Array.isArray(listKeys)
      ? listKeys.filter(key => String(key).startsWith("task:")).map(key => String(key).slice(5)).filter(Boolean)
      : [...ganttTaskIds];
    mergeSelectedTasksIntoNew(mergeIds);
    return;
  }
  if (action === "edit") {
    if (typeof open === "function") open();
    else if (task) openTaskDialog(task);
    return;
  }
  if (!task) return;
  if (action === "update-progress") openProgressQuickUpdate(task);
  else if (action === "add-child") openNewChildTaskFromGantt(task);
  else if (action === "close") requestTaskCompletion(task);
  else if (action === "delete") confirmDeleteTask(task);
}

function showDomTaskContextMenu(event, {
  task = null,
  multi = false,
  ended = false,
  canMerge = false,
  canUpdateProgress = false,
  entryOpen = null,
  entryId = ""
} = {}) {
  const menu = ensureGanttContextMenu();
  if (task) {
    ganttContextMenuTaskId = task.id;
    listContextMenuOpen = null;
    delete menu.dataset.entryId;
    menu.innerHTML = taskContextActionsMenuHtml({
      multi,
      ended,
      canMerge,
      canUpdateProgress
    });
  } else {
    ganttContextMenuTaskId = "";
    listContextMenuOpen = typeof entryOpen === "function" ? entryOpen : null;
    if (entryId) menu.dataset.entryId = entryId;
    else delete menu.dataset.entryId;
    menu.innerHTML = entryContextActionsMenuHtml({ multi });
  }
  positionGanttContextMenu(menu, event);
}

async function popupNativeTaskContextMenu(event, {
  task = null,
  multi = false,
  ended = false,
  canMerge = false,
  canUpdateProgress = false,
  listKeys = null,
  ganttTaskIds = [],
  open = null
} = {}) {
  if (!window.desktopAPI?.popupContextMenu) return false;
  const started = Date.now();
  // Electron Menu.popup x/y are screen coordinates. clientX/Y place the menu off-window.
  const payload = {
    items: buildNativeTaskContextMenuItems({ multi, ended, canMerge, canUpdateProgress })
  };
  const screenX = Number(event?.screenX);
  const screenY = Number(event?.screenY);
  if (Number.isFinite(screenX) && Number.isFinite(screenY)) {
    payload.x = Math.round(screenX);
    payload.y = Math.round(screenY);
  }
  const action = await window.desktopAPI.popupContextMenu(payload);
  // Native popup that closes instantly usually failed on frameless windows.
  if (action == null && Date.now() - started < 200) return false;
  await runNativeContextMenuAction(action, { task, listKeys, ganttTaskIds, open });
  return true;
}

async function showListItemContextMenu(event, focus = {}) {
  if (!focus?.kind || !focus?.id) return;
  try {
    event.preventDefault();
    event.stopPropagation();
  } catch { /* event may be synthetic */ }
  const key = listSelectionKey(focus.kind, focus.id);
  const keys = ensureListSelectionSet();
  if (!keys.has(key)) {
    keys.clear();
    keys.add(key);
    paintListSelection();
  }
  const listKeys = [...keys];
  contextMenuListKeys = listKeys;
  const multi = keys.size > 1;
  if (focus.kind === "task") {
    // Prefer the task object from the card closure; same popup path as Gantt.
    const task = focus.task || findTask(focus.id)?.task;
    if (!task) {
      showToast("未找到该任务");
      return;
    }
    await showGanttContextMenu(event, task, {
      listKeys,
      open: typeof focus.open === "function" ? focus.open : null
    });
    return;
  }
  showDomTaskContextMenu(event, {
    multi,
    entryOpen: typeof focus.open === "function" ? focus.open : null,
    entryId: focus.id
  });
}

function showGanttMeetingContextMenu(event, meeting, rowId) {
  if (!meeting || !rowId) return;
  event.preventDefault();
  event.stopPropagation();
  const ids = ensureGanttSelectionSet();
  if (!ids.has(rowId)) selectGanttTaskRow(rowId);
  contextMenuListKeys = null;
  const first = meeting.entries?.[0];
  const entryId = first?.entry?.id || "";
  const selectedMeetings = [...ensureGanttSelectionSet()].filter(id => id.startsWith("meeting:"));
  const multi = selectedMeetings.length > 1;
  showDomTaskContextMenu(event, {
    multi,
    entryId,
    entryOpen: () => {
      if (first) openEntryDialog(first.entry.start, first.entry, first.dateKey);
    }
  });
}

async function showGanttContextMenu(event, task, { listKeys = null, open = null } = {}) {
  if (!task?.id) return;
  try {
    event.preventDefault();
    event.stopPropagation();
  } catch { /* synthetic */ }
  const fromList = Array.isArray(listKeys);
  if (fromList) {
    contextMenuListKeys = listKeys;
  } else {
    const ids = ensureGanttSelectionSet();
    if (!ids.has(task.id)) selectGanttTaskRow(task.id);
    contextMenuListKeys = null;
  }
  const selected = fromList
    ? listKeys.filter(key => String(key).startsWith("task:")).map(key => String(key).slice(5)).filter(Boolean)
    : [...ensureGanttSelectionSet()];
  const mergeableCount = selected.filter(id => isTodoListTask(findTask(id)?.task)).length;
  const multi = selected.length > 1;
  // In-page DOM menu: follows the click and matches glass chrome. Native OS menu
  // ignores app theme and often lands at the wrong screen point on frameless windows.
  showDomTaskContextMenu(event, {
    task,
    multi,
    ended: TaskStatusPolicy.isEndedStatus?.(task.status),
    canMerge: mergeableCount >= 2,
    canUpdateProgress: !multi && canOpenProgressQuickUpdate(task),
    listKeys: fromList ? listKeys : null,
    ganttTaskIds: fromList ? [] : selected,
    open
  });
}

function showGanttBlankContextMenu(event) {
  event.preventDefault();
  event.stopPropagation();
  const menu = ensureGanttContextMenu();
  ganttContextMenuTaskId = "";
  contextMenuListKeys = null;
  listContextMenuOpen = null;
  menu.innerHTML = `
    <button type="button" role="menuitem" data-gantt-action="add-root">新建父级任务</button>`;
  positionGanttContextMenu(menu, event);
}

function isGanttTaskRowContextTarget(target) {
  return Boolean(target?.closest?.(
    ".project-gantt-row-label, .project-gantt-row-chart, .gantt-context-menu, .project-gantt-resize-handle, button, input, select, textarea, a"
  ));
}

function bindGanttBlankContextMenu(root) {
  if (!root || root.dataset.ganttBlankMenuBound === "1") return;
  root.dataset.ganttBlankMenuBound = "1";
  root.addEventListener("contextmenu", event => {
    if (isGanttTaskRowContextTarget(event.target)) return;
    showGanttBlankContextMenu(event);
  });
}

function bindGanttRowContextMenu(row, task) {
  if (!row || !task?.id) return;
  row.addEventListener("contextmenu", event => {
    event.preventDefault();
    event.stopPropagation();
    showGanttContextMenu(event, task);
  });
}

function isGanttReparentDrag(dataTransfer) {
  const types = [...(dataTransfer?.types || [])];
  return types.includes("text/gantt-reparent");
}

function isGanttMeetingLinkDrag(dataTransfer) {
  const types = [...(dataTransfer?.types || [])];
  return types.includes("text/gantt-link-meeting");
}

function findMeetingSummaryForEntry(entryId = "") {
  const id = String(entryId || "").trim();
  if (!id) return null;
  return getCalendarMeetingSummaries().find(meeting =>
    (meeting.entries || []).some(({ entry }) => entry.id === id)
  ) || null;
}

function linkMeetingToTaskByEntryId(entryId, taskId) {
  const meeting = findMeetingSummaryForEntry(entryId);
  const parentId = String(taskId || "").trim();
  if (!meeting || !parentId) return false;
  if (parentId.startsWith("meeting:")) {
    showToast("请拖到真实待办任务行上", 2600);
    return false;
  }
  const parent = findTask(parentId)?.task;
  if (!parent) {
    showToast("未找到目标任务", 2600);
    return false;
  }
  const category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
    ? TaskCategoryPolicy.resolveTaskCategory(parent)
    : (parent.category || "work");
  const color = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
    ? TaskCategoryPolicy.resolveTaskColor(parent)
    : (parent.color || "amber");
  let linked = 0;
  (meeting.entries || []).forEach(({ entry }) => {
    if (!entry?.id) return;
    entry.taskId = parentId;
    entry.category = category;
    entry.color = color;
    linked += 1;
  });
  if (!linked) return false;
  state.projectCollapsedSections.delete(parentId);
  state.projectCollapsedTasks.delete(parentId);
  ensureGanttTaskTreeForReparent();
  ensureGanttTreeDepthForChild(1);
  saveData();
  render();
  selectGanttTaskRow(parentId);
  showToast(`已将会议「${meeting.title}」挂到「${parent.title}」下（会议计入该任务投入）`, 4600);
  return true;
}

function unlinkMeetingFromTaskByEntryId(entryId) {
  const meeting = findMeetingSummaryForEntry(entryId);
  if (!meeting) {
    showToast("未找到该会议", 2600);
    return false;
  }
  const linkedEntries = (meeting.entries || []).filter(({ entry }) => String(entry?.taskId || "").trim());
  if (!linkedEntries.length) {
    showToast("该会议未挂接任务", 2200);
    return false;
  }
  linkedEntries.forEach(({ entry }) => {
    entry.taskId = "";
  });
  saveData();
  render();
  showToast(`已解除「${meeting.title}」的任务挂接`, 3600);
  return true;
}

function handleGanttMeetingLinkDrop(event) {
  if (!isGanttMeetingLinkDrag(event.dataTransfer)) return false;
  event.preventDefault();
  clearGanttReparentDropMarks();
  const entryId = event.dataTransfer.getData("text/entry-id");
  if (!entryId) return true;
  const parentId = ganttDropTargetTaskIdFromEvent(event);
  if (parentId) linkMeetingToTaskByEntryId(entryId, parentId);
  else unlinkMeetingFromTaskByEntryId(entryId);
  return true;
}

function bindGanttMeetingLinkDropSurface(container) {
  if (!container || container.dataset.meetingLinkDropBound === "1") return;
  container.dataset.meetingLinkDropBound = "1";
  container.addEventListener("dragover", event => {
    if (!isGanttMeetingLinkDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  });
  container.addEventListener("drop", event => {
    handleGanttMeetingLinkDrop(event);
  });
}

function ganttDropTargetTaskIdFromEvent(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY)
    ?.closest?.("[data-task-id].project-gantt-row-label, [data-task-id].project-gantt-row-chart");
  const taskId = String(hit?.dataset?.taskId || "").trim();
  if (!taskId || taskId.startsWith("meeting:")) return "";
  return taskId;
}

function clearGanttReparentDropMarks() {
  document.querySelectorAll(".drop-reparent").forEach(node => node.classList.remove("drop-reparent"));
}

function bindGanttReparentDropTarget(node, task) {
  if (!node || !task?.id) return;
  node.addEventListener("dragover", event => {
    if (!isGanttReparentDrag(event.dataTransfer) && !isGanttMeetingLinkDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    node.classList.add("drop-reparent");
    const pair = node.classList.contains("project-gantt-row-chart")
      ? document.querySelector(`.project-gantt-row-label[data-task-id="${task.id}"]`)
      : document.querySelector(`.project-gantt-row-chart[data-task-id="${task.id}"]`);
    pair?.classList.add("drop-reparent");
  });
  node.addEventListener("dragleave", event => {
    if (event.relatedTarget && node.contains(event.relatedTarget)) return;
    node.classList.remove("drop-reparent");
    document.querySelector(`.project-gantt-row-label[data-task-id="${task.id}"]`)?.classList.remove("drop-reparent");
    document.querySelector(`.project-gantt-row-chart[data-task-id="${task.id}"]`)?.classList.remove("drop-reparent");
  });
  node.addEventListener("drop", event => {
    if (isGanttMeetingLinkDrag(event.dataTransfer)) {
      event.preventDefault();
      event.stopPropagation();
      clearGanttReparentDropMarks();
      const entryId = event.dataTransfer.getData("text/entry-id");
      if (entryId) linkMeetingToTaskByEntryId(entryId, task.id);
      return;
    }
    if (!isGanttReparentDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.stopPropagation();
    clearGanttReparentDropMarks();
    const sourceId = event.dataTransfer.getData("text/task-id");
    if (!sourceId) return;
    reparentTaskOnto(sourceId, task.id);
  });
}

function bindGanttMeetingLinkDrag(labelRow, meeting) {
  const entryId = meeting?.entries?.[0]?.entry?.id || "";
  if (!labelRow || !entryId) return;
  bindLeftButtonDragGate(labelRow, {
    ignoreSelector: ".task-tree-toggle, .gantt-add-child, button, a, input, select, textarea"
  });
  labelRow.addEventListener("dragstart", event => {
    if (isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("text/entry-id", entryId);
    event.dataTransfer.setData("text/gantt-link-meeting", "1");
    event.dataTransfer.effectAllowed = "move";
    labelRow.classList.add("dragging");
  });
  labelRow.addEventListener("dragend", () => {
    labelRow.classList.remove("dragging");
    clearGanttReparentDropMarks();
  });
}

function bindGanttLabelReparent(labelRow, task) {
  if (!labelRow || !task?.id) return;
  bindLeftButtonDragGate(labelRow, {
    ignoreSelector: ".task-tree-toggle, .gantt-add-child, button, a, input, select, textarea"
  });
  labelRow.addEventListener("dragstart", event => {
    if (event.target?.closest?.(".task-tree-toggle, .gantt-add-child")) {
      event.preventDefault();
      return;
    }
    if (isListMultiSelectEvent(event)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("text/task-id", task.id);
    event.dataTransfer.setData("text/gantt-reparent", "1");
    event.dataTransfer.effectAllowed = "move";
    labelRow.classList.add("dragging");
  });
  labelRow.addEventListener("dragend", () => {
    labelRow.classList.remove("dragging");
    clearGanttReparentDropMarks();
  });
  bindGanttReparentDropTarget(labelRow, task);
}

function ensureGanttTreeDepthForChild(minDepth = 1) {
  const config = getGanttArrangeConfig();
  const depth = config?.treeDepth;
  if (depth == null) return false;
  if (Number(depth) >= minDepth) return false;
  saveGanttArrangeConfig({
    ...config,
    treeDepth: minDepth
  });
  return true;
}

function collectTaskStartIsos(task) {
  if (!task) return [];
  const schedule = getTaskScheduleInfo(task.id);
  return [task.startOverrideAt, task.startedAt, schedule?.firstStartIso]
    .map(value => String(value || "").trim())
    .filter(Boolean);
}

function earliestStartIsoForParentTree(parent) {
  if (!parent) return "";
  const descendants = getDescendantTasks(parent.id);
  const stamps = [
    ...collectTaskStartIsos(parent),
    ...descendants.flatMap(collectTaskStartIsos)
  ];
  return typeof TaskWorkPolicy?.pickEarliestIso === "function"
    ? TaskWorkPolicy.pickEarliestIso(stamps)
    : stamps.sort()[0] || "";
}

function syncParentStartFromDescendants(parentId) {
  const parent = findTask(parentId)?.task;
  if (!parent) return false;
  const descendants = getDescendantTasks(parent.id);
  const stamps = descendants.length
    ? [
      ...collectTaskStartIsos(parent),
      ...descendants.flatMap(collectTaskStartIsos)
    ]
    : collectTaskStartIsos(parent);
  const earliest = typeof TaskWorkPolicy?.pickEarliestIso === "function"
    ? TaskWorkPolicy.pickEarliestIso(stamps)
    : stamps.sort()[0] || "";
  const current = String(parent.startOverrideAt || parent.startedAt || "").trim();
  if (!earliest) {
    if (!current || getTaskScheduleInfo(parent.id)) return false;
    updateTaskRecords(parentId, task => {
      task.startedAt = "";
      task.startOverrideAt = "";
      task.updatedAt = new Date().toISOString();
    });
    findTaskRecords(parentId).forEach(({ task }) => applyAutomaticTaskStatus(task));
    refreshTaskStatusForId(parentId);
    return true;
  }
  if (current && earliest >= current) return false;
  updateTaskRecords(parentId, task => {
    task.startedAt = earliest;
    task.startOverrideAt = earliest;
    task.updatedAt = new Date().toISOString();
  });
  findTaskRecords(parentId).forEach(({ task }) => applyAutomaticTaskStatus(task));
  refreshTaskStatusForId(parentId);
  return true;
}

function syncAncestorStartsFromChild(childId) {
  const child = findTask(childId)?.task;
  if (!child) return false;
  let parentId = child.parentId || child.parentTaskId || child.parentTask || child.parent || "";
  let changed = false;
  const seen = new Set();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    if (syncParentStartFromDescendants(parentId)) changed = true;
    const parent = findTask(parentId)?.task;
    if (!parent) break;
    parentId = parent.parentId || parent.parentTaskId || parent.parentTask || parent.parent || "";
  }
  return changed;
}

function ensureGanttTaskTreeForReparent() {
  const config = getGanttArrangeConfig();
  if (typeof GanttArrangePolicy?.isTreeEnabled === "function" && GanttArrangePolicy.isTreeEnabled(config)) {
    return false;
  }
  const dimensions = Array.isArray(config?.dimensions) ? config.dimensions.map(dim => ({ ...dim })) : [];
  const treeDim = dimensions.find(dim => dim.id === "taskTree");
  if (treeDim) treeDim.enabled = true;
  else dimensions.unshift({ id: "taskTree", enabled: true });
  saveGanttArrangeConfig({ ...config, dimensions });
  return true;
}

function reparentTaskOnto(sourceId, parentId) {
  if (!sourceId || !parentId) return false;
  const tasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  if (!TaskOptionPolicy.isValidParentTarget({ sourceId, parentId, tasks })) {
    showToast("不能挂到自己或下级任务下", 2600);
    return false;
  }
  const source = findTask(sourceId)?.task;
  const parent = findTask(parentId)?.task;
  if (!source || !parent) return false;
  if ((source.parentId || source.parentTaskId || source.parentTask || source.parent || "") === parentId) {
    showToast(`「${source.title}」已在「${parent.title}」下`, 2600);
    return false;
  }
  const previousParentId = source.parentId || source.parentTaskId || source.parentTask || source.parent || "";
  updateTaskRecords(sourceId, task => {
    task.parentId = parentId;
    task.parentTaskId = "";
    task.parentTask = "";
    task.parent = "";
    task.updatedAt = new Date().toISOString();
  });
  syncAncestorStartsFromChild(sourceId);
  if (previousParentId && previousParentId !== parentId) syncParentStartFromDescendants(previousParentId);
  refreshTaskStatusForId(sourceId);
  // Parent must stay expanded so the new child is visible.
  state.projectCollapsedSections.delete(parentId);
  state.projectCollapsedTasks.delete(parentId);
  const treeEnabled = ensureGanttTaskTreeForReparent();
  const deepened = ensureGanttTreeDepthForChild(1);
  saveData();
  render();
  selectGanttTaskRow(parentId);
  requestAnimationFrame(() => {
    const safeId = typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(sourceId)
      : String(sourceId).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    document.querySelector(`.project-gantt-row-label[data-task-id="${safeId}"]`)
      ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  });
  const hints = [];
  if (treeEnabled) hints.push("已开启甘特「任务项」层级以便显示子任务");
  if (deepened) hints.push("已把展开深度调到第 1 层");
  const hintText = hints.length ? `（${hints.join("；")}）` : "";
  showToast(`已将「${source.title}」挂到「${parent.title}」下，成为其子任务${hintText}`, 4600);
  return true;
}

function calendarMeetingTimelineParts(meeting, buckets, scale = "day") {
  const items = (meeting.entries || []).filter(({ entry }) => isGanttMeetingEntry(entry));
  const segments = mapEntryGanttSegments(items, buckets, scale);
  return { segments };
}

function bindGanttCalendarEntryDrag(node, entryId, chartRow) {
  const id = String(entryId || "").trim();
  if (!id || !node) return;
  node.draggable = true;
  node.addEventListener("dragstart", event => {
    event.stopPropagation();
    event.dataTransfer.setData("text/entry-id", id);
    event.dataTransfer.effectAllowed = "copy";
    node.classList.add("dragging");
    chartRow?.classList.add("dragging");
  });
  node.addEventListener("dragend", () => {
    node.classList.remove("dragging");
    chartRow?.classList.remove("dragging");
  });
}

function createCalendarGanttRow(meeting, buckets, scale = "day", options = {}) {
  const meetingTitle = String(meeting?.title || "").trim();
  if (!TodoListPolicy.hasDisplayTitle(meetingTitle)) return null;
  const parts = calendarMeetingTimelineParts(meeting, buckets, scale);
  const category = options.category || resolveMeetingCategory(meeting);
  const color = typeof TaskCategoryPolicy?.colorForCategory === "function"
    ? TaskCategoryPolicy.colorForCategory(category)
    : "#AA7B39";
  const enabledLabelColumns = options.enabledLabelColumns || getEnabledGanttLabelColumns();
  const rowId = String(options.rowId || meetingGanttRowId(meeting)).trim();
  const selected = ensureGanttSelectionSet().has(rowId) || state.selectedGanttTaskId === rowId;
  const labelRow = document.createElement("div");
  const treeDepth = Math.max(0, Number(options.treeDepth) || 0);
  const groupIndent = Math.max(0, Number(options.groupIndent ?? options.indentBase) || 0);
  const treeOutline = Boolean(options.treeOutline);
  const meetingLead = treeOutline && treeDepth > 0
    ? `<span class="gantt-tree-rail" aria-hidden="true"></span>`
    : "";
  labelRow.className = `project-gantt-row-label meeting${treeOutline && treeDepth > 0 ? " is-tree-node" : ""}${selected ? " is-selected" : ""}${enabledLabelColumns.length ? " has-columns" : ""}`;
  labelRow.style.setProperty("--task-depth", String(treeDepth));
  labelRow.style.setProperty("--gantt-group-indent", String(groupIndent));
  labelRow.style.setProperty("--gantt-extra-cols", String(enabledLabelColumns.length));
  labelRow.dataset.depth = String(treeDepth);
  labelRow.dataset.treeDepth = String(treeDepth);
  labelRow.dataset.taskId = rowId;
  const meetingCategoryLabel = typeof TaskCategoryPolicy?.labelForCategory === "function"
    ? TaskCategoryPolicy.labelForCategory(category)
    : String(category || "");
  labelRow.title = "单击高亮整行；拖动名称可挂到待办任务下（会议计入该任务投入）；拖到空白处可取消挂接；双击或右键编辑/改分类；右侧色条仅展示";
  labelRow.innerHTML = `<div class="project-gantt-title is-title-pin is-meeting">
      ${meetingLead}<strong title="${escapeHtml(meetingTitle)}">${escapeHtml(meetingTitle)}</strong>
    </div>${ganttLabelColumnCellsHtml({
    status: "—",
    priority: "—",
    owner: "—",
    category: meetingCategoryLabel || "—"
  }, enabledLabelColumns)}`;
  const chartRow = document.createElement("div");
  chartRow.className = `project-gantt-row-chart is-chart-readonly meeting${selected ? " is-selected" : ""}`;
  chartRow.dataset.taskId = rowId;
  applyCategoryColorStyle(chartRow, color);
  chartRow.innerHTML = `<div class="project-gantt-lane">
      ${parts.segments.map(segment => `<i class="gantt-meeting-bar" data-entry-id="${escapeHtml(segment.entryId || "")}" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label || "会议")}"></i>
      ${segment.label ? `<span class="gantt-progress-pct gantt-entry-label" style="left:${segment.left}%;width:${segment.width}%" title="${escapeHtml(segment.full || segment.label)}">${escapeHtml(segment.label)}</span>` : ""}`).join("")}
    </div>`;
  bindGanttMeetingLinkDrag(labelRow, meeting);
  bindGanttMeetingRowSelection(labelRow, chartRow, rowId);
  chartRow.querySelectorAll(".gantt-entry-label").forEach(node => fitGanttProgressLabel(node, node.textContent));
  const openMeeting = () => {
    const first = meeting.entries[0];
    if (first) openEntryDialog(first.entry.start, first.entry, first.dateKey);
  };
  labelRow.addEventListener("dblclick", openMeeting);
  labelRow.addEventListener("contextmenu", event => showGanttMeetingContextMenu(event, meeting, rowId));
  chartRow.addEventListener("contextmenu", event => showGanttMeetingContextMenu(event, meeting, rowId));
  return { labelRow, chartRow };
}

function syncLinkedEntriesCategory(taskId, category, color) {
  if (!taskId) return;
  Object.values(state.data || {}).forEach(day => {
    (day.entries || []).forEach(entry => {
      if (entry.taskId !== taskId) return;
      entry.category = category;
      entry.color = color;
    });
  });
}

function syncCategoryColorAcrossData(categoryId) {
  if (!categoryId || typeof TaskCategoryPolicy?.colorForCategory !== "function") return;
  const color = TaskCategoryPolicy.colorForCategory(categoryId);
  Object.values(state.data || {}).forEach(day => {
    (day.tasks || []).forEach(task => {
      if (task.category === categoryId) task.color = color;
    });
    (day.entries || []).forEach(entry => {
      if (entry.category === categoryId) entry.color = color;
    });
  });
  saveData();
}

function bindDialogDismissControls() {
  const dismiss = event => {
    const button = event.target?.closest?.("[data-close-dialog]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    closeDialogById(button.getAttribute("data-close-dialog"));
  };
  document.addEventListener("click", dismiss, true);
}

function closeDialogById(id) {
  const dialog = id ? document.getElementById(id) : null;
  if (!dialog) return false;
  const wasEditingTask = id === "taskDialog";
  // X dismiss on link-confirm: step back to schedule editor (do not wipe the draft).
  if (id === "entryLinkConfirmDialog" && pendingEntrySave?.resolve) {
    cancelPendingEntryLinkConfirm({ closingDialog: dialog });
    return true;
  }
  try {
    if (typeof dialog.close === "function") dialog.close("cancel");
  } catch (_) {
    /* ignore */
  }
  dialog.removeAttribute("open");
  if (dialog.open) {
    try { dialog.open = false; } catch (_) { /* ignore */ }
  }
  if (wasEditingTask) {
    state.editingTaskId = null;
    state.taskSubtaskDrafts = [];
  }
  return true;
}

function closeEditingTask() {
  const task = state.editingTaskId ? findTask(state.editingTaskId)?.task : null;
  if (!task) return;
  const inParentReview = parentReviewAdvanceOnClose;
  suppressParentReviewAdvance = true;
  closeDialogById("taskDialog");
  suppressParentReviewAdvance = false;
  if (TaskStatusPolicy.isEndedStatus(task.status)) {
    toggleTaskCompletion(task);
    if (inParentReview) scheduleParentReviewAdvance();
    return;
  }
  if (inParentReview) parentReviewResumeTaskId = task.id;
  // Reuse the confirm dialog so「关闭并跟踪」stays available.
  requestTaskCompletion(task);
}

function requestTaskCompletion(task) {
  if (!task) return;
  if (TaskStatusPolicy.isEndedStatus(task.status)) {
    toggleTaskCompletion(task);
    return;
  }
  pendingCloseTaskId = task.id;
  if (el.taskCloseConfirmTitle) el.taskCloseConfirmTitle.textContent = "关闭任务";
  if (el.taskCloseConfirmMessage) {
    el.taskCloseConfirmMessage.textContent = `「${task.title}」请确认完成时间与完成情况。「关闭并新建后续」会继承原优先级与上级。`;
  }
  if (el.taskCloseCompletedAt) {
    el.taskCloseCompletedAt.classList.remove("field-error");
    el.taskCloseCompletedAt.value = suggestTaskCloseCompletedAtInput(task);
  }
  if (el.taskCloseCompletionNote) el.taskCloseCompletionNote.value = "";
  fillTaskCloseHistoryPreview(task);
  el.taskCloseConfirmDialog?.showModal();
  setTimeout(() => el.taskCloseCompletionNote?.focus?.(), 40);
}

function confirmCloseTaskChoice(mode = "only") {
  const closeMode = mode === true ? "tracking" : mode === false ? "only" : String(mode || "only");
  const task = pendingCloseTaskId ? findTask(pendingCloseTaskId)?.task : null;
  const thisNote = String(el.taskCloseCompletionNote?.value || "").trim();
  const resumeAfterClose = parentReviewResumeTaskId && task && parentReviewResumeTaskId === task.id;
  const closeRaw = String(el.taskCloseCompletedAt?.value || "").trim();
  const completedAt = fromLocalDateTimeInput(closeRaw);
  const timeline = taskTimelineValidationContext(task, { completedAtIso: completedAt, rawInput: closeRaw });
  if (!timeline.ok) {
    reopenCloseConfirmWithTimeError(task, timeline.message, thisNote, resumeAfterClose);
    return;
  }
  const finishClose = () => {
    pendingCloseTaskId = null;
    parentReviewResumeTaskId = null;
    el.taskCloseConfirmDialog?.close();
    if (!task) return;
    let completionNote;
    if (thisNote) {
      const appended = appendRichProgressNote(
        task.deliveryNote || "",
        thisNote,
        completedAt ? new Date(completedAt) : new Date()
      );
      completionNote = appended.changed ? appended.deliveryNote : (task.deliveryNote || "");
    }
    toggleTaskCompletion(task, {
      createFollowUp: closeMode === "tracking",
      createSuccessor: closeMode === "successor",
      completedAt,
      ...(thisNote ? { completionNote } : {})
    });
    if (closeMode === "only" && (resumeAfterClose || pendingParentReviewQueue.length)) {
      scheduleParentReviewAdvance();
    }
  };
  promptCompletionTimelineConfirm(timeline, { confirmLabel: "仍要关闭", onProceed: finishClose });
}

function createFollowUpTrackingTask(sourceTask, closedAt = "") {
  const closedIso = closedAt || sourceTask.completedAt || new Date().toISOString();
  const dateKey = state.selectedDate || toDateKey(new Date(closedIso)) || toDateKey(new Date());
  const now = new Date();
  const payload = TaskStatusPolicy.buildFollowUpTask(sourceTask, { closedAt: closedIso });
  const trackingTask = {
    id: crypto.randomUUID(),
    ...payload,
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  getDay(dateKey).tasks.push(trackingTask);
  return trackingTask;
}

function createSuccessorWorkTask(sourceTask, closedAt = "") {
  const closedIso = closedAt || sourceTask.completedAt || new Date().toISOString();
  const dateKey = toDateKey(new Date(closedIso)) || state.selectedDate || toDateKey(new Date());
  const now = new Date();
  const payload = TaskStatusPolicy.buildSuccessorTask(sourceTask, { closedAt: closedIso });
  const successorTask = {
    id: crypto.randomUUID(),
    ...payload,
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  getDay(dateKey).tasks.push(successorTask);
  return successorTask;
}

function toggleTaskCompletion(task, options = {}) {
  if (!task) return;
  const closing = !TaskStatusPolicy.isEndedStatus(task.status);
  const now = new Date().toISOString();
  const completedAt = closing
    ? (options.completedAt || now)
    : "";
  const firstStartIso = getTaskScheduleInfo(task.id)?.firstStartIso || task.startOverrideAt || task.startedAt || "";
  const nextStatus = closing ? "done" : getAutomaticTaskStatus(task.id);
  const hasCompletionNote = Object.prototype.hasOwnProperty.call(options, "completionNote");
  const completionNote = hasCompletionNote
    ? (typeof RichNotePolicy !== "undefined"
      ? RichNotePolicy.normalizeNoteForStorage(options.completionNote || "")
      : String(options.completionNote || "").trim())
    : null;
  const sourceSnapshot = closing ? {
    status: task.status,
    completedAt: task.completedAt || "",
    progress: task.progress || 0,
    deliveryNote: task.deliveryNote || "",
    startedAt: task.startedAt || ""
  } : null;
  updateTaskRecords(task.id, record => {
    record.status = nextStatus;
    record.completedAt = closing ? completedAt : "";
    if (closing && !record.startedAt && firstStartIso) record.startedAt = firstStartIso;
    if (closing && completionNote != null) record.deliveryNote = completionNote;
    record.progress = closing ? 100 : ProjectSummaryPolicy.taskProgressPercent({
      status: nextStatus,
      investedHours: getTaskDuration(task.id),
      scheduledHours: getTaskScheduledHours(task.id)
    });
    record.updatedAt = now;
  });
  let followUpTask = null;
  let successorTask = null;
  if (closing && (options.createFollowUp || options.createSuccessor)) {
    const closedTask = findTask(task.id)?.task || { ...task, status: nextStatus, completedAt };
    if (options.createFollowUp) {
      followUpTask = createFollowUpTrackingTask(closedTask, completedAt);
    } else if (options.createSuccessor) {
      successorTask = createSuccessorWorkTask(closedTask, completedAt);
    }
  }
  saveData();
  render();
  if (closing && followUpTask) {
    if (pendingParentReviewQueue.length) parentReviewPausedForFollowUp = true;
    successorDialogCommitted = false;
    pendingSuccessorRollback = {
      sourceId: task.id,
      successorId: followUpTask.id,
      snapshot: sourceSnapshot,
      mode: "followUp"
    };
    showToast("请完善备忘提醒；取消将恢复原任务为未关闭");
    requestAnimationFrame(() => openTaskDialog(followUpTask, { mode: "followUp" }));
  } else if (closing && successorTask) {
    if (pendingParentReviewQueue.length) parentReviewPausedForFollowUp = true;
    successorDialogCommitted = false;
    pendingSuccessorRollback = {
      sourceId: task.id,
      successorId: successorTask.id,
      snapshot: sourceSnapshot,
      mode: "successor"
    };
    showToast("请完善后续任务；取消将恢复原任务为未关闭");
    requestAnimationFrame(() => openTaskDialog(successorTask, { mode: "successor" }));
  } else {
    pendingSuccessorRollback = null;
    showToast(closing ? "任务已关闭" : "任务已恢复");
  }
}

function taskTimelineOffset(dateKey, buckets, scale = "day") {
  const ratio = ProjectViewPolicy.markerRatio?.({
    dateKey,
    buckets,
    projectBucketKey: key => projectBucketKey(key, scale),
    edge: "center",
    scale,
    getMonday,
    fromDateKey
  });
  return ratio == null ? null : ratio * 100;
}

function isGanttMeetingEntry(entry) {
  return entry?.entryType === "calendar" || entry?.category === "meeting";
}

function ganttEntrySegmentLabel(source = {}, hours = 0, fallback = "有投入") {
  const note = String(source.note || "").trim();
  const parts = [];
  if (hours > 0) parts.push(`${trimNumber(hours)}h`);
  else if (Number.isFinite(source.start) && Number.isFinite(source.end) && source.end > source.start) {
    parts.push(`${formatTime(source.start)}–${formatTime(source.end)}`);
  }
  if (note) parts.push(note);
  return parts.join(" · ") || fallback;
}

function mapEntryGanttSegments(investedItems, buckets, scale = "day") {
  const entries = investedItems.map(({ dateKey, entry }) => ({
    dateKey,
    start: Number(entry.start),
    end: Number(entry.end),
    note: String(entry.note || "").trim(),
    hours: getEntryInvestedHours(dateKey, entry) || Math.max(0, Number(entry.end) - Number(entry.start))
  }));
  // Day: split by clock time. Week/month: consecutive days. Quarter: weeks. Year: months.
  if (scale === "day") {
    const geometry = ProjectViewPolicy.entryInvestmentSegments({
      entries,
      ...ganttSegmentPolicyArgs(buckets, scale),
      dayStartHour: state.workStartHour,
      dayEndHour: state.workEndHour
    });
    return geometry.map(segment => {
      const source = entries[segment.entryIndex] || {};
      const hours = Number(source.hours) || 0;
      const item = investedItems[segment.entryIndex];
      const label = ganttEntrySegmentLabel(source, getEntryInvestedHours(item?.dateKey, item?.entry), "有投入");
      return {
        left: segment.leftRatio * 100,
        width: segment.widthRatio * 100,
        label,
        full: label,
        dateKey: segment.dateKey,
        hours,
        note: source.note || "",
        entryId: item?.entry?.id || ""
      };
    });
  }
  const dateKeys = [...new Set(entries.map(item => item.dateKey).filter(Boolean))];
  const geometry = ProjectViewPolicy.investmentSegments({
    investedDateKeys: dateKeys,
    ...ganttSegmentPolicyArgs(buckets, scale)
  });
  return geometry.map(segment => {
    const coveredMeta = entries
      .map((item, entryIndex) => ({ item, entryIndex }))
      .filter(({ item }) => {
        const index = buckets.findIndex(bucket =>
          bucket.key === projectBucketKey(item.dateKey, scale)
        );
        return index >= segment.startIndex && index <= segment.endIndex;
      });
    const covered = coveredMeta.map(row => row.item);
    const firstSource = coveredMeta[0] ? investedItems[coveredMeta[0].entryIndex] : null;
    const investedHours = firstSource ? getEntryInvestedHours(firstSource.dateKey, firstSource.entry) : 0;
    const hours = covered.reduce((sum, item) => sum + (Number(item.hours) || 0), 0);
    const note = covered.length === 1 ? (covered[0].note || "") : "";
    const startKey = buckets[segment.startIndex]?.key || covered[0]?.dateKey || "";
    const endKey = buckets[segment.endIndex]?.key || covered.at(-1)?.dateKey || startKey;
    const label = covered.length === 1
      ? ganttEntrySegmentLabel(covered[0], investedHours, "会议")
      : (hours > 0 ? `${trimNumber(hours)}h` : "会议");
    const full = startKey && endKey && startKey !== endKey
      ? `${label}（${startKey.slice(5)}–${endKey.slice(5)}）`
      : label;
    const entryId = firstSource?.entry?.id || "";
    return {
      left: segment.leftRatio * 100,
      width: segment.widthRatio * 100,
      label,
      full,
      dateKey: startKey,
      hours,
      note,
      entryId
    };
  });
}

/** Week/month+ : one cell per day; same-day work+meeting share the cell by hour ratio. */
function mapDayBucketInvestSegments(workItems, meetingItems, buckets, scale = "week") {
  const byDate = new Map();
  const add = (items, kind) => {
    items.forEach(({ dateKey, entry }) => {
      if (!dateKey) return;
      const hours = getEntryInvestedHours(dateKey, entry);
      if (!(hours > 0)) return;
      const row = byDate.get(dateKey) || { workHours: 0, meetingHours: 0, notes: [] };
      if (kind === "meeting") row.meetingHours += hours;
      else row.workHours += hours;
      const note = String(entry?.note || "").trim();
      if (note && row.notes.length < 2) row.notes.push(note);
      byDate.set(dateKey, row);
    });
  };
  add(workItems, "work");
  add(meetingItems, "meeting");
  const workSegments = [];
  const meetingSegments = [];
  const pureWorkDates = [];
  const pureMeetingDates = [];
  const mixedDates = [];
  [...byDate.keys()].sort().forEach(dateKey => {
    const row = byDate.get(dateKey);
    if (row.workHours > 0 && row.meetingHours > 0) mixedDates.push(dateKey);
    else if (row.workHours > 0) pureWorkDates.push(dateKey);
    else if (row.meetingHours > 0) pureMeetingDates.push(dateKey);
  });
  const args = ganttSegmentPolicyArgs(buckets, scale);
  const pushMerged = (dateKeys, kind) => {
    if (!dateKeys.length) return;
    ProjectViewPolicy.investmentSegments({
      investedDateKeys: dateKeys,
      ...args
    }).forEach(segment => {
      const covered = dateKeys.filter(dateKey => {
        const index = buckets.findIndex(bucket =>
          bucket.key === projectBucketKey(dateKey, scale)
        );
        return index >= segment.startIndex && index <= segment.endIndex;
      });
      const hours = covered.reduce((sum, dateKey) => {
        const row = byDate.get(dateKey);
        return sum + (kind === "meeting" ? row.meetingHours : row.workHours);
      }, 0);
      const startKey = buckets[segment.startIndex]?.key || covered[0] || "";
      const endKey = buckets[segment.endIndex]?.key || covered.at(-1) || startKey;
      const label = hours > 0 ? `${trimNumber(hours)}h` : (kind === "meeting" ? "会议投入" : "有投入");
      const full = startKey && endKey && startKey !== endKey
        ? `${label}（${startKey.slice(5)}–${endKey.slice(5)}）`
        : label;
      const item = {
        left: segment.leftRatio * 100,
        width: segment.widthRatio * 100,
        label,
        full,
        dateKey: startKey,
        hours,
        kind
      };
      if (kind === "meeting") meetingSegments.push(item);
      else workSegments.push(item);
    });
  };
  pushMerged(pureWorkDates, "work");
  pushMerged(pureMeetingDates, "meeting");
  mixedDates.forEach(dateKey => {
    const row = byDate.get(dateKey);
    const geometry = ProjectViewPolicy.investmentSegments({
      investedDateKeys: [dateKey],
      ...args
    })[0];
    if (!geometry) return;
    const total = row.workHours + row.meetingHours;
    const workRatio = row.workHours / total;
    const meetRatio = row.meetingHours / total;
    const left = geometry.leftRatio * 100;
    const width = geometry.widthRatio * 100;
    const tip = [
      `普通 ${trimNumber(row.workHours)}h`,
      `会议 ${trimNumber(row.meetingHours)}h`,
      `合计 ${trimNumber(total)}h`
    ].join(" · ");
    workSegments.push({
      left,
      width: width * workRatio,
      label: `${trimNumber(row.workHours)}h`,
      full: tip,
      dateKey,
      hours: row.workHours,
      kind: "work"
    });
    meetingSegments.push({
      left: left + width * workRatio,
      width: Math.max(0.4, width * meetRatio),
      label: `${trimNumber(row.meetingHours)}h`,
      full: tip,
      dateKey,
      hours: row.meetingHours,
      kind: "meeting"
    });
  });
  return { workSegments, meetingSegments };
}

function buildTaskGanttInvestSegments(workItems, meetingItems, buckets, scale = "day") {
  if (scale === "day") {
    return {
      workSegments: mapEntryGanttSegments(workItems, buckets, scale).map(segment => ({ ...segment, kind: "work" })),
      meetingSegments: mapEntryGanttSegments(meetingItems, buckets, scale).map(segment => ({ ...segment, kind: "meeting" }))
    };
  }
  return mapDayBucketInvestSegments(workItems, meetingItems, buckets, scale);
}

function ganttCutoffTitle(task, todayKey = toDateKey(new Date())) {
  const due = task?.dueDate || "";
  if (!due) return "目标截止";
  const completedKey = task?.completedAt ? toDateKey(new Date(task.completedAt)) : "";
  const compareKey = completedKey || todayKey;
  let deltaText = "";
  if (compareKey && due) {
    const days = Math.round((fromDateKey(compareKey) - fromDateKey(due)) / 86400000);
    if (days === 0) deltaText = completedKey ? " · 按期完成" : " · 今天到期";
    else if (days > 0) deltaText = completedKey ? ` · 延期 ${days} 天` : ` · 已逾期 ${days} 天`;
    else deltaText = completedKey ? ` · 提前 ${-days} 天` : ` · 剩余 ${-days} 天`;
  }
  return `目标截止：${formatDue(task)}${deltaText}`;
}

function taskActualTimelineParts(task, buckets, scale = "day", options = {}) {
  const todayKey = toDateKey(new Date());
  const investedItems = options.investedItems || getTaskScheduleEntries(task.id)
    .filter(item => getEntryInvestedHours(item.dateKey, item.entry) > 0);
  const workItems = investedItems.filter(item => !isGanttMeetingEntry(item.entry));
  const meetingItems = investedItems.filter(item => isGanttMeetingEntry(item.entry));
  const { workSegments, meetingSegments } = buildTaskGanttInvestSegments(
    workItems,
    meetingItems,
    buckets,
    scale
  );
  const isEnded = ["done", "closed"].includes(task.status) || Boolean(task.completedAt);
  const createdDateKey = task.createdAtIso || task.createdAt
    ? toDateKey(new Date(task.createdAtIso || task.createdAt))
    : "";
  const ownStartAt = task.startOverrideAt || task.startedAt
    ? toDateKey(new Date(task.startOverrideAt || task.startedAt))
    : "";
  const investedDateKeys = investedItems.map(item => item.dateKey).filter(Boolean);
  const actualStartAt = typeof TaskWorkPolicy?.rollupActualStartDateKey === "function"
    ? TaskWorkPolicy.rollupActualStartDateKey({ ownStartDateKey: ownStartAt, investedDateKeys })
    : (ownStartAt || investedDateKeys.slice().sort()[0] || "");
  const actualEndAt = task.completedAt ? toDateKey(new Date(task.completedAt)) : "";
  const plannedEndAt = task.dueDate || "";
  const boundary = typeof ProjectViewPolicy.lifecycleRangeKeys === "function"
    ? ProjectViewPolicy.lifecycleRangeKeys({
      createdDateKey,
      plannedEndAt,
      actualStartAt,
      actualEndAt: isEnded ? actualEndAt : "",
      todayKey
    })
    : ProjectViewPolicy.boundaryDateKeys({
      investedDateKeys: investedItems.map(item => item.dateKey),
      startedDateKey: actualStartAt,
      completedDateKey: actualEndAt,
      createdDateKey,
      dueDateKey: plannedEndAt,
      isEnded
    });
  const span = ProjectViewPolicy.progressSpan({
    startDateKey: boundary.start,
    endDateKey: boundary.end,
    todayKey,
    isEnded: true,
    progress: 0,
    ...ganttSegmentPolicyArgs(buckets, scale)
  });
  const markerAt = (dateKey, edge = "center") => {
    if (!dateKey) return null;
    const ratio = ProjectViewPolicy.markerRatio({
      dateKey,
      buckets,
      projectBucketKey: key => projectBucketKey(key, scale),
      edge,
      scale,
      getMonday,
      fromDateKey
    });
    return ratio == null ? null : { offset: ratio * 100, dateKey };
  };
  const endMarker = isEnded && actualEndAt ? markerAt(actualEndAt, "center") : null;
  const isOverdueCompleted = Boolean(
    isEnded && actualEndAt && plannedEndAt && actualEndAt > plannedEndAt
  );
  const hasWorkInvest = workItems.length > 0;
  const startTick = actualStartAt && !hasWorkInvest && !isEnded
    ? markerAt(actualStartAt, "center")
    : null;
  return {
    segments: workSegments,
    meetingSegments,
    span: span ? { left: span.leftRatio * 100, width: span.widthRatio * 100, fill: 0 } : null,
    start: null,
    startTick,
    end: endMarker
      ? { ...endMarker, overdue: isOverdueCompleted }
      : null,
    boundary
  };
}

function toggleProjectSection(projectId) {
  captureProjectGanttRowsScroll();
  if (state.projectCollapsedSections.has(projectId)) state.projectCollapsedSections.delete(projectId);
  else state.projectCollapsedSections.add(projectId);
  renderSchedule();
}

function toggleProjectTask(taskId) {
  captureProjectGanttRowsScroll();
  if (state.projectCollapsedTasks.has(taskId)) state.projectCollapsedTasks.delete(taskId);
  else state.projectCollapsedTasks.add(taskId);
  renderSchedule();
}

function resolveGanttTreeParent(taskId) {
  return findTask(taskId)?.task || null;
}

function ganttVisibleTreeItems(args = {}) {
  return ProjectCollapsePolicy.visibleTreeItems({
    ...args,
    resolveParent: resolveGanttTreeParent
  });
}

function isGanttTaskCollapsed(taskId, stopAtRootId = "") {
  const rootId = String(stopAtRootId || "").trim();
  const visited = new Set();
  let id = String(taskId || "").trim();
  while (id && !visited.has(id)) {
    if (state.projectCollapsedTasks.has(id) || state.projectCollapsedSections.has(id)) {
      return true;
    }
    visited.add(id);
    if (rootId && id === rootId) break;
    id = taskParentIdForTree(findTask(id)?.task);
  }
  return false;
}

function isGanttMeetingRowHidden(row) {
  const anchorId = String(
    row?.parentTaskId || row?.meeting?.linkedTaskId || row?.task?.parentId || ""
  ).trim();
  if (!anchorId) return false;
  return isGanttTaskCollapsed(anchorId, row?.rootId || "");
}

/** Hide rows still emitted when a collapsed ancestor sits outside the local project.children map. */
function isHiddenByCollapsedGanttAncestor(task, projectRootId = "") {
  if (!task?.id) return false;
  const rootId = String(projectRootId || "").trim();
  const visited = new Set();
  let parentId = taskParentIdForTree(task);
  while (parentId && parentId !== rootId && !visited.has(parentId)) {
    if (state.projectCollapsedTasks.has(parentId) || state.projectCollapsedSections.has(parentId)) {
      return true;
    }
    visited.add(parentId);
    parentId = taskParentIdForTree(findTask(parentId)?.task);
  }
  return false;
}

function getTaskDepth(task, rootId = "") {
  if (!task || task.id === rootId) return 0;
  if (!task.parentId) return 0;
  let depth = 0;
  let current = task;
  const visited = new Set();
  while (current?.parentId && current.id !== rootId && !visited.has(current.id)) {
    visited.add(current.id);
    depth += 1;
    current = findTask(current.parentId)?.task;
  }
  // Hops from this task up to the project root: parent=0, child=1, grandchild=2…
  return depth;
}

function bindScheduleEntryOverflowScroll(item) {
  if (!item) return;
  let scrollTimer = 0;
  item.addEventListener("scroll", () => {
    item.classList.add("is-scrolling");
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => item.classList.remove("is-scrolling"), 700);
  }, { passive: true });
}

function scheduleEntryDisplayMeta(entry, dateKey = state.selectedDate) {
  if (entry.entryType === "calendar" || !entry.taskId) {
    const kind = getEntryInvestedHours(dateKey, entry) > 0 ? "actual" : "planned";
    return {
      type: "meeting",
      kind,
      badge: TaskStatusPolicy.scheduleOverviewBadge({ type: "meeting", kind })
    };
  }
  const task = findTask(entry.taskId)?.task;
  const kind = TaskStatusPolicy.scheduleOverviewKind({
    taskStatus: task?.status || "",
    investedHours: getEntryInvestedHours(dateKey, entry)
  });
  return {
    type: "task",
    kind,
    badge: TaskStatusPolicy.scheduleOverviewBadge({ type: "task", kind })
  };
}

function renderDayTimeline() {
  const day = getDay();
  const allEntries = day.entries || [];
  const hours = getVisibleTimelineHours(allEntries);
  // Day/week/month calendars always show every entry; left list filters do not apply.
  const visibleEntries = allEntries;
  el.timeline.innerHTML = "";
  el.timeline.style.minHeight = `calc(var(--hour-height) * ${hours.length})`;
  hours.forEach(hour => {
    const row = document.createElement("div");
    row.className = "time-row";
    row.innerHTML = `<div class="time-label">${String(hour).padStart(2, "0")}:00</div><div class="time-slot" data-hour="${hour}"></div>`;
    const slot = row.querySelector(".time-slot");
    let slotClickTimer = 0;
    slot.addEventListener("click", event => {
      if (event.target !== slot) return;
      if (slotClickTimer) clearTimeout(slotClickTimer);
      slotClickTimer = setTimeout(() => {
        slotClickTimer = 0;
        openEntryDialog(hour);
      }, 280);
    });
    slot.addEventListener("dblclick", event => {
      if (event.target !== slot) return;
      if (slotClickTimer) {
        clearTimeout(slotClickTimer);
        slotClickTimer = 0;
      }
      event.stopPropagation();
      openTaskDialogForDate(state.selectedDate);
    });
    slot.addEventListener("dragover", event => { event.preventDefault(); slot.classList.add("drag-over"); });
    slot.addEventListener("dragleave", () => slot.classList.remove("drag-over"));
    slot.addEventListener("drop", event => {
      event.preventDefault();
      clearScheduleDragOver();
      handleScheduleDropData(state.selectedDate, hour, event);
    });
    el.timeline.appendChild(row);
  });
  const endHour = ScheduleHoursPolicy.timelineEndLabelHour(hours, state.workEndHour);
  const endRow = document.createElement("div");
  endRow.className = "time-row time-row-end";
  endRow.innerHTML = `<div class="time-label">${String(endHour).padStart(2, "0")}:00</div><div class="time-slot time-slot-end" aria-hidden="true"></div>`;
  el.timeline.appendChild(endRow);
  const layoutItems = layoutOverlappingEntries(visibleEntries);
  layoutItems.forEach(({ entry, column, columns, stackIndex, overlapCount }) => {
    const item = document.createElement("article");
    const meta = scheduleEntryDisplayMeta(entry, state.selectedDate);
    const top = (entry.start - hours[0]) * getHourHeight() + 3;
    const height = (entry.end - entry.start) * getHourHeight() - 6;
    const linkedTask = entry.taskId ? findTask(entry.taskId)?.task : null;
    const entryColor = typeof TaskCategoryPolicy?.resolveEntryColor === "function"
      ? TaskCategoryPolicy.resolveEntryColor(entry, linkedTask)
      : (entry.color || "#638576");
    const endedClass = linkedTask && ["done", "closed"].includes(linkedTask.status) ? ` ${linkedTask.status}` : "";
    const legacyClass = TaskCategoryPolicy?.legacyColorId?.(entryColor) || "";
    item.className = `schedule-entry ${legacyClass} ${meta.kind}${meta.type === "meeting" ? " meeting" : ""}${endedClass}`.replace(/\s+/g, " ").trim();
    if (overlapCount > 1) item.classList.add("is-overlap");
    item.draggable = true;
    item.dataset.entryId = entry.id;
    item.style.top = `${top}px`;
    item.style.height = `${Math.max(height, 38)}px`;
    item.style.zIndex = String(3 + stackIndex);
    if (columns > 1) {
      item.style.setProperty("--overlap-cols", String(columns));
      item.style.setProperty("--overlap-col", String(column));
    }
    applyCategoryColorStyle(item, entryColor);
    const primaryText = typeof TaskWorkPolicy?.resolveScheduleEntryPrimaryText === "function"
      ? TaskWorkPolicy.resolveScheduleEntryPrimaryText({ note: entry.note, title: entry.title })
      : (String(entry.note || "").trim() && String(entry.note).trim() !== String(entry.title || "").trim()
        ? String(entry.note).trim()
        : String(entry.title || "").trim());
    const secondaryText = typeof TaskWorkPolicy?.resolveScheduleEntrySecondaryText === "function"
      ? TaskWorkPolicy.resolveScheduleEntrySecondaryText({ note: entry.note, title: entry.title })
      : (primaryText && primaryText !== String(entry.title || "").trim() ? String(entry.title || "").trim() : "");
    item.innerHTML = `<strong><b class="schedule-entry-badge">${escapeHtml(meta.badge)}</b>${escapeHtml(primaryText)}</strong>
      ${secondaryText ? `<p class="schedule-entry-task">${escapeHtml(secondaryText)}</p>` : ""}`;
    item.addEventListener("click", () => openEntryDialog(entry.start, entry));
    bindScheduleEntryOverflowScroll(item);
    item.addEventListener("dragstart", event => {
      event.stopPropagation();
      event.dataTransfer.setData("text/entry-id", entry.id);
      event.dataTransfer.effectAllowed = "copy";
      item.classList.add("dragging");
    });
    item.addEventListener("dragend", () => item.classList.remove("dragging"));
    el.timeline.appendChild(item);
  });
  if (isToday(fromDateKey(state.selectedDate))) {
    const now = new Date();
    const current = now.getHours() + now.getMinutes() / 60;
    if (current >= hours[0] && current <= hours.at(-1) + 1) {
      const line = document.createElement("div");
      line.className = "current-time-line";
      line.style.top = `${(current - hours[0]) * getHourHeight()}px`;
      el.timeline.appendChild(line);
    }
  }
  const logged = allEntries.reduce((sum, entry) => sum + getEntryInvestedHours(state.selectedDate, entry), 0);
  const scheduled = allEntries.reduce((sum, entry) => sum + entry.end - entry.start, 0);
  el.loggedHours.textContent = `${trimNumber(logged)}h`;
  el.freeHours.textContent = `${trimNumber(Math.max(0, getConfiguredWorkdayHours() - scheduled))}h`;
}

function layoutOverlappingEntries(entries) {
  // Side-by-side columns for concurrent blocks so parallel owners/tasks stay visible.
  const compare = (a, b) => {
    const ownerA = (a.taskId ? findTask(a.taskId)?.task?.owner : "") || a.owner || "";
    const ownerB = (b.taskId ? findTask(b.taskId)?.task?.owner : "") || b.owner || "";
    return String(ownerA).localeCompare(String(ownerB), "zh")
      || String(a.title || "").localeCompare(String(b.title || ""), "zh")
      || String(a.id || "").localeCompare(String(b.id || ""));
  };
  if (typeof ScheduleOverlapPolicy?.layoutEntries === "function") {
    return ScheduleOverlapPolicy.layoutEntries(entries, { compare });
  }
  return [...entries].map((entry, stackIndex) => ({
    entry,
    column: 0,
    columns: 1,
    stackIndex,
    overlapCount: 1
  }));
}

function renderWeekSchedule() {
  const monday = getMonday(fromDateKey(state.selectedDate));
  el.timeline.innerHTML = "";
  el.timeline.className = "week-schedule";
  el.timeline.style.minHeight = "";
  let logged = 0;
  let scheduled = 0;
  let visibleCount = 0;
  const workHours = Math.max(0.5, getConfiguredWorkdayHours());
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const key = toDateKey(date);
    const dayEntries = WeekEntryPolicy.sortEntries(getDay(key).entries || []);
    const overviewItems = scheduleOverviewItemsForDate(key);
    const hasActivity = dayEntries.length > 0 || overviewItems.length > 0;
    if (!ScheduleHoursPolicy.shouldShowWeekColumn({ dayIndex: i, hasActivity })) continue;
    visibleCount += 1;
    const column = document.createElement("section");
    column.className = `week-schedule-day${key === state.selectedDate ? " selected" : ""}${i >= 5 ? " weekend" : ""}`;
    column.innerHTML = `<h4>${WEEKDAY_NAMES[date.getDay()]} · ${date.getMonth() + 1}/${date.getDate()}</h4>
      <button type="button" class="week-add-task" data-date="${key}" title="新建任务或会议（在弹窗里选待办类型）">＋ 新建</button>
      <div class="week-schedule-day-body">
        ${renderDayOverviewList(overviewItems, "week")}
        ${overviewItems.length ? "" : `<div class="empty-state">暂无任务</div>`}
      </div>`;
    column.querySelector(".week-add-task").addEventListener("click", event => {
      event.stopPropagation();
      // 实体创建入口：完整新建窗（待办类型=任务/会议）；日程投入请用时间轴添加
      openTaskDialogForDate(key);
    });
    const dayBody = column.querySelector(".week-schedule-day-body");
    bindScheduleDrop(column, key, Math.min(Math.max(state.workStartHour, 0), 23));
    bindDayOverviewList(column);
    dayEntries.forEach(entry => {
      logged += getEntryInvestedHours(key, entry);
      scheduled += entry.end - entry.start;
    });
    column.addEventListener("dblclick", event => {
      if (event.target === column || event.target === dayBody) {
        state.selectedDate = key;
        state.taskView = "day";
        render();
      }
    });
    el.timeline.appendChild(column);
  }
  el.timeline.style.gridTemplateColumns = `repeat(${Math.max(visibleCount, 1)}, minmax(0, 1fr))`;
  el.loggedHours.textContent = `${trimNumber(logged)}h`;
  el.freeHours.textContent = `${trimNumber(Math.max(0, visibleCount * workHours - scheduled))}h`;
}

function renderMonthSchedule() {
  const selected = fromDateKey(state.selectedDate);
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const start = getMonday(first);
  el.timeline.innerHTML = "";
  el.timeline.className = "schedule-month-calendar";
  const weekdays = document.createElement("div");
  weekdays.className = "schedule-month-weekdays";
  MONTH_WEEKDAY_NAMES.forEach(name => {
    const head = document.createElement("div");
    head.className = "schedule-month-weekday";
    head.textContent = name;
    weekdays.appendChild(head);
  });
  const grid = document.createElement("div");
  grid.className = "schedule-month-grid";
  el.timeline.append(weekdays, grid);
  let logged = 0;
  let monthClickTimer = 0;
  for (let i = 0; i < 42; i++) {
    const date = addDays(start, i);
    const key = toDateKey(date);
    const weekdayIndex = (date.getDay() + 6) % 7; // Monday=0 … Sunday=6
    const entries = getDay(key).entries || [];
    const monthItems = scheduleOverviewItemsForDate(key);
    entries.forEach(entry => logged += getEntryInvestedHours(key, entry));
    const cell = document.createElement("section");
    cell.className = "schedule-month-cell";
    if (weekdayIndex >= 5) cell.classList.add("weekend");
    if (date.getMonth() !== selected.getMonth()) cell.classList.add("outside");
    if (key === state.selectedDate) cell.classList.add("selected");
    if (isToday(date)) cell.classList.add("today");
    const isEmptyDay = monthItems.length === 0;
    if (isEmptyDay) cell.classList.add("is-empty");
    cell.innerHTML = `<header><span>${date.getDate()}</span><span>${holidayLabel(key)}</span></header>
      ${renderDayOverviewList(monthItems, "month")}
      ${isEmptyDay ? `<button type="button" class="month-add-task" aria-label="新建当天待办" title="新建目标日期为当天的待办">＋</button>` : ""}`;
    bindScheduleDrop(cell, key, 9);
    cell.querySelector(".month-add-task")?.addEventListener("click", event => {
      event.stopPropagation();
      if (monthClickTimer) {
        clearTimeout(monthClickTimer);
        monthClickTimer = 0;
      }
      state.selectedDate = key;
      openTaskDialogForDate(key);
    });
    cell.addEventListener("click", event => {
      if (event.target.closest(".month-task-line, .month-add-task")) return;
      if (monthClickTimer) clearTimeout(monthClickTimer);
      // Delay so a double-click can create a task without first jumping to day view.
      monthClickTimer = setTimeout(() => {
        monthClickTimer = 0;
        state.selectedDate = key;
        state.taskView = "day";
        el.viewSwitcher?.querySelectorAll("button").forEach(item => {
          item.classList.toggle("active", item.dataset.view === "day");
        });
        render();
      }, 280);
    });
    cell.addEventListener("dblclick", event => {
      if (event.target.closest(".month-task-line, .month-add-task")) return;
      if (monthClickTimer) {
        clearTimeout(monthClickTimer);
        monthClickTimer = 0;
      }
      state.selectedDate = key;
      openTaskDialogForDate(key);
    });
    bindDayOverviewList(cell);
    grid.appendChild(cell);
  }
  el.loggedHours.textContent = `${trimNumber(logged)}h`;
  el.freeHours.textContent = "—";
}

function dueTasksForDate(dateKey) {
  return getAllTasks()
    .map(({ task }) => task)
    .filter(task => typeof ScheduleDayPolicy?.taskDuePlannedOnDate === "function"
      ? ScheduleDayPolicy.taskDuePlannedOnDate(task, dateKey, {
        isEndedStatus: status => TaskStatusPolicy.isEndedStatus(status),
        isHiddenFuture: isHiddenFutureRecurringInstance
      })
      : task.dueDate === dateKey && !isHiddenFutureRecurringInstance(task));
}

function completedTasksForDate(dateKey) {
  return getAllTasks()
    .map(({ task }) => task)
    .filter(task => task.completedAt && toDateKey(new Date(task.completedAt)) === dateKey);
}

function taskTracesForDate(dateKey) {
  const traces = new Map();
  dueTasksForDate(dateKey).forEach(task => traces.set(task.id, { task }));
  (getDay(dateKey).entries || []).forEach(entry => {
    if (!entry.taskId) return;
    const found = findTask(entry.taskId)?.task;
    if (!found) return;
    traces.set(found.id, traces.get(found.id) || { task: found });
  });
  completedTasksForDate(dateKey).forEach(task => {
    traces.set(task.id, traces.get(task.id) || { task });
  });
  return RecurringPolicy.dedupeRecurringTasksForDisplay([...traces.values()].map(item => item.task))
    .map(task => ({ task }))
    .sort((a, b) => `${a.task.dueDate || ""} ${a.task.dueTime || ""}`.localeCompare(`${b.task.dueDate || ""} ${b.task.dueTime || ""}`));
}

function scheduleOverviewItemsForDate(dateKey) {
  const taskItems = new Map();
  const meetingItems = [];
  (getDay(dateKey).entries || []).slice().sort((a, b) => a.start - b.start).forEach(entry => {
    if (entry.entryType === "calendar" || !entry.taskId) {
      const meetingTitle = typeof TaskWorkPolicy?.resolveScheduleEntryPrimaryText === "function"
        ? TaskWorkPolicy.resolveScheduleEntryPrimaryText({ note: entry.note, title: entry.title })
        : String(entry.title || "").trim();
      if (!TodoListPolicy.hasDisplayTitle(meetingTitle)) return;
      meetingItems.push({
        type: "meeting",
        title: meetingTitle,
        kind: getEntryInvestedHours(dateKey, entry) > 0 ? "actual" : "planned",
        entryId: entry.id,
        start: entry.start,
        end: entry.end
      });
      return;
    }
    const task = findTask(entry.taskId)?.task;
    if (!task) return;
    const itemTitle = typeof TaskWorkPolicy?.resolveScheduleEntryPrimaryText === "function"
      ? TaskWorkPolicy.resolveScheduleEntryPrimaryText({
        note: entry.note,
        title: entry.title || task.title || ""
      })
      : String(entry.title || task.title || "").trim();
    if (!TodoListPolicy.hasDisplayTitle(itemTitle)) return;
    const existing = taskItems.get(task.id);
    const kind = TaskStatusPolicy.scheduleOverviewKind({
      taskStatus: task.status,
      investedHours: getEntryInvestedHours(dateKey, entry)
    });
    if (!existing) {
      taskItems.set(task.id, {
        type: "task",
        title: itemTitle,
        kind,
        task,
        entryId: entry.id,
        start: entry.start,
        end: entry.end
      });
      return;
    }
    if (kind === "actual") existing.kind = "actual";
    existing.end = Math.max(Number(existing.end) || 0, Number(entry.end) || 0);
    if (entry.start < existing.start) {
      existing.start = entry.start;
      existing.end = entry.end;
      existing.entryId = entry.id;
      existing.title = itemTitle;
    }
  });
  dueTasksForDate(dateKey).filter(task => TodoListPolicy.hasDisplayTitle(task.title)).forEach(task => {
    if (taskItems.has(task.id)) return;
    taskItems.set(task.id, {
      type: "task",
      title: String(task.title).trim(),
      kind: TaskStatusPolicy.scheduleOverviewKind({ taskStatus: task.status, investedHours: 0 }),
      task,
      entryId: "",
      start: scheduleTimeDecimal(task.dueTime, 99),
      dueTime: task.dueTime || ""
    });
  });
  completedTasksForDate(dateKey).forEach(task => {
    if (taskItems.has(task.id) || !TodoListPolicy.hasDisplayTitle(task.title)) return;
    taskItems.set(task.id, {
      type: "task",
      title: String(task.title).trim(),
      kind: TaskStatusPolicy.scheduleOverviewKind({ taskStatus: task.status, investedHours: 0 }),
      task,
      entryId: "",
      start: 98,
      dueTime: ""
    });
  });
  const items = [...taskItems.values(), ...meetingItems].sort((a, b) =>
    `${String(a.start).padStart(5, "0")} ${a.title}`.localeCompare(`${String(b.start).padStart(5, "0")} ${b.title}`)
  );
  items.forEach(item => {
    item.timeText = WeekEntryPolicy.formatScheduleTimeRange(item, formatTime);
  });
  // Keep every todo + meeting visible on calendars; left status tabs do not filter here.
  return items;
}

function scheduleTimeDecimal(value, fallback = 99) {
  if (typeof value === "number") return value;
  if (!value) return fallback;
  const [hours, minutes = "0"] = String(value).split(":");
  const h = Number(hours);
  const m = Number(minutes);
  if (Number.isNaN(h)) return fallback;
  return h + (Number.isNaN(m) ? 0 : m / 60);
}

function overviewItemBadge(item) {
  return TaskStatusPolicy.scheduleOverviewBadge(item);
}

function renderDayOverviewList(items, mode) {
  if (!items.length) return "";
  const lineClass = mode === "week" ? "week-task-line" : "month-task-line";
  const listClass = mode === "week" ? "week-task-list" : "month-task-list";
  return `<div class="${listClass}">
    ${items.map(item => {
      const ended = item.task && ["done", "closed"].includes(item.task.status);
      const statusClass = ended ? ` ${item.task.status}` : "";
      const color = typeof TaskCategoryPolicy?.resolveEntryColor === "function"
        ? TaskCategoryPolicy.resolveEntryColor(
          item.type === "meeting" ? { type: "calendar" } : {},
          item.task || null
        )
        : (item.task?.color || (item.type === "meeting" ? "#AA7B39" : "#638576"));
      const hex = TaskCategoryPolicy?.normalizeColor?.(color) || color;
      return `<div class="${lineClass} ${item.kind}${item.type === "meeting" ? " meeting" : ""}${statusClass}" style="--chip:${escapeHtml(hex)};border-left-color:${escapeHtml(hex)}" draggable="${item.type === "task" && item.task && !ended}" data-task-id="${item.task?.id || ""}" data-entry-id="${escapeHtml(item.entryId || "")}" title="${escapeHtml(item.title)}${item.timeText ? ` · ${escapeHtml(item.timeText)}` : ""}">
      <b>${overviewItemBadge(item)}</b><span>${escapeHtml(item.title)}</span>${mode === "week" && item.timeText ? `<small>${escapeHtml(item.timeText)}</small>` : ""}
    </div>`;
    }).join("")}
  </div>`;
}

function bindDayOverviewList(container, options = {}) {
  const openOn = options.openOn === "dblclick" ? "dblclick" : "click";
  const selectDateKey = options.selectDateKey || "";
  container.querySelectorAll(".week-task-line, .month-task-line").forEach(item => {
    const openItem = () => {
      const foundEntry = item.dataset.entryId ? findEntry(item.dataset.entryId) : null;
      if (foundEntry) openEntryDialog(foundEntry.entry.start, foundEntry.entry, foundEntry.dateKey);
      else {
        const task = findTask(item.dataset.taskId)?.task;
        if (task) openTaskDialog(task);
      }
    };
    item.addEventListener("pointerdown", event => {
      if (event.button !== 0 || !isListMultiSelectEvent(event)) return;
      const kind = item.dataset.taskId ? "task" : (item.dataset.entryId ? "entry" : "");
      const id = item.dataset.taskId || item.dataset.entryId || "";
      if (!kind || !id) return;
      applyListMultiSelectEvent(event, kind, id);
      item.dataset.multiSelecting = "1";
    });
    item.addEventListener("click", event => {
      event.stopPropagation();
      if (item.dataset.multiSelecting === "1" || isListMultiSelectEvent(event)) {
        delete item.dataset.multiSelecting;
        event.preventDefault();
        const kind = item.dataset.taskId ? "task" : (item.dataset.entryId ? "entry" : "");
        const id = item.dataset.taskId || item.dataset.entryId || "";
        if (kind && id && isListMultiSelectEvent(event)) applyListMultiSelectEvent(event, kind, id);
        return;
      }
      if (selectDateKey && selectDateKey !== state.selectedDate) {
        state.selectedDate = selectDateKey;
        render();
        return;
      }
      clearListSelection();
      if (openOn === "click") openItem();
    });
    item.addEventListener("contextmenu", event => {
      if (item.dataset.taskId) {
        showListItemContextMenu(event, {
          kind: "task",
          id: item.dataset.taskId,
          open: openItem
        });
        return;
      }
      if (item.dataset.entryId) {
        showListItemContextMenu(event, {
          kind: "entry",
          id: item.dataset.entryId,
          open: openItem
        });
      }
    });
    if (openOn === "dblclick") {
      item.addEventListener("dblclick", event => {
        event.stopPropagation();
        openItem();
      });
    }
    item.addEventListener("dragstart", event => {
      event.stopPropagation();
      if (item.dataset.entryId) event.dataTransfer.setData("text/entry-id", item.dataset.entryId);
      else if (item.dataset.taskId) event.dataTransfer.setData("text/task-id", item.dataset.taskId);
      event.dataTransfer.effectAllowed = "copy";
      item.classList.add("dragging");
    });
    item.addEventListener("dragend", () => item.classList.remove("dragging"));
  });
}

function renderTaskTraceList(traces, mode) {
  if (!traces.length) return "";
  const limit = Infinity;
  const visible = traces.slice(0, limit);
  const extra = traces.length - visible.length;
  return `<div class="task-trace-list ${mode}" title="当天任务">
    ${visible.map(({ task }) => `<div class="task-trace-item ${task.status}" data-task-id="${task.id}" title="${escapeHtml(task.title)}">
      <strong>${escapeHtml(task.title)}</strong>
    </div>`).join("")}
    ${extra > 0 ? `<div class="due-task-more">+${extra} 项</div>` : ""}
  </div>`;
}

function holidayLabel(dateKey) {
  const holiday = CN_HOLIDAYS[dateKey];
  if (!holiday) return "";
  return `<em class="holiday-badge ${holiday.type}">${holiday.type === "workday" ? "班" : "休"} ${escapeHtml(holiday.name)}</em>`;
}

function renderDueTaskList(tasks, mode) {
  if (!tasks.length) return "";
  const limit = mode === "month" ? 3 : 8;
  const visible = tasks.slice(0, limit);
  const extra = tasks.length - visible.length;
  return `<div class="due-task-list ${mode}" title="当天截止任务">
    <div class="due-task-list-title">计划 / 截止</div>
    ${visible.map(task => `<div class="due-task-item ${task.status}" data-task-id="${task.id}" title="${escapeHtml(task.title)}">
      <span>${escapeHtml(task.title)}</span>
    </div>`).join("")}
    ${extra > 0 ? `<div class="due-task-more">+${extra} 项</div>` : ""}
  </div>`;
}

function renderCompletedTaskList(tasks, mode) {
  if (!tasks.length) return "";
  const limit = mode === "month" ? 2 : 6;
  const visible = tasks.slice(0, limit);
  const extra = tasks.length - visible.length;
  return `<div class="completed-task-list ${mode}" title="当天完成任务">
    <div class="due-task-list-title">完成</div>
    ${visible.map(task => `<div class="completed-task-item" data-task-id="${task.id}" title="${escapeHtml(task.title)}">
      <span>${escapeHtml(task.title)}</span>
    </div>`).join("")}
    ${extra > 0 ? `<div class="due-task-more">+${extra} 项</div>` : ""}
  </div>`;
}

function bindDueTaskList(container, dateKey) {
  container.querySelectorAll(".due-task-item, .completed-task-item, .task-trace-item").forEach(item => {
    const linked = findTask(item.dataset.taskId)?.task;
    item.draggable = Boolean(linked && !["done", "closed"].includes(linked.status));
    item.addEventListener("dragstart", event => {
      const taskId = item.dataset.taskId;
      event.dataTransfer.setData("text/task-id", taskId);
      event.dataTransfer.effectAllowed = "copy";
      item.classList.add("dragging");
    });
    item.addEventListener("dragend", () => item.classList.remove("dragging"));
    item.addEventListener("click", event => {
      event.stopPropagation();
      state.selectedDate = dateKey;
      state.taskView = "day";
      state.filter = "planned";
      el.viewSwitcher.querySelectorAll("button").forEach(button => button.classList.toggle("active", button.dataset.view === "day"));
      render();
      const found = findTask(item.dataset.taskId);
      if (found) openTaskDialog(found.task);
    });
  });
}

function bindScheduleDrop(target, dateKey, hour) {
  target.addEventListener("dragover", event => {
    event.preventDefault();
    target.classList.add("drag-over");
  });
  target.addEventListener("dragleave", () => target.classList.remove("drag-over"));
  target.addEventListener("drop", event => {
    event.preventDefault();
    event.stopPropagation();
    clearScheduleDragOver();
    handleScheduleDropData(dateKey, hour, event);
  });
}

function isAncestorTask(ancestorId, taskId) {
  if (!ancestorId || !taskId || ancestorId === taskId) return false;
  const seen = new Set();
  let current = findTask(taskId)?.task;
  while (current?.parentId && !seen.has(current.parentId)) {
    if (current.parentId === ancestorId) return true;
    seen.add(current.parentId);
    current = findTask(current.parentId)?.task;
  }
  return false;
}

function clearScheduleDragOver() {
  document.querySelectorAll(".drag-over").forEach(node => node.classList.remove("drag-over"));
}

function handleScheduleDropData(dateKey, hour, event) {
  const taskId = event.dataTransfer.getData("text/task-id");
  const entryId = event.dataTransfer.getData("text/entry-id");
  const found = findTask(taskId);
  if (found) return createEntryFromTask(found.task, hour, dateKey);
  if (entryId) return copyEntryToDate(entryId, dateKey, hour);
  return false;
}

function findEntry(entryId) {
  return Object.entries(state.data || {}).flatMap(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return [];
    return (day.entries || []).map(entry => ({ dateKey, entry }));
  }).find(item => item.entry.id === entryId);
}

function copyEntryToDate(entryId, dateKey, hour) {
  const found = findEntry(entryId);
  if (!found) return;
  const placement = window.TaskWorkPolicy?.copyPlacement(found.entry, hour, 22);
  if (!placement) {
    showToast("该投入记录的时间范围无效，或目标时间不能放置");
    return false;
  }
  const entry = { ...found.entry, id: crypto.randomUUID(), ...placement };
  getDay(dateKey).entries.push(entry);
  if (entry.taskId) refreshTaskStatusForId(entry.taskId);
  saveData(); render();
  showToast(`已复制到 ${dateKey.slice(5)} ${formatTime(hour)}`);
  return true;
}

function bindProjectDrop(target, buckets, paneWidth = 0, scale = "day") {
  target.addEventListener("dragover", event => {
    if (isGanttReparentDrag(event.dataTransfer) || isGanttMeetingLinkDrag(event.dataTransfer)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
  });
  target.addEventListener("dragleave", () => target.classList.remove("drag-over"));
  target.addEventListener("drop", event => {
    event.preventDefault();
    target.classList.remove("drag-over");
    if (handleGanttMeetingLinkDrop(event)) return;
    if (isGanttReparentDrag(event.dataTransfer)) {
      const sourceId = event.dataTransfer.getData("text/task-id");
      const parentId = ganttDropTargetTaskIdFromEvent(event);
      clearGanttReparentDropMarks();
      if (sourceId && parentId) reparentTaskOnto(sourceId, parentId);
      else showToast("请拖到左侧目标任务名称上，才能挂成子任务", 2600);
    }
    // Gantt chart body is display-only; schedule/reparent edits happen on the left label column.
  });
}

function createEntryFromTask(task, hour, dateKey = state.selectedDate) {
  if (!ensureTaskReadyForSchedule(task)) return false;
  const placement = window.TaskWorkPolicy?.copyPlacement({ start: 0, end: 1 }, hour, 22);
  if (!placement) {
    showToast("该时间点不能放置新的投入记录");
    return false;
  }
  const workTask = task;
  const entryColor = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
    ? TaskCategoryPolicy.resolveTaskColor(workTask)
    : (workTask.color || "sage");
  const category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
    ? TaskCategoryPolicy.resolveTaskCategory(workTask)
    : (workTask.category || "work");
  // 不预写入空日程：取消不会留下空块；保存时连同投入内容一次写入任务进度说明。
  openEntryDialog(placement.start, {
    entryType: "task_work",
    taskId: workTask.id,
    title: workTask.title,
    ...placement,
    note: "",
    color: entryColor,
    category
  }, dateKey);
  showToast(`将安排到 ${dateKey.slice(5)} ${formatTime(hour)}，请填写本时段投入后保存`);
  return true;
}

function materializeWorkTodoFromMemo(memo, dateKey = state.selectedDate) {
  const now = new Date();
  const payload = TaskStatusPolicy.buildWorkTodoFromMemo(memo, {
    dueDate: dateKey || "",
    dueTime: defaultWorkEndTime()
  });
  const category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
    ? TaskCategoryPolicy.resolveTaskCategory(memo)
    : (memo.category || "work");
  const color = typeof TaskCategoryPolicy?.colorForCategory === "function"
    ? TaskCategoryPolicy.colorForCategory(category)
    : (memo.color || "sage");
  const workTodo = {
    id: crypto.randomUUID(),
    ...payload,
    category,
    color,
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  getDay(dateKey || state.selectedDate).tasks.push(workTodo);
  updateTaskRecords(memo.id, task => {
    task.updatedAt = now.toISOString();
    task.description = `${task.description || ""}${task.description ? "\n" : ""}已派生待办并开始投入：${workTodo.title}`;
  });
  return workTodo;
}

function syncTaskCategoryOptions({ includeMeeting = false, selected } = {}) {
  const current = selected
    || el.taskCategory?.value
    || (includeMeeting ? "meeting" : "work");
  fillCategorySelect(el.taskCategory, { selected: current, includeMeeting });
}

function categoryIdFromColor(color) {
  const hex = typeof TaskCategoryPolicy?.normalizeColor === "function"
    ? TaskCategoryPolicy.normalizeColor(color)
    : color;
  const match = TaskCategoryPolicy?.listCategories?.().find(item =>
    TaskCategoryPolicy.normalizeColor(item.color) === hex
  );
  return match?.id
    || TaskCategoryPolicy?.DEFAULT_CATEGORY
    || "work";
}

function syncSelectedColorFromCategory() {
  const category = typeof TaskCategoryPolicy?.normalizeCategory === "function"
    ? TaskCategoryPolicy.normalizeCategory(el.entryCategory?.value)
    : (el.entryCategory?.value || "work");
  state.selectedColor = typeof TaskCategoryPolicy?.colorForCategory === "function"
    ? TaskCategoryPolicy.colorForCategory(category)
    : "sage";
  el.colorPicker?.querySelectorAll("button").forEach(item => {
    item.classList.toggle("selected", item.dataset.color === state.selectedColor);
  });
}

function syncEntryCategoryFromColor(color) {
  if (!el.entryCategory) return;
  el.entryCategory.value = categoryIdFromColor(color);
}

function openEntryDialog(hour, entry = null, dateKey = null) {
  const isEditing = Boolean(entry?.id);
  const resolvedDateKey = dateKey
    || (isEditing ? findEntry(entry.id)?.dateKey : null)
    || state.selectedDate;
  state.editingEntryId = isEditing ? entry.id : null;
  state.editingEntryDateKey = resolvedDateKey;
  entryTitleAutoFilledFromTaskId = "";
  const linkedTask = entry?.taskId ? findTask(entry.taskId)?.task : null;
  const resolvedType = entry
    ? (entry.entryType || (entry.taskId ? "task_work" : "calendar"))
    : "task_work";
  const isTaskWork = resolvedType === "task_work";
  const category = linkedTask
    ? (TaskCategoryPolicy?.resolveTaskCategory?.(linkedTask) || "work")
    : (entry
      ? (entry.category || categoryIdFromColor(entry.color || "sage"))
      : (isTaskWork ? "work" : "meeting"));
  state.selectedColor = TaskCategoryPolicy?.colorForCategory?.(category) || entry?.color || "sage";
  el.entryEyebrow.textContent = isEditing ? "EDIT ENTRY" : "NEW ENTRY";
  el.entryDialogTitle.textContent = isEditing ? "编辑日程" : "添加日程";
  el.entryType.value = resolvedType;
  // 任务处理：标题只作存储字段，跟已选叶子；会议才手填名称。
  el.entryTitle.value = isTaskWork
    ? (linkedTask?.title || entry?.title || "")
    : (entry?.title || "");
  if (linkedTask?.id) entryTitleAutoFilledFromTaskId = linkedTask.id;
  fillEntryTaskOptions(entry);
  el.entryStart.value = entry?.start ?? hour;
  el.entryEnd.value = entry?.end ?? Math.min(hour + 1, 22);
  if (el.entryOwner) {
    el.entryOwner.value = entry?.owner || "";
    el.entryOwner.placeholder = ownerFieldPlaceholder(true);
  }
  el.entryNote.value = typeof TaskWorkPolicy?.normalizeEntryNote === "function"
    ? TaskWorkPolicy.normalizeEntryNote({
      note: entry?.note || "",
      title: linkedTask?.title || entry?.title || ""
    })
    : (entry?.note && entry.note !== (linkedTask?.title || entry.title) ? entry.note : "") || "";
  setRichNoteEditorValue(el.entryMeetingMinutes, entry?.meetingMinutes || "");
  fillCategorySelect(el.entryCategory, { selected: category, includeMeeting: true });
  updateEntryTypeControls();
  el.deleteEntryButton.classList.toggle("hidden", !isEditing);
  el.colorPicker?.querySelectorAll("button").forEach(item => item.classList.toggle("selected", item.dataset.color === state.selectedColor));
  el.entryDialog.showModal();
  el.entryDialogScroll?.scrollTo?.(0, 0);
  setTimeout(() => {
    const isMeeting = el.entryType.value === "calendar";
    const linked = String(el.entryTaskLink?.value || "").trim();
    if (isMeeting) el.entryTitle?.focus?.();
    else if (!linked) el.entryTaskTrigger?.focus?.();
    else el.entryNote?.focus?.();
  }, 50);
}

function saveEntry() {
  const locks = getEntryFieldLockState();
  // 仍为任务处理且原已挂接：挂接锁死。已改成会议日程时允许改/清空挂接。
  if (locks.lockLink && locks.linkedTaskId) el.entryTaskLink.value = locks.linkedTaskId;
  const entryType = el.entryType.value === "task_work" ? "task_work" : "calendar";
  const linkSelected = String(el.entryTaskLink?.value || "").trim();
  const linkedId = (locks.lockLink && locks.linkedTaskId)
    ? locks.linkedTaskId
    : (linkSelected && !linkSelected.startsWith("__") ? linkSelected : "");
  const linkedTask = linkedId ? findTask(linkedId)?.task : null;
  const createStandalone = entryType === "task_work" && linkSelected === "__create__";
  if (entryType === "task_work") {
    if (!linkedTask && !createStandalone) {
      return showToast("任务处理须选择挂接任务、新建独立任务，或从左侧拖入");
    }
    if (createStandalone) {
      // 本日程即任务：任务名称栏优先，工时记在自身。
      const leafTitle = resolveScheduleChildTitleFromEntry({
        note: el.entryNote?.value || "",
        title: el.entryTitle?.value || "",
        parentTitle: ""
      });
      if (!leafTitle) {
        return showToast("新建独立任务请填写任务名称");
      }
      el.entryTitle.value = leafTitle;
    } else if (!hasChildTasks(linkedTask.id)) {
      el.entryTitle.value = linkedTask.title || "";
    } else {
      // 挂父级：任务名称栏成为新建子任务名称，工时记在子任务上。
      const childTitle = resolveScheduleChildTitleFromEntry({
        note: el.entryNote?.value || "",
        title: el.entryTitle?.value || "",
        parentTitle: linkedTask.title || ""
      });
      if (!childTitle) {
        return showToast("挂到父级时请填写子任务名称");
      }
      if (TodoListPolicy.normalizeTitle(childTitle) === TodoListPolicy.normalizeTitle(linkedTask.title)) {
        return showToast("子任务名称不能与父级相同");
      }
      el.entryTitle.value = childTitle;
    }
  } else if (!String(el.entryTitle?.value || "").trim() && linkedTask?.title) {
    // 任务处理改会议时，若未手填会议名，沿用原叶子名，避免空标题保存失败。
    el.entryTitle.value = linkedTask.title;
  }
  // 有挂接任务时分类/颜色跟随任务，日程表单不可改。
  let category;
  let color;
  if (linkedTask) {
    category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
      ? TaskCategoryPolicy.resolveTaskCategory(linkedTask)
      : (linkedTask.category || "work");
    color = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
      ? TaskCategoryPolicy.resolveTaskColor(linkedTask)
      : (linkedTask.color || state.selectedColor || "sage");
    syncEntryCategoryFromTask(linkedTask);
  } else {
    syncSelectedColorFromCategory();
    category = typeof TaskCategoryPolicy?.normalizeCategory === "function"
      ? TaskCategoryPolicy.normalizeCategory(el.entryCategory?.value)
      : (el.entryCategory?.value || "work");
    color = state.selectedColor;
  }
  const title = el.entryTitle.value.trim();
  const rawNote = el.entryNote.value.trim();
  const note = typeof TaskWorkPolicy?.normalizeEntryNote === "function"
    ? TaskWorkPolicy.normalizeEntryNote({ note: rawNote, title })
    : (rawNote && rawNote !== title ? rawNote : "");
  let meetingMinutes = "";
  if (entryType === "calendar" && el.entryMeetingMinutes) {
    try {
      meetingMinutes = getRichNoteEditorValue(el.entryMeetingMinutes);
    } catch (error) {
      return showToast(error?.message || "会议结论与纪要过大，请减少图片后再保存");
    }
  }
  const payload = {
    title,
    start: Number(el.entryStart.value),
    end: Number(el.entryEnd.value),
    owner: entryType === "calendar" ? (el.entryOwner?.value || "").trim().slice(0, 80) : "",
    note,
    meetingMinutes,
    color,
    category,
    entryType
  };
  if (payload.end <= payload.start) return showToast("请检查时间");
  if (entryType === "calendar" && !payload.title) return showToast("请填写会议名称");
  if (entryType === "task_work" && !payload.title) return showToast("请选择投入任务");
  const dateKey = state.editingEntryDateKey || state.selectedDate;
  const day = getDay(dateKey);
  const existingEntry = state.editingEntryId ? day.entries.find(entry => entry.id === state.editingEntryId) : null;
  if (state.editingEntryId && !existingEntry) {
    showToast("未找到要更新的日程，请关闭后重试");
    return;
  }
  const previousTaskId = existingEntry?.taskId || "";
  const wasTaskWork = existingEntry?.entryType === "task_work";
  // Meetings stay in the meeting list, but may optionally link a todo so hours count as task investment.
  // 会议保存必须走独立分支：不可再进 ensureTaskReadyForSchedule / 挂接锁，
  // 否则「任务处理 → 会议」时仍挂着原叶子会被任务校验拦掉，看起来像保存失效。
  if (payload.entryType === "calendar") {
    // 从任务处理改成会议：默认卸掉挂接，避免仍算任务投入；需要计工时可再挂叶子。
    // 本来就是会议、仅改其它字段：保留可选挂接。
    const keepOptionalLink = !wasTaskWork && linkedId;
    const meetingTaskId = keepOptionalLink ? linkedId : "";
    if (!meetingTaskId) {
      payload.category = typeof TaskCategoryPolicy?.normalizeCategory === "function"
        ? TaskCategoryPolicy.normalizeCategory(el.entryCategory?.value || payload.category || "meeting", { meeting: true })
        : "meeting";
      payload.color = typeof TaskCategoryPolicy?.colorForCategory === "function"
        ? TaskCategoryPolicy.colorForCategory(payload.category)
        : (payload.color || "amber");
      if (el.entryTaskLink) el.entryTaskLink.value = "";
    }
    finalizeEntrySave({
      payload,
      existingEntry,
      previousTaskId,
      taskId: meetingTaskId,
      dateKey
    });
    return;
  }
  if (locks.lockLink && locks.linkedTaskId) {
    const linked = findTask(locks.linkedTaskId)?.task;
    if (linked && !ensureTaskReadyForSchedule(linked)) return;
    finalizeEntrySave({ payload, existingEntry, previousTaskId, taskId: locks.linkedTaskId, dateKey });
    return;
  }
  if (linkedTask && !ensureTaskReadyForSchedule(linkedTask)) return;
  resolveEntryTaskLinkWithGuard(payload, existingEntry).then(taskId => {
    if (!taskId) return;
    const linked = findTask(taskId)?.task;
    if (linked && !ensureTaskReadyForSchedule(linked)) return;
    // 叶子：标题镜像任务名；父级：保留投入内容作为即将新建的子任务名。
    if (payload.entryType === "task_work" && linked && !hasChildTasks(linked.id) && linked.title) {
      payload.title = linked.title;
    }
    finalizeEntrySave({ payload, existingEntry, previousTaskId, taskId, dateKey });
  });
}

function finalizeEntrySave({ payload, existingEntry, previousTaskId, taskId, dateKey = state.editingEntryDateKey || state.selectedDate }) {
  // 工时只落叶子：若选的是父级，自动在其下新建/复用同名子任务再记投入。
  const linkedTaskId = taskId
    ? ensureScheduleLinkedLeafTask(taskId, payload, dateKey)
    : "";
  if (taskId && !linkedTaskId) return;
  payload.taskId = linkedTaskId;
  const linked = linkedTaskId ? findTask(linkedTaskId)?.task : null;
  if (linked) {
    // 分类跟随任务：日程只镜像，不反写任务分类。
    payload.category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
      ? TaskCategoryPolicy.resolveTaskCategory(linked)
      : (linked.category || payload.category || "work");
    payload.color = typeof TaskCategoryPolicy?.resolveTaskColor === "function"
      ? TaskCategoryPolicy.resolveTaskColor(linked)
      : (linked.color || payload.color || "sage");
  } else {
    const category = typeof TaskCategoryPolicy?.normalizeCategory === "function"
      ? TaskCategoryPolicy.normalizeCategory(payload.category)
      : (payload.category || "work");
    payload.category = category;
    payload.color = typeof TaskCategoryPolicy?.colorForCategory === "function"
      ? TaskCategoryPolicy.colorForCategory(category)
      : (payload.color || "sage");
  }
  const day = getDay(dateKey);
  if (state.editingEntryId) {
    if (!existingEntry) {
      showToast("未找到要更新的日程，请关闭后重试");
      return;
    }
    Object.assign(existingEntry, payload);
  } else {
    day.entries.push({ id: crypto.randomUUID(), ...payload });
  }
  [previousTaskId, payload.taskId].filter(Boolean).forEach(id => {
    refreshTaskStatusForId(id);
    updateTaskRecords(id, task => {
      if (payload.note || id === payload.taskId) task.updatedAt = new Date().toISOString();
    });
  });
  if (payload.taskId) {
    applyInvestmentNoteToTask(payload.taskId, {
      dateKey,
      start: payload.start,
      end: payload.end,
      note: payload.note || "",
      title: payload.title || ""
    });
    // 投入写入后再重算进度百分比，避免仍用旧排期缓存。
    refreshTaskStatusForId(payload.taskId);
  }
  focusLinkedTaskFilter(payload.taskId);
  const wasEditing = Boolean(state.editingEntryId);
  state.editingEntryId = null;
  state.editingEntryDateKey = null;
  saveData(); el.entryDialog.close(); render();
  requestAnimationFrame(() => {
    const card = el.taskList?.querySelector(`[data-task-id="${payload.taskId}"]`);
    card?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  });
  showToast(wasEditing ? "日程已更新" : "日程已添加");
}

/** 工时只落叶子：选父级时按日程标题在其下复用或新建子任务。 */
function ensureScheduleLinkedLeafTask(taskId, entryPayload, dateKey = state.selectedDate) {
  let task = findTask(taskId)?.task;
  if (!task) {
    invalidateTaskLookupCaches();
    task = findTask(taskId)?.task;
  }
  if (!task) return "";
  if (!hasChildTasks(task.id)) return taskId;
  const leafTitle = resolveScheduleChildTitleFromEntry({
    note: entryPayload?.note || "",
    title: entryPayload?.title || "",
    parentTitle: task.title || ""
  });
  if (!leafTitle) {
    showToast(`「${task.title}」是父级，请填写子任务名称`);
    return "";
  }
  if (TodoListPolicy.normalizeTitle(leafTitle) === TodoListPolicy.normalizeTitle(task.title)) {
    showToast("子任务名称不能与父级相同");
    return "";
  }
  const existingLeaf = findLeafUnderParentByTitle(task.id, leafTitle);
  if (existingLeaf) {
    showToast(`工时已记在「${existingLeaf.title}」`);
    return existingLeaf.id;
  }
  const leaf = createTaskFromEntryPayload(
    {
      ...entryPayload,
      title: leafTitle,
      category: task.category || entryPayload?.category,
      color: task.color || entryPayload?.color,
      entryType: "task_work"
    },
    dateKey,
    `从日程挂接父级「${task.title}」自动创建的子任务。`
  );
  leaf.parentId = task.id;
  if (task.owner) leaf.owner = task.owner;
  showToast(`已在「${task.title}」下新建「${leaf.title}」并记入投入`);
  return leaf.id;
}

/** 新建独立任务 / 挂父级：优先用手填任务名，其次用投入内容首行。 */
function resolveScheduleChildTitleFromEntry({ note = "", title = "", parentTitle = "" } = {}) {
  const parentNorm = TodoListPolicy.normalizeTitle(parentTitle);
  const fromTitle = String(title || "").trim().slice(0, 80);
  if (fromTitle && TodoListPolicy.normalizeTitle(fromTitle) !== parentNorm) return fromTitle;
  const fromNote = String(note || "").trim().split(/\r?\n/)[0].trim().slice(0, 80);
  if (fromNote && TodoListPolicy.normalizeTitle(fromNote) !== parentNorm) return fromNote;
  return "";
}

/** 任务处理下需要手填名称：新建独立任务，或挂到父级自动建子任务。 */
function isEntryCreatingNamedLeaf(linkValue = el.entryTaskLink?.value) {
  const selected = String(linkValue || "").trim();
  if (selected === "__create__") return true;
  if (!selected || selected.startsWith("__")) return false;
  const linked = findTask(selected)?.task;
  return Boolean(linked && hasChildTasks(linked.id));
}

function resolveCreateUnderExistingParent(entryPayload, parentTitle) {
  const existingParent = findTaskByNormalizedTitle(parentTitle);
  if (!existingParent) return null;
  if (TodoListPolicy.normalizeTitle(parentTitle) === TodoListPolicy.normalizeTitle(entryPayload.title)) {
    showToast("父级名称不能与当前事项相同；请改事项名，或直接「作为新任务创建」");
    return null;
  }
  const existingLeaf = findLeafUnderParentByTitle(existingParent.id, entryPayload.title);
  if (existingLeaf) {
    showToast(`已关联到「${existingParent.title}」下的「${existingLeaf.title}」`);
    return existingLeaf.id;
  }
  const leaf = createParentAndLeafFromEntryPayload(entryPayload, existingParent.title);
  showToast(`已在「${existingParent.title}」下新建「${leaf.title}」并关联`);
  return leaf.id;
}

function cancelPendingEntryLinkConfirm({ closingDialog = null } = {}) {
  const pending = pendingEntrySave;
  pendingEntrySave = null;
  const dialog = closingDialog || el.entryLinkConfirmDialog;
  if (dialog?.open) {
    try { dialog.close("cancel"); } catch { /* ignore */ }
    dialog.removeAttribute("open");
  }
  if (!pending?.resolve) return;
  // Abort only this confirm step; keep the schedule dialog open with filled fields.
  pending.resolve(null);
  if (el.entryDialog && !el.entryDialog.open) {
    try { el.entryDialog.showModal(); } catch { /* ignore */ }
  }
  showToast("已返回日程，可继续修改挂接");
  requestAnimationFrame(() => {
    el.entryTaskTrigger?.focus?.();
  });
}

function resolveEntryTaskLinkWithGuard(entryPayload, existingEntry = null) {
  const selected = String(el.entryTaskLink.value || "").trim();
  if (selected === "__create__") {
    const dateKey = state.editingEntryDateKey || state.selectedDate;
    const leafTitle = resolveScheduleChildTitleFromEntry({
      note: entryPayload?.note || "",
      title: entryPayload?.title || "",
      parentTitle: ""
    });
    if (!leafTitle) {
      showToast("新建独立任务请填写任务名称");
      return Promise.resolve(null);
    }
    entryPayload.title = leafTitle;
    const similar = typeof TodoListPolicy.findSimilarTasks === "function"
      ? TodoListPolicy.findSimilarTasks({
        title: leafTitle,
        tasks: getAllTasks().map(({ task }) => task),
        hasChildTasks,
        limit: 5
      })
      : [];
    if (similar.length) {
      return promptEntryLinkChoice(entryPayload, similar, { createMode: "top_level" });
    }
    const leaf = createStandaloneLeafFromEntry(entryPayload, dateKey);
    return Promise.resolve(leaf.id);
  }
  if (selected && !selected.startsWith("__")) {
    const linked = findTask(selected)?.task;
    if (!linked) {
      showToast("请选择有效的挂接任务");
      return Promise.resolve(null);
    }
    if (TaskStatusPolicy.isEndedStatus?.(linked.status)) {
      showToast("已结束任务不能挂接投入");
      return Promise.resolve(null);
    }
    // 允许父级：保存时由 ensureScheduleLinkedLeafTask 自动建/复用子任务记工时。
    return Promise.resolve(selected);
  }
  if (existingEntry?.taskId) return Promise.resolve(existingEntry.taskId);
  showToast("任务处理须挂接任务或新建独立任务；请选择叶子、父级，或「新建独立任务」");
  return Promise.resolve(null);
}

function createStandaloneLeafFromEntry(entryPayload, dateKey = state.selectedDate) {
  const leaf = createTaskFromEntryPayload(
    entryPayload,
    dateKey,
    "从日程投入新建的待办任务。"
  );
  showToast(`已新建任务「${leaf.title}」并关联投入`);
  return leaf;
}

function promptEntryLinkChoice(entryPayload, similar, { createMode = "similar_top_level" } = {}) {
  return new Promise(resolve => {
    pendingEntrySave = { entryPayload, resolve, similar, createMode };
    el.entryLinkConfirmTitle.textContent = "发现相似待办";
    el.entryLinkConfirmMessage.textContent = `日程「${entryPayload.title}」与以下待办相似。请先尝试关联，避免重复创建。`;
    el.entryLinkConfirmOptions.innerHTML = similar.map(({ task }) => {
      const meta = TaskOptionPolicy.hierarchyMeta({ task, tasks: getAllTasks().map(({ task: item }) => item) });
      return `<button type="button" class="entry-link-confirm-option" data-task-id="${escapeHtml(task.id)}"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(meta.path)} · ${escapeHtml(statusLabel(task.status))}</span></button>`;
    }).join("");
    el.entryLinkConfirmOptions.querySelectorAll("[data-task-id]").forEach(button => {
      button.addEventListener("click", () => {
        const taskId = button.dataset.taskId;
        pendingEntrySave = null;
        el.entryLinkConfirmDialog.close();
        resolve(taskId);
      }, { once: true });
    });
    el.entryLinkConfirmCreate.textContent = createMode === "similar_under_parent"
      ? "仍要在父级下新建"
      : "仍要新建任务";
    el.entryLinkConfirmDialog.showModal();
  });
}

function getEntryParentCandidates(entryPayload = null) {
  const entryTitle = TodoListPolicy.normalizeTitle(entryPayload?.title || "");
  const tasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  return tasks
    .filter(task => task && !TaskStatusPolicy.isEndedStatus(task.status))
    .filter(task => !entryTitle || TodoListPolicy.normalizeTitle(task.title) !== entryTitle)
    .sort((a, b) => {
      const pathA = TaskOptionPolicy.taskHierarchyPath({ task: a, tasks, separator: " / " }) || a.title || "";
      const pathB = TaskOptionPolicy.taskHierarchyPath({ task: b, tasks, separator: " / " }) || b.title || "";
      return String(pathA).localeCompare(String(pathB), "zh");
    });
}

function formatParentPickPathHtml(task, tasks) {
  const titles = [];
  const byId = new Map(tasks.map(item => [item.id, item]));
  const seen = new Set();
  let current = task;
  while (current && !seen.has(current.id)) {
    titles.unshift(String(current.title || "未命名任务").trim() || "未命名任务");
    seen.add(current.id);
    const parentId = current.parentId || current.parentTaskId || current.parentTask || current.parent || "";
    current = parentId ? byId.get(parentId) : null;
  }
  if (!titles.length) return escapeHtml(String(task?.title || "未命名任务"));
  // Use spaced "/" so hierarchy reads clearly without mixed font weights/colors.
  return titles.map(part => escapeHtml(part)).join(" / ");
}

/** Pick an existing parent, then create the schedule item as its new child leaf. */
function promptEntryCreateUnderParent(entryPayload) {
  return new Promise(resolve => {
    const parents = getEntryParentCandidates(entryPayload);
    if (!parents.length) {
      showToast("还没有可挂入的父级，请改用「新建父级任务并挂入当前事项」");
      resolve(null);
      return;
    }
    pendingEntrySave = {
      entryPayload,
      resolve,
      similar: [],
      createMode: "under_parent",
      selectedParentId: parents[0].id
    };
    el.entryLinkConfirmTitle.textContent = "选择父级并新建子任务";
    el.entryLinkConfirmMessage.textContent = `将把「${entryPayload.title}」作为「所选父级」下的新子任务，并关联当前日程投入。`;
    el.entryLinkConfirmOptions.innerHTML = `
      <label class="entry-parent-create-field">
        <span>按层级搜索任务</span>
        <input id="entryUnderParentSearch" type="search" autocomplete="off" placeholder="输入名称，如：父任务 / 子任务…" />
      </label>
      <div id="entryUnderParentOptions" class="entry-under-parent-options" role="listbox"></div>`;
    const listEl = el.entryLinkConfirmOptions.querySelector("#entryUnderParentOptions");
    const searchEl = el.entryLinkConfirmOptions.querySelector("#entryUnderParentSearch");
    const allTasks = getAllTasks().map(({ task }) => task);
    const renderParentOptions = (query = "") => {
      const normalized = TaskOptionPolicy.normalizeSearchText?.(query)
        || String(query || "").trim().toLowerCase();
      const keywords = normalized.split(/\s+/).filter(Boolean);
      const visible = parents.filter(task => {
        if (!keywords.length) return true;
        const path = TaskOptionPolicy.taskHierarchyPath?.({
          task,
          tasks: allTasks,
          separator: " / "
        }) || task.title;
        const hay = TaskOptionPolicy.normalizeSearchText?.(path)
          || String(path).toLowerCase();
        return keywords.every(word => hay.includes(word));
      });
      if (!visible.length) {
        listEl.innerHTML = `<div class="entry-task-no-results">没有匹配的任务，可返回改用「新建父级任务并挂入」</div>`;
        pendingEntrySave.selectedParentId = "";
        return;
      }
      if (!visible.some(task => task.id === pendingEntrySave.selectedParentId)) {
        pendingEntrySave.selectedParentId = visible[0].id;
      }
      listEl.innerHTML = visible.map(task => {
        const selected = pendingEntrySave.selectedParentId === task.id;
        const pathHtml = formatParentPickPathHtml(task, allTasks);
        const pathText = TaskOptionPolicy.taskHierarchyPath({
          task,
          tasks: allTasks,
          separator: " / "
        }) || task.title || "";
        return `<button type="button" class="entry-link-confirm-option" role="option" aria-selected="${selected}" data-task-id="${escapeHtml(task.id)}" title="${escapeHtml(pathText)}">
          <strong>${pathHtml}</strong>
        </button>`;
      }).join("");
      listEl.querySelectorAll("[data-task-id]").forEach(button => {
        button.addEventListener("click", () => {
          pendingEntrySave.selectedParentId = button.dataset.taskId;
          listEl.querySelectorAll("[data-task-id]").forEach(item => {
            item.setAttribute("aria-selected", String(item.dataset.taskId === pendingEntrySave.selectedParentId));
          });
        });
      });
    };
    searchEl?.addEventListener("input", () => renderParentOptions(searchEl.value));
    renderParentOptions("");
    el.entryLinkConfirmCreate.textContent = "在此父级下新建并关联";
    el.entryLinkConfirmDialog.showModal();
    setTimeout(() => searchEl?.focus(), 0);
  });
}

function promptEntryParentCreate(entryPayload, suggestedParentTitle = "") {
  return new Promise(resolve => {
    pendingEntrySave = { entryPayload, resolve, similar: [], createMode: "parent" };
    el.entryLinkConfirmOptions.innerHTML = `<label class="entry-parent-create-field">
      <span>父级任务名称</span>
      <input id="entryParentTaskTitle" maxlength="80" placeholder="例如：年度审计整改 / 月度结账" />
      <small id="entryParentReuseHint" class="entry-parent-reuse-hint"></small>
    </label>`;
    const input = el.entryLinkConfirmOptions.querySelector("#entryParentTaskTitle");
    input.value = suggestedParentTitle;
    const sync = () => syncEntryParentCreateDialog(entryPayload);
    input.addEventListener("input", sync);
    sync();
    el.entryLinkConfirmDialog.showModal();
    setTimeout(() => input.focus(), 0);
  });
}

function findTaskByNormalizedTitle(title) {
  const normalized = TodoListPolicy.normalizeTitle(title);
  if (!normalized) return null;
  return uniqueTasks(getAllTasks().map(({ task }) => task)).find(task =>
    TodoListPolicy.normalizeTitle(task.title) === normalized
  ) || null;
}

function findLeafUnderParentByTitle(parentId, title) {
  if (!parentId) return null;
  const normalized = TodoListPolicy.normalizeTitle(title);
  if (!normalized) return null;
  return getChildTasks(parentId).find(task =>
    TodoListPolicy.normalizeTitle(task.title) === normalized &&
    TodoListPolicy.canLinkEntryToTask(task, hasChildTasks)
  ) || null;
}

function syncEntryParentCreateDialog(entryPayload) {
  const input = el.entryLinkConfirmOptions.querySelector("#entryParentTaskTitle");
  const hint = el.entryLinkConfirmOptions.querySelector("#entryParentReuseHint");
  const parentTitle = input?.value.trim() || "";
  const existing = findTaskByNormalizedTitle(parentTitle);
  const existingLeaf = existing ? findLeafUnderParentByTitle(existing.id, entryPayload.title) : null;
  if (existing && existingLeaf) {
    el.entryLinkConfirmTitle.textContent = "挂入已有父级与子待办";
    el.entryLinkConfirmMessage.textContent = `已找到父级「${existing.title}」及其子待办「${existingLeaf.title}」。将直接关联，不会重复创建。`;
    el.entryLinkConfirmCreate.textContent = "关联已有子待办";
    if (hint) hint.textContent = "匹配到已有父子任务，避免重复创建。";
  } else if (existing) {
    el.entryLinkConfirmTitle.textContent = "挂入已有父级";
    el.entryLinkConfirmMessage.textContent = `已找到父级「${existing.title}」，不会再新建同名父级。将把「${entryPayload.title}」作为其子待办关联到当前日程。`;
    el.entryLinkConfirmCreate.textContent = "挂入已有父级并关联";
    if (hint) hint.textContent = "将复用已有父级，仅新建当前这项子待办。";
  } else if (parentTitle) {
    el.entryLinkConfirmTitle.textContent = "新建父级并挂入当前事项";
    el.entryLinkConfirmMessage.textContent = `未找到同名父级。将新建「${parentTitle}」，并把「${entryPayload.title}」作为具体子待办关联到当前日程。`;
    el.entryLinkConfirmCreate.textContent = "创建父级并关联";
    if (hint) hint.textContent = "当前名称没有匹配到已有父级。";
  } else {
    el.entryLinkConfirmTitle.textContent = "新建父级并挂入当前事项";
    el.entryLinkConfirmMessage.textContent = `请填写父级任务名称。若与已有父级同名，会自动复用，不会重复创建。`;
    el.entryLinkConfirmCreate.textContent = "创建父级并关联";
    if (hint) hint.textContent = "";
  }
}

function focusLinkedTaskFilter(taskId) {
  const linked = findTask(taskId)?.task;
  if (!linked) return;
  // Always surface the linked leaf in the todo list (not its parent container).
  state.listKind = "todo";
  state.showContinueYesterdayOnly = false;
  clearAttentionAlarmSession();
  state.highlightTaskId = linked.id;
  // Newly created schedule-linked leaves are usually planned/unplanned; keep the
  // default in_progress tab from hiding them right after save.
  if (["done", "closed"].includes(linked.status)) state.filter = "ended";
  else if (isOngoingTask(linked)) state.filter = "in_progress";
  else if (isUnplannedTask(linked)) state.filter = "unplanned";
  else state.filter = "planned";
  TodoListPolicy.saveFilter(state.filter);
  setTimeout(() => {
    if (state.highlightTaskId === linked.id) {
      state.highlightTaskId = "";
      const card = el.taskList?.querySelector(`[data-task-id="${linked.id}"]`);
      card?.classList.remove("is-just-linked");
    }
  }, 3500);
}

function fillEntryTaskOptions(entry = null) {
  el.entryTaskLink.innerHTML = "";
  el.entryTaskLink.add(new Option("选择挂接任务（叶子或父级）", ""));
  el.entryTaskLink.add(new Option("新建独立任务（本日程即任务）", "__create__"));
  getHangTargetsForEntryLink(entry).forEach(task => {
    const suffix = hasChildTasks(task.id) ? "（父级）" : "";
    el.entryTaskLink.add(new Option(`${task.title}${suffix}`, task.id));
  });
  el.entryTaskLink.value = entry?.taskId || "";
  renderEntryTaskOptions("");
  syncEntryTaskTrigger();
}

/** 日程挂接可选叶子或父级；父级保存时自动建子任务记工时。 */
function getHangTargetsForEntryLink(entry = null) {
  return getAllTasks().map(({ task }) => task).filter(task =>
    task &&
    TaskOptionPolicy.shouldIncludeEntryTaskOption({
      task,
      isHiddenFutureRecurringInstance: isHiddenRecurringCatalogInstance(task, {
        keepCurrentLinked: true,
        selectedId: entry?.taskId || ""
      }),
      isCurrentLinkedTask: entry?.taskId === task.id
    })
  );
}

function getLeafTasksForEntryLink(entry = null) {
  return getHangTargetsForEntryLink(entry).filter(task => !hasChildTasks(task.id));
}

let entryTaskActiveIndex = 0;
function bindEntryTaskCombobox() {
  el.entryTaskTrigger.addEventListener("click", toggleEntryTaskPopup);
  el.entryTaskSearch.addEventListener("input", () => { entryTaskActiveIndex = 0; renderEntryTaskOptions(el.entryTaskSearch.value); });
  el.entryTaskSearch.addEventListener("keydown", event => {
    const options = el.entryTaskOptions.querySelectorAll('[role="option"]');
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); entryTaskActiveIndex = Math.max(0, Math.min(Math.max(0, options.length - 1), entryTaskActiveIndex + (event.key === "ArrowDown" ? 1 : -1))); updateEntryTaskActiveOption(options); }
    else if (event.key === "Enter" && options[entryTaskActiveIndex]) { event.preventDefault(); chooseEntryTaskOption(options[entryTaskActiveIndex].dataset.value, options[entryTaskActiveIndex].dataset.parentTitle); }
    else if (event.key === "Escape") closeEntryTaskPopup();
  });
  el.entryTaskTrigger.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); toggleEntryTaskPopup(); }
    else if (event.key === "Escape") closeEntryTaskPopup();
  });
  [el.entryTaskTrigger, el.entryTaskSearch].forEach(control => control.addEventListener("keydown", event => { if (event.key === "Tab") closeEntryTaskPopup(); }));
  document.addEventListener("click", event => { if (!el.entryTaskCombobox.contains(event.target)) closeEntryTaskPopup(); });
}
function toggleEntryTaskPopup() {
  if (el.entryTaskLink.disabled) return;
  if (!el.entryTaskPopup.classList.contains("hidden")) return closeEntryTaskPopup();
  el.entryTaskPopup.classList.remove("hidden"); el.entryTaskTrigger.setAttribute("aria-expanded", "true"); el.entryTaskSearch.value = ""; renderEntryTaskOptions(""); setTimeout(() => el.entryTaskSearch.focus(), 0);
}
function closeEntryTaskPopup() { el.entryTaskPopup.classList.add("hidden"); el.entryTaskTrigger.setAttribute("aria-expanded", "false"); if (document.activeElement === el.entryTaskSearch) el.entryTaskTrigger.focus(); }
function renderEntryTaskOptions(query) {
  const tasks = getAllTasks().map(({ task }) => task);
  const results = TaskOptionPolicy.searchTaskCandidates({
    tasks,
    query,
    selectedId: el.entryTaskLink.value,
    leafOnly: false,
    hasChildTasks,
    isHiddenFutureRecurringInstance: task => isHiddenRecurringCatalogInstance(task, {
      keepCurrentLinked: true,
      selectedId: el.entryTaskLink.value
    }),
    statusText: task => statusLabel(task.status),
    dateText: task => task.dueDate || "未计划"
  });
  const createSelected = el.entryTaskLink.value === "__create__";
  const createAction = `<button type="button" class="entry-task-option entry-task-create" role="option" aria-selected="${createSelected}" data-value="__create__" title="本日程成为无父级叶子任务，工时记在自身"><strong>新建独立任务</strong><span><b>本日程即任务</b> · 无父级，工时记在自身</span><small>填写任务名称后保存</small></button>`;
  const items = results.map(({ task, meta }) => {
    const primary = meta.parentPath ? meta.path : task.title;
    const layerKind = meta.hasChildren ? "父级 · 保存时自动建子任务" : "叶子";
    return `<button type="button" class="entry-task-option" role="option" aria-selected="${el.entryTaskLink.value === task.id}" data-value="${escapeHtml(task.id)}" title="${escapeHtml(meta.path)}"><strong>${escapeHtml(primary)}</strong><span><b>第${meta.depth}层${layerKind}</b>${meta.parentPath ? ` · 归属 ${escapeHtml(meta.parentPath)}` : ""}</span><small>${escapeHtml(statusLabel(task.status))} · ${task.dueDate ? escapeHtml(task.dueDate.slice(5)) : "未计划"}${el.entryTaskLink.value === task.id ? " · ✓ 已关联" : ""}</small></button>`;
  }).join("");
  const empty = items
    ? ""
    : `<div class="entry-task-no-results">${String(query || "").trim()
      ? "没有匹配的任务；仍可选上方「新建独立任务」"
      : "可选择叶子、父级，或「新建独立任务」；挂父级/新建时按投入内容生成任务"}</div>`;
  el.entryTaskOptions.innerHTML = createAction + (items || empty);
  const current = [...el.entryTaskOptions.querySelectorAll('[role="option"]')].findIndex(option => option.getAttribute("aria-selected") === "true");
  entryTaskActiveIndex = current >= 0 ? current : 0;
  el.entryTaskOptions.querySelectorAll('[role="option"]').forEach(option => {
    option.addEventListener("click", () => chooseEntryTaskOption(option.dataset.value));
  });
  updateEntryTaskActiveOption(el.entryTaskOptions.querySelectorAll('[role="option"]'));
}
function updateEntryTaskActiveOption(options) { options.forEach((option, index) => option.classList.toggle("active", index === entryTaskActiveIndex)); }
function chooseEntryTaskOption(value) {
  const locks = getEntryFieldLockState();
  if (locks.lockLink) {
    showToast("已挂接的投入不能改关联；请删除后重建，或只改时间与进度说明");
    return;
  }
  if (value && !String(value).startsWith("__")) {
    const found = findTask(value);
    if (found && !ensureTaskReadyForSchedule(found.task)) return;
  }
  el.entryTaskLink.value = value || "";
  el.entryTaskCombobox.dataset.parentTitle = "";
  // 选叶子镜像任务名；选父级/新建独立任务不写名（来自投入内容）；不改投入内容与会议类型。
  if (el.entryType.value === "task_work") syncEntryTitleFromLinkedSelection(value);
  if (value && !String(value).startsWith("__")) {
    const linked = findTask(value)?.task;
    if (linked) syncEntryCategoryFromTask(linked);
    if (linked && hasChildTasks(linked.id) && el.entryType.value === "task_work") {
      showToast("已选父级：填写本时段投入内容后保存，将自动建子任务并记工时", 2200);
    }
  } else if (value === "__create__" && el.entryType.value === "task_work") {
    showToast("已选新建独立任务：填写任务名称后保存，本日程即成为该任务", 2200);
  }
  syncEntryTaskTrigger();
  updateEntryFieldLocks();
  closeEntryTaskPopup();
  if (value && el.entryType.value === "task_work") {
    try {
      if (isEntryCreatingNamedLeaf(value)) el.entryTitle?.focus?.();
      else el.entryNote?.focus?.();
    } catch { /* ignore */ }
  }
}

/** 任务处理：叶子标题镜像任务名；父级不镜像（子任务名由投入内容决定）。 */
function syncEntryTitleFromLinkedSelection(taskId = "") {
  if (el.entryType.value === "calendar") return;
  const selected = String(taskId || "").trim();
  if (!selected || selected.startsWith("__")) {
    el.entryTitle.value = "";
    entryTitleAutoFilledFromTaskId = "";
    return;
  }
  const linked = findTask(selected)?.task;
  if (!linked) return;
  if (hasChildTasks(linked.id)) {
    el.entryTitle.value = "";
    entryTitleAutoFilledFromTaskId = "";
    return;
  }
  el.entryTitle.value = String(linked.title || "").trim();
  entryTitleAutoFilledFromTaskId = linked.id;
}

/** 分类跟随任务：仅镜像到日程表单，不可在日程里改任务分类。 */
function syncEntryCategoryFromTask(task) {
  if (!task || !el.entryCategory) return;
  const category = typeof TaskCategoryPolicy?.resolveTaskCategory === "function"
    ? TaskCategoryPolicy.resolveTaskCategory(task)
    : (task.category || "work");
  const normalized = typeof TaskCategoryPolicy?.normalizeCategory === "function"
    ? TaskCategoryPolicy.normalizeCategory(category)
    : category;
  if (![...el.entryCategory.options].some(option => option.value === normalized)) {
    fillCategorySelect(el.entryCategory, { selected: normalized, includeMeeting: true });
  } else {
    el.entryCategory.value = normalized;
  }
  state.selectedColor = typeof TaskCategoryPolicy?.colorForCategory === "function"
    ? TaskCategoryPolicy.colorForCategory(normalized)
    : (task.color || state.selectedColor || "sage");
  el.colorPicker?.querySelectorAll("button").forEach(item => {
    item.classList.toggle("selected", item.dataset.color === state.selectedColor);
  });
}

function getEntryFieldLockState() {
  const existing = state.editingEntryId
    ? findEntry(state.editingEntryId)?.entry
    : null;
  const selected = String(el.entryTaskLink?.value || "").trim();
  const linkedTaskId = existing?.taskId
    || (selected && !selected.startsWith("__") ? selected : "");
  const editingLinked = Boolean(existing?.taskId);
  const currentIsTaskWork = el.entryType?.value === "task_work";
  const wasTaskWork = Boolean(existing?.entryType === "task_work" && existing?.taskId);
  const creatingNamedLeaf = currentIsTaskWork && isEntryCreatingNamedLeaf(selected);
  return {
    // 仅在「仍为任务处理」时锁挂接，避免误把工时挪到别的叶子。
    // 改成会议后允许改挂接或清空；也允许会议改回任务处理。
    lockLink: editingLinked && currentIsTaskWork && wasTaskWork,
    // 挂已有叶子时标题镜像隐藏；新建独立任务 / 挂父级时需手填名称。
    lockTitle: currentIsTaskWork && !creatingNamedLeaf,
    creatingNamedLeaf,
    lockType: false,
    linkedTaskId
  };
}

function updateEntryFieldLocks() {
  const locks = getEntryFieldLockState();
  const isMeeting = el.entryType.value === "calendar";
  const showTitleField = isMeeting || locks.creatingNamedLeaf;
  if (!isMeeting && locks.linkedTaskId && !locks.creatingNamedLeaf) {
    syncEntryTitleFromLinkedSelection(locks.linkedTaskId);
  } else if (isMeeting && !String(el.entryTitle?.value || "").trim() && locks.linkedTaskId) {
    const linked = findTask(locks.linkedTaskId)?.task;
    if (linked?.title) el.entryTitle.value = linked.title;
  }
  if (locks.linkedTaskId) {
    const linked = findTask(locks.linkedTaskId)?.task;
    if (linked) syncEntryCategoryFromTask(linked);
  }

  document.getElementById("entryTitleField")?.classList.toggle("hidden", !showTitleField);
  document.getElementById("entryOwnerField")?.classList.toggle("hidden", !isMeeting);
  el.entryMeetingMinutesField?.classList.toggle("hidden", !isMeeting);
  const titleLabel = document.getElementById("entryTitleLabel");
  if (titleLabel) {
    const linkSelected = String(el.entryTaskLink?.value || "").trim();
    titleLabel.textContent = isMeeting
      ? "会议名称"
      : (linkSelected === "__create__" ? "任务名称" : "子任务名称");
  }
  if (el.entryTitle) {
    el.entryTitle.placeholder = isMeeting
      ? "填写会议名称"
      : (String(el.entryTaskLink?.value || "").trim() === "__create__"
        ? "填写任务名称（本日程即此任务）"
        : "填写子任务名称（保存后挂在所选父级下）");
  }
  // 分类跟随任务：任务处理挂已有任务，或会议已挂接时，不在日程里改分类。
  // 新建独立任务时可选手选分类。
  const linkedNow = String(el.entryTaskLink?.value || "").trim();
  const hasActiveLink = Boolean(linkedNow && !linkedNow.startsWith("__"));
  const categoryLocked = (!isMeeting && linkedNow !== "__create__") || (isMeeting && hasActiveLink);
  el.entryCategoryField?.classList.toggle("hidden", categoryLocked);
  if (el.entryCategory) {
    el.entryCategory.disabled = categoryLocked;
    el.entryCategory.title = categoryLocked ? "分类跟随任务，请在任务详情中修改" : "";
  }
  const linkLabel = document.getElementById("entryTaskLinkLabel");
  if (linkLabel) {
    linkLabel.textContent = isMeeting ? "挂接任务（可选，计入工时）" : "投入任务（必选）";
  }
  const noteLabel = document.getElementById("entryNoteLabel");
  if (noteLabel) {
    noteLabel.textContent = isMeeting ? "会议说明（可选）" : "本时段投入内容";
  }
  if (el.entryNote) {
    el.entryNote.placeholder = isMeeting
      ? "可选；会显示在日程块主行"
      : (locks.creatingNamedLeaf
        ? "可选；写这次做了什么，显示在日程块并记入进度"
        : "写这次做了什么；显示在日程块，并记入任务进度");
  }

  el.entryTitle.readOnly = false;
  el.entryTitle.removeAttribute("required");
  el.entryType.disabled = false;
  el.entryType.closest("label")?.classList.remove("disabled-field");
  el.entryType.title = "可在「任务处理」与「会议日程」之间切换后保存";
  const lockLinkUi = locks.lockLink;
  el.entryTaskLink.disabled = lockLinkUi;
  el.entryTaskLink.closest("label")?.classList.toggle("disabled-field", lockLinkUi);
  el.entryTaskCombobox?.classList.toggle("is-locked", lockLinkUi);
  el.entryTaskCombobox?.classList.toggle("disabled", lockLinkUi);
  if (el.entryTaskTrigger) {
    el.entryTaskTrigger.disabled = lockLinkUi;
    el.entryTaskTrigger.setAttribute("aria-disabled", lockLinkUi ? "true" : "false");
    el.entryTaskTrigger.title = lockLinkUi
      ? "任务处理已挂接时不能改关联；可改成会议日程后再调整，或只改时间与投入内容"
      : (isMeeting
        ? "会议可可选挂叶子或父级以计入工时；挂父级时按会议名自动建子任务"
        : "可选叶子、父级，或「新建独立任务」（本日程即顶层叶子）");
  }
  if (lockLinkUi) closeEntryTaskPopup();
  syncEntryTaskTrigger();
}

function syncEntryTaskTrigger() {
  const selected = el.entryTaskLink.options[el.entryTaskLink.selectedIndex];
  const locks = typeof getEntryFieldLockState === "function" ? getEntryFieldLockState() : null;
  if (locks?.lockLink && locks.linkedTaskId) {
    const linked = findTask(locks.linkedTaskId)?.task;
    el.entryTaskTrigger.textContent = linked?.title
      ? `已挂接「${linked.title}」（不可改）`
      : "已挂接任务（不可改）";
    return;
  }
  if (selected?.value === "__create__") {
    el.entryTaskTrigger.textContent = "新建独立任务（本日程即任务）";
    return;
  }
  el.entryTaskTrigger.textContent = selected?.value && selected.value !== ""
    ? selected.textContent
    : "选择挂接任务（叶子或父级）";
}

function getCalendarEntriesForDate(dateKey) {
  return (getDay(dateKey).entries || [])
    .filter(entry => entry.entryType === "calendar" || !entry.taskId)
    .sort((a, b) => a.start - b.start);
}

function renderCalendarEntryList(entries, mode) {
  if (!entries.length) return "";
  return `<div class="calendar-entry-list ${mode}" title="会议和日程">
    ${entries.map(entry => `<div class="calendar-entry-item" data-entry-id="${entry.id}" title="${escapeHtml(entry.title)}">
      <span>会议 / 日程</span><strong>${escapeHtml(entry.title)}</strong><small>${formatTime(entry.start)}–${formatTime(entry.end)}</small>
    </div>`).join("")}
  </div>`;
}

function bindCalendarEntryList(container, dateKey) {
  container.querySelectorAll(".calendar-entry-item").forEach(item => {
    item.addEventListener("click", event => {
      event.stopPropagation();
      const entry = getDay(dateKey).entries.find(candidate => candidate.id === item.dataset.entryId);
      if (entry) openEntryDialog(entry.start, entry, dateKey);
    });
  });
}

function updateEntryTypeControls() {
  // Switching meeting ↔ task work toggles title/owner vs investment fields.
  updateEntryFieldLocks();
}

let taskMergeCandidates = [];
let taskMergeActiveIndex = 0;

function bindTaskMergePicker() {
  if (!el.taskMergeSearch) return;
  el.taskMergeSearch.addEventListener("input", () => {
    taskMergeActiveIndex = 0;
    renderTaskMergeOptions(el.taskMergeSearch.value);
  });
  el.taskMergeSearch.addEventListener("keydown", event => {
    const options = el.taskMergeOptions?.querySelectorAll('[role="option"]') || [];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      taskMergeActiveIndex = Math.max(0, Math.min(Math.max(0, options.length - 1), taskMergeActiveIndex + (event.key === "ArrowDown" ? 1 : -1)));
      updateTaskMergeActiveOption(options);
    } else if (event.key === "Enter" && options[taskMergeActiveIndex]) {
      event.preventDefault();
      chooseTaskMergeOption(options[taskMergeActiveIndex].dataset.value || "");
    }
  });
}

function openTaskMergeDialog() {
  const source = findTask(state.editingTaskId)?.task;
  if (!source) return;
  const allTasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  // Include done/closed leaves so duplicate ended tasks can merge into each other.
  const sourceTitle = TodoListPolicy.normalizeTitle(source.title);
  taskMergeCandidates = allTasks
    .filter(task => task.id !== source.id && isTodoListTask(task) && !isHiddenRecurringCatalogInstance(task))
    .sort((a, b) => {
      const aSame = Number(TodoListPolicy.normalizeTitle(a.title) === sourceTitle);
      const bSame = Number(TodoListPolicy.normalizeTitle(b.title) === sourceTitle);
      return bSame - aSame || String(a.title || "").localeCompare(String(b.title || ""));
    });
  if (!taskMergeCandidates.length) return showToast("没有可合并的目标待办");
  const sameTitle = taskMergeCandidates.filter(task =>
    TodoListPolicy.normalizeTitle(task.title) === sourceTitle
  );
  el.taskMergeMessage.textContent = sameTitle.length
    ? `发现 ${sameTitle.length} 条同名待办。可将「${source.title}」合并到其中一条，并关闭当前待办。`
    : `将把「${source.title}」的所有任务投入合并到另一个待办，并关闭当前待办。`;
  const preferredId = sameTitle[0]?.id || taskMergeCandidates[0]?.id || "";
  el.taskMergeTarget.innerHTML = taskMergeCandidates.map(task => {
    const path = TaskOptionPolicy.taskHierarchyPath({ task, tasks: allTasks, separator: " › " });
    const same = TodoListPolicy.normalizeTitle(task.title) === sourceTitle ? "（同名）" : "";
    return `<option value="${escapeHtml(task.id)}">${escapeHtml((path || task.title) + same)}</option>`;
  }).join("");
  el.taskMergeTarget.value = preferredId;
  // Prefer empty search so same-title peers always list; user can still type to filter.
  if (el.taskMergeSearch) el.taskMergeSearch.value = "";
  taskMergeActiveIndex = 0;
  renderTaskMergeOptions("");
  el.taskMergeDialog.showModal();
  setTimeout(() => {
    el.taskMergeSearch?.focus();
  }, 20);
}

function renderTaskMergeOptions(query = "") {
  if (!el.taskMergeOptions) return;
  const allTasks = uniqueTasks(getAllTasks().map(({ task }) => task));
  const selectedId = el.taskMergeTarget?.value || "";
  const candidateIds = new Set(taskMergeCandidates.map(task => task.id));
  const sourceTitle = TodoListPolicy.normalizeTitle(findTask(state.editingTaskId)?.task?.title);
  const trimmed = String(query || "").trim();
  let results = TaskOptionPolicy.searchTaskCandidates({
    tasks: allTasks,
    query: trimmed,
    selectedId,
    includeEnded: true,
    leafOnly: false,
    hasChildTasks,
    isHiddenFutureRecurringInstance: isHiddenRecurringCatalogInstance,
    statusText: task => statusLabel(task.status),
    dateText: task => (task.dueDate ? task.dueDate.slice(5) : "未计划")
  }).filter(item => candidateIds.has(item.task.id));
  // Fallback: fuzzy match by normalized title when token search misses duplicates.
  if (!results.length && taskMergeCandidates.length) {
    const qNorm = TodoListPolicy.normalizeTitle(trimmed);
    results = taskMergeCandidates
      .filter(task => !qNorm || TodoListPolicy.normalizeTitle(task.title).includes(qNorm))
      .map(task => ({
        task,
        meta: TaskOptionPolicy.hierarchyMeta({ task, tasks: allTasks }),
        rank: sourceTitle && TodoListPolicy.normalizeTitle(task.title) === sourceTitle ? 0 : 1
      }))
      .sort((a, b) => a.rank - b.rank || a.meta.path.localeCompare(b.meta.path));
  } else {
    results = results.slice().sort((a, b) => {
      const aSame = Number(sourceTitle && TodoListPolicy.normalizeTitle(a.task.title) === sourceTitle);
      const bSame = Number(sourceTitle && TodoListPolicy.normalizeTitle(b.task.title) === sourceTitle);
      return bSame - aSame || (a.rank - b.rank);
    });
  }
  if (!results.length) {
    el.taskMergeOptions.innerHTML = `<div class="entry-task-no-results">${trimmed ? "没有匹配的目标待办" : "暂无可合并的目标待办"}</div>`;
    return;
  }
  el.taskMergeOptions.innerHTML = results.map(({ task, meta }) => {
    const selected = selectedId === task.id;
    const date = task.dueDate ? task.dueDate.slice(5) : "未计划";
    const same = sourceTitle && TodoListPolicy.normalizeTitle(task.title) === sourceTitle;
    return `<button type="button" class="entry-task-option${selected ? " active" : ""}" role="option" aria-selected="${selected}" data-value="${escapeHtml(task.id)}" title="${escapeHtml(meta.path)}">
      <strong>${escapeHtml(task.title)}${same ? " · 同名" : ""}</strong>
      <span><b>第${meta.depth}层叶子</b>${meta.parentPath ? ` · ${escapeHtml(meta.parentPath)}` : ""}</span>
      <small>${escapeHtml(statusLabel(task.status))} · ${escapeHtml(date)}${selected ? " · ✓ 已选择" : ""}</small>
    </button>`;
  }).join("");
  const options = el.taskMergeOptions.querySelectorAll('[role="option"]');
  options.forEach(option => {
    option.addEventListener("click", () => chooseTaskMergeOption(option.dataset.value || ""));
  });
  const selectedIndex = [...options].findIndex(option => option.dataset.value === selectedId);
  taskMergeActiveIndex = selectedIndex >= 0 ? selectedIndex : Math.min(taskMergeActiveIndex, options.length - 1);
  updateTaskMergeActiveOption(options);
}

function updateTaskMergeActiveOption(options) {
  options.forEach((option, index) => option.classList.toggle("active", index === taskMergeActiveIndex));
  options[taskMergeActiveIndex]?.scrollIntoView({ block: "nearest" });
}

function chooseTaskMergeOption(value) {
  if (!value || !el.taskMergeTarget) return;
  if (![...el.taskMergeTarget.options].some(option => option.value === value)) return;
  el.taskMergeTarget.value = value;
  renderTaskMergeOptions(el.taskMergeSearch?.value || "");
}

function applyMergedFieldsToSurvivor(survivor, sources = []) {
  const updates = typeof TodoListPolicy?.mergeTaskFieldUpdates === "function"
    ? TodoListPolicy.mergeTaskFieldUpdates(survivor, sources)
    : null;
  if (!updates) return survivor;
  const anyOpen = [survivor, ...sources].some(task => !TaskStatusPolicy.isEndedStatus?.(task.status));
  survivor.description = updates.description;
  survivor.businessBackground = updates.businessBackground;
  survivor.problemReason = updates.problemReason;
  survivor.deliveryNote = updates.deliveryNote;
  survivor.startedAt = updates.startedAt;
  survivor.startOverrideAt = updates.startOverrideAt;
  survivor.dueDate = updates.dueDate;
  survivor.dueTime = updates.dueTime;
  survivor.progress = updates.progress;
  // category / owner / priority / parent stay on the surviving (new) task
  if (anyOpen) {
    survivor.completedAt = "";
    if (TaskStatusPolicy.isEndedStatus?.(survivor.status)) {
      survivor.status = updates.startedAt || survivor.startedAt ? "in_progress" : "planned";
    }
  } else {
    survivor.completedAt = updates.completedAt || survivor.completedAt || new Date().toISOString();
  }
  survivor.updatedAt = new Date().toISOString();
  return survivor;
}

/** Remove merged source tasks after entries/children were retargeted to the survivor. */
function removeMergedSourceTasks(sourceIds = []) {
  const ids = new Set((sourceIds || []).filter(Boolean));
  if (!ids.size) return 0;
  rememberRemovedTaskIds([...ids]);
  let removed = 0;
  Object.entries(state.data || {}).forEach(([dateKey, day]) => {
    if (!isPlannerDateKey(dateKey) || !day || typeof day !== "object") return;
    const before = (day.tasks || []).length;
    day.tasks = (day.tasks || []).filter(task => {
      if (!ids.has(task.id)) return true;
      removed += 1;
      return false;
    });
    if ((day.tasks || []).length !== before && state.editingTaskId && ids.has(state.editingTaskId)) {
      state.editingTaskId = null;
    }
  });
  return removed;
}

function mergeTaskIntoTarget(sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) return showToast("请搜索并选择要合并到的目标待办");
  const source = findTask(sourceId)?.task;
  const target = findTask(targetId)?.task;
  if (!source || !target || !isTodoListTask(source) || !isTodoListTask(target)) return showToast("只能合并叶子待办");
  applyMergedFieldsToSurvivor(target, [source]);
  Object.values(state.data).forEach(day => {
    (day.entries || []).forEach(entry => {
      if (entry.taskId === sourceId) entry.taskId = targetId;
    });
  });
  getAllTasks().forEach(({ task }) => {
    if (task.parentId === sourceId) task.parentId = targetId;
  });
  removeMergedSourceTasks([sourceId]);
  refreshTaskStatusForId(targetId);
  el.taskMergeDialog?.close();
  el.taskDialog?.close();
  saveData();
  render();
  showToast(`已合并到「${target.title}」，原待办已删除`, 2600);
}

/** Multi-select merge: keep the first selected task, fold others into it, then delete the rest. */
function mergeSelectedTasksIntoNew(taskIds = []) {
  const uniqueIds = [...new Set((taskIds || []).filter(Boolean))];
  const items = uniqueIds.map(id => findTask(id)).filter(Boolean);
  const leafItems = items.filter(({ task }) => isTodoListTask(task) && !isHiddenRecurringCatalogInstance(task));
  if (leafItems.length < 2) {
    showToast(items.length >= 2 ? "只能合并叶子待办（请勿选中父级）" : "请至少多选 2 条待办再合并");
    return false;
  }
  const titles = [...new Set(leafItems.map(({ task }) => String(task.title || "").trim()).filter(Boolean))];
  const titleHint = titles.length === 1 ? `「${titles[0]}」` : `${leafItems.length} 条待办`;
  void appConfirm({
    title: "合并任务",
    message: `将选中的 ${leafItems.length} 条${titleHint}合并到第一条待办。\n开始取最早、结束/目标完成取最晚；分类等保留第一条。\n其余待办在转移信息后会直接删除。继续？`,
    confirmLabel: "确认合并"
  }).then(ok => {
    if (!ok) return;
    commitMergedTasksFromSelection(leafItems);
  });
  return true;
}

function commitMergedTasksFromSelection(leafItems = []) {
  const primary = leafItems[0];
  if (!primary?.task) return false;
  const survivor = primary.task;
  const others = leafItems.slice(1).map(item => item.task).filter(Boolean);
  const otherIds = new Set(others.map(task => task.id));

  applyMergedFieldsToSurvivor(survivor, others);

  Object.values(state.data).forEach(day => {
    (day.entries || []).forEach(entry => {
      if (otherIds.has(entry.taskId)) entry.taskId = survivor.id;
    });
  });

  getAllTasks().forEach(({ task }) => {
    if (otherIds.has(task.parentId)) task.parentId = survivor.id;
  });

  removeMergedSourceTasks([...otherIds]);

  clearListSelection();
  selectGanttTaskRow("");
  refreshTaskStatusForId(survivor.id);
  saveData();
  render();
  openTaskDialog(survivor);
  showToast(`已合并到「${survivor.title}」，其余 ${otherIds.size} 条已删除`, 2600);
  return true;
}

function createTaskFromEntryPayload(entryPayload, dateKey = state.selectedDate, description = "从当日日程快速创建，可在待办中继续补充。") {
  const now = new Date();
  const category = typeof TaskCategoryPolicy?.normalizeCategory === "function"
    ? TaskCategoryPolicy.normalizeCategory(
      entryPayload.category || categoryIdFromColor(entryPayload.color || "sage"),
      { meeting: entryPayload.entryType === "calendar" }
    )
    : "work";
  const color = typeof TaskCategoryPolicy?.colorForCategory === "function"
    ? TaskCategoryPolicy.colorForCategory(category)
    : (entryPayload.color || "sage");
  const task = {
    id: crypto.randomUUID(),
    title: entryPayload.title,
    dueDate: dateKey,
    dueTime: formatTime(entryPayload.end),
    owner: getDefaultOwner(),
    parentId: "",
    description,
    category,
    color,
    priority: "general_daily",
    progress: 0,
    status: "planned",
    startedAt: "",
    completedAt: "",
    businessBackground: "",
    problemReason: "",
    deliveryNote: "",
    recurrence: null,
    recurrenceGroupId: "",
    createdAtIso: now.toISOString(),
    updatedAt: now.toISOString(),
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  getDay(dateKey).tasks.push(task);
  // 新建后立刻失效查找缓存，否则后续 findTask / 清单渲染仍用旧快照会「建了却看不见、日程也写不进去」。
  invalidateTaskLookupCaches();
  return task;
}

function createParentAndLeafFromEntryPayload(entryPayload, parentTitle, dateKey = state.selectedDate) {
  const normalizedParent = TodoListPolicy.normalizeTitle(parentTitle);
  const existingParent = uniqueTasks(getAllTasks().map(({ task }) => task)).find(task =>
    TodoListPolicy.normalizeTitle(task.title) === normalizedParent
  );
  let parent = existingParent;
  if (!parent) {
    parent = createTaskFromEntryPayload(
      { ...entryPayload, title: parentTitle },
      dateKey,
      "从具体日程事项归纳创建的父级任务，可继续添加相关子任务。"
    );
    parent.dueDate = "";
    parent.dueTime = "";
    parent.status = "planned";
  }
  const leaf = createTaskFromEntryPayload(
    entryPayload,
    dateKey,
    `从当日日程创建，并归入父级任务「${parentTitle}」。`
  );
  leaf.parentId = parent.id;
  return leaf;
}

function createQuickUnplannedTask(title) {
  const now = new Date();
  const task = {
    id: crypto.randomUUID(),
    title,
    dueDate: "",
    dueTime: "",
    owner: getDefaultOwner(),
    parentId: "",
    description: "",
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
    createdAtIso: now.toISOString(),
    updatedAt: now.toISOString(),
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  getDay(state.selectedDate).tasks.unshift(task);
  if (el.quickTaskInput) el.quickTaskInput.value = "";
  state.filter = "unplanned";
  saveData();
  render();
  showToast("未计划待办已记录");
}

function renderDayNote() {
  const note = getDay().note || "";
  el.dayNoteText.textContent = note;
  el.dayNoteButton.textContent = note ? "编辑备注" : "＋ 添加当天备注";
}

function openNoteDialog() {
  el.dayNoteInput.value = getDay().note || "";
  el.noteDialog.showModal();
  setTimeout(() => el.dayNoteInput.focus(), 50);
}

function fillTimeOptions() {
  el.entryStart.innerHTML = "";
  el.entryEnd.innerHTML = "";
  for (let minutes = 0; minutes <= 24 * 60; minutes += 15) {
    const time = minutes / 60;
    el.entryStart.add(new Option(formatTime(time), String(time)));
    el.entryEnd.add(new Option(formatTime(time), String(time)));
  }
}

function fillWorkHourSettingOptions() {
  const selects = [
    el.settingMorningStart,
    el.settingMorningEnd,
    el.settingAfternoonStart,
    el.settingAfternoonEnd
  ].filter(Boolean);
  if (!selects.length) return;
  selects.forEach(select => {
    select.innerHTML = "";
    for (let minutes = 0; minutes <= 24 * 60; minutes += 30) {
      const time = minutes / 60;
      select.add(new Option(formatTime(time), String(time)));
    }
  });
  selects.forEach(select => {
    select.addEventListener("change", () => {
      applyWorkHours(readWorkHourSettingValues());
      updateWorkHoursSummary();
    });
  });
  syncWorkHourSettingControls();
}

function readWorkHourSettingValues() {
  return {
    morningStart: Number(el.settingMorningStart?.value ?? state.morningStart),
    morningEnd: Number(el.settingMorningEnd?.value ?? state.morningEnd),
    afternoonStart: Number(el.settingAfternoonStart?.value ?? state.afternoonStart),
    afternoonEnd: Number(el.settingAfternoonEnd?.value ?? state.afternoonEnd)
  };
}

function syncWorkHourSettingControls() {
  if (el.settingMorningStart) el.settingMorningStart.value = String(state.morningStart);
  if (el.settingMorningEnd) el.settingMorningEnd.value = String(state.morningEnd);
  if (el.settingAfternoonStart) el.settingAfternoonStart.value = String(state.afternoonStart);
  if (el.settingAfternoonEnd) el.settingAfternoonEnd.value = String(state.afternoonEnd);
  updateWorkHoursSummary();
}

function updateWorkHoursSummary() {
  if (!el.settingWorkHoursSummary) return;
  el.settingWorkHoursSummary.textContent = `日计划可用 ${trimNumber(getConfiguredWorkdayHours())} 小时`;
}

function getConfiguredWorkdayHours() {
  return Math.max(
    0.5,
    Number(state.workdayHours) ||
      ScheduleHoursPolicy.normalizeWorkSegments({
        morningStart: state.morningStart,
        morningEnd: state.morningEnd,
        afternoonStart: state.afternoonStart,
        afternoonEnd: state.afternoonEnd
      }).workdayHours ||
      8
  );
}

function applyWorkHours(next = {}) {
  const hasSplit =
    next.morningStart != null ||
    next.morningEnd != null ||
    next.afternoonStart != null ||
    next.afternoonEnd != null ||
    Array.isArray(next.segments);
  const normalized = ScheduleHoursPolicy.normalizeWorkSegments(
    hasSplit
      ? {
        morningStart: next.morningStart ?? state.morningStart,
        morningEnd: next.morningEnd ?? state.morningEnd,
        afternoonStart: next.afternoonStart ?? state.afternoonStart,
        afternoonEnd: next.afternoonEnd ?? state.afternoonEnd,
        segments: next.segments
      }
      : {
        workStartHour: next.workStartHour ?? state.workStartHour,
        workEndHour: next.workEndHour ?? state.workEndHour
      }
  );
  state.morningStart = normalized.morningStart;
  state.morningEnd = normalized.morningEnd;
  state.afternoonStart = normalized.afternoonStart;
  state.afternoonEnd = normalized.afternoonEnd;
  state.workStartHour = normalized.workStartHour;
  state.workEndHour = normalized.workEndHour;
  state.workdayHours = normalized.workdayHours;
  try {
    localStorage.setItem(WORK_HOURS_STORAGE_KEY, JSON.stringify({
      morningStart: normalized.morningStart,
      morningEnd: normalized.morningEnd,
      afternoonStart: normalized.afternoonStart,
      afternoonEnd: normalized.afternoonEnd,
      workStartHour: normalized.workStartHour,
      workEndHour: normalized.workEndHour,
      workdayHours: normalized.workdayHours
    }));
  } catch {}
  syncWorkHourSettingControls();
  return normalized;
}

function applyStoredWorkHours(settings = null) {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(WORK_HOURS_STORAGE_KEY) || "null");
  } catch {
    stored = null;
  }
  const source = settings || stored || {};
  if (
    source.morningStart != null ||
    source.morningEnd != null ||
    source.afternoonStart != null ||
    source.afternoonEnd != null
  ) {
    applyWorkHours({
      morningStart: source.morningStart,
      morningEnd: source.morningEnd,
      afternoonStart: source.afternoonStart,
      afternoonEnd: source.afternoonEnd
    });
    return;
  }
  applyWorkHours({
    workStartHour: source.workStartHour ?? state.workStartHour,
    workEndHour: source.workEndHour ?? state.workEndHour
  });
}

function getVisibleTimelineHours(entries = []) {
  return ScheduleHoursPolicy.visibleTimelineHours({
    morningStart: state.morningStart,
    morningEnd: state.morningEnd,
    afternoonStart: state.afternoonStart,
    afternoonEnd: state.afternoonEnd,
    workStartHour: state.workStartHour,
    workEndHour: state.workEndHour,
    entries
  });
}

function dayHasScheduleActivity(dateKey) {
  const day = getDay(dateKey);
  if ((day.entries || []).length) return true;
  return scheduleOverviewItemsForDate(dateKey).length > 0;
}

function getTaskDuration(taskId) {
  const id = String(taskId || "").trim();
  if (!id) return 0;
  if (!taskDurationCache) taskDurationCache = new Map();
  if (taskDurationCache.has(id)) return taskDurationCache.get(id);
  const hours = getTaskScheduleEntries(id).reduce(
    (sum, { dateKey, entry }) => sum + getEntryInvestedHours(dateKey, entry),
    0
  );
  taskDurationCache.set(id, hours);
  return hours;
}

function getTaskScheduledHours(taskId) {
  const id = String(taskId || "").trim();
  if (!id) return 0;
  if (!taskScheduledHoursCache) taskScheduledHoursCache = new Map();
  if (taskScheduledHoursCache.has(id)) return taskScheduledHoursCache.get(id);
  const hours = getTaskScheduleEntries(id).reduce((sum, { entry }) => {
    const span = Number(entry?.end) - Number(entry?.start);
    return sum + (Number.isFinite(span) ? span : 0);
  }, 0);
  taskScheduledHoursCache.set(id, hours);
  return hours;
}

function getTaskProgressNotes(taskId) {
  const id = String(taskId || "").trim();
  if (!id) return [];
  if (!taskProgressNotesCache) taskProgressNotesCache = new Map();
  if (taskProgressNotesCache.has(id)) return taskProgressNotesCache.get(id);
  const notes = getTaskScheduleEntries(id).map(({ dateKey, entry }) => {
    const note = typeof TaskWorkPolicy?.resolveInvestmentNoteText === "function"
      ? TaskWorkPolicy.resolveInvestmentNoteText({ note: entry.note, title: entry.title })
      : String(entry.note || entry.title || "").trim();
    return {
      dateKey,
      start: entry.start,
      end: entry.end,
      note,
      at: scheduledDateTime(dateKey, entry.start)
    };
  }).filter(item => item.note).sort((a, b) => b.at - a.at);
  taskProgressNotesCache.set(id, notes);
  return notes;
}

function latestTaskProgressNote(taskId) {
  return getTaskProgressNotes(taskId)[0] || null;
}

/** 叶子按自身投入/排期；父级按自身+下级投入对照计划工时。 */
function getTaskEstimateHours(task) {
  const value = Number(task?.estimateHours ?? task?.plannedHours ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getChildScheduledHours(taskId) {
  return getDescendantTasks(taskId).reduce((sum, child) => sum + getTaskScheduledHours(child.id), 0);
}

function getChildEstimateHours(taskId) {
  return getDescendantTasks(taskId).reduce((sum, child) => sum + getTaskEstimateHours(child), 0);
}

/** 进度用的计划工时：只计本任务专属量，避免并行任务共用「一天 8 小时」。 */
function getTaskProgressPlanHours(task) {
  if (!task?.id) return 0;
  if (hasChildTasks(task.id)) {
    if (typeof ProjectSummaryPolicy?.resolvePlanHours === "function") {
      return ProjectSummaryPolicy.resolvePlanHours({
        estimateHours: getChildEstimateHours(task.id),
        scheduledHours: getChildScheduledHours(task.id)
      });
    }
    return getChildEstimateHours(task.id) || getChildScheduledHours(task.id);
  }
  const scheduledHours = getTaskScheduledHours(task.id);
  if (typeof ProjectSummaryPolicy?.resolvePlanHours === "function") {
    return ProjectSummaryPolicy.resolvePlanHours({
      estimateHours: getTaskEstimateHours(task),
      scheduledHours
    });
  }
  return getTaskEstimateHours(task) || scheduledHours;
}

function getTaskProgressBreakdown(task) {
  if (!task?.id) {
    return { kind: "leaf", progress: 0, investedHours: 0, planHours: 0, scheduledHours: 0 };
  }
  if (hasChildTasks(task.id)) {
    const investedHours = getTaskDuration(task.id) + getChildInvestedHours(task.id);
    const scheduledHours = getChildScheduledHours(task.id);
    const planHours = getTaskProgressPlanHours(task);
    const progress = typeof ProjectSummaryPolicy?.parentPlanProgressPercent === "function"
      ? ProjectSummaryPolicy.parentPlanProgressPercent({
        status: task.status,
        childInvestedHours: investedHours,
        planHours
      })
      : 0;
    return { kind: "parent", progress, investedHours, planHours, scheduledHours };
  }
  const investedHours = getTaskDuration(task.id);
  const scheduledHours = getTaskScheduledHours(task.id);
  const planHours = getTaskProgressPlanHours(task);
  const progress = typeof ProjectSummaryPolicy?.taskProgressPercent === "function"
    ? ProjectSummaryPolicy.taskProgressPercent({
      status: task.status,
      investedHours,
      scheduledHours,
      estimateHours: getTaskEstimateHours(task)
    })
    : 0;
  return { kind: "leaf", progress, investedHours, planHours, scheduledHours };
}

function computeScheduleDerivedProgress(task) {
  if (!task?.id || ["done", "closed"].includes(task.status)) return null;
  return getTaskProgressBreakdown(task).progress;
}

function updateTaskProgressFromSchedule(task) {
  if (!task || ["done", "closed"].includes(task.status)) return false;
  const previous = Number(task.progress) || 0;
  const next = computeScheduleDerivedProgress(task);
  if (next == null) return false;
  task.progress = next;
  return task.progress !== previous;
}

function taskHasActiveChildWork(taskId, now = new Date()) {
  if (!taskId || !hasChildTasks(taskId)) return false;
  return getDescendantTasks(taskId).some(child => {
    if (!child || ["done", "closed"].includes(child.status)) return false;
    if (child.status === "in_progress") return true;
    return Boolean(getTaskScheduleInfo(child.id, now)?.hasStarted);
  });
}

/** 挂接任务的投入追加到「进度说明」；完成内容优先，否则用事项，同文案不重复。 */
function applyInvestmentNoteToTask(taskId, { dateKey = "", start = 0, end = 0, note = "", title = "" } = {}) {
  if (!taskId) return false;
  if (typeof TaskWorkPolicy?.appendInvestmentNote !== "function") return false;
  let records = findTaskRecords(taskId);
  if (!records.length) {
    invalidateTaskLookupCaches();
    records = findTaskRecords(taskId);
  }
  if (!records.length) {
    showToast("未找到对应任务，投入未能写入进度说明");
    return false;
  }
  let changed = false;
  records.forEach(({ task }) => {
    const result = TaskWorkPolicy.appendInvestmentNote({
      deliveryNote: plainTextFromDeliveryNote(task.deliveryNote || ""),
      dateKey,
      start,
      end,
      note,
      title,
      maxChars: RichNotePolicy?.MAX_TEXT_CHARS || 4000
    });
    if (!result.changed) return;
    if (RichNotePolicy?.containsMarkup?.(task.deliveryNote || "") && result.line) {
      const merged = RichNotePolicy.appendRichNote(task.deliveryNote, result.line);
      if (merged.changed) task.deliveryNote = merged.value;
    } else {
      task.deliveryNote = result.deliveryNote;
    }
    task.updatedAt = new Date().toISOString();
    changed = true;
  });
  if (changed && state.editingTaskId === taskId && el.taskDeliveryNote) {
    setRichNoteEditorValue(
      el.taskDeliveryNote,
      findTask(taskId)?.task?.deliveryNote || ""
    );
  }
  return changed;
}

function hasScheduledEntry(taskId) {
  return Object.values(state.data).some(day => (day.entries || []).some(entry => entry.taskId === taskId));
}

function isOngoingTask(task) {
  if (!task || TaskStatusPolicy.isEndedStatus(task.status)) return false;
  if (task.status === "in_progress") return true;
  return Boolean(getTaskScheduleInfo(task.id)?.hasStarted);
}

function getTaskScheduleInfo(taskId, now = new Date()) {
  if (!taskId) return null;
  const entries = Object.entries(state.data).flatMap(([dateKey, day]) =>
    (day.entries || [])
      .filter(entry => entry.taskId === taskId)
      .map(entry => ({
        dateKey,
        entry,
        start: scheduledDateTime(dateKey, entry.start),
        end: scheduledDateTime(dateKey, entry.end)
      }))
  ).sort((a, b) => a.start - b.start);
  if (!entries.length) return null;
  return {
    entries,
    firstStartIso: entries[0].start.toISOString(),
    hasStarted: entries.some(item => item.start <= now),
    hasFuture: entries.some(item => item.start > now)
  };
}

function getAutomaticTaskStatus(taskId, now = new Date()) {
  const found = findTask(taskId)?.task;
  const manualStart = found?.startOverrideAt ? new Date(found.startOverrideAt) : null;
  if (manualStart && manualStart <= now) return "in_progress";
  const entries = getTaskScheduleEntries(taskId);
  return window.TaskWorkPolicy?.statusForEntries(entries, now) || "planned";
}

function getAutomaticTaskStatusForPayload(taskId, payload, now = new Date()) {
  const manualStart = payload?.startOverrideAt ? new Date(payload.startOverrideAt) : null;
  if (manualStart && manualStart <= now) return "in_progress";
  if (!taskId) return "planned";
  const schedule = getTaskScheduleInfo(taskId, now);
  return schedule?.hasStarted ? "in_progress" : "planned";
}

function applyAutomaticTaskStatus(task, now = new Date()) {
  if (!task || ["done", "closed"].includes(task.status)) return false;
  if (task.status === TaskStatusPolicy.TRACKING_STATUS) {
    task.status = TaskStatusPolicy.liveWorkStatus?.(task) || "planned";
    task.attentionOnly = true;
    task.completedAt = "";
  }
  if (task.attentionOnly) task.completedAt = "";
  if (task.completedAt && !task.attentionOnly) {
    const changed = task.status !== "done" || task.progress !== 100;
    task.status = "done";
    task.progress = 100;
    if (changed) task.updatedAt = now.toISOString();
    return changed;
  }
  const schedule = getTaskScheduleInfo(task.id, now);
  const childActive = taskHasActiveChildWork(task.id, now);
  const manualStart = task.startOverrideAt ? new Date(task.startOverrideAt) : null;
  const manualStarted = manualStart && manualStart <= now;
  const nextStatus = manualStarted || schedule?.hasStarted || childActive ? "in_progress" : "planned";
  const childFirstStart = childActive
    ? getDescendantTasks(task.id)
      .map(child => getTaskScheduleInfo(child.id, now)?.firstStartIso || child.startedAt || "")
      .filter(Boolean)
      .sort()[0] || ""
    : "";
  const nextStartedAt = task.startOverrideAt || schedule?.firstStartIso || childFirstStart || "";
  let changed = task.status !== nextStatus || task.startedAt !== nextStartedAt;
  task.status = nextStatus;
  task.startedAt = nextStartedAt;
  if (updateTaskProgressFromSchedule(task)) changed = true;
  const beforeStatusProgress = task.progress || 0;
  if (nextStatus === "in_progress") updateTaskProgressFromSchedule(task);
  else if (!schedule?.hasStarted && !childActive) task.progress = 0;
  if ((task.progress || 0) !== beforeStatusProgress) changed = true;
  if (changed) task.updatedAt = now.toISOString();
  return changed;
}

function refreshTaskStatusForId(taskId, now = new Date()) {
  let changed = false;
  const seen = new Set();
  let currentId = taskId;
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    findTaskRecords(currentId).forEach(({ task }) => {
      if (applyAutomaticTaskStatus(task, now)) changed = true;
    });
    currentId = String(findTask(currentId)?.task?.parentId || "").trim();
  }
  return changed;
}

function syncTaskStatuses() {
  let changed = false;
  const now = new Date();
  getAllTasks().forEach(({ task }) => {
    if (applyAutomaticTaskStatus(task, now)) changed = true;
  });
  if (changed) saveData();
}

function getEntryInvestedHours(dateKey, entry, now = new Date()) {
  const start = scheduledDateTime(dateKey, entry.start);
  const end = scheduledDateTime(dateKey, entry.end);
  if (now <= start) return 0;
  let effectiveEnd = now < end ? now : end;
  if (entry.taskId) {
    const completedAt = findTask(entry.taskId)?.task.completedAt;
    if (completedAt) {
      const completed = new Date(completedAt);
      if (completed < effectiveEnd) effectiveEnd = completed;
    }
  }
  return Math.max(0, (effectiveEnd - start) / 3600000);
}

function scheduledDateTime(dateKey, decimalHour) {
  const date = fromDateKey(dateKey);
  const hour = Math.floor(decimalHour);
  const minute = Math.round((decimalHour - hour) * 60);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function isUnplannedTask(task) {
  if (!task || task.status !== "planned") return false;
  if (!isTodoListTask(task)) return false;
  if (isContainerOnlyTask(task)) return false;
  return !hasPlanningAnchor(task);
}

function isContainerOnlyTask(task) {
  if (!task || task.status !== "planned") return false;
  const children = getChildTasks(task.id);
  if (!children.length) return false;
  return !hasOwnPlanningAnchor(task) && children.some(child => hasPlanningAnchor(child));
}

function isTodoListTask(task) {
  return !!task && !hasChildTasks(task.id);
}

function isMemoReminderTask(task) {
  return TaskStatusPolicy.isMemoReminder(task);
}

function belongsInMemoList(task) {
  return TaskStatusPolicy.belongsInMemoList(task);
}

function isWorkLeafTask(task) {
  return isTodoListTask(task);
}

function hasChildTasks(taskId) {
  return getChildTasks(taskId).length > 0;
}

function hasPlanningAnchor(task, visited = new Set()) {
  if (!task || visited.has(task.id)) return false;
  visited.add(task.id);
  if (hasOwnPlanningAnchor(task)) return true;
  return getChildTasks(task.id).some(child => hasPlanningAnchor(child, visited));
}

function hasOwnPlanningAnchor(task) {
  if (!task) return false;
  if (task.status && task.status !== "planned") return true;
  if (task.dueDate || task.dueTime || task.startedAt || task.startOverrideAt || task.completedAt) return true;
  return !!getTaskScheduleInfo(task.id);
}

function getChildTasks(parentId) {
  if (!parentId) return [];
  if (childTasksCache.has(parentId)) return childTasksCache.get(parentId);
  const all = getUniqueTasksList();
  const parent = all.find(task => task.id === parentId) || findTask(parentId)?.task || null;
  const relatedParentIds = RecurringPolicy?.relatedRecurringParentIds?.(all, parentId)
    || new Set([parentId]);
  const children = all.filter(task => RecurringPolicy?.childBelongsToParentInstance
    ? RecurringPolicy.childBelongsToParentInstance({
      child: task,
      parent,
      relatedParentIds
    })
    : (task.parentId || task.parentTaskId || task.parentTask || task.parent || "") === parentId);
  childTasksCache.set(parentId, children);
  return children;
}

function retargetChildrenToMonthlyParentInstance(newParent, groupId) {
  if (!newParent?.id || !groupId) return false;
  const instanceIds = new Set(
    getAllTasks()
      .map(({ task }) => task)
      .filter(task => (task.recurrenceGroupId || "") === groupId || task.id === newParent.id)
      .map(task => task.id)
  );
  let changed = false;
  getAllTasks().forEach(({ task }) => {
    if ((task.recurrenceGroupId || "") === groupId) return;
    const pid = task.parentId || task.parentTaskId || task.parentTask || task.parent || "";
    if (!instanceIds.has(pid) || pid === newParent.id) return;
    const childMonth = task.dueDate?.slice(0, 7) || "";
    const parentMonth = newParent.dueDate?.slice(0, 7) || "";
    if (childMonth && parentMonth && childMonth !== parentMonth) return;
    task.parentId = newParent.id;
    changed = true;
  });
  return changed;
}

function matchesFilter(task, filter) {
  if (!isTodoListTask(task)) return false;
  if (filter === "memo") return belongsInMemoList(task);
  if (filter === "all") return true;
  if (filter === "unplanned") return isUnplannedTask(task);
  if (filter === "ended") return task.status === "done" || task.status === "closed";
  if (filter === "planned") {
    return task.status === "planned" && !isUnplannedTask(task) && !isContainerOnlyTask(task);
  }
  return task.status === filter;
}

function statusLabel(status) {
  return TaskStatusPolicy.statusLabel(status);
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

function priorityShortLabel(priority) {
  return {
    general_daily: "日常",
    kpi: "KPI",
    follow_up: "跟踪",
    important_urgent: "紧急",
    paused: "暂停",
    monthly_fixed: "例行"
  }[priority] || "日常";
}

function migratePriority(priority) {
  return {
    low: "follow_up",
    medium: "follow_up",
    high: "important_urgent",
    urgent: "important_urgent"
  }[priority] || (["general_daily", "kpi", "follow_up", "important_urgent", "paused", "monthly_fixed"].includes(priority) ? priority : "general_daily");
}

function isMonthlyPrioritySelected() {
  return el.taskPriority?.value === "monthly_fixed";
}

/** UI sentinel `monthly_fixed` must not be written; monthly lives in recurrence. */
function resolvePersistedPriority(monthlySelected, editingTask) {
  if (!monthlySelected) {
    const selected = el.taskPriority?.value;
    if (!selected || selected === "monthly_fixed") return "general_daily";
    return migratePriority(selected);
  }
  const existing = editingTask?.priority;
  if (existing && existing !== "monthly_fixed") return migratePriority(existing);
  return "general_daily";
}

function syncMonthlyRecurringFromPriority() {
  if (!el.taskMonthlyRecurring) return;
  el.taskMonthlyRecurring.checked = isMonthlyPrioritySelected();
}

function defaultWorkStartTime() {
  return formatTime(Number(state.morningStart ?? state.workStartHour) || ScheduleHoursPolicy?.DEFAULT_MORNING_START || 8.5) || "08:30";
}

function defaultWorkEndTime() {
  const end = Number(state.afternoonEnd ?? state.workEndHour) || ScheduleHoursPolicy?.DEFAULT_AFTERNOON_END || 18;
  if (end >= 24) return "23:59";
  return formatTime(end) || "18:00";
}

function defaultDueTime() {
  return defaultWorkEndTime();
}

function normalizeTimeInput(time) {
  const raw = String(time || "").trim();
  if (/^\d{2}:\d{2}/.test(raw)) return raw.slice(0, 5);
  return "";
}

function getTaskDueParts() {
  const parsed = parseFlexibleDateTime(el.taskDueDateTime?.value || "");
  if (!parsed.dateKey) return { dueDate: "", dueTime: "" };
  return { dueDate: parsed.dateKey, dueTime: parsed.time || "" };
}

function updateDueRescheduleHint(task = null) {
  if (!el.taskDueRescheduleHint) return;
  const count = Math.max(0, Number(task?.dueRescheduleCount) || 0);
  if (!task || count <= 0 || isCreateMeetingKind()) {
    el.taskDueRescheduleHint.hidden = true;
    el.taskDueRescheduleHint.textContent = "";
    return;
  }
  el.taskDueRescheduleHint.hidden = false;
  el.taskDueRescheduleHint.textContent = `已改期 ${count} 次`;
}

function setTaskDueDateTime(dueDate, dueTime = "") {
  if (!el.taskDueDateTime) return;
  if (!dueDate) {
    el.taskDueDateTime.value = "";
    return;
  }
  el.taskDueDateTime.value = formatDateTimeDisplay(dueDate, normalizeTimeInput(dueTime) || defaultWorkEndTime());
}

function defaultLocalDateTimeSeed(kind = "end") {
  const dateKey = state.selectedDate || toDateKey(new Date());
  const time = kind === "start" ? defaultWorkStartTime() : defaultWorkEndTime();
  return `${dateKey}T${time}`;
}

function ensureDueDateTimeUsesWorkEnd(force = false) {
  if (!el.taskDueDateTime) return;
  const parsed = parseFlexibleDateTime(el.taskDueDateTime.value || "");
  if (!parsed.dateKey) return;
  if (isCreateMeetingKind()) {
    const time = parsed.time || defaultWorkStartTime();
    el.taskDueDateTime.value = formatDateTimeDisplay(parsed.dateKey, time);
    return;
  }
  if (force || !parsed.time) setTaskDueDateTime(parsed.dateKey, defaultWorkEndTime());
  else el.taskDueDateTime.value = formatDateTimeDisplay(parsed.dateKey, parsed.time);
}

function bindWorkHourDateTimeDefault(input, kind = "end") {
  if (!input || input.dataset.workHourDefaultBound === "1") return;
  input.dataset.workHourDefaultBound = "1";
  const seedIfEmpty = () => {
    if (input.value) return;
    const resolved = typeof kind === "function" ? kind() : kind;
    const [dateKey = "", time = ""] = defaultLocalDateTimeSeed(resolved).split("T");
    if (input.type === "datetime-local") input.value = `${dateKey}T${time}`;
    else input.value = formatDateTimeDisplay(dateKey, time);
  };
  // Seed only when opening the picker / clicking the field, not on keyboard focus/tab.
  input.addEventListener("pointerdown", seedIfEmpty);
}

function mergeTaskContextText(task) {
  if (!task) return "";
  const parts = [];
  const pushUnique = value => {
    const text = String(value || "").trim();
    if (!text) return;
    const plain = plainTextFromDeliveryNote(text);
    const hasImage = typeof RichNotePolicy !== "undefined" && RichNotePolicy.hasInlineImages(text);
    if (!plain && !hasImage) return;
    if (parts.some(part => {
      if (part === text) return true;
      const partPlain = plainTextFromDeliveryNote(part);
      return Boolean(plain && partPlain && (partPlain.includes(plain) || plain.includes(partPlain)));
    })) return;
    parts.push(text);
  };
  pushUnique(task.businessBackground);
  pushUnique(task.problemReason);
  pushUnique(task.description);
  if (!parts.length) return "";
  if (parts.length === 1) return parts[0];
  const hasMarkup = parts.some(part => typeof RichNotePolicy !== "undefined" && RichNotePolicy.containsMarkup(part));
  if (hasMarkup) {
    return parts.map(part => (
      typeof RichNotePolicy !== "undefined" && RichNotePolicy.containsMarkup(part)
        ? part
        : escapeHtml(part).replace(/\n/g, "<br>")
    )).join("<br><br>");
  }
  return parts.join("\n\n");
}

function safeReadRichNote(editor) {
  try {
    return getRichNoteEditorValue(editor);
  } catch {
    return plainTextFromDeliveryNote(editor?.innerText || editor?.textContent || "");
  }
}

function renderTaskSubtasks(task = null) {
  if (!el.taskSubtaskList) return;
  const children = task?.id ? getChildTasks(task.id) : [];
  const drafts = state.taskSubtaskDrafts || [];
  el.taskSubtaskList.innerHTML = "";
  if (!children.length && !drafts.length) {
    el.taskSubtaskList.innerHTML = `<li class="task-subtask-empty">还没有下级任务，可在下方快速添加</li>`;
    return;
  }
  children.forEach((child, index) => {
    const item = document.createElement("li");
    item.className = "task-subtask-item";
    item.innerHTML = `<button type="button"><b>${index + 1}</b><span>${escapeHtml(child.title)}</span><small>${escapeHtml(statusLabel(child.status))}</small></button>`;
    item.querySelector("button").addEventListener("click", () => openTaskDialog(child));
    el.taskSubtaskList.appendChild(item);
  });
  drafts.forEach((title, index) => {
    const item = document.createElement("li");
    item.className = "task-subtask-item is-draft";
    item.innerHTML = `<div><b>${children.length + index + 1}</b><span>${escapeHtml(title)}</span><button type="button" class="task-subtask-remove" aria-label="移除">×</button></div>`;
    item.querySelector(".task-subtask-remove").addEventListener("click", () => {
      state.taskSubtaskDrafts.splice(index, 1);
      renderTaskSubtasks(task);
    });
    el.taskSubtaskList.appendChild(item);
  });
}

function commitTaskSubtaskDraft() {
  const title = el.taskSubtaskDraftInput?.value.trim();
  if (!title) return;
  state.taskSubtaskDrafts.push(title);
  el.taskSubtaskDraftInput.value = "";
  const task = state.editingTaskId ? findTask(state.editingTaskId)?.task : null;
  renderTaskSubtasks(task);
}

function createDraftChildTasks(parentId, dateKey = state.selectedDate) {
  if (!parentId || !state.taskSubtaskDrafts.length) return;
  const now = new Date();
  state.taskSubtaskDrafts.forEach(title => {
    const task = {
      id: crypto.randomUUID(),
      title,
      dueDate: "",
      dueTime: "",
      owner: getDefaultOwner(),
      parentId,
      description: "",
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
      createdAtIso: now.toISOString(),
      updatedAt: now.toISOString(),
      createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
    };
    getDay(dateKey || state.selectedDate).tasks.push(task);
  });
}

function updateRecurringOptions() {
  syncMonthlyRecurringFromPriority();
  const enabled = isMonthlyPrioritySelected();
  el.recurringOptions.classList.toggle("hidden", !enabled);
  if (enabled && !el.taskRecurringUntil.value) {
    el.taskRecurringUntil.value = defaultRecurringUntil(getTaskDueParts().dueDate || state.selectedDate);
  }
}

function defaultRecurringUntil(dateKey) {
  const date = fromDateKey(dateKey);
  date.setMonth(date.getMonth() + 11);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function ensureRecurringTasksForVisibleRange() {
  ensureRecurringTasksForMonth(RecurringPolicy.currentMonthKey());
}

function ensureRecurringTasksForMonth(targetMonth) {
  let changed = false;
  getRecurringTemplates().forEach(template => {
    const recurrence = template.recurrence;
    if (!recurrence || recurrence.frequency !== "monthly") return;
    const startMonth = template.dueDate.slice(0, 7);
    if (!RecurringPolicy.shouldGenerateRecurringMonth({
      targetMonth,
      currentMonth: RecurringPolicy.currentMonthKey(),
      startMonth,
      untilMonth: recurrence.until
    })) return;
    const groupId = template.recurrenceGroupId || template.id;
    const existing = getAllTasks().find(({ task }) =>
      task.id !== template.id &&
      (task.recurrenceGroupId === groupId || task.recurrenceGroupId === template.recurrenceGroupId) &&
      task.dueDate?.slice(0, 7) === targetMonth
    )?.task || (template.dueDate.slice(0, 7) === targetMonth ? template : null);
    if (existing) {
      if (syncMonthlyInstanceTitle(existing, template, targetMonth)) changed = true;
      if (retargetChildrenToMonthlyParentInstance(existing, groupId)) changed = true;
      return;
    }
    const dueDate = recurringDateForMonth(template.dueDate, targetMonth);
    const task = cloneRecurringTaskForMonth(template, dueDate, groupId);
    getDay(dueDate).tasks.push(task);
    if (retargetChildrenToMonthlyParentInstance(task, groupId)) changed = true;
    changed = true;
  });
  if (changed) saveData();
}

function syncMonthlyInstanceTitle(task, template, targetMonth) {
  if (!task || !template) return false;
  const baseTitle = RecurringPolicy.stripMonthlyInstancePrefix?.(template.title) || template.title;
  if (!RecurringPolicy.shouldSyncMonthlyInstanceTitle?.(task.title, baseTitle, targetMonth)) return false;
  const nextTitle = RecurringPolicy.monthlyInstanceTitle?.(baseTitle, targetMonth);
  if (!nextTitle || task.title === nextTitle) return false;
  task.title = nextTitle;
  task.updatedAt = new Date().toISOString();
  return true;
}

function getRecurringTemplates() {
  const grouped = new Map();
  getAllTasks()
    .map(({ task }) => task)
    .filter(task => task.recurrence?.frequency === "monthly" && task.dueDate)
    .sort((a, b) => `${a.createdAtIso || ""}${a.dueDate}`.localeCompare(`${b.createdAtIso || ""}${b.dueDate}`))
    .forEach(task => {
      const key = task.recurrenceGroupId || task.id;
      if (!grouped.has(key)) grouped.set(key, task);
    });
  return [...grouped.values()];
}

function recurringDateForMonth(firstDateKey, targetMonth) {
  if (!firstDateKey) return "";
  const first = fromDateKey(firstDateKey);
  const [year, month] = targetMonth.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return toDateKey(new Date(year, month - 1, Math.min(first.getDate(), lastDay)));
}

function cloneRecurringTaskForMonth(template, dueDate, groupId) {
  const now = new Date();
  const createdAtIso = now.toISOString();
  const monthKey = dueDate?.slice(0, 7) || "";
  const baseTitle = RecurringPolicy.stripMonthlyInstancePrefix?.(template.title) || template.title;
  const titled = RecurringPolicy.monthlyInstanceTitle?.(baseTitle, monthKey) || baseTitle;
  return {
    ...template,
    id: crypto.randomUUID(),
    title: titled,
    dueDate,
    parentId: resolveRecurringParentId(template.parentId, dueDate),
    status: "planned",
    progress: 0,
    startedAt: "",
    startOverrideAt: "",
    completedAt: "",
    createdAtIso,
    updatedAt: createdAtIso,
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    recurrenceGroupId: groupId,
    recurrence: { ...template.recurrence, dayOfMonth: template.dueDate ? Number(template.dueDate.slice(-2)) : null }
  };
}

function buildRecurringDates(firstDateKey, untilMonth) {
  const first = fromDateKey(firstDateKey);
  const [untilYear, untilMonthNumber] = untilMonth.split("-").map(Number);
  const lastMonth = new Date(untilYear, untilMonthNumber - 1, 1);
  const dates = [];
  let cursor = new Date(first.getFullYear(), first.getMonth(), 1);
  while (cursor <= lastMonth) {
    const lastDay = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const date = new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(first.getDate(), lastDay));
    dates.push(toDateKey(date));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return dates;
}

function buildRecurringTasks(payload) {
  const now = new Date();
  const createdAtIso = now.toISOString();
  const base = {
    createdAtIso,
    updatedAt: createdAtIso,
    createdAt: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  if (!payload.recurrence) return [{ id: crypto.randomUUID(), ...base, ...payload }];
  const groupId = crypto.randomUUID();
  const monthKey = payload.dueDate?.slice(0, 7) || "";
  const titled = payload.recurrence?.frequency === "monthly"
    ? (RecurringPolicy.monthlyInstanceTitle?.(payload.title, monthKey) || payload.title)
    : payload.title;
  return [{
    id: crypto.randomUUID(),
    ...base,
    ...payload,
    title: titled,
    parentId: resolveRecurringParentId(payload.parentId, payload.dueDate),
    recurrenceGroupId: groupId,
    recurrence: { ...payload.recurrence, dayOfMonth: payload.dueDate ? Number(payload.dueDate.slice(-2)) : null },
    status: "planned",
    progress: 0,
    startedAt: "",
    completedAt: ""
  }];
}

function resolveRecurringParentId(selectedParentId, childDueDate) {
  if (!selectedParentId) return "";
  const selectedParent = findTask(selectedParentId)?.task;
  if (!selectedParent?.recurrenceGroupId) return selectedParentId;
  const targetMonth = childDueDate.slice(0, 7);
  const matchingParent = getAllTasks().find(({ task }) =>
    task.recurrenceGroupId === selectedParent.recurrenceGroupId &&
    task.dueDate?.slice(0, 7) === targetMonth
  );
  return matchingParent?.task.id || selectedParentId;
}

function formatElapsed(startedAt) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000));
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时 ${minutes % 60} 分钟`;
}

function updateProgressAvailability() {
  // Progress is always auto-derived from invested/plan hours; keep the slider read-only.
  if (el.taskProgress) el.taskProgress.disabled = true;
  if (el.taskStatus.value === "done") {
    el.taskProgress.value = 100;
    el.taskProgressValue.textContent = "100%";
  }
}

function updateParentRequirements() {
  if (el.businessBackgroundLabel?.querySelector("span")) {
    const followUp = el.taskEditForm?.classList.contains("follow-up-draft");
    el.businessBackgroundLabel.querySelector("span").textContent = followUp
      ? "背景与说明（来自已关闭任务）"
      : "背景与说明";
  }
  el.taskBusinessBackground.required = false;
  if (el.taskProblemReason) el.taskProblemReason.required = false;
}

function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const dateKey = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  return formatDateTimeDisplay(dateKey, time);
}

function fromLocalDateTimeInput(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const parsed = parseFlexibleDateTime(raw);
  if (parsed.dateKey) {
    const time = parsed.time || "00:00";
    const [year, month, day] = parsed.dateKey.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    const local = new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
    return Number.isNaN(local.getTime()) ? "" : local.toISOString();
  }
  // Legacy datetime-local (YYYY-MM-DDTHH:mm) fallback
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  return "";
}

function scheduledDateTimeIso(dateKey, decimalHour) {
  const date = fromDateKey(dateKey);
  date.setHours(Math.floor(decimalHour), decimalHour % 1 ? 30 : 0, 0, 0);
  return date.toISOString();
}

function syncExportPeriodInputs(preset = "all") {
  const showRange = preset !== "all";
  el.exportPeriodRange?.classList.toggle("hidden", !showRange);
  if (!showRange) return;
  const resolved = typeof RichExportPolicy?.resolveExportPeriodPreset === "function"
    ? RichExportPolicy.resolveExportPeriodPreset(preset, state.selectedDate || toDateKey(new Date()))
    : { start: toDateKey(new Date()), end: toDateKey(new Date()) };
  if (preset !== "custom") {
    if (el.exportPeriodStart) el.exportPeriodStart.value = resolved.start || "";
    if (el.exportPeriodEnd) el.exportPeriodEnd.value = resolved.end || "";
  } else {
    if (el.exportPeriodStart && !el.exportPeriodStart.value) el.exportPeriodStart.value = resolved.start || "";
    if (el.exportPeriodEnd && !el.exportPeriodEnd.value) el.exportPeriodEnd.value = resolved.end || "";
  }
}

function collectUiPreferencesForBackup() {
  const preferences = {
    taskFilter: state.filter || (typeof TodoListPolicy?.loadSavedFilter === "function"
      ? TodoListPolicy.loadSavedFilter()
      : ""),
    scheduleRevealed: !!state.scheduleRevealed,
    ganttView: typeof GanttViewPolicy?.loadConfig === "function" ? GanttViewPolicy.loadConfig() : null,
    ganttArrange: typeof GanttArrangePolicy?.loadConfig === "function"
      ? (state.ganttArrangeConfig || GanttArrangePolicy.loadConfig())
      : null,
    ganttLabelWidth: getGanttLabelWidth?.() ?? state.ganttLabelWidth,
    taskPanelWidth: state.taskPanelWidth ?? loadTaskPanelWidth?.()
  };
  return preferences;
}

async function collectBackupExtras() {
  const categories = typeof TaskCategoryPolicy?.listCategories === "function"
    ? TaskCategoryPolicy.listCategories()
    : null;
  let settings = {
    profileName: state.profileName || "",
    morningStart: state.morningStart,
    morningEnd: state.morningEnd,
    afternoonStart: state.afternoonStart,
    afternoonEnd: state.afternoonEnd,
    workStartHour: state.workStartHour,
    workEndHour: state.workEndHour,
    workdayHours: state.workdayHours,
    ...(state.reminderSettings || {})
  };
  if (window.desktopAPI?.getSettings) {
    try {
      const desktop = await window.desktopAPI.getSettings();
      if (desktop && typeof desktop === "object") settings = { ...settings, ...desktop };
    } catch {
      /* keep renderer snapshot */
    }
  }
  const preferences = collectUiPreferencesForBackup();
  return (typeof BackupPolicy?.buildBackupExtras === "function"
    ? BackupPolicy.buildBackupExtras({ settings, categories, preferences })
    : { settings, categories, preferences });
}

async function exportAllData(format = "json", period = null) {
  const wantsExcel = format === "xlsx";
  const wantsHtml = format === "html";
  const noteText = value => {
    if (typeof RichNotePolicy !== "undefined" && RichNotePolicy.summaryTextFromNote) {
      return RichNotePolicy.summaryTextFromNote(value || "");
    }
    if (typeof RichNotePolicy !== "undefined" && RichNotePolicy.plainTextFromNote) {
      return RichNotePolicy.plainTextFromNote(value || "");
    }
    return String(value || "").replace(/<[^>]+>/g, " ").trim();
  };
  const allTasks = getAllTasks().map(({ task, dateKey }) => {
    const row = {
      id: task.id, title: task.title, planDate: dateKey, dueDate: task.dueDate, dueTime: task.dueTime,
      owner: task.owner, parentId: task.parentId || null, priority: task.priority, status: task.status,
      progress: task.progress, startedAt: task.startedAt || null, startOverrideAt: task.startOverrideAt || null, completedAt: task.completedAt || null,
      workHours: getTaskDuration(task.id), businessBackground: task.businessBackground || "",
      problemReason: task.problemReason || "", deliveryNote: task.deliveryNote || "",
      description: task.description || "", createdAt: task.createdAtIso || null, updatedAt: task.updatedAt || null,
      recurrence: task.recurrence || null, recurrenceGroupId: task.recurrenceGroupId || null
    };
    if (!wantsExcel) return row;
    return {
      ...row,
      businessBackground: noteText(row.businessBackground),
      deliveryNote: noteText(row.deliveryNote),
      problemReason: String(row.problemReason || "").slice(0, 32000),
      description: String(row.description || "").slice(0, 32000)
    };
  });
  const allSchedules = Object.entries(state.data).flatMap(([date, day]) =>
    (day.entries || []).map(entry => ({
      date,
      plannedDurationHours: entry.end - entry.start,
      durationHours: getEntryInvestedHours(date, entry),
      ...entry,
      meetingMinutes: wantsExcel
        ? noteText(entry.meetingMinutes || "")
        : (entry.meetingMinutes || "")
    }))
  );
  const allNotes = Object.entries(state.data).filter(([, day]) => day.note).map(([date, day]) => ({ date, note: day.note }));
  const scoped = (period && (period.start || period.end) && typeof RichExportPolicy?.filterExportDataByPeriod === "function")
    ? RichExportPolicy.filterExportDataByPeriod({
      tasks: allTasks,
      schedules: allSchedules,
      notes: allNotes,
      data: state.data,
      period
    })
    : { tasks: allTasks, schedules: allSchedules, notes: allNotes, data: state.data, period: null };
  const tasks = scoped.tasks;
  const schedules = scoped.schedules;
  const notes = scoped.notes;
  const scopedStore = scoped.data;
  const activePeriod = scoped.period;
  if (activePeriod && !tasks.length && !schedules.length && !notes.length) {
    showToast(`所选期间（${activePeriod.label}）内没有可导出的记录`);
    return;
  }
  const backupExtras = (!wantsExcel && !wantsHtml) ? await collectBackupExtras() : {};
  const backupVersion = typeof BackupPolicy?.BACKUP_VERSION === "number" ? BackupPolicy.BACKUP_VERSION : 2;
  const data = (wantsExcel || wantsHtml)
    ? {
      format: wantsHtml ? "today-planner-rich-report" : "today-planner-export",
      version: 1,
      exportedAt: new Date().toISOString(),
      period: activePeriod,
      tasks,
      schedules,
      notes
    }
    : {
      format: "today-planner-backup",
      version: backupVersion,
      exportedAt: new Date().toISOString(),
      period: activePeriod,
      recordCount: countPlannerRecords(scopedStore),
      data: scopedStore,
      tasks,
      schedules,
      notes,
      ...backupExtras
    };
  const extension = wantsExcel ? "xlsx" : (wantsHtml ? "html" : "json");
  const periodSlug = activePeriod
    ? `${activePeriod.start || "起"}至${activePeriod.end || "止"}`
    : toDateKey(new Date());
  const filename = wantsHtml
    ? `今日日程-富文本报告-${periodSlug}.html`
    : (activePeriod
      ? `今日日程-数据-${periodSlug}.${extension}`
      : `今日日程-全部数据-${periodSlug}.${extension}`);
  if (window.desktopAPI?.exportData) {
    const targetFormat = wantsExcel ? "xlsx" : (wantsHtml ? "html" : "json");
    const saved = await window.desktopAPI.exportData(filename, targetFormat, data);
    if (saved && typeof saved === "object") {
      if (saved.canceled) {
        showToast("已取消导出");
        return;
      }
      if (saved.ok === false) {
        showToast(`导出失败：${saved.error || "未知错误"}`);
        return;
      }
      if (wantsExcel) {
        showToast(`Excel 已导出（任务 ${saved.taskCount || tasks.length} / 日程 ${saved.scheduleCount || schedules.length}）`);
      } else if (wantsHtml) {
        showToast(`富文本报告已导出（任务 ${saved.taskCount || tasks.length} / 日程 ${saved.scheduleCount || schedules.length}）`);
      } else {
        showToast(formatBackupExportToast(backupExtras));
      }
      return;
    }
    showToast(saved ? "全部数据已导出" : "已取消导出");
    return;
  }
  if (wantsExcel) {
    showToast("Excel 导出请从桌面应用使用");
    return;
  }
  const content = wantsHtml && typeof RichExportPolicy?.buildRichHtmlReport === "function"
    ? RichExportPolicy.buildRichHtmlReport(data)
    : JSON.stringify(data, null, 2);
  const blob = new Blob([content], {
    type: wantsHtml ? "text/html;charset=utf-8" : "application/json;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(wantsHtml ? "富文本报告已导出" : formatBackupExportToast(backupExtras));
}

function formatBackupExportToast(backupExtras = {}) {
  const summary = typeof BackupPolicy?.summarizeBackupExtras === "function"
    ? BackupPolicy.summarizeBackupExtras(backupExtras)
    : {
      categoryCount: backupExtras?.categories?.length || 0,
      preferenceKeys: backupExtras?.preferences ? Object.keys(backupExtras.preferences).length : 0,
      hasAiKey: Boolean(backupExtras?.settings?.aiApiKey)
    };
  const parts = ["记录", "基本设置"];
  if (summary.categoryCount) parts.push(`${summary.categoryCount} 个分类`);
  if (summary.preferenceKeys) parts.push("界面偏好");
  if (summary.hasAiKey) parts.push("AI Key");
  return `完整备份已导出（${parts.join(" / ")}）`;
}

function applyImportedPreferences(preferences = null) {
  if (!preferences || typeof preferences !== "object") {
    return { restoredPreferences: false, restoredWindow: false };
  }
  let restoredPreferences = false;
  let restoredWindow = false;

  if (preferences.taskFilter && typeof TodoListPolicy?.saveFilter === "function") {
    TodoListPolicy.saveFilter(preferences.taskFilter);
    state.filter = preferences.taskFilter;
    restoredPreferences = true;
  }
  if (preferences.scheduleRevealed != null) {
    state.scheduleRevealed = !!preferences.scheduleRevealed;
    saveScheduleRevealedPreference?.(state.scheduleRevealed);
    if (state.scheduleRevealed) {
      expandWindowForView?.(state.taskView || "day");
    } else {
      shrinkWindowToFocusShell?.();
    }
    syncFocusViewButtonChrome?.();
    syncShellLayoutClasses?.();
    syncFocusSurfaceVisibility?.(!state.scheduleRevealed, document.body.classList.contains("shell-compact-topbar"));
    restoredPreferences = true;
  }
  if (preferences.ganttView && typeof GanttViewPolicy?.saveConfig === "function") {
    GanttViewPolicy.saveConfig(preferences.ganttView);
    restoredPreferences = true;
  }
  if (preferences.ganttArrange && typeof GanttArrangePolicy?.saveConfig === "function") {
    state.ganttArrangeConfig = GanttArrangePolicy.saveConfig(preferences.ganttArrange);
    restoredPreferences = true;
  }
  if (preferences.ganttLabelWidth != null && typeof saveGanttLabelWidth === "function") {
    saveGanttLabelWidth(preferences.ganttLabelWidth);
    restoredPreferences = true;
  }
  if (preferences.taskPanelWidth != null && typeof applyTaskPanelWidth === "function") {
    applyTaskPanelWidth(preferences.taskPanelWidth);
    restoredPreferences = true;
  }
  // Skip size restore while in todo-only focus shell — shrink already set the strip width.
  if (
    preferences.window
    && preferences.scheduleRevealed !== false
    && window.desktopAPI?.setWindowBounds
  ) {
    const width = Number(preferences.window.width);
    const height = Number(preferences.window.height);
    if (Number.isFinite(width) && Number.isFinite(height)) {
      window.desktopAPI.setWindowBounds({ width, height });
      restoredWindow = true;
      restoredPreferences = true;
    }
  }
  return { restoredPreferences, restoredWindow };
}

async function applyImportedBackupExtras({ settings = null, categories = null, preferences = null } = {}) {
  let restoredCategories = 0;
  let restoredSettings = false;
  let restoredAiKey = false;
  if (Array.isArray(categories) && categories.length && typeof TaskCategoryPolicy?.saveCatalog === "function") {
    TaskCategoryPolicy.saveCatalog(categories);
    restoredCategories = TaskCategoryPolicy.listCategories?.()?.length || categories.length;
    refreshCategorySelects();
    renderSettingsCategoryList();
  }
  if (settings && typeof settings === "object") {
    restoredSettings = true;
    restoredAiKey = Boolean(String(settings.aiApiKey || "").trim());
    if (window.desktopAPI?.saveSettings) {
      try {
        const saved = await window.desktopAPI.saveSettings(settings);
        applyReminderSettingsFromRaw(saved || settings);
        applyProfileName(saved?.profileName ?? settings.profileName ?? "", { migrateOwners: true });
        applyWorkHours({
          morningStart: saved?.morningStart ?? settings.morningStart,
          morningEnd: saved?.morningEnd ?? settings.morningEnd,
          afternoonStart: saved?.afternoonStart ?? settings.afternoonStart,
          afternoonEnd: saved?.afternoonEnd ?? settings.afternoonEnd
        });
        document.body.classList.toggle("glass-mode", !!(saved?.glass ?? settings.glass));
        updateGlassToggleChrome?.(saved?.glass ?? settings.glass);
        document.body.classList.toggle("pinned", !!(saved?.pinned ?? settings.pinned) && !(saved?.locked ?? settings.locked));
        document.body.classList.toggle("desktop-locked", !!(saved?.locked ?? settings.locked));
      } catch {
        applyReminderSettingsFromRaw(settings);
        applyProfileName(settings.profileName || "", { migrateOwners: true });
        applyWorkHours(settings);
      }
    } else {
      applyReminderSettingsFromRaw(settings);
      applyProfileName(settings.profileName || "", { migrateOwners: true });
      applyWorkHours(settings);
    }
  }
  const prefRestored = applyImportedPreferences(preferences);
  return {
    restoredCategories,
    restoredSettings,
    restoredAiKey,
    restoredPreferences: prefRestored.restoredPreferences,
    restoredWindow: prefRestored.restoredWindow
  };
}

async function applyImportedPlannerData(data, recordCount, extras = {}) {
  state.data = data || {};
  invalidateTaskLookupCaches();
  migrateData();
  ensureEntryTaskLinks();
  ensureRecurringTasksForVisibleRange();
  const restored = await applyImportedBackupExtras(extras);
  saveData();
  render();
  applyUiScale?.();
  const records = recordCount || countPlannerRecords(state.data);
  const parts = [`${records} 条记录`];
  if (restored.restoredCategories) parts.push(`${restored.restoredCategories} 个分类`);
  if (restored.restoredSettings) parts.push("基本设置");
  if (restored.restoredPreferences) parts.push("界面偏好");
  if (restored.restoredAiKey) parts.push("AI Key");
  showToast(`已完整导入（${parts.join(" / ")}）`);
}

async function importAllData() {
  const localCount = countPlannerRecords(state.data);
  if (!confirm(`导入会用备份文件覆盖当前本机数据，并尽量恢复分类、基本设置、界面偏好与 AI 配置。\n当前约 ${localCount} 条记录。\n桌面版导入前会自动做本地备份。\n确定继续？`)) return;

  if (window.desktopAPI?.importData) {
    try {
      const result = await window.desktopAPI.importData();
      if (result?.canceled) {
        showToast("已取消导入");
        return;
      }
      if (!result?.ok) {
        showToast(result?.error || "导入失败");
        return;
      }
      await applyImportedPlannerData(result.data, result.recordCount, {
        settings: result.settings || null,
        categories: result.categories || null,
        preferences: result.preferences || null
      });
    } catch (error) {
      showToast(error.message || "导入失败");
    }
    return;
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = (window.ImportPolicy || globalThis.ImportPolicy).parseImportPayload(text);
      if (!parsed.ok) {
        showToast(parsed.error || "备份文件无效");
        return;
      }
      await applyImportedPlannerData(parsed.data, parsed.recordCount, {
        settings: parsed.settings || null,
        categories: parsed.categories || null,
        preferences: parsed.preferences || null
      });
    } catch (error) {
      showToast(error.message || "导入失败");
    }
  });
  input.click();
}

function formatDue(task) {
  if (!task.dueDate) return "无固定目标时间";
  const date = fromDateKey(task.dueDate);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${task.dueTime || ""}`.trim();
}

function moveSelectedDate(days) { selectDate(addDays(fromDateKey(state.selectedDate), days)); }

function navigateCalendar(direction = 1) {
  // Narrow todo strip always steps by day so date picking matches "当天待办".
  const view = document.body.classList.contains("shell-focus") ? "day" : state.taskView;
  if (!NavigationPolicy.shouldShowDateNav(view)) return;
  const nextKey = NavigationPolicy.moveDateKey({
    dateKey: state.selectedDate,
    view,
    direction,
    addDays,
    fromDateKey,
    toDateKey,
    getMonday
  });
  selectDate(fromDateKey(nextKey));
}

function updateDateNavigationChrome() {
  const view = document.body.classList.contains("shell-focus") ? "day" : state.taskView;
  const showNav = NavigationPolicy.shouldShowDateNav(view);
  el.dateControls?.classList.toggle("date-controls-hidden-nav", !showNav);
  el.dateNavPrev?.classList.toggle("hidden", !showNav);
  el.dateNavNext?.classList.toggle("hidden", !showNav);
  const labels = NavigationPolicy.navLabels(view);
  el.dateNavPrev?.setAttribute("aria-label", labels.prev);
  el.dateNavNext?.setAttribute("aria-label", labels.next);
  if (el.monthLabel) {
    const date = fromDateKey(state.selectedDate);
    if (document.body.classList.contains("shell-focus")) {
      el.monthLabel.textContent = date
        ? `${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAY_NAMES[date.getDay()]}`
        : "";
    } else if (document.body.classList.contains("shell-narrow") && date && view === "day") {
      el.monthLabel.textContent = `${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAY_NAMES[date.getDay()]}`;
    } else {
      el.monthLabel.textContent = NavigationPolicy.formatNavTitle({
        view: state.taskView,
        dateKey: state.selectedDate,
        fromDateKey,
        toDateKey,
        getMonday,
        addDays
      });
    }
  }
}

function selectDate(date) {
  state.selectedDate = toDateKey(date);
  if (state.taskView === "project") {
    state.projectAnchorDate = isToday(date) ? toDateKey(new Date()) : state.selectedDate;
    if (isToday(date)) state.projectViewNeedsAnchor = true;
  }
  render();
  el.timelineWrap.scrollTop = 0;
}

function goToTodayDayView() {
  state.taskView = "day";
  state.selectedDate = toDateKey(new Date());
  state.projectViewNeedsAnchor = false;
  el.viewSwitcher?.querySelectorAll("button[data-view]").forEach(item => {
    item.classList.toggle("active", item.dataset.view === "day");
  });
  render();
  el.timelineWrap.scrollTop = 0;
  requestAnimationFrame(scrollToWorkday);
}

function scrollToWorkday() {
  if (!isToday(fromDateKey(state.selectedDate))) return;
  const hours = getVisibleTimelineHours(getDay().entries || []);
  if (!hours.length) return;
  const nowHour = new Date().getHours();
  const anchor = hours.includes(nowHour) ? nowHour : hours[0];
  el.timelineWrap.scrollTop = Math.max(0, (anchor - hours[0] - 1) * getHourHeight());
}
function attentionAlarmTasks(todayKey = toDateKey(new Date())) {
  const tasks = uniqueTasks(getAllTasks().map(({ task }) => task)).filter(task => isTodoListTask(task));
  const settings = getReminderSettings();
  const deps = getReminderPolicyDeps();
  if (typeof TaskReminderPolicy?.filterDueReminderTasks === "function") {
    return TaskReminderPolicy.filterDueReminderTasks(tasks, todayKey, settings, deps);
  }
  return tasks.filter(task => TaskStatusPolicy.isAttentionAlarmDue?.(task, todayKey, settings));
}

function attentionAlarmViewedKey() {
  try { return String(localStorage.getItem(ATTENTION_ALARM_VIEWED_KEY) || ""); }
  catch { return ""; }
}

function markAttentionAlarmViewed(todayKey = toDateKey(new Date())) {
  try { localStorage.setItem(ATTENTION_ALARM_VIEWED_KEY, todayKey); }
  catch { /* ignore quota */ }
}

function clearAttentionAlarmSession() {
  state.attentionAlarmTaskIds = [];
  state.attentionAlarmDueBaseline = {};
}

/** Drop missing/ended tasks and ones that no longer match overdue/today/upcoming. */
function syncAttentionAlarmTaskIds(todayKey = toDateKey(new Date())) {
  if (!state.attentionAlarmTaskIds?.length) return;
  const dueIds = new Set(attentionAlarmTasks(todayKey).map(task => task.id));
  state.attentionAlarmTaskIds = state.attentionAlarmTaskIds.filter(id => dueIds.has(id));
  if (!state.attentionAlarmDueBaseline) state.attentionAlarmDueBaseline = {};
  Object.keys(state.attentionAlarmDueBaseline).forEach(id => {
    if (!state.attentionAlarmTaskIds.includes(id)) delete state.attentionAlarmDueBaseline[id];
  });
}

function captureAttentionAlarmDueBaseline(ids = []) {
  const idSet = new Set(ids);
  const baseline = {};
  uniqueTasks(getAllTasks().map(({ task }) => task)).forEach(task => {
    if (!idSet.has(task.id)) return;
    baseline[task.id] = String(task.dueDate || "").slice(0, 10);
  });
  state.attentionAlarmDueBaseline = baseline;
}

/** Left-panel dock: same compact copy/style as the former 关注提醒 banner. */
function syncDueReminderDock(todayKey = toDateKey(new Date())) {
  const dock = el.dueReminderDock;
  if (!dock) return;
  const due = attentionAlarmTasks(todayKey);
  const count = due.length;
  const inOverlay = Boolean(state.attentionAlarmTaskIds?.length);
  if (!count) {
    dock.hidden = true;
    dock.classList.remove("is-active");
    delete dock.dataset.taskIds;
    return;
  }
  dock.hidden = false;
  dock.classList.toggle("is-active", inOverlay);
  dock.dataset.taskIds = due.map(task => task.id).filter(Boolean).join(",");
  if (el.dueReminderDockTitle) el.dueReminderDockTitle.textContent = `关注提醒（${count}）`;
  if (el.dueReminderDockHint) el.dueReminderDockHint.textContent = "点击查看临近或已到目标时间的任务";
  dock.title = `关注提醒（${count}）`;
  dock.setAttribute("aria-pressed", inOverlay ? "true" : "false");
}

function openAttentionAlarmList(taskIds) {
  const todayKey = toDateKey(new Date());
  // Always reopen from the live due set so exiting and returning stays accurate.
  const liveIds = attentionAlarmTasks(todayKey).map(task => task.id);
  const fromDock = String(el.dueReminderDock?.dataset.taskIds || "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean);
  const ids = [...new Set((Array.isArray(taskIds) && taskIds.length
    ? taskIds
    : (liveIds.length ? liveIds : fromDock)).filter(Boolean))];
  markAttentionAlarmViewed(todayKey);
  lastAttentionAlarmPromptKey = todayKey;
  if (!ids.length) {
    clearAttentionAlarmSession();
    syncDueReminderDock(todayKey);
    renderTasks();
    showToast("当前没有待处理的目标完成提醒");
    return;
  }
  state.listKind = "todo";
  state.showContinueYesterdayOnly = false;
  state.taskListSearch = "";
  if (el.taskListSearch) el.taskListSearch.value = "";
  el.taskSearchWrap?.classList.remove("has-query");
  el.continueYesterdayButton?.classList.remove("active");
  state.attentionAlarmTaskIds = ids;
  captureAttentionAlarmDueBaseline(ids);
  render();
}

function maybePromptAttentionAlarms() {
  const todayKey = toDateKey(new Date());
  const due = attentionAlarmTasks(todayKey);
  syncDueReminderDock(todayKey);
  if (!due.length) return;
  // Dock stays available; OS notify only fires once per day until viewed.
  if (attentionAlarmViewedKey() === todayKey) return;
  if (lastAttentionAlarmPromptKey === todayKey) return;
  lastAttentionAlarmPromptKey = todayKey;
  const message = `${due.length} 条待办临近或已到目标完成时间，点击查看`;
  if (typeof window.desktopAPI?.notify === "function") {
    Promise.resolve(window.desktopAPI.notify({
      title: "目标完成提醒",
      body: message,
      kind: "due-reminder"
    })).catch(() => {});
  }
}

function hideToast() {
  if (!el.toast) return;
  el.toast.classList.remove("show");
  if (typeof el.toast.hidePopover === "function") {
    try {
      if (el.toast.matches?.(":popover-open")) el.toast.hidePopover();
    } catch {}
  }
}

function showToast(message, duration = 1800) {
  clearTimeout(toastTimer);
  if (!el.toast) return;
  el.toast.textContent = message;
  el.toast.classList.add("show");
  if (typeof el.toast.showPopover === "function") {
    try {
      if (!el.toast.matches?.(":popover-open")) el.toast.showPopover();
    } catch {
      /* fall back to class-only visibility when popover is unavailable */
    }
  }
  toastTimer = setTimeout(() => hideToast(), Number(duration) > 0 ? Number(duration) : 1800);
}

/** In-app confirm stays above the pinned Electron window (unlike window.confirm). */
function appConfirm({
  title = "确认",
  message = "",
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = false
} = {}) {
  return new Promise(resolve => {
    const dialog = el.appConfirmDialog;
    if (!dialog || typeof dialog.showModal !== "function") {
      resolve(window.confirm(String(message || title)));
      return;
    }
    if (el.appConfirmTitle) el.appConfirmTitle.textContent = title;
    if (el.appConfirmMessage) el.appConfirmMessage.textContent = message;
    if (el.appConfirmOk) {
      el.appConfirmOk.textContent = confirmLabel;
      el.appConfirmOk.classList.toggle("danger-button", Boolean(danger));
    }
    if (el.appConfirmCancel) el.appConfirmCancel.textContent = cancelLabel;

    let settled = false;
    const finish = ok => {
      if (settled) return;
      settled = true;
      cleanup();
      if (dialog.open) dialog.close();
      resolve(Boolean(ok));
    };
    const onSubmit = event => {
      event.preventDefault();
      finish(true);
    };
    const onCancel = () => finish(false);
    const onClose = () => finish(false);
    const cleanup = () => {
      el.appConfirmForm?.removeEventListener("submit", onSubmit);
      el.appConfirmCancel?.removeEventListener("click", onCancel);
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("cancel", onCancel);
    };
    el.appConfirmForm?.addEventListener("submit", onSubmit);
    el.appConfirmCancel?.addEventListener("click", onCancel);
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("cancel", onCancel);
    dialog.showModal();
  });
}
function getMonday(date) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - (copy.getDay() === 0 ? 6 : copy.getDay() - 1));
  copy.setHours(0, 0, 0, 0);
  return copy;
}
function addDays(date, days) { const copy = new Date(date); copy.setDate(copy.getDate() + days); return copy; }
function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function fromDateKey(key) { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); }
function isToday(date) { return toDateKey(date) === toDateKey(new Date()); }
function formatTime(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "";
  if (numeric >= 24) return "24:00";
  const hour = Math.floor(numeric);
  const minute = Math.round((numeric - hour) * 60);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
function formatHours(value) { return `${trimNumber(value)} 小时`; }
function trimNumber(value) { return Number.isInteger(value) ? value : value.toFixed(1); }
function getHourHeight() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hour-height")); }
function escapeHtml(value) { const div = document.createElement("div"); div.textContent = value; return div.innerHTML; }

function plainTextFromDeliveryNote(value) {
  if (typeof RichNotePolicy !== "undefined" && RichNotePolicy.plainTextFromNote) {
    return RichNotePolicy.plainTextFromNote(value);
  }
  return String(value || "").trim();
}

function syncRichNoteEmptyState(editor) {
  if (!editor) return;
  const empty = typeof RichNotePolicy !== "undefined"
    ? RichNotePolicy.isEffectivelyEmpty(editor.innerHTML)
    : !String(editor.textContent || "").trim();
  editor.classList.toggle("is-empty", empty);
}

function setRichNoteEditorValue(editor, value) {
  if (!editor) return;
  const raw = String(value || "");
  if (!raw) {
    editor.innerHTML = "";
  } else if (typeof RichNotePolicy !== "undefined" && RichNotePolicy.containsMarkup(raw)) {
    editor.innerHTML = RichNotePolicy.sanitizeNoteHtml(raw);
  } else {
    editor.textContent = raw;
  }
  syncRichNoteEmptyState(editor);
}

function getRichNoteEditorValue(editor) {
  if (!editor) return "";
  const html = editor.innerHTML || "";
  if (typeof RichNotePolicy === "undefined") return String(editor.textContent || "").trim();
  return RichNotePolicy.normalizeNoteForStorage(html);
}

function insertHtmlAtRichNoteCursor(editor, html) {
  if (!editor) return;
  editor.focus();
  const selection = window.getSelection();
  if (!selection) return;
  let range = null;
  if (selection.rangeCount) {
    const current = selection.getRangeAt(0);
    if (editor.contains(current.commonAncestorContainer)) range = current;
  }
  if (!range) {
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  range.deleteContents();
  const fragment = range.createContextualFragment(html);
  const last = fragment.lastChild;
  range.insertNode(fragment);
  if (last) {
    range.setStartAfter(last);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  syncRichNoteEmptyState(editor);
}

async function insertCompressedImageIntoRichNote(editor, fileOrBlob) {
  if (!editor || !fileOrBlob) return;
  const currentCount = typeof RichNotePolicy !== "undefined"
    ? RichNotePolicy.countImages(editor.innerHTML)
    : editor.querySelectorAll("img").length;
  const maxImages = RichNotePolicy?.MAX_IMAGES || 8;
  if (currentCount >= maxImages) {
    showToast(`完成情况说明最多插入 ${maxImages} 张图片`);
    return;
  }
  try {
    const dataUrl = await compressImageToDataUrl(fileOrBlob, { maxEdge: 1280, maxBytes: 700 * 1024 });
    if (typeof RichNotePolicy !== "undefined" && !RichNotePolicy.isAllowedDataImageSrc(dataUrl)) {
      throw new Error("图片格式不受支持");
    }
    insertHtmlAtRichNoteCursor(editor, `<img src="${dataUrl}" alt="">`);
  } catch (error) {
    showToast(error?.message || "图片插入失败");
  }
}

function summaryTextFromRichNote(value) {
  if (typeof RichNotePolicy !== "undefined" && RichNotePolicy.summaryTextFromNote) {
    return RichNotePolicy.summaryTextFromNote(value || "");
  }
  return plainTextFromDeliveryNote(value || "");
}

function appendRichProgressNote(existingNote, additionNote, now = new Date()) {
  const rawAdd = String(additionNote || "").trim();
  if (!rawAdd || RichNotePolicy?.isEffectivelyEmpty?.(rawAdd)) {
    return { changed: false, deliveryNote: String(existingNote || "") };
  }
  const hasRich = Boolean(
    RichNotePolicy?.containsMarkup?.(existingNote || "")
    || RichNotePolicy?.containsMarkup?.(rawAdd)
  );
  if (!hasRich && typeof TaskWorkPolicy?.appendProgressUpdateNote === "function") {
    return TaskWorkPolicy.appendProgressUpdateNote({
      deliveryNote: plainTextFromDeliveryNote(existingNote || ""),
      note: rawAdd,
      now,
      maxChars: RichNotePolicy?.MAX_TEXT_CHARS || 8000
    });
  }
  const clock = typeof TaskWorkPolicy?.formatProgressClock === "function"
    ? TaskWorkPolicy.formatProgressClock(now)
    : `${toDateKey(now)} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const prefix = `【${clock}】`;
  if (typeof RichNotePolicy?.appendRichNote === "function") {
    const merged = RichNotePolicy.appendRichNote(existingNote || "", rawAdd, { prefix });
    return { changed: merged.changed, deliveryNote: merged.value };
  }
  const prev = String(existingNote || "").trim();
  return { changed: true, deliveryNote: prev ? `${prev}\n${prefix} ${rawAdd}` : `${prefix} ${rawAdd}` };
}

async function ocrImagesInRichNoteEditor(editor, triggerButton) {
  if (!editor) return;
  if (!window.desktopAPI?.aiOcrImage) {
    showToast("图片转文字需要在桌面版中启用 AI 助手");
    return;
  }
  const html = editor.innerHTML || "";
  const images = typeof RichNotePolicy?.extractInlineImages === "function"
    ? RichNotePolicy.extractInlineImages(html)
    : [];
  if (!images.length) {
    showToast("请先粘贴至少一张截图到编辑框中");
    return;
  }
  const originalLabel = triggerButton?.textContent || "识别图片文字";
  if (triggerButton) {
    triggerButton.disabled = true;
    triggerButton.textContent = `识别中 (0/${images.length})…`;
  }
  try {
    const extracted = [];
    for (let i = 0; i < images.length; i += 1) {
      if (triggerButton) triggerButton.textContent = `识别中 (${i + 1}/${images.length})…`;
      const result = await window.desktopAPI.aiOcrImage({
        dataUrl: images[i],
        today: toDateKey(new Date())
      });
      const text = String(result?.text || "").trim();
      if (text) {
        extracted.push(images.length > 1 ? `【截图 ${i + 1} 文字】\n${text}` : `【截图文字】\n${text}`);
      }
    }
    if (!extracted.length) {
      showToast("未从截图中识别到文字");
      return;
    }
    const blockHtml = `<div><br><blockquote>${escapeHtml(extracted.join("\n\n")).replace(/\r?\n/g, "<br>")}</blockquote></div>`;
    editor.innerHTML = RichNotePolicy.sanitizeNoteHtml(`${editor.innerHTML || ""}${blockHtml}`);
    syncRichNoteEmptyState(editor);
    showToast(`已识别 ${extracted.length} 张截图文字并附在下方`);
  } catch (error) {
    showToast(error?.message || "截图文字识别失败");
  } finally {
    if (triggerButton) {
      triggerButton.disabled = false;
      triggerButton.textContent = originalLabel;
    }
  }
}

function attachRichNoteToolbar(editor) {
  if (!editor || editor.dataset.richToolbar !== "1") return;
  if (editor.previousElementSibling?.classList?.contains("rich-note-toolbar")) return;
  const toolbar = document.createElement("div");
  toolbar.className = "rich-note-toolbar";
  const commands = [
    { label: "B", title: "加粗", cmd: "bold" },
    { label: "• 列表", title: "无序列表", cmd: "insertUnorderedList" },
    { label: "1. 编号", title: "有序列表", cmd: "insertOrderedList" },
    { label: "引用", title: "引用块", cmd: "formatBlock", value: "blockquote" },
    { label: "清格式", title: "清除选中格式", cmd: "removeFormat" }
  ];
  commands.forEach(item => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rich-note-tool-btn";
    btn.textContent = item.label;
    btn.title = item.title;
    btn.addEventListener("mousedown", event => {
      event.preventDefault();
      editor.focus();
      try {
        document.execCommand(item.cmd, false, item.value || null);
      } catch { /* ignore */ }
      syncRichNoteEmptyState(editor);
    });
    toolbar.appendChild(btn);
  });
  const ocrBtn = document.createElement("button");
  ocrBtn.type = "button";
  ocrBtn.className = "rich-note-tool-btn is-ocr";
  ocrBtn.textContent = "识别图片文字";
  ocrBtn.title = "用已配置的 AI 视觉模型把框内截图转为文字附在下方（便于 Excel 导出与搜索）";
  ocrBtn.addEventListener("click", event => {
    event.preventDefault();
    void ocrImagesInRichNoteEditor(editor, ocrBtn);
  });
  toolbar.appendChild(ocrBtn);
  editor.parentNode?.insertBefore(toolbar, editor);
}

function bindRichNoteEditor(editor) {
  if (!editor || editor.dataset.richNoteBound === "1") return;
  editor.dataset.richNoteBound = "1";
  attachRichNoteToolbar(editor);
  syncRichNoteEmptyState(editor);
  editor.addEventListener("input", () => syncRichNoteEmptyState(editor));
  editor.addEventListener("blur", () => {
    if (typeof RichNotePolicy !== "undefined") {
      editor.innerHTML = RichNotePolicy.sanitizeNoteHtml(editor.innerHTML);
    }
    syncRichNoteEmptyState(editor);
  });
  editor.addEventListener("paste", async event => {
    const items = [...(event.clipboardData?.items || [])];
    const imageItems = items.filter(item => item.type?.startsWith("image/"));
    if (imageItems.length) {
      event.preventDefault();
      const text = String(event.clipboardData?.getData("text/plain") || "");
      if (text) insertHtmlAtRichNoteCursor(editor, escapeHtml(text).replace(/\n/g, "<br>"));
      for (const item of imageItems) {
        const file = item.getAsFile();
        if (file) await insertCompressedImageIntoRichNote(editor, file);
      }
      return;
    }
    const pastedHtml = String(event.clipboardData?.getData("text/html") || "");
    if (pastedHtml && typeof RichNotePolicy?.sanitizeNoteHtml === "function") {
      const cleaned = RichNotePolicy.sanitizeNoteHtml(pastedHtml);
      if (cleaned) {
        event.preventDefault();
        insertHtmlAtRichNoteCursor(editor, cleaned);
        return;
      }
    }
    event.preventDefault();
    const text = String(event.clipboardData?.getData("text/plain") || "");
    if (text) insertHtmlAtRichNoteCursor(editor, escapeHtml(text).replace(/\n/g, "<br>"));
  });
  editor.addEventListener("dragover", event => {
    if ([...(event.dataTransfer?.types || [])].includes("Files")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  });
  editor.addEventListener("drop", async event => {
    const files = [...(event.dataTransfer?.files || [])].filter(file => file.type?.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault();
    for (const file of files) await insertCompressedImageIntoRichNote(editor, file);
  });
}
