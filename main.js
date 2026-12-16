const { app, BrowserWindow, ipcMain, dialog, globalShortcut, Tray, Menu, nativeImage, safeStorage, screen, clipboard, Notification } = require("electron");
const path = require("path");
const fs = require("fs");
const { execFileSync, spawn } = require("child_process");
const { autoUpdater } = require("electron-updater");
const StartupPolicy = require("./startup-policy.js");
const ImportPolicy = require("./import-policy.js");
const BackupPolicy = require("./backup-policy.js");
const AiProviderPolicy = require("./ai-provider-policy.js");
const AiTaskDraftPolicy = require("./ai-task-draft-policy.js");
const WindowBoundsPolicy = require("./window-bounds-policy.js");
// exceljs / ExcelExportPolicy are heavy — load only when exporting.
function getExcelExportPolicy() {
  return require("./excel-export-policy.js");
}
function getRichExportPolicy() {
  return require("./rich-export-policy.js");
}
function getExcelJS() {
  return require("exceljs");
}

let mainWindow;
let locked = false;
let glass = false;
let tray;
let bottomLayerHelper = null;
let bottomLayerTimer = null;
let lockedFocusGuardBound = false;
let manualUpdateCheck = false;
let restoredWindowBounds = null;
let saveWindowStateTimer = null;
const PLANNER_BACKUP_KEEP = 12;
const WINDOW_STATE_SAVE_DEBOUNCE_MS = 400;
const dataFileName = "planner-data.json";
const windowStateFileName = "window-state.json";
const settingsFileName = "settings.json";
const appIconPath = path.join(__dirname, "assets", "icons", "app-icon.ico");
const trayIconPath = path.join(__dirname, "assets", "icons", "app-icon.png");
const skipStartupRegistration = process.argv.includes("--skip-startup-registration");
const isDevRuntime = !app.isPackaged;
const STANDARD_WINDOW_WIDTH = 1380;
/** Floor for live resize / focus shell (must stay ≤ renderer FOCUS_SHELL_MIN_WIDTH). */
const MIN_WINDOW_WIDTH = 380;
const STANDARD_WINDOW_HEIGHT = 900;

if (process.platform === "win32") {
  app.setAppUserModelId(isDevRuntime ? "com.local.todayDailyPlanner.dev" : "com.local.todayDailyPlanner");
}

if (isDevRuntime) {
  // Keep the unpackaged preview from colliding with an installed DailyPlanner release.
  app.setPath("userData", path.join(app.getPath("appData"), "today-daily-planner-dev"));
}

const singleInstanceLock = isDevRuntime ? true : app.requestSingleInstanceLock();

if (!singleInstanceLock) {
  app.quit();
} else if (!isDevRuntime) {
  app.on("second-instance", (_event, _commandLine, _workingDirectory) => {
    // User clicked the app again — they likely cannot see the window (other monitor / off-screen).
    showMainWindow({ relocateToCursor: true });
  });
}

function isWindowMaximized() {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) return true;
  if (!restoredWindowBounds) return false;
  const bounds = mainWindow.getBounds();
  const workArea = screen.getDisplayMatching(bounds).workArea;
  return Math.abs(bounds.x - workArea.x) <= 4
    && Math.abs(bounds.y - workArea.y) <= 4
    && Math.abs(bounds.width - workArea.width) <= 8
    && Math.abs(bounds.height - workArea.height) <= 8;
}

function notifyMaximizeChanged(maximized = isWindowMaximized()) {
  if (!mainWindow || mainWindow.isDestroyed()) return maximized;
  mainWindow.webContents.send("window:maximize-changed", !!maximized);
  return !!maximized;
}

function standardWindowBounds(referenceBounds) {
  const fallback = {
    x: 0,
    y: 0,
    width: STANDARD_WINDOW_WIDTH,
    height: STANDARD_WINDOW_HEIGHT
  };
  const bounds = referenceBounds
    || (mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : null)
    || fallback;
  const workArea = screen.getDisplayMatching(bounds).workArea;
  const width = Math.max(380, Math.min(STANDARD_WINDOW_WIDTH, workArea.width));
  const height = Math.max(520, Math.min(STANDARD_WINDOW_HEIGHT, workArea.height));
  return {
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    width,
    height
  };
}

function toggleWindowMaximized() {
  if (!mainWindow || mainWindow.isDestroyed()) return isWindowMaximized();
  if (isWindowMaximized()) {
    restoredWindowBounds = null;
    if (mainWindow.isMaximized()) {
      try { mainWindow.unmaximize(); } catch {}
    }
    mainWindow.setBounds(standardWindowBounds(mainWindow.getBounds()));
    notifyMaximizeChanged(false);
    notifyShellLayoutWidth();
    if (locked) scheduleSendWindowToDesktopLayer();
    return false;
  }
  restoredWindowBounds = { ...mainWindow.getBounds() };
  const workArea = screen.getDisplayMatching(restoredWindowBounds).workArea;
  if (typeof mainWindow.maximize === "function") {
    try { mainWindow.maximize(); } catch {}
  }
  if (!mainWindow.isMaximized()) {
    mainWindow.setBounds({
      x: workArea.x,
      y: workArea.y,
      width: workArea.width,
      height: workArea.height
    });
  }
  notifyMaximizeChanged(true);
  notifyShellLayoutWidth();
  if (locked) scheduleSendWindowToDesktopLayer();
  return true;
}

function notifyShellLayoutWidth() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return;
  const content = typeof mainWindow.getContentBounds === "function"
    ? mainWindow.getContentBounds()
    : mainWindow.getBounds();
  mainWindow.webContents.send("window:shell-width", Math.round(content?.width || 0));
}

function createWindow() {
  const displays = screen.getAllDisplays().map((display) => ({
    ...display,
    primary: display.id === screen.getPrimaryDisplay().id
  }));
  const savedBounds = loadWindowState();
  const safeBounds = WindowBoundsPolicy.sanitizeWindowBounds(
    savedBounds,
    displays,
    {
      minWidth: MIN_WINDOW_WIDTH,
      minHeight: 520,
      defaultWidth: STANDARD_WINDOW_WIDTH,
      defaultHeight: STANDARD_WINDOW_HEIGHT,
      preferredDisplay: screen.getPrimaryDisplay()
    }
  );
  mainWindow = new BrowserWindow({
    width: safeBounds.width,
    height: safeBounds.height,
    x: safeBounds.x,
    y: safeBounds.y,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: 520,
    icon: appIconPath,
    title: isDevRuntime ? `今日日程 · 开发预览 v${app.getVersion()}` : "今日日程",
    show: false,
    transparent: true,
    frame: false,
    skipTaskbar: false,
    backgroundColor: "#00000000",
    autoHideMenuBar: true,
    alwaysOnTop: false,
    resizable: true,
    thickFrame: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile("index.html");
  bindDevReloadShortcuts(mainWindow);
  mainWindow.once("ready-to-show", () => {
    // Open under the cursor so a launch from the primary desktop is never stranded
    // on a secondary monitor the user is not looking at.
    showMainWindow({ relocateToCursor: true });
  });
  mainWindow.on("move", () => scheduleSaveWindowState());
  mainWindow.on("moved", () => scheduleSaveWindowState());
  mainWindow.on("resize", () => {
    scheduleSaveWindowState();
    notifyMaximizeChanged();
    notifyShellLayoutWidth();
  });
  mainWindow.on("resized", () => {
    scheduleSaveWindowState();
    notifyMaximizeChanged();
    notifyShellLayoutWidth();
  });
  mainWindow.on("maximize", () => notifyMaximizeChanged(true));
  mainWindow.on("unmaximize", () => {
    restoredWindowBounds = null;
    notifyMaximizeChanged(false);
  });
  mainWindow.on("close", () => {
    flushSaveWindowState();
  });
}

function bindDevReloadShortcuts(win) {
  if (!isDevRuntime || !win || win.isDestroyed()) return;
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const key = String(input.key || "").toLowerCase();
    const ctrlOrMeta = input.control || input.meta;
    if (key === "f5" || (ctrlOrMeta && key === "r" && !input.alt)) {
      event.preventDefault();
      if (input.shift || key === "f5" && input.control) {
        win.webContents.reloadIgnoringCache();
      } else {
        win.webContents.reload();
      }
    }
  });
}

function ensureWindowBoundsOnScreen() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const displays = screen.getAllDisplays();
  const bounds = mainWindow.getBounds();
  if (WindowBoundsPolicy.isBoundsOnAnyDisplay(bounds, displays)) return;
  mainWindow.setBounds(
    WindowBoundsPolicy.relocateBoundsToDisplay(bounds, screen.getPrimaryDisplay())
  );
}

