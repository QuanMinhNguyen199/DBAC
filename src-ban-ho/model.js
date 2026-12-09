/* Dữ liệu và quy tắc nghiệp vụ của bản "bìa hồ sơ", port từ public/ban-ho/app.js (giữ nguyên cách suy ra).
   Dữ liệu thật do collect.py sinh vào window.AOC (public/ban-ho/data.js, không đưa lên git). */
export const D = window.AOC
export const NOW = D.now
export const MIN = 6e4, HOUR = 36e5, DAY = 864e5

// ---------- định dạng ----------
// Các màn lọc, đếm theo ngày trên vài trăm lần chạy mỗi lần đổi bộ lọc: đọc chuỗi ngày giờ một lần rồi nhớ.
const TS = new Map()
export const ts = t => {
  if (t == null || t === '') return null
  if (typeof t === 'number') return t
  let v = TS.get(t)
  if (v === undefined) { v = Date.parse(String(t).trim().replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1').replace(/([+-]\d\d)$/, '$1:00')); TS.set(t, v) }
  return v
}
const vn = t => new Date(ts(t) + 7 * HOUR)
export const p2 = n => String(n).padStart(2, '0')
export const ddmm = t => { const d = vn(t); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}` }
export const hhmm = t => { const d = vn(t); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}` }
export const dmhm = t => `${ddmm(t)} ${hhmm(t)}`
export const full = t => { const d = vn(t); return `${ddmm(t)}/${d.getUTCFullYear()} ${hhmm(t)}` }
export const dur = ms => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? `${m} phút` : m < 1440 ? `${Math.floor(m / 60)} giờ` : `${Math.floor(m / 1440)} ngày` }
export const size = b => (b >= 1073741824 ? `${String(Math.round((b / 1073741824) * 100) / 100).replace('.', ',')} GiB` : `${Math.round(b / 1048576)} MiB`)
export const pct = p => (p < 1 ? '<1%' : `${Math.round(p)}%`)
export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
export const mask = v => String(v ?? '').replace(/openclaw/gi, '********')
const imgShort = r => { const s = String(r ?? '').trim(); return s ? s.slice(s.lastIndexOf('/') + 1) : null }
export const byName = (a, b) => a.display_name.localeCompare(b.display_name, 'vi')
export const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

export const UNIT = { tax_a360: 'Thuế A360', tax_hkd: 'Hộ kinh doanh', ai: 'AI', a4: 'A4', dev: 'Thử nghiệm' }
export const UNIT_ORDER = ['tax_a360', 'tax_hkd', 'ai', 'a4', 'dev']
export const unitLabel = t => UNIT[t || 'dev'] || t
const ACTION = { onboard: 'Onboard', repair: 'Repair', upgrade: 'Upgrade', ad_onboard: 'Onboard từ AD', reset: 'Reset',
  hkd_login: 'Hộ KD đăng nhập', hkd_remind: 'Nhắc hộ KD', hkd_sweep: 'Thu hồi chỗ hộ KD', hkd_internal_remind: 'Nhắc nội bộ hộ KD',
  hkd_internal_signing: 'Ký nội bộ hộ KD', plane_sync: 'Đồng bộ Plane', 'agent.secret_reveal': 'Xem khoá bí mật',
  'agent.gating_import': 'Nhập danh sách được dùng', 'agent.gating_update': 'Sửa danh sách được dùng',
  litellm_key_models: 'Đổi model của key LLM', hanoiwork_secret: 'Khoá HanoiWork' }
export const actionLabel = a => ACTION[a] || a
export const RESULT = { success: ['ok', 'Thành công'], failed: ['bad', 'Thất bại'], running: ['start', 'Đang chạy'], stopped: ['warn', 'Dừng giữa chừng'] }

