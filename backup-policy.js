(function (root) {
  /**
   * Portable backup extras beyond day-keyed planner records.
   * Goal: a JSON restore on a new PC matches prior data + 使用体验
   * (settings, categories, layout prefs). Secrets use plaintext aiApiKey
   * only inside the user-owned backup file; encrypted blobs never travel.
   */
  const BACKUP_FORMAT = "today-planner-backup";
  const BACKUP_VERSION = 3;

  const SETTINGS_KEYS = [
    "profileName",
    "glass",
    "pinned",
    "locked",
    "compact",
    "startAtLogin",
    "morningStart",
    "morningEnd",
    "afternoonStart",
    "afternoonEnd",
    "workStartHour",
    "workEndHour",
    "workdayHours",
    "dueRemindersEnabled",
    "dueReminderIncludeAttention",
    "dueReminderLeadDays",
    "dueReminderOverdueDaily",
    "aiEnabled",
    "aiProvider",
    "aiModel",
    "aiBaseUrl",
    "aiMoonshotRegion",
    // Plaintext only when intentionally packed for machine transfer.
    "aiApiKey"
  ];

  const SECRET_ENCRYPTED_KEYS = [
    "aiApiKeyEncrypted",
    "cloudAccessTokenEncrypted",
    "cloudRefreshTokenEncrypted",
    "cloudTokenExpiresAt",
    "cloudAccountEmail",
    "cloudAccountName",
    "cloudLastUploadedAt",
    "cloudLastRecordCount"
  ];

  const TASK_FILTERS = new Set([
    "all",
    "unplanned",
    "planned",
    "in_progress",
    "memo",
    "meeting",
    "ended"
  ]);

  function clonePlain(value) {
    if (value == null) return value;
    if (Array.isArray(value)) return value.map(clonePlain);
    if (typeof value === "object") {
      const out = {};
      Object.keys(value).forEach(key => {
        out[key] = clonePlain(value[key]);
      });
      return out;
    }
    return value;
  }

  function sanitizeSettingsForBackup(settings = {}) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
    const out = {};
    SETTINGS_KEYS.forEach(key => {
      if (!Object.prototype.hasOwnProperty.call(settings, key)) return;
      const value = settings[key];
      if (value === undefined || value === null) return;
      if (key === "aiApiKey") {
        const keyText = String(value || "").trim();
        if (!keyText) return;
        out.aiApiKey = keyText;
        return;
      }
      out[key] = clonePlain(value);
    });
    SECRET_ENCRYPTED_KEYS.forEach(key => {
      delete out[key];
    });
    return Object.keys(out).length ? out : null;
  }

  function normalizeCategoriesForBackup(categories) {
    const list = Array.isArray(categories)
      ? categories
      : (categories && Array.isArray(categories.categories) ? categories.categories : null);
    if (!list) return null;
    const normalized = list.map(item => {
      if (!item || typeof item !== "object") return null;
      const id = String(item.id || "").trim();
      if (!id) return null;
      return {
        id,
        label: String(item.label || id).trim().slice(0, 24) || id,
        description: String(item.description || "").trim().slice(0, 80),
        color: String(item.color || "").trim(),
        builtin: Boolean(item.builtin)
      };
    }).filter(Boolean);
    return normalized.length ? normalized : null;
  }

  function normalizeWindowSize(raw) {
    if (!raw || typeof raw !== "object") return null;
    const width = Math.round(Number(raw.width));
    const height = Math.round(Number(raw.height));
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    if (width < 280 || height < 240) return null;
    return {
      width: Math.min(width, 4096),
      height: Math.min(height, 4096)
    };
  }

  function normalizePositiveInt(value, { min = 1, max = 4096 } = {}) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return null;
    if (n < min || n > max) return null;
    return n;
  }

  function normalizePreferencesForBackup(preferences = {}) {
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) return null;
    const out = {};
    const filter = String(preferences.taskFilter || "").trim();
    if (TASK_FILTERS.has(filter)) out.taskFilter = filter;
    if (preferences.scheduleRevealed != null) {
      out.scheduleRevealed = Boolean(preferences.scheduleRevealed);
    }
    if (preferences.ganttView && typeof preferences.ganttView === "object") {
      out.ganttView = clonePlain(preferences.ganttView);
    }
    if (preferences.ganttArrange && typeof preferences.ganttArrange === "object") {
      out.ganttArrange = clonePlain(preferences.ganttArrange);
    }
    const ganttLabelWidth = normalizePositiveInt(preferences.ganttLabelWidth, { min: 120, max: 720 });
    if (ganttLabelWidth != null) out.ganttLabelWidth = ganttLabelWidth;
    const taskPanelWidth = normalizePositiveInt(preferences.taskPanelWidth, { min: 160, max: 640 });
    if (taskPanelWidth != null) out.taskPanelWidth = taskPanelWidth;
    const windowSize = normalizeWindowSize(preferences.window);
    if (windowSize) out.window = windowSize;
    return Object.keys(out).length ? out : null;
  }

  function buildBackupExtras({ settings = null, categories = null, preferences = null } = {}) {
    const extras = {};
    const safeSettings = sanitizeSettingsForBackup(settings);
    const safeCategories = normalizeCategoriesForBackup(categories);
    const safePreferences = normalizePreferencesForBackup(preferences);
    if (safeSettings) extras.settings = safeSettings;
    if (safeCategories) extras.categories = safeCategories;
    if (safePreferences) extras.preferences = safePreferences;
    return extras;
  }

  function extractBackupExtras(payload = {}) {
    if (!payload || typeof payload !== "object") {
      return { settings: null, categories: null, preferences: null };
    }
    return {
      settings: sanitizeSettingsForBackup(payload.settings),
      categories: normalizeCategoriesForBackup(payload.categories),
      preferences: normalizePreferencesForBackup(payload.preferences)
    };
  }

  function mergeBackupExtras(base = {}, overlay = {}) {
    const left = extractBackupExtras(base || {});
    const right = extractBackupExtras(overlay || {});
    return buildBackupExtras({
      settings: { ...(left.settings || {}), ...(right.settings || {}) },
      categories: right.categories || left.categories,
      preferences: { ...(left.preferences || {}), ...(right.preferences || {}) }
    });
  }

  function summarizeBackupExtras(extras = {}) {
    const settingsKeys = extras?.settings ? Object.keys(extras.settings).length : 0;
    const categoryCount = Array.isArray(extras?.categories) ? extras.categories.length : 0;
    const preferenceKeys = extras?.preferences ? Object.keys(extras.preferences).length : 0;
    const hasAiKey = Boolean(extras?.settings?.aiApiKey);
    return {
      settingsKeys,
      categoryCount,
      preferenceKeys,
      hasAiKey,
      hasExtras: settingsKeys > 0 || categoryCount > 0 || preferenceKeys > 0
    };
  }

  const policy = {
    BACKUP_FORMAT,
    BACKUP_VERSION,
    SETTINGS_KEYS,
    TASK_FILTERS,
    sanitizeSettingsForBackup,
    normalizeCategoriesForBackup,
    normalizePreferencesForBackup,
    normalizeWindowSize,
    buildBackupExtras,
    extractBackupExtras,
    mergeBackupExtras,
    summarizeBackupExtras
  };

  root.BackupPolicy = policy;
  if (typeof module !== "undefined" && module.exports) module.exports = policy;
})(typeof window === "undefined" ? globalThis : window);
