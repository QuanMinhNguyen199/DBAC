import { Children, useEffect, useId, useLayoutEffect, useRef, useState, useTransition } from 'react'
import { ActionIcon, Alert, Button as MButton, Chip as MChip, Select as MSelect, Paper, Progress, SegmentedControl, Skeleton as MSkeleton, Switch, Tabs as MTabs, TextInput as MTextInput, Textarea, Tooltip, UnstyledButton } from '@mantine/core'
import { BOT_STATUS, MEMORY_LEVELS, RESULT, cx, memoryLevelOf } from '../lib.js'

/*
 * Thang chữ (Lexend): tiêu đề trang 40 · số lớn 44 · tiêu đề thẻ 18/500 · nội dung 15 · phụ 14 · nhãn trục 12.
 * Không dùng độ đậm 300; chữ phụ không dưới 14px trừ nhãn trục biểu đồ.
 */

/* ---------- Icon: một bộ line icon, stroke 1.75 ---------- */

const ICONS = {
  monitor: 'M3 12h4l3-8 4 16 3-8h4',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20 M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35 M15 4.15a3.5 3.5 0 0 1 0 6.7',
  settings: 'M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M16 4v4 M10 10v4 M18 16v4',
  search: 'M20 20l-4.2-4.2 M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  close: 'M6 6l12 12 M18 6 6 18',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  chevron: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  back: 'M15 6l-6 6 6 6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  alert: 'M12 9v4.5 M12 17h.01 M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  copy: 'M9 9h10v11H9z M5 15H4V4h11v1',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7 M20 5v6h-6',
  info: 'M12 16v-5 M12 8h.01 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  clock: 'M12 7.5V12l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  power: 'M12 3.5v8 M6.6 6.8a7.5 7.5 0 1 0 10.8 0',
  help: 'M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4 M12 16.8h.01 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  bell: 'M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9 M10.3 20a2 2 0 0 0 3.4 0',
  plus: 'M12 5v14 M5 12h14',
  arrow: 'M7 17 17 7 M8 7h9v9',
  memory: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3 M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7 M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  layers: 'm12 3 9 5-9 5-9-5z M3 13l9 5 9-5',
  box: 'M21 8 12 3 3 8v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8',
  git: 'M6 3v12 M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 9a9 9 0 0 1-9 9',
  key: 'M15 7a3 3 0 1 1 0 .01 M13.2 10.8 4 20 M7 17l2 2 M10 14l2 2 M21 7a6 6 0 1 1-12 0 6 6 0 0 1 12 0',
  file: 'M14 3H6v18h12V7z M14 3v4h4',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  restore: 'M3 12a9 9 0 1 0 3-6.7 M3 4v5h5',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  play: 'M7 4v16l13-8z',
  stop: 'M6 6h12v12H6z',
  chat: 'M4 5h16v11H9l-5 4z',
  plug: 'M9 3v5 M15 3v5 M6 8h12v3a6 6 0 0 1-12 0z M12 17v4',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  home: 'M4 11 12 4l8 7 M6 10v10h12V10',
  upgrade: 'M12 20V8 M6 13l6-6 6 6 M5 4h14',
  reset: 'M4 4v6h6 M20 20v-6h-6 M5.6 15a7 7 0 0 0 12.1 2.4L20 14 M18.4 9A7 7 0 0 0 6.3 6.6L4 10',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10',
  upload: 'M12 16V5 M7 10l5-5 5 5 M5 20h14',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
}

/** Luôn có kích thước: className không chứa size-* thì giữ mặc định 16px (tránh SVG phình 300px). */
export function Icon({ name, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={cx('shrink-0', !/(^|\s)size-/.test(className) && 'size-4', className)}>
      <path d={ICONS[name]} />
    </svg>
  )
}

/* ---------- Nút (Mantine Button/ActionIcon, màu từ token) ---------- */

