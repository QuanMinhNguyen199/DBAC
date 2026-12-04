/*
 * Dữ liệu minh họa cho prototype. Tên và dung lượng chép theo ảnh tham chiếu; thời điểm, tài khoản
 * chưa đọc rõ, các bước thao tác và mốc giờ của biểu đồ là mô phỏng. Không phải số liệu vận hành.
 * Fixture chuẩn (DASHBOARD-DESIGN §15): 30 trợ lý = 26 hoạt động + 4 không hoạt động; 29 đo được bộ nhớ;
 * 2 từ 80% (1 từ 90%); 9 thao tác = 4 thành công + 3 lỗi + 2 đang chạy.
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
const agentOf = i => i === 4 ? 'tro-ly-hkd-luat' : i % 3 === 0 ? 'tro-ly-van-ban-cong-viec' : 'tro-ly-tax-a360'
/** Phiên bản đang chạy (tên phiên bản Agent). Agent thuế có hai phiên bản cùng được dùng — fixture §19. */
const versionOf = i => i === 4 ? 'v3' : i % 3 === 0 ? 'v7' : i % 3 === 1 ? 'v12' : 'v11'

// Phần tử thứ 5 (tùy chọn): tên bot riêng, cho bot không gắn tài khoản cán bộ (pod HKD dùng chung).
const makeBot = ([name, account, memory, status, assistant], index) => ({
  key: `b${index}`, name, account: tenantAccount(account), memory, status, ...(assistant && { assistant }),
  capacityGib: DEFAULT_CAPACITY_GIB,
  agent: agentOf(index),
  version: versionOf(index),
  initials: initialsOf(name),
  measuredAt: SNAPSHOT_AT,
})

export const baseBots = SEED.map(makeBot)

/** Trợ lý bổ sung cho fixture “Có trợ lý đã tắt”: khớp thao tác “Tắt trợ lý Trần Minh Quân” lúc 07:30. */
export const offBot = { ...makeBot(['Trần Minh Quân', 'tmquan.a4', 44, 'off'], 30), measuredAt: '07:30' }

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
export const initialEvents = [
  { id: 'e1', day: 'today', time: '09:40', action: 'Onboard', target: 'openclaw-lmchau-ai', actor: 'aoc_admin', status: 'pending', detail: 'Đang khởi tạo trợ lý', bots: ['b3'], step: 5 },
  { id: 'e2', day: 'today', time: '09:35', action: 'Onboard', target: 'openclaw-lthha-ai', actor: 'aoc_admin', status: 'failed', detail: 'Dừng ở bước tạo phòng chat: hệ thống chat đang quá tải', bots: [], step: 2, error: 'Hệ thống chat trả mã 429 (quá tải). Có thể chạy lại sau ít phút.', endedAt: '09:36' },
  { id: 'e3', day: 'today', time: '09:30', action: 'Onboard', target: 'Lô 12 cán bộ phòng Tin học', actor: 'aoc_admin', status: 'pending', detail: 'Xong 7/12, 3 đang tạo, 1 lỗi', bots: [] },
  { id: 'e4', day: 'today', time: '09:20', action: 'Repair', target: 'openclaw-dvdung-ai', actor: 'aoc_admin', status: 'success', detail: 'Đã khôi phục trợ lý và nhận cấu hình MCP mới', bots: ['b6'], endedAt: '09:24' },
  { id: 'e5', day: 'today', time: '09:15', action: 'Đổi MCP', target: 'tro-ly-van-ban-cong-viec v7 · 10 trợ lý', actor: 'aoc_admin', status: 'success', detail: 'Bật Calendar, sửa khóa Plane', bots: [], endedAt: '09:16' },
  { id: 'e6', day: 'today', time: '09:05', action: 'Repair', target: 'openclaw-vnoo-ai', actor: 'vanhanh01', status: 'failed', detail: 'Đã khởi tạo lại nhưng trợ lý chưa hoạt động', bots: ['b1'], endedAt: '09:12' },
  { id: 'e7', day: 'today', time: '08:42', action: 'Upgrade', target: '8 trợ lý → tro-ly-tax-a360 v12', actor: 'aoc_admin', status: 'failed', detail: 'Xong 6/8. openclaw-ptyen-ai, openclaw-ndlong-ai chưa hoạt động', bots: ['b0', 'b2'], endedAt: '08:58' },
  { id: 'e8', day: 'today', time: '07:30', action: 'Tắt trợ lý', target: 'openclaw-tmquan-ai', actor: 'aoc_admin', status: 'success', detail: 'Cán bộ chuyển công tác, giữ bộ nhớ 30 ngày', bots: ['b30'], endedAt: '07:31' },
  { id: 'e9', day: 'yesterday', time: '16:20', action: 'Reset', target: 'openclaw-dccuong-ai', actor: 'vanhanh01', status: 'success', detail: 'Xóa phiên làm việc cũ, giữ bộ nhớ dài hạn', bots: ['b5'], endedAt: '16:22' },
]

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
