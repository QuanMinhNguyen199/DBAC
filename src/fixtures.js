/*
 * Dữ liệu minh họa cho các workspace ngoài Giám sát (DASHBOARD-DESIGN 2.0, §7–§10).
 * Tên MCP, model, nội dung persona, hộ kinh doanh và mọi thời điểm đều là mô phỏng để dựng luồng.
 */
import { accountSuffix } from './tenant.js'

/** MCP catalog (AGENT phần 5: hiện có sáu mục; sản phẩm đọc từ API, không viết cứng). env = biến khóa cần có. */
export const MCP_CATALOG = [
  { id: 'hanoiwork', name: 'HanoiWork', desc: 'Công việc và hồ sơ trên HanoiWork', env: ['HANOIWORK_TOKEN'] },
  { id: 'plane', name: 'Plane', desc: 'Quản lý đầu việc dự án', env: ['PLANE_API_KEY'] },
  { id: 'calendar', name: 'Lịch Google', desc: 'Đọc và tạo lịch họp', env: ['GOOGLE_CALENDAR_TOKEN'] },
  { id: 'vbpl', name: 'Văn bản pháp luật', desc: 'Tra cứu văn bản quy phạm pháp luật', env: [] },
  { id: 'thue', name: 'Tra cứu thuế', desc: 'Thông tin người nộp thuế, tờ khai', env: ['THUE_API_KEY'] },
  { id: 'drive', name: 'Drive nội bộ', desc: 'Tìm và đọc tài liệu dùng chung', env: ['DRIVE_TOKEN'] },
]
/** MCP tùy chỉnh ngoài catalog: vẫn hiển thị và được giữ nguyên khi sửa bằng form (A04). */
export const CUSTOM_MCP = { 'ocr-hoa-don': { name: 'ocr-hoa-don', desc: 'MCP tùy chỉnh, không có trong catalog', env: ['OCR_KEY'] } }
export const mcpInfo = id => MCP_CATALOG.find(m => m.id === id) ?? (CUSTOM_MCP[id] && { id, custom: true, ...CUSTOM_MCP[id] })

/** Model catalog — GET /llm/models (minh họa). */
export const MODELS = ['gpt-4.1', 'gpt-4.1-mini', 'gemini-2.5-flash', 'qwen3-32b']
export const BASE_LATEST = 'openclaw-base:2.4'

const persona = (role, goal) => ({
  'AGENTS.md': '# Quy tắc làm việc\n\n- Trả lời bằng tiếng Việt, ngắn gọn, có dẫn nguồn khi tra cứu.\n- Không tự ý gửi văn bản ra ngoài khi chưa được cán bộ xác nhận.\n- Khi thiếu thông tin, hỏi lại thay vì đoán.\n',
  'IDENTITY.md': `# Danh tính\n\nBạn là ${role} phục vụ __STAFF_SALUTATION__ __STAFF_FULLNAME__.\n`,
  'SOUL.md': `# Tính cách\n\nĐiềm tĩnh, lịch sự, chính xác. ${goal}\n`,
  'USER.md': '# Người dùng\n\n__STAFF_SALUTATION__ __STAFF_FULLNAME__ (mã __STAFF_ID__), __STAFF_TITLE__, __STAFF_DEPARTMENT__, __STAFF_ROLE__.\n',
})
/**
 * Biến giữ chỗ hợp lệ trong persona: hệ thống điền thông tin cán bộ khi khởi động trợ lý.
 * Không dùng cú pháp Go template {{ ... }} (theo bản aoc_ui đang chạy).
 */
export const STAFF_PLACEHOLDERS = {
  __STAFF_SALUTATION__: ['Danh xưng', 'Chị'],
  __STAFF_FULLNAME__: ['Họ và tên', 'Nguyễn Thị An'],
  __STAFF_TITLE__: ['Chức danh', 'Chuyên viên'],
  __STAFF_DEPARTMENT__: ['Phòng ban', 'Thuế cơ sở 6'],
  __STAFF_ROLE__: ['Vai trò', 'Cấp Chuyên viên'],
  __STAFF_ID__: ['Mã cán bộ', 'CB0000000107'],
}
/** Lỗi biến giữ chỗ trong một file persona: dùng {{…}} hoặc __STAFF_X__ không có trong danh sách. */
export function placeholderIssues(text) {
  const out = []
  if (/\{\{[^}]*\}\}/.test(text)) out.push('Có cú pháp {{ … }}: dùng biến __STAFF_…__ thay thế.')
  const unknown = [...new Set(text.match(/__STAFF_[A-Z_]+?__/g) ?? [])].filter(t => !STAFF_PLACEHOLDERS[t])
  if (unknown.length) out.push(`Biến không hợp lệ: ${unknown.join(', ')}.`)
  return out
}
export const PERSONA_FILES = ['AGENTS.md', 'IDENTITY.md', 'SOUL.md', 'USER.md']

