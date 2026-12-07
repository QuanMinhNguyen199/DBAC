/*
 * Dữ liệu minh họa cho prototype. Tên và dung lượng chép theo ảnh tham chiếu; thời điểm, tài khoản
 * chưa đọc rõ, các bước thao tác và mốc giờ của biểu đồ là mô phỏng. Không phải số liệu vận hành.
 * Fixture chuẩn (DASHBOARD-DESIGN §15): 30 trợ lý = 26 hoạt động + 4 không hoạt động; 29 đo được bộ nhớ;
 * 2 từ 80% (1 từ 90%); 9 thao tác quản lý = 4 thành công + 3 lỗi + 2 đang chạy, thêm 1 Reset dừng giữa chừng,
 * 1 Onboard từ AD và 6 sự kiện hệ thống (Hộ KD, Plane, key LLM, xem khóa). 2 trợ lý chạy image cũ (“Bản cũ”).
 */
import { tenantAccount } from './tenant.js'

export const SAMPLE_DATE = '01/12/2026'
export const SNAPSHOT_AT = '09:42'
export const DEFAULT_CAPACITY_GIB = 5

// [tên, tài khoản, % bộ nhớ (null = chưa đo được), trạng thái]
const SEED = [
  ['Phan Thị Yến', 'ptyen.a4', 31, 'inactive'], ['test vnoo', 'vnoo.han', 23, 'inactive'],
  ['Ngô Đức Long', 'ndlong.a4', null, 'inactive'], ['Lê Minh Châu', 'lmchau.ai', 1, 'inactive'],
  ['Trợ lý hộ kinh doanh', 'Dùng chung cho các hộ', 91, 'active', 'hkd-pod-01'], ['Đinh Cao Cường', 'dccuong.han', 84, 'active'],
  ['Đỗ Việt Dũng', 'dvdung.han', 61, 'active'], ['SMARTSEARCH1', 'smartsearch.ai', 57, 'active'],
  ['Đào Thu Hằng', 'dthang.a4', 52, 'active'], ['Hoàng Đức Anh', 'hdanh.han', 45, 'active'],
  ['Trần Văn Sơn', 'tvson.han', 41, 'active'], ['Cao Thị Hoa', 'cthoa.a4', 39, 'active'],
  ['Phạm Thị Hương Lan', 'pthlan.a4', 38, 'active'], ['Lê Quang Hải', 'lqhai.han', 36, 'active'],
  ['Lý Minh Tâm', 'lmtam.a4', 35, 'active'], ['Đinh Hoàng Kiên', 'dhkien.han', 33, 'active'],
  ['Bùi Xuân Trung', 'bxtrung.a4', 33, 'active'], ['Nguyễn Thị Bảo Ngọc', 'ntbngoc.han', 30, 'active'],
  ['Vũ Thị Nga', 'vtnga.a4', 28, 'active'], ['Nguyễn Thị Thảo', 'ntthao.han', 27, 'active'],
  ['Đỗ Minh Long', 'dmlong.a4', 27, 'active'], ['Mai Anh Tuấn', 'matuan.han', 26, 'active'],
  ['Hoàng Văn Tuấn', 'hvtuan.a4', 24, 'active'], ['Phạm Thu Trang', 'pttrang.han', 22, 'active'],
  ['Vũ Hải Đăng', 'vhdang.a4', 21, 'active'], ['Bùi Thị Mai', 'btmai.han', 19, 'active'],
  ['Nguyễn Thu Hương', 'nthuong.a4', 18, 'active'], ['Trịnh Văn Hùng', 'tvhung.han', 17, 'active'],
  ['Đặng Quốc Huy', 'dqhuy.a4', 12, 'active'], ['test2cbt0001', 'test2cbt0001.ai', 9, 'active'],
]

