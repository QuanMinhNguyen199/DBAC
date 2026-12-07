/*
 * Dữ liệu minh họa cho các workspace ngoài Giám sát (DASHBOARD-DESIGN 2.0, §7–§10).
 * Tên MCP, model, nội dung persona, hộ kinh doanh và mọi thời điểm đều là mô phỏng để dựng luồng.
 */
import { tenantAccount } from './tenant.js'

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
  __STAFF_DEPARTMENT__: ['Phòng ban', 'Phòng Kỹ thuật số'],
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
export const AGENTS = [
  {
    code: 'tro-ly-van-ban-cong-viec', name: 'Trợ lý văn bản công việc', tenant: 'so',
    desc: 'Soạn, tra cứu và tóm tắt văn bản hành chính cho cán bộ', updatedAt: '02/12 16:40', base: 'openclaw-base:2.3',
    branch: {
      commit: 'c2d41e90', persona: persona('trợ lý văn bản', 'Ưu tiên đúng thể thức văn bản hành chính.'),
      model: { primary: 'gpt-4.1', fallback: 'gemini-2.5-flash' }, mcp: ['hanoiwork', 'plane', 'calendar', 'vbpl', 'drive'],
      extra: { channels: { matrix: { homeserver: 'https://chat.geo.local' } } },
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }, { name: 'tom-tat', source: 'agent' }, { name: 'soan-cong-van', source: 'agent' }],
    },
    versions: [
      { name: 'v8', commit: 'c2d41e90', at: '02/12 16:40', by: 'aoc_admin', state: 'failed', error: 'Kiểm tra skill “tom-tat” lỗi: thiếu tiêu đề cấp 1 ở dòng 1.', base: 'openclaw-base:2.3', mcp: ['hanoiwork', 'plane', 'calendar', 'vbpl', 'drive'], model: 'gpt-4.1' },
      { name: 'v7', commit: '51f9d7a3', at: '25/11 10:12', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-van-ban-cong-viec:v7', digest: 'sha256:4c1e…9a02', base: 'openclaw-base:2.3', mcp: ['hanoiwork', 'plane', 'calendar', 'vbpl'], model: 'gpt-4.1' },
      { name: 'v6', commit: '0b77e2c1', at: '10/11 09:30', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-van-ban-cong-viec:v6', digest: 'sha256:77d0…31be', base: 'openclaw-base:2.3', mcp: ['hanoiwork', 'vbpl'], model: 'gpt-4.1-mini' },
    ],
  },
  {
    code: 'tro-ly-tax-a360', name: 'Trợ lý thuế A360', tenant: 'a360',
    desc: 'Hướng dẫn nghiệp vụ thuế và tra cứu người nộp thuế', updatedAt: '28/11 15:05', base: 'openclaw-base:2.3',
    branch: {
      commit: '91be02aa', persona: persona('trợ lý nghiệp vụ thuế', 'Nêu căn cứ pháp lý khi trả lời.'),
      model: { primary: 'gpt-4.1', fallback: 'qwen3-32b' }, mcp: ['thue', 'vbpl', 'ocr-hoa-don'], extra: {},
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }, { name: 'tra-cuu-mst', source: 'agent' }],
    },
    versions: [
      { name: 'v12', commit: '91be02aa', at: '28/11 15:05', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-tax-a360:v12', digest: 'sha256:a9f3…0c11', base: 'openclaw-base:2.3', mcp: ['thue', 'vbpl', 'ocr-hoa-don'], model: 'gpt-4.1' },
      { name: 'v11', commit: '8e01b5c2', at: '14/11 11:20', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-tax-a360:v11', digest: 'sha256:1b2d…7e45', base: 'openclaw-base:2.3', mcp: ['thue', 'vbpl'], model: 'gpt-4.1' },
    ],
  },
  {
    code: 'tro-ly-ke-khai-thue', name: 'Trợ lý kê khai thuế', tenant: 'thue',
    desc: 'Hướng dẫn kê khai và đối chiếu tờ khai cho cán bộ chi cục (Agent minh họa)', updatedAt: '27/11 10:30', base: 'openclaw-base:2.3',
    branch: {
      commit: '3c9e7d41', persona: persona('trợ lý kê khai thuế', 'Chỉ rõ mẫu tờ khai và kỳ kê khai khi trả lời.'),
      model: { primary: 'gpt-4.1', fallback: 'qwen3-32b' }, mcp: ['thue', 'vbpl'], extra: {},
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }, { name: 'doi-chieu-to-khai', source: 'agent' }],
    },
    versions: [
      { name: 'v5', commit: '3c9e7d41', at: '27/11 10:30', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-ke-khai-thue:v5', digest: 'sha256:c41a…8f20', base: 'openclaw-base:2.3', mcp: ['thue', 'vbpl'], model: 'gpt-4.1' },
      { name: 'v4', commit: '9d02e6b8', at: '12/11 14:05', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-ke-khai-thue:v4', digest: 'sha256:6e18…a3d9', base: 'openclaw-base:2.3', mcp: ['thue'], model: 'gpt-4.1-mini' },
    ],
  },
  {
    code: 'tro-ly-hkd-luat', name: 'Trợ lý hộ kinh doanh', tenant: 'hkd',
    desc: 'Dùng chung cho các hộ kinh doanh; chạy theo pod nhiều chỗ', updatedAt: '20/11 08:50', base: 'openclaw-base:2.4',
    branch: {
      commit: 'a71c3f05', persona: persona('trợ lý cho hộ kinh doanh', 'Giải thích đơn giản, tránh thuật ngữ khó.'),
      model: { primary: 'gpt-4.1-mini', fallback: 'gemini-2.5-flash' }, mcp: ['thue'], extra: {},
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }],
    },
    versions: [
      { name: 'v3', commit: 'a71c3f05', at: '20/11 08:50', by: 'aoc_admin', state: 'ready', image: 'harbor.geo/aoc/tro-ly-hkd-luat:v3', digest: 'sha256:5e60…d2aa', base: 'openclaw-base:2.4', mcp: ['thue'], model: 'gpt-4.1-mini' },
    ],
  },
  {
    code: 'tro-ly-tiep-dan', name: 'Trợ lý tiếp dân', tenant: 'so',
    desc: 'Tiếp nhận và phân loại phản ánh của người dân', updatedAt: '03/12 09:15', base: 'openclaw-base:2.4',
    branch: {
      commit: 'e40a9b17', persona: persona('trợ lý tiếp dân', 'Lắng nghe, tóm tắt phản ánh và hướng dẫn thủ tục.'),
      model: { primary: 'gpt-4.1-mini', fallback: '' }, mcp: ['vbpl'], extra: {},
      skills: [{ name: 'tim-kiem-van-ban', source: 'base' }],
    },
    versions: [],
  },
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
export const MCP_COMPARE_AT = 'lần kiểm 09:35'

