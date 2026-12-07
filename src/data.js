/*
 * Dữ liệu minh họa cho prototype.
 * Danh sách trợ lý chép theo doc/07-12/du-lieu-mock-bang-tab-tro-ly-aoc.md: 35 dòng như dữ liệu thật trên dev ngày 07/12/2026
 * (họ tên và mã số thuế đã đổi sang dữ liệu giả, giữ định dạng và lỗi gõ) cộng 2 dòng bổ sung để đủ trạng thái.
 * 35 trợ lý có Agent = 21 hoạt động + 13 không hoạt động + 1 đang khởi động; 2 cán bộ chưa có Agent.
 * Phần tài liệu không có thì mô phỏng: % bộ nhớ, mã cán bộ, vai trò, ngày Onboard, nhật ký thao tác và biểu đồ 24 giờ.
 */
import { TENANTS } from './tenant.js'
import { byNewest } from './lib.js'

const sortNewest = list => [...list].sort(byNewest)

export const SAMPLE_DATE = '07/12/2026'
export const SNAPSHOT_AT = '09:42'
export const DEFAULT_CAPACITY_GIB = 5

/** Image của trợ lý “Bản cũ” (chưa đóng gói theo Agent), theo ví dụ trong tài liệu. */
const LEGACY_IMAGE = { tag: '2026.11.20', image: 'geoagent:2026.11.20' }
const OLD = 'old' // cột Agent = Bản cũ

/*
 * Một dòng: [họ tên, tài khoản, phòng ban, trạng thái, thời gian, Agent, phiên bản].
 * Trạng thái: active · inactive · starting. Thời gian của inactive: '7+' = “hơn 7 ngày” (không thấy chạy trong 7 ngày),
 * hoặc [khoảng, mốc ngừng]. Agent: mã Agent, hoặc OLD cho Bản cũ.
 */
