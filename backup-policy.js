(function (root) {
  /**
   * Portable backup extras beyond day-keyed planner records:
   * settings (no secrets) + task category catalog.
   * Keep in sync with import/export so PC transfers restore 基本设置与分类.
   */
  const BACKUP_FORMAT = "today-planner-backup";
  const BACKUP_VERSION = 2;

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
    "aiMoonshotRegion"
  ];

  const SECRET_KEYS = [
    "aiApiKey",
    "aiApiKeyEncrypted",
    "cloudAccessTokenEncrypted",
    "cloudRefreshTokenEncrypted",
    "cloudTokenExpiresAt",
    "cloudAccountEmail",
    "cloudAccountName",
    "cloudLastUploadedAt",
    "cloudLastRecordCount"
  ];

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
      if (value === undefined) return;
      out[key] = clonePlain(value);
    });
    SECRET_KEYS.forEach(key => {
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

  function buildBackupExtras({ settings = null, categories = null } = {}) {
    const extras = {};
    const safeSettings = sanitizeSettingsForBackup(settings);
    const safeCategories = normalizeCategoriesForBackup(categories);
    if (safeSettings) extras.settings = safeSettings;
    if (safeCategories) extras.categories = safeCategories;
    return extras;
  }

  function extractBackupExtras(payload = {}) {
    if (!payload || typeof payload !== "object") {
      return { settings: null, categories: null };
    }
    return {
      settings: sanitizeSettingsForBackup(payload.settings),
      categories: normalizeCategoriesForBackup(payload.categories)
    };
  }

  function summarizeBackupExtras(extras = {}) {
    const settingsKeys = extras?.settings ? Object.keys(extras.settings).length : 0;
    const categoryCount = Array.isArray(extras?.categories) ? extras.categories.length : 0;
    return { settingsKeys, categoryCount, hasExtras: settingsKeys > 0 || categoryCount > 0 };
  }

  const policy = {
    BACKUP_FORMAT,
    BACKUP_VERSION,
    SETTINGS_KEYS,
    sanitizeSettingsForBackup,
    normalizeCategoriesForBackup,
    buildBackupExtras,
    extractBackupExtras,
    summarizeBackupExtras
  };

  root.BackupPolicy = policy;
  if (typeof module !== "undefined" && module.exports) module.exports = policy;
})(typeof window === "undefined" ? globalThis : window);