/**
 * Agent và phiên bản (A01–A05). state của phiên bản là ánh xạ UI đề xuất (§7 A05), phải map với enum API thật:
 * queued (Đã gửi, chờ build) · running (Đang build) · built (Build xong, chờ image) · ready · failed · unknown.
 * mcp/model của phiên bản là cấu hình tại commit đó: phạm vi ảnh hưởng MCP dùng đúng phiên bản đang chạy.
 */
/** Dựng Agent mẫu: mã, tên hiển thị theo tài liệu 07-12, tenant, mô tả, MCP, model, persona, phiên bản [tên, trạng thái, lúc]. */
function agent(code, name, tenant, desc, mcp, model, files, versions, { tenants, skills = [] } = {}) {
  const commits = ['c2d41e90', '51f9d7a3', '0b77e2c1', '91be02aa', '8e01b5c2', '3c9e7d41', '9d02e6b8', 'a71c3f05']
  const pick = n => commits[(code.length + n) % commits.length]
  const base = 'openclaw-base:2.4'
  return {
    code, name, tenant, ...(tenants && { tenants }), desc, updatedAt: versions[0]?.[2] ?? '—', base,
    branch: {
      commit: pick(0), persona: files, model: { primary: model, fallback: 'qwen3-32b' }, mcp, extra: {},
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }, ...skills.map(s => ({ name: s, source: 'agent' }))],
    },
    versions: versions.map(([v, state, at], i) => ({
      name: v, commit: pick(i), at, by: 'aoc_admin', state, base, mcp, model,
      ...(state === 'ready'
        ? { image: `harbor.geo/aoc/${code}:${v}`, digest: `sha256:${pick(i).slice(0, 4)}…${pick(i + 1).slice(0, 4)}` }
        : { error: 'Kiểm tra skill “tom-tat” lỗi: thiếu tiêu đề cấp 1 ở dòng 1.' }),
    })),
  }
}