const CS6 = 'Thuế cơ sở 6'
const TCS1_6 = 'THUE_TP_HN / TCS / TCS_LOAI_1 / TCS1_ 6'
const BLD = 'THUE_TP_HN / BLD'
const AOC_TEST = 'AOC / Thử nghiệm Agent'
const ROWS = {
  a360: [
    ['Nguyễn Văn An', 'nvan.han', CS6, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['Trần Minh Bảo', 'tmbao.han', CS6, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['Lê Quốc Cường', 'lqcuong.han', CS6, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['frappe.han', 'frappe.han', TCS1_6, 'active', '3 ngày', 'tro-ly-frappe', 'dev-v1'],
    ['Phạm Đức Duy', 'pdduy.han', CS6, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['Hoàng Thị Hà', 'htha.han', CS6, 'active', '4 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['Vũ Thanh Hải', 'vthai.han', CS6, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['Ngô Văn Khoa (tài khoản thử)', 'nvkhoa.han', AOC_TEST, 'active', '10 ngày', 'tro-ly-tax-a360', 'dev-v1'],
    ['test vnoo', 'vnoo.han', TCS1_6, 'active', '9 ngày', 'tro-ly-vnorganization', 'dev-v1'],
    // Dòng bổ sung: không hoạt động, biết lúc ngừng.
    ['Đỗ Văn Phong', 'dvphong.han', CS6, 'inactive', ['2 ngày', '05/12 14:30'], 'tro-ly-tax-a360', 'dev-v1'],
  ],
  hkd: [
    ['Trần Minh Bảo', 'tmbao.hkd', BLD, 'inactive', '7+', OLD],
    ['Đặng Thu Lan', 'dtlan.hkd', 'THUE_TP_HN / TCS / TCS_LOAI_1 / TCS1_ 1', 'inactive', '7+', OLD],
    ['Bùi Văn Minh', 'bvminh.hkd', 'THUE_TP_HN / TCS / TCS_LOAI_2 / TCS2_ 2', 'inactive', '7+', OLD],
    ['Hoàng Thị Hà', 'htha.hkd', BLD, 'inactive', '7+', OLD],
    ['Đinh Văn Nam', 'dvnam.hkd', BLD, 'active', '5 giờ', OLD],
    ['Lê Quốc Cường', 'lqcuong.hkd', BLD, 'active', '5 giờ', OLD],
    ['Lê Quốc Cường', 'lqcuong1.hkd', BLD, 'active', '5 giờ', OLD],
  ],
  test: [
    ['Trần Minh Bảo', 'masothue_001090012345', 'THUE_TP_HN / PHONG / PHONG_KIEM_TRA / PKT_1', 'inactive', '7+', OLD],
    ['Đặng Thu Lan', 'masothue_001185023456', 'THUE_TP_HN / TCS / TCS_LOAI_2 / TCS2_ 2', 'inactive', '7+', OLD],
    ['Đặng Thu LAn', 'landt01.bqa', 'THUE_TP_HN / TCS / TCS_LOAI_2 / TCS2_ 3', 'inactive', '7+', OLD],
    ['Lê Quốc Cường', 'masothue_001092034567', 'THUE_TP_HN / PHONG / PHONG_QLHTDN / PQLHTDN_2', 'inactive', '7+', OLD],
    ['Lê Quốc Cường', 'masothue_001092045678', 'THUE_TP_HN / PHONG / PHONG_QLHTDN / PQLHTDN_3', 'inactive', '7+', OLD],
    ['Bùi Văn Minh', 'masothue_001204056789', 'THUE_TP_HN / PHONG / PHONG_CHUC_NANG / PHONG_QTDL_QLRR', 'inactive', '7+', OLD],
    ['Hoàng Thị Hà', 'masothue_001081067890', BLD, 'inactive', '7+', OLD],
    ['Phan Thị Oanh', 'test.robot', 'THUE_TP_HN / PHONG / PHONG_KIEM_TRA / PKT_1', 'active', '23 ngày', OLD],
    ['Test model luật', 'luat.test', TCS1_6, 'active', '7 ngày', 'tro-ly-hkd-luat', 'dev-v1'],
    ['test2cbt0001', 'test2.cbt', TCS1_6, 'active', '7 ngày', 'tro-ly-cbt', 'dev-v1'],
    ['Trợ lý Thử Agent Image', 'agentimg.test', AOC_TEST, 'active', '5 ngày', OLD],
    ['Trợ lý Thử Phần 2', 'agentp2.test', AOC_TEST, 'active', '3 ngày', 'tro-ly-van-ban-cong-viec', 'dev-v1'],
    // Dòng bổ sung: đang khởi động.
    ['Vũ Thị Giang', 'vtgiang.test', AOC_TEST, 'starting', null, 'tro-ly-cbt', 'dev-v1'],
  ],
  ai: [
    ['Mai Văn Quang', 'quangtest3mcp.ai', BLD, 'active', '2 ngày', 'tro-ly-van-ban-cong-viec', 'dev-v1'],
    ['SMARTSEARCH1', 'smartsearch.ai', TCS1_6, 'active', '9 ngày', 'tro-ly-smartsearch', 'dev-v1'],
    ['Ngô Văn Khoa (tài khoản thử)', 'nvkhoa.ai', AOC_TEST, 'active', '2 ngày', 'tro-ly-van-ban', 'dev-v4'],
    ['Trợ lý Thử nghiệm Khoa', 'nvkhoa_test.ai', 'AOC / Thử nghiệm', 'active', '3 ngày', 'tro-ly-van-ban', 'dev-v2'],
  ],
  a4: [
    ['Lê Quốc Cường', 'lqcuong.a4', 'THUE_TP_HN / PHONG / PHONG_CHUC_NANG / PHONG_TCCB', 'inactive', '7+', OLD],
  ],
}

/** % bộ nhớ dài hạn theo khóa trợ lý (mô phỏng; tài liệu không có). Trợ lý không chạy hơn 7 ngày hoặc đang khởi động: chưa đo được. */
const MEMORY = { b0: 34, b1: 41, b2: 52, b3: 84, b4: 27, b5: 19, b6: 38, b7: 12, b8: 23, b9: 46, b14: 31, b15: 22, b16: 9, b24: 61, b25: 17, b26: 8, b27: 26, b28: 14, b30: 11, b31: 91, b32: 29, b33: 6 }

/** Đơn vị = tên tab (tenant); phòng ban lấy theo dữ liệu. Dùng cho chọn phòng ban khi thêm cán bộ mới. */
export const UNITS = Object.fromEntries(Object.entries(ROWS).map(([t, rows]) => [TENANTS[t].name, [...new Set(rows.map(r => r[2]))]]))

const TITLES = { 'Cấp Chuyên viên': 'Chuyên viên', 'Cấp Quản lý': 'Trưởng phòng', 'Cấp Lãnh đạo': 'Phó Giám đốc' }
const SAMPLE_DAY = new Date(2026, 11, 7)
const dayMonth = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const initialsOf = name => name.split(/[\s.]+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase()
const daysIn = text => /ngày/.test(text ?? '') ? parseInt(text, 10) : 0

/** Hồ sơ cán bộ: họ tên, đơn vị, phòng ban theo tài liệu; mã cán bộ, vai trò, ngày Onboard là mô phỏng. */
export function staffOf(name, index, tenant, dept, minDays = 0) {
  const role = index % 11 === 5 ? 'Cấp Lãnh đạo' : index % 6 === 1 ? 'Cấp Quản lý' : 'Cấp Chuyên viên'
  const days = Math.max(minDays, 12 + (index * 13) % 60)
  const onboarded = new Date(SAMPLE_DAY); onboarded.setDate(onboarded.getDate() - days)
  return {
    fullName: name, staffId: `CB${String(100 + index).padStart(10, '0')}`,
    unit: TENANTS[tenant].name, dept, role, title: TITLES[role],
    status: 'active', onboardedAt: dayMonth(onboarded), onboardedDays: days,
  }
}

function makeBot([name, account, dept, status, time, agent, version], index, tenant) {
  const key = `b${index}`
  const down = status === 'inactive' ? (time === '7+' ? { downFor: 'hơn 7 ngày', stale: true } : { downFor: time[0], downSince: time[1] }) : {}
  return {
    key, name, tenant, account, status,
    memory: MEMORY[key] ?? null, capacityGib: DEFAULT_CAPACITY_GIB, measuredAt: SNAPSHOT_AT,
    ...(agent === OLD ? { agent: null, version: null, legacy: LEGACY_IMAGE } : { agent, version }),
    ...(status === 'active' && { upFor: time }),
    ...down,
    initials: initialsOf(name),
    staff: staffOf(name, index, tenant, dept, daysIn(status === 'active' ? time : null)),
  }
}

export const baseBots = Object.entries(ROWS).flatMap(([tenant, rows]) => rows.map(r => [r, tenant]))
  .map(([row, tenant], i) => makeBot(row, i, tenant))

/** Trợ lý bổ sung cho kịch bản “Có trợ lý đã tắt” (không có trong dữ liệu thật): khớp thao tác “Tắt trợ lý” lúc 07:30. */
export const offBot = { ...makeBot(['Trần Minh Quân', 'tmquan.a4', BLD, 'active', '30 ngày', OLD], 90, 'a4'), status: 'off', upFor: undefined, memory: 44, measuredAt: '07:30' }
offBot.staff.status = 'left'

/** Cán bộ có hồ sơ nhưng chưa có Agent: 2 dòng “Chưa có Agent” của tài liệu. Không cộng vào tổng trợ lý. */
export const STAFF_NO_AGENT = [
  ['Bùi Văn Minh', 'masothue_ 001204056789', 'THUE_TP_HN / TCS / TCS_LOAI_2 / TCS2_ 2', 'test', 'Chưa Onboard'],
  ['Lê Quốc Cường', 'lqcuong.ai', BLD, 'ai', 'Lỗi Onboard ở bước tạo phòng chat (09:35)'],
].map(([name, account, dept, tenant, note], i) => ({ key: `s${i}`, name, tenant, account, status: 'noagent', note, agent: null, version: null, memory: null, staff: { ...staffOf(name, 40 + i, tenant, dept), onboardedAt: null, onboardedDays: null } }))

/** Agent đang chạy trong namespace nhưng không gắn trợ lý nào trong DB AOC. Tên kỹ thuật mô phỏng. */
export const ORPHAN_AGENTS = [
  { name: 'openclaw-agent-test-07-0', status: 'active', since: '4 ngày', tenant: 'test' },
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
 * Mỗi bản ghi là một lần thao tác (cấp workflow), mới nhất trước. Toàn bộ nhật ký là mô phỏng.
 * bots: khóa trợ lý liên quan (nếu có trong danh sách). step: bước đang chạy hoặc bước dừng (chỉ Onboard).
 */
export const initialEvents = sortNewest([
  { id: 'e1', day: 'today', time: '09:40', action: 'Onboard', target: 'openclaw-vtgiang-test', actor: 'aoc_admin', status: 'pending', detail: 'Đang khởi tạo trợ lý', bots: ['b29'], tenant: 'test', step: 5 },
  { id: 'e2', day: 'today', time: '09:35', action: 'Onboard', target: 'openclaw-lqcuong-ai', actor: 'aoc_admin', status: 'failed', detail: 'Dừng ở bước tạo phòng chat: hệ thống chat đang quá tải', bots: [], tenant: 'ai', step: 2, error: 'Hệ thống chat trả mã 429 (quá tải). Có thể chạy lại sau ít phút.', endedAt: '09:36' },
  { id: 'e3', day: 'today', time: '09:30', action: 'Onboard', target: 'Lô 3 cán bộ thử nghiệm', actor: 'aoc_admin', status: 'pending', detail: 'Xong 1/3, 1 đang tạo, 1 lỗi', bots: [], tenant: 'test' },
  { id: 'e5', day: 'today', time: '09:15', action: 'Đổi MCP', target: 'tro-ly-tax-a360 dev-v1 · 8 trợ lý', actor: 'aoc_admin', status: 'success', detail: 'Bật Calendar, sửa khóa Plane', bots: [], tenant: 'a360', endedAt: '09:16' },
  { id: 'e6', day: 'today', time: '09:05', action: 'Repair', target: 'openclaw-dvphong-han', actor: 'vanhanh01', status: 'failed', detail: 'Đã khởi tạo lại nhưng trợ lý chưa hoạt động', bots: ['b9'], endedAt: '09:12' },
  { id: 'e7', day: 'today', time: '08:42', action: 'Upgrade', target: '2 trợ lý → tro-ly-van-ban dev-v4', actor: 'aoc_admin', status: 'failed', detail: 'Xong 1/2. openclaw-nvkhoa-test-ai vẫn chạy dev-v2', bots: ['b33'], tenant: 'ai', endedAt: '08:58' },
  { id: 'e8', day: 'today', time: '07:30', action: 'Tắt trợ lý', target: 'openclaw-tmquan-a4', actor: 'aoc_admin', status: 'success', detail: 'Cán bộ chuyển công tác, giữ bộ nhớ 30 ngày', bots: ['b90'], tenant: 'a4', endedAt: '07:31' },
  { id: 'e4', day: 'today', time: '04:35', action: 'Repair', target: 'openclaw-dvnam-hkd', actor: 'aoc_admin', status: 'success', detail: 'Đã khôi phục trợ lý', bots: ['b14'], endedAt: '04:42' },
  { id: 'e9', day: 'yesterday', time: '16:20', action: 'Reset', target: 'openclaw-tmbao-han', actor: 'vanhanh01', status: 'success', detail: 'Xóa phiên làm việc cũ, giữ bộ nhớ dài hạn', bots: ['b1'], endedAt: '16:22' },
  /* Sự kiện hệ thống ghi chung nhật ký (không phải thao tác quản lý Agent): kind 'system'. Bộ lọc mặc định vẫn hiện; có thể ẩn Nhắc hộ KD. */
  { id: 'e10', day: 'today', time: '09:38', action: 'Hộ KD đăng nhập', target: 'openclaw-hkd-pod-01', actor: 'Hộ KD Ng*** Th** H***', status: 'success', detail: 'Đăng nhập vào chỗ 1 của pod hkd-pod-01', bots: [], tenant: 'hkd', endedAt: '09:38', kind: 'system' },
  { id: 'e11', day: 'today', time: '09:00', action: 'Nhắc hộ KD', target: 'openclaw-hkd-pod-01', actor: 'Lịch tự động', status: 'success', detail: 'Gửi nhắc hạn nộp tờ khai cho 6 hộ', bots: [], tenant: 'hkd', endedAt: '09:01', kind: 'system' },
  { id: 'e12', day: 'today', time: '08:30', action: 'Đồng bộ Plane', target: '12 trợ lý', actor: 'aoc_admin', status: 'success', detail: 'Lấy Plane key cho 12 trợ lý; chưa khởi động lại trợ lý nào', bots: [], endedAt: '08:31', kind: 'system' },
  { id: 'e13', day: 'today', time: '08:12', action: 'Đổi model của key LLM', target: 'Key LiteLLM của tenant', actor: 'aoc_admin', status: 'success', detail: 'Thêm gpt-4.1 vào danh sách model được phép', bots: [], endedAt: '08:12', kind: 'system' },
  { id: 'e14', day: 'today', time: '08:05', action: 'Reset', target: 'openclaw-lqcuong-a4', actor: 'vanhanh01', status: 'stopped', detail: 'Quy trình dừng giữa chừng sau bước xóa Agent, không ghi kết quả cuối', bots: ['b34'], endedAt: '08:09' },
  { id: 'e15', day: 'today', time: '07:50', action: 'Xem khoá bí mật', target: 'openclaw-dvphong-han', actor: 'aoc_admin', status: 'success', detail: 'Xem danh sách khóa có/không (không hiện giá trị)', bots: ['b9'], endedAt: '07:50', kind: 'system' },
  { id: 'e16', day: 'yesterday', time: '17:30', action: 'Nhắc hộ KD', target: 'openclaw-hkd-pod-01', actor: 'Lịch tự động', status: 'success', detail: 'Gửi nhắc cập nhật sổ sách cho 4 hộ', bots: [], tenant: 'hkd', endedAt: '17:30', kind: 'system' },
  { id: 'e17', day: 'yesterday', time: '15:10', action: 'Onboard từ AD', target: 'Lô b-20261206-1510 · 3 cán bộ', actor: 'aoc_admin', status: 'success', detail: 'Xong 3/3 cán bộ từ file Excel LDAP/AD', bots: [], tenant: 'a360', endedAt: '15:22' },
])

/**
 * Số trợ lý hoạt động trong 24 giờ (mô phỏng), tính theo đúng các trợ lý đang xem để khớp mẫu số của từng tenant.
 * Đường bậc thang: mốc hàng giờ 10:00 → 08:00, thêm 08:45, 09:15 và 09:42 (hiện tại). Phút tính từ 09:42 hôm trước.
 * Trợ lý “chạy được 5 giờ” chỉ được đếm từ 04:42; trợ lý trong lô Upgrade e7 ngừng ở điểm đo 08:45.
 */
const POINTS = [
  ...Array.from({ length: 23 }, (_, i) => ({ minute: 18 + i * 60, label: `${String((10 + i) % 24).padStart(2, '0')}:00` })),
  { minute: 1383, label: '08:45' }, { minute: 1413, label: '09:15' }, { minute: 1440, label: '09:42' },
]
/** Mốc sự kiện có trong nhật ký (thao tác e7). Chỉ ghi trùng thời điểm, không khẳng định nguyên nhân. */
export const HISTORY_ANNOTATION = { minute: 1380, name: 'Upgrade 2 trợ lý', time: '08:42', bots: ['b32', 'b33'] }
const DIP = { b32: [1383, 1413] }
const upSince = b => /giờ/.test(b.upFor ?? '') ? 1440 - parseInt(b.upFor, 10) * 60 : 0
export function historyFor(bots) {
  const active = bots.filter(b => b.status === 'active')
  return POINTS.map(p => ({ ...p, value: active.filter(b => upSince(b) <= p.minute && !(DIP[b.key] && p.minute >= DIP[b.key][0] && p.minute < DIP[b.key][1])).length }))
}