function readNativeHwnd(win) {
  try {
    const buf = win.getNativeWindowHandle();
    if (!buf || !buf.length) return "";
    if (buf.length >= 8) return buf.readBigUInt64LE(0).toString();
    return String(buf.readUInt32LE(0));
  } catch {
    return "";
  }
}

function ensureBottomLayerHelper() {
  if (process.platform !== "win32") return null;
  if (bottomLayerHelper && !bottomLayerHelper.killed) return bottomLayerHelper;
  try {
    bottomLayerHelper = spawn("powershell.exe", [
      "-NoProfile",
      "-STA",
      "-Command",
      `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class EveryTimeWinZ {
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
}
"@
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $line = $line.Trim()
  if ($line -eq "" -or $line -eq "quit") { if ($line -eq "quit") { break } ; continue }
  try { [void][EveryTimeWinZ]::SetWindowPos([IntPtr]([int64]$line), [IntPtr]1, 0, 0, 0, 0, 0x13) } catch {}
}
`
    ], {
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true
    });
    bottomLayerHelper.on("exit", () => { bottomLayerHelper = null; });
    bottomLayerHelper.on("error", () => { bottomLayerHelper = null; });
  } catch {
    bottomLayerHelper = null;
  }
  return bottomLayerHelper;
}

/** Keep the window under other apps (HWND_BOTTOM) without blocking resize/interaction. */
function sendWindowToDesktopLayer() {
  if (!mainWindow || mainWindow.isDestroyed() || process.platform !== "win32") return;
  const hwnd = readNativeHwnd(mainWindow);
  if (!hwnd) return;
  const helper = ensureBottomLayerHelper();
  if (!helper?.stdin?.writable) return;
  try { helper.stdin.write(`${hwnd}\n`); } catch {}
}

function scheduleSendWindowToDesktopLayer() {
  if (!locked) return;
  clearTimeout(bottomLayerTimer);
  bottomLayerTimer = setTimeout(() => {
    bottomLayerTimer = null;
    sendWindowToDesktopLayer();
  }, 30);
}

function onLockedWindowFocus() {
  if (!locked || !mainWindow || mainWindow.isDestroyed()) return;
  // Allow interaction, but never climb above other windows.
  scheduleSendWindowToDesktopLayer();
}

function applyLockedDesktopLayer(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (enabled) {
    try { mainWindow.setAlwaysOnTop(false); } catch {}
    if (!lockedFocusGuardBound) {
      mainWindow.on("focus", onLockedWindowFocus);
      mainWindow.on("show", onLockedWindowFocus);
      lockedFocusGuardBound = true;
    }
    scheduleSendWindowToDesktopLayer();
    return;
  }
  if (lockedFocusGuardBound) {
    mainWindow.removeListener("focus", onLockedWindowFocus);
    mainWindow.removeListener("show", onLockedWindowFocus);
    lockedFocusGuardBound = false;
  }
  stopBottomLayerHelper();
  const settings = loadSettings();
  try {
    mainWindow.setAlwaysOnTop(!!settings.pinned, settings.pinned ? "floating" : "normal");
  } catch {}
}

function stopBottomLayerHelper() {
  clearTimeout(bottomLayerTimer);
  bottomLayerTimer = null;
  if (!bottomLayerHelper) return;
  try { bottomLayerHelper.stdin?.write("quit\n"); } catch {}
  try { bottomLayerHelper.kill?.(); } catch {}
  bottomLayerHelper = null;
}

function showMainWindow({ relocateToCursor = false } = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (relocateToCursor) {
    const point = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(point);
    mainWindow.setBounds(WindowBoundsPolicy.relocateBoundsToDisplay(mainWindow.getBounds(), display));
  } else {
    ensureWindowBoundsOnScreen();
  }
  mainWindow.show();
  if (locked) {
    applyLockedDesktopLayer(true);
    return;
  }
  mainWindow.focus();
  if (typeof mainWindow.moveTop === "function") {
    try { mainWindow.moveTop(); } catch {}
  }
}