const BUTTON = {
  primary: { variant: 'filled', color: 'action' },
  secondary: { variant: 'default' },
  ghost: { variant: 'subtle', color: 'ink' },
  dark: { variant: 'filled', color: 'action' },      // tên cũ, cùng màu hành động chính
  selected: { variant: 'filled', color: 'accent' },
  danger: { variant: 'outline', color: 'neg' },
}
export function Button({ variant = 'secondary', size = 'md', className, children, ...props }) {
  return (
    <MButton {...BUTTON[variant]} size={size === 'sm' ? 'sm' : 'md'} className={cx('shrink-0 font-medium', className)}
      classNames={{ label: 'gap-1.5' }} {...props}>
      {children}
    </MButton>
  )
}

/**
 * Nút chỉ có icon: luôn có tên truy cập, tooltip nhắc lại tên khi rê chuột/focus.
 * `cardLink`: nút là đích chính của thẻ/dòng, vùng bấm phủ cả thẻ (xem `.card-click` trong index.css).
 */
const ICON_TONE = {
  surface: { variant: 'default' },
  ghost: { variant: 'subtle', color: 'ink' },
  action: { variant: 'filled', color: 'action' },
  dark: { variant: 'filled', color: 'accent' },
}
export function IconButton({ icon, label, tone = 'surface', size = 'md', className, cardLink, ...props }) {
  return (
    <Tooltip label={label} disabled={props.disabled}>
      <ActionIcon {...ICON_TONE[tone]} size={size === 'sm' ? 36 : 40} aria-label={label}
        className={cx('flex-none', tone === 'ghost' && 'text-muted hover:text-ink', cardLink && 'card-link', className)} {...props}>
        <Icon name={icon} className="size-[18px]" />
      </ActionIcon>
    </Tooltip>
  )
}

/* ---------- Trạng thái: chữ + icon cho trạng thái bất thường; không badge ---------- */

const TEXT_TONE = { quiet: 'text-muted', neg: 'font-medium text-neg', warn: 'font-medium text-warn', run: 'text-run', pos: 'text-pos' }

export function StatusText({ tone = 'quiet', icon, children }) {
  return (
    <span className={cx('inline-flex flex-none items-center gap-1.5 text-[14px] leading-5 whitespace-nowrap', TEXT_TONE[tone])}>
      {icon && <Icon name={icon} className="size-4" />}
      {children}
    </span>
  )
}

const BOT_LOOK = { active: ['quiet'], inactive: ['neg', 'alert'], starting: ['run', 'clock'], off: ['quiet', 'power'], unknown: ['quiet', 'help'], noagent: ['quiet', 'info'] }
export function BotStatus({ status }) {
  const [tone, icon] = BOT_LOOK[status]
  return <StatusText tone={tone} icon={icon}>{BOT_STATUS[status]}</StatusText>
}

const RESULT_LOOK = { pending: ['run', 'clock'], success: ['quiet', 'check'], failed: ['neg', 'alert'], stopped: ['warn', 'stop'] }
export function ResultStatus({ status }) {
  const [tone, icon] = RESULT_LOOK[status]
  return <StatusText tone={tone} icon={icon}>{RESULT[status]}</StatusText>
}
export const RESULT_ICON = { pending: 'clock', success: 'check', failed: 'alert', stopped: 'stop' }

const LEVEL_LOOK = { critical: ['neg', 'alert'], band: ['warn'], normal: ['quiet'], unknown: ['quiet', 'help'] }
export function MemoryLevel({ memory }) {
  const level = memoryLevelOf(memory)
  const [tone, icon] = LEVEL_LOOK[level]
  return <StatusText tone={tone} icon={icon}>{MEMORY_LEVELS[level].label}</StatusText>
}

/** Trạng thái phiên bản/build (A05). Ánh xạ UI đề xuất; phải map với enum API thật. */
export const BUILD_STATE = {
  mr: ['run', 'git', 'MR chờ duyệt'],
  queued: ['run', 'clock', 'Đã merge, chờ build'],
  running: ['run', 'clock', 'Đang build'],
  built: ['warn', 'clock', 'Build xong, chờ image'],
  ready: ['quiet', 'check', 'Sẵn sàng thử/Upgrade'],
  failed: ['neg', 'alert', 'Lỗi'],
  unknown: ['quiet', 'help', 'Chưa lấy được trạng thái'],
}
export function BuildState({ state }) {
  const [tone, icon, label] = BUILD_STATE[state]
  return <StatusText tone={tone} icon={icon}>{label}</StatusText>
}

