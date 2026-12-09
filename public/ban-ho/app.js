/* AOC: bản thiết kế chạy trên dữ liệu thật (data.js do collect.py sinh từ aoc_api local).
   Không gọi API ghi: mọi nút thao tác chỉ báo API mà bản thật sẽ gọi. */
"use strict";
const D = window.AOC;
const NOW = D.now;
const MIN = 6e4, HOUR = 36e5, DAY = 864e5;

// ---------- định dạng (theo src/lib/runtime.ts) ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ts = (t) => (t == null || t === "" ? null : typeof t === "number" ? t
  : Date.parse(String(t).trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1").replace(/([+-]\d\d)$/, "$1:00")));
const vn = (t) => new Date(ts(t) + 7 * HOUR);
const p2 = (n) => String(n).padStart(2, "0");
const ddmm = (t) => { const d = vn(t); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}`; };
const hhmm = (t) => { const d = vn(t); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
const dmhm = (t) => `${ddmm(t)} ${hhmm(t)}`;
const full = (t) => { const d = vn(t); return `${ddmm(t)}/${d.getUTCFullYear()} ${hhmm(t)}`; };
const dur = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? `${m} phút` : m < 1440 ? `${Math.floor(m / 60)} giờ` : `${Math.floor(m / 1440)} ngày`; };
const ago = (t) => (NOW - ts(t) < MIN ? "vừa xong" : `${dur(NOW - ts(t))} trước`);
const size = (b) => (b >= 1073741824 ? `${String(Math.round((b / 1073741824) * 100) / 100).replace(".", ",")} GiB` : `${Math.round(b / 1048576)} MiB`);
const pct = (p) => (p < 1 ? "<1%" : `${Math.round(p)}%`);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
const mask = (v) => String(v ?? "").replace(/openclaw/gi, "********");
const imgShort = (r) => { const s = String(r ?? "").trim(); return s ? s.slice(s.lastIndexOf("/") + 1) : null; };
const byName = (a, b) => a.display_name.localeCompare(b.display_name, "vi");

const UNIT = { tax_a360: "Thuế A360", tax_hkd: "Hộ kinh doanh", ai: "AI", a4: "A4", dev: "Thử nghiệm" };
const UNIT_ORDER = ["tax_a360", "tax_hkd", "ai", "a4", "dev"];
const unitLabel = (t) => UNIT[t || "dev"] || t;
const ACTION = { onboard: "Onboard", repair: "Repair", upgrade: "Upgrade", ad_onboard: "Onboard từ AD", reset: "Reset",
  hkd_login: "Hộ KD đăng nhập", hkd_remind: "Nhắc hộ KD", hkd_sweep: "Thu hồi chỗ hộ KD", hkd_internal_remind: "Nhắc nội bộ hộ KD",
  hkd_internal_signing: "Ký nội bộ hộ KD", plane_sync: "Đồng bộ Plane", "agent.secret_reveal": "Xem khoá bí mật",
  "agent.gating_import": "Nhập danh sách được dùng", "agent.gating_update": "Sửa danh sách được dùng",
  litellm_key_models: "Đổi model của key LLM", hanoiwork_secret: "Khoá HanoiWork" };
const actionLabel = (a) => ACTION[a] || a;
const RESULT = { success: ["ok", "Thành công"], failed: ["bad", "Thất bại"], running: ["start", "Đang chạy"], stopped: ["warn", "Dừng giữa chừng"] };

// ---------- suy ra từ dữ liệu ----------
// phòng ban lưu dạng mã đường dẫn (THUE_TP_HN / PHONG / PKT_1): đổi sang tên trong /org-units
const ORG = new Map(D.org_units.map((u) => [u.path.replace(/\s+/g, ""), u.name.replace(/\s+/g, " ")]));
const deptName = (d) => (d ? ORG.get(d.replace(/\s+/g, "")) || d : "");
const REASON = { onboard: "Lỗi tạo tài khoản, phòng, key", inactive: "Agent không hoạt động", none: "Chưa có Agent", other: "Đang khởi động hoặc chưa rõ" };
const LINKS = [["account", "Tài khoản chat"], ["bot", "Bot"], ["room", "Phòng chat"], ["llm", "Key LLM"]];
const STEPS = [...LINKS, ["agent", "Agent"]];
// nghĩa từng khâu, viết cho cán bộ vận hành (theo luồng onboard trong knowledge/00-aoc-la-gi.md)
const STEP_DESC = {
  account: "Tài khoản để cán bộ đăng nhập app chat",
  bot: "Tài khoản của trợ lý trong app chat, dùng để trả lời",
  room: "Phòng có sẵn cán bộ và bot để nhắn tin",
  llm: "Khoá cho trợ lý dùng mô hình AI",
  agent: "Chương trình trợ lý: đọc tin nhắn, hỏi AI rồi trả lời qua bot",
};
// bản ngắn cho cột phễu ở Tổng quan
const A = D.assistants;
const byId = new Map();
// lần chạy thành công của các thao tác tạo khâu: một khâu lỗi mà sau đó có lần thành công thì coi là đã xong
const OK_AFTER = new Map();
for (const r of D.runs) if (r.staff_id && r.result === "success" && ["onboard", "ad_onboard", "hkd_login"].includes(r.action)) {
  (OK_AFTER.get(r.staff_id) || OK_AFTER.set(r.staff_id, []).get(r.staff_id)).push(ts(r.started_at));
}
for (const a of A) {
  a.id = a.staff_id;
  a.unit = a.tenant || "dev";
  a.st = a.noAgent ? "none" : a.active === null ? "unknown" : a.active ? "active" : a.starting ? "starting" : "inactive";
  const p = a.memory.used_pct;
  a.memLvl = p == null ? null : p >= 90 ? "bad" : p >= 80 ? "warn" : null;
  a.img = imgShort(a.image_ref);
  a.agentKey = a.agent_id || (a.img ? "img:" + a.img : "none");
  a.chain = LINKS.map(([k, label]) => {
    const r = a.ready?.[k];
    const c = { k, label, s: r ? r.status : "unk", at: r?.at, error: r?.error };
    if (c.s === "bad") {
      const later = (OK_AFTER.get(a.id) || []).filter((t) => t > ts(c.at));
      if (later.length) { c.s = "ok"; c.fixed = Math.min(...later); }
    }
    return c;
  });
  const ag = { k: "agent", label: "Agent", s: a.st === "active" ? "ok" : a.st === "inactive" || a.st === "none" ? "bad" : "unk" };
  a.chain.push(ag);
  a.onboardBad = a.chain.slice(0, 4).some((c) => c.s === "bad");
  a.chatOk = a.chain.every((c) => c.s === "ok");
  a.broken = a.chain.find((c) => c.s === "bad") || a.chain.find((c) => c.s !== "ok") || null;
  // mỗi trợ lý đúng một lý do, dùng chung cho câu tóm tắt, thanh chia, Cần xử lý và chip ở Trợ lý
  a.reason = a.chatOk ? "chat" : a.onboardBad ? "onboard" : a.st === "inactive" ? "inactive" : a.st === "none" ? "none" : "other";
  a.dept = deptName(a.department);
  byId.set(a.id, a);
}
const RUNS = D.runs;
const failed24 = RUNS.filter((r) => r.result === "failed" && NOW - ts(r.started_at) <= DAY);

// Agent suy ra từ trợ lý đang chạy (GET /agents trả 503 ở local)
const AGENTS = (() => {
  const m = new Map();
  for (const a of A) {
    if (!a.agent_id) continue;
    const g = m.get(a.agent_id) || { id: a.agent_id, name: a.agent_name || a.agent_id, versions: new Map(), list: [], units: new Set() };
    g.versions.set(a.agent_version || "?", (g.versions.get(a.agent_version || "?") || 0) + 1);
    g.list.push(a); g.units.add(a.unit);
    m.set(a.agent_id, g);
  }
  return [...m.values()].sort((x, y) => y.list.length - x.list.length || x.name.localeCompare(y.name));
})();
const LEGACY = (() => {
  const m = new Map();
  for (const a of A) {
    if (a.agent_id || a.noAgent) continue;
    const k = a.img || "";
    const g = m.get(k) || { img: a.img, list: [] };
    g.list.push(a); m.set(k, g);
  }
  return [...m.values()].sort((x, y) => y.list.length - x.list.length);
})();
const agentById = new Map(AGENTS.map((g) => [g.id, g]));

// ---------- router: trạng thái màn nằm trên URL ----------
function parse() {
  const h = location.hash.slice(1) || "/overview";
  const [path, qs] = h.split("?");
  const parts = path.split("/").filter(Boolean);
  return { route: parts[0] || "overview", id: parts[1] ? decodeURIComponent(parts.slice(1).join("/")) : null, q: new URLSearchParams(qs || "") };
}
function link(route, id, params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) if (v !== "" && v != null) q.set(k, v);
  const s = q.toString();
  return `#/${route}${id ? "/" + encodeURIComponent(id) : ""}${s ? "?" + s : ""}`;
}
function setParam(k, v) {
  const r = parse();
  if (v === "" || v == null || v === false) r.q.delete(k); else r.q.set(k, v);
  if (k !== "page" && k !== "open") r.q.delete("page");
  const s = r.q.toString();
  history.replaceState(null, "", `#/${r.route}${r.id ? "/" + encodeURIComponent(r.id) : ""}${s ? "?" + s : ""}`);
  render();
}
const aLink = (a) => link("assistant", a.id);
const unitLink = (u) => link("assistants", null, { unit: u });

// ---------- thành phần dùng chung ----------
const tag = (kind, text, box) => `<span class="tag ${kind}${box ? " box" : ""}">${esc(text)}</span>`;
function statusTag(a, withSince = true, box = false) {
  if (a.st === "none") return tag("none", "Chưa có Agent", box);
  if (a.st === "unknown") return tag("none", "Chưa có số liệu", box);
  if (a.st === "starting") return tag("start", "Đang khởi động", box);
  const since = a.since ? dur(NOW - ts(a.since)) : a.st === "inactive" ? "hơn 7 ngày" : "";
  const tip = a.st === "active" ? (a.since ? `Chạy được ${since}` : "") : (a.since ? `Ngừng từ ${dmhm(a.since)}` : "Không thấy Agent chạy trong 7 ngày");
  return `<span class="nowrap" title="${esc(tip)}">${a.st === "active" ? tag("ok", "Hoạt động", box) : tag("bad", "Không hoạt động", box)}${withSince && since ? `<span class="since">${since}</span>` : ""}</span>`;
}
function memCell(a) {
  if (a.st === "none" || a.memory.used_pct == null) return `<span class="faint">—</span>`;
  const m = a.memory;
  const tip = m.used_bytes != null ? `Đã dùng ${size(m.used_bytes)} / ${size(m.capacity_bytes)}` : "";
  return `<span class="mem" title="${esc(tip)}"><span class="bar ${a.memLvl || ""}"><i style="width:${Math.min(100, m.used_pct)}%"></i></span><b class="${a.memLvl ? "tag " + a.memLvl : ""}" style="${a.memLvl ? "" : ""}">${pct(m.used_pct)}</b></span>`;
}
function agentCell(a) {
  if (a.noAgent) return `<span class="faint">—</span>`;
  if (!a.agent_id) return `<span class="muted" title="${esc(a.img ? mask(a.img) : "Bản trước khi đóng gói theo Agent")}">Bản cũ</span>`;
  return `<a href="${link("agent", a.agent_id)}" class="two"><b>${esc(a.agent_name || a.agent_id)}</b><span>${esc(a.agent_version || "")}</span></a>`;
}
const who = (a) => `<a class="who" href="${aLink(a)}"><b>${esc(a.display_name)}</b><span>${esc(a.id)}</span></a>`;
function whoRun(r) {
  if (!r.staff_id) return `<span class="faint">Không rõ trợ lý</span>`;
  const a = byId.get(r.staff_id);
  return a ? who(a) : `<span class="who"><b>${esc(r.display_name || r.staff_id)}</b><span>${esc(r.staff_id)}</span></span>`;
}
const resultTag = (r) => { const [k, l] = RESULT[r] || ["none", r]; return tag(k, l); };
function mini(a) {
  const dots = a.chain.map((c) => `<i class="${c.s === "ok" ? "ok" : c.s === "bad" ? "bad" : ""}"></i>`).join("");
  const t = a.chatOk ? "Chat được" : `Dừng ở ${a.broken.label}`;
  return `<span class="mini-wrap" title="${esc(a.chain.map((c) => `${c.label} (${STEP_DESC[c.k].toLowerCase()}): ${c.s === "ok" ? "xong" : c.s === "bad" ? "lỗi" : "chưa rõ"}`).join("\n"))}"><span class="mini" aria-hidden="true">${dots}</span><span class="small nowrap ${a.chatOk ? "" : "muted"}">${esc(t)}</span></span>`;
}
const ICON = {
  ok: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bad: `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 3 8 8M11 3l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  unk: `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="1.6" fill="currentColor"/></svg>`,
};
function chain(a) {
  const sub = (c) => {
    if (c.k === "agent") {
      if (a.st === "active") return a.since ? `hoạt động ${dur(NOW - ts(a.since))}` : "hoạt động";
      if (a.st === "inactive") return a.since ? `tắt từ ${dmhm(a.since)}, bot không trả lời` : "tắt hơn 7 ngày, bot không trả lời";
      if (a.st === "none") return "chưa có Agent";
      if (a.st === "starting") return "đang khởi động";
      return "chưa có số liệu";
    }
    if (c.fixed) return `lỗi ${ddmm(c.at)}, chạy lại được ${ddmm(c.fixed)}`;
    if (c.s === "ok") return `xong ${ddmm(c.at)}`;
    if (c.s === "bad") return `lỗi ${ddmm(c.at)}`;
    return "chưa có dữ liệu";
  };
  return `<div class="chain" role="list">${a.chain.map((c) => `<div class="k ${c.s}" role="listitem" ${c.error ? `title="${esc(c.error)}"` : ""}>
    <span class="dot">${ICON[c.s]}</span><span class="lbl">${esc(c.label)}</span><span class="desc">${esc(STEP_DESC[c.k])}</span><span class="sub">${esc(sub(c))}</span></div>`).join("")}</div>`;
}
function head(title, purpose, acts = "", crumb = "") {
  return `<div class="head"><div>${crumb ? `<div class="crumb">${crumb}</div>` : ""}<h1>${esc(title)}</h1>${purpose ? `<p>${purpose}</p>` : ""}</div>${acts ? `<div class="acts">${acts}</div>` : ""}</div>`;
}
function card(title, body, go = "", cls = "") {
  return `<section class="card ${cls}"><div class="ch"><h2>${title}</h2>${go}</div><div class="cb">${body}</div></section>`;
}
function sec(title, body, cls = "") {
  return `<div class="sec ${cls}"><div class="ch"><h2>${title}</h2></div><div class="cb">${body}</div></div>`;
}
function select(param, cur, opts, label) {
  return `<select class="field" data-param="${param}" aria-label="${esc(label)}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
}
const search = (param, cur, ph) => `<input class="field" type="search" id="f-${param}" data-param="${param}" value="${esc(cur)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">`;
function chips(param, cur, items) {
  return `<div class="chips" role="group">${items.map(([v, l, n, kind]) => {
    const r = parse(); const q = Object.fromEntries(r.q); q[param] = v; delete q.page;
    return `<a class="chip${String(cur) === String(v) ? " on" : ""}" href="${link(r.route, r.id, q)}" aria-pressed="${String(cur) === String(v)}">${kind ? `<span class="tag ${kind}"></span>` : ""}${esc(l)}</a>`;
  }).join("")}</div>`;
}
function pager(total, page, size) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return "";
  const r = parse();
  const to = (p) => { const q = Object.fromEntries(r.q); q.page = p; return link(r.route, r.id, q); };
  let out = `<span>${(page - 1) * size + 1}–${Math.min(page * size, total)} trên ${total}</span>`;
  for (let p = 1; p <= pages; p++) out += p === page ? `<span class="cur">${p}</span>` : `<a href="${to(p)}">${p}</a>`;
  return `<div class="pager">${out}</div>`;
}
const note = (kind, html) => `<div class="note ${kind}" role="note">${html}</div>`;
const AS_OF = `<span class="asof">Số liệu lúc ${full(NOW)}</span>`;
function act(label, api, cls = "", extra = "") {
  return `<button type="button" class="btn ${cls}" data-act="${esc(api)}" ${extra}>${esc(label)}</button>`;
}