const SPECIAL_INITIALS = { 'Trợ lý hộ kinh doanh': 'HKD', SMARTSEARCH1: 'S', 'test vnoo': 'TV' }
const initialsOf = name => SPECIAL_INITIALS[name] ?? name.split(' ').slice(-2).map(w => w[0]).join('').toUpperCase()
/**
 * Tenant của trợ lý (mô phỏng): pod HKD dùng chung thuộc tenant hkd; còn lại chia đều cho Sở, A360, Thuế.
 * Mỗi tenant chỉ dùng Agent của mình (nhánh dev_<tenant>).
 */
const tenantOf = i => i === 4 ? 'hkd' : ['so', 'a360', 'thue'][i % 3]
const AGENT_OF_TENANT = { so: 'tro-ly-van-ban-cong-viec', a360: 'tro-ly-tax-a360', thue: 'tro-ly-ke-khai-thue', hkd: 'tro-ly-hkd-luat' }
const agentOf = i => AGENT_OF_TENANT[tenantOf(i)]
/** Phiên bản đang chạy. Agent A360 và Agent kê khai thuế mỗi Agent có hai phiên bản cùng được dùng — fixture §19. */
const versionOf = i => ({ hkd: 'v3', so: 'v7', a360: i % 6 === 1 ? 'v11' : 'v12', thue: i % 6 === 2 ? 'v4' : 'v5' })[tenantOf(i)]

/*
 * Hồ sơ cán bộ (mô phỏng): đơn vị, phòng ban, vai trò, mã cán bộ 12 ký tự, ngày Onboard.
 * Đơn vị là đơn vị trực thuộc trong tenant hiện tại, không phải tenant khác (một bản aoc-ui = một tenant).
 */
export const UNITS = {
  'Văn phòng Sở': ['Phòng Hành chính', 'Phòng Tổng hợp'],
  'Trung tâm Chuyển đổi số': ['Phòng Kỹ thuật số', 'Phòng Hạ tầng'],
  'Chi cục Thuế khu vực I': ['Đội Kê khai', 'Đội Kiểm tra'],
  'Nhóm thử nghiệm': ['Tổ thử nghiệm'],
}
const UNIT_NAMES = Object.keys(UNITS)
const TEST_ACCOUNTS = ['test vnoo', 'test2cbt0001', 'SMARTSEARCH1']
const TITLES = { 'Cấp Chuyên viên': 'Chuyên viên', 'Cấp Quản lý': 'Trưởng phòng', 'Cấp Lãnh đạo': 'Phó Giám đốc' }
const SAMPLE_DAY = new Date(2026, 11, 1)
const dayMonth = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
/** Thời điểm Agent ngừng (chỉ trợ lý không hoạt động) — dạng [mốc, khoảng]. */
const DOWN_SINCE = { 0: ['30/11 16:02', '18 giờ'], 1: ['01/12 05:10', '4 giờ'], 2: ['22/11 08:00', 'hơn 7 ngày'], 3: ['01/12 07:45', '2 giờ'] }
/** Hai trợ lý còn chạy image cũ, chưa đóng gói theo Agent (nhánh dev_agent-<mã>). */
const LEGACY = { 'Trịnh Văn Hùng': { tag: 'dev-c0a83e21', image: 'harbor.geo/aoc/openclaw-officer:dev-c0a83e21' }, 'Đặng Quốc Huy': { tag: 'dev-5b1f02aa', image: 'harbor.geo/aoc/openclaw-officer:dev-5b1f02aa' } }

