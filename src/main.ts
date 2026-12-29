import "./font.css";
import "./style.css";
import {
  ShieldCheck,
  ShieldAlert,
  LockKeyhole,
  SquareTerminal,
  Languages,
  Download,
  Plus,
  ChevronDown,
  ChevronRight,
  Server,
  FileJson,
  ArrowRight,
  Minus,
  Pencil,
  Search,
  ListFilter,
  X,
  Upload,
  FolderOpen,
  KeyRound,
  Database,
  Globe,
  Package,
  CircleCheck,
  Check,
  CodeXml,
  BookOpen,
  RefreshCw,
  LayoutDashboard,
  Braces,
  Lightbulb,
  ArrowLeft,
  Eye,
  EyeOff,
  type IconNode,
} from "lucide";
import {
  review,
  report,
  at,
  limit,
  type Finding,
  type Server as Entry,
  type Change,
} from "./core.ts";
import { levels, rules, type ID, type Lang, type Level } from "./rules.ts";
import old from "../examples/before.json?raw";
import current from "../examples/after.json?raw";

const root = document.querySelector("#app")!;
const dialog = document.querySelector("dialog")!;
const repo = "https://github.com/Alkaid02ww/mcp-delta";
let lang: Lang = navigator.language.startsWith("zh") ? "zh" : "en";
const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
function h(value: unknown) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "�");
}
function i(node: IconNode, size = 17) {
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${node
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([k, v]) => `${k}="${h(v)}"`)
          .join(" ")}/>`,
    )
    .join("")}</svg>`;
}
const gh = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.79-.25.79-.56v-2.16c-3.23.7-3.9-1.36-3.9-1.36-.53-1.34-1.29-1.7-1.29-1.7-1.05-.73.08-.71.08-.71 1.17.08 1.78 1.19 1.78 1.19 1.04 1.77 2.72 1.26 3.38.96.1-.75.4-1.26.74-1.55-2.57-.29-5.28-1.29-5.28-5.74 0-1.27.45-2.31 1.2-3.13-.12-.3-.52-1.48.11-3.08 0 0 .98-.31 3.2 1.19a11 11 0 0 1 5.81 0c2.22-1.5 3.19-1.19 3.19-1.19.64 1.6.24 2.78.12 3.08.75.82 1.2 1.86 1.2 3.13 0 4.47-2.72 5.44-5.3 5.73.42.36.79 1.07.79 2.16v3.18c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z"/></svg>`;
const iconMap = {
  FS: FolderOpen,
  KEY: KeyRound,
  DB: Database,
  NET: Globe,
  AUTH: ShieldCheck,
  PKG: Package,
  SYS: Server,
  CMD: SquareTerminal,
  CFG: Braces,
};
const iconFor = (id: ID) => iconMap[id.split("-")[0] as keyof typeof iconMap];
const label = (l: Level) =>
  ({
    high: t("高风险", "High"),
    medium: t("中风险", "Medium"),
    low: t("低风险", "Low"),
  })[l];
const state = (k: Change) =>
  ({
    added: t("新增", "Added"),
    modified: t("修改", "Modified"),
    removed: t("移除", "Removed"),
    same: t("未变", "Unchanged"),
    current: t("当前", "Current"),
  })[k];
const pill = (l: Level) => `<span class="pill ${l}"><b></b>${label(l)}</span>`;
const status = (k: Change) =>
  `<span class="change ${k}">${i({ added: Plus, modified: Pencil, removed: Minus, same: Check, current: Check }[k], 13)}${state(k)}</span>`;
const sample = {
  before: old,
  after: current,
  baseName: "before.json",
  name: "after.json",
};
let source = { ...sample },
  demo = true,
  data = review(current, old);
let library = false,
  servers = false,
  query = "",
  filter = "",
  fresh = false,
  reveal = false,
  selected: Finding | Entry | undefined = data.findings[0];