if (singleInstanceLock) app.whenReady().then(() => {
  const settings = loadSettings();
  glass = !!settings.glass;
  locked = !!settings.locked;
  if (!skipStartupRegistration) configureLoginItem(settings.startAtLogin);
  ipcMain.handle("window:get-pinned", () => mainWindow.isAlwaysOnTop());
  ipcMain.handle("window:toggle-pinned", () => {
    const next = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(next, next ? "floating" : "normal");
    return next;
  });
  ipcMain.handle("window:get-locked", () => locked);
  ipcMain.handle("window:toggle-locked", () => setLocked(!locked));
  ipcMain.handle("window:get-glass", () => glass);
  ipcMain.handle("window:toggle-glass", () => setGlass(!glass));
  ipcMain.handle("app:get-settings", () => {
    const settings = loadSettings();
    // Checkbox follows saved intent; registry may lag or be cleared by Windows.
    return {
      ...publicSettings(),
      glass,
      locked,
      pinned: mainWindow?.isAlwaysOnTop() || false,
      compact: !!settings.compact,
      startAtLogin: !!settings.startAtLogin,
      startAtLoginApplied: isStartupRegistered()
    };
  });
  ipcMain.handle("app:save-settings", (_event, nextSettings) => {
    const incoming = { ...(nextSettings || {}) };
    if (Object.prototype.hasOwnProperty.call(incoming, "aiApiKey")) {
      const key = String(incoming.aiApiKey || "").trim();
      delete incoming.aiApiKey;
      incoming.aiApiKeyEncrypted = key ? encryptAiKey(key) : null;
      if (key) {
        const preferredProvider = String(incoming.aiProvider || loadSettings().aiProvider || "").trim();
        const resolved = AiProviderPolicy.resolveProvider({
          apiKey: key,
          providerId: preferredProvider
        });
        incoming.aiProvider = preferredProvider || resolved.id;
        if (!String(incoming.aiModel || "").trim() && !String(loadSettings().aiModel || "").trim()) {
          incoming.aiModel = resolved.defaultModel;
        }
      }
    }
    const saved = saveSettings(incoming);
    return {
      ...publicSettings(),
      pinned: mainWindow?.isAlwaysOnTop() || false,
      startAtLogin: !!saved.startAtLogin,
      startAtLoginApplied: !!saved.startAtLoginApplied
    };
  });
  ipcMain.handle("ai:ask", async (_event, payload) => askAi(payload || {}));
  ipcMain.handle("ai:extract-task", async (_event, payload) => extractAiTask(payload || {}));
  ipcMain.handle("ai:ocr-image", async (_event, payload) => ocrAiImage(payload || {}));
  ipcMain.handle("ai:detect-provider", (_event, payload) => detectAiProvider(payload || {}));
  ipcMain.handle("ai:list-models", async (_event, payload) => listAiModels(payload || {}));
  ipcMain.handle("ai:list-providers", () => Object.values(AiProviderPolicy.PROVIDERS).map(item => ({
    id: item.id,
    name: item.name,
    baseUrl: item.baseUrl
  })));
  ipcMain.handle("menu:popup", async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const items = Array.isArray(payload) ? payload : (payload?.items || []);
    const x = Number(payload?.x);
    const y = Number(payload?.y);
    return await new Promise(resolve => {
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        resolve(value == null ? null : value);
      };
      const mapItems = (list = []) => list.map(item => {
        if (!item || item.type === "separator") return { type: "separator" };
        if (Array.isArray(item.submenu)) {
          return {
            label: String(item.label || ""),
            enabled: item.enabled !== false,
            submenu: mapItems(item.submenu)
          };
        }
        return {
          label: String(item.label || ""),
          enabled: item.enabled !== false,
          click: () => finish(item.id || null)
        };
      });
      try {
        if (win && !win.isDestroyed()) {
          try { win.focus(); } catch { /* focus best-effort */ }
        }
        const menu = Menu.buildFromTemplate(mapItems(items));
        const options = {
          window: win && !win.isDestroyed() ? win : undefined,
          callback: () => finish(null)
        };
        // x/y must be screen coordinates. Omit them to use the current cursor position.
        if (Number.isFinite(x) && Number.isFinite(y) && x > -100000 && y > -100000) {
          options.x = Math.round(x);
          options.y = Math.round(y);
        }
        menu.popup(options);
      } catch {
        finish(null);
      }
    });
  });
  ipcMain.handle("clipboard:write-text", (_event, text) => {
    clipboard.writeText(String(text ?? ""));
    return true;
  });
  ipcMain.handle("app:get-version", () => app.getVersion());
  ipcMain.handle("app:notify", (_event, payload = {}) => {
    if (!Notification.isSupported()) return false;
    const title = String(payload.title || "今日日程").trim() || "今日日程";
    const body = String(payload.body || "").trim();
    if (!body) return false;
    const notice = new Notification({ title, body });
    notice.on("click", () => {
      showMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("app:notify-clicked", {
          kind: String(payload.kind || "")
        });
      }
    });
    notice.show();
    return true;
  });
  ipcMain.handle("app:check-for-updates", () => {
    checkForUpdates(true);
    return { ok: true, packaged: app.isPackaged, version: app.getVersion() };
  });
  ipcMain.handle("app:get-paths", () => ({
    dataFile: plannerDataPath(),
    exportDir: defaultExportDir(),
    installSuggestion: "D:\\今日日程APP"
  }));
  ipcMain.handle("window:minimize", () => mainWindow.minimize());
  ipcMain.handle("window:is-maximized", () => isWindowMaximized());
  ipcMain.handle("window:toggle-maximize", () => toggleWindowMaximized());
  ipcMain.handle("app:quit", () => {
    app.isQuitting = true;
    app.quit();
  });
  ipcMain.handle("data:load-store", () => {
    const file = plannerDataPath();
    if (!fs.existsSync(file)) return null;
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return null;
    }
  });
  ipcMain.handle("data:save-store", (_event, data) => {
    const file = plannerDataPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // Compact JSON: smaller peak strings + less Chromium/IPC pressure than pretty-print.
    const content = JSON.stringify(data || {});
    if (fs.existsSync(file)) {
      const previous = fs.readFileSync(file, "utf8");
      if (previous === content) return true;
      writePlannerBackup(previous);
    }
    fs.writeFileSync(file, content, "utf8");
    writePlannerBackup(content, true);
    return true;
  });
  ipcMain.on("window:resize-by", (_event, width, height) => {
    if (!mainWindow) return;
    const bounds = mainWindow.getBounds();
    mainWindow.setBounds({
      x: bounds.x,
      y: bounds.y,
      width: Math.max(MIN_WINDOW_WIDTH, Math.round(width)),
      height: Math.max(520, Math.round(height))
    });
    if (locked) scheduleSendWindowToDesktopLayer();
  });
  ipcMain.on("window:set-bounds", (_event, next = {}) => {
    if (!mainWindow) return;
    const bounds = mainWindow.getBounds();
    const width = Math.max(MIN_WINDOW_WIDTH, Math.round(next.width ?? bounds.width));
    const height = Math.max(520, Math.round(next.height ?? bounds.height));
    mainWindow.setBounds({
      x: Math.round(next.x ?? bounds.x),
      y: Math.round(next.y ?? bounds.y),
      width,
      height
    });
    if (!isWindowMaximized()) restoredWindowBounds = null;
    notifyMaximizeChanged();
    notifyShellLayoutWidth();
    if (locked) scheduleSendWindowToDesktopLayer();
  });
  ipcMain.handle("data:export", async (_event, filename, format, data) => {
    try {
      const exportDir = defaultExportDir();
      try { fs.mkdirSync(exportDir, { recursive: true }); } catch {}
      const wantsExcel = format === "xlsx";
      const wantsHtml = format === "html";
      const filters = wantsExcel
        ? [{ name: "Excel 工作簿", extensions: ["xlsx"] }]
        : (wantsHtml
          ? [{ name: "富文本网页报告", extensions: ["html"] }]
          : [{ name: "JSON 数据文件", extensions: ["json"] }]);
      const result = await dialog.showSaveDialog(mainWindow, {
        title: "导出全部日程数据",
        defaultPath: path.join(exportDir, filename),
        filters
      });
      if (result.canceled || !result.filePath) return { ok: false, canceled: true };
      if (!wantsExcel && !wantsHtml) {
        // Enrich JSON backups with machine-bound pieces the renderer cannot read:
        // decrypted AI key (re-encrypted on import) + current window size.
        const settings = loadSettings();
        const aiApiKey = decryptAiKey(settings);
        const bounds = (!mainWindow || mainWindow.isMinimized())
          ? loadWindowState()
          : mainWindow.getBounds();
        const overlay = BackupPolicy.buildBackupExtras({
          settings: aiApiKey ? { aiApiKey } : null,
          preferences: bounds
            ? { window: { width: bounds.width, height: bounds.height } }
            : null
        });
        const payload = {
          ...data,
          ...BackupPolicy.mergeBackupExtras(data, overlay),
          version: Math.max(
            Number(data?.version) || 1,
            BackupPolicy.BACKUP_VERSION
          )
        };
        fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), "utf8");
        return { ok: true, filePath: result.filePath };
      }
      let payload = data;
      const hasExplicitPeriod = Boolean(data?.period?.start || data?.period?.end);
      const hasRows = Array.isArray(payload?.tasks) && payload.tasks.length
        || Array.isArray(payload?.schedules) && payload.schedules.length
        || Array.isArray(payload?.notes) && payload.notes.length;
      const ExcelExportPolicy = getExcelExportPolicy();
      const RichExportPolicy = getRichExportPolicy();
      if (!hasRows && !hasExplicitPeriod) {
        const store = (() => {
          const file = plannerDataPath();
          if (!fs.existsSync(file)) return {};
          try { return JSON.parse(fs.readFileSync(file, "utf8")) || {}; }
          catch { return {}; }
        })();
        payload = ExcelExportPolicy.buildExportDataFromStore(store);
      }
      if (!hasRows && hasExplicitPeriod) {
        return { ok: false, error: "所选期间内没有可导出的任务或日程记录" };
      }
      if (wantsHtml) {
        const target = RichExportPolicy.ensureHtmlPath(result.filePath);
        const html = RichExportPolicy.buildRichHtmlReport({
          ...payload,
          exportedAt: data?.exportedAt || new Date().toISOString()
        });
        fs.writeFileSync(target, html, "utf8");
        return {
          ok: true,
          filePath: target,
          taskCount: (payload.tasks || []).length,
          scheduleCount: (payload.schedules || []).length
        };
      }
      const target = ExcelExportPolicy.ensureXlsxPath(result.filePath);
      const written = await ExcelExportPolicy.writeExcelFile(target, payload);
      fs.writeFileSync(written.target, written.buffer);
      return {
        ok: true,
        filePath: written.target,
        taskCount: written.taskCount,
        scheduleCount: written.scheduleCount
      };
    } catch (error) {
      return { ok: false, error: String(error?.message || error || "导出失败") };
    }
  });
  ipcMain.handle("data:import", async () => {
    const exportDir = defaultExportDir();
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "导入日程备份",
      defaultPath: exportDir,
      filters: [{ name: "JSON 备份文件", extensions: ["json"] }],
      properties: ["openFile"]
    });
    if (result.canceled || !result.filePaths?.[0]) return { ok: false, canceled: true };
    let raw;
    try {
      raw = fs.readFileSync(result.filePaths[0], "utf8");
    } catch {
      return { ok: false, error: "无法读取所选文件" };
    }
    const parsed = ImportPolicy.parseImportPayload(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error || "备份文件无效" };
    const file = plannerDataPath();
    if (fs.existsSync(file)) {
      writePlannerBackup(fs.readFileSync(file, "utf8"));
    }
    const content = JSON.stringify(parsed.data || {});
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, "utf8");
    writePlannerBackup(content, true);
    // Settings / categories / preferences ride along for the renderer to apply.
    // Plaintext AI keys from the backup are re-encrypted via saveSettings on import.
    return {
      ok: true,
      data: parsed.data,
      recordCount: parsed.recordCount,
      source: parsed.source,
      exportedAt: parsed.exportedAt || "",
      settings: parsed.settings || null,
      categories: parsed.categories || null,
      preferences: parsed.preferences || null,
      version: parsed.version || 1,
      filePath: result.filePaths[0]
    };
  });
  ipcMain.handle("data:export-tables", async (_event, filename, tables) => {
    const exportDir = defaultExportDir();
    try { fs.mkdirSync(exportDir, { recursive: true }); } catch {}
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "导出 AI 表格",
      defaultPath: path.join(exportDir, filename || `AI表格-${new Date().toISOString().slice(0, 10)}.xlsx`),
      filters: [{ name: "Excel 工作簿", extensions: ["xlsx"] }]
    });
    if (result.canceled || !result.filePath) return false;
    await buildTablesExcel(result.filePath, tables);
    return true;
  });
  createWindow();
  if (settings.pinned && !locked) mainWindow.setAlwaysOnTop(true, "floating");
  if (locked) {
    mainWindow.webContents.once("did-finish-load", () => {
      applyLockedDesktopLayer(true);
      mainWindow.webContents.send("window:lock-changed", locked);
    });
  }
  createTray();
  configureAutoUpdater();
  mainWindow.webContents.once("did-finish-load", () => setTimeout(() => checkForUpdates(false), 1800));
  globalShortcut.register("CommandOrControl+Shift+Space", () => setLocked(!locked));
  screen.on("display-removed", () => ensureWindowBoundsOnScreen());
  screen.on("display-metrics-changed", () => ensureWindowBoundsOnScreen());
  app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && createWindow());
  app.on("will-quit", () => {
    flushSaveWindowState();
    stopBottomLayerHelper();
  });
});

