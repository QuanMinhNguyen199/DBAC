import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { Avatar, Combobox, FloatingIndicator, Indicator, Menu, Popover, TextInput, Tooltip, UnstyledButton, useCombobox } from '@mantine/core'
import { RESULT, ROLES, cx, eventTarget, includesText, assistantName, staffSub, staffTitle } from '../lib.js'
import { ONBOARD_STEPS } from '../data.js'
import { LOGIN_ACCOUNTS, TENANT } from '../tenant.js'
import { TenantLogo } from './TenantLogo.jsx'
import { LogoMark, LogoWord } from './Logo.jsx'
import { NOTIFY_ACTIONS, SCENARIOS, useApp } from '../store.jsx'
import { BotStatus, Button, Icon, IconButton, RESULT_ICON, SLIDE_MS, Select, useKeepInView } from './ui.jsx'

/* Workspace chính trên thanh trên; các workspace phụ nằm trong “Thêm” (quyết định người dùng 04/12/2026). */
const NAV = [
  { id: 'overview', label: 'Tổng quan', match: ['overview'] },
  { id: 'assistants', label: 'Trợ lý', match: ['assistants', 'assistant', 'onboard'] },
  { id: 'activity', label: 'Hoạt động', match: ['activity'] },
  { id: 'agent', label: 'Agent', match: ['agent'] },
  { id: 'upgrade', label: 'Cấu hình & Upgrade', match: ['upgrade'] },
]
const MORE = [
  { id: 'playground', label: 'Playground', icon: 'chat' },
  { id: 'mcp', label: 'MCP', icon: 'plug' },
  { id: 'keys', label: 'Khóa riêng', icon: 'key' },
  { id: 'plane', label: 'Kết nối Plane', icon: 'git' },
  { id: 'hkd', label: 'HKD', icon: 'box' },
]

/** Trạng thái thành phần suy từ nguồn dữ liệu hiện có; không viết cứng “Hệ thống ổn định”. */
export function systemComponents(sources) {
  return [
    { name: `AOC API và DB (tenant ${TENANT.id})`, ok: true },
    { name: 'Synapse: máy chủ chat của tenant', ok: true },
    { name: `Temporal: namespace ${TENANT.temporalNamespace}`, ok: true },
    { name: 'Keycloak: đăng nhập', ok: true },
    { name: 'Prometheus: trạng thái Agent', ok: sources.metrics === 'ok' },
    { name: 'Prometheus: bộ nhớ dài hạn', ok: sources.memory === 'ok' },
    { name: 'Nhật ký thao tác', ok: sources.log === 'ok' },
    { name: 'Harbor: phiên bản image', ok: sources.harbor === 'ok' },
    { name: 'Git/GitLab: nhánh và pipeline', ok: sources.git === 'ok' },
    { name: 'Probe MCP', ok: sources.mcp === 'ok' },
  ]
}

/** Chế độ demo: nằm trong panel Cài đặt, tách khỏi control sản phẩm thật (đặc tả §15). */
export function DemoControls() {
  const { scenario, setScenario, role, setRole } = useApp()
  return (
    <div className="grid gap-3">
      {[
        ['Trạng thái mẫu', scenario, setScenario, SCENARIOS],
        ['Vai trò', role, setRole, Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, `${r.label} (${r.account})`]))],
      ].map(([label, value, set, options]) => (
        <Select key={label} label={label} visibleLabel value={value} onChange={e => set(e.target.value)} className="w-full"
          data={Object.entries(options).map(([v, l]) => ({ value: v, label: l }))} />
      ))}
    </div>
  )
}

/* ---------- Tìm trợ lý toàn cục (Mantine Combobox): gợi ý và mở chi tiết, không đổi trang sau mỗi ký tự ---------- */