let mobileOpen = false;
const count = (k: Change) => data.servers.filter((s) => s.change === k).length;
function summary() {
  const total = data.findings.length;
  let offset = 0;
  const groups = levels.map((l) => ({
    l,
    n: data.findings.filter((f) => rules[f.id].level === l).length,
  }));
  const arcs = groups
    .map(({ n, l }) => {
      if (!n) return "";
      const len = (n / total) * 100;
      const part = `<circle cx="54" cy="54" r="47" pathLength="100" class="${l}" stroke="var(--c)" stroke-dasharray="${len === 100 ? 100 : Math.max(0.08, len - 1.4)} 100" stroke-dashoffset="-${offset}" />`;
      offset += len;
      return part;
    })
    .join("");
  return `<section class="summary">
 <div class="ring"><svg viewBox="0 0 108 108" fill="none" stroke-width="10" aria-hidden="true"><circle cx="54" cy="54" r="47" stroke="#ffffff18"/>${arcs}</svg><strong>${total}</strong>${t("风险项", "findings")}</div>
 <div class="risk"><h2>${t("风险分布", "Risk breakdown")}</h2><div class="counts">${groups.map(({ l, n }) => `<button class="${l}" data-level="${l}"><span><b></b>${label(l)}</span><strong>${n}</strong></button>`).join("")}</div></div>
 <div class="changes"><h2>${data.compared ? t("服务变更", "Server changes") : t("服务概览", "Servers")}</h2><div class="counts">${(data.compared ? (["added", "modified", "removed"] as const) : (["current"] as const)).map((k) => `<button data-change="${k}">${status(k)}<strong>${count(k)}</strong></button>`).join("")}</div></div>
 </section>`;
}
function header() {
  return `<header><div class="wrap nav"><button class="brand" data-act="home"><img src="./mark.svg" width="34" height="34" alt="">MCP Delta</button><nav><button class="${!library ? "on" : ""}" data-act="home">${i(LayoutDashboard)}${t("审查台", "Review")}</button><button class="${library ? "on" : ""}" data-act="rules">${i(BookOpen)}${t("规则库", "Rules")}</button></nav><div class="end"><span class="local">${i(LockKeyhole, 15)}${t("仅本地处理", "Local only")}</span><button data-act="language" aria-label="Switch language / 切换语言">${i(Languages, 18)}${t("EN", "中文")}</button><a href="${repo}" target="_blank" rel="noopener" aria-label="GitHub">${gh}<span>GitHub</span></a></div></div></header>`;
}
function render() {
  document.documentElement.lang = t("zh-CN", "en");
  const title = t("配置审查", "Config review");
  root.innerHTML =
    header() +
    `<main class="wrap">` +
    (library
      ? catalog()
      : `<div class="titlebar"><div><div class="title"><h1>${title}</h1>${demo ? `<span class="demo">${t("示例配置", "Sample")}</span>` : ""}</div>
 <button data-act="edit" class="files">${i(FileJson, 16)}${data.compared ? `<span>${h(source.baseName)}</span>${i(ArrowRight, 15)}` : ""}<span>${h(source.name)}</span>${i(Pencil, 13)}</button></div>
 <div class="actions"><button class="btn" data-act="export">${i(Download)}${t("导出报告", "Export report")}</button><button class="btn primary" data-act="new">${i(Plus, 19)}${t("新建审查", "New review")}</button></div></div>
 ${summary()}
 <div class="workspace"><section class="panel list">
 <div class="toolbar"><div class="tabs">${[t("风险项", "Findings"), t("服务", "Servers")].map((a, n) => `<button data-tab="${n}" class="${Boolean(n) === servers ? "on" : ""}">${a}<small>${n ? data.servers.length : data.findings.length}</small></button>`).join("")}</div>
 <div class="tools"><label class="search">${i(Search, 16)}<input aria-label="${t("搜索", "Search")}" placeholder="${t("搜索服务或规则", "Search")}" type="search" value="${h(query)}"></label>
 <label class="filter ${filter ? "active" : ""}">${i(ListFilter, 16)}<span>${filter ? (servers ? state(filter as Change) : label(filter as Level)) : t("筛选", "Filter")}</span>${i(ChevronDown, 13)}
 <select aria-label="${t("筛选", "Filter")}">${["", ...(servers ? (data.compared ? ["added", "modified", "removed", "same"] : ["current"]) : levels)].map((k) => `<option value="${k}" ${k === filter ? "selected" : ""}>${!k ? t("全部", "All") : servers ? state(k as Change) : label(k as Level)}</option>`).join("")}</select></label></div></div>
 <div id="rows"></div></section><aside class="panel"></aside></div>`) +
    `<footer>${i(ShieldCheck, 15)}${t("仅检查配置，不运行 MCP 服务。结果需人工复核。", "Static review only. No servers run. Verify findings manually.")}<a target="_blank" rel="noopener" href="${repo}#cli">${i(SquareTerminal, 15)} CLI ${t("使用指南", "guide")}</a></footer></main>`;
  if (!library) rows();
}
function rows() {
  const match = (s: string) =>
    s.toLowerCase().includes(query.toLowerCase().trim());
  const results = servers
    ? data.servers.filter(
        (s) => (!filter || filter === s.change) && match(s.name),
      )
    : data.findings.filter(
        (f) =>
          (!filter || filter === rules[f.id].level) &&
          (!fresh || f.fresh) &&
          match(
            [
              f.id,
              f.server.name,
              rules[f.id].en.title,
              rules[f.id].zh.title,
            ].join(" "),
          ),
      );
  if (!results.some((r) => r === selected)) {
    selected = results[0];
    reveal = false;
    mobileOpen = false;
  }
  const list = results
    .map((r) => {
      let a, b, c;
      if ("id" in r) {
        const rule = rules[r.id];
        a = `<span class="subject">${i(iconFor(r.id), 18)}<span>${rule[lang].title}</span></span>`;
        b = `<code>${h(r.server.name)}</code>`;
        c = pill(rule.level);
      } else {
        a = `<span class="subject">${i(Server)}<span>${h(r.name)}</span></span>`;
        b = status(r.change);
        c = String(data.findings.filter((f) => f.server === r).length);
      }
      return `<button data-index="${"id" in r ? data.findings.indexOf(r) : data.servers.indexOf(r)}" aria-pressed="${selected === r}" class="row ${selected === r ? "selected" : ""}">${a}${b}<span>${c}</span>${i(ChevronRight, 16)}</button>`;
    })
    .join("");
  document.querySelector("#rows")!.innerHTML =
    `<div class="row head"><span>${servers ? t("服务名称", "Server") : t("风险描述", "Finding")}</span><span>${servers ? t("状态", "Status") : t("所属服务", "Server")}</span><span>${servers ? t("风险项", "Findings") : t("风险等级", "Severity")}</span></div>
 ${list || `<div class="empty">${i(CircleCheck, 26)} ${!servers && !data.findings.length ? t("没有命中当前规则", "No rule matches") : t("没有匹配项", "No results")}${query || filter || fresh ? `<button data-act="reset">${t("重置筛选", "Clear filters")}</button>` : ""}</div>`}
 <div class="totals"><span>${t("显示", "Showing")} ${results.length} / ${servers ? data.servers.length : data.findings.length}</span>${data.compared && !servers ? `<label><input type="checkbox" ${fresh ? "checked" : ""}> ${t("仅看新增或变化的风险", "New or changed only")}</label>` : ""}</div>`;
  detail();
}
function diff(s: Entry, path: string[]) {
  function line(cfg: Entry["after"], sign: string) {
    const val = at(cfg, path);
    if (val === undefined) return "";
    const value = demo || reveal ? JSON.stringify(val) : "••••••";
    return `<div class="line ${sign === "+" ? "add" : sign === "-" ? "del" : ""}"><span>${sign}</span><code>${h(path.map((key, n) => (n && /^\d+$/.test(key) ? "[" + key + "]" : (n ? "." : "") + key)).join(""))} = ${h(value)}</code></div>`;
  }
  const changed =
    JSON.stringify(at(s.before, path)) !== JSON.stringify(at(s.after, path));
  return (
    (data.compared && changed
      ? line(s.before, "-") + line(s.after, "+")
      : line(s.after, " ")) ||
    `<div class="line">${t("字段缺失", "Missing field")}</div>`
  );
}
function detail() {
  const pane = document.querySelector("aside")!;
  pane.classList.toggle("mobileOpen", mobileOpen && !!selected);
  if (!selected) {
    pane.innerHTML = `<div class="empty">${i(ShieldCheck, 32)}${t("暂无可显示的详情", "Nothing selected")}</div>`;
    return;
  }
  const f = "id" in selected ? selected : undefined;
  const s = "id" in selected ? selected.server : selected;
  const r = f ? rules[f.id] : undefined;
  const paths = f
    ? [f.path]
    : (s.fields.length ? s.fields : Object.keys(s.after ?? {})).map((k) => [k]);
  pane.innerHTML = `<div class="detailHead"><button data-act="back" aria-label="${t("返回", "Back")}">${i(ArrowLeft)}</button>${i(f ? ShieldAlert : Server, 19)} ${f ? t("风险详情", "Finding details") : t("服务详情", "Server details")}${f ? `<code>${f.id}</code>` : ""}</div>
 <div class="body"><div class="meta">${r ? pill(r.level) : status(s.change)}<code>${h(s.name)}</code>${data.compared && f ? `<span>${f.fresh ? t("新增或变化", "New or changed") : t("已存在", "Existing")}</span>` : ""}</div>
 ${r ? `<h3>${r[lang].title}</h3><p>${r[lang].why}</p>` : ""}
 <h4>${i(CodeXml)} ${data.compared && s.change !== "same" ? t("配置对比", "Config diff") : t("配置证据", "Evidence")}${demo ? "" : `<button data-act="show">${i(reveal ? EyeOff : Eye, 15)}${reveal ? t("隐藏", "Hide") : t("显示原值", "Reveal values")}</button>`}</h4>
 <div class="diff">${paths.map((p) => diff(s, p)).join("") || "{}"}</div>
 ${
   r
     ? `<div class="fix"><h4>${i(Lightbulb)}${t("修复建议", "Recommendation")}</h4><p>${r[lang].fix}</p></div>`
     : `<h4>${i(ShieldAlert)}${t("相关风险", "Related findings")}</h4>${
         data.findings
           .filter((x) => x.server === s)
           .map(
             (x) =>
               `<button data-find="${data.findings.indexOf(x)}">${rules[x.id][lang].title} ${i(ChevronRight)}</button>`,
           )
           .join("") || "—"
       }`
 }</div>`;
}
function catalog() {
  return `<div class="titlebar"><h1>${t("规则库", "Rule library")}</h1><button class="btn primary" data-act="new">${i(Plus)} ${t("新建审查", "New review")}</button></div><section class="panel catalog">${Object.entries(
    rules,
  )
    .map(
      ([id, r]) =>
        `<details><summary>${i(iconFor(id as ID))}<code>${id}</code><strong>${r[lang].title}</strong>${pill(r.level)}${i(ChevronDown)}</summary><p>${r[lang].why}</p><p>${r[lang].fix}</p></details>`,
    )
    .join("")}</section>`;
}