// ================= TỔNG QUAN =================
function pageOverviewSheet() {
  const total = A.length;
  const by = (r) => A.filter((a) => a.reason === r);
  const ok = by("chat"), inactive = by("inactive"), onboardBad = by("onboard");
  const mem = A.filter((a) => a.memLvl);
  const href = (r) => link("assistants", null, { st: r });

  // đường chat toàn hệ thống: mỗi trợ lý chưa chat được tính đúng một lần, ở khâu nó dừng (a.broken), nên tổng khớp Cần xử lý
  const nodes = STEPS.map(([k, label], i) => {
    const pass = A.filter((a) => a.chain[i].s === "ok").length, stop = A.filter((a) => a.broken?.k === k).length;
    return { k, label, pass, stop };
  });
  const bars = (pass, stop) => `<span class="pbar"><i style="width:${(pass / total) * 100}%"></i><i class="b" style="width:${(stop / total) * 100}%"></i></span>`;
  const fleet = `<ol class="fleet">${nodes.map((n) => {
      const sub = n.stop ? `${n.stop} dừng ở đây` : "Không ai dừng";
      return `<li class="${n.stop ? "bad" : "ok"}"><a href="${link("assistants", null, n.stop ? { k: n.k } : {})}" title="${n.pass} trên ${total} trợ lý đã xong khâu ${esc(n.label)}">
        <span class="dot"></span><span class="lbl">${esc(n.label)}</span><b>${n.pass}</b>${bars(n.pass, n.stop)}<span class="sub">${sub}</span></a></li>`;
    }).join("")}
    <li class="end"><a href="${href("chat")}"><span class="dot"></span><span class="lbl">Chat được</span><b>${ok.length}<small>/${total}</small></b>${bars(ok.length, 0)}<span class="sub">${total - ok.length ? `${total - ok.length} chưa chat được` : "Tất cả"}</span></a></li></ol>`;

  // Cần xử lý: mỗi trợ lý một dòng, nhóm rỗng thì ẩn
  const rec = (x, y) => (ts(y.since) || 0) - (ts(x.since) || 0);
  const group = (title, list, row, more) => !list.length ? "" : `
    <div class="qgroup"><h3>${title} <span class="faint">${list.length}</span></h3>${list.length > 5 ? `<a href="${more}">Xem cả ${list.length}</a>` : ""}</div>
    <ul class="queue">${list.slice(0, 5).map(row).join("")}</ul>`;
  const failHref = link("activity", null, { result: "failed", range: "24h" });
  const body = group("Agent không hoạt động", [...inactive].sort(rec), (a) => `<li>${who(a)}
      <span class="why">${a.since ? `Ngừng từ ${dmhm(a.since)}` : "Ngừng hơn 7 ngày"}</span>
      ${act("Repair", `POST /openclaw/ops: repair ${a.id}`, "sm", 'title="Dựng lại Agent với phiên bản đang chạy"')}</li>`, href("inactive"))
    + group(REASON.onboard, onboardBad, (a) => { const c = a.chain.find((x) => x.s === "bad"); return `<li>${who(a)}
      <span class="why" title="${esc(c.error)}">Lỗi khâu <b class="bad">${esc(c.label)}</b>, ${ddmm(c.at)}</span>
      <a class="btn sm" href="${aLink(a)}">Xem</a></li>`; }, href("onboard"))
    + group("Bộ nhớ từ 80%", mem, (a) => `<li>${who(a)}<span class="why">Đã dùng <b class="warn">${pct(a.memory.used_pct)}</b></span><a class="btn sm" href="${aLink(a)}">Xem</a></li>`, href("mem"))
    + group("Thất bại trong 24 giờ", failed24, (r) => `<li>${whoRun(r)}<span class="why">${esc(actionLabel(r.action))}, ${dmhm(r.started_at)}</span><a class="btn sm" href="${failHref}">Xem</a></li>`, failHref);

  return head("Tổng quan", "", AS_OF)
    + `<section class="card">
        <div class="sec"><div class="ch"><h2>Sẵn sàng chat</h2><span class="small muted">${total} trợ lý</span></div><div class="cb">${fleet}</div></div>
        <div class="sec flush"><div class="ch"><h2>Cần xử lý</h2></div><div class="cb">${body || `<div class="empty">Không có việc cần xử lý.</div>`}</div></div>
      </section>`;
}

// ================= TRỢ LÝ: một danh sách để xem và thao tác =================
// Upgrade nhiều trợ lý: worker chạy tối đa 5 cùng lúc (max_concurrency mặc định của POST /openclaw/upgrade)
const MAX_CONC = 5;
const sel = new Set();
const ST_FILTER = {
  all: ["Tất cả", () => true],
  chat: ["Chat được", (a) => a.reason === "chat", "ok"],
  inactive: [REASON.inactive, (a) => a.reason === "inactive", "bad"],
  onboard: [REASON.onboard, (a) => a.reason === "onboard", "bad"],
  none: [REASON.none, (a) => a.reason === "none", "none"],
  other: [REASON.other, (a) => a.reason === "other", "start"],
  mem: ["Bộ nhớ từ 80%", (a) => !!a.memLvl, "warn"],
  attention: ["Cần xử lý", (a) => a.reason === "inactive" || a.reason === "onboard" || !!a.memLvl, "bad"],
};
const RANK = { inactive: 0, onboard: 1, other: 3, none: 4, chat: 5 };
const rank = (a) => (a.memLvl && a.reason === "chat" ? 2 : RANK[a.reason]);
function filterAssistants(q) {
  const text = norm(q.get("q") || ""), unit = q.get("unit") || "", agent = q.get("agent") || "";
  const k = q.get("k");
  return A.filter((a) => (!k || a.broken?.k === k) && (!text || norm(a.display_name).includes(text) || norm(a.id).includes(text))
    && (!unit || a.unit === unit)
    && (!agent || (agent === "none" ? !a.agent_id && !a.noAgent : a.agentKey === agent)));
}
function agentOptions() {
  return [["", "Mọi Agent"], ...AGENTS.map((g) => [g.id, g.name]), ["none", "Mọi bản cũ"], ...LEGACY.map((g) => ["img:" + (g.img || ""), "Bản cũ " + mask(g.img || "không rõ")])];
}
const unitOptions = () => [["", "Mọi đơn vị"], ...UNIT_ORDER.filter((u) => A.some((a) => a.unit === u)).map((u) => [u, unitLabel(u)])];

function pageAssistants({ q }) {
  const st = ST_FILTER[q.get("st")] ? q.get("st") : "all";
  const base = filterAssistants(q);
  const list = base.filter(ST_FILTER[st][1]).sort((x, y) => rank(x) - rank(y) || byName(x, y));
  const sortQ = SORTS[(q.get("sort") || "").replace("-", "")] ? q.get("sort") : "";
  if (sortQ) { const [get, first] = SORTS[sortQ.replace("-", "")], dir = (sortQ[0] === "-" ? -1 : 1) * first;
    list.sort((x, y) => { const vx = get(x), vy = get(y); return vx == null || vy == null ? (vx == null) - (vy == null) : (vx - vy) * dir; }); }
  const page = +q.get("page") || 1, SIZE = 20;
  const show = ["all", "chat", "inactive", "onboard", "none", "other", "mem"].filter((k) => k === "all" || k === "mem" || k === st || base.some(ST_FILTER[k][1]));
  if (!show.includes(st)) show.push(st);
  const rows = list.slice((page - 1) * SIZE, page * SIZE).map((a) => `<tr data-href="${aLink(a)}" class="${sel.has(a.id) ? "sel" : ""}">
    <td><input type="checkbox" class="chk" data-sel="${esc(a.id)}" ${sel.has(a.id) ? "checked" : ""} aria-label="Chọn ${esc(a.display_name)}"></td>
    <td>${who(a)}</td>
    <td><span class="two"><b><a href="${unitLink(a.unit)}" style="color:inherit">${unitLabel(a.unit)}</a></b><span class="clip" title="${esc(a.department || "")}">${esc(a.dept || "—")}</span></span></td>
    <td>${statusTag(a)}</td><td>${mini(a)}</td><td>${memCell(a)}</td><td>${agentCell(a)}</td></tr>`).join("");
  const allOnPage = list.slice((page - 1) * SIZE, page * SIZE);
  // thẻ tóm tắt theo bộ lọc đơn vị, Agent, tìm kiếm đang chọn
  const cnt = (r) => base.filter((a) => a.reason === r).length;
  const stHref = (k) => { const qq = Object.fromEntries(q); qq.st = k; delete qq.page; return link("assistants", null, qq); };
  const mems = base.filter((a) => a.st !== "none" && a.memory.used_pct != null).map((a) => a.memory.used_pct);
  const bins = [0, 20, 40, 60, 80].map((lo) => mems.filter((v) => v >= lo && (lo === 80 || v < lo + 20)).length), bmx = Math.max(1, ...bins);
  const hist = `<div class="hist">${bins.map((n, i) => `<span class="${i === 4 && n ? "warn" : ""}" title="${i * 20}–${i * 20 + 20}%: ${n} trợ lý"><i style="height:${(n / bmx) * 100}%"></i><small>${i * 20}%</small></span>`).join("")}</div>`;
  const tl = tiles(
    tile("Trạng thái", null, bigNum(cnt("chat"), base.length, "chat được") + segbar([["Chat được", cnt("chat"), "ok", stHref("chat")], [REASON.inactive, cnt("inactive"), "bad", stHref("inactive")],
      [REASON.onboard, cnt("onboard"), "bad2", stHref("onboard")], [REASON.none, cnt("none"), "none", stHref("none")], [REASON.other, cnt("other"), "start", stHref("other")]], base.length), "s6"),
    tile("Bộ nhớ dài hạn", ["Từ 80%", stHref("mem")], bigNum(mems.length ? pct(Math.max(...mems)) : "—", null, "cao nhất") + hist),
    insightCard("assistants", [cnt("inactive") && { big: String(cnt("inactive")), title: "trợ lý có Agent không hoạt động.", sub: "Mở từng trợ lý rồi bấm Repair.", cta: ["Xem", stHref("inactive")] },
      cnt("onboard") && { big: String(cnt("onboard")), title: "trợ lý lỗi khi tạo tài khoản chat, bot, phòng chat hoặc key LLM.", sub: "Onboard lại cán bộ để tạo lại khâu lỗi.", cta: ["Xem", stHref("onboard")] }, legacyItem()]));
  return head("Trợ lý", "", `${AS_OF}<a class="btn pri" href="#/onboard">Thêm trợ lý</a>`) + tl
    + `<section class="card"><div class="tools">${kChip(q)}${chips("st", st, show.map((k) => [k, ST_FILTER[k][0], base.filter(ST_FILTER[k][1]).length, ST_FILTER[k][2]]))}<div class="filters">${search("q", q.get("q") || "", "Họ tên hoặc tài khoản")}${select("unit", q.get("unit") || "", unitOptions(), "Đơn vị")}${select("agent", q.get("agent") || "", agentOptions(), "Agent")}</div></div><div class="tw">${list.length ? `<table class="t"><thead><tr>
      <th><input type="checkbox" class="chk" data-selpage="${esc(allOnPage.map((a) => a.id).join(","))}" aria-label="Chọn cả trang" ${allOnPage.length && allOnPage.every((a) => sel.has(a.id)) ? "checked" : ""}></th>
      <th>Trợ lý</th><th>Đơn vị, phòng ban</th>${sortTh(q, sortQ, "st", "Trạng thái", "Gần nhất trước, bấm lần nữa để đảo")}<th title="5 khâu: tài khoản chat, bot, phòng chat, key LLM, Agent">Sẵn sàng chat</th>${sortTh(q, sortQ, "mem", "Bộ nhớ dài hạn", "Cao nhất trước, bấm lần nữa để đảo")}<th>Agent</th></tr></thead><tbody>${rows}</tbody></table>${pager(list.length, page, SIZE)}`
      : `<div class="empty">Không có trợ lý nào khớp bộ lọc. <a href="#/assistants">Bỏ lọc</a></div>`}</div></section>`
    + selbar();
}
// [lấy giá trị, chiều lần bấm đầu: -1 = lớn trước]
const SORTS = {
  st: [(a) => (a.since ? ts(a.since) : null), -1],
  mem: [(a) => (a.st === "none" || a.memory?.used_pct == null ? null : a.memory.used_pct), -1],
};
function sortTh(q, cur, key, label, hint) {
  const on = cur.replace("-", "") === key, desc = on && cur[0] !== "-";
  const qq = Object.fromEntries(q); qq.sort = on && !cur.startsWith("-") ? "-" + key : key; delete qq.page;
  return `<th aria-sort="${on ? (desc ? "descending" : "ascending") : "none"}"><a class="sorth${on ? " on" : ""}" href="${link("assistants", null, qq)}" title="${esc(hint)}">${esc(label)}<span class="sar${on && !desc ? " up" : ""}" aria-hidden="true"></span></a></th>`;
}
function kChip(q) {
  const s = STEPS.find(([k]) => k === q.get("k"));
  if (!s) return "";
  const r = parse(); const qq = Object.fromEntries(r.q); delete qq.k; delete qq.page;
  return `<a class="chip on kchip" href="${link(r.route, r.id, qq)}" title="Bỏ lọc khâu">Dừng ở ${esc(s[1])}<span class="x" aria-hidden="true"></span></a>`;
}
function selbar() {
  if (!sel.size) return "";
  const ids = [...sel].join(",");
  return `<div class="selbar" role="region" aria-label="Thao tác với trợ lý đã chọn"><span>${sel.size} trợ lý đã chọn</span>
    <a class="btn sm pri" href="${link("upgrade", null, { ids })}" title="Chạy tối đa ${MAX_CONC} trợ lý cùng lúc">Upgrade (${sel.size})</a>
    <button type="button" class="btn sm ghost" data-clear>Bỏ chọn</button></div>`;
}