function GlobalSearch({ inputRef }) {
  const { bots, openPanel } = useApp()
  const [query, setQuery] = useState('')
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() })
  const matches = query.trim() ? bots.filter(b => includesText(`${assistantName(b)} ${b.account} ${b.staff?.staffId ?? ''} ${b.staff?.fullName ?? ''}`, query)).slice(0, 6) : []
  useEffect(() => { combobox.selectFirstOption() }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="order-[99] min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0 lg:max-w-[320px]">
      <Combobox store={combobox} onOptionSubmit={key => { openPanel('bot', key); combobox.closeDropdown() }} transitionProps={{ transition: 'pop-top-left', duration: 160 }}
        radius="lg" shadow="lg">
        <Combobox.Target>
          <TextInput ref={inputRef} aria-label="Tìm trợ lý theo họ tên, mã cán bộ hoặc tài khoản" placeholder="Họ tên hoặc mã cán bộ" autoComplete="off" value={query}
            leftSection={<Icon name="search" />} rightSectionWidth={64}
            rightSection={<kbd className="hidden rounded-md border border-line px-1.5 font-sans text-[12px] whitespace-nowrap text-muted md:inline">Ctrl K</kbd>}
            onChange={e => { setQuery(e.currentTarget.value); combobox.openDropdown() }}
            onFocus={() => combobox.openDropdown()} onBlur={() => combobox.closeDropdown()}
            onKeyDown={e => { if (e.key === 'Escape' && !combobox.dropdownOpened) setQuery('') }}
            classNames={{ input: 'bg-surface' }} />
        </Combobox.Target>
        <Combobox.Dropdown hidden={!query.trim()} className="p-1.5">
          <Combobox.Options aria-label="Trợ lý phù hợp">
            {matches.map(b => (
              <Combobox.Option key={b.key} value={b.key} className="search-option flex items-center justify-between gap-3 rounded-inner px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{staffTitle(b)}</span>
                  <span className="block truncate text-[14px] text-muted">{staffSub(b)}</span>
                </span>
                <BotStatus status={b.status} />
              </Combobox.Option>
            ))}
            {!matches.length && <Combobox.Empty className="px-3 py-2 text-[14px]">Không có trợ lý phù hợp</Combobox.Empty>}
          </Combobox.Options>
        </Combobox.Dropdown>
      </Combobox>
      <span role="status" className="sr-only">{query.trim() ? `${matches.length} trợ lý phù hợp` : ''}</span>
    </div>
  )
}

/* ---------- Thanh trên ---------- */

const PILL = 'press inline-flex h-[42px] flex-none items-center gap-2 rounded-control bg-surface px-4 text-[14px] shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-hover'
const NAV_LINK = 'flex h-9 items-center gap-2 rounded-control px-4 text-[14px] whitespace-nowrap pointer-coarse:h-10'

/** “Thêm”: disclosure (Mantine Popover, nút + danh sách liên kết), không phải menu ứng dụng; Esc hoặc bấm ra ngoài để đóng. */
function MoreMenu({ buttonRef }) {
  const { tab, changeTab, scoped, tenant } = useApp()
  // HKD chỉ có ở tenant Hộ kinh doanh và tài khoản tổng.
  const items = MORE.filter(m => m.id !== 'hkd' || !scoped || tenant === 'hkd')
  const [open, setOpen] = useState(false)
  const listId = useId()
  const current = MORE.find(m => m.id === tab)
  return (
    <Popover opened={open} onChange={setOpen} position="bottom-end" offset={8} radius="lg" shadow="lg" withRoles={false} returnFocus
      transitionProps={{ transition: 'pop-top-right', duration: 160 }}>
      <Popover.Target>
        <button ref={buttonRef} type="button" aria-expanded={open} aria-controls={listId} data-current={current ? '' : undefined}
          onClick={() => setOpen(o => !o)} onKeyDown={e => e.key === 'Escape' && setOpen(false)}
          className={cx(NAV_LINK, 'nav-link relative z-[1] flex-none text-ink', !current && 'hover:bg-hover')}>
          {current ? current.label : 'Thêm'}<Icon name="down" className={cx('size-4 transition-transform duration-150', open && 'rotate-180')} />
        </button>
      </Popover.Target>
      <Popover.Dropdown className="w-56 p-1.5">
        <ul id={listId} className="m-0 list-none p-0">
          {items.map(m => (
            <li key={m.id}>
              <a href={`#/${m.id}`} aria-current={tab === m.id ? 'page' : undefined} onClick={e => { e.preventDefault(); setOpen(false); changeTab(m.id) }}
                className={cx('flex items-center gap-3 rounded-inner px-3 py-2.5 text-[15px] font-medium transition-colors duration-150', tab === m.id ? 'bg-active text-accent' : 'hover:bg-hover')}>
                <span aria-hidden="true" className={cx('grid size-9 flex-none place-items-center rounded-full', tab === m.id ? 'bg-surface text-accent' : 'bg-hover')}><Icon name={m.icon} /></span>
                <span className="min-w-0 flex-1">{m.label}</span>
                {tab === m.id && <Icon name="check" className="flex-none text-accent" />}
              </a>
            </li>
          ))}
        </ul>
      </Popover.Dropdown>
    </Popover>
  )
}

