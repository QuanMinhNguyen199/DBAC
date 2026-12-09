import { createElement as h } from 'react'
import { createTheme, defaultVariantColorsResolver, rem } from '@mantine/core'

// mũi tên một chiều cho Select, xoay lên khi mở (CSS .sel-chev)
const Chev = h('svg', { className: 'sel-chev', width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
  h('path', { d: 'M4 6l4 4 4-4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))

/* Theme Mantine cho bản "bìa hồ sơ": màu lấy từ token trong app.css (--navy, --blue, --ink…),
   bo góc và cỡ control giữ như bản HTML (control 8px, cao 36px). */
// Dải 10 sắc theo quy ước Mantine: sắc 6 là màu gốc (filled), sắc 7 là hover. Giá trị gốc trùng token trong app.css.
const blue = ['#ECF1FD', '#DCE5FC', '#C3D2F9', '#A3B9F4', '#7E9BEE', '#5B7FE6', '#1F4FD8', '#1942B8', '#14369A', '#0F2A78']
const navy = ['#EEF1F6', '#DCE2EC', '#B9C5D9', '#8FA2C0', '#5E77A0', '#36507E', '#12305A', '#0E2649', '#0A1C37', '#061226']
const red = ['#FCEBEC', '#F7D5D7', '#EDB0B3', '#E2858A', '#D65A61', '#CB3C43', '#C0262D', '#A11F25', '#82191E', '#631317']
// Dải xám trung tính cho chế độ tối của Mantine (ô nhập, viền, chữ mặc định): khớp token tối trong app.css
const dark = ['#F0F0F3', '#ACACB8', '#85858F', '#6E6E78', '#45454D', '#34343B', '#29292E', '#222226', '#19191C', '#111113']
const green = ['#E5F3EE', '#CBE7DD', '#9ED0BE', '#6DB79C', '#3F9E7C', '#1F8B67', '#0E7A5A', '#0B664B', '#08513B', '#063D2C']

/* Variant riêng cho nút đặt trên dải navy (đầu trang, thanh đã chọn, thẻ Nhận định).
   Mantine truyền màu nút qua biến inline nên phải khai ở đây, không ép bằng CSS. */
function variantColorResolver(input) {
  const line = c => `${rem(1)} solid ${c}`
  switch (input.variant) {
    case 'onnavy': return { background: 'var(--onnavy-bg)', hover: 'var(--onnavy-hover)', color: 'var(--navy)', hoverColor: 'var(--navy)', border: line('#FFFFFF') }
    case 'ghost-navy': return { background: 'transparent', hover: 'rgba(255,255,255,.1)', color: '#FFFFFF', hoverColor: '#FFFFFF', border: line('rgba(255,255,255,.35)') }
    case 'ghost-danger': return { background: 'transparent', hover: 'rgba(192,38,45,.25)', color: '#FFC2C4', hoverColor: '#FFD9DA', border: line('rgba(255,170,174,.45)') }
    case 'default': return { background: 'var(--sheet)', hover: 'var(--hover)', color: 'var(--ink)', hoverColor: 'var(--ink)', border: line('var(--rule)') }
    // nút chính màu primary: lấy từ token để chế độ tối dùng nền #93B3FF chữ tối
    case 'filled': if (!input.color || input.color === 'blue') return { background: 'var(--btn-pri)', hover: 'var(--btn-pri-hover)', color: 'var(--btn-pri-ink)', hoverColor: 'var(--btn-pri-ink)', border: line('transparent') }
      return defaultVariantColorsResolver(input)
    default: return defaultVariantColorsResolver(input)
  }
}

export const theme = createTheme({
  variantColorResolver,
  fontFamily: "'Source Sans 3', 'Segoe UI', system-ui, sans-serif",
  fontFamilyMonospace: "'IBM Plex Mono', 'Cascadia Mono', Consolas, monospace",
  headings: { fontFamily: "'Source Sans 3', 'Segoe UI', system-ui, sans-serif", fontWeight: '600' },
  fontSizes: { xs: rem(14), sm: rem(15), md: rem(16), lg: rem(17), xl: rem(18) },
  radius: { xs: rem(4), sm: rem(6), md: rem(8), lg: rem(12), xl: rem(14) },
  defaultRadius: 'md',
  colors: { blue, navy, red, green, dark },
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 6 },
  focusRing: 'auto',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { size: 'sm' } },
    TextInput: { defaultProps: { size: 'sm' } },
    Select: { defaultProps: { size: 'sm', allowDeselect: false, checkIconPosition: 'right', rightSection: Chev, rightSectionPointerEvents: 'none', maxDropdownHeight: 296,
      comboboxProps: { offset: 6, transitionProps: { transition: 'pop', duration: 160 } } } },
    Checkbox: { defaultProps: { size: 'sm', color: 'blue' } },
    Menu: { defaultProps: { offset: 6, transitionProps: { transition: 'pop-top-left', duration: 160 } } },
    Pagination: { defaultProps: { size: 'sm', color: 'navy' } },
    Tooltip: { defaultProps: { openDelay: 250, withArrow: true, color: 'navy' } },
  },
})

// Mantine trỏ về token của app.css cho cả hai chế độ; giá trị tối đổi theo [data-mantine-color-scheme="dark"]
const tokens = {
  '--mantine-color-body': 'var(--desk)',
  '--mantine-color-text': 'var(--ink)',
  '--mantine-color-dimmed': 'var(--ink-2)',
  '--mantine-color-placeholder': 'var(--ink-3)',
  '--mantine-color-default': 'var(--sheet)',
  '--mantine-color-default-hover': 'var(--hover)',
  '--mantine-color-default-color': 'var(--ink)',
  '--mantine-color-default-border': 'var(--rule)',
  '--mantine-color-error': 'var(--bad)',
  // nút chính, checkbox đã chọn khi không truyền color/variant: Mantine dùng primary-filled, nên trỏ về token nút chính
  '--mantine-primary-color-filled': 'var(--btn-pri)',
  '--mantine-primary-color-filled-hover': 'var(--btn-pri-hover)',
  '--mantine-primary-color-contrast': 'var(--btn-pri-ink)',
}
export const cssVariablesResolver = () => ({ variables: {}, light: tokens, dark: tokens })