export function staffOf(name, index, shared) {
  if (shared) return null // pod dùng chung cho hộ kinh doanh: không gắn hồ sơ cán bộ
  const unit = TEST_ACCOUNTS.includes(name) ? 'Nhóm thử nghiệm' : UNIT_NAMES[index % 3]
  const role = index % 11 === 5 ? 'Cấp Lãnh đạo' : index % 6 === 1 ? 'Cấp Quản lý' : 'Cấp Chuyên viên'
  const days = 20 + (index * 13) % 70
  const onboarded = new Date(SAMPLE_DAY); onboarded.setDate(onboarded.getDate() - days)
  return {
    fullName: name, staffId: `CB${String(100 + index).padStart(10, '0')}`,
    unit, dept: UNITS[unit][index % UNITS[unit].length], role, title: TITLES[role],
    status: index === 2 ? 'suspended' : 'active',
    onboardedAt: dayMonth(onboarded), onboardedDays: days,
  }
}

// Phần tử thứ 5 (tùy chọn): tên bot riêng, cho bot không gắn tài khoản cán bộ (pod HKD dùng chung).
const makeBot = ([name, account, memory, status, assistant], index) => ({
  key: `b${index}`, name, tenant: tenantOf(index), account: tenantAccount(account, tenantOf(index)), memory, status, ...(assistant && { assistant }),
  capacityGib: DEFAULT_CAPACITY_GIB,
  ...(LEGACY[name] ? { agent: null, version: null, legacy: LEGACY[name] } : { agent: agentOf(index), version: versionOf(index) }),
  initials: initialsOf(name),
  measuredAt: SNAPSHOT_AT,
  staff: staffOf(name, index, !!assistant),
  ...(DOWN_SINCE[index] && status === 'inactive' && { downSince: DOWN_SINCE[index][0], downFor: DOWN_SINCE[index][1] }),
})

export const baseBots = SEED.map(makeBot)

/** Trợ lý bổ sung cho fixture “Có trợ lý đã tắt”: khớp thao tác “Tắt trợ lý Trần Minh Quân” lúc 07:30. */
export const offBot = { ...makeBot(['Trần Minh Quân', 'tmquan.a4', 44, 'off'], 30), measuredAt: '07:30' }
offBot.staff.status = 'left'

/**
 * Cán bộ đã có hồ sơ trong AOC nhưng chưa có Agent (chưa Onboard xong hoặc Agent đã bị gỡ).
 * Không cộng vào tổng trợ lý; chỉ hiện ở bộ lọc “Chưa có Agent” của danh sách.
 */
export const STAFF_NO_AGENT = [
  ['Lê Thu Hà', 'lthha.ai', 'Lỗi Onboard ở bước tạo phòng chat (09:35)', 'so'],
  ['Nguyễn Văn Khải', 'nvkhai.han', 'Chưa Onboard', 'a360'],
  ['Trần Thị Mỹ', 'ttmy.han', 'Chưa Onboard', 'thue'],
].map(([name, account, note, tenant], i) => ({ key: `s${i}`, name, tenant, account: tenantAccount(account, tenant), status: 'noagent', note, staff: { ...staffOf(name, 40 + i), onboardedAt: null, onboardedDays: null } }))

/** Agent đang chạy trong namespace nhưng không gắn trợ lý nào trong DB AOC. Tên kỹ thuật mô phỏng. */
export const ORPHAN_AGENTS = [
  { name: 'openclaw-agent-test-07-0', status: 'active', since: '4 ngày', tenant: 'so' },
]

/** Các bước Onboard theo ảnh tham chiếu. Thao tác khác chưa có tổng bước đáng tin cậy nên không hiện “x/y bước”. */
export const ONBOARD_STEPS = [
  ['Tạo tài khoản chat', 'synapse.ensure_users'],
  ['Tạo bot', 'synapse.ensure_bot'],
  ['Tạo phòng chat', 'synapse.ensure_room'],
  ['Cấp khóa AI', 'litellm.ensure_key'],
  ['Lưu cấu hình', 'aoc.save_config'],
  ['Khởi tạo trợ lý', 'k8s.apply_openclaw'],
  ['Chờ Agent hoạt động', 'k8s.wait_ready'],
]

/**
 * Mỗi bản ghi là một lần thao tác (cấp workflow), mới nhất trước.
 * bots: khóa trợ lý liên quan (nếu có trong danh sách). step: bước đang chạy hoặc bước dừng (chỉ Onboard).
 */