/** Kết quả kiểm MCP (M01): tách liệt kê tool và gọi mẫu, không gộp thành một dấu xanh. */
const MCP_LOOK = {
  list: { ok: ['quiet', 'check', 'Liệt kê được tool'], error: ['neg', 'alert', 'Liệt kê tool lỗi'], nodata: ['quiet', 'help', 'Chưa lấy được dữ liệu'] },
  call: { ok: ['quiet', 'check', 'Gọi mẫu thành công'], error: ['neg', 'alert', 'Gọi mẫu lỗi'], unchecked: ['warn', 'info', 'Chưa kiểm gọi mẫu'], nodata: ['quiet', 'help', 'Chưa lấy được dữ liệu'] },
}
export function McpCheck({ kind, value }) {
  const [tone, icon, label] = MCP_LOOK[kind][value]
  return <StatusText tone={tone} icon={icon}>{label}</StatusText>
}

/* ---------- Thanh tiến độ (Mantine Progress): phần đã đầy màu đậm trên rãnh nhạt cùng sắc ---------- */

export const FILL = { accent: 'var(--color-meter)', neg: 'var(--color-neg)', warn: 'var(--color-warn)', action: 'var(--color-action)' }
export function Meter({ value, tone = 'accent', size = 8, label, className }) {
  return <Progress value={value} size={size} color={FILL[tone]} aria-label={label} className={cx('meter', className)} />
}

/** Tỷ lệ bộ nhớ: số căn phải và một thanh mảnh. Chưa đo được thì “—”, không vẽ thanh giả. */
export function MemoryMeter({ memory, wide }) {
  if (memory === null) return <span className="text-muted"><span aria-hidden="true">—</span><span className="sr-only">Chưa đo được</span></span>
  const level = memoryLevelOf(memory)
  const tone = level === 'critical' ? 'neg' : level === 'band' ? 'warn' : 'accent'
  return (
    <span className={cx('inline-flex items-center justify-end gap-2.5 tabular-nums', wide ? 'w-full' : 'w-[124px]')}>
      <Meter value={memory} tone={tone} size={6} className="flex-1" label={`Đã dùng ${memory}%`} />
      <span className={cx('w-10 text-right', level === 'critical' ? 'font-medium text-neg' : level === 'band' ? 'font-medium text-warn' : 'text-ink')}>{memory}%</span>
    </span>
  )
}

/* ---------- Khối nội dung ---------- */

/** Thẻ. `clickable`: cả thẻ bấm được, đích là phần tử có `card-link` bên trong. */
export function Card({ as = 'section', className, clickable, children, ...props }) {
  return (
    <Paper component={as} radius="lg" className={cx('card min-w-0 border border-line bg-surface', clickable && 'card-click', className)} {...props}>
      {children}
    </Paper>
  )
}

export function CardHeader({ title, id, meta, children, className }) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 pt-5 pb-3', className)}>
      <div className="min-w-0">
        <h2 id={id} className="m-0 text-[18px] leading-7 font-medium">{title}</h2>
        {meta && <p className="m-0 text-[14px] text-muted">{meta}</p>}
      </div>
      {children}
    </div>
  )
}

export const Mono = ({ children, className }) => <span className={cx('font-mono text-[13.5px] [overflow-wrap:anywhere]', className)}>{children}</span>

export function Skeleton({ className = 'h-4 w-24' }) {
  return <MSkeleton aria-hidden="true" animate={false} className={cx('block !rounded bg-rule', className)} />
}

/** Lỗi nằm trong vùng bị ảnh hưởng: nguồn nào lỗi và nút Thử lại. */
export function InlineError({ title, detail, onRetry, className }) {
  return (
    <Alert role="status" variant="light" radius="md" icon={<Icon name="alert" className="size-5" />}
      className={cx('border border-warn-line !bg-warn-bg', className)} classNames={{ icon: 'text-warn', body: 'min-w-0', message: 'text-warn' }}>
      <div className="flex flex-wrap items-center justify-between gap-3 text-[14px]">
        <div className="min-w-0">
          <p className="m-0 font-medium">{title}</p>
          {detail && <p className="m-0">{detail}</p>}
        </div>
        {onRetry && <Button size="sm" onClick={onRetry}><Icon name="refresh" />Thử lại</Button>}
      </div>
    </Alert>
  )
}

