const assert = require("assert");
const fs = require("fs");
const path = require("path");
const BackupPolicy = require("../backup-policy.js");
const ImportPolicy = require("../import-policy.js");
const TaskCategoryPolicy = require("../task-category-policy.js");

assert.strictEqual(BackupPolicy.BACKUP_FORMAT, "today-planner-backup");
assert.strictEqual(BackupPolicy.BACKUP_VERSION, 2);

const dirtySettings = {
  profileName: "阿茶",
  glass: true,
  pinned: false,
  locked: false,
  startAtLogin: true,
  morningStart: 8.5,
  morningEnd: 12,
  afternoonStart: 13.5,
  afternoonEnd: 18,
  dueRemindersEnabled: true,
  dueReminderLeadDays: [1, 0],
  aiEnabled: true,
  aiProvider: "openai",
  aiModel: "gpt-4.1-mini",
  aiApiKey: "sk-should-not-export",
  aiApiKeyEncrypted: "cipher-text",
  cloudAccessTokenEncrypted: "token"
};
const sanitized = BackupPolicy.sanitizeSettingsForBackup(dirtySettings);
assert.strictEqual(sanitized.profileName, "阿茶");
assert.strictEqual(sanitized.glass, true);
assert.strictEqual(sanitized.morningStart, 8.5);
assert.ok(!Object.prototype.hasOwnProperty.call(sanitized, "aiApiKey"));
assert.ok(!Object.prototype.hasOwnProperty.call(sanitized, "aiApiKeyEncrypted"));
assert.ok(!Object.prototype.hasOwnProperty.call(sanitized, "cloudAccessTokenEncrypted"));

const customCategories = [
  { id: "work", label: "工作", color: "#638576", builtin: true },
  { id: "client-a", label: "客户A", description: "重点客户", color: "#4472C4", builtin: false }
];
const extras = BackupPolicy.buildBackupExtras({
  settings: dirtySettings,
  categories: customCategories
});
assert.strictEqual(extras.settings.profileName, "阿茶");
assert.strictEqual(extras.categories.length, 2);
assert.strictEqual(extras.categories[1].id, "client-a");

const dayData = {
  "2026-12-03": {
    tasks: [{ id: "t1", title: "迁移检查", dueDate: "2026-12-03", status: "planned", category: "client-a" }],
    entries: [],
    note: ""
  }
};
const backupPayload = {
  format: "today-planner-backup",
  version: BackupPolicy.BACKUP_VERSION,
  exportedAt: "2026-12-03T05:00:00.000Z",
  recordCount: 1,
  data: dayData,
  ...extras
};
const parsed = ImportPolicy.parseImportPayload(JSON.stringify(backupPayload));
assert.strictEqual(parsed.ok, true);
assert.deepStrictEqual(parsed.data, dayData);
assert.strictEqual(parsed.settings.profileName, "阿茶");
assert.strictEqual(parsed.categories[1].label, "客户A");
assert.strictEqual(parsed.version, 2);

const legacyBackup = {
  format: "today-planner-backup",
  version: 1,
  data: dayData,
  recordCount: 1
};
const legacyParsed = ImportPolicy.parseImportPayload(legacyBackup);
assert.strictEqual(legacyParsed.ok, true);
assert.strictEqual(legacyParsed.settings, null);
assert.strictEqual(legacyParsed.categories, null);

const memory = {
  store: {},
  getItem(key) { return this.store[key] || null; },
  setItem(key, value) { this.store[key] = String(value); }
};
TaskCategoryPolicy.saveCatalog(customCategories, memory);
const reloaded = TaskCategoryPolicy.loadCatalog(memory);
assert.ok(reloaded.some(item => item.id === "client-a"));

const summary = BackupPolicy.summarizeBackupExtras(extras);
assert.strictEqual(summary.hasExtras, true);
assert.strictEqual(summary.categoryCount, 2);
assert.ok(summary.settingsKeys > 0);

const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8").replace(/\r\n/g, "\n");
assert.ok(app.includes("collectBackupExtras"), "JSON export must collect settings and categories");
assert.ok(app.includes("applyImportedBackupExtras"), "import must restore settings and categories");
assert.ok(app.includes("BackupPolicy.BACKUP_VERSION") || app.includes("backupVersion"), "backup version must bump with extras");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(html.includes('src="backup-policy.js"'), "index must load backup policy");

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
assert.ok((pkg.build?.files || []).includes("backup-policy.js"), "installer must ship backup-policy.js");

const main = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
assert.ok(main.includes("categories: parsed.categories"), "desktop import must return categories to renderer");
assert.ok(main.includes("settings: parsed.settings"), "desktop import must return settings to renderer");

console.log("backup policy tests passed");