const RAW_EVENTS = [
  { id: 'e1', day: 'today', time: '09:40', action: 'Onboard', target: 'openclaw-lmchau-ai', actor: 'aoc_admin', status: 'pending', detail: 'Đang khởi tạo trợ lý', bots: ['b3'], step: 5 },
  { id: 'e2', day: 'today', time: '09:35', action: 'Onboard', target: 'openclaw-lthha-ai', actor: 'aoc_admin', status: 'failed', detail: 'Dừng ở bước tạo phòng chat: hệ thống chat đang quá tải', bots: [], tenant: 'so', step: 2, error: 'Hệ thống chat trả mã 429 (quá tải). Có thể chạy lại sau ít phút.', endedAt: '09:36' },
  { id: 'e3', day: 'today', time: '09:30', action: 'Onboard', target: 'Lô 12 cán bộ phòng Tin học', actor: 'aoc_admin', status: 'pending', detail: 'Xong 7/12, 3 đang tạo, 1 lỗi', bots: [], tenant: 'so' },
  { id: 'e4', day: 'today', time: '09:20', action: 'Repair', target: 'openclaw-dvdung-ai', actor: 'aoc_admin', status: 'success', detail: 'Đã khôi phục trợ lý và nhận cấu hình MCP mới', bots: ['b6'], endedAt: '09:24' },
  { id: 'e5', day: 'today', time: '09:15', action: 'Đổi MCP', target: 'tro-ly-van-ban-cong-viec v7 · 10 trợ lý', actor: 'aoc_admin', status: 'success', detail: 'Bật Calendar, sửa khóa Plane', bots: [], tenant: 'so', endedAt: '09:16' },
  { id: 'e6', day: 'today', time: '09:05', action: 'Repair', target: 'openclaw-vnoo-ai', actor: 'vanhanh01', status: 'failed', detail: 'Đã khởi tạo lại nhưng trợ lý chưa hoạt động', bots: ['b1'], endedAt: '09:12' },
  { id: 'e7', day: 'today', time: '08:42', action: 'Upgrade', target: '8 trợ lý → tro-ly-van-ban-cong-viec v7', actor: 'aoc_admin', status: 'failed', detail: 'Xong 6/8. openclaw-ptyen-ai, openclaw-dvdung-ai chưa hoạt động', bots: ['b0', 'b6'], endedAt: '08:58' },
  { id: 'e8', day: 'today', time: '07:30', action: 'Tắt trợ lý', target: 'openclaw-tmquan-ai', actor: 'aoc_admin', status: 'success', detail: 'Cán bộ chuyển công tác, giữ bộ nhớ 30 ngày', bots: ['b30'], endedAt: '07:31' },
  { id: 'e9', day: 'yesterday', time: '16:20', action: 'Reset', target: 'openclaw-dccuong-ai', actor: 'vanhanh01', status: 'success', detail: 'Xóa phiên làm việc cũ, giữ bộ nhớ dài hạn', bots: ['b5'], endedAt: '16:22' },
  /* Sự kiện hệ thống ghi chung nhật ký (không phải thao tác quản lý Agent): kind 'system'. Bộ lọc mặc định vẫn hiện; có thể ẩn Nhắc hộ KD. */
  { id: 'e10', day: 'today', time: '09:38', action: 'Hộ KD đăng nhập', target: 'openclaw-hkd-pod-01', actor: 'Hộ KD Ng*** Th** H***', status: 'success', detail: 'Đăng nhập vào chỗ 1 của pod hkd-pod-01', bots: ['b4'], endedAt: '09:38', kind: 'system' },
  { id: 'e11', day: 'today', time: '09:00', action: 'Nhắc hộ KD', target: 'openclaw-hkd-pod-01', actor: 'Lịch tự động', status: 'success', detail: 'Gửi nhắc hạn nộp tờ khai cho 6 hộ', bots: ['b4'], endedAt: '09:01', kind: 'system' },
  { id: 'e12', day: 'today', time: '08:30', action: 'Đồng bộ Plane', target: '12 trợ lý', actor: 'aoc_admin', status: 'success', detail: 'Lấy Plane key cho 12 trợ lý; chưa khởi động lại trợ lý nào', bots: [], endedAt: '08:31', kind: 'system' },
  { id: 'e13', day: 'today', time: '08:12', action: 'Đổi model của key LLM', target: 'Key LiteLLM của tenant', actor: 'aoc_admin', status: 'success', detail: 'Thêm gpt-4.1 vào danh sách model được phép', bots: [], endedAt: '08:12', kind: 'system' },
  { id: 'e14', day: 'today', time: '08:05', action: 'Reset', target: 'openclaw-ptyen-ai', actor: 'vanhanh01', status: 'stopped', detail: 'Quy trình dừng giữa chừng sau bước xóa Agent, không ghi kết quả cuối', bots: ['b0'], endedAt: '08:09' },
  { id: 'e15', day: 'today', time: '07:50', action: 'Xem khoá bí mật', target: 'openclaw-dvdung-ai', actor: 'aoc_admin', status: 'success', detail: 'Xem danh sách khóa có/không (không hiện giá trị)', bots: ['b6'], endedAt: '07:50', kind: 'system' },
  { id: 'e16', day: 'yesterday', time: '17:30', action: 'Nhắc hộ KD', target: 'openclaw-hkd-pod-01', actor: 'Lịch tự động', status: 'success', detail: 'Gửi nhắc cập nhật sổ sách cho 4 hộ', bots: ['b4'], endedAt: '17:30', kind: 'system' },
  { id: 'e17', day: 'yesterday', time: '15:10', action: 'Onboard từ AD', target: 'Lô b-20261130-1510 · 8 cán bộ', actor: 'aoc_admin', status: 'success', detail: 'Xong 8/8 cán bộ từ file Excel LDAP/AD', bots: [], tenant: 'thue', endedAt: '15:42' },
]