// ================= TRỢ LÝ: chi tiết =================
function pageAssistant({ id, q }) {
  const a = byId.get(id);
  if (!a) return head("Không thấy trợ lý", `Không có tài khoản <b>${esc(id)}</b> trong danh sách.`, `<a class="btn" href="#/assistants">Về danh sách Trợ lý</a>`);
  const b = a.broken;
  // chỉ nói việc cần làm khi chưa chat được; chi tiết lỗi để trong tooltip
  const hint = a.chatOk ? "" : b.k === "agent"
    ? (a.st === "none" ? "Chưa có Agent: Onboard để tạo." : a.st === "inactive" ? "Agent không hoạt động: bấm Repair." : "Chờ Agent khởi động xong.")
    : b.s === "bad" ? `Lỗi khâu ${b.label}: Onboard lại cán bộ này.` : `Chưa có dữ liệu khâu ${b.label}.`;
  const PL = { not_synced: ["none", "Chưa lấy key"], synced: ["warn", "Có key, chưa vào trợ lý"], applied: ["ok", "Đã gắn Plane"] };
  const last = (a.runs || [])[0] || RUNS.find((r) => r.staff_id === a.id);
  const mine = RUNS.filter((r) => r.staff_id === a.id);
  const all = q?.get("all") === "1", hp = +(q?.get("page")) || 1, shown = all ? mine.slice((hp - 1) * 20, hp * 20) : mine.slice(0, 6);
  const m30 = inWindow(mine, 0, 30 * DAY), p30 = inWindow(mine, 30 * DAY, 60 * DAY);
  const stWord = { active: ["okc", "Hoạt động"], inactive: ["bad", "Không hoạt động"], none: ["", "Chưa có"], starting: ["", "Đang khởi động"], unknown: ["", "Chưa rõ"] }[a.st];
  const m = a.memory;
  const nextItem = !a.chatOk
    ? { big: `Dừng ở ${b.label}`, title: hint, sub: b.error ? String(b.error).slice(0, 140) : "",
        ...(b.k === "agent" && a.st === "inactive" ? { act: ["Repair", `POST /openclaw/ops: repair ${a.id}`] } : b.k === "agent" && a.st === "starting" ? {} : { cta: ["Onboard lại", "#/onboard"] }) }
    : !a.agent_id ? { big: "Bản cũ", title: "Đang chạy bản cũ, chưa theo Agent nào.", sub: "Upgrade để nhận persona, MCP sửa ở Agent.", cta: ["Upgrade", link("upgrade", null, { ids: a.id })] }
    : { big: "Chat được", title: "5 khâu đều xong.", sub: last ? `Gần nhất: ${actionLabel(last.action)}, ${dmhm(last.started_at)}.` : "" };
  const tl = tiles(
    tile("Agent", a.agent_id ? ["Xem Agent", link("agent", a.agent_id)] : null, `<div class="bigrow"><b class="big txt ${stWord[0]}">${stWord[1]}</b></div>
      <p class="tsub">${a.since ? (a.st === "active" ? `Chạy được ${dur(NOW - ts(a.since))}` : `Ngừng từ ${dmhm(a.since)}`) : a.st === "inactive" ? "Tắt hơn 7 ngày, bot không trả lời" : ""}${a.agent_id ? `<br>${esc(a.agent_name || a.agent_id)} ${esc(a.agent_version || "")}` : a.noAgent ? "" : "<br>Bản cũ"}</p>`),
    tile("Bộ nhớ dài hạn", null, bigNum(a.st === "none" || m.used_pct == null ? "—" : pct(m.used_pct), null, "", a.memLvl || "")
      + (m.used_pct != null && a.st !== "none" ? `<span class="bar big2 ${a.memLvl || ""}"><i style="width:${Math.min(100, m.used_pct)}%"></i></span><p class="tsub">${m.used_bytes != null ? `${size(m.used_bytes)} trên ${size(m.capacity_bytes)}` : ""}</p>` : "")),
    tile("Thao tác 30 ngày", null, kpi2(`<b class="big">${m30.length}</b>`, cmpBlock(m30.length, p30.length, false, "30 ngày trước"), dayBars(m30, 30, "sm"))),
    insightCard("assistant:" + a.id, [nextItem, a.memLvl && { big: pct(m.used_pct), title: "bộ nhớ dài hạn đã dùng.", sub: "Từ 80% cần dọn bớt hoặc tăng dung lượng.", cta: null }]));
  const facts = [
    ["Agent", a.noAgent ? "—" : a.agent_id
      ? `<a href="${link("agent", a.agent_id)}" title="Persona, MCP sửa ở Agent, không sửa riêng từng trợ lý">${esc(a.agent_name || a.agent_id)}</a> <span class="faint">${esc(a.agent_version || "")}</span>`
      : `<a href="${link("upgrade", null, { ids: a.id })}" title="${esc(mask(a.img || ""))}">Bản cũ</a> <span class="faint">${esc(a.img ? mask(a.img).split(":")[1] || "" : "")}</span>`],
    ["Phòng ban", `<span title="${esc(a.department || "")}">${esc(a.dept || "—")}</span>`],
    ["Plane", a.plane ? `<a href="${link("plane", null, { q: a.id })}">${tag(...(PL[a.plane.state] || ["none", a.plane.state]))}</a>` : "—"],
  ];
  const acts = a.noAgent ? `<a class="btn pri" href="#/onboard">Onboard</a>`
    : `${act("Repair", `POST /openclaw/ops: repair ${a.id}`, "pri", 'title="Dựng lại Agent với phiên bản đang chạy"')}
       <a class="btn" href="${link("upgrade", null, { ids: a.id })}" title="Đổi sang phiên bản Agent khác">Upgrade</a>
       ${act("Reset", `POST /openclaw/ops: reset_openclaw ${a.id}`, "danger", 'title="Agent được xoá và tạo lại, trợ lý tạm gián đoạn. Bộ nhớ dài hạn vẫn giữ nguyên."')}`;
  return head(a.display_name, `${esc(a.id)}, <a href="${unitLink(a.unit)}">${unitLabel(a.unit)}</a>`, acts, `<a href="#/assistants">Trợ lý</a> / ${esc(a.display_name)}`)
    + tl + `<section class="card"><div class="sec"><div class="ch"><h2>Sẵn sàng chat</h2><span class="verdict ${a.chatOk ? "ok" : "bad"}">${a.chatOk ? "Chat được" : "Chưa chat được"}</span></div><div class="cb">${chain(a)}
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl></div></div>
      <div class="sec flush" id="lichsu"><div class="ch"><h2>${all ? `Tất cả thao tác (${mine.length})` : "Thao tác gần đây"}</h2>${mine.length > 6 ? (all ? `<a class="go" href="${link("assistant", a.id)}">Thu gọn</a>` : `<a class="go" href="${link("assistant", a.id, { all: 1 })}">Xem tất cả ${mine.length}</a>`) : ""}</div>
      ${mine.length ? `<div class="tw"><table class="t"><tbody>${shown.map((r) => `<tr><td class="nowrap muted">${dmhm(r.started_at)}</td><td><b style="font-weight:500">${esc(actionLabel(r.action))}</b></td><td>${resultTag(r.result)}</td></tr>`).join("")}</tbody></table>${all ? pager(mine.length, hp, 20) : ""}</div>` : `<div class="empty">Chưa có thao tác nào.</div>`}</div></section>`;
}

// ================= HOẠT ĐỘNG =================
const RANGES = [["24h", "24 giờ qua", DAY], ["7d", "7 ngày qua", 7 * DAY], ["30d", "30 ngày qua", 30 * DAY], ["all", "Toàn bộ", Infinity]];
function pageActivity({ q }) {
  const range = q.get("range") || "30d";
  const win = (RANGES.find((r) => r[0] === range) || RANGES[2])[2];
  const text = norm(q.get("q") || ""), action = q.get("action") || "", result = q.get("result") || "", hide = q.get("hide") === "1";
  const inWin = RUNS.filter((r) => NOW - ts(r.started_at) <= win);
  const list = inWin.filter((r) => (!text || norm(r.display_name).includes(text) || norm(r.staff_id).includes(text))
    && (!action || r.action === action) && (!result || r.result === result) && (!hide || r.action !== "hkd_remind"));
  const page = +q.get("page") || 1, SIZE = 20;
  const actions = [...new Set(RUNS.map((r) => r.action))].sort((x, y) => actionLabel(x).localeCompare(actionLabel(y), "vi"));
  const rows = list.slice((page - 1) * SIZE, page * SIZE).map((r) => `<tr ${r.staff_id && byId.has(r.staff_id) ? `data-href="${link("assistant", r.staff_id)}"` : ""}>
    <td class="nowrap muted">${dmhm(r.started_at)}</td><td><b style="font-weight:500">${esc(actionLabel(r.action))}</b></td><td>${whoRun(r)}</td>
    <td class="muted">${r.tenant ? unitLabel(r.tenant) : ""}</td><td>${resultTag(r.result)}</td></tr>`).join("");
  const nFail = inWin.filter((r) => r.result === "failed").length;
  const P = { "24h": 1, "7d": 7, "30d": 30 }[range] || 0, plabel = P === 1 ? "24 giờ trước" : `${P} ngày trước`;
  const prevW = P ? inWindow(RUNS, win, 2 * win) : null, failL = inWin.filter((r) => r.result === "failed");
  const rq = (extra) => { const qq = Object.fromEntries(q); delete qq.page; return link("activity", null, { ...qq, ...extra }); };
  const byA = {}; inWin.forEach((r) => (byA[r.action] = (byA[r.action] || 0) + 1));
  const tl = tiles(
    tile("Thao tác", null, kpi2(`<b class="big">${inWin.length}</b>`, P ? cmpBlock(inWin.length, prevW.length, false, plabel) : "", wkDots(inWin))),
    tile("Thất bại", ["Xem", rq({ result: "failed" })], kpi2(`<b class="big${nFail ? " bad" : ""}">${nFail}</b>`, P ? cmpBlock(nFail, prevW.filter((r) => r.result === "failed").length, true, plabel) : "", wkDots(failL, "red"))),
    tile("Theo loại thao tác", null, hbars(Object.entries(byA).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, n]) => [actionLabel(k), n, rq({ action: k })]))),
    insightCard("activity", [rateItem(inWin, prevW, plabel, rq({ result: "failed" }))]));
  return head("Hoạt động", "", AS_OF) + tl
    + `<section class="card"><div class="tools">${chips("result", result, [["", "Mọi kết quả", inWin.length], ["failed", "Thất bại", nFail, "bad"], ["success", "Thành công", inWin.filter((r) => r.result === "success").length, "ok"]])}<div class="filters">${search("q", q.get("q") || "", "Họ tên hoặc tài khoản")}${select("action", action, [["", "Mọi thao tác"], ...actions.map((x) => [x, actionLabel(x)])], "Thao tác")}${select("range", range, RANGES.map((r) => [r[0], r[1]]), "Khoảng thời gian")}
      <label class="nowrap fchk"><input type="checkbox" class="chk" data-param="hide" ${hide ? "checked" : ""}> Ẩn Nhắc hộ KD</label></div></div><div class="tw">${list.length ? `<table class="t"><thead><tr><th>Lúc</th><th>Thao tác</th><th>Trợ lý</th><th>Đơn vị</th><th>Kết quả</th></tr></thead><tbody>${rows}</tbody></table>${pager(list.length, page, SIZE)}`
      : `<div class="empty">Không có lần chạy nào trong ${esc((RANGES.find((r) => r[0] === range) || RANGES[2])[1]).toLowerCase()}. <a href="${link("activity", null, { range: "all" })}">Xem toàn bộ</a></div>`}</div></section>`;
}