function openEditor(edit: boolean) {
  const blank = {
    before: "",
    after: "",
    name: "current.json",
    baseName: "base.json",
  };
  const draft = edit ? { ...source } : blank;
  let compare = edit && data.compared;
  const field = (key: "before" | "after") =>
    `<div class="field" data-side="${key}"><div><strong>${key === "before" ? t("原配置", "Baseline") : t("当前配置", "Current")}</strong><label class="upload">${i(Upload, 15)}${t("选择文件", "Choose file")}<input aria-label="${key}" type="file" accept=".json,.jsonc,.toml,.txt"></label></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${key}" placeholder='${t("粘贴配置或拖放文件", "Paste a config or drop a file")}&#10;&#10;{ "mcpServers": {} }'>${h(draft[key])}</textarea><small></small></div>`;
  dialog.innerHTML = `<div class="modalTitle"><h2>${edit ? t("编辑配置", "Edit configs") : t("新建审查", "New review")}</h2><button data-act="close" aria-label="${t("关闭", "Close")}">${i(X, 20)}</button></div>
 <p>${t("支持 JSON、JSONC 和 Codex TOML，每份最多 1 MiB。文件仅在浏览器内处理。", "JSON, JSONC or Codex TOML, up to 1 MiB each. Files stay in this browser.")}</p>
 <div class="modes"><button data-mode="one">${t("单份检查", "Single config")}</button><button data-mode="two">${t("两版对比", "Compare")}</button></div>
 <div class="fields">${field("before")}${field("after")}</div>
 <div role="alert"></div><div class="actions"><button data-act="demo">${i(RefreshCw, 15)}${t("加载示例", "Load sample")}</button><button class="btn primary" data-act="submit">${i(ShieldCheck)}${t("开始审查", "Run review")}</button></div>`;
  const err = dialog.querySelector("[role=alert]")!;
  function mode(b: boolean) {
    compare = b;
    dialog.querySelector<HTMLElement>("[data-side=before]")!.hidden = !b;
    dialog
      .querySelectorAll("button[data-mode]")
      .forEach((el, n) => el.classList.toggle("active", b === !!n));
    err.textContent = "";
  }
  mode(compare);
  dialog
    .querySelectorAll<HTMLButtonElement>("button[data-mode]")
    .forEach((el, n) => (el.onclick = () => mode(!!n)));
  for (const key of ["before", "after"] as const) {
    const container = dialog.querySelector<HTMLElement>(
      "[data-side=" + key + "]",
    )!;
    const file = container.querySelector("input")!,
      textarea = container.querySelector("textarea")!;
    const name = key === "before" ? "baseName" : "name";
    const filename = container.querySelector("small")!;
    filename.textContent = edit ? draft[name] : "";
    async function load(file: File) {
      try {
        if (file.size > limit) throw Error();
        const value = await file.text();
        draft[key] = value;
        draft[name] = file.name;
        textarea.value = value;
        filename.textContent = file.name;
        err.textContent = "";
      } catch {
        err.textContent = t(
          "无法读取文件，请检查大小和格式。",
          "Cannot read file. Check size and format.",
        );
      }
    }
    file.onchange = () => {
      if (file.files?.[0]) load(file.files[0]);
    };
    textarea.oninput = () => {
      draft[key] = textarea.value;
      err.textContent = "";
    };
    container.ondragover = (e) => e.preventDefault();
    container.ondrop = (e) => {
      e.preventDefault();
      if (e.dataTransfer?.files[0]) load(e.dataTransfer.files[0]);
    };
  }
  dialog.querySelector<HTMLButtonElement>("[data-act=submit]")!.onclick =
    () => {
      try {
        const next = review(draft.after, compare ? draft.before : undefined);
        source = { ...draft, before: compare ? draft.before : "" };
        data = next;
        demo = false;
        dialog.close();
        library = false;
        switchMode(!data.findings.length);
        window.scrollTo(0, 0);
      } catch (e) {
        const msg = (e as Error).message;
        err.textContent =
          msg === "size"
            ? t("文件或风险项过多。", "File or result limit exceeded.")
            : msg === "shape"
              ? t(
                  "需要一个 mcpServers、servers 或 mcp_servers 对象。",
                  "Expected one mcpServers, servers or mcp_servers object.",
                )
              : msg === "entry"
                ? t(
                    "检查服务名称、字段类型和数量（最多 500 项）。",
                    "Check server names, field types and count (up to 500).",
                  )
                : t(
                    "请检查配置语法、重复字段或空白输入。",
                    "Check syntax, duplicate keys and empty inputs.",
                  );
      }
    };
  dialog.showModal();
}
dialog.onclose = () => {
  dialog.innerHTML = "";
};
function download() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report(data, lang), null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "mcp-delta-report.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function switchMode(tab: boolean, by = "", item?: Finding) {
  servers = tab;
  filter = by;
  fresh = false;
  query = "";
  selected = item;
  reveal = false;
  mobileOpen = !!item;
  render();
}
document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>(
    "button,a[data-act]",
  );
  if (!el) return;
  const d = el.dataset;
  if (d.act === "home") {
    e.preventDefault();
    library = false;
    render();
  }
  if (d.act === "rules") {
    library = true;
    render();
  }
  if (d.act === "language") {
    lang = lang === "zh" ? "en" : "zh";
    render();
  }
  if (d.act === "new" || d.act === "edit") openEditor(d.act === "edit");
  if (d.act === "close") dialog.close();
  if (d.act === "demo") {
    source = { ...sample };
    demo = true;
    data = review(current, old);
    library = false;
    dialog.close();
    switchMode(false);
  }
  if (d.act === "export") download();
  if (d.act === "reset") switchMode(servers);
  if (d.act === "show") {
    reveal = !reveal;
    detail();
  }
  if (d.act === "back") {
    mobileOpen = false;
    detail();
    document.querySelector<HTMLButtonElement>(".selected")?.focus();
  }
  if (d.tab) switchMode(d.tab === "1");
  if (d.level || d.change) switchMode(!!d.change, d.level || d.change);
  if (d.find) switchMode(false, "", data.findings[+d.find]);
  if (d.index) {
    selected = servers ? data.servers[+d.index] : data.findings[+d.index];
    reveal = false;
    mobileOpen = true;
    rows();
    const back = document.querySelector<HTMLButtonElement>("[data-act=back]")!;
    if (back.offsetWidth) back.focus();
    else
      document
        .querySelector<HTMLButtonElement>(".selected")
        ?.focus({ preventScroll: true });
  }
});
root.addEventListener("input", (e) => {
  const input = e.target as HTMLInputElement;
  if (input.type === "search") {
    query = input.value;
    rows();
  }
});
root.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.type === "checkbox") {
    fresh = el.checked;
    rows();
    document.querySelector<HTMLInputElement>("[type=checkbox]")?.focus();
  }
  if (el.tagName === "SELECT") {
    filter = el.value;
    render();
    document.querySelector("select")?.focus();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dialog.open && mobileOpen) {
    mobileOpen = false;
    detail();
    document.querySelector<HTMLButtonElement>(".selected")?.focus();
  }
});
render();