/** Tên trợ lý trong nhật ký theo đuôi tenant của cán bộ (ptyen.so → openclaw-ptyen-so). */
const PEOPLE = [...baseBots, offBot, ...STAFF_NO_AGENT]
const renameAssistants = text => text.replace(/openclaw-([a-z0-9]+)-ai\b/g, (m, user) => {
  const p = PEOPLE.find(b => b.account.startsWith(`${user}.`))
  return p ? `openclaw-${user}-${p.tenant}` : m
})
export const initialEvents = RAW_EVENTS.map(e => ({ ...e, target: renameAssistants(e.target), detail: renameAssistants(e.detail) }))

/**
 * Số trợ lý hoạt động trong 24 giờ: giá trị giữ nguyên tới điểm kế tiếp (đường bậc thang).
 * Giá trị theo bản replicate; mốc giờ là mô phỏng. Phút tính từ 09:42 hôm trước.
 */
const HOURLY = [28, 28, 28, 28, 28, 28, 28, 27, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 27, 28, 28] // 10:00 → 08:00
export const history24h = [
  ...HOURLY.map((v, i) => ({ minute: 18 + i * 60, label: `${String((10 + i) % 24).padStart(2, '0')}:00`, value: v })),
  { minute: 1383, label: '08:45', value: 20 },
  { minute: 1413, label: '09:15', value: 26 },
  { minute: 1440, label: '09:42', value: 26 },
]
/** Mốc sự kiện có trong nhật ký (thao tác e7). Chỉ ghi trùng thời điểm, không khẳng định nguyên nhân. */
export const HISTORY_ANNOTATION = { minute: 1380, name: 'Upgrade 8 trợ lý', time: '08:42' }