// ---------- suy ra từ dữ liệu ----------
const ORG = new Map(D.org_units.map(u => [u.path.replace(/\s+/g, ''), u.name.replace(/\s+/g, ' ')]))
const deptName = d => (d ? ORG.get(d.replace(/\s+/g, '')) || d : '')
export const REASON = { onboard: 'Lỗi tạo tài khoản, phòng, key', inactive: 'Agent không hoạt động', none: 'Chưa có Agent', other: 'Đang khởi động hoặc chưa rõ' }
const LINKS = [['account', 'Tài khoản chat'], ['bot', 'Bot'], ['room', 'Phòng chat'], ['llm', 'Key LLM']]
export const STEPS = [...LINKS, ['agent', 'Agent']]
export const STEP_DESC = {
  account: 'Tài khoản để cán bộ đăng nhập app chat',
  bot: 'Tài khoản của trợ lý trong app chat, dùng để trả lời',
  room: 'Phòng có sẵn cán bộ và bot để nhắn tin',
  llm: 'Khoá cho trợ lý dùng mô hình AI',
  agent: 'Chương trình trợ lý: đọc tin nhắn, hỏi AI rồi trả lời qua bot',
}
export const A = D.assistants
export const byId = new Map()
// một khâu lỗi mà sau đó có lần thành công thì coi là đã xong
const OK_AFTER = new Map()
for (const r of D.runs) if (r.staff_id && r.result === 'success' && ['onboard', 'ad_onboard', 'hkd_login'].includes(r.action)) {
  (OK_AFTER.get(r.staff_id) || OK_AFTER.set(r.staff_id, []).get(r.staff_id)).push(ts(r.started_at))
}
for (const a of A) {
  a.id = a.staff_id
  a.unit = a.tenant || 'dev'
  a.st = a.noAgent ? 'none' : a.active === null ? 'unknown' : a.active ? 'active' : a.starting ? 'starting' : 'inactive'
  const p = a.memory.used_pct
  a.memLvl = p == null ? null : p >= 90 ? 'bad' : p >= 80 ? 'warn' : null
  a.img = imgShort(a.image_ref)
  a.agentKey = a.agent_id || (a.img ? 'img:' + a.img : 'none')
  a.chain = LINKS.map(([k, label]) => {
    const r = a.ready?.[k]
    const c = { k, label, s: r ? r.status : 'unk', at: r?.at, error: r?.error }
    if (c.s === 'bad') {
      const later = (OK_AFTER.get(a.id) || []).filter(t => t > ts(c.at))
      if (later.length) { c.s = 'ok'; c.fixed = Math.min(...later) }
    }
    return c
  })
  a.chain.push({ k: 'agent', label: 'Agent', s: a.st === 'active' ? 'ok' : a.st === 'inactive' || a.st === 'none' ? 'bad' : 'unk' })
  a.onboardBad = a.chain.slice(0, 4).some(c => c.s === 'bad')
  a.chatOk = a.chain.every(c => c.s === 'ok')
  a.broken = a.chain.find(c => c.s === 'bad') || a.chain.find(c => c.s !== 'ok') || null
  // mỗi trợ lý đúng một lý do, dùng chung cho thanh chia, Nhận định và chip ở Trợ lý
  a.reason = a.chatOk ? 'chat' : a.onboardBad ? 'onboard' : a.st === 'inactive' ? 'inactive' : a.st === 'none' ? 'none' : 'other'
  a.dept = deptName(a.department)
  byId.set(a.id, a)
}
export const RUNS = D.runs

// ---------- vì sao chưa chat được: theo thao tác vận hành gần nhất (onboard, repair, upgrade, reset) của trợ lý ----------
const OPS = new Set(['onboard', 'ad_onboard', 'repair', 'upgrade', 'reset'])
export const WHY = {
  failed: ['Thao tác gần nhất lỗi, Agent vẫn tắt', 'bad'], fixed: ['Đã xử lý xong, Agent vẫn tắt', 'bad2'],
  fresh: ['Mới onboard, Agent chưa chạy', 'start'], create: ['Lỗi tạo tài khoản, phòng, key', 'warn'], none: ['Chưa có Agent', 'none'],
}
for (const a of A) {
  a.lastOps = RUNS.filter(r => r.staff_id === a.id && OPS.has(r.action)).sort((x, y) => ts(y.started_at) - ts(x.started_at))[0] || null
  a.why = a.chatOk ? null : a.reason === 'onboard' ? 'create' : a.reason === 'none' ? 'none' : !a.lastOps ? 'fresh'
    : a.lastOps.result === 'failed' ? 'failed' : a.lastOps.action === 'onboard' || a.lastOps.action === 'ad_onboard' ? 'fresh' : 'fixed'
}

// Agent suy ra từ trợ lý đang chạy (GET /agents trả 503 ở local)
export const AGENTS = (() => {
  const m = new Map()
  for (const a of A) {
    if (!a.agent_id) continue
    const g = m.get(a.agent_id) || { id: a.agent_id, name: a.agent_name || a.agent_id, versions: new Map(), list: [], units: new Set() }
    g.versions.set(a.agent_version || '?', (g.versions.get(a.agent_version || '?') || 0) + 1)
    g.list.push(a); g.units.add(a.unit)
    m.set(a.agent_id, g)
  }
  return [...m.values()].sort((x, y) => y.list.length - x.list.length || x.name.localeCompare(y.name))
})()
export const LEGACY = (() => {
  const m = new Map()
  for (const a of A) {
    if (a.agent_id || a.noAgent) continue
    const k = a.img || ''
    const g = m.get(k) || { img: a.img, list: [] }
    g.list.push(a); m.set(k, g)
  }
  return [...m.values()].sort((x, y) => y.list.length - x.list.length)
})()