export function EmptyNote({ children, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-6 text-[15px] text-muted">
      <p className="m-0">{children}</p>
      {action}
    </div>
  )
}

/** Bước không có backend trong prototype: nút mô phỏng nằm trong khung viền đứt, có nhãn rõ. */
export function DemoBox({ children, className }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-2 rounded-inner border border-dashed border-control px-3 py-2 text-[14px] text-muted', className)}>
      <span className="font-medium text-ink">Mô phỏng</span>{children}
    </div>
  )
}

/** Chip lọc nhanh (Mantine Chip): đang chọn có dấu tích, không chỉ dựa vào màu. Không hiện số đếm. */
export function Chip({ selected = false, children, onClick, disabled }) {
  return (
    <MChip checked={selected} onChange={() => onClick?.()} disabled={disabled} variant="filled" size="md" radius="xl" className="flex-none"
      classNames={{ label: 'chip-label' }}>
      {children}
    </MChip>
  )
}

/** Sao chép: chỉ có icon; tên đầy đủ và kết quả (Đã sao chép / bị chặn) nằm trong tooltip và tên truy cập. */
export function CopyButton({ text, label = 'Sao chép', tone = 'surface', className }) {
  const [state, setState] = useState('idle')
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('done') } catch { setState('fail') }
    setTimeout(() => setState('idle'), 2500)
  }
  const shown = state === 'done' ? 'Đã sao chép' : state === 'fail' ? 'Trình duyệt chặn sao chép' : label
  return <IconButton size="sm" tone={tone} icon={state === 'done' ? 'check' : 'copy'} label={shown} onClick={copy} className={className} />
}

/* ---------- Trường nhập (Mantine) ---------- */

/**
 * Ô chọn (Mantine Select): danh sách tự vẽ, bo góc và màu theo theme thay cho menu gốc của hệ điều hành.
 * Giữ API cũ: children là các <option>, onChange nhận { target: { value } } như sự kiện của <select>.
 * Bề rộng theo nhãn dài nhất, trừ khi className đã đặt w-*.
 */
const optionText = node => Children.toArray(node).join('')
export function Select({ label, className, children, value, onChange, disabled, data: dataProp, visibleLabel, ...rest }) {
  const data = dataProp ?? Children.toArray(children).filter(c => c?.type === 'option').map(o => ({
    value: String(o.props.value ?? optionText(o.props.children)), label: optionText(o.props.children), disabled: !!o.props.disabled,
  }))
  const longest = Math.max(8, ...data.map(d => d.label.length))
  const sized = /(^|\s)(w-|flex-1)/.test(className ?? '')
  return (
    <MSelect data={data} value={value ?? ''} onChange={v => v !== null && onChange?.({ target: { value: v } })}
      label={visibleLabel ? label : undefined} aria-label={visibleLabel ? undefined : label} disabled={disabled}
      allowDeselect={false} withCheckIcon checkIconPosition="right" maxDropdownHeight={300}
      rightSection={<Icon name="down" className="text-muted" />} rightSectionPointerEvents="none"
      comboboxProps={{ radius: 'lg', shadow: 'lg', offset: 6, width: 'max-content', position: 'bottom-start', transitionProps: { transition: 'pop', duration: 160 } }}
      classNames={{ dropdown: 'select-dropdown', option: 'select-option', label: 'mb-1 text-[14px] font-normal text-muted' }}
      className={cx('min-w-0', className)} style={sized ? undefined : { width: `calc(${longest * 0.6}em + 64px)`, maxWidth: '100%' }} {...rest} />
  )
}

export function SearchInput({ label, className, ...props }) {
  return <MTextInput type="search" aria-label={label} leftSection={<Icon name="search" />} className={cx('min-w-0', className)} {...props} />
}