// ================= AGENT =================
const agentsNote = () => D.errors.agents ? note("", `<div>Chưa kết nối được GitLab, Harbor. Danh sách lấy từ trợ lý đang chạy.</div>`) : "";
function pageAgents() {
  const rows = AGENTS.map((g) => `<tr data-href="${link("agent", g.id)}"><td><a class="who" href="${link("agent", g.id)}"><b>${esc(g.name)}</b>${g.name !== g.id ? `<span>${esc(g.id)}</span>` : ""}</a></td>
    <td>${[...g.versions].map(([v, n]) => `<span class="nowrap">${esc(v)} <span class="faint">${n}</span></span>`).join("<br>")}</td>
    <td class="muted">${[...g.units].map(unitLabel).join(", ")}</td>
    <td class="num"><a href="${link("assistants", null, { agent: g.id })}">${g.list.length}</a></td></tr>`).join("");
  const legacy = LEGACY.map((g) => { const [img, ver] = mask(g.img || "Không rõ").split(":"); const to = link("assistants", null, { agent: "img:" + (g.img || "") });
    return `<tr data-href="${to}"><td class="muted">${esc(img)}</td><td class="muted">${esc(ver || "")}</td><td class="muted">Bản cũ</td><td class="num"><a href="${to}">${g.list.length}</a></td></tr>`; }).join("");
  const legN = legacyCount(), noneN = A.filter((a) => a.noAgent).length, onAgent = A.length - legN - noneN;
  const multi = AGENTS.filter((g) => g.versions.size > 1);
  const tl = tiles(
    tile("Trợ lý theo Agent", null, hbars([...AGENTS.slice(0, 5).map((g) => [g.name, g.list.length, link("agent", g.id)]), ["Bản cũ", legN, link("assistants", null, { agent: "none" }), "muted"]]), "s6"),
    tile("Theo Agent hay bản cũ", null, bigNum(onAgent, A.length, "theo Agent") + segbar([["Theo Agent", onAgent, "blue", link("assistants")], ["Bản cũ", legN, "none", link("assistants", null, { agent: "none" })], ["Chưa có Agent", noneN, "start", link("assistants", null, { st: "none" })]], A.length)),
    insightCard("agents", [...multi.map((g) => ({ big: String(g.versions.size), title: `phiên bản ${g.name} đang chạy cùng lúc.`, sub: [...g.versions].map(([v, n]) => `${v}: ${n} trợ lý`).join(", ") + ".", cta: ["Upgrade cho đồng bộ", link("upgrade", null, { agent: g.id })] })), legacyItem()]));
  return head("Agent", "",
    `<button class="btn pri" disabled title="Cần đọc được GitLab">Tạo Agent</button>`) + tl
    + `<section class="card">${agentsNote()}<div class="tw"><table class="t"><thead><tr><th>Agent</th><th>Phiên bản đang chạy</th><th>Đơn vị</th><th class="num">Trợ lý</th></tr></thead><tbody>${rows}${legacy}</tbody></table></div></section>`;
}
function pageAgent({ id, q }) {
  const g = agentById.get(id);
  if (!g) return head("Không thấy Agent", `Không có trợ lý nào đang chạy Agent <b>${esc(id)}</b>.`, `<a class="btn" href="#/agents">Về danh sách Agent</a>`);
  const tab = q.get("tab") === "mcp" ? "mcp" : "users";
  const list = [...g.list].sort((x, y) => rank(x) - rank(y) || byName(x, y));
  const users = `<div class="tw"><table class="t"><thead><tr><th>Trợ lý</th><th>Đơn vị</th><th>Trạng thái</th><th>Phiên bản</th></tr></thead><tbody>${list.map((a) => `<tr data-href="${aLink(a)}"><td>${who(a)}</td><td class="muted">${unitLabel(a.unit)}</td><td>${statusTag(a)}</td><td class="muted">${esc(a.agent_version || "")}</td></tr>`).join("")}</tbody></table></div>`;
  const tabs = `<div class="seg" role="tablist">
    <a role="tab" href="${link("agent", g.id)}" class="${tab === "users" ? "on" : ""}">Trợ lý ${g.list.length}</a>
    <a role="tab" href="${link("agent", g.id, { tab: "mcp" })}" class="${tab === "mcp" ? "on" : ""}">MCP</a></div>`;
  const on = g.list.filter((a) => a.st === "active").length, off = g.list.filter((a) => a.st === "inactive").length;
  const aq = (st) => link("assistants", null, { agent: g.id, st });
  const gr = RUNS.filter((r) => g.list.some((a) => a.id === r.staff_id)), g30 = inWindow(gr, 0, 30 * DAY), gp = inWindow(gr, 30 * DAY, 60 * DAY);
  const tl = tiles(
    tile("Trạng thái", ["Xem", link("assistants", null, { agent: g.id })], bigNum(on, g.list.length, "hoạt động") + segbar([["Hoạt động", on, "ok", aq("")], ["Không hoạt động", off, "bad", aq("inactive")], ["Khác", g.list.length - on - off, "none", aq("")]], g.list.length)),
    tile("Phiên bản", ["Upgrade", link("upgrade", null, { agent: g.id })], hbars([...g.versions].map(([v, n]) => [v, n, link("assistants", null, { agent: g.id })]))),
    tile("Thao tác 30 ngày", ["Xem", link("activity", null, { range: "30d" })], kpi2(`<b class="big">${g30.length}</b>`, cmpBlock(g30.length, gp.length, false, "30 ngày trước"), wkDots(g30))),
    insightCard("agent:" + g.id, [off && { big: String(off), title: "trợ lý của Agent này không hoạt động.", sub: "Mở từng trợ lý rồi bấm Repair.", cta: ["Xem", aq("inactive")] },
      g.versions.size > 1 && { big: String(g.versions.size), title: "phiên bản đang chạy cùng lúc.", sub: [...g.versions].map(([v, n]) => `${v}: ${n}`).join(", ") + ".", cta: ["Upgrade cho đồng bộ", link("upgrade", null, { agent: g.id })] },
      { big: String(g.list.length), title: "trợ lý nhận thay đổi persona, MCP sửa ở đây khi Upgrade.", sub: "", cta: ["Sửa MCP", link("agent", g.id, { tab: "mcp" })] }]));
  return head(g.name, `${g.list.length} trợ lý đang chạy`,
    `<button class="btn" disabled title="Cần đọc được GitLab">Sửa persona</button><a class="btn pri" href="${link("upgrade", null, { agent: g.id })}">Upgrade</a>`,
    `<a href="#/agents">Agent</a> / ${esc(g.name)}`) + tl
    + `<section class="card">${tab === "mcp" ? mcpNote() : agentsNote()}<div class="tools tabs">${tabs}${tab === "mcp" ? mcpSub(g, q) : ""}</div>${tab === "mcp" ? mcpPanel(g, q) : users}</section>`;
}

// ================= AGENT: MCP (sửa theo image) =================
// Một bản nháp khối mcp.servers cho mỗi Agent. Bật/tắt, cấu hình từng MCP và JSON cùng sửa bản nháp này nên luôn khớp nhau.
// Lưu = PUT /agents/{id} (openclaw.json), GitLab build image mới, trợ lý nhận khi Upgrade.
const CAT = D.mcp_catalog || [];
const catById = new Map(CAT.map((m) => [m.id, m]));
// biến ${...} container có sẵn, theo agent_validator.py ALLOWED_ENV
const ENV_OK = new Set(["LITELLM_BASE_URL", "LITELLM_API_KEY", "MATRIX_HOMESERVER", "MATRIX_BOT_ID", "MATRIX_USER_ID", "MATRIX_DEVICE_NAME", "MATRIX_BOT_TOKEN",
  "PLANE_API_KEY", "PLANE_WORKSPACE_SLUG", "HANOIWORK_SYSOPENAPI_KEY", "HANOIWORK_USER_ID", "CALENDAR_AUTH_TOKEN", "CBT_API_KEY", "STAFF_ID"]);
const pretty = (o) => JSON.stringify(o, null, 2);
const mcpDraft = new Map();
function mcpState(id) {
  if (!mcpDraft.has(id)) mcpDraft.set(id, { base: "{}", text: "{}", open: new Set(), err: {}, ext: null });
  return mcpDraft.get(id);
}
function parseObj(text) {
  try {
    const o = JSON.parse(text);
    return o && typeof o === "object" && !Array.isArray(o) ? { ok: true, o } : { ok: false, err: "Gốc phải là object { }." };
  } catch (e) { return { ok: false, err: e.message }; }
}
function checkServers(text) {
  const p = parseObj(text);
  if (!p.ok) return { ok: false, errs: [`JSON lỗi: ${p.err}`], warns: [] };
  const errs = [], warns = [];
  for (const [k, v] of Object.entries(p.o)) if (!v || typeof v !== "object" || Array.isArray(v)) errs.push(`${k}: phải là object.`);
  const bad = [...new Set([...text.matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1]).filter((x) => !ENV_OK.has(x)))];
  if (bad.length) errs.push(`Biến không có trong container: ${bad.join(", ")}.`);
  if (/LANGFUSE_/.test(text)) errs.push("Không được chứa LANGFUSE_.");
  if (/aocagent/i.test(text)) errs.push("Không được chứa aocagent.");
  for (const [k, v] of Object.entries(p.o)) for (const [h, val] of Object.entries((v && v.headers) || {}))
    if (/key|token|authorization|secret/i.test(h) && typeof val === "string" && !val.includes("${")) warns.push(`${k}: ${h} có vẻ là khoá thật. Dùng \${TÊN_BIẾN}, khoá thật không được vào Git.`);
  return { ok: !errs.length, o: p.o, errs, warns };
}
function mcpChecks(st) {
  const c = checkServers(st.text);
  const li = (cls, t) => `<li class="${cls}">${esc(t)}</li>`;
  return `<ul class="checks">${c.ok ? li("ok", `JSON đúng, ${Object.keys(c.o).length} MCP.`) : ""}${c.errs.map((x) => li("bad", x)).join("")}${c.warns.map((x) => li("warn", x)).join("")}</ul>`;
}
function mcpFoot(g, st) {
  const c = checkServers(st.text), dirty = st.text.trim() !== st.base.trim();
  return `<span class="small ${dirty ? "" : "muted"}">${dirty ? "Có thay đổi chưa lưu" : "Chưa có thay đổi"}</span>
    ${dirty ? `<button type="button" class="btn sm" data-mcp-undo>Hoàn tác</button>` : ""}
    ${act("Lưu và build", `PUT /agents/${g.id}: ghi mcp.servers vào openclaw.json, build image mới. Trợ lý nhận khi Upgrade.`, "pri", dirty && c.ok ? "" : "disabled")}`;
}
const mcpNote = () => D.errors.agents ? note("", `<div>Chưa kết nối được GitLab nên chưa đọc được openclaw.json của Agent. Bản thiết kế bắt đầu từ khối trống.</div>`) : "";
const mcpSub = (g, q) => { const v = q.get("v") === "json" ? "json" : "form"; return `<div class="seg sm" role="tablist">
    <a role="tab" href="${link("agent", g.id, { tab: "mcp" })}" class="${v === "form" ? "on" : ""}">Bật/tắt</a>
    <a role="tab" href="${link("agent", g.id, { tab: "mcp", v: "json" })}" class="${v === "json" ? "on" : ""}">JSON</a></div>`; };
function mcpPanel(g, q) {
  const st = mcpState(g.id), view = q.get("v") === "json" ? "json" : "form";
  const c = checkServers(st.text), sv = c.o || {};
  const keys = Object.fromEntries(CAT.map((m) => [m.id, (D.key_defs || []).filter((k) => k.mcp_id === m.id).map((k) => k.label)]));
  const cfg = (mid, val, on) => !st.open.has(mid) ? "" : `<div class="cfg">
      <textarea class="code" data-mcp-cfg="${esc(mid)}" rows="${Math.min(14, pretty(val).split("\n").length + 1)}" spellcheck="false" ${on ? "" : "readonly"} aria-label="Cấu hình ${esc(mid)}">${esc(pretty(val))}</textarea>
      ${st.err[mid] ? `<p class="small bad">${esc(st.err[mid])}</p>` : on ? "" : `<p class="small muted">Bật để dùng và sửa cấu hình này.</p>`}</div>`;
  const row = (mid, name, meta, on, val) => `<li><label class="sw"><input type="checkbox" data-mcp-on="${esc(mid)}" ${on ? "checked" : ""} ${c.o ? "" : "disabled"} aria-label="Bật ${esc(name)}"><i></i></label>
      <span class="two"><b>${esc(name)}</b><span>${esc(meta)}</span></span>
      <button type="button" class="btn sm" data-mcp-open="${esc(mid)}" aria-expanded="${st.open.has(mid)}">${st.open.has(mid) ? "Đóng" : "Cấu hình"}</button>${cfg(mid, val, on)}</li>`;
  const ext = Object.keys(sv).filter((k) => !catById.has(k));
  const extForm = st.ext ? `<div class="cfg extform">
      <input class="field" id="mcpextid" placeholder="Tên MCP, ví dụ: calendar" value="${esc(st.ext.id)}" spellcheck="false">
      <textarea class="code" id="mcpexttext" rows="7" spellcheck="false" aria-label="Cấu hình MCP ngoài">${esc(st.ext.text)}</textarea>
      ${st.ext.err ? `<p class="small bad">${esc(st.ext.err)}</p>` : ""}
      <div class="row"><button type="button" class="btn sm pri" data-mcp-ext-add>Thêm</button><button type="button" class="btn sm" data-mcp-ext-cancel>Huỷ</button></div></div>` : "";
  const form = !c.o ? `<div class="cb"><p class="bad">JSON đang lỗi, sửa ở chế độ JSON trước.</p></div>` : `
    <ul class="mcpl">${CAT.map((m) => row(m.id, m.name, [m.id, keys[m.id].length ? `cần ${keys[m.id].join(", ")}` : ""].filter(Boolean).join(", "), !!sv[m.id], sv[m.id] || m.config)).join("")}</ul>
    <div class="qgroup"><h3>MCP ngoài danh mục <span class="faint">${ext.length}</span></h3>${st.ext ? "" : `<button type="button" class="btn sm" data-mcp-ext>Thêm MCP ngoài</button>`}</div>
    ${extForm}${ext.length ? `<ul class="mcpl">${ext.map((k) => row(k, k, "ngoài danh mục, tắt là xoá khỏi JSON", true, sv[k])).join("")}</ul>` : st.ext ? "" : `<p class="small muted pad">Chưa có.</p>`}`;
  const json = `<div class="cb">
      <div class="jsonbar"><span class="small muted">Khối <b>mcp.servers</b> trong openclaw.json</span>
        <span><button type="button" class="btn sm" data-mcp-fmt ${c.o ? "" : "disabled"}>Định dạng</button> <button type="button" class="btn sm" data-mcp-copy>Sao chép</button></span></div>
      <textarea class="code big" id="mcpjson" spellcheck="false" aria-label="JSON mcp.servers">${esc(st.text)}</textarea>
      <div id="mcpchecks">${mcpChecks(st)}</div></div>`;
  return `${view === "json" ? json : `<div class="formwrap">${form}</div>`}<div class="mcpfoot" id="mcpfoot">${mcpFoot(g, st)}</div>`;
}
function mcpApply(id, fn) {
  const st = mcpState(id), c = parseObj(st.text);
  if (!c.ok) return;
  fn(c.o, st); st.text = pretty(c.o); render();
}