// ---------- Trợ lý: lọc và sắp xếp ----------
export const MAX_CONC = 5
export const ST_FILTER = {
  all: ['Tất cả', () => true],
  chat: ['Chat được', a => a.reason === 'chat', 'ok'],
  inactive: [REASON.inactive, a => a.reason === 'inactive', 'bad'],
  onboard: [REASON.onboard, a => a.reason === 'onboard', 'bad'],
  none: [REASON.none, a => a.reason === 'none', 'none'],
  other: [REASON.other, a => a.reason === 'other', 'start'],
  mem: ['Bộ nhớ từ 80%', a => !!a.memLvl, 'warn'],
  attention: ['Cần xử lý', a => a.reason === 'inactive' || a.reason === 'onboard' || !!a.memLvl, 'bad'],
}
const RANK = { inactive: 0, onboard: 1, other: 3, none: 4, chat: 5 }
export const rank = a => (a.memLvl && a.reason === 'chat' ? 2 : RANK[a.reason])
export function filterAssistants(q) {
  const text = norm(q.get('q') || ''), unit = q.get('unit') || '', agent = q.get('agent') || ''
  const k = q.get('k')
  return A.filter(a => (!k || a.broken?.k === k) && (!text || norm(a.display_name).includes(text) || norm(a.id).includes(text))
    && (!unit || a.unit === unit)
    && (!agent || (agent === 'none' ? !a.agent_id && !a.noAgent : a.agentKey === agent)))
}
export const agentOptions = () => [['', 'Mọi Agent'], ...AGENTS.map(g => [g.id, g.name]), ['none', 'Mọi bản cũ'], ...LEGACY.map(g => ['img:' + (g.img || ''), 'Bản cũ ' + mask(g.img || 'không rõ')])]
export const unitOptions = () => [['', 'Mọi đơn vị'], ...UNIT_ORDER.filter(u => A.some(a => a.unit === u)).map(u => [u, unitLabel(u)])]
// [lấy giá trị, chiều lần bấm đầu: -1 = lớn trước]
export const SORTS = {
  st: [a => (a.since ? ts(a.since) : null), -1],
  mem: [a => (a.st === 'none' || a.memory?.used_pct == null ? null : a.memory.used_pct), -1],
}

// ---------- Hoạt động ----------
export const RANGES = [['24h', '24 giờ qua', DAY], ['7d', '7 ngày qua', 7 * DAY], ['30d', '30 ngày qua', 30 * DAY], ['all', 'Toàn bộ', Infinity]]
export const inWindow = (list, from, to) => list.filter(x => { const d = NOW - ts(x.started_at); return d >= from && d < to })

// ---------- số liệu cho biểu đồ ----------
export const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
export function weekdayCounts(list) {
  const c = WD.map(() => 0)
  for (const x of list) c[new Date(ts(x.started_at)).getDay()]++
  const top = Math.max(...c)
  return { c, top, pk: c.indexOf(top), per1: Math.max(1, Math.ceil(top / 6)), order: [1, 2, 3, 4, 5, 6, 0] }
}
export function dayCounts(list, P) {
  const days = [...Array(P)].map((_, i) => { const d = new Date(NOW - (P - 1 - i) * DAY); d.setHours(0, 0, 0, 0); return d.getTime() })
  const per = days.map(d0 => { const l = list.filter(x => { const t = ts(x.started_at); return t >= d0 && t < d0 + DAY }); return [d0, l.length, l.filter(x => x.result === 'failed').length] })
  const mx = Math.max(1, ...per.map(x => x[1]))
  const peak = per.reduce((m, x) => (x[1] > m[1] ? x : m), per[0])
  return { days, per, mx, peak }
}
export const dd = t => { const d = new Date(t); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}` }

// tỉ lệ thành công kỳ này so kỳ trước, kèm thao tác hay thất bại nhất
export function rateItem(cur, prev, label, href, what = 'Thao tác') {
  if (!cur.length) return null
  const fl = l => l.filter(x => x.result === 'failed')
  const rc = ((cur.length - fl(cur).length) / cur.length) * 100, rp = prev && prev.length ? ((prev.length - fl(prev).length) / prev.length) * 100 : null
  const by = {}; fl(cur).forEach(x => (by[x.action] = (by[x.action] || 0) + 1))
  const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0]
  return {
    big: `${Math.round(rc)}%`,
    title: `${what} thành công${rp == null ? '' : Math.abs(rc - rp) < 0.05 ? `, không đổi so với ${label}` : `, ${rc > rp ? 'tăng' : 'giảm'} ${Math.abs(rc - rp).toFixed(1).replace('.', ',')} điểm so với ${label}`}`,
    sub: !top ? 'Không có lần thất bại nào.' : Object.keys(by).length === 1 ? (actionLabel(top[0]) === what ? `${top[1]} lần thất bại.` : `${top[1]} lần thất bại, đều ở ${actionLabel(top[0])}.`) : `${fl(cur).length} lần thất bại, nhiều nhất ở ${actionLabel(top[0])} (${top[1]} lần).`,
    cta: top ? ['Xem thất bại', href] : null,
  }
}
export const legacyCount = () => A.filter(a => !a.agent_id && !a.noAgent).length