/** Trường có nhãn, gợi ý và lỗi gắn với control qua aria-describedby. */
export function Field({ label, hint, error, id, children, className }) {
  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-[14px] font-medium">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="m-0 text-[14px] text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="m-0 flex items-center gap-1.5 text-[14px] text-neg"><Icon name="alert" />{error}</p>}
    </div>
  )
}
export const TextInput = ({ className, ...props }) => (
  <MTextInput radius="md" error={props['aria-invalid'] ? true : undefined} className={className} {...props} />
)
export const TextArea = ({ className, ...props }) => (
  <Textarea className={className} classNames={{ input: 'font-mono !text-[14px] !leading-6' }} {...props} />
)

/** Công tắc bật/tắt (Mantine Switch, role switch). */
export function Toggle({ checked, onChange, label, disabled, showLabel = false }) {
  return (
    <Switch checked={checked} onChange={e => onChange(e.currentTarget.checked)} disabled={disabled}
      label={showLabel ? label : undefined} aria-label={showLabel ? undefined : label} size="md" />
  )
}

/* ---------- Tab trong trang và breadcrumb ---------- */

/** Hàng cuộn ngang: cuộn vừa đủ để mục đang chọn nằm trong vùng nhìn (chỉ cuộn ngang, không kéo trang). */
export function useKeepInView(selector, deps) {
  const ref = useRef(null)
  useEffect(() => {
    const run = behavior => {
      const box = ref.current, el = box?.querySelector(selector)
      if (!box || !el) return
      const b = box.getBoundingClientRect(), r = el.getBoundingClientRect()
      // Lề 40px bằng vùng mờ ở mép (.tabs-scroll), để mục đang chọn không nằm trong vùng mờ.
      if (r.left < b.left + 40) box.scrollBy({ left: r.left - b.left - 40, behavior })
      else if (r.right > b.right - 40) box.scrollBy({ left: r.right - b.right + 40, behavior })
    }
    run('smooth')
    document.fonts?.ready.then(() => run('auto')) // độ rộng chữ đổi khi font tải xong
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}

/** Chuyển động của chỉ báo đang chọn: trượt ngang ngắn, không bounce. */
export const SLIDE_MS = 260
export const SLIDE_EASE = 'cubic-bezier(.22,1,.36,1)'

/**
 * Nhóm bộ lọc chọn một (Mantine SegmentedControl): nền đậm trượt ngang sang lựa chọn mới.
 * options: [{ value, label }]; value '' = “Tất cả”. Hàng cuộn ngang trong vùng riêng trên màn hẹp.
 */
const ALL = '__all'
export function Segments({ label, value, onChange, options, className }) {
  // Chỉ báo đổi ngay (cập nhật khẩn); danh sách phía dưới vẽ lại trong transition để không chặn khung hình.
  const [pending, start] = useTransition()
  const [optimistic, setOptimistic] = useState(value)
  const shown = pending ? optimistic : value
  const ref = useKeepInView('[data-active]', [shown])
  return (
    <div ref={ref} role="group" aria-label={label} className={cx('tabs-scroll min-w-0 max-w-full', className)}>
      <SegmentedControl value={shown || ALL} radius="xl" size="sm" withItemsBorders={false}
        onChange={v => { const next = v === ALL ? '' : v; setOptimistic(next); start(() => onChange(next)) }}
        data={options.map(o => ({ value: o.value || ALL, label: o.label }))}
        transitionDuration={SLIDE_MS} transitionTimingFunction={SLIDE_EASE}
        classNames={{ root: 'seg', indicator: 'seg-indicator', label: 'seg-label', control: 'seg-control' }} />
    </div>
  )
}

/**
 * Gạch chân trượt chỉ bằng transform (translate + scaleX) nên chạy trên compositor,
 * mượt ở 60–120 Hz kể cả khi luồng chính đang vẽ lại nội dung.
 */
const LINE_BASE = 100
export function SlideLine({ parent, target, className }) {
  const ref = useRef(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !parent || !target) return
    const place = animate => {
      const p = parent.getBoundingClientRect(), t = target.getBoundingClientRect()
      el.style.transition = animate ? '' : 'none'
      el.style.transform = `translateX(${t.left - p.left}px) scaleX(${t.width / LINE_BASE})`
      el.style.opacity = '1'
    }
    place(placed.current)
    placed.current = true
    // ResizeObserver gọi một lần ngay khi bắt đầu theo dõi: bỏ qua lần đó để không cắt ngang transition đang chạy.
    let first = true
    const ro = new ResizeObserver(() => { if (first) { first = false; return } place(false) })
    ro.observe(parent); ro.observe(target)
    return () => ro.disconnect()
  }, [parent, target])
  return <span ref={ref} aria-hidden="true" className={className} style={{ width: LINE_BASE, opacity: 0 }} />
}