export const AGENTS = [
  agent('tro-ly-tax-a360', 'Trợ lý tax-a360', 'a360', 'Hướng dẫn nghiệp vụ thuế và tra cứu người nộp thuế', ['thue', 'vbpl', 'ocr-hoa-don'], 'gpt-4.1',
    persona('trợ lý nghiệp vụ thuế', 'Nêu căn cứ pháp lý khi trả lời.'), [['dev-v1', 'ready', '27/11 15:05']], { skills: ['tra-cuu-mst'] }),
  agent('tro-ly-frappe', 'Trợ lý Frappe', 'a360', 'Tra cứu và thao tác dữ liệu trên Frappe', ['vbpl'], 'gpt-4.1-mini',
    persona('trợ lý Frappe', 'Xác nhận trước khi ghi dữ liệu.'), [['dev-v1', 'ready', '04/12 10:20']]),
  agent('tro-ly-vnorganization', 'Trợ lý tổ chức (vnorganization)', 'a360', 'Tra cứu cơ cấu tổ chức, phòng ban và cán bộ', ['vbpl'], 'gpt-4.1-mini',
    persona('trợ lý tổ chức', 'Trả lời đúng tên đơn vị theo danh mục.'), [['dev-v1', 'ready', '28/11 09:40']]),
  agent('tro-ly-hkd-luat', 'Trợ lý hộ kinh doanh (hkd), bản thử luật', 'test', 'Bản thử model luật cho hộ kinh doanh', ['thue', 'vbpl'], 'gpt-4.1-mini',
    persona('trợ lý cho hộ kinh doanh', 'Giải thích đơn giản, tránh thuật ngữ khó.'), [['dev-v1', 'ready', '30/11 08:50']]),
  agent('tro-ly-cbt', 'Trợ lý CBT', 'test', 'Hỗ trợ cán bộ thuế tra cứu nghiệp vụ', ['thue', 'vbpl'], 'gpt-4.1',
    persona('trợ lý cán bộ thuế', 'Chỉ rõ mẫu tờ khai và kỳ kê khai khi trả lời.'), [['dev-v1', 'ready', '30/11 14:05']]),
  agent('tro-ly-smartsearch', 'Trợ lý tra cứu Smartsearch', 'ai', 'Tìm kiếm nội dung văn bản bằng Smartsearch', ['vbpl', 'drive'], 'gpt-4.1',
    persona('trợ lý tra cứu', 'Luôn dẫn nguồn văn bản.'), [['dev-v1', 'ready', '28/11 11:20']]),
  agent('tro-ly-van-ban', 'Trợ lý văn bản', 'ai', 'Soạn và tóm tắt văn bản hành chính', ['hanoiwork', 'vbpl', 'drive'], 'gpt-4.1',
    persona('trợ lý văn bản', 'Ưu tiên đúng thể thức văn bản hành chính.'),
    [['dev-v4', 'ready', '04/12 16:40'], ['dev-v3', 'failed', '03/12 10:12'], ['dev-v2', 'ready', '01/12 09:30'], ['dev-v1', 'ready', '25/11 15:00']], { skills: ['tom-tat', 'soan-cong-van'] }),
  // Dùng ở cả AI và Thử nghiệm (tài liệu: “Trợ lý Thử Phần 2” thuộc tab Thử nghiệm).
  agent('tro-ly-van-ban-cong-viec', 'Trợ lý văn bản và công việc (văn bản số + tra cứu nội dung + HanoiWork)', 'ai', 'Văn bản số, tra cứu nội dung và công việc HanoiWork', ['hanoiwork', 'plane', 'calendar', 'vbpl'], 'gpt-4.1',
    persona('trợ lý văn bản và công việc', 'Ưu tiên đúng thể thức văn bản hành chính.'), [['dev-v1', 'ready', '04/12 08:15']], { tenants: ['ai', 'test'], skills: ['tom-tat'] }),
]

/**
 * Sức khỏe MCP (M01, AGENT phần 9). list = tools/list; call = tools/call mẫu chỉ đọc.
 * Nhãn ghi/đọc của tool chỉ lấy từ metadata đã biết; “unknown” nghĩa là chưa phân loại được.
 */
export const MCP_HEALTH = {
  hanoiwork: { checkedAt: '09:40', latency: 180, list: 'ok', call: 'ok', tools: [['hanoiwork.search_tasks', 'read'], ['hanoiwork.get_dossier', 'read'], ['hanoiwork.update_task', 'write']], added: [], removed: [] },
  plane: { checkedAt: '09:40', latency: 2400, list: 'ok', call: 'error', errorStreak: 3, callError: 'Máy chủ Plane trả 401 khi gọi mẫu plane.list_issues.', tools: [['plane.list_issues', 'read'], ['plane.create_issue', 'write'], ['plane.create_cycle', 'unknown']], added: ['plane.create_cycle'], removed: [] },
  calendar: { checkedAt: '09:40', latency: 240, list: 'ok', call: 'unchecked', tools: [['calendar.list_events', 'read'], ['calendar.create_event', 'write']], added: [], removed: [] },
  vbpl: { checkedAt: '09:40', latency: 120, list: 'ok', call: 'ok', tools: [['vbpl.search', 'read'], ['vbpl.get_document', 'read']], added: [], removed: ['vbpl.search_v1'] },
  thue: { checkedAt: '09:35', latency: null, down: true, list: 'error', listError: 'Không kết nối được: connect ECONNREFUSED sau 10 giây.', call: 'unchecked', tools: [['thue.lookup_taxpayer', 'read'], ['thue.get_declaration', 'read']], added: [], removed: [] },
  drive: { checkedAt: null, latency: null, list: 'nodata', call: 'nodata', tools: [], added: [], removed: [] },
}
export const MCP_COMPARE_AT = 'lần kiểm 07/12 09:35'

