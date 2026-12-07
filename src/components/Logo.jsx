// Logo AOC: giữ hình từ ảnh người dùng cung cấp, làm sáng xanh theo yêu cầu 07/12/2026 (brand/aoc-mark.svg, brand/aoc-logo.svg).
const MARK = 'M262 50L388 262H317L280 200Q292 202 303 208V197C303 186 294 178 288 172V152C288 134 275 120 262 111C249 120 236 134 236 152V172C230 178 221 186 221 197V208Q232 202 244 200L207 262H136ZM262 144.5a11.5 11.5 0 1 0 0.01 0Z'
const WORD = 'M409 142H459A22 22 0 0 1 481 164V211H466V199H425V211H409ZM425 156V187H466V165A9 9 0 0 0 457 156ZM517 142H548A22 22 0 0 1 570 164V189A22 22 0 0 1 548 211H517A22 22 0 0 1 495 189V164A22 22 0 0 1 517 142ZM520 156A9 9 0 0 0 511 165V188A9 9 0 0 0 520 197H546A9 9 0 0 0 555 188V165A9 9 0 0 0 546 156ZM606 142H652V156H609A9 9 0 0 0 600 165V188A9 9 0 0 0 609 197H652V211H606A22 22 0 0 1 584 189V164A22 22 0 0 1 606 142Z'

/** Biểu tượng tam giác–tên lửa. Trang trí; tên truy cập đặt ở liên kết bao ngoài. */
export function LogoMark({ className }) {
  return (
    <svg viewBox="132 46 260 220" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="aoc-mark-g" x1="0" y1="50" x2="0" y2="262" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2563EB" /><stop offset=".08" stopColor="#1D4ED8" /><stop offset="1" stopColor="#C40D62" />
        </linearGradient>
      </defs>
      <path fill="url(#aoc-mark-g)" fillRule="evenodd" d={MARK} />
    </svg>
  )
}

/** Chữ AOC dạng path, màu #1D4ED8. */
export function LogoWord({ className }) {
  return (
    <svg viewBox="409 142 243 69" className={className} aria-hidden="true" focusable="false">
      <path fill="var(--color-brand-word, #1D4ED8)" fillRule="evenodd" d={WORD} />
    </svg>
  )
}