function setLocked(next) {
  locked = next;
  persistPartialSettings({ locked });
  if (mainWindow && !mainWindow.isDestroyed()) {
    applyLockedDesktopLayer(locked);
    mainWindow.webContents.send("window:lock-changed", locked);
  }
  showMainWindow();
  return locked;
}

function setGlass(next) {
  glass = next;
  persistPartialSettings({ glass });
  mainWindow.webContents.send("window:glass-changed", glass);
  return glass;
}

function plannerDataPath() {
  return path.join(app.getPath("userData"), dataFileName);
}

function windowStatePath() {
  return path.join(app.getPath("userData"), windowStateFileName);
}

function settingsPath() {
  return path.join(app.getPath("userData"), settingsFileName);
}

const startupRunKey = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const startupApprovedRunKey = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run";

function getLoginItemState() {
  if (process.platform === "win32") {
    return app.getLoginItemSettings({ name: StartupPolicy.canonicalName });
  }
  return app.getLoginItemSettings();
}

function isStartupRegistered() {
  if (process.platform !== "win32") return getLoginItemState().openAtLogin;
  const cmd = queryRunValue(StartupPolicy.canonicalName);
  return StartupPolicy.isOwnedCommand(cmd, app.getPath("exe"));
}

function escapeRegFileString(value) {
  return String(value || "").replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
}

function importUtf16RegFile(content) {
  const tempPath = path.join(app.getPath("temp"), `dailyplanner-startup-${Date.now()}-${Math.random().toString(16).slice(2)}.reg`);
  try {
    // UTF-16 LE + BOM keeps non-ASCII exe names like 今日日程.exe intact.
    fs.writeFileSync(tempPath, `\ufeff${content}`, { encoding: "utf16le" });
    execFileSync("reg.exe", ["import", tempPath], { windowsHide: true, stdio: "ignore" });
    return true;
  } catch {
    return false;
  } finally {
    try { fs.unlinkSync(tempPath); } catch { /* ignore temp cleanup */ }
  }
}

function runUnicodePowerShellFile(scriptBody) {
  const tempPath = path.join(app.getPath("temp"), `dailyplanner-startup-${Date.now()}-${Math.random().toString(16).slice(2)}.ps1`);
  try {
    fs.writeFileSync(tempPath, `\ufeff${scriptBody}\r\n`, { encoding: "utf8" });
    return execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", tempPath],
      { encoding: "utf8", windowsHide: true }
    );
  } finally {
    try { fs.unlinkSync(tempPath); } catch { /* ignore temp cleanup */ }
  }
}

