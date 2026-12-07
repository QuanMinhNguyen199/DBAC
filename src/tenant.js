/*
 * Tenant và tài khoản đăng nhập (mô phỏng).
 * Thiết kế hạ tầng (doc/thiet-ke-ha-tang-multi-tenant-cho-aoc.md, mục 4.2) cho mỗi tenant một namespace aoc-<tenant>,
 * một nhánh Agent dev_<tenant>. Prototype gộp bốn tenant tượng trưng vào một giao diện:
 * tài khoản của tenant chỉ thấy trợ lý và Agent của tenant đó; tài khoản tổng thấy tất cả và chọn tenant khi cần.
 * Tên, mã tenant và logo là minh họa, chưa phải danh sách tenant chính thức (câu 7 mục 9 còn mở).
 */
const profile = (id, name, short, extra = {}) => ({
  id, name, short,
  namespace: `aoc-${id}`,
  agentBranch: `dev_${id}`,
  agentRepo: 'geoagent',
  temporalNamespace: `aoc-${id}`, // đề xuất, chưa chốt tên
  matrixServerName: null,          // phải khác nhau giữa tenant; chưa chốt
  domain: null,                    // chưa chốt
  ...extra,
})

export const TENANTS = {
  so: profile('so', 'Văn bản Sở', 'Sở'),
  a360: profile('a360', 'Thuế A360', 'A360'),
  thue: profile('thue', 'Chi cục Thuế', 'Thuế'),
  hkd: profile('hkd', 'Hộ kinh doanh', 'HKD'),
}
export const TENANT_IDS = Object.keys(TENANTS)
export const ALL_TENANTS = 'all'

/** Hồ sơ “tất cả tenant” của tài khoản tổng: chỗ nào cần namespace cụ thể thì lấy theo trợ lý/Agent. */
const ALL_PROFILE = {
  id: 'tất cả', name: 'Tất cả tenant', short: 'Tổng', namespace: 'aoc-<tenant>', agentBranch: 'dev_<tenant>', agentRepo: 'geoagent',
  temporalNamespace: 'aoc-<tenant>', matrixServerName: null, domain: null,
}

/** Tài khoản đăng nhập mô phỏng: một tài khoản tổng và một tài khoản cho mỗi tenant. */
export const LOGIN_ACCOUNTS = [
  { id: ALL_TENANTS, user: 'aoc_admin', label: 'Tài khoản tổng', note: 'Xem và vận hành mọi tenant' },
  ...TENANT_IDS.map(id => ({ id, user: `quantri.${id}`, label: TENANTS[id].name, note: `Chỉ tenant ${id}` })),
]

/**
 * Tenant của phiên hiện tại. Đối tượng được cập nhật tại chỗ khi đăng nhập (setCurrentTenant),
 * nên các màn đọc TENANT.id/namespace luôn ra tenant của tài khoản đang dùng.
 */
export const TENANT = { ...ALL_PROFILE }
export function setCurrentTenant(id) {
  Object.assign(TENANT, id === ALL_TENANTS ? ALL_PROFILE : TENANTS[id] ?? ALL_PROFILE)
}

/** Hồ sơ tenant theo mã; không có thì trả hồ sơ tenant hiện tại. */
export const tenantProfile = id => TENANTS[id] ?? TENANT

/** Đổi đuôi tài khoản của dữ liệu mẫu về tenant của cán bộ. */
export const tenantAccount = (account, tenant) => account.replace(/\.(a4|han|ai)$/, `.${tenant}`)
