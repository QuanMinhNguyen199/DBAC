/*
 * Hồ sơ tenant của bản triển khai này (doc/thiet-ke-ha-tang-multi-tenant-cho-aoc.md, mục 4.2):
 * mỗi bản aoc-ui phục vụ đúng một tenant, xác định bằng cấu hình AOC_TENANT, không suy từ đuôi tài khoản.
 * Prototype dùng tenant `ai` vì tài liệu đề xuất thí điểm với tenant này (mục 8).
 * Giá trị theo quy ước đặt tên trong tài liệu; mục nào tài liệu còn để mở thì ghi null (hiển thị “chưa chốt”).
 */
export const TENANT = {
  id: 'ai',
  namespace: 'aoc-ai',          // mục 4: mỗi tenant một namespace aoc-<tenant>
  agentBranch: 'dev_ai',        // mục 6.1 và câu 1 mục 9 (đề xuất dev_<tenant>)
  agentRepo: 'geoagent',
  temporalNamespace: 'aoc-ai',  // câu 4 mục 9: đề xuất namespace Temporal riêng, chưa chốt tên
  matrixServerName: null,       // phải khác nhau giữa tenant và không đổi được; chưa chốt
  domain: null,                 // danh sách tenant và domain chính thức chưa chốt (câu 7)
}

/** Đổi đuôi tài khoản của dữ liệu mẫu về tenant hiện tại: trong mô hình mới, một bản triển khai chỉ có cán bộ của một tenant. */
export const tenantAccount = account => account.replace(/\.(a4|han|ai)$/, `.${TENANT.id}`)
