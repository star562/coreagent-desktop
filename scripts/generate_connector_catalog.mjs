#!/usr/bin/env node
/**
 * Build the bundled connector catalog from the WorkBuddy connectors package.
 *
 * Usage:
 *   node scripts/generate_connector_catalog.mjs /path/to/connectors-config.zip
 *
 * The archive is the same distribution the WorkBuddy desktop client uses.
 * We only keep HTTPS MCP endpoints without provider-specific headers, plus
 * their original platform icons, so CoreAgent can install them without any
 * network dependency at startup.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, extname, join } from "node:path";

const source =
  process.argv[2] ??
  join(homedir(), ".dsh", "wb-market", "connectors-config.zip");
if (!existsSync(source)) {
  throw new Error(`连接器包不存在：${source}`);
}

const root = join(
  import.meta.dirname,
  "..",
  "plugins",
  "coreagent-runtime",
  "assets",
  "connectors",
);
const iconDir = join(root, "icons");
mkdirSync(iconDir, { recursive: true });
const authProbePath = join(root, "auth-probe.json");
const AUTH = existsSync(authProbePath)
  ? JSON.parse(readFileSync(authProbePath, "utf8"))
  : {};

const work = mkdtempSync(join(tmpdir(), "coreagent-connectors-"));
try {
  execFileSync(
    "unzip",
    [
      "-q",
      source,
      ".codebuddy-connector/connectors.json",
      "icons/*",
      "connectors/*/mcp.json",
      "-d",
      work,
    ],
    { stdio: "ignore" },
  );
  const index = JSON.parse(
    readFileSync(
      join(work, ".codebuddy-connector", "connectors.json"),
      "utf8",
    ),
  );

  const categories = [
    { id: "office", name: "办公协作", keywords: ["腾讯文档", "WPS", "金山", "微云", "百度网盘", "问卷", "会议", "小鹅通", "轻流", "表单", "签到"] },
    { id: "knowledge", name: "知识管理", keywords: ["知识库", "笔记", "ima", "乐享", "幕布", "得到", "文档", "写作", "Wiki", "知识"] },
    { id: "communication", name: "沟通邮件", keywords: ["邮箱", "邮件", "客服", "企点", "短信", "电话", "会议", "直播"] },
    { id: "data", name: "数据分析", keywords: ["数据", "BI", "报表", "股票", "基金", "金融", "行情", "投研", "财报", "数仓", "分析"] },
    { id: "project", name: "项目研发", keywords: ["TAPD", "项目", "需求", "缺陷", "迭代", "GitHub", "GitLab", "代码", "研发", "任务", "看板"] },
    { id: "design", name: "设计创作", keywords: ["设计", "Canva", "画", "图", "视频", "Kling", "3D", "音乐", "创作", "素材", "海报"] },
    { id: "legal", name: "法律合规", keywords: ["法律", "法规", "合同", "案例", "商标", "专利", "合规", "法务"] },
    { id: "hr", name: "人力招聘", keywords: ["HR", "招聘", "考勤", "人事", "薪", "北森", "Moka", "员工"] },
    { id: "marketing", name: "营销增长", keywords: ["营销", "获客", "广告", "CRM", "客户", "销售", "私域", "电商", "抖音", "小红书", "TikTok"] },
  ];

  const keywordCategory = (text) => {
    for (const row of categories) {
      if (row.keywords.some((keyword) => text.includes(keyword))) {
        return row;
      }
    }
    return null;
  };

  const tagsFor = (entry, text) => {
    const tags = [];
    const push = (value) => {
      if (typeof value !== "string") return;
      const tag = value.trim();
      if (tag !== "" && !tags.includes(tag) && tags.length < 6) tags.push(tag);
    };
    for (const row of categories) {
      if (row.keywords.some((keyword) => text.includes(keyword))) {
        push(row.name);
        break;
      }
    }
    for (const visible of entry.visible_in ?? []) {
      if (typeof visible === "string" && /^[\u4e00-\u9fa5A-Za-z0-9+ -]{1,20}$/.test(visible)) {
        push(visible);
      }
    }
    if (entry.auth_mode === "oauth") push("OAuth 授权");
    if (entry.auth_mode === "server-side") push("服务端授权");
    return tags.slice(0, 4);
  };

  const iconFor = (id) => {
    for (const ext of [".png", ".svg", ".jpg", ".jpeg", ".webp"]) {
      const candidate = join(work, "icons", `${id}${ext}`);
      if (existsSync(candidate)) return { path: candidate, ext };
    }
    return null;
  };

  const entries = [];
  const seenServers = new Set();
  for (const entry of index.connectors ?? []) {
    if (typeof entry?.id !== "string" || typeof entry?.name !== "string") continue;
    const mcpPath = join(work, "connectors", entry.id, "mcp.json");
    if (!existsSync(mcpPath)) continue;
    let mcp;
    try {
      mcp = JSON.parse(readFileSync(mcpPath, "utf8"));
    } catch {
      continue;
    }
    const servers = Object.entries(mcp?.mcpServers ?? {}).filter(
      ([serverName, server]) =>
        /^[A-Za-z0-9_-]{1,32}$/.test(serverName) &&
        typeof server?.url === "string" &&
        server.url.startsWith("https://") &&
        !server.headers &&
        !server.env,
    );
    if (servers.length !== 1) continue;
    const [serverName, server] = servers[0];
    if (seenServers.has(serverName)) continue;
    const icon = iconFor(entry.id);
    if (icon === null) continue;
    seenServers.add(serverName);
    const description =
      entry.description_zh || entry.description || entry.description_en || "";
    const examples = (entry.examples_zh || entry.examples_en || [])
      .filter((value) => typeof value === "string")
      .slice(0, 3);
    const text = `${entry.name} ${entry.name_en ?? ""} ${description}`;
    const category = keywordCategory(text);
    const id = entry.id;
    const fileName = `${id}${icon.ext}`;
    copyFileSync(icon.path, join(iconDir, fileName));
    entries.push({
      id,
      name: entry.name_zh || entry.name,
      description,
      serverName,
      url: server.url,
      categoryId: category?.id ?? "office",
      category: category?.name ?? "办公协作",
      tags: tagsFor(entry, text),
      logo: `asset:connector/${fileName}`,
      homepage: "",
      authHint: AUTH[entry.id] ?? entry.auth_mode ?? "unknown",
      auth:
        AUTH[entry.id] === "oauth"
          ? "oauth"
          : AUTH[entry.id] === "public"
            ? "public"
            : AUTH[entry.id] === "token" ||
                entry.auth_mode === "token" ||
                entry.auth_mode === "oneid-token"
              ? "token"
              : "unknown",
      examples,
    });
  }

  entries.sort((left, right) =>
    left.name.localeCompare(right.name, "zh-CN"),
  );
  writeFileSync(
    join(root, "catalog.json"),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: basename(source),
        categories: categories.map(({ id, name }) => ({ id, name })),
        entries,
      },
      null,
      2,
    )}\n`,
  );
  const icons = readdirSync(iconDir).length;
  console.log(`catalog: ${entries.length} connectors, ${icons} icons`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