/** Sự kiện sức khỏe MCP gần đây (mô phỏng): mất kết nối, có tool mới, gọi tool lỗi, đã hồi phục. */
export const MCP_EVENTS = [
  { at: '07/12 09:41', mcp: 'plane', kind: 'callError', text: 'plane.list_issues trả 401 Unauthorized' },
  { at: '07/12 09:35', mcp: 'thue', kind: 'down', text: 'connect ECONNREFUSED' },
  { at: '06/12 21:10', mcp: 'plane', kind: 'newTool', text: 'Có tool chưa phân loại: plane.create_cycle', tools: ['plane.create_cycle'] },
  { at: '06/12 08:30', mcp: 'vbpl', kind: 'recovered', text: 'Gọi mẫu thành công trở lại' },
]

/**
 * Kết nối Plane theo trợ lý (mô phỏng). state: nokey = chưa lấy key · synced = có key, chưa áp dụng · applied = đã có MCP Plane.
 * Hai bước tách nhau: Sync chỉ ghi key vào cấu hình hệ thống; Áp dụng mới khởi động lại trợ lý.
 */
export function planeOf(bot, i) {
  const state = i % 5 === 0 ? 'nokey' : i % 4 === 1 ? 'synced' : 'applied'
  return { state, email: state === 'nokey' ? null : `${bot.account.split('.')[0]}@plane.local`, workspace: state === 'nokey' ? null : i % 7 === 3 ? 'default' : 'so-ai', syncedAt: state === 'nokey' ? null : i % 2 ? '01/12 08:30' : '30/11 16:05' }
}

/** Mẫu danh sách LDAP/AD (prototype không đọc nội dung file Excel; dùng danh sách này để minh họa lô). */
export const AD_SAMPLE = [
  ['nthoa.ai', 'Nguyễn Thị Hoa', 'Chuyên viên', 'Thuế cơ sở 6'], ['tvbinh.ai', 'Trần Văn Bình', 'Chuyên viên', 'Thuế cơ sở 6'],
  ['lmcuong.ai', 'Lê Mạnh Cường', 'Trưởng phòng', 'AOC / Thử nghiệm Agent'], ['ptdung.ai', 'Phạm Thu Dung', 'Chuyên viên', 'AOC / Thử nghiệm Agent'],
  ['hmduc.ai', 'Hoàng Minh Đức', 'Chuyên viên', 'THUE_TP_HN / BLD'], ['vtgiang.ai', 'Vũ Thu Giang', 'Chuyên viên', 'THUE_TP_HN / BLD'],
  ['dqhai.ai', 'Đỗ Quang Hải', 'Phó Giám đốc', 'Thuế cơ sở 6'], ['bthien.ai', 'Bùi Thu Hiền', 'Chuyên viên', 'Thuế cơ sở 6'],
  ['ngkhanh.ai', 'Ngô Gia Khánh', 'Chuyên viên', 'AOC / Thử nghiệm Agent'], ['ltlinh.ai', 'Lý Thùy Linh', 'Chuyên viên', 'THUE_TP_HN / BLD'],
  ['', 'Cao Văn Minh', 'Chuyên viên', 'Thuế cơ sở 6'], ['dtnam.ai', 'Đặng Thành Nam', 'Chuyên viên', 'AOC / Thử nghiệm Agent'],
].map(([ad, name, title, unit]) => ({ ad, name, title, unit }))

/** Pod HKD (H01): sức chứa lấy từ cấu hình thực, không viết cứng 8. Đang dùng ≠ đang online. */
export const HKD_PODS = [
  { name: 'hkd-pod-01', agent: 'tro-ly-hkd-luat', version: 'dev-v1', capacity: 8, used: 6, online: 4, at: '09:41' },
  { name: 'hkd-pod-02', agent: 'tro-ly-hkd-luat', version: 'dev-v1', capacity: 8, used: 3, online: 0, at: '09:41' },
]
/** Sổ chỗ: định danh hộ đã che; không đưa mã số thuế đầy đủ vào bảng. */
export const HKD_SLOTS = [
  ['hkd-pod-01', 1, 'Hộ KD Ng*** Th** H***', '***4821', '07/12 09:38', true], ['hkd-pod-01', 2, 'Hộ KD Tr*** V** B***', '***1096', '07/12 09:12', true],
  ['hkd-pod-01', 3, 'Hộ KD Lê T** M***', '***7734', '07/12 08:55', true], ['hkd-pod-01', 4, 'Hộ KD Ph** Q*** A**', '***2210', '07/12 08:40', true],
  ['hkd-pod-01', 5, 'Hộ KD Đỗ T** H***', '***5517', '06/12 17:20', false], ['hkd-pod-01', 6, 'Hộ KD Vũ V** T***', '***9043', '06/12 15:02', false],
  ['hkd-pod-02', 1, 'Hộ KD Bùi T** L**', '***3380', '06/12 11:45', false], ['hkd-pod-02', 2, 'Hộ KD Hồ V** N***', '***6652', '30/11 16:10', false],
  ['hkd-pod-02', 3, 'Hộ KD Mai Th** T***', '***0127', '29/11 09:30', false],
].map(([pod, slot, name, id, lastLogin, online]) => ({ key: `${pod}-${slot}`, pod, slot, name, id, lastLogin, online }))

