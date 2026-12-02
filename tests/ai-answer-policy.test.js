const assert = require("node:assert/strict");
const policy = require("../ai-answer-policy.js");

const withFence = [
  "以下是未完成任务：",
  "",
  "| 任务 | 状态 |",
  "| --- | --- |",
  "| 合同审批 | 进行中 |",
  "",
  "```everytime-tables",
  JSON.stringify({
    tables: [{
      name: "未完成任务",
      headers: ["任务", "状态", "工时"],
      rows: [["合同审批", "进行中", 1.5]]
    }]
  }),
  "```"
].join("\n");

const parsed = policy.parseAssistantAnswer(withFence);
assert.match(parsed.displayText, /以下是未完成任务/);
assert.doesNotMatch(parsed.displayText, /everytime-tables/);
assert.equal(parsed.tables.length, 1);
assert.equal(parsed.tables[0].name, "未完成任务");
assert.deepEqual(parsed.tables[0].headers, ["任务", "状态", "工时"]);
assert.deepEqual(parsed.tables[0].rows[0], ["合同审批", "进行中", 1.5]);

const markdownOnly = policy.parseAssistantAnswer([
  "明细如下：",
  "| 名称 | 负责人 |",
  "|---|---|",
  "| A | 我 |",
  "| B | 张三 |"
].join("\n"));
assert.equal(markdownOnly.tables.length, 1);
assert.equal(markdownOnly.tables[0].rows.length, 2);
assert.match(markdownOnly.displayText, /明细如下/);
assert.match(markdownOnly.displayText, /A/);
assert.match(markdownOnly.displayText, /张三/);

const headerOnly = [
  "本周工作投入共 15.64 小时。",
  "",
  "**会议明细（4 场）**",
  "",
  "**任务工作明细（7 条）**",
  "",
  "```everytime-tables",
  JSON.stringify({
    tables: [
      {
        name: "会议投入明细",
        headers: ["日期", "会议", "投入工时"],
        rows: [
          ["2026-11-24", "周会", 1.5],
          ["2026-11-25", "评审", 2]
        ]
      },
      {
        name: "任务工作投入明细",
        headers: ["日期", "事项", "投入工时"],
        rows: [
          ["2026-11-24", "方案", 3],
          ["2026-11-25", "开发", 2.5]
        ]
      }
    ]
  }),
  "```"
].join("\n");
const filled = policy.parseAssistantAnswer(headerOnly);
assert.match(filled.displayText, /会议明细/);
assert.match(filled.displayText, /周会/);
assert.match(filled.displayText, /方案/);
assert.equal(filled.tables.length, 2);
assert.equal(policy.displayNeedsTableFill("**会议明细（4 场）**\n\n**任务工作明细（7 条）**", filled.tables), true);

assert.equal(policy.wantsTableExport("请导出 excel 表格"), true);
assert.equal(policy.wantsTableExport("今天有什么会"), false);

console.log("ai answer policy tests passed");
