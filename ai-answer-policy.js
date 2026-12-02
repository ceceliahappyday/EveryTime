(function (root, factory) {
  const policy = factory();
  if (typeof module === "object" && module.exports) module.exports = policy;
  root.AiAnswerPolicy = policy;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const TABLE_FENCE_RE = /```(?:everytime-tables|json-tables)\s*([\s\S]*?)```/gi;

  function sanitizeCell(value) {
    if (value == null) return "";
    if (typeof value === "number" && Number.isFinite(value)) return value;
    return String(value).replace(/\r\n/g, "\n").trim();
  }

  function normalizeTable(raw = {}, index = 0) {
    const headers = Array.isArray(raw.headers)
      ? raw.headers.map(item => String(item ?? "").trim() || "列")
      : [];
    const rows = Array.isArray(raw.rows)
      ? raw.rows
        .filter(row => Array.isArray(row))
        .map(row => row.map(sanitizeCell))
      : [];
    if (!headers.length && !rows.length) return null;
    const width = Math.max(headers.length, ...rows.map(row => row.length), 1);
    const normalizedHeaders = Array.from({ length: width }, (_, i) => headers[i] || `列${i + 1}`);
    const normalizedRows = rows.map(row => Array.from({ length: width }, (_, i) => (
      row[i] == null ? "" : row[i]
    )));
    const name = String(raw.name || raw.title || `表格${index + 1}`).trim().slice(0, 31) || `表格${index + 1}`;
    return { name, headers: normalizedHeaders, rows: normalizedRows };
  }

  function extractJsonTables(text = "") {
    const tables = [];
    let displayText = String(text || "");
    displayText = displayText.replace(TABLE_FENCE_RE, (_match, body) => {
      try {
        const parsed = JSON.parse(String(body || "").trim());
        const list = Array.isArray(parsed?.tables)
          ? parsed.tables
          : (Array.isArray(parsed) ? parsed : (parsed?.headers ? [parsed] : []));
        list.forEach(item => {
          const table = normalizeTable(item, tables.length);
          if (table) tables.push(table);
        });
      } catch {
        /* keep original fence if JSON invalid */
        return _match;
      }
      return "";
    });
    return { displayText: displayText.replace(/\n{3,}/g, "\n\n").trim(), tables };
  }

  function splitMarkdownRow(line = "") {
    const trimmed = String(line || "").trim().replace(/^\|/, "").replace(/\|$/, "");
    if (!trimmed) return [];
    return trimmed.split("|").map(cell => cell.trim());
  }

  function isMarkdownSeparator(line = "") {
    const cells = splitMarkdownRow(line);
    return cells.length > 0 && cells.every(cell => /^:?-{3,}:?$/.test(cell));
  }

  function extractMarkdownTables(text = "") {
    const lines = String(text || "").split(/\r?\n/);
    const tables = [];
    const keep = [];
    let i = 0;
    while (i < lines.length) {
      const headerLine = lines[i];
      const separatorLine = lines[i + 1];
      if (
        headerLine &&
        separatorLine &&
        headerLine.includes("|") &&
        isMarkdownSeparator(separatorLine)
      ) {
        const headers = splitMarkdownRow(headerLine);
        if (headers.length) {
          const rows = [];
          let j = i + 2;
          while (j < lines.length && lines[j].includes("|") && !isMarkdownSeparator(lines[j])) {
            const row = splitMarkdownRow(lines[j]);
            if (row.some(cell => cell !== "")) rows.push(row);
            j += 1;
          }
          const table = normalizeTable({ name: `表格${tables.length + 1}`, headers, rows }, tables.length);
          if (table) tables.push(table);
          i = j;
          continue;
        }
      }
      keep.push(headerLine);
      i += 1;
    }
    return { displayText: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), tables };
  }

  function countDetailLines(text = "") {
    return String(text || "")
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => (
        /^\d+[\.、\)]\s+/.test(line)
        || /^[-*•]\s+/.test(line)
        || (line.includes("·") && line.length > 8)
        || (/\|/.test(line) && !/^\|?\s*:?-{3,}/.test(line))
      )).length;
  }

  function formatTablesAsText(tables = [], rowLimit = 40) {
    const list = Array.isArray(tables) ? tables.filter(item => item && Array.isArray(item.rows) && item.rows.length) : [];
    if (!list.length) return "";
    return list.map(table => {
      const title = String(table.name || "明细").trim() || "明细";
      const headers = Array.isArray(table.headers) ? table.headers : [];
      const rows = table.rows.slice(0, rowLimit);
      const lines = [`【${title}】共 ${table.rows.length} 行`];
      rows.forEach((row, index) => {
        const cells = Array.isArray(row) ? row : [];
        const parts = cells
          .map((cell, col) => {
            const value = sanitizeCell(cell);
            if (value === "" || value == null) return "";
            const header = String(headers[col] || "").trim();
            // Skip repeating the title-like first column label when value already reads clearly.
            if (!header || col === 0) return String(value);
            return `${header} ${value}`;
          })
          .filter(Boolean);
        lines.push(`${index + 1}. ${parts.join(" · ")}`);
      });
      if (table.rows.length > rowLimit) {
        lines.push(`…其余 ${table.rows.length - rowLimit} 行请下载 Excel 查看`);
      }
      return lines.join("\n");
    }).join("\n\n");
  }

  function displayNeedsTableFill(text = "", tables = []) {
    const list = Array.isArray(tables) ? tables.filter(item => item && Array.isArray(item.rows) && item.rows.length) : [];
    if (!list.length) return false;
    const totalRows = list.reduce((sum, table) => sum + table.rows.length, 0);
    if (!totalRows) return false;
    const body = String(text || "").trim();
    if (!body) return true;
    const detailLines = countDetailLines(body);
    if (/明细/.test(body) && detailLines < Math.min(3, totalRows)) return true;
    if (detailLines < Math.min(2, totalRows) && totalRows >= 2) return true;
    return false;
  }

  function enrichDisplayTextWithTables(text = "", tables = []) {
    const body = String(text || "").replace(/\n{3,}/g, "\n\n").trim();
    if (!displayNeedsTableFill(body, tables)) return body;
    const tableText = formatTablesAsText(tables);
    if (!tableText) return body;
    return [body, tableText].filter(Boolean).join("\n\n").trim();
  }

  function parseAssistantAnswer(text = "") {
    const fromJson = extractJsonTables(text);
    // Prefer structured everytime-tables for export; fill chat text when model left only headers.
    if (fromJson.tables.length) {
      const displayText = enrichDisplayTextWithTables(
        fromJson.displayText || String(text || "").trim(),
        fromJson.tables
      );
      return { displayText, tables: fromJson.tables };
    }
    const fromMarkdown = extractMarkdownTables(fromJson.displayText);
    const tables = fromMarkdown.tables;
    const displayText = enrichDisplayTextWithTables(
      fromMarkdown.displayText || fromJson.displayText || String(text || "").trim(),
      tables
    );
    return { displayText, tables };
  }

  function wantsTableExport(question = "") {
    return /(表格|excel|xlsx|csv|导出表|下载表|做成表|生成表)/i.test(String(question || ""));
  }

  return {
    TABLE_FENCE_RE,
    sanitizeCell,
    normalizeTable,
    extractJsonTables,
    extractMarkdownTables,
    formatTablesAsText,
    displayNeedsTableFill,
    enrichDisplayTextWithTables,
    parseAssistantAnswer,
    wantsTableExport
  };
});
