export const cx = (...parts) => parts.filter(Boolean).join(' ')

export const BOT_STATUS = {
  active: 'Hoạt động',
  inactive: 'Không hoạt động',
  off: 'Đã tắt',
  unknown: 'Chưa có số liệu',
}
export const RESULT = { pending: 'Đang chạy', success: 'Thành công', failed: 'Lỗi' }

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
export const byName = (a, b) => a.name.localeCompare(b.name, 'vi')
export const eventTime = e => e.day === 'yesterday' ? `Hôm qua ${e.time}` : e.time
export const isRunning = e => e.status === 'pending'