function ensureStartupApproved(name) {
  if (process.platform !== "win32") return false;
  try {
    const escapedName = String(name || "").replace(/'/g, "''");
    runUnicodePowerShellFile(
      `$path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run';`
      + `New-Item -Path $path -Force | Out-Null;`
      + `$bytes = [byte[]](0x02,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00);`
      + `New-ItemProperty -Path $path -Name '${escapedName}' -PropertyType Binary -Value $bytes -Force | Out-Null`
    );
    return true;
  } catch {
    const content = [
      "Windows Registry Editor Version 5.00",
      "",
      "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run]",
      `"${escapeRegFileString(name)}"=hex:02,00,00,00,00,00,00,00,00,00,00,00`,
      ""
    ].join("\r\n");
    return importUtf16RegFile(content);
  }
}

function ensureRunKeyRegistration(name, exePath) {
  if (process.platform !== "win32") return false;
  const value = typeof StartupPolicy.quoteCommand === "function"
    ? StartupPolicy.quoteCommand(exePath)
    : `"${String(exePath || "").replace(/"/g, "")}"`;
  if (!value) return false;
  try {
    const escapedName = String(name || "").replace(/'/g, "''");
    const escapedValue = String(value).replace(/'/g, "''");
    runUnicodePowerShellFile(
      `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' `
      + `-Name '${escapedName}' -Value '${escapedValue}' -Type String -Force`
    );
    return queryRunValue(name) === value;
  } catch {
    const content = [
      "Windows Registry Editor Version 5.00",
      "",
      "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run]",
      `"${escapeRegFileString(name)}"="${escapeRegFileString(value)}"`,
      ""
    ].join("\r\n");
    return importUtf16RegFile(content);
  }
}

/** Dev preview must not create/destroy the installed app's DailyPlanner Run key. */
function canManageStartupRegistration() {
  return process.platform === "win32" && !isDevRuntime;
}

function registeredStartupBelongsToThisExe(exePath = app.getPath("exe")) {
  const command = queryRunValue(StartupPolicy.canonicalName);
  if (!command) return false;
  const registered = String(StartupPolicy.commandExecutablePath(command) || "").replaceAll("/", "\\").toLowerCase();
  const current = String(exePath || "").replaceAll("/", "\\").toLowerCase();
  return Boolean(registered && current && registered === current);
}

function registryKeyToPsPath(key) {
  return String(key || "")
    .replace(/^HKCU\\/i, "HKCU:\\")
    .replace(/^HKLM\\/i, "HKLM:\\");
}

function queryRunValue(name) {
  if (process.platform !== "win32") return "";
  const outPath = path.join(app.getPath("temp"), `dailyplanner-run-${Date.now()}-${Math.random().toString(16).slice(2)}.txt`);
  try {
    const escapedName = String(name || "").replace(/'/g, "''");
    const escapedOut = outPath.replace(/'/g, "''");
    // Write to a UTF-8 file instead of stdout — console code pages mangle 今日日程.exe.
    runUnicodePowerShellFile(
      `$value = Get-ItemPropertyValue -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name '${escapedName}';`
      + `[System.IO.File]::WriteAllText('${escapedOut}', [string]$value, (New-Object System.Text.UTF8Encoding $false))`
    );
    return String(fs.readFileSync(outPath, "utf8") || "").trim();
  } catch {
    return "";
  } finally {
    try { fs.unlinkSync(outPath); } catch { /* ignore temp cleanup */ }
  }
}

function deleteRegistryValue(key, name) {
  if (process.platform !== "win32") return false;
  try {
    const psPath = registryKeyToPsPath(key).replace(/'/g, "''");
    const escapedName = String(name || "").replace(/'/g, "''");
    runUnicodePowerShellFile(
      `Remove-ItemProperty -Path '${psPath}' -Name '${escapedName}' -ErrorAction Stop`
    );
    return true;
  } catch {
    try {
      execFileSync("reg.exe", ["delete", key, "/v", name, "/f"], { stdio: "ignore", windowsHide: true });
      return true;
    } catch {
      return false;
    }
  }
}

function cleanupKnownStartupEntries({ keepCanonical = false } = {}) {
  if (process.platform !== "win32") return;
  StartupPolicy.aliases.filter(name => name !== StartupPolicy.canonicalName).forEach(name => {
    try {
      app.setLoginItemSettings({ openAtLogin: false, name, path: app.getPath("exe") });
    } catch { /* best-effort cleanup; registry verification below is authoritative */ }
  });
  const entries = StartupPolicy.aliases.map(name => ({ name, command: queryRunValue(name) }));
  StartupPolicy.cleanupPlan(entries, app.getPath("exe")).forEach(entry => {
    if (keepCanonical && entry.name === StartupPolicy.canonicalName) return;
    deleteRegistryValue(startupRunKey, entry.name);
    deleteRegistryValue(startupApprovedRunKey, entry.name);
  });
}

function configureLoginItem(openAtLogin) {
  const enable = !!openAtLogin;
  const exePath = app.getPath("exe");
  if (!canManageStartupRegistration()) {
    // Unpackaged preview shares the same Run value name as the install.
    // Leaving it alone keeps the installed 今日日程.exe autostart intact.
    return isStartupRegistered();
  }
  cleanupKnownStartupEntries({ keepCanonical: enable });
  try {
    app.setLoginItemSettings({
      openAtLogin: enable,
      name: StartupPolicy.canonicalName,
      path: exePath,
      args: []
    });
  } catch { /* registry fallback below is authoritative on Windows */ }
  if (enable) {
    // Always force a quoted HKCU Run value. Electron may omit quotes for
    // "Program Files" paths, which then fail both ownership checks and startup.
    ensureRunKeyRegistration(StartupPolicy.canonicalName, exePath);
    ensureStartupApproved(StartupPolicy.canonicalName);
    if (!isStartupRegistered()) {
      ensureRunKeyRegistration(StartupPolicy.canonicalName, exePath);
      ensureStartupApproved(StartupPolicy.canonicalName);
    }
  } else if (registeredStartupBelongsToThisExe(exePath) || !queryRunValue(StartupPolicy.canonicalName)) {
    // Only remove our own install path — never wipe another build's entry.
    deleteRegistryValue(startupRunKey, StartupPolicy.canonicalName);
    deleteRegistryValue(startupApprovedRunKey, StartupPolicy.canonicalName);
  }
  return isStartupRegistered();
}

function defaultExportDir() {
  return fs.existsSync("D:\\") ? "D:\\今日日程APP\\导出" : path.join(app.getPath("documents"), "今日日程APP", "导出");
}

function loadInstalledSettingsHint() {
  try {
    const installedFile = path.join(app.getPath("appData"), "today-daily-planner", settingsFileName);
    if (!fs.existsSync(installedFile)) return {};
    return JSON.parse(fs.readFileSync(installedFile, "utf8")) || {};
  } catch {
    return {};
  }
}

function loadSettings() {
  const file = settingsPath();
  const installedHint = isDevRuntime ? loadInstalledSettingsHint() : {};
  const ScheduleHoursPolicy = require("./schedule-hours-policy.js");
  const defaultHours = ScheduleHoursPolicy.normalizeWorkSegments({});
  const defaults = {
    glass: installedHint.glass !== undefined ? !!installedHint.glass : false,
    pinned: false,
    locked: false,
    compact: false,
    profileName: "",
    startAtLogin: false,
    morningStart: defaultHours.morningStart,
    morningEnd: defaultHours.morningEnd,
    afternoonStart: defaultHours.afternoonStart,
    afternoonEnd: defaultHours.afternoonEnd,
    workStartHour: defaultHours.workStartHour,
    workEndHour: defaultHours.workEndHour,
    workdayHours: defaultHours.workdayHours,
    aiEnabled: false,
    aiModel: "gpt-4.1-mini",
    aiProvider: "openai",
    aiMoonshotRegion: "auto",
    aiBaseUrl: ""
  };
  if (!fs.existsSync(file)) return defaults;
  try {
    const loaded = JSON.parse(fs.readFileSync(file, "utf8")) || {};
    const merged = { ...defaults, ...loaded };
    const hasSplit =
      loaded.morningStart != null ||
      loaded.morningEnd != null ||
      loaded.afternoonStart != null ||
      loaded.afternoonEnd != null;
    const hours = ScheduleHoursPolicy.normalizeWorkSegments(
      hasSplit
        ? {
          morningStart: merged.morningStart,
          morningEnd: merged.morningEnd,
          afternoonStart: merged.afternoonStart,
          afternoonEnd: merged.afternoonEnd
        }
        : {
          workStartHour: merged.workStartHour,
          workEndHour: merged.workEndHour
        }
    );
    if (merged.aiBaseUrl) {
      merged.aiBaseUrl = AiProviderPolicy.normalizeCustomBaseUrl(merged.aiBaseUrl);
    }
    return {
      ...merged,
      morningStart: hours.morningStart,
      morningEnd: hours.morningEnd,
      afternoonStart: hours.afternoonStart,
      afternoonEnd: hours.afternoonEnd,
      workStartHour: hours.workStartHour,
      workEndHour: hours.workEndHour,
      workdayHours: hours.workdayHours
    };
  } catch {
    return defaults;
  }
}

function encryptAiKey(value) {
  if (!value) return null;
  return safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(value).toString("base64") : value;
}

function decryptAiKey(settings) {
  if (!settings?.aiApiKeyEncrypted) return "";
  try {
    return safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(Buffer.from(settings.aiApiKeyEncrypted, "base64"))
      : settings.aiApiKeyEncrypted;
  } catch { return ""; }
}

function publicSettings() {
  const settings = loadSettings();
  const {
    aiApiKeyEncrypted,
    cloudAccessTokenEncrypted,
    cloudRefreshTokenEncrypted,
    cloudTokenExpiresAt,
    cloudAccountEmail,
    cloudAccountName,
    cloudLastUploadedAt,
    cloudLastRecordCount,
    ...safeSettings
  } = settings;
  return { ...safeSettings, aiConfigured: Boolean(aiApiKeyEncrypted) };
}

function extractResponseText(payload) {
  if (typeof payload?.output_text === "string") return payload.output_text.trim();
  return (payload?.output || []).flatMap(item => item.content || [])
    .map(item => item.text || item.value || "").filter(Boolean).join("\n").trim();
}

function providerErrorMessage(body = {}, status = 0, provider = {}, settings = {}, { requestUrl = "" } = {}) {
  const message = body?.error?.message_zh || body?.error?.message || body?.message || `AI 请求失败（${status}）`;
  const baseUrl = String(settings?.aiBaseUrl || "").toLowerCase();
  const tokenhubLike = /^tokenhub/.test(provider?.id || "") || /tokenhub/.test(baseUrl);
  const urlHint = requestUrl ? ` 实际请求：${requestUrl}` : "";
  if (tokenhubLike && status === 404) {
    if (/\/chat\/completions\/chat\/completions/i.test(requestUrl)) {
      return `TokenHub 接口地址被重复拼接，请在设置里只填 Base URL（如 https://tokenhub.tencentmaas.com/v1），保存后重试。${urlHint}`;
    }
    return `TokenHub 返回 404：${message}。请确认模型 ID 已在 TokenHub 控制台开通（与 Workbuddy 完全一致）；接口填 https://tokenhub.tencentmaas.com/v1 。${urlHint}`;
  }
  if (status === 404 && requestUrl) {
    return `${message}${urlHint}`;
  }
  if (tokenhubLike && /maas component|invalid.*request|malformed json|请求不合法/i.test(message)) {
    return `TokenHub 拒绝了请求格式：${message}。请确认供应商为 TokenHub（广州）、模型 ID 与控制台一致（识图常用 kimi-k3.1-pro 或 kimi-k2.6）；121+ 会按 TokenHub 文档发送 reasoning_effort / 视觉字段。${urlHint}`;
  }
  if (provider?.id === "moonshot" && (status === 401 || /invalid authentication/i.test(message))) {
    const customBase = String(settings?.aiBaseUrl || "").trim();
    if (customBase) {
      return `Kimi/Moonshot 鉴权失败：请核对「API 接口地址」与 Key 来源一致（国内 Key 常用 https://api.moonshot.cn/v1，国际 Key 常用 https://api.moonshot.ai/v1），保存设置后重试。模型请手填 kimi-k3.1-pro 等支持识图的 ID。`;
    }
    return "Moonshot 鉴权失败：请确认 API Key 有效、供应商选对，并在「API 接口地址」填写与 Key 匹配的 Base URL（国内常用 https://api.moonshot.cn/v1，国际常用 https://api.moonshot.ai/v1），保存后点「测试连接」。识图请用手填 kimi-k3.1-pro 等视觉模型 ID。";
  }
  return message;
}

function aiSettingsForRequest(payload = {}, baseSettings = loadSettings()) {
  const settings = { ...baseSettings };
  if (payload.providerId) settings.aiProvider = String(payload.providerId).trim();
  if (Object.prototype.hasOwnProperty.call(payload, "aiBaseUrl")) {
    settings.aiBaseUrl = AiProviderPolicy.normalizeCustomBaseUrl(payload.aiBaseUrl);
  }
  return settings;
}

function aiEffectiveBase(provider, settings = {}) {
  return AiProviderPolicy.resolveEffectiveBaseUrl(provider, {
    customBaseUrl: settings.aiBaseUrl,
    moonshotRegion: settings.aiMoonshotRegion
  });
}

function resolveAiProviderForSettings(apiKey, settings = {}) {
  const inferredId = AiProviderPolicy.inferProviderIdFromBaseUrl(settings.aiBaseUrl || "");
  const preferred = String(settings.aiProvider || "").trim();
  let providerId = preferred;
  if (inferredId && /^tokenhub/.test(inferredId)) {
    providerId = inferredId;
  } else if (inferredId && preferred === "openai_custom") {
    providerId = inferredId;
  }
  return AiProviderPolicy.resolveProvider({ apiKey, providerId });
}

function isTokenHubMaasFormatError(status, body = {}) {
  const message = String(body?.error?.message_zh || body?.error?.message || body?.message || "");
  return (status === 400 || status === 422)
    && /maas component|invalid.*request|malformed json|请求不合法/i.test(message);
}

function isTokenHubLike(provider, settings = {}) {
  const baseUrl = String(settings?.aiBaseUrl || "").toLowerCase();
  return /^tokenhub/.test(provider?.id || "") || /tokenhub/.test(baseUrl);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("AI 请求超时，请稍后重试或更换更快的模型。");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchProviderJson(request, provider, { method = "POST", body, settings = loadSettings(), timeoutMs = 60000 } = {}) {
  const customBase = AiProviderPolicy.normalizeCustomBaseUrl(settings?.aiBaseUrl || "");
  const requestInit = {
    method,
    headers: request.headers,
    body: body !== undefined ? body : (method === "GET" ? undefined : JSON.stringify(request.body))
  };
  if (customBase) {
    const response = await fetchWithTimeout(request.url, requestInit, timeoutMs);
    const parsed = await response.json().catch(() => ({}));
    return { response, body: parsed };
  }
  const bases = typeof AiProviderPolicy.providerBaseUrls === "function"
    ? AiProviderPolicy.providerBaseUrls(provider, {
      moonshotRegion: settings?.aiMoonshotRegion,
      customBaseUrl: settings?.aiBaseUrl
    })
    : [provider.baseUrl];
  const templateBase = String(provider.baseUrl || "").replace(/\/+$/, "");
  const primaryBase = bases[0] || templateBase;
  let lastResponse = null;
  let lastBody = {};
  for (let index = 0; index < bases.length; index += 1) {
    const targetBase = bases[index] || primaryBase;
    const url = AiProviderPolicy.swapRequestBaseUrl(request.url, templateBase, targetBase);
    const response = await fetchWithTimeout(url, requestInit, timeoutMs);
    const parsed = await response.json().catch(() => ({}));
    lastResponse = response;
    lastBody = parsed;
    if (response.ok) return { response, body: parsed };
    const authLike = response.status === 401
      || /invalid authentication|incorrect api key|unauthorized/i.test(parsed?.error?.message || parsed?.message || "");
    if (provider.id !== "moonshot" || !authLike || index >= bases.length - 1) break;
  }
  return { response: lastResponse, body: lastBody };
}

function detectAiProvider(payload = {}) {
  const settings = loadSettings();
  const effectiveSettings = aiSettingsForRequest(payload, settings);
  const baseUrl = effectiveSettings.aiBaseUrl || "";
  const inferredProviderId = AiProviderPolicy.inferProviderIdFromBaseUrl(baseUrl);
  const inferredProvider = inferredProviderId ? AiProviderPolicy.getProvider(inferredProviderId) : null;
  const apiKey = AiProviderPolicy.normalizeKey(payload.apiKey) || decryptAiKey(settings);
  if (!apiKey) {
    return {
      configured: false,
      providerId: settings.aiProvider || "",
      providerName: "",
      ambiguous: false,
      providers: [],
      inferredProviderId,
      inferredProviderName: inferredProvider?.name || "",
      message: inferredProvider
        ? `根据接口地址识别为：${inferredProvider.name}（填写 Key 后可测试连接）`
        : "请先填写 API Key"
    };
  }
  const preferredId = payload.providerId || settings.aiProvider || "";
  const providerId = inferredProviderId && (!preferredId || preferredId === "openai" || preferredId === "deepseek")
    ? inferredProviderId
    : preferredId;
  const resolved = AiProviderPolicy.resolveProvider({
    apiKey,
    providerId
  });
  const urlHint = inferredProvider && resolved.id === inferredProviderId
    ? `接口地址对应 ${inferredProvider.name}。`
    : (inferredProvider && resolved.id !== inferredProviderId
      ? `接口地址像 ${inferredProvider.name}，当前选中 ${resolved.name}，不对请改供应商。`
      : "");
  const keyHint = resolved.ambiguous
    ? "Key 为 sk- 通用格式，无法仅从 Key 判断 TokenHub，请结合接口地址选供应商。"
    : "";
  return {
    configured: true,
    providerId: resolved.id,
    providerName: resolved.name,
    detectedId: resolved.detectedId,
    ambiguous: resolved.ambiguous,
    providers: AiProviderPolicy.providerOptionsForKey(apiKey),
    defaultModel: resolved.defaultModel,
    inferredProviderId,
    inferredProviderName: inferredProvider?.name || "",
    message: [urlHint, keyHint, resolved.ambiguous
      ? `当前服务商：${resolved.name}（可切换）`
      : `已识别服务商：${resolved.name}`].filter(Boolean).join(" ")
  };
}

async function listAiModels(payload = {}) {
  const settings = loadSettings();
  const apiKey = AiProviderPolicy.normalizeKey(payload.apiKey) || decryptAiKey(settings);
  if (!apiKey) throw new Error("请先填写 API Key");
  const effectiveSettings = aiSettingsForRequest(payload, settings);
  const provider = resolveAiProviderForSettings(apiKey, effectiveSettings);
  const effectiveBase = aiEffectiveBase(provider, effectiveSettings);
  const request = AiProviderPolicy.buildModelsRequest(provider, apiKey, { baseUrl: effectiveBase });
  let models = [];
  let source = "fallback";
  let chatProbeOk = false;
  try {
    const { response, body } = await fetchProviderJson(request, provider, { method: "GET", settings: effectiveSettings });
    if (response.ok) {
      const raw = request.parser === "gemini"
        ? AiProviderPolicy.parseGeminiModelList(body)
        : AiProviderPolicy.parseOpenAiModelList(body);
      models = AiProviderPolicy.normalizeModelEntries(raw, provider);
      if (models.length) source = "remote";
    } else {
      const authLike = response.status === 401
        || /invalid authentication|incorrect api key|unauthorized/i.test(body?.error?.message || body?.message || "");
      if (authLike) {
        throw new Error(providerErrorMessage(body, response.status, provider, effectiveSettings));
      }
    }
  } catch (error) {
    if (error?.message && /鉴权|authentication|api key|unauthorized/i.test(error.message)) throw error;
    models = [];
  }
  if (!models.length && /^tokenhub/.test(provider.id)) {
    try {
      const probe = AiProviderPolicy.buildChatRequest({
        provider,
        apiKey,
        baseUrl: effectiveBase,
        model: settings.aiModel || provider.defaultModel,
        mode: "query",
        userText: "ping"
      });
      const { response } = await fetchProviderJson(probe, provider, { settings: effectiveSettings });
      chatProbeOk = response.ok;
    } catch {
      chatProbeOk = false;
    }
  }
  if (!models.length) {
    models = AiProviderPolicy.normalizeModelEntries(provider.fallbackModels || [], provider);
    source = chatProbeOk ? "remote" : "fallback";
  }
  const resolvedSaved = AiProviderPolicy.resolveModelId(settings.aiModel, provider);
  const selectedModel = models.includes(resolvedSaved)
    ? resolvedSaved
    : (models.includes(settings.aiModel) ? settings.aiModel : (models.includes(provider.defaultModel) ? provider.defaultModel : (models[0] || "")));
  return {
    providerId: provider.id,
    providerName: provider.name,
    ambiguous: provider.ambiguous,
    providers: AiProviderPolicy.providerOptionsForKey(apiKey),
    models,
    selectedModel,
    source,
    message: source === "remote"
      ? (/^tokenhub/.test(provider.id) && chatProbeOk
        ? `${provider.name} 聊天接口可用（TokenHub 不提供 /models，请确认模型 ID 与 WB 一致）`
        : `已从 ${provider.name} 加载 ${models.length} 个可用模型`)
      : `无法在线拉取模型列表，已提供 ${provider.name} 常用模型`
  };
}

async function askAi(payload) {
  const settings = loadSettings();
  if (settings.aiEnabled === false) throw new Error("请先在设置中启用 AI 任务助手");
  const apiKey = decryptAiKey(settings);
  if (!apiKey) throw new Error("请先在设置中填写 API Key");
  const provider = resolveAiProviderForSettings(apiKey, settings);
  const effectiveBase = aiEffectiveBase(provider, settings);
  const request = AiProviderPolicy.buildChatRequest({
    provider,
    apiKey,
    baseUrl: effectiveBase,
    model: AiProviderPolicy.resolveModelId(settings.aiModel || provider.defaultModel, provider),
    question: payload?.question,
    rangeLabel: payload?.rangeLabel,
    context: payload?.context
  });
  const { response, body } = await fetchProviderJson(request, provider, { settings });
  if (!response.ok) {
    throw new Error(providerErrorMessage(body, response.status, provider, settings, { requestUrl: request.url }));
  }
  return AiProviderPolicy.extractChatText(body, provider)
    || extractResponseText(body)
    || AiProviderPolicy.EMPTY_ASSISTANT_FALLBACK
    || "AI 没有返回可显示的结果。";
}

async function extractAiTask(payload = {}) {
  const settings = loadSettings();
  if (settings.aiEnabled === false) throw new Error("请先在设置中启用 AI 任务助手");
  const apiKey = decryptAiKey(settings);
  if (!apiKey) throw new Error("请先在设置中填写 API Key");
  const parts = AiTaskDraftPolicy.buildVisionUserParts({
    note: payload.note || "",
    imageBase64: payload.imageBase64 || payload.dataUrl || "",
    mimeType: payload.mimeType || "",
    today: payload.today || ""
  });
  if (!parts.base64) throw new Error("请先提供一张截图");
  const provider = resolveAiProviderForSettings(apiKey, settings);
  const effectiveBase = aiEffectiveBase(provider, settings);
  const primaryModel = AiProviderPolicy.resolveModelId(settings.aiModel || provider.defaultModel, provider);
  const buildExtractRequest = (modelId) => AiProviderPolicy.buildChatRequest({
    provider,
    apiKey,
    baseUrl: effectiveBase,
    model: modelId,
    mode: "extract_task",
    systemPrompt: AiTaskDraftPolicy.EXTRACT_SYSTEM_PROMPT,
    userText: parts.text,
    images: [{ mimeType: parts.mimeType, base64: parts.base64 }]
  });
  let request = buildExtractRequest(primaryModel);
  let { response, body } = await fetchProviderJson(request, provider, { settings });
  const tokenhubLike = isTokenHubLike(provider, settings);
  if (
    !response.ok
    && tokenhubLike
    && isTokenHubMaasFormatError(response.status, body)
    && /kimi[-_]k3/i.test(primaryModel)
    && primaryModel.toLowerCase() !== "kimi-k2.6"
  ) {
    request = buildExtractRequest("kimi-k2.6");
    ({ response, body } = await fetchProviderJson(request, provider, { settings }));
  }
  if (!response.ok) {
    const message = providerErrorMessage(body, response.status, provider, settings, { requestUrl: request.url });
    if (response.status !== 404 && /image|vision|multimodal|does not support|不支持|resource_not_found|model/i.test(message)) {
      throw new Error("当前模型可能不支持识图。Kimi 请选 kimi-k3.1-pro；也可用 gpt-4o / Claude / Gemini 等视觉模型。");
    }
    throw new Error(message);
  }
  const text = AiProviderPolicy.extractChatText(body, provider) || extractResponseText(body) || "";
  if (!String(text || "").trim()) {
    const geminiReason = body?.candidates?.[0]?.finishReason || body?.promptFeedback?.blockReason || "";
    if (geminiReason) {
      throw new Error(`AI 未返回识别结果（${geminiReason}）。请换一张更清晰的截图或更换视觉模型。`);
    }
    throw new Error("AI 没有返回识别结果。请确认设置中的模型支持识图（如 gpt-4o / gpt-4.1 / Claude / Gemini / 通义 VL 等），不要用纯文本模型。");
  }
  const drafts = AiTaskDraftPolicy.parseDraftListResponse(text, {
    referenceDateKey: payload.today || ""
  });
  return { drafts, draft: drafts[0] || null };
}

async function ocrAiImage(payload = {}) {
  const settings = loadSettings();
  if (settings.aiEnabled === false) throw new Error("请先在设置中启用 AI 任务助手");
  const apiKey = decryptAiKey(settings);
  if (!apiKey) throw new Error("请先在设置中填写 API Key");
  const parts = AiTaskDraftPolicy.buildVisionUserParts({
    note: payload.hint || "请准确提取图片中的文字内容，保留原有条目结构与关键数据，用简洁中文纯文本输出，不要寒暄或添加多余解释。",
    imageBase64: payload.imageBase64 || payload.dataUrl || "",
    mimeType: payload.mimeType || "",
    today: payload.today || ""
  });
  if (!parts.base64) throw new Error("未检测到可识别的图片");
  const provider = resolveAiProviderForSettings(apiKey, settings);
  const effectiveBase = aiEffectiveBase(provider, settings);
  const primaryModel = AiProviderPolicy.resolveModelId(settings.aiModel || provider.defaultModel, provider);
  const buildOcrRequest = modelId => AiProviderPolicy.buildChatRequest({
    provider,
    apiKey,
    baseUrl: effectiveBase,
    model: modelId,
    mode: "extract_task",
    systemPrompt: "你是高精度 OCR 与会议/任务截图文字整理助手。只输出从图片中识别到的真实文字和要点，不编造、不输出思考过程。",
    userText: "请提取这张截图中的文字内容，保留分点与关键结论/数据，直接输出纯文本。",
    images: [{ mimeType: parts.mimeType, base64: parts.base64 }]
  });
  let request = buildOcrRequest(primaryModel);
  let { response, body } = await fetchProviderJson(request, provider, { settings });
  const tokenhubLike = isTokenHubLike(provider, settings);
  if (
    !response.ok
    && tokenhubLike
    && isTokenHubMaasFormatError(response.status, body)
    && /kimi[-_]k3/i.test(primaryModel)
    && primaryModel.toLowerCase() !== "kimi-k2.6"
  ) {
    request = buildOcrRequest("kimi-k2.6");
    ({ response, body } = await fetchProviderJson(request, provider, { settings }));
  }
  if (!response.ok) {
    const message = providerErrorMessage(body, response.status, provider, settings, { requestUrl: request.url });
    throw new Error(message || "图片文字识别失败");
  }
  const text = String(AiProviderPolicy.extractChatText(body, provider) || extractResponseText(body) || "").trim();
  if (!text) throw new Error("AI 未识别出文字内容，请确认当前模型支持识图");
  return { text };
}

function saveSettings(nextSettings) {
  const settings = { ...loadSettings(), ...nextSettings };
  if (Object.prototype.hasOwnProperty.call(nextSettings, "aiBaseUrl")) {
    settings.aiBaseUrl = AiProviderPolicy.normalizeCustomBaseUrl(settings.aiBaseUrl);
  }
  if (
    nextSettings.morningStart !== undefined ||
    nextSettings.morningEnd !== undefined ||
    nextSettings.afternoonStart !== undefined ||
    nextSettings.afternoonEnd !== undefined ||
    nextSettings.workStartHour !== undefined ||
    nextSettings.workEndHour !== undefined
  ) {
    const ScheduleHoursPolicy = require("./schedule-hours-policy.js");
    const normalized = ScheduleHoursPolicy.normalizeWorkSegments({
      morningStart: settings.morningStart,
      morningEnd: settings.morningEnd,
      afternoonStart: settings.afternoonStart,
      afternoonEnd: settings.afternoonEnd,
      workStartHour: settings.workStartHour,
      workEndHour: settings.workEndHour
    });
    settings.morningStart = normalized.morningStart;
    settings.morningEnd = normalized.morningEnd;
    settings.afternoonStart = normalized.afternoonStart;
    settings.afternoonEnd = normalized.afternoonEnd;
    settings.workStartHour = normalized.workStartHour;
    settings.workEndHour = normalized.workEndHour;
    settings.workdayHours = normalized.workdayHours;
  }
  glass = !!settings.glass;
  locked = !!settings.locked;
  settings.startAtLogin = !!settings.startAtLogin;
  let startAtLoginApplied = isStartupRegistered();
  if (!skipStartupRegistration) {
    startAtLoginApplied = !!configureLoginItem(settings.startAtLogin);
    if (settings.startAtLogin && !startAtLoginApplied) {
      // Keep the user's intent; retry once more before surfacing failure.
      startAtLoginApplied = !!configureLoginItem(true);
    }
  }
  if (mainWindow) {
    if (locked) applyLockedDesktopLayer(true);
    else {
      applyLockedDesktopLayer(false);
      mainWindow.setAlwaysOnTop(!!settings.pinned, settings.pinned ? "floating" : "normal");
    }
    mainWindow.webContents.send("window:glass-changed", glass);
    mainWindow.webContents.send("window:lock-changed", locked);
  }
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), "utf8");
  return {
    ...settings,
    pinned: mainWindow?.isAlwaysOnTop() || !!settings.pinned,
    startAtLogin: !!settings.startAtLogin,
    startAtLoginApplied
  };
}

function persistPartialSettings(partial) {
  const settings = { ...loadSettings(), ...partial };
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), "utf8");
}

function configureAutoUpdater() {
  clearStaleUpdaterCache();
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => {
    // 自动检查保持静默；仅手动检查时显示进度条，避免「最新版本」也误显下载中。
    if (manualUpdateCheck) {
      sendUpdateProgress({ state: "checking", percent: 0, message: "正在检查更新…" });
    }
  });
  autoUpdater.on("update-available", async info => {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "发现新版本",
      message: `发现 DailyPlanner ${info.version}，当前版本是 ${app.getVersion()}。`,
      detail: "是否现在下载更新？下载完成后会再次询问是否重启并安装。",
      buttons: ["下载更新", "稍后"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    manualUpdateCheck = false;
    if (result.response === 0) {
      sendUpdateProgress({ state: "downloading", percent: 0, message: `正在下载 DailyPlanner ${info.version}…` });
      autoUpdater.downloadUpdate().catch(error => {
        sendUpdateProgress({ state: "error", percent: 0, message: `下载更新失败：${error?.message || String(error)}` });
        dialog.showErrorBox("下载更新失败", error?.message || String(error));
      });
    } else {
      sendUpdateProgress({ state: "idle", percent: 0, message: "" });
    }
  });
  autoUpdater.on("update-not-available", () => {
    sendUpdateProgress({ state: "idle", percent: 0, message: "" });
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      dialog.showMessageBox(mainWindow, { type: "info", title: "检查更新", message: "当前已经是最新版本。" });
    }
  });
  autoUpdater.on("download-progress", progress => {
    const percent = Math.max(0, Math.min(100, progress.percent || 0));
    mainWindow?.setProgressBar(percent / 100);
    sendUpdateProgress({
      state: "downloading",
      percent,
      message: `正在下载更新… ${Math.round(percent)}%`
    });
  });
  autoUpdater.on("update-downloaded", async info => {
    mainWindow?.setProgressBar(-1);
    sendUpdateProgress({ state: "downloaded", percent: 100, message: `DailyPlanner ${info.version} 已下载完成` });
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "更新已下载",
      message: `DailyPlanner ${info.version} 已下载完成。`,
      detail: "是否现在重启并安装？",
      buttons: ["立即安装", "退出时安装"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (result.response === 0) {
      app.isQuitting = true;
      autoUpdater.quitAndInstall(false, true);
    }
  });
  autoUpdater.on("error", error => {
    mainWindow?.setProgressBar(-1);
    const message = `更新失败：${error?.message || String(error)}`;
    sendUpdateProgress({ state: "error", percent: 0, message });
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      dialog.showErrorBox("检查更新失败", message);
    }
  });
}

function clearStaleUpdaterCache() {
  try {
    const localAppData = process.env.LOCALAPPDATA || path.join(app.getPath("home"), "AppData", "Local");
    const pendingDir = path.join(localAppData, "today-daily-planner-updater", "pending");
    const infoFile = path.join(pendingDir, "update-info.json");
    if (!fs.existsSync(infoFile)) return;
    const info = JSON.parse(fs.readFileSync(infoFile, "utf8"));
    const pendingName = String(info.fileName || "");
    const match = pendingName.match(/(\d+\.\d+\.\d+)/);
    if (!match) return;
    if (compareVersions(match[1], app.getVersion()) <= 0) {
      fs.rmSync(pendingDir, { recursive: true, force: true });
    }
  } catch {}
}

function compareVersions(a, b) {
  const pa = String(a).split(".").map(n => Number(n) || 0);
  const pb = String(b).split(".").map(n => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const left = pa[i] || 0;
    const right = pb[i] || 0;
    if (left > right) return 1;
    if (left < right) return -1;
  }
  return 0;
}

function sendUpdateProgress(payload) {
  if (!payload?.message && payload?.state === "idle") {
    mainWindow?.webContents.send("app:update-progress", { state: "idle", percent: 0, message: "" });
    return;
  }
  mainWindow?.webContents.send("app:update-progress", payload);
}

function checkForUpdates(manual = false) {
  manualUpdateCheck = manual;
  if (!app.isPackaged) {
    if (manual) dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "检查更新",
      message: "开发模式不会检查 GitHub Releases。请安装正式版本后测试自动更新。"
    });
    return;
  }
  clearStaleUpdaterCache();
  if (manual) sendUpdateProgress({ state: "checking", percent: 0, message: "正在检查更新…" });
  autoUpdater.checkForUpdates().catch(error => {
    sendUpdateProgress({ state: "error", percent: 0, message: `更新失败：${error?.message || String(error)}` });
    if (manual) {
      manualUpdateCheck = false;
      dialog.showErrorBox("检查更新失败", error?.message || String(error));
    }
  });
}

function loadWindowState() {
  const file = windowStatePath();
  if (!fs.existsSync(file)) return null;
  try {
    const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    const bounds = JSON.parse(raw);
    if (!bounds || bounds.width < MIN_WINDOW_WIDTH || bounds.height < 520) return null;
    return bounds;
  } catch {
    return null;
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isMinimized()) return;
  const bounds = mainWindow.getBounds();
  fs.mkdirSync(path.dirname(windowStatePath()), { recursive: true });
  fs.writeFileSync(windowStatePath(), JSON.stringify(bounds), "utf8");
}

function scheduleSaveWindowState() {
  if (saveWindowStateTimer) clearTimeout(saveWindowStateTimer);
  saveWindowStateTimer = setTimeout(() => {
    saveWindowStateTimer = null;
    saveWindowState();
  }, WINDOW_STATE_SAVE_DEBOUNCE_MS);
}

function flushSaveWindowState() {
  if (saveWindowStateTimer) {
    clearTimeout(saveWindowStateTimer);
    saveWindowStateTimer = null;
  }
  saveWindowState();
}

function rotatePlannerBackups(backupDir, keep = PLANNER_BACKUP_KEEP) {
  let names;
  try {
    names = fs.readdirSync(backupDir);
  } catch {
    return;
  }
  const stamped = names
    .filter(name => name.startsWith("planner-data-before-update-") && name.endsWith(".json"))
    .map(name => {
      try {
        return { name, mtime: fs.statSync(path.join(backupDir, name)).mtimeMs };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtime - a.mtime);
  stamped.slice(Math.max(0, keep)).forEach(item => {
    try { fs.unlinkSync(path.join(backupDir, item.name)); } catch {}
  });
}

function writePlannerBackup(content, latest = false) {
  const backupDir = path.join(app.getPath("userData"), "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  if (latest) {
    fs.writeFileSync(path.join(backupDir, "planner-data-latest.json"), content, "utf8");
    return;
  }
  const backupPath = path.join(backupDir, `planner-data-before-update-${stamp}.json`);
  fs.writeFileSync(backupPath, content, "utf8");
  rotatePlannerBackups(backupDir);
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(trayIconPath).resize({ width: 20, height: 20, quality: "best" }));
  tray.setToolTip("今日日程");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "显示并解锁", click: () => { if (locked) setLocked(false); showMainWindow({ relocateToCursor: true }); } },
    { label: "切换玻璃模式", click: () => setGlass(!glass) },
    { label: "切换窗口置顶", click: () => mainWindow.setAlwaysOnTop(!mainWindow.isAlwaysOnTop()) },
    { label: "检查更新", click: () => checkForUpdates(true) },
    { type: "separator" },
    { label: "退出今日日程", click: () => app.quit() }
  ]));
  tray.on("click", () => {
    if (locked) setLocked(false);
    showMainWindow({ relocateToCursor: true });
  });
  tray.on("double-click", () => {
    if (locked) setLocked(false);
    showMainWindow({ relocateToCursor: true });
  });
}

