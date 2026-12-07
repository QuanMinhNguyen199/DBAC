/*
 * Tenant và tài khoản đăng nhập (mô phỏng).
 * Thiết kế hạ tầng (doc/thiet-ke-ha-tang-multi-tenant-cho-aoc.md, mục 4.2) cho mỗi tenant một namespace aoc-<tenant>,
 * một nhánh Agent dev_<tenant>. Prototype gộp bốn tenant tượng trưng vào một giao diện:
 * tài khoản của tenant chỉ thấy trợ lý và Agent của tenant đó; tài khoản tổng thấy tất cả và chọn tenant khi cần.
 * Tên tenant và hậu tố tài khoản theo doc/07-12/du-lieu-mock-bang-tab-tro-ly-aoc.md (mục 4, tab Đơn vị); logo là minh họa.
 * Thử nghiệm không có tài khoản đăng nhập riêng: dữ liệu này thuộc tài khoản tổng. Dùng lẫn nhiều hậu tố (.test, .bqa, .robot, .cbt, masothue_…); hậu tố mặc định khi tạo mới là .test.
 */
const profile = (id, name, short, suffix, extra = {}) => ({
  id, name, short, suffix,
  namespace: `aoc-${id}`,
  agentBranch: `dev_${id}`,
  agentRepo: 'geoagent',
  temporalNamespace: `aoc-${id}`, // đề xuất, chưa chốt tên
  matrixServerName: null,          // phải khác nhau giữa tenant; chưa chốt
  domain: null,                    // chưa chốt
  ...extra,
})

export const TENANTS = {
  a360: profile('a360', 'Thuế A360', 'A360', 'han'),
  hkd: profile('hkd', 'Hộ kinh doanh', 'HKD', 'hkd'),
  test: profile('test', 'Thử nghiệm', 'Thử nghiệm', 'test', { ownLogin: false }),
  ai: profile('ai', 'AI', 'AI', 'ai'),
  a4: profile('a4', 'A4', 'A4', 'a4'),
}
export const TENANT_IDS = Object.keys(TENANTS)
export const ALL_TENANTS = 'all'

/** Hồ sơ “tất cả tenant” của tài khoản tổng: chỗ nào cần namespace cụ thể thì lấy theo trợ lý/Agent. */
const ALL_PROFILE = {
  id: 'tất cả', name: 'Tất cả tenant', short: 'Tổng', namespace: 'aoc-<tenant>', agentBranch: 'dev_<tenant>', agentRepo: 'geoagent',
  temporalNamespace: 'aoc-<tenant>', matrixServerName: null, domain: null, suffix: '<tenant>',
}

/** Tài khoản đăng nhập mô phỏng: một tài khoản tổng và một tài khoản cho mỗi tenant. */
export const LOGIN_ACCOUNTS = [
  { id: ALL_TENANTS, user: 'aoc_admin', label: 'Tài khoản tổng', note: 'Xem và vận hành mọi tenant' },
  ...TENANT_IDS.filter(id => TENANTS[id].ownLogin !== false).map(id => ({ id, user: `quantri.${id}`, label: TENANTS[id].name, note: `Chỉ tenant ${id}` })),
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

/** Hậu tố tài khoản của tenant (Thuế A360 dùng .han). */
export const accountSuffix = tenant => TENANTS[tenant]?.suffix ?? tenant
/** Đổi đuôi tài khoản của dữ liệu mẫu về hậu tố của tenant. */
export const tenantAccount = (account, tenant) => account.replace(/\.[a-z0-9]+$/, `.${accountSuffix(tenant)}`)
/** Agent dùng được cho tenant nào: mặc định một tenant, có Agent dùng chung nhiều tenant (tenants). */
export const agentServes = (agent, tenant) => (agent.tenants ?? [agent.tenant]).includes(tenant)