/** Sự kiện sức khỏe MCP gần đây (mô phỏng): mất kết nối, có tool mới, gọi tool lỗi, đã hồi phục. */
export const MCP_EVENTS = [
  { at: '09:41', mcp: 'plane', kind: 'callError', text: 'plane.list_issues trả 401 Unauthorized' },
  { at: '09:35', mcp: 'thue', kind: 'down', text: 'connect ECONNREFUSED' },
  { at: 'Hôm qua 21:10', mcp: 'plane', kind: 'newTool', text: 'Có tool chưa phân loại: plane.create_cycle', tools: ['plane.create_cycle'] },
  { at: 'Hôm qua 08:30', mcp: 'vbpl', kind: 'recovered', text: 'Gọi mẫu thành công trở lại' },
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
  ['nthoa.ai', 'Nguyễn Thị Hoa', 'Chuyên viên', 'Văn phòng Sở'], ['tvbinh.ai', 'Trần Văn Bình', 'Chuyên viên', 'Văn phòng Sở'],
  ['lmcuong.ai', 'Lê Mạnh Cường', 'Trưởng phòng', 'Trung tâm Chuyển đổi số'], ['ptdung.ai', 'Phạm Thu Dung', 'Chuyên viên', 'Trung tâm Chuyển đổi số'],
  ['hmduc.ai', 'Hoàng Minh Đức', 'Chuyên viên', 'Chi cục Thuế khu vực I'], ['vtgiang.ai', 'Vũ Thu Giang', 'Chuyên viên', 'Chi cục Thuế khu vực I'],
  ['dqhai.ai', 'Đỗ Quang Hải', 'Phó Giám đốc', 'Văn phòng Sở'], ['bthien.ai', 'Bùi Thu Hiền', 'Chuyên viên', 'Văn phòng Sở'],
  ['ngkhanh.ai', 'Ngô Gia Khánh', 'Chuyên viên', 'Trung tâm Chuyển đổi số'], ['ltlinh.ai', 'Lý Thùy Linh', 'Chuyên viên', 'Chi cục Thuế khu vực I'],
  ['', 'Cao Văn Minh', 'Chuyên viên', 'Văn phòng Sở'], ['dtnam.ai', 'Đặng Thành Nam', 'Chuyên viên', 'Trung tâm Chuyển đổi số'],
].map(([ad, name, title, unit]) => ({ ad, name, title, unit }))