/**
 * Điều hướng trang: link có aria-current, giữ thứ tự Tab (guide navbar).
 * Nền đậm của mục đang mở là một FloatingIndicator trượt ngang sang mục mới; hàng cuộn ngang trên màn hẹp
 * nên chỉ báo nằm trong lớp con cuộn cùng các mục.
 */
function NavBar() {
  const { tab, changeTab } = useApp()
  const [parent, setParent] = useState(null)
  const [refs, setRefs] = useState({})
  const setRef = id => node => { refs[id] = node; setRefs(refs) }
  const routeId = NAV.find(i => i.match.includes(tab))?.id ?? (MORE.some(m => m.id === tab) ? 'more' : null)
  // Nền viên trượt ngay khi bấm; trang mới vẽ trong transition. Nếu người dùng hủy rời trang, quay về mục cũ.
  const [pending, start] = useTransition()
  const [optimistic, setOptimistic] = useState(routeId)
  const currentId = pending ? optimistic : routeId
  const scroller = useKeepInView('[aria-current="page"], [data-current]', [currentId])
  return (
    <nav aria-label="Điều hướng chính" className="order-last flex w-full min-w-0 items-center rounded-control bg-surface p-1 shadow-[inset_0_0_0_1px_var(--color-line)] lg:order-none lg:ml-auto lg:w-auto">
      <div ref={scroller} className="tabs-scroll min-w-0 flex-1">
        <div ref={setParent} className="relative flex w-max items-center gap-1">
          <ul className="m-0 flex list-none gap-1 p-0">
            {NAV.map(item => {
              const current = item.id === currentId
              return (
                <li key={item.id} className="flex-none">
                  <a ref={setRef(item.id)} href={`#/${item.id}`} aria-current={current ? 'page' : undefined}
                    onClick={e => { e.preventDefault(); if (tab !== item.id) { setOptimistic(item.id); start(() => changeTab(item.id)) } }}
                    className={cx(NAV_LINK, 'nav-link relative z-[1] text-ink', !current && 'hover:bg-hover')}>
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>
          <MoreMenu buttonRef={setRef('more')} />
          <FloatingIndicator aria-hidden="true" target={currentId ? refs[currentId] : null} parent={parent} className="nav-indicator" transitionDuration={SLIDE_MS} />
        </div>
      </div>
    </nav>
  )
}

export function Topbar({ searchRef }) {
  const { tab, changeTab, openPanel, counts, sources, role, signOut, tenant, scoped, account, loginAccount } = useApp()
  const failing = systemComponents(sources).some(c => !c.ok)
  const r = ROLES[role]
  return (
    <header className="flex flex-wrap items-center gap-3 px-4 pt-4 md:px-6 lg:flex-nowrap lg:px-8 lg:pt-6">
      <a href="#/overview" aria-label={`${scoped ? TENANT.name : 'AOC'} · Tổng quan`} title={scoped ? `Tenant ${TENANT.id}` : undefined} onClick={e => { e.preventDefault(); changeTab('overview') }} className="mr-2 inline-flex h-[42px] flex-none items-center gap-2.5 rounded-control pr-2 lg:mr-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {scoped ? (
          <>
            <TenantLogo id={tenant} size={38} />
            <span className="text-[17px] leading-5 font-semibold whitespace-nowrap text-ink">{TENANT.name}</span>
          </>
        ) : (
          <><LogoMark className="h-[38px] w-auto" /><LogoWord className="h-[21px] w-auto" /></>
        )}
      </a>
      <GlobalSearch inputRef={searchRef} />

      <NavBar />

      <div className="ml-auto flex items-center gap-2 lg:ml-0">
        <Tooltip label="Thao tác lỗi">
          <Indicator label={counts.failed} disabled={!counts.failed} size={18} offset={4} color="var(--color-neg)" classNames={{ indicator: '!text-on-neg text-[11px] font-semibold tabular-nums' }}>
            <UnstyledButton onClick={() => changeTab('activity', { status: 'failed' })} aria-label={`Thao tác lỗi: ${counts.failed}`}
              className="press grid size-[42px] place-items-center rounded-full bg-surface shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-hover">
              <Icon name="bell" />
            </UnstyledButton>
          </Indicator>
        </Tooltip>
        {/* Menu tài khoản: thông tin tài khoản và Cài đặt. Nguồn dữ liệu chưa phản hồi thì có chấm cảnh báo trên ảnh đại diện. */}
        <Menu position="bottom-end" offset={8} radius="lg" shadow="lg" width={260} transitionProps={{ transition: 'pop-top-right', duration: 160 }}>
          <Menu.Target>
            <UnstyledButton aria-label={`Tài khoản ${account}, vai trò ${r.label}${failing ? '. Có nguồn dữ liệu chưa phản hồi' : ''}`} className="press relative rounded-full">
              <Avatar radius="xl" size={42} className="theme-dark" classNames={{ placeholder: '!bg-ground !text-ink text-[14px] font-medium' }}>{account.slice(0, 2).toUpperCase()}</Avatar>
              {failing && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-warn" />}
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown className="p-1.5">
            <div className="flex items-center gap-3 px-3 pt-2 pb-2.5">
              <TenantLogo id={tenant} size={32} />
              <div className="min-w-0">
                <p className="m-0 truncate text-[15px] font-medium">{account}</p>
                <p className="m-0 text-[14px] text-muted">{r.label} · {loginAccount?.label ?? 'Tài khoản tổng'}</p>
              </div>
            </div>
            <Menu.Divider />
            <Menu.Item leftSection={<Icon name="settings" />} onClick={() => openPanel('settings', 'all')} className="rounded-inner text-[15px]"
              rightSection={failing ? <span className="flex items-center gap-1 text-[13px] text-warn"><Icon name="alert" className="size-3.5" />Có lỗi nguồn</span> : null}>
              Cài đặt
            </Menu.Item>
            <Menu.Item leftSection={<Icon name="logout" />} onClick={signOut} className="rounded-inner text-[15px]">Đăng xuất</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
    </header>
  )
}

/* ---------- Tiêu đề trang ---------- */

/** Trang danh sách trùng tên mục điều hướng: không lặp tiêu đề lớn, h1 chỉ cho trình đọc màn hình. */
export const SrTitle = ({ title }) => <h1 className="sr-only">{title}</h1>

/**
 * Tiêu đề trang. back: { label, onClick } thay cho breadcrumb (nút quay lại bên trái tiêu đề);
 * code: mã định danh hiện nhỏ cạnh tên (mã Agent, tài khoản) thay cho một dòng riêng.
 */
export function PageTitle({ title, meta, children, eyebrow, back, code }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 items-center gap-3">
        {back && <IconButton icon="back" label={back.label} onClick={back.onClick} />}
        <div className="min-w-0">
          {eyebrow}
          <h1 className="m-0 flex flex-wrap items-baseline gap-x-3 text-[28px] leading-[1.2] font-normal tracking-[-0.02em] md:text-[32px]">
            {title}{code && <span className="font-mono text-[14px] tracking-normal text-muted">{code}</span>}
          </h1>
          {meta && <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-muted">{meta}</div>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** Thời điểm snapshot + nút làm mới dạng icon, dùng chung cho các trang giám sát. */
export function Freshness() {
  const { snapshot, refresh, refreshing, sources, loading } = useApp()
  const stale = sources.metrics !== 'ok'
  return (
    <>
      <span aria-live="polite" className="hidden sm:inline">Dữ liệu mẫu · {loading || refreshing ? 'Đang cập nhật…' : stale ? `Lần đo tốt gần nhất ${snapshot}` : `Cập nhật ${snapshot}`}</span>
      <IconButton size="sm" tone="ghost" icon="refresh" label={refreshing ? 'Đang làm mới' : 'Làm mới số liệu'} onClick={refresh} disabled={refreshing}
        className={cx(refreshing && '[&_svg]:animate-spin')} />
    </>
  )
}

/** Tổng quan, Trợ lý, Hoạt động là tab chính từ 08/12/2026 (bỏ mục Giám sát); giữ dòng thời điểm số liệu ở đầu ba màn này. */
const MONITOR_TITLES = { overview: 'Tổng quan', assistants: 'Trợ lý', activity: 'Hoạt động' }
export function MonitorLayout({ children }) {
  const { tab } = useApp()
  return (
    <div key={tab} className="motion-enter flex flex-col gap-4">
      <h1 className="sr-only">{MONITOR_TITLES[tab]}</h1>
      <div className="flex items-center justify-end gap-1 text-[14px] text-muted"><Freshness /></div>
      {children}
    </div>
  )
}

/** Toast nằm trên panel (z cao hơn Drawer); panel mở trên màn rộng thì canh giữa phần còn lại bên trái panel. */
export function Toast() {
  const { message, messageQuiet, drawer } = useApp()
  // Giữ chữ của toast vừa hết giờ để chạy hiệu ứng mờ dần, xong mới gỡ.
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (message && !messageQuiet) setShown({ text: message, leaving: false })
    else setShown(s => s && { ...s, leaving: true })
  }, [message, messageQuiet])
  return (
    <div role="status" aria-live="polite" data-beside={drawer ? '' : undefined} className="toast-zone pointer-events-none fixed inset-x-0 bottom-6 z-[400] flex justify-center px-4">
      {message && messageQuiet && <p className="sr-only">{message}</p>}
      {shown && <p key={shown.text} onAnimationEnd={() => shown.leaving && setShown(null)} className={cx(shown.leaving ? 'motion-toast-out' : 'motion-toast', 'theme-dark m-0 max-w-[560px] rounded-[20px] bg-ground px-5 py-3 text-[15px] text-ink shadow-[0_16px_40px_-12px_rgb(6_13_32/0.35)]')}>{shown.text}</p>}
    </div>
  )
}

/* ---------- Thông báo tiến trình (mọi trang): Onboard / Repair / Reset / Upgrade ---------- */

/** Thời gian hiện trước khi tự ẩn. Lỗi giữ lâu hơn để kịp đọc. Rê chuột hoặc focus vào vùng thông báo thì tạm dừng. */
const NOTICE_MS = { pending: 4000, success: 3500, failed: 7000, stopped: 7000 }
const NOTICE_OUT_MS = 180 // khớp .motion-notice[data-leaving] trong index.css
const NOTICE_MAX = 3

/**
 * Vùng thông báo góc trên bên phải (popover="manual": lớp trên cùng). Tối đa 3 thông báo mới nhất, mỗi cái tự ẩn
 * sau vài giây; khi thao tác có kết quả, store hiện lại thông báo với kết quả đó. Nội dung luôn xem lại được ở Hoạt động.
 * Panel đang mở: bỏ thông báo của chính thao tác panel đang hiện (panel đã báo); thông báo khác dời sang trái panel, màn hẹp thì tạm ẩn.
 */
export function Notifications() {
  const { notices, events, bots, dismissNotice, openPanel, drawer } = useApp()
  const ref = useRef(null)
  const timers = useRef({})
  const [leaving, setLeaving] = useState([])
  /** Mờ dần rồi mới bỏ khỏi danh sách. */
  const leave = id => {
    setLeaving(l => l.includes(id) ? l : [...l, id])
    setTimeout(() => { dismissNotice(id); setLeaving(l => l.filter(x => x !== id)) }, NOTICE_OUT_MS)
  }
  const [live, setLive] = useState('')
  const last = useRef({})
  const shown = drawer?.[drawer.length - 1]
  const list = notices.map(id => events.find(e => e.id === id))
    .filter(e => e && NOTIFY_ACTIONS.includes(e.action) && !(shown?.type === 'event' && shown.id === e.id))
    .slice(0, NOTICE_MAX)

  // Panel đang hiện chi tiết (kèm xác nhận “Đã gửi”) của thao tác nào thì bỏ hẳn thông báo của thao tác đó,
  // để đóng panel xong không hiện lại cùng nội dung. Khi thao tác có kết quả mới, store hiện lại thông báo với kết quả đó.
  const shownEvent = shown?.type === 'event' ? shown.id : null
  useEffect(() => { if (shownEvent && notices.includes(shownEvent)) dismissNotice(shownEvent) }, [shownEvent, notices]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = ref.current
    if (!el?.showPopover) return // chưa có Popover API: vùng vẫn hiện nhờ position: fixed
    const open = el.matches(':popover-open')
    if (list.length && !open) el.showPopover()
    if (!list.length && open) el.hidePopover()
  }, [list.length])

  // Mỗi thông báo (theo id + trạng thái) có một hẹn giờ riêng; thêm thông báo mới không làm lại giờ của cái cũ.
  const signature = list.map(e => `${e.id}:${e.status}`).join()
  useEffect(() => {
    const keys = new Set(list.map(e => `${e.id}:${e.status}`))
    for (const [k, t] of Object.entries(timers.current)) if (!keys.has(k)) { clearTimeout(t); delete timers.current[k] }
    for (const e of list) {
      const k = `${e.id}:${e.status}`
      if (last.current[e.id] && last.current[e.id] !== e.status) setLive(`${e.action} ${e.target}: ${RESULT[e.status]}. ${e.detail}`)
      last.current[e.id] = e.status
      if (timers.current[k]) continue
      const tick = () => {
        const el = ref.current
        if (el && (el.matches(':hover') || el.contains(document.activeElement))) { timers.current[k] = setTimeout(tick, 1500); return }
        delete timers.current[k]
        leave(e.id)
      }
      timers.current[k] = setTimeout(tick, NOTICE_MS[e.status] ?? 6000)
    }
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), [])

  const close = id => {
    const items = [...(ref.current?.querySelectorAll('[data-notice]') ?? [])]
    const i = items.findIndex(n => n.dataset.notice === id)
    const hadFocus = items[i]?.contains(document.activeElement)
    leave(id)
    if (hadFocus) {
      // Chuyển focus ngay (thẻ đang mờ dần không nhận thao tác nữa).
      const next = (items[i + 1] ?? items[i - 1])?.querySelector('button')
      if (next?.isConnected) next.focus(); else document.getElementById('main')?.focus()
    }
  }

  return (
    <>
      <div ref={ref} popover="manual" role="region" aria-label="Thông báo tiến trình" className="notices" data-beside={drawer ? '' : undefined}>
        <ol className="m-0 grid list-none gap-2 p-0">
          {list.map(e => {
            const step = e.step !== undefined && e.status !== 'success' ? ONBOARD_STEPS[e.step] : null
            const tone = e.status === 'failed' ? 'text-neg' : e.status === 'stopped' ? 'text-warn' : e.status === 'pending' ? 'text-run' : 'text-pos'
            return (
              <li key={e.id} data-notice={e.id} data-leaving={leaving.includes(e.id) ? '' : undefined} className={cx('motion-notice flex items-start gap-3 rounded-inner border bg-surface py-3 pr-2 pl-4 shadow-[0_12px_32px_-14px_rgb(6_13_32/0.32)]',
                e.status === 'failed' ? 'border-neg-line' : e.status === 'stopped' ? 'border-warn-line' : 'border-line')}>
                <Icon name={RESULT_ICON[e.status]} className={cx('mt-0.5 size-5 flex-none', tone)} />
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-[15px] leading-6 font-medium" title={`${e.action} · ${eventTarget(e, bots)}`}>{e.action} · {eventTarget(e, bots)}</p>
                  <p className="m-0 line-clamp-2 text-[14px] leading-5 text-muted">
                    <span className={cx('font-medium', tone)}>{RESULT[e.status]}</span>
                    {' · '}{step ? `Bước ${e.step + 1}/${ONBOARD_STEPS.length}: ${step[0]}` : e.status === 'failed' && e.error ? e.error : e.detail}
                  </p>
                  <button type="button" className="mt-1 rounded-sm text-[14px] leading-5 font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" onClick={() => openPanel('event', e.id)}>Xem chi tiết</button>
                </div>
                <IconButton size="sm" tone="ghost" icon="close" label="Đóng thông báo" onClick={() => close(e.id)} className="-mt-1" />
              </li>
            )
          })}
        </ol>
      </div>
      <p className="sr-only" aria-live="polite">{live}</p>
    </>
  )
}

/* ---------- Đăng nhập (SSO Keycloak) ---------- */

export function Login() {
  const { signIn, tenant } = useApp()
  const [pick, setPick] = useState(tenant)
  const chosen = LOGIN_ACCOUNTS.find(a => a.id === pick) ?? LOGIN_ACCOUNTS[0]
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center px-4 py-10 outline-none">
      <form onSubmit={e => { e.preventDefault(); signIn(pick) }} className="grid w-full max-w-[480px] gap-6 rounded-panel border border-line bg-surface p-8 shadow-[0_16px_40px_-24px_rgb(6_13_32/0.35)]">
        <div className="flex items-center gap-2.5"><LogoMark className="h-[38px] w-auto" /><LogoWord className="h-[21px] w-auto" /></div>
        <div>
          <h1 className="m-0 text-[28px] leading-9 font-normal tracking-[-0.02em]">Đăng nhập</h1>
          <p className="m-0 mt-1 text-[15px] text-muted">Chọn tài khoản rồi đăng nhập qua SSO (Keycloak).</p>
        </div>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-[14px] text-muted">Tài khoản</legend>
          {LOGIN_ACCOUNTS.map(a => (
            <label key={a.id} className="account-option flex cursor-pointer items-center gap-3 rounded-inner border border-line px-3 py-2.5 transition-colors duration-150 hover:bg-hover">
              <input type="radio" name="account" value={a.id} checked={pick === a.id} onChange={() => setPick(a.id)} className="size-4 flex-none" />
              <TenantLogo id={a.id} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{a.label}</span>
                <span className="block text-[14px] text-muted"><span className="font-mono text-[13px]">{a.user}</span> · {a.note}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Button type="submit" variant="primary">Đăng nhập {chosen.id === 'all' ? 'tài khoản tổng' : `vào ${chosen.label}`}</Button>
        <p className="m-0 border-t border-rule pt-4 text-[13px] text-muted">Prototype: tài khoản và logo tenant là minh họa; nút trên không gọi Keycloak.</p>
      </form>
    </main>
  )
}
