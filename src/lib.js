export const cx = (...parts) => parts.filter(Boolean).join(' ')

export const BOT_STATUS = {
  active: 'Hoạt động',
  inactive: 'Không hoạt động',
  starting: 'Đang khởi động',
  off: 'Đã tắt',
  unknown: 'Chưa có số liệu',
  noagent: 'Chưa có Agent',
}
/** stopped: quy trình dừng giữa chừng, không ghi kết quả cuối (khác với Lỗi). */
export const RESULT = { pending: 'Đang chạy', success: 'Thành công', failed: 'Lỗi', stopped: 'Dừng giữa chừng' }

/** Trạng thái hồ sơ cán bộ (DB AOC), tách khỏi trạng thái Agent đo từ Prometheus. */
export const STAFF_STATUS = { active: 'Đang hoạt động', suspended: 'Tạm đình chỉ', left: 'Ngừng hoạt động' }
export const STAFF_ROLES = ['Cấp Chuyên viên', 'Cấp Quản lý', 'Cấp Lãnh đạo']
export const SALUTATIONS = ['Anh', 'Chị', 'Ông', 'Bà']

/** Agent · phiên bản dạng chữ; bot chạy image cũ (chưa đóng gói theo Agent) ghi “Bản cũ”. */
export const agentText = bot => bot.legacy ? 'Bản cũ' : bot.agent ? `${bot.agent} ${bot.version}` : '—'

export const ROLES = {
  admin: { account: 'aoc_admin', label: 'Quản trị' },
  ops: { account: 'vanhanh01', label: 'Vận hành' },
  viewer: { account: 'giamsat01', label: 'Chỉ xem' },
}

/**
 * Mức bộ nhớ dài hạn (đặc tả D03, ngưỡng chờ duyệt). Bốn mức đầu không chồng nhau, dùng cho cột “Mức”.
 * `high` là bộ lọc gộp “từ 80%” để thẻ Tổng quan dẫn sang. m: % đã dùng, null khi chưa đo được.
 */
export const MEMORY_LEVELS = {
  critical: { label: 'Từ 90%', test: m => m !== null && m >= 90 },
  band: { label: 'Từ 80% đến dưới 90%', test: m => m !== null && m >= 80 && m < 90 },
  normal: { label: 'Dưới 80%', test: m => m !== null && m < 80 },
  unknown: { label: 'Chưa đo được', test: m => m === null },
  high: { label: 'Từ 80% trở lên', test: m => m !== null && m >= 80 },
}
export const memoryLevelOf = m => m === null ? 'unknown' : m >= 90 ? 'critical' : m >= 80 ? 'band' : 'normal'

const gibFormat = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const formatGib = n => gibFormat.format(n)
export const usedGib = bot => bot.memory * bot.capacityGib / 100

export const includesText = (text, query) => text.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))
/** Mã tài khoản dùng trong tên tài nguyên K8s (vd. lmchau.ai → lmchau-ai). */
export const accountSlug = bot => bot.account.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
/** Mã instance pod của bot (openclaw-agent-<tài khoản>-0), cùng công thức với “Thông tin kỹ thuật”. */
export const podName = bot => bot.assistant ?? `openclaw-agent-${accountSlug(bot)}-0`
/**
 * Tên trợ lý dùng thống nhất trên mọi màn: openclaw-<username>, với username là tài khoản cán bộ
 * viết theo quy tắc tên Kubernetes (vd. ndlong.ai → openclaw-ndlong-ai). Bot không gắn cán bộ
 * (pod HKD dùng chung) dùng mã riêng thay cho username: openclaw-hkd-pod-01.
 * Không hiện tên người. Tên pod đầy đủ (podName) chỉ ở Thông tin kỹ thuật.
 */
export const assistantName = bot => `openclaw-${bot.assistant ?? accountSlug(bot)}`
export const assistantShort = assistantName
/**
 * Nhãn trợ lý trong danh sách và các tab: họ tên, dòng phụ là tài khoản (doc/07-12, cột Trợ lý).
 * Tên trùng tài khoản (frappe.han) vẫn hiện cả hai dòng như dữ liệu thật.
 * Chi tiết trợ lý (panel, trang chi tiết) vẫn dùng tên openclaw-<username>. Trợ lý dùng chung không có cán bộ: dùng tên trợ lý.
 */
export const staffTitle = bot => bot.staff?.fullName ?? bot.name
/** Dòng phụ dưới tên: mã cán bộ (mô phỏng); trợ lý dùng chung không gắn cán bộ thì hiện tài khoản. */
export const staffSub = bot => bot.staff?.staffId ?? bot.account
/** Đối tượng của một thao tác: một trợ lý có cán bộ thì ghi tên cán bộ, còn lại giữ phạm vi đã ghi. */
export const eventTarget = (e, bots) => {
  const bot = e.bots?.length === 1 ? bots.find(b => b.key === e.bots[0]) : null
  return bot?.staff ? bot.staff.fullName : e.target
}
export const byName = (a, b) => a.name.localeCompare(b.name, 'vi')
/** Ngày của bản ghi theo ngày mẫu 07/12/2026: 'today' và 'yesterday' đổi ra ngày/tháng cụ thể. */
export const EVENT_DAYS = { today: { date: '07/12' }, yesterday: { date: '06/12' } }
/** Mốc thao tác dạng “07/12 09:15”, cùng kiểu với “Ngừng từ 05/12 14:30”. */
export const eventTime = e => `${EVENT_DAYS[e.day]?.date ?? ''} ${e.time}`.trim()
/** Khóa sắp xếp: mới nhất trước. */
export const eventOrder = e => (e.day === 'yesterday' ? 0 : 1) * 1440 + Number(e.time.slice(0, 2)) * 60 + Number(e.time.slice(3, 5))
export const byNewest = (a, b) => eventOrder(b) - eventOrder(a)
export const isRunning = e => e.status === 'pending'

/**
 * Cuộn tới phần tử rồi mới chạy hiệu ứng tiếp theo. scrollIntoView trả Promise ở trình duyệt mới;
 * nơi chưa hỗ trợ thì chờ scrollend, kèm hẹn giờ khi không có gì để cuộn (guide scroll-completion-effects).
 */
export function scrollIntoViewAsync(el, options) {
  const result = el.scrollIntoView(options)
  if (result instanceof Promise) return result
  return new Promise(resolve => {
    let timer
    const finish = () => { clearTimeout(timer); window.removeEventListener('scrollend', finish); window.removeEventListener('scroll', onScroll); resolve() }
    const onScroll = () => { clearTimeout(timer); timer = setTimeout(finish, 120) }
    window.addEventListener('scrollend', finish, { once: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    timer = setTimeout(finish, 120)
  })
}

/** Sáng viền cobalt một nhịp để chỉ chỗ cần thao tác. Chỉ đổi opacity của ::after (lớp .attn trong index.css). */
export const flashAttention = el => el?.animate?.(
  [{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }],
  { duration: 1400, easing: 'ease-out', pseudoElement: '::after' },
)