async function buildTablesExcel(outputPath, tables = []) {
  const ExcelJS = getExcelJS();
  const ExcelExportPolicy = getExcelExportPolicy();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "今日日程";
  workbook.created = new Date();
  workbook.modified = new Date();
  const list = Array.isArray(tables) ? tables.filter(item => item && Array.isArray(item.headers)) : [];
  if (!list.length) {
    ExcelExportPolicy.addSheet(workbook, "说明", ["内容"], [["当前没有可导出的表格数据"]]);
  } else {
    const usedNames = new Set();
    list.forEach((table, index) => {
      let name = String(table.name || `表格${index + 1}`).replace(/[\\/*?:\[\]]/g, "_").slice(0, 31) || `表格${index + 1}`;
      let unique = name;
      let suffix = 2;
      while (usedNames.has(unique)) {
        const base = name.slice(0, Math.max(1, 31 - String(suffix).length - 1));
        unique = `${base}_${suffix}`;
        suffix += 1;
      }
      usedNames.add(unique);
      const headers = table.headers.map(cell => String(cell ?? ""));
      const rows = (table.rows || []).map(row => headers.map((_, col) => {
        const value = Array.isArray(row) ? row[col] : "";
        return value == null ? "" : value;
      }));
      ExcelExportPolicy.addSheet(workbook, unique, headers, rows, {
        wrapCols: headers.map((_, i) => i + 1).filter(i => i > 2)
      });
    });
  }
  await workbook.xlsx.writeFile(outputPath);
}

async function buildExcel(outputPath, data) {
  const ExcelExportPolicy = getExcelExportPolicy();
  const written = await ExcelExportPolicy.writeExcelFile(outputPath, data);
  fs.writeFileSync(written.target, written.buffer);
  return written;
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => globalShortcut.unregisterAll());