/**
 * Tab cho các phần của cùng một đối tượng (Mantine Tabs). Đổi tab ghi URL nên chọn khi kích hoạt:
 * mũi tên dời focus, Enter/Space mới đổi tab. Gạch chân trượt ngay; nội dung tab vẽ lại trong transition
 * rồi hiện lên ngắn (opacity/transform). panelTop là phần đứng chung (vd. bộ lọc), không chạy hiệu ứng.
 */
export function Tabs({ label, tabs, value, onChange, children, panelTop, aside, asideInline = false, panelClassName = 'flex flex-col gap-6' }) {
  const id = useId()
  const [pending, start] = useTransition()
  const [optimistic, setOptimistic] = useState(value)
  const shown = pending ? optimistic : value
  const [list, setList] = useState(null)
  const [refs, setRefs] = useState({})
  const setRef = t => node => { refs[t] = node; setRefs(refs) }
  const scroller = useKeepInView('[aria-selected="true"]', [shown])
  return (
    <MTabs id={id} variant="none" value={shown} activateTabWithKeyboard={false} keepMounted={false}
      onChange={v => { if (!v || v === shown) return; setOptimistic(v); start(() => onChange(v)) }}>
      {aside && !asideInline && <div className="mb-3 flex justify-end sm:hidden">{aside}</div>}
      <div className="flex items-center gap-3 shadow-[inset_0_-1px_0_var(--color-line)]">
      <div ref={scroller} className="tabs-scroll min-w-0 flex-1">
        <MTabs.List ref={setList} aria-label={label} className="relative w-max flex-nowrap gap-1">
          {tabs.map(t => (
            <MTabs.Tab key={t.id} value={t.id} ref={setRef(t.id)} className="tab" leftSection={t.icon ? <Icon name={t.icon} /> : undefined}>{t.label}</MTabs.Tab>
          ))}
          <SlideLine parent={list} target={refs[shown]} className="tab-indicator" />
        </MTabs.List>
      </div>
      {aside && <div className={cx('flex-none pb-1', !asideInline && 'hidden sm:block')}>{aside}</div>}
      </div>
      {children !== undefined && (
        <div role="tabpanel" id={`${id}-panel-${value}`} aria-labelledby={`${id}-tab-${value}`} className={cx('pt-5', panelTop && 'flex flex-col gap-4')}>
          {panelTop}
          <div key={value} className={cx('motion-enter', panelClassName)}>{children}</div>
        </div>
      )}
    </MTabs>
  )
}

export function Breadcrumb({ items }) {
  return (
    <nav aria-label="Vị trí" className="text-[14px] text-muted">
      <ol className="m-0 flex flex-wrap items-center gap-1.5 p-0">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <Icon name="chevron" className="size-3.5" />}
            {it.onClick ? <UnstyledButton onClick={it.onClick} className="rounded text-[14px] text-muted hover:text-ink">{it.label}</UnstyledButton>
              : <span aria-current="page" className="text-ink">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Danh sách cặp nhãn–giá trị. */
export function KeyValues({ rows, labelWidth = '132px' }) {
  return (
    <dl className="m-0 grid gap-x-4 gap-y-2 text-[15px]" style={{ gridTemplateColumns: `${labelWidth} minmax(0,1fr)` }}>
      {rows.filter(Boolean).flatMap(([k, v]) => [<dt key={`${k}t`} className="text-muted">{k}</dt>, <dd key={`${k}d`} className="m-0 min-w-0">{v}</dd>])}
    </dl>
  )
}
