import { TENANTS } from '../tenant.js'
import { LogoMark } from './Logo.jsx'

/*
 * Logo tượng trưng của từng tenant (minh họa cho prototype, không phải nhận diện chính thức của đơn vị nào).
 * Mỗi logo: ô bo góc một màu nền, hình vẽ trắng gợi đúng nghiệp vụ của tenant.
 */
const MARKS = {
  // A4: tờ giấy gấp góc, ba dòng chữ.
  a4: { bg: '#3730A3', d: 'M8 4.5h6l3.5 3.5v11.5H8z M14 4.5V8h3.5 M10.5 11.5h4.5 M10.5 14h4.5 M10.5 16.5h3' },
  // Thuế A360: vòng tròn khép 3/4 và chấm, gợi “360”.
  a360: { bg: '#0F766E', d: 'M17.6 9.2A6.2 6.2 0 1 0 18.2 12 M18.2 12h-3.2 M12 12m-1.4 0a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' },
  // Thử nghiệm: bình thí nghiệm, mực dung dịch ở đáy.
  test: { bg: '#0369A1', d: 'M10 4.5h4 M10.5 4.5v5L6.8 17.2a1.5 1.5 0 0 0 1.3 2.3h7.8a1.5 1.5 0 0 0 1.3-2.3L13.5 9.5v-5 M8.4 14.5h7.2' },
  // AI: con chip có chân hai bên, lõi vuông.
  ai: { bg: '#15803D', d: 'M8 8h8v8H8z M10.5 10.5h3v3h-3z M10 5.5V8 M14 5.5V8 M10 16v2.5 M14 16v2.5 M5.5 10H8 M5.5 14H8 M16 10h2.5 M16 14h2.5' },
  // Hộ kinh doanh: mái hiên cửa hàng.
  hkd: { bg: '#B45309', d: 'M5 9.5 6.5 5h11L19 9.5 M5 9.5c0 1.3 1 2.2 2.3 2.2s2.3-.9 2.3-2.2c0 1.3 1 2.2 2.4 2.2s2.3-.9 2.3-2.2c0 1.3 1 2.2 2.4 2.2S19 10.8 19 9.5 M6.5 12v7h11v-7 M10.5 19v-4h3v4' },
}

/** Logo theo mã tenant; tài khoản tổng ('all') dùng logo AOC. label: tên đọc cho trình đọc màn hình, bỏ trống nếu chỉ trang trí. */
export function TenantLogo({ id, size = 32, label, className }) {
  const mark = MARKS[id]
  if (!mark) return (
    <span className={className} style={{ display: 'inline-grid', width: size, height: size, flex: 'none' }} role={label ? 'img' : undefined} aria-label={label ? 'Logo AOC' : undefined}>
      <LogoMark className="h-full w-full" />
    </span>
  )
  const name = TENANTS[id]?.name
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} role={label ? 'img' : undefined} aria-label={label ? `Logo ${name}` : undefined} aria-hidden={label ? undefined : true}>
      <rect width="24" height="24" rx="6" fill={mark.bg} />
      <path d={mark.d} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
