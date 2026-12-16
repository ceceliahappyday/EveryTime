const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8").replace(/\r\n/g, "\n");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8").replace(/\r\n/g, "\n");

assert.match(app, /function clearLocalPlannerMirror/);
assert.match(app, /function flushPlannerDataToDisk/);
assert.match(app, /function pruneEmptyPlannerDays/);
assert.match(app, /SAVE_DATA_DEBOUNCE_MS/);
assert.match(app, /bindPlannerPersistenceLifecycle/);
assert.doesNotMatch(
  app,
  /localStorage\.setItem\(STORAGE_KEY,\s*JSON\.stringify\(state\.data\)\);\s*\n\s*if \(persistentWritesEnabled && window\.desktopAPI\?\.savePlannerData\)/,
  "desktop saves must not mirror the full planner JSON into localStorage on every mutation"
);
assert.match(
  app,
  /syncTaskStatusesThrottled\(true\);[\s\S]{0,180}todayKey !== lastTickTodayKey/,
  "minute timer must soft-sync statuses instead of always calling full render()"
);
assert.match(app, /AI_CHAT_MAX_MESSAGES/);
assert.match(app, /function trimAiChatMemory/);
assert.match(
  app,
  /Keep a single base64 payload/,
  "AI attachments must not retain both base64 and dataUrl"
);
assert.match(app, /maxTaskDetails = 120/);

assert.doesNotMatch(
  main,
  /^const ExcelJS = require\("exceljs"\);/m,
  "exceljs must not load at main process startup"
);
assert.doesNotMatch(
  main,
  /^const ExcelExportPolicy = require\("\.\/excel-export-policy\.js"\);/m,
  "ExcelExportPolicy must be lazy-required"
);
assert.match(main, /function getExcelExportPolicy/);
assert.match(main, /function getExcelJS/);
assert.match(main, /JSON\.stringify\(data \|\| \{\}\)/);
assert.doesNotMatch(
  main,
  /ipcMain\.handle\("data:save-store"[\s\S]{0,220}JSON\.stringify\(data \|\| \{\}, null, 2\)/,
  "live planner saves should use compact JSON"
);
assert.match(main, /function rotatePlannerBackups/);
assert.match(main, /PLANNER_BACKUP_KEEP/);
assert.match(main, /function stopBottomLayerHelper/);
assert.match(main, /function scheduleSaveWindowState/);
assert.match(
  main,
  /applyLockedDesktopLayer\(enabled\)[\s\S]{0,600}stopBottomLayerHelper\(\)/,
  "unlock must stop the bottom-layer PowerShell helper"
);

console.log("memory usage policy tests passed");