/** Pod HKD (H01): sức chứa lấy từ cấu hình thực, không viết cứng 8. Đang dùng ≠ đang online. */
export const HKD_PODS = [
  { name: 'hkd-pod-01', agent: 'tro-ly-hkd-luat', version: 'v3', capacity: 8, used: 6, online: 4, at: '09:41' },
  { name: 'hkd-pod-02', agent: 'tro-ly-hkd-luat', version: 'v3', capacity: 8, used: 3, online: 0, at: '09:41' },
]
/** Sổ chỗ: định danh hộ đã che; không đưa mã số thuế đầy đủ vào bảng. */
export const HKD_SLOTS = [
  ['hkd-pod-01', 1, 'Hộ KD Ng*** Th** H***', '***4821', '09:38', true], ['hkd-pod-01', 2, 'Hộ KD Tr*** V** B***', '***1096', '09:12', true],
  ['hkd-pod-01', 3, 'Hộ KD Lê T** M***', '***7734', '08:55', true], ['hkd-pod-01', 4, 'Hộ KD Ph** Q*** A**', '***2210', '08:40', true],
  ['hkd-pod-01', 5, 'Hộ KD Đỗ T** H***', '***5517', 'Hôm qua 17:20', false], ['hkd-pod-01', 6, 'Hộ KD Vũ V** T***', '***9043', 'Hôm qua 15:02', false],
  ['hkd-pod-02', 1, 'Hộ KD Bùi T** L**', '***3380', 'Hôm qua 11:45', false], ['hkd-pod-02', 2, 'Hộ KD Hồ V** N***', '***6652', '30/11 16:10', false],
  ['hkd-pod-02', 3, 'Hộ KD Mai Th** T***', '***0127', '29/11 09:30', false],
].map(([pod, slot, name, id, lastLogin, online]) => ({ key: `${pod}-${slot}`, pod, slot, name, id, lastLogin, online }))

/** Kết quả từng trợ lý của lô Upgrade 08:42 (thao tác e7): thành công một phần. */
export const BATCH_E7 = {
  target: { agent: 'tro-ly-van-ban-cong-viec', version: 'v7' },
  items: [['b0', 'failed', 'Khởi tạo lại xong nhưng chưa đạt Ready sau 10 phút'], ['b6', 'failed', 'Không tải được image: hết thời gian chờ Harbor'], ['b9', 'success'], ['b12', 'success'], ['b15', 'success'], ['b18', 'success'], ['b21', 'success'], ['b24', 'success']]
    .map(([bot, status, error]) => ({ bot, status, error })),
}

/** Danh mục cán bộ cho Thêm trợ lý (T02). Nguồn định danh chưa xác nhận; prototype giả định tra theo API hiện hành. */
export const STAFF_DIRECTORY = [
  ['Lê Thu Hà', 'lthha.han'], ['Nguyễn Văn Khải', 'nvkhai.a4'], ['Trần Thị Mỹ', 'ttmy.han'], ['Phạm Đức Thắng', 'pdthang.a4'], ['Ngô Đức Long', 'ndlong.a4'],
].map(([name, account], i) => ({ name, account: tenantAccount(account, ['so', 'a360', 'thue'][i % 3]), tenant: ['so', 'a360', 'thue'][i % 3] }))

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