/** Kết quả từng trợ lý của lô Upgrade 08:42 (thao tác e7): thành công một phần. */
export const BATCH_E7 = {
  target: { agent: 'tro-ly-van-ban', version: 'dev-v4' },
  items: [['b33', 'failed', 'Không tải được image: hết thời gian chờ Harbor. Trợ lý vẫn chạy dev-v2.'], ['b32', 'success']]
    .map(([bot, status, error]) => ({ bot, status, error })),
}

/** Danh mục cán bộ cho Thêm trợ lý (T02). Nguồn định danh chưa xác nhận; prototype giả định tra theo API hiện hành. */
export const STAFF_DIRECTORY = [
  ['Lê Thu Hà', 'lthha', 'a360'], ['Nguyễn Văn Khải', 'nvkhai', 'ai'], ['Trần Thị Mỹ', 'ttmy', 'a4'], ['Phạm Đức Thắng', 'pdthang', 'hkd'], ['Ngô Đức Long', 'ndlong', 'test'],
].map(([name, user, tenant]) => ({ name, account: `${user}.${accountSuffix(tenant)}`, tenant }))

/* ---------- Tình trạng khóa (K01) và trí nhớ (R01): sinh xác định theo trợ lý ---------- */

/** Có / Thiếu / Không áp dụng / Không kiểm được. Có khóa chỉ là có mặt, chưa xác minh xác thực. */
export function keyStatus(bot, envName, requiredEnv) {
  if (!requiredEnv.includes(envName)) return 'na'
  if (bot.status === 'off') return 'unknown' // pod đã tắt: không đọc được Secret
  const n = Number(bot.key.slice(1))
  if (bot.key === 'b6' && envName === 'PLANE_API_KEY') return 'unknown'
  return (n * 7 + envName.length) % 9 === 0 || (n === 3 && envName === 'HANOIWORK_TOKEN') ? 'missing' : 'have'
}

const MB = 1024 * 1024
/** Bộ file trí nhớ ban đầu của một trợ lý: chỉ MEMORY.md và memory/** (AGENT phần 10). */
export function initialMemory(bot) {
  const files = {
    'MEMORY.md': `# Ghi nhớ về cán bộ ${bot.account}\n\n- Thường soạn công văn gửi Sở, ký tên theo hồ sơ cán bộ.\n- Ưu tiên trả lời ngắn, có căn cứ.\n- Không gửi văn bản khi chưa được xác nhận.\n`,
    'memory/2026-11-28.md': '# 28/11\n\n- Hỏi về mẫu tờ trình xin kinh phí.\n- Đã gửi mẫu số 02.\n',
    'memory/2026-12-01.md': '# 01/12\n\n- Cần tra cứu nghị định về phân cấp ngân sách.\n',
  }
  const out = {}
  for (const [path, content] of Object.entries(files)) out[path] = { content, hash: hashOf(content), at: path === 'MEMORY.md' ? '01/12 17:05' : '01/12 09:20', size: content.length }
  if (bot.key === 'b5') out['memory/lich-su-ho-tro.md'] = { content: '', hash: 'f00dbabe', at: '30/11 10:00', size: Math.round(1.3 * MB), tooLarge: true }
  out['MEMORY.md'].snapshots = [{ at: '29/11 14:10', content: `# Ghi nhớ về cán bộ ${bot.account}\n\n- Thường soạn công văn gửi Sở.\n` }]
  return out
}
export const MEMORY_LIMIT = MB
export function hashOf(text) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(16).padStart(8, '0')
}