// ================= TỔNG QUAN dạng bento (thử theo ảnh mẫu; bản một tờ giấy: ?v=1) =================
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

// ================= thẻ tóm tắt dạng bento, dùng chung mọi màn =================
// mỗi màn: hàng thẻ tóm tắt (số, biểu đồ nhỏ, so kỳ trước) + thẻ Nhận định, rồi thẻ chính. Bấm thẻ ra danh sách đã lọc.
const tile = (title, go, body, cls = "s3") => `<section class="bx ${cls}"><div class="bh"><h2>${title}</h2>${go ? `<a class="go" href="${go[1]}">${esc(go[0])}</a>` : ""}</div>${body}</section>`;
const tiles = (...xs) => `<div class="bento tiles">${xs.filter(Boolean).join("")}</div>`;
const bigNum = (n, of, note = "", cls = "") => `<div class="bigrow"><b class="big ${cls}">${n}${of != null ? `<small>/${of}</small>` : ""}</b>${note ? `<span class="small muted">${note}</span>` : ""}</div>`;
const kpi2 = (big, cmp, viz) => `<div class="k2"><div class="k2top">${big}${cmp || ""}</div>${viz || ""}</div>`;
function segbar(parts, total) {
  const t = total || parts.reduce((x, p) => x + p[1], 0) || 1, shown = parts.filter((p) => p[1]);
  return `<div class="segbar">${shown.map(([l, n, k]) => `<i class="${k}" style="width:${(n / t) * 100}%" title="${esc(l)}: ${n}"></i>`).join("")}</div>
    <ul class="legend">${shown.map(([l, n, k, h]) => `<li><a href="${h}"><span class="sw2 ${k}"></span><span>${esc(l)}</span><b>${n}</b></a></li>`).join("")}</ul>`;
}
function hbars(rows, unit = "") {
  const mx = Math.max(1, ...rows.map((r) => r[1]));
  return `<ul class="hbars">${rows.map(([l, n, h, k]) => `<li><a href="${h}"><span class="hl">${esc(l)}</span><b>${n}${unit}</b><span class="hb ${k || ""}"><i style="width:${(n / mx) * 100}%"></i></span></a></li>`).join("")}</ul>`;
}
// chấm theo thứ trong tuần: mỗi chấm một nhóm thao tác, ngày cao nhất tô đậm
function wkDots(list, cls = "") {
  const c = WD.map((_, i) => list.filter((x) => new Date(ts(x.started_at)).getDay() === i).length);
  const order = [1, 2, 3, 4, 5, 6, 0], top = Math.max(...c), per1 = Math.max(1, Math.ceil(top / 6)), pk = c.indexOf(top);
  return `<div class="dots ${cls}">${top ? `<span class="pill">Cao nhất: ${WD[pk]}</span>` : ""}<div class="dgrid">${order.map((i) => `<span class="dc${i === pk && top ? " pk" : ""}" title="${WD[i]}: ${c[i]}"><span class="st">${[...Array(Math.ceil(c[i] / per1))].map(() => "<i></i>").join("")}</span><small>${WD[i]}</small></span>`).join("")}</div></div>`;
}
// cột theo ngày: xám là thành công, phần đỏ là thất bại, ngày cao nhất tô đậm
function dayBars(list, P, cls = "") {
  const days = [...Array(P)].map((_, i) => { const d = new Date(NOW - (P - 1 - i) * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const per = days.map((d0) => { const l = list.filter((x) => { const t = ts(x.started_at); return t >= d0 && t < d0 + DAY; }); return [d0, l.length, l.filter((x) => x.result === "failed").length]; });
  const mx = Math.max(1, ...per.map((x) => x[1])), peak = per.reduce((m, x) => (x[1] > m[1] ? x : m), per[0]);
  const dd = (t) => { const d = new Date(t); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`; };
  return `<div class="dchart ${cls}" style="--n:${P}">${per.map(([d0, n, f]) => `<span class="dcol${n && d0 === peak[0] ? " pk" : ""}" title="${dd(d0)}: ${n} thao tác${f ? `, ${f} thất bại` : ""}">
      ${n && d0 === peak[0] ? `<span class="pill">${n}</span>` : ""}<i style="height:${(n / mx) * 100}%"><s style="height:${n ? (f / n) * 100 : 0}%"></s></i></span>`).join("")}</div>
    <div class="dx"><span>${dd(days[0])}</span><span>${dd(days[Math.floor(P / 2)])}</span><span>${dd(days[P - 1])}</span></div>`;
}
const cmpBlock = (n, m, lowerBetter, label) => { const d = n - m, good = lowerBetter ? d < 0 : d > 0; return `<span class="cmp"><span>so với ${label}</span><b class="${d === 0 ? "" : good ? "up" : "down"}">${signed(d)}</b></span>`; };
const inWindow = (list, from, to) => list.filter((x) => { const d = NOW - ts(x.started_at); return d >= from && d < to; });
// tỉ lệ thành công kỳ này so kỳ trước, kèm thao tác hay thất bại nhất
function rateItem(cur, prev, label, href, what = "Thao tác") {
  if (!cur.length) return null;
  const fl = (l) => l.filter((x) => x.result === "failed");
  const rc = ((cur.length - fl(cur).length) / cur.length) * 100, rp = prev && prev.length ? ((prev.length - fl(prev).length) / prev.length) * 100 : null;
  const by = {}; fl(cur).forEach((x) => (by[x.action] = (by[x.action] || 0) + 1));
  const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0];
  return { big: `${Math.round(rc)}%`, title: `${what} thành công${rp != null ? `, ${rc >= rp ? "tăng" : "giảm"} ${Math.abs(rc - rp).toFixed(1).replace(".", ",")} điểm so với ${label}` : ""}.`,
    sub: !top ? "Không có lần thất bại nào." : Object.keys(by).length === 1 ? (actionLabel(top[0]) === what ? `${top[1]} lần thất bại.` : `${top[1]} lần thất bại, đều ở ${actionLabel(top[0])}.`) : `${fl(cur).length} lần thất bại, nhiều nhất ở ${actionLabel(top[0])} (${top[1]} lần).`, cta: top ? ["Xem thất bại", href] : null };
}
// thẻ Nhận định: tính từ dữ liệu thật của màn, bấm vạch để đổi
const insState = {};
function insightCard(key, items, cls = "s3") {
  const list = items.filter(Boolean);
  if (!list.length) return "";
  const i = Math.min(insState[key] || 0, list.length - 1), it = list[i];
  const cta = it.cta ? `<a class="btn sm ilink" href="${it.cta[1]}">${esc(it.cta[0])}</a>` : it.act ? act(it.act[0], it.act[1], "sm ilink") : "";
  return `<section class="bx b-ins ${cls}"><span class="ilabel">Nhận định</span><b class="ibig${String(it.big).length > 5 ? " txt" : ""}">${esc(it.big)}</b><p class="ititle">${esc(String(it.title).replace(/\.$/, ""))}</p>${it.sub ? `<p class="isub">${esc(it.sub)}</p>` : ""}${cta}
    ${list.length > 1 ? `<div class="ipager" role="tablist">${list.map((_, j) => `<button type="button" role="tab" aria-selected="${j === i}" aria-label="Nhận định ${j + 1}" data-ins="${esc(key)}:${j}"></button>`).join("")}</div>` : ""}</section>`;
}
const legacyCount = () => A.filter((a) => !a.agent_id && !a.noAgent).length;
const legacyItem = () => { const n = legacyCount(); return n ? { big: String(n), title: "trợ lý đang chạy bản cũ, chưa theo Agent nào.", sub: "Sửa persona, MCP ở Agent không tới được các trợ lý này cho tới khi Upgrade.", cta: ["Upgrade", link("upgrade", null, { agent: "none" })] } : null; };
function pageOverview({ q }) {
  if (q.get("v") === "1") return pageOverviewSheet();
  const P = q.get("p") === "7" ? 7 : 30, win = P * DAY, rng = P === 7 ? "7d" : "30d";
  const cur = RUNS.filter((x) => NOW - ts(x.started_at) < win);
  const prev = RUNS.filter((x) => { const d = NOW - ts(x.started_at); return d >= win && d < 2 * win; });
  const failed = (l) => l.filter((x) => x.result === "failed");
  const total = A.length, okN = A.filter((a) => a.chatOk).length;

  const pc = (n) => Math.round((n / total) * 100);

  // chat được theo đơn vị
  const units = Object.keys(UNIT).map((u) => { const l = A.filter((a) => a.unit === u); return [u, l.filter((a) => a.chatOk).length, l.length]; }).filter((x) => x[2]).sort((x, y) => y[2] - x[2]);
  const chat = `<div class="bigrow"><b class="big">${okN}<small>/${total}</small></b><span class="badge">${pc(okN)}%</span></div>
    <ul class="ubars">${units.map(([u, o, t]) => `<li><a href="${link("assistants", null, { unit: u })}"><span>${esc(UNIT[u])}</span><b>${o}/${t}</b><span class="ubar"><i style="width:${(o / t) * 100}%"></i></span></a></li>`).join("")}</ul>`;

  const daily = dayBars(RUNS, P);
  const cmp = (n, m, lowerBetter) => cmpBlock(n, m, lowerBetter, `${P} ngày trước`);
  const opsCard = `<div class="kpi"><b class="big">${cur.length}</b>${wkDots(cur)}${cmp(cur.length, prev.length, false)}</div>`;
  const fc = failed(cur).length, fp = failed(prev).length;
  const failCard = `<div class="kpi"><b class="big${fc ? " bad" : ""}">${fc}</b>${wkDots(failed(cur), "red")}${cmp(fc, fp, true)}</div>`;

  // nhận định: tính từ dữ liệu thật, bấm vạch để đổi
  const ins = [rateItem(cur, prev, `${P} ngày trước`, link("activity", null, { result: "failed", range: rng })), legacyItem()];

  const card = (cls, title, go, body) => `<section class="bx ${cls}"><div class="bh"><h2>${title}</h2>${go || ""}</div>${body}</section>`;
  const seg = `<div class="seg dark" role="tablist"><a role="tab" href="${link("overview", null, { p: "7" })}" class="${P === 7 ? "on" : ""}">7 ngày</a><a role="tab" href="${link("overview")}" class="${P === 30 ? "on" : ""}">30 ngày</a></div>`;
  return head("Tổng quan", "", `${AS_OF}${seg}`)
    + `<div class="bento">
      ${card("b-chat", "Chat được", `<a class="go" href="${link("assistants", null, { st: "chat" })}">Xem</a>`, chat)}
      ${card("b-days", "Thao tác mỗi ngày", `<a class="go" href="${link("activity", null, { range: rng })}">Hoạt động</a>`, daily)}
      ${card("b-ops", "Thao tác", `<a class="go" href="${link("activity", null, { range: rng })}">Xem</a>`, opsCard)}
      ${card("b-fail", "Thất bại", `<a class="go" href="${link("activity", null, { result: "failed", range: rng })}">Xem</a>`, failCard)}
      ${insightCard("overview", ins, "")}
    </div>`;
}

// ================= UPGRADE =================
const upSel = new Set();
let upSeeded = "";
function pageUpgrade({ q }) {
  const seed = q.get("ids") || "";
  if (seed && seed !== upSeeded) { upSel.clear(); seed.split(",").forEach((x) => byId.has(x) && upSel.add(x)); upSeeded = seed; }
  const cand = filterAssistants(q).filter((a) => !a.noAgent).sort((x, y) => byName(x, y));
  const chosen = [...upSel].map((x) => byId.get(x)).filter(Boolean);
  const target = q.get("to") || "";
  const targets = [];
  for (const g of AGENTS) for (const v of g.versions.keys()) targets.push([`${g.id}|${v}`, g.name, v, [...g.units].map(unitLabel).join(", ")]);
  const legacyT = LEGACY.filter((g) => g.img).map((g) => [`img|${g.img}`, "Bản cũ", mask(g.img), ""]);
  const tgt = [...targets, ...legacyT].find((t) => t[0] === target);
  const fromCount = new Map(); chosen.forEach((a) => { const k = a.agent_id ? `${a.agent_name || a.agent_id} ${a.agent_version || ""}` : "Bản cũ"; fromCount.set(k, (fromCount.get(k) || 0) + 1); });
  const units = new Set(chosen.map((a) => a.unit));

  // Bố cục: 1 chọn phiên bản (gọn, trên cùng), 2 chọn trợ lý (bảng), 3 xem lại + nút Upgrade dính bên phải, luôn thấy khi cuộn.
  const only = q.get("only") === "1";
  const shown = only ? cand.filter((a) => upSel.has(a.id)) : cand;
  const tOpts = [["", "Chọn phiên bản đích"], ...targets.map(([v, name, ver, u]) => [v, `${name} ${ver}${u ? ` (${u})` : ""}`]), ...legacyT.map(([v, , ver]) => [v, `Bản cũ ${ver}`])];
  const step1 = `<section class="card step"><div class="ch"><h2><span class="no">1</span>Chọn phiên bản đích</h2></div><div class="cb">
    ${D.errors.openclaw_agents ? note("", `<div>Chưa kết nối được Harbor. Chỉ hiện phiên bản đang có trợ lý chạy.</div>`) : ""}
    <div class="filters">${select("to", target, tOpts, "Phiên bản đích")}</div></div></section>`;
  const step2 = `<section class="card step"><div class="ch"><h2><span class="no">2</span>Chọn trợ lý</h2><span class="small muted">${upSel.size} đã chọn</span></div>
    <div class="filters" style="padding:4px 20px 12px">${search("q", q.get("q") || "", "Họ tên hoặc tài khoản")}${select("agent", q.get("agent") || "", agentOptions(), "Agent hiện tại")}${select("unit", q.get("unit") || "", unitOptions(), "Đơn vị")}
      <label class="nowrap"><input type="checkbox" class="chk" data-param="only" ${only ? "checked" : ""}> Chỉ xem đã chọn</label>
      ${shown.length ? `<button type="button" class="btn sm" data-upall="${esc(shown.map((a) => a.id).join(","))}">Chọn cả ${shown.length} đang lọc</button>` : ""}${upSel.size ? `<button type="button" class="btn sm" data-upclear>Bỏ chọn</button>` : ""}</div>
    <div class="tw">${shown.length ? `<table class="t"><thead><tr><th></th><th>Trợ lý</th><th>Đang chạy</th><th>Đơn vị</th><th>Trạng thái</th></tr></thead><tbody>
    ${shown.map((a) => `<tr class="${upSel.has(a.id) ? "sel" : ""}"><td><input type="checkbox" class="chk" data-up="${esc(a.id)}" ${upSel.has(a.id) ? "checked" : ""} aria-label="Chọn ${esc(a.display_name)}"></td><td>${who(a)}</td><td>${agentCell(a)}</td><td class="muted">${unitLabel(a.unit)}</td><td>${statusTag(a, false)}</td></tr>`).join("")}
    </tbody></table>` : `<div class="empty">${only ? "Chưa chọn trợ lý nào." : "Không có trợ lý nào khớp bộ lọc."}</div>`}</div></section>`;
  const ready = upSel.size && tgt;
  const pick = (a) => `<li><button type="button" data-unup="${esc(a.id)}" title="Bỏ chọn ${esc(a.display_name)}" aria-label="Bỏ chọn ${esc(a.display_name)}, ${esc(a.id)}"><span class="two"><b>${esc(a.display_name)}</b><span>${esc(a.id)}</span></span><span class="x" aria-hidden="true"></span></button></li>`;
  const run = chosen.slice(0, MAX_CONC), wait = chosen.slice(MAX_CONC);
  const step3 = `<aside class="card step upside"><div class="ch"><h2><span class="no">3</span>Xem lại và Upgrade</h2></div><div class="cb">
    <dl class="kv"><dt>Sang</dt><dd>${tgt ? `<b>${esc(tgt[1])} ${esc(tgt[2])}</b>` : `<span class="faint">Chưa chọn</span>`}</dd>
      <dt>Đang chạy</dt><dd>${!fromCount.size ? "—" : fromCount.size === 1 ? esc([...fromCount.keys()][0]) : `<span title="${esc([...fromCount].map(([k, n]) => `${k}: ${n}`).join(", "))}">${fromCount.size} phiên bản khác nhau</span>`}</dd>
      <dt>Chạy ngay</dt><dd>${upSel.size ? `${run.length} trợ lý` : "—"}</dd>
      <dt>Chờ</dt><dd>${wait.length ? `${wait.length} trợ lý` : "Không"}</dd></dl>
    ${run.length ? `<p class="plabel">Chạy ngay, tối đa ${MAX_CONC}</p><ul class="picks">${run.map(pick).join("")}</ul>` : `<p class="faint small" style="margin:12px 0 0">Chọn trợ lý ở bước 2.</p>`}
    ${wait.length ? `<p class="plabel">Chờ: xong trợ lý nào thì trợ lý kế tiếp chạy</p><ul class="picks wait">${wait.map(pick).join("")}</ul>` : ""}
    ${units.size > 1 ? `<div style="margin-top:12px">${note("", "Đang chọn trợ lý của nhiều đơn vị.")}</div>` : ""}</div>
    <div class="upgo">${act(`Upgrade ${upSel.size} trợ lý`, `POST /openclaw/upgrade (max_concurrency=${MAX_CONC}): ${upSel.size} trợ lý sang ${tgt ? tgt[1] + " " + tgt[2] : "?"}`, "pri", ready ? "" : "disabled")}
    ${!ready ? `<p class="faint small">${!tgt && !upSel.size ? "Chọn phiên bản đích và trợ lý." : !tgt ? "Chọn phiên bản đích ở bước 1." : "Chọn trợ lý ở bước 2."}</p>` : ""}</div></aside>`;
  return head("Upgrade", "") + `<div class="upgrid"><div class="stack">${step1}${step2}</div>${step3}</div>`;
}

// ================= THÊM TRỢ LÝ (Onboard) =================
function pageOnboard({ q }) {
  const mode = q.get("mode") === "one" ? "one" : "excel";
  const seg = `<div class="seg" role="tablist"><a role="tab" href="${link("onboard", null, { mode: "excel" })}" class="${mode === "excel" ? "on" : ""}">Từ Excel AD</a><a role="tab" href="${link("onboard", null, { mode: "one" })}" class="${mode === "one" ? "on" : ""}">Từng người</a></div>`;
  const depts = D.org_units.filter((u) => u.level >= 1).slice(0, 200);
  const body1 = mode === "excel"
    ? `<div class="drop"><b>Kéo file Excel danh sách AD vào đây</b><br><span class="small">hoặc <a href="#" data-act="POST /ad-onboard/upload">chọn file</a>. Đọc các cột AD Account, Họ và tên, Chức vụ, Đơn vị công tác.</span></div>
       <div class="form" style="margin-top:14px"><div><label for="ob-c">Số người chạy cùng lúc</label><select id="ob-c"><option>3</option><option>5</option><option>10</option></select></div></div>`
    : `<div class="form">
        <div><label for="ob-s">Danh xưng</label><select id="ob-s"><option>anh/chị</option><option>anh</option><option>chị</option></select></div>
        <div><label for="ob-u">Tài khoản AD</label><input id="ob-u" placeholder="ví dụ nva.han"></div>
        <div class="full"><label for="ob-n">Họ và tên</label><input id="ob-n"></div>
        <div class="full"><label for="ob-d">Phòng ban</label><select id="ob-d"><option value="">Chọn phòng ban</option>${depts.map((u) => `<option>${esc(u.name)}</option>`).join("")}</select></div>
        <div><label for="ob-r">Vai trò</label><select id="ob-r"><option>Cấp Chuyên viên</option><option>Cấp Quản lý</option><option>Cấp Lãnh đạo</option></select></div>
        <div><label for="ob-t">Chức danh</label><input id="ob-t"></div>
      </div>`;
  const agentSel = `<div class="form"><div><label for="ob-a">Agent</label><select id="ob-a"><option value="">Chọn Agent</option>${AGENTS.map((g) => `<option>${esc(g.name)}</option>`).join("")}</select></div>
     <div><label for="ob-v">Phiên bản</label><select id="ob-v"><option>Chọn phiên bản</option>${[...new Set(AGENTS.flatMap((g) => [...g.versions.keys()]))].map((v) => `<option>${esc(v)}</option>`).join("")}</select></div></div>
     ${D.errors.openclaw_agents ? `<p class="small muted" style="margin:10px 0 0">Danh sách Agent đang suy ra từ trợ lý đang chạy vì chưa đọc được Harbor.</p>` : ""}`;
  const obL = RUNS.filter((r) => r.action === "onboard" || r.action === "ad_onboard"), ob30 = inWindow(obL, 0, 30 * DAY), obP = inWindow(obL, 30 * DAY, 60 * DAY);
  const bad = A.filter((a) => a.reason === "onboard");
  const tl = tiles(
    tile("Onboard 30 ngày", ["Xem", link("activity", null, { action: "onboard", range: "30d" })], kpi2(`<b class="big">${ob30.length}</b>`, cmpBlock(ob30.length, obP.length, false, "30 ngày trước"), wkDots(ob30))),
    tile(REASON.onboard, ["Xem", link("assistants", null, { st: "onboard" })], bigNum(bad.length, null, "trợ lý", bad.length ? "bad" : "") + `<ul class="mini-list">${bad.slice(0, 3).map((a) => `<li>${who(a)}</li>`).join("")}</ul>`),
    tile("Khâu hay lỗi", null, hbars(LINKS.map(([k, l], i) => [l, A.filter((a) => a.chain[i].s === "bad").length, link("assistants", null, { k }), "bad"]))),
    insightCard("onboard", [rateItem(ob30, obP, "30 ngày trước", link("activity", null, { action: "onboard", result: "failed", range: "30d" }), "Onboard")]));
  return head("Thêm trợ lý", "", "", `<a href="#/assistants">Trợ lý</a> / Thêm trợ lý`) + tl
    + `<section class="card split2"><div class="col">${sec(`<span class="no">1</span>Cán bộ`, seg + body1, "step")}${sec(`<span class="no">2</span>Agent và phiên bản`, agentSel, "step")}</div>
       <div class="col side">${sec(`<span class="no">3</span>Xem lại và Onboard`, `<dl class="kv"><dt>Cán bộ</dt><dd class="faint">${mode === "excel" ? "Chưa có file" : "Chưa nhập"}</dd><dt>Agent</dt><dd class="faint">Chưa chọn</dd></dl>
         <div style="margin-top:14px">${act("Bắt đầu Onboard", mode === "excel" ? "POST /ad-onboard/upload → aoc.ADOnboardBatchWorkflow" : "POST /onboard → aoc.OnboardWorkflow", "pri", "disabled")}</div>`, "step")}</div></section>`;
}

// ================= MCP =================
const MCP_ST = { ok: ["ok", "Hoạt động"], degraded: ["warn", "Gọi lỗi"], down: ["bad", "Không kết nối"], unknown: ["none", "Chưa kiểm"] };
function mcpEvent(e) {
  const d = e.detail || {};
  if (e.kind === "down" || e.kind === "degraded") return [e.kind === "down" ? "bad" : "warn", e.kind === "down" ? "Mất kết nối" : "Gọi tool lỗi", [d.error, d.failures ? `${d.failures} lần liên tiếp` : ""].filter(Boolean).join(". ")];
  if (e.kind === "recovered") return ["ok", "Đã hồi phục", d.was === "down" ? "Trước đó: không kết nối" : d.was === "degraded" ? "Trước đó: gọi lỗi" : ""];
  if (e.kind === "tool_added") return [d.risky ? "bad" : "warn", "Có tool mới", d.risky ? "Có tool mới có thể ghi hoặc xoá" : `Thêm ${(d.tools || []).length} tool`];
  if (e.kind === "tool_removed") return ["warn", "Tool biến mất", `Mất ${(d.tools || []).length} tool`];
  return ["none", e.kind, ""];
}
function pageMcp({ q }) {
  const open = q.get("open") || "";
  const items = D.mcp.items, ev = D.mcp.events || [];
  const rows = items.map((i) => {
    const [k, l] = MCP_ST[i.status] || MCP_ST.unknown;
    const mine = ev.filter((e) => e.mcp_id === i.id);
    const writes = i.tools.filter((t) => !t.read_only).length;
    const detail = open === i.id ? `<tr class="detail"><td colspan="6"><div class="grid g-2" style="padding:6px 0">
        <div><p style="margin:0 0 10px">${esc(i.description)}</p>
          <p class="small muted" style="margin:0 0 8px">${i.tools_count} tool${writes ? `, trong đó ${writes} tool có thể ghi hoặc xoá dữ liệu` : ""}</p>
          <div class="toolset">${i.tools.map((t) => `<span class="${t.read_only ? "" : "w"}" title="${t.read_only ? "Chỉ đọc" : "Có thể ghi hoặc xoá"}">${esc(t.name)}</span>`).join("") || `<span class="faint">Chưa liệt kê được tool</span>`}</div></div>
        <div>${i.agents_error ? note("", `<div>Chưa biết Agent nào dùng MCP này.</div>`) : ""}
          <p class="small muted" style="margin:0 0 6px">Sự kiện của MCP này</p>${mine.length ? mine.map((e) => { const [kk, ll, ss] = mcpEvent(e); return `<div style="padding:4px 0">${tag(kk, ll)} <span class="faint small">${dmhm(e.created_at)}</span><div class="small muted">${esc(ss)}</div></div>`; }).join("") : `<span class="faint small">Chưa có sự kiện.</span>`}</div></div></td></tr>` : "";
    return `<tr data-open="${esc(i.id)}" style="cursor:pointer" aria-expanded="${open === i.id}"><td><span class="two"><b>${esc(i.name)}</b><span>${esc(i.id)}</span></span></td><td>${tag(k, l)}</td>
      <td class="num">${i.latency_ms == null ? "—" : i.latency_ms < 1000 ? i.latency_ms + " ms" : String((i.latency_ms / 1000).toFixed(1)).replace(".", ",") + " s"}</td>
      <td>${i.last_checked_at ? `${dmhm(i.last_checked_at)} <span class="faint">${ago(i.last_checked_at)}</span>` : `<span class="faint">Chưa kiểm</span>`}</td>
      <td class="num">${i.tools_count}</td><td>${i.agents_error ? `<span class="tag warn" title="${esc(i.agents_error)}">Chưa biết</span>` : `${i.agents.length} Agent, ${i.bots_total} trợ lý`}</td></tr>${detail}`;
  }).join("");
  const okM = items.filter((i) => i.status === "ok").length, tools = items.reduce((x, i) => x + i.tools_count, 0), writes = items.reduce((x, i) => x + i.tools.filter((t) => !t.read_only).length, 0);
  const short = (i) => i.name.split(" — ")[0];
  const tl = tiles(
    tile("Trạng thái", null, bigNum(okM, items.length, "hoạt động") + segbar(Object.entries(MCP_ST).map(([k, [kind, l]]) => [l, items.filter((i) => (i.status || "unknown") === k).length, kind, link("mcp", null, { open: (items.find((i) => (i.status || "unknown") === k) || {}).id })]), items.length)),
    tile("Độ trễ", null, hbars(items.filter((i) => i.latency_ms != null).sort((x, y) => y.latency_ms - x.latency_ms).map((i) => [short(i), i.latency_ms, link("mcp", null, { open: i.id })]), " ms")),
    tile("Tool", null, bigNum(tools, null, "tool") + `<p class="tsub">${writes ? `${writes} tool có thể ghi hoặc xoá dữ liệu.` : "Tất cả chỉ đọc."}</p>`),
    insightCard("mcp", [...items.filter((i) => i.status !== "ok").map((i) => ({ big: short(i), title: `${(MCP_ST[i.status] || MCP_ST.unknown)[1]}.`, sub: "Trợ lý dùng MCP này có thể mất tool dù Agent vẫn hoạt động.", cta: ["Xem", link("mcp", null, { open: i.id })] })),
      okM === items.length && { big: `${okM}/${items.length}`, title: "MCP đều hoạt động.", sub: "" }]));
  return head("MCP", "", `<span class="asof">Kiểm lúc ${full(D.mcp.checked_at)}</span>`) + tl
    + `<section class="card"><div class="tw"><table class="t"><thead><tr><th>MCP</th><th>Trạng thái</th><th class="num">Độ trễ</th><th>Lần kiểm gần nhất</th><th class="num">Tool</th><th>Đang được dùng</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

// ================= KHOÁ RIÊNG =================
function pageKeys({ q }) {
  const defs = D.key_defs;
  const text = norm(q.get("q") || ""), f = q.get("f") || "";
  const all = A.filter((a) => a.keys);
  const missing = (a) => defs.some((k) => a.keys[k.key] === false), unknown = (a) => defs.some((k) => a.keys[k.key] == null);
  const list = all.filter((a) => (!text || norm(a.display_name).includes(text) || norm(a.id).includes(text)) && (!f || (f === "missing" ? missing(a) : unknown(a)))).sort(byName);
  const page = +q.get("page") || 1, SIZE = 20;
  const cell = (v) => (v === true ? tag("ok", "Đã có") : v === false ? tag("warn", "Chưa có") : tag("none", "Không rõ"));
  const nMiss = all.filter(missing).length, nUnk = all.filter(unknown).length, nFull = all.filter((a) => !missing(a) && !unknown(a)).length;
  const tl = tiles(
    tile("Đủ khoá", null, bigNum(nFull, all.length, "cán bộ") + segbar([["Đủ", nFull, "ok", link("keys")], ["Thiếu khoá", nMiss, "warn", link("keys", null, { f: "missing" })], ["Không kiểm được", nUnk, "none", link("keys", null, { f: "unknown" })]], all.length)),
    tile("Thiếu theo khoá", null, hbars(defs.map((k) => [k.label, all.filter((a) => a.keys[k.key] === false).length, link("keys", null, { f: "missing" }), "warn"])), "s6"),
    insightCard("keys", [D.k8s && !D.k8s.available && { big: String(nUnk), title: "cán bộ chưa kiểm được khoá.", sub: "AOC đang chạy ngoài hệ thống thật nên chưa đọc được khoá.", cta: null },
      nMiss && { big: String(nMiss), title: "cán bộ thiếu khoá.", sub: "Trợ lý của họ không gọi được MCP cần khoá đó.", cta: ["Xem", link("keys", null, { f: "missing" })] }]));
  return head("Khoá riêng", "", `${act("Xuất CSV", "Xuất CSV từ GET /secret-keys")}`) + tl
    + `<section class="card"><div class="tools">${chips("f", f, [["", "Tất cả", all.length], ["missing", "Thiếu khoá", all.filter(missing).length, "warn"], ["unknown", "Không kiểm được", all.filter(unknown).length, "none"]])}<div class="filters">${search("q", q.get("q") || "", "Họ tên hoặc tài khoản")}</div></div><div class="tw"><table class="t"><thead><tr><th>Cán bộ</th><th>Đơn vị</th>${defs.map((k) => `<th title="MCP ${esc(k.mcp_name)}. ${k.scope === "system" ? "Dùng chung toàn hệ thống" : "Theo từng cán bộ"}">${esc(k.label)}</th>`).join("")}</tr></thead><tbody>
      ${list.slice((page - 1) * SIZE, page * SIZE).map((a) => `<tr data-href="${aLink(a)}"><td>${who(a)}</td><td class="muted">${unitLabel(a.unit)}</td>${defs.map((k) => `<td>${cell(a.keys[k.key])}</td>`).join("")}</tr>`).join("")}
    </tbody></table>${pager(list.length, page, SIZE)}</div></section>`;
}

// ================= PLANE =================
const plSel = new Set();
function pagePlane({ q }) {
  const PL = { not_synced: ["none", "Chưa lấy key"], synced: ["warn", "Có key, chưa vào trợ lý"], applied: ["ok", "Đã gắn Plane"] };
  const f = q.get("f") || "", text = norm(q.get("q") || "");
  const rows = D.plane.filter((p) => (!f || p.state === f) && (!text || norm(p.display_name).includes(text) || norm(p.staff_id).includes(text)));
  const c = (s) => D.plane.filter((p) => p.state === s).length;
  const dis = plSel.size ? "" : "disabled ";
  const lastSync = D.plane.map((x) => ts(x.synced_at)).filter(Boolean).sort((x, y) => y - x)[0];
  const tl = tiles(
    tile("Kết nối Plane", null, bigNum(c("applied"), D.plane.length, "đã gắn") + segbar([["Đã gắn Plane", c("applied"), "ok", link("plane", null, { f: "applied" })], ["Có key, chưa vào trợ lý", c("synced"), "warn", link("plane", null, { f: "synced" })], ["Chưa lấy key", c("not_synced"), "none", link("plane", null, { f: "not_synced" })]], D.plane.length), "s6"),
    tile("Lấy key gần nhất", null, bigNum(lastSync ? ddmm(lastSync) : "—", null, lastSync ? ago(lastSync) : "") + `<p class="tsub">${D.plane.filter((x) => x.synced_at && NOW - ts(x.synced_at) < 30 * DAY).length} trợ lý lấy key trong 30 ngày.</p>`),
    insightCard("plane", [c("synced") && { big: String(c("synced")), title: "trợ lý có key nhưng chưa vào trợ lý.", sub: "Áp dụng thì trợ lý khởi động lại để nạp Plane.", cta: ["Xem", link("plane", null, { f: "synced" })] },
      c("not_synced") && { big: String(c("not_synced")), title: "trợ lý chưa lấy key Plane.", sub: "Chọn rồi bấm Lấy key, trợ lý không khởi động lại.", cta: ["Xem", link("plane", null, { f: "not_synced" })] }]));
  return head("Plane", "",
      act(`Lấy key (${plSel.size})`, "POST /plane/sync → aoc.SyncPlaneKeysWorkflow", "", dis + 'title="Không khởi động lại trợ lý"')
      + act(`Áp dụng (${plSel.size})`, "POST /plane/onboard → aoc.OnboardPlaneWorkflow", "danger", dis + 'title="Trợ lý khởi động lại để nạp Plane"')) + tl
    + `<section class="card"><div class="tools">${chips("f", f, [["", "Tất cả", D.plane.length], ["not_synced", "Chưa lấy key", c("not_synced"), "none"], ["synced", "Có key, chưa vào trợ lý", c("synced"), "warn"], ["applied", "Đã gắn Plane", c("applied"), "ok"]])}<div class="filters">${search("q", q.get("q") || "", "Họ tên hoặc tài khoản")}</div></div><div class="tw"><table class="t"><thead><tr><th><input type="checkbox" class="chk" data-plall="${esc(rows.map((p) => p.staff_id).join(","))}" ${rows.length && rows.every((p) => plSel.has(p.staff_id)) ? "checked" : ""} aria-label="Chọn cả ${rows.length} trợ lý đang lọc"></th><th>Trợ lý</th><th>Trạng thái Plane</th><th>Email Plane</th><th>Workspace</th><th>Lấy key lúc</th></tr></thead><tbody>
      ${rows.map((p) => { const a = byId.get(p.staff_id); const [k, l] = PL[p.state] || ["none", p.state]; return `<tr class="${plSel.has(p.staff_id) ? "sel" : ""}" ${a ? `data-href="${aLink(a)}"` : ""}><td><input type="checkbox" class="chk" data-pl="${esc(p.staff_id)}" ${plSel.has(p.staff_id) ? "checked" : ""} aria-label="Chọn"></td><td>${a ? who(a) : esc(p.display_name)}</td><td>${tag(k, l)}</td><td class="muted">${esc(p.plane_email || "—")}</td><td class="muted">${esc(p.workspace_slug || "—")}</td><td class="muted">${p.synced_at ? dmhm(p.synced_at) : "—"}</td></tr>`; }).join("")}
    </tbody></table></div></section>`;
}

// ================= TÀI KHOẢN CHAT (Provision) =================
function pageMatrix() {
  const okAt = (i) => A.filter((a) => a.chain[i].s === "ok").length, badAt = (i) => A.filter((a) => a.chain[i].s === "bad").length;
  const kt = (i, k) => segbar([["Xong", okAt(i), "ok", link("assistants")], ["Lỗi", badAt(i), "bad", link("assistants", null, { k })], ["Chưa rõ", A.length - okAt(i) - badAt(i), "none", link("assistants", null, { k })]], A.length);
  const tl = tiles(
    tile("Tài khoản chat", ["Xem", link("assistants", null, { k: "account" })], bigNum(okAt(0), A.length, "đã có") + kt(0, "account"), "s4"),
    tile("Bot", ["Xem", link("assistants", null, { k: "bot" })], bigNum(okAt(1), A.length, "đã có") + kt(1, "bot"), "s4"),
    insightCard("matrix", [badAt(0) && { big: String(badAt(0)), title: "trợ lý lỗi khâu Tài khoản chat.", sub: "Thử Onboard lại trước, chỉ tạo bằng tay khi Onboard vẫn lỗi.", cta: ["Xem", link("assistants", null, { k: "account" })] },
      badAt(1) && { big: String(badAt(1)), title: "trợ lý lỗi khâu Bot.", sub: "Thử Onboard lại trước.", cta: ["Xem", link("assistants", null, { k: "bot" })] }], "s4"));
  return head("Tài khoản chat", "", "") + tl
    + card("Tạo tài khoản", `<div class="form"><div><label for="m1">Tài khoản quản trị Synapse</label><input id="m1" value="admin"></div><div><label for="m2">Mật khẩu quản trị</label><input id="m2" type="password"></div>
       <div><label for="m3">Tài khoản cán bộ</label><input id="m3" placeholder="ví dụ anhlq"></div><div><label for="m4">Mật khẩu cán bộ</label><input id="m4" type="password"></div></div>
       <div style="margin-top:16px">${act("Tạo tài khoản cán bộ và bot", "POST /provision/matrix-users", "pri")}</div>`);
}

// ================= BẢN ĐỒ CHỨC NĂNG =================
const MAP = [
  ["overview", "Tổng quan", "Ai chat được, ai cần xử lý", [["GET", "/openclaw/runtime"], ["GET", "/openclaw/staff"], ["GET", "/ops/events/runs"], ["SSE", "/ops/events/stream (5 khâu khi onboard)"]], ["aoc.OpenClawOpsWorkflow (nút Repair)"]],
  ["assistants", "Trợ lý", "Danh sách để xem; chọn nhiều để Upgrade", [["GET", "/openclaw/runtime"], ["GET", "/openclaw/staff"]], []],
  ["assistant", "Trợ lý, chi tiết", "Chỉ Repair, Upgrade, Reset; không sửa cấu hình riêng", [["GET", "/openclaw/runtime"], ["GET", "/ops/events/runs?staff_id="], ["GET", "/plane/status"], ["GET", "/secret-keys"], ["POST", "/openclaw/ops (1 trợ lý mỗi lần)"]], ["aoc.OpenClawOpsWorkflow (repair, reset)"]],
  ["activity", "Hoạt động", "Ai làm gì, lúc nào, kết quả cuối", [["GET", "/ops/events/runs"]], ["Mọi workflow ghi aoc.ops_event"]],
  ["agents", "Agent", "Nơi duy nhất sửa persona, MCP, cấu hình (theo image)", [["GET", "/agents"], ["POST", "/agents"], ["PUT", "/agents/{id}"], ["GET", "/agents/{id}/build"], ["POST", "/agents/{id}/upgrade-base"], ["GET", "/agents/mcp-catalog"], ["GET", "/llm/models"]], ["Build qua GitLab CI, image lên Harbor"]],
  ["upgrade", "Upgrade", "Đổi phiên bản cho nhiều trợ lý, 5 trợ lý cùng lúc", [["GET", "/openclaw/agents"], ["GET", "/openclaw/images"], ["POST", "/openclaw/upgrade (max_concurrency=5)"]], ["aoc.UpgradeOpenClawFleet (semaphore 5 chỗ)"]],
  ["onboard", "Thêm trợ lý", "Tạo 5 khâu cho cán bộ", [["POST", "/ad-onboard/upload"], ["GET", "/ad-onboard/{batch}"], ["POST", "/onboard"], ["GET", "/org-units"]], ["aoc.ADOnboardBatchWorkflow", "aoc.ADOnboardWorkflow", "aoc.OnboardWorkflow"]],
  ["mcp", "MCP", "Công cụ trợ lý gọi tới có chạy không", [["GET", "/mcp/health"]], ["aoc.McpHealthProbeWorkflow (định kỳ)"]],
  ["keys", "Khoá riêng", "Cán bộ nào có khoá nào", [["GET", "/secret-keys"]], []],
  ["plane", "Plane", "Lấy key và gắn Plane", [["GET", "/plane/status"], ["POST", "/plane/sync"], ["POST", "/plane/onboard"]], ["aoc.SyncPlaneKeysWorkflow", "aoc.OnboardPlaneWorkflow"]],
  ["matrix", "Tài khoản chat", "Tạo tài khoản chat bằng tay", [["POST", "/provision/matrix-users"]], []],
];
const MAP_OUT = [
  ["Hộ kinh doanh (mini app iHanoi)", [["POST", "/hkd/login"], ["POST", "/hkd/remind"], ["POST", "/hkd/internalRemind"], ["POST", "/hkd/internalSigning"], ["GET", "/hkd/authz"]], ["aoc.HKDLoginWorkflow", "aoc.HKDRemindWorkflow", "aoc.HKDSweepIdleWorkflow", "aoc.HKDInternalRemindWorkflow", "aoc.HKDInternalSigningWorkflow", "aoc.HKDObligationRemindWorkflow", "aoc.HKDStatusGreetingWorkflow", "aoc.HKDTxoFirstRefreshWorkflow", "aoc.HKDOpenAppWorkflow", "aoc.HKDRemoveEvictedWorkflow"]],
  ["Danh sách được dùng bot", [["GET", "/agent/gating"], ["GET", "/agent/bots/{id}/gating"], ["PUT", "/agent/bots/{id}/gating"], ["POST", "/agent/gating/import"]], ["aoc.ImportBotGatingWorkflow"]],
  ["Phiên chat", [["POST", "/matrix/sessions"]], ["aoc.CreateSessionWorkflow"]],
];
const DESIGNER_ONLY = ["Playground: thử phiên bản trên sandbox", "Hộ kinh doanh: pod, sổ chỗ, Upgrade pod", "MCP: gọi mẫu, phạm vi theo phiên bản", "Hoạt động: cột Người làm, Mô tả", "Đăng nhập chọn tenant, chuông thông báo"];
function pageMap() {
  const api = (l) => `<ul>${l.map(([m, p]) => `<li><span class="m">${m}</span>${esc(p)}</li>`).join("")}</ul>`;
  const wf = (l) => (l.length ? `<ul>${l.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : `<span class="faint small">Không chạy workflow</span>`);
  const apis = new Set([...MAP, ...MAP_OUT.map((x) => [0, 0, 0, x[1]])].flatMap((x) => x[3].map(([m, pth]) => m + pth.split(" ")[0])));
  const wfs = new Set([...MAP.flatMap((x) => x[4]), ...MAP_OUT.flatMap((x) => x[2])].filter((w) => w.startsWith("aoc.")).map((w) => w.split(" ")[0]));
  const tl = tiles(
    tile("Màn hình", null, bigNum(MAP.length, null, "màn")),
    tile("API", null, bigNum(apis.size, null, "đường dẫn")),
    tile("Workflow", null, bigNum(wfs.size, null, "workflow")),
    insightCard("map", [{ big: String(DESIGNER_ONLY.length), title: "tính năng đã có trên giao diện nhưng chưa có API", sub: DESIGNER_ONLY.slice(0, 2).join("; ") + ".", cta: null }]));
  return head("Bản đồ chức năng", "", "") + tl
    + `<section class="card"><div class="sec flush"><div class="cb"><div class="map"><div class="hd">Màn hình</div><div class="hd">API (aoc_api)</div><div class="hd">Workflow (aoc_workflow)</div>
      ${MAP.map(([r, t, d, a, w]) => `<div class="scr"><a href="#/${r === "assistant" ? "assistants" : r}">${esc(t)}</a><span>${esc(d)}</span></div><div>${api(a)}</div><div>${wf(w)}</div>`).join("")}</div></div></div>
    <div class="sec flush"><div class="ch"><h2>Ngoài màn quản trị</h2><span class="small muted">API có, không có màn trong AOC UI</span></div><div class="cb"><div class="map">
      ${MAP_OUT.map(([t, a, w]) => `<div class="scr"><b>${esc(t)}</b></div><div>${api(a)}</div><div>${wf(w)}</div>`).join("")}</div></div></div>`
    + sec("Có trên giao diện, chưa có API", `<ul style="margin:0;padding-left:18px">${DESIGNER_ONLY.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="small muted" style="margin:10px 0 0">Đây là yêu cầu mới, cần API trước khi vẽ.</p>`) + "</section>";
}

// ================= khung =================
const PAGES = { overview: pageOverview, assistants: pageAssistants, assistant: pageAssistant, activity: pageActivity, agents: pageAgents, agent: pageAgent,
  upgrade: pageUpgrade, onboard: pageOnboard, mcp: pageMcp, keys: pageKeys, plane: pagePlane, matrix: pageMatrix, map: pageMap };
const TITLES = { overview: "Tổng quan", assistants: "Trợ lý", assistant: "Trợ lý", activity: "Hoạt động", agents: "Agent", agent: "Agent", upgrade: "Upgrade",
  onboard: "Thêm trợ lý", mcp: "MCP", keys: "Khoá riêng", plane: "Plane", matrix: "Tài khoản chat", map: "Bản đồ chức năng" };
let lastRoute = "";
function render() {
  const r = parse();
  const fn = PAGES[r.route] || pageOverview;
  const focusId = document.activeElement?.id, caret = document.activeElement?.selectionStart;
  document.getElementById("main").innerHTML = fn(r);
  document.title = `${TITLES[r.route] || "Tổng quan"}: AOC`;
  for (const el of document.querySelectorAll("[data-nav]")) {
    const on = el.dataset.nav.split(" ").includes(r.route);
    el.classList.toggle("on", on);
  }
  const key = r.route + "/" + (r.id || "");
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; document.querySelector("details.more")?.removeAttribute("open"); }
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (caret != null && el.setSelectionRange) el.setSelectionRange(caret, caret); } }
}
function toast(html) {
  const t = document.getElementById("toast");
  t.innerHTML = html; t.classList.add("show");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 4200);
}

document.addEventListener("click", (e) => {
  const t = e.target;
  const a = t.closest("[data-act]");
  if (a) { e.preventDefault(); if (!a.disabled) toast(`Bản thiết kế, chưa gọi API.<br>Bản thật sẽ chạy: <code>${esc(a.dataset.act)}</code>`); return; }
  if (t.matches("input[data-sel]")) { t.checked ? sel.add(t.dataset.sel) : sel.delete(t.dataset.sel); render(); return; }
  if (t.matches("input[data-selpage]")) { const ids = t.dataset.selpage.split(",").filter(Boolean); ids.forEach((x) => (t.checked ? sel.add(x) : sel.delete(x))); render(); return; }
  if (t.closest("[data-clear]")) { sel.clear(); render(); return; }
  if (t.matches("input[data-up]")) { t.checked ? upSel.add(t.dataset.up) : upSel.delete(t.dataset.up); render(); return; }
  if (t.closest("[data-upall]")) { t.closest("[data-upall]").dataset.upall.split(",").filter(Boolean).forEach((x) => upSel.add(x)); render(); return; }
  if (t.closest("[data-upclear]")) { upSel.clear(); render(); return; }
  if (t.closest("[data-unup]")) { upSel.delete(t.closest("[data-unup]").dataset.unup); render(); return; }
  if (t.matches("input[data-pl]")) { t.checked ? plSel.add(t.dataset.pl) : plSel.delete(t.dataset.pl); render(); return; }
  if (t.matches("input[data-plall]")) { t.dataset.plall.split(",").filter(Boolean).forEach((x) => (t.checked ? plSel.add(x) : plSel.delete(x))); render(); return; }
  const agentId = () => parse().id;
  if (t.matches("input[data-mcp-on]")) { const k = t.dataset.mcpOn; mcpApply(agentId(), (o) => { if (t.checked) o[k] = JSON.parse(JSON.stringify(catById.get(k)?.config || {})); else delete o[k]; }); return; }
  if (t.closest("[data-mcp-open]")) { const st = mcpState(agentId()), k = t.closest("[data-mcp-open]").dataset.mcpOpen; st.open.has(k) ? st.open.delete(k) : st.open.add(k); delete st.err[k]; render(); return; }
  if (t.closest("[data-mcp-undo]")) { const st = mcpState(agentId()); st.text = st.base; st.err = {}; render(); return; }
  if (t.closest("[data-mcp-fmt]")) { mcpApply(agentId(), () => {}); return; }
  if (t.closest("[data-mcp-copy]")) { const st = mcpState(agentId()); navigator.clipboard?.writeText(st.text); toast("Đã sao chép khối mcp.servers."); return; }
  if (t.closest("[data-mcp-ext]")) { mcpState(agentId()).ext = { id: "", text: pretty({ url: "", transport: "streamable-http", connectionTimeoutMs: 10000 }), err: "" }; render(); document.getElementById("mcpextid")?.focus(); return; }
  if (t.closest("[data-mcp-ext-cancel]")) { mcpState(agentId()).ext = null; render(); return; }
  if (t.closest("[data-mcp-ext-add]")) {
    const st = mcpState(agentId()), x = st.ext, cur = parseObj(st.text), v = parseObj(x.text), name = x.id.trim();
    x.err = !/^[a-z0-9][a-z0-9_-]*$/.test(name) ? "Tên chỉ gồm chữ thường, số, gạch ngang, gạch dưới." : cur.ok && cur.o[name] ? `Đã có MCP ${name}.` : !v.ok ? `JSON lỗi: ${v.err}` : "";
    if (x.err) { render(); return; }
    st.ext = null; mcpApply(agentId(), (o) => { o[name] = v.o; }); return;
  }
  if (t.closest("[data-ins]")) { const [k, i] = t.closest("[data-ins]").dataset.ins.split(/:(?=\d+$)/); insState[k] = +i; render(); return; }
  const open = t.closest("tr[data-open]");
  if (open && !t.closest("a,button,input")) { const cur = parse().q.get("open"); setParam("open", cur === open.dataset.open ? "" : open.dataset.open); return; }
  const row = t.closest("tr[data-href]");
  if (row && !t.closest("a,button,input,label,select")) { location.hash = row.dataset.href; }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.mcpCfg) {
    const k = t.dataset.mcpCfg, st = mcpState(parse().id), v = parseObj(t.value);
    if (!v.ok) { st.err[k] = `JSON lỗi: ${v.err}`; render(); return; }
    delete st.err[k]; mcpApply(parse().id, (o) => { o[k] = v.o; }); return;
  }
  if (!t.dataset.param || t.type === "search") return;
  setParam(t.dataset.param, t.type === "checkbox" ? (t.checked ? "1" : "") : t.value);
});
let deb;
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "mcpjson") { const r = parse(), st = mcpState(r.id), g = agentById.get(r.id); st.text = t.value; document.getElementById("mcpchecks").innerHTML = mcpChecks(st); document.getElementById("mcpfoot").innerHTML = mcpFoot(g, st); return; }
  if (t.id === "mcpextid" || t.id === "mcpexttext") { const x = mcpState(parse().id).ext; if (x) x[t.id === "mcpextid" ? "id" : "text"] = t.value; return; }
  if (t.dataset.param && t.type === "search") { clearTimeout(deb); deb = setTimeout(() => setParam(t.dataset.param, t.value.trim()), 220); }
});

// ô tìm trên thanh trên: tìm trợ lý, Enter mở dòng đầu
const qi = document.getElementById("q"), qres = document.getElementById("qres");
qi.addEventListener("input", () => {
  const s = norm(qi.value.trim());
  if (!s) { qres.hidden = true; return; }
  const hits = A.filter((a) => norm(a.display_name).includes(s) || norm(a.id).includes(s)).sort(byName).slice(0, 8);
  qres.innerHTML = hits.length ? hits.map((a, i) => `<a href="${aLink(a)}" role="option" ${i === 0 ? 'aria-selected="true"' : ""}><span class="who"><b>${esc(a.display_name)}</b><span>${esc(a.id)}</span></span>${statusTag(a, false)}</a>`).join("")
    : `<div class="empty">Không có trợ lý nào khớp.</div>`;
  qres.hidden = false;
});
qi.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { const f = qres.querySelector("a"); if (f) { location.hash = f.getAttribute("href"); qres.hidden = true; qi.value = ""; qi.blur(); } }
  if (e.key === "Escape") { qres.hidden = true; qi.blur(); }
});
qres.addEventListener("click", () => { qres.hidden = true; qi.value = ""; });
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); qi.focus(); } });
document.addEventListener("click", (e) => { if (!e.target.closest(".search")) qres.hidden = true; if (!e.target.closest("details.more")) document.querySelector("details.more")?.removeAttribute("open"); });
window.addEventListener("hashchange", render);
render();
