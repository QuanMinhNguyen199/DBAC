import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button, Combobox, Menu, Popover, SegmentedControl, TextInput, UnstyledButton, useCombobox, useMantineColorScheme } from '@mantine/core'
import { A, byName, norm } from './model.js'
import { aLink, link, navLink } from './router.js'
import { StatusTag, useApp } from './ui.jsx'

const NAV = [
  ['overview', 'Tổng quan', ['overview']],
  ['assistants', 'Trợ lý', ['assistants', 'assistant', 'onboard']],
  ['activity', 'Hoạt động', ['activity']],
  ['agents', 'Agent', ['agents', 'agent']],
  ['upgrade', 'Upgrade', ['upgrade']],
]
// Menu Công cụ: chỉ nhãn, không dòng mô tả (quy tắc chung của AOC)
const TOOLS = [['mcp', 'MCP'], ['keys', 'Khoá riêng'], ['plane', 'Plane'], ['matrix', 'Tài khoản chat'], ['map', 'Bản đồ chức năng']]

function Nav({ route }) {
  const root = useRef(null)
  const refs = useRef({})
  const ind = useRef(null)
  const current = NAV.find(n => n[2].includes(route))?.[0] ?? (TOOLS.some(t => t[0] === route) ? 'tools' : null)
  const cur = useRef(current)
  cur.current = current
  // Gạch chân chỉ chạy bằng transform (translateX + scaleX) trên compositor, nên không đứng hình khi trang mới đang dựng.
  // Vị trí mục đang chọn được đo ngay lúc đặt gạch chân (không dùng số lưu từ trước, vì số cũ làm gạch chân lệch).
  // Phép đo chỉ chạm thanh menu: thanh được cập nhật ngay, nội dung trang dựng sau (useDeferredValue trong App).
  // Thanh gốc rộng 100px rồi co giãn theo tỉ lệ, để sai số làm tròn pixel không bị nhân lên như khi kéo giãn từ 1px.
  const place = (animate) => {
    const el = ind.current; const n = refs.current[cur.current]; const box = el?.offsetParent
    if (!el) return
    if (!n || !box) { el.style.opacity = '0'; return }
    const a = n.getBoundingClientRect(), p = box.getBoundingClientRect()
    // Trên màn hẹp thanh menu cuộn ngang và cũng là khung của gạch chân, nên toạ độ tính theo nội dung đã cuộn
    const x = a.left - p.left - box.clientLeft + box.scrollLeft
    el.style.transition = animate ? '' : 'none'
    el.style.opacity = '1'
    el.style.transform = `translateX(${x}px) scaleX(${a.width / 100})`
    // Mục đang chọn bị khuất (màn hẹp) thì cuộn thanh cho thấy: trang cấp một không hiện tiêu đề riêng, tên trang chỉ còn ở menu
    if (box.scrollWidth > box.clientWidth) {
      const pad = 16, l = x - pad, r = x + a.width + pad
      if (l < box.scrollLeft) box.scrollTo({ left: l, behavior: animate ? 'smooth' : 'instant' })
      else if (r > box.scrollLeft + box.clientWidth) box.scrollTo({ left: r - box.clientWidth, behavior: animate ? 'smooth' : 'instant' })
    }
  }
  useLayoutEffect(() => {
    const measure = () => place(false)
    measure()
    // Theo dõi từng mục chứ không chỉ cả thanh: khi font thật thay font dự phòng, các mục đổi rộng mà thanh có thể không đổi cỡ.
    // fonts.ready có thể xong trước khi Source Sans được tải, nên nghe thêm loadingdone.
    const ro = new ResizeObserver(measure); ro.observe(root.current)
    for (const n of Object.values(refs.current)) if (n) ro.observe(n)
    const fonts = document.fonts
    fonts?.ready.then(measure)
    fonts?.addEventListener?.('loadingdone', measure)
    return () => { ro.disconnect(); fonts?.removeEventListener?.('loadingdone', measure) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { place(true) }, [current]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <nav className="nav" aria-label="Menu chính" ref={root}>
      {NAV.map(([id, label]) => (
        <a key={id} href={navLink(id)} ref={n => { refs.current[id] = n }} aria-current={current === id ? 'page' : undefined} className={current === id ? 'on' : undefined}>{label}</a>
      ))}
      <Menu position="bottom-start" offset={0} width={220} radius="lg" shadow="lg">
        <Menu.Target>
          <UnstyledButton ref={n => { refs.current.tools = n }} className={`navbtn${current === 'tools' ? ' on' : ''}`} aria-current={current === 'tools' ? 'page' : undefined}>
            Công cụ<span className="chev" aria-hidden="true" />
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          {TOOLS.map(([id, label]) => <Menu.Item key={id} component="a" href={navLink(id)}>{label}</Menu.Item>)}
        </Menu.Dropdown>
      </Menu>
      <span ref={ind} className="nav-ind" aria-hidden="true" />
    </nav>
  )
}

/** Ô tìm trên thanh trên: tìm trợ lý theo họ tên hoặc tài khoản, Enter mở dòng đầu, Ctrl K để vào ô. */
function Search() {
  const [v, setV] = useState('')
  const input = useRef(null)
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() })
  const s = norm(v.trim())
  const hits = s ? A.filter(a => norm(a.display_name).includes(s) || norm(a.id).includes(s)).sort(byName).slice(0, 8) : []
  useEffect(() => {
    const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  // chọn sẵn dòng đầu khi danh sách gợi ý đã gắn vào trang (frame kế tiếp)
  useEffect(() => { const f = requestAnimationFrame(() => combobox.selectFirstOption()); return () => cancelAnimationFrame(f) }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = id => { location.hash = aLink({ id }); setV(''); combobox.closeDropdown(); input.current?.blur() }
  return (
    <Combobox store={combobox} onOptionSubmit={go} withinPortal={false} transitionProps={{ transition: 'pop', duration: 160 }}>
      <Combobox.Target>
        <TextInput ref={input} className="search" role="search" value={v} placeholder="Tìm trợ lý" aria-label="Tìm trợ lý theo họ tên hoặc tài khoản" autoComplete="off"
          leftSection={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}
          rightSection={<kbd>Ctrl K</kbd>} rightSectionWidth={64}
          onChange={e => { setV(e.currentTarget.value); e.currentTarget.value.trim() ? combobox.openDropdown() : combobox.closeDropdown() }}
          onFocus={() => v.trim() && combobox.openDropdown()}
          onBlur={() => combobox.closeDropdown()}
          onKeyDown={e => {
            if (e.key === 'Escape') { combobox.closeDropdown(); input.current?.blur() }
            // Enter khi chưa có dòng nào được chọn: mở trợ lý đầu tiên
            if (e.key === 'Enter' && hits.length && combobox.getSelectedOptionIndex() === -1) { e.preventDefault(); go(hits[0].id) }
          }} />
      </Combobox.Target>
      <Combobox.Dropdown className="qres">
        <Combobox.Options>
          {hits.length ? hits.map(a => (
            <Combobox.Option key={a.id} value={a.id} className="qopt">
              <span className="who"><b>{a.display_name}</b><span>{a.id}</span></span><StatusTag a={a} withSince={false} />
            </Combobox.Option>
          )) : <Combobox.Empty>Không có trợ lý nào khớp</Combobox.Empty>}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  )
}

const UserIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <circle cx="10" cy="7" r="3.25" /><path d="M3.75 17c.9-3.2 3.3-4.75 6.25-4.75s5.35 1.55 6.25 4.75" />
  </svg>
)

/** Hồ sơ trên thanh trên: vai trò, giao diện sáng/tối và Đăng xuất. Có ô điều khiển nên là hộp thoại không chặn (popover), không phải menu.
    Chưa nối Keycloak nên chưa có tên người dùng. */
function Profile() {
  const { signOut } = useApp()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  // mở bằng mờ dần + trượt nhẹ, không phóng to: SegmentedControl đo vị trí lúc hộp còn đang co nên mục chọn bị hẹp
  return (
    <Popover opened={open} onChange={setOpen} position="bottom-end" offset={8} width={344} radius="lg" shadow="lg" trapFocus
      onClose={() => requestAnimationFrame(() => btn.current?.focus())} transitionProps={{ transition: 'fade-down', duration: 160 }}>
      <Popover.Target>
        <UnstyledButton ref={btn} className="me-btn" aria-label="Hồ sơ và cài đặt" aria-haspopup="dialog" aria-expanded={open} title="Hồ sơ và cài đặt" onClick={() => setOpen(o => !o)}>
          <UserIcon />
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown className="prof" role="dialog" aria-labelledby="prof-name">
        <div className="prof-who">
          <span className="prof-av"><UserIcon size={20} /></span>
          <div><b id="prof-name">Cán bộ vận hành</b><span>Bản dev, chưa nối Keycloak</span></div>
        </div>
        <div className="prof-set">
          <div className="prof-row">
            <span id="prof-theme">Giao diện</span>
            <SegmentedControl className="seg-theme" radius="md" size="sm" fullWidth aria-labelledby="prof-theme" withItemsBorders={false}
              data={[{ value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }, { value: 'auto', label: 'Theo hệ thống' }]}
              value={colorScheme} onChange={setColorScheme} />
          </div>
        </div>
        <div className="prof-out">
          <UnstyledButton className="prof-act" onClick={() => { setOpen(false); signOut() }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2.75H3.75a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1H6M10.5 11 13.5 8l-3-3M13.25 8H6.5" /></svg>
            Đăng xuất
          </UnstyledButton>
        </div>
      </Popover.Dropdown>
    </Popover>
  )
}

const Mark = ({ size = 26, fill = '#FFFFFF' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 4 29h6l6-13.5L22 29h6Z" fill={fill} /><circle cx="16" cy="21.5" r="2.6" fill="#FF5A5F" /></svg>
)

/** Màn đăng nhập: AOC không giữ mật khẩu, đăng nhập bằng SSO Keycloak của đơn vị.
    Bản dev chưa nối Keycloak: nút chỉ mở phiên mô phỏng. */
export function Login() {
  const { signIn, signedOut } = useApp()
  const btn = useRef(null)
  useEffect(() => {
    const prev = document.title
    document.title = 'Đăng nhập: AOC'
    btn.current?.focus()
    return () => { document.title = prev }
  }, [])
  return (
    <main id="main" className="login">
      <form className="login-card" onSubmit={e => { e.preventDefault(); signIn() }}>
        <div className="login-brand"><Mark size={32} fill="currentColor" /><span>AOC</span></div>
        <div>
          <h1>Đăng nhập</h1>
          <p>Dùng tài khoản SSO của đơn vị qua Keycloak. Cần vai trò Cán bộ vận hành.</p>
        </div>
        <p className="login-out" role="status">{signedOut ? 'Đã đăng xuất. Đăng nhập lại để tiếp tục.' : ''}</p>
        <Button ref={btn} type="submit" size="md" fullWidth>Đăng nhập qua Keycloak</Button>
        <p className="login-note">Bản dev: nút này chưa gọi Keycloak, chỉ mở phiên mô phỏng trong tab này</p>
      </form>
    </main>
  )
}

/* ---------- thanh tab dưới đáy (mobile) ----------
   Màn hẹp: năm mục chính rời xuống đáy thành thanh tab cố định, mỗi mục là icon kèm nhãn ngắn bên dưới
   (nhãn giúp nhận ra mục, không bỏ). Chỉ để điều hướng, không chứa hành động. Mục đang mở: icon đặc trong ô nền sáng
   + nhãn đậm, không chỉ dựa vào màu. Công cụ chuyển thành nút icon trên thanh trên. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
const TAB_ICON = {
  overview: on => <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" {...P} fill={on ? 'currentColor' : 'none'} /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" {...P} /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" {...P} /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" {...P} fill={on ? 'currentColor' : 'none'} /></>,
  assistants: on => <><circle cx="9" cy="8" r="3.5" {...P} fill={on ? 'currentColor' : 'none'} /><path d="M2.75 19.5c.8-3.3 3.2-5 6.25-5s5.45 1.7 6.25 5" {...P} /><path d="M15.5 4.75a3.25 3.25 0 0 1 0 6.5M17.5 14.6c1.9.6 3.2 2.2 3.75 4.9" {...P} /></>,
  activity: on => <><path d="M3 12h4l2.5-6 5 12 2.5-6h4" {...P} strokeWidth={on ? 2.3 : 1.7} /></>,
  agents: on => <><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" {...P} fill={on ? 'currentColor' : 'none'} /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" {...P} stroke={on ? 'var(--topbar)' : 'currentColor'} /></>,
  upgrade: on => <><circle cx="12" cy="12" r="8.5" {...P} fill={on ? 'currentColor' : 'none'} /><path d="M12 16.5v-8M8.5 11.5 12 8l3.5 3.5" {...P} stroke={on ? 'var(--topbar)' : 'currentColor'} /></>,
}

export function TabBar({ route }) {
  const current = NAV.find(n => n[2].includes(route))?.[0]
  return (
    <nav className="tabbar" aria-label="Menu chính">
      {NAV.map(([id, label]) => {
        const on = current === id
        return (
          <a key={id} href={navLink(id)} aria-current={on ? 'page' : undefined} className={on ? 'on' : undefined}>
            <span className="tb-ic"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{TAB_ICON[id](on)}</svg></span>
            <span className="tb-l">{label}</span>
          </a>
        )
      })}
    </nav>
  )
}

/** Công cụ trên màn hẹp: nút icon trên thanh trên, mở cùng danh sách như menu Công cụ của desktop. */
function ToolsButton({ route }) {
  const on = TOOLS.some(t => t[0] === route)
  return (
    <Menu position="bottom-end" offset={8} width={220} radius="lg" shadow="lg">
      <Menu.Target>
        <UnstyledButton className={`tools-btn${on ? ' on' : ''}`} aria-label="Công cụ" title="Công cụ">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8 7.2 20l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4Z" {...P} /></svg>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {TOOLS.map(([id, label]) => <Menu.Item key={id} component="a" href={navLink(id)} aria-current={route === id ? 'page' : undefined}>{label}</Menu.Item>)}
      </Menu.Dropdown>
    </Menu>
  )
}


export function Topbar({ route }) {
  return (
    <header className="top">
      <a className="brand" href={link('overview')} aria-label="AOC, về Tổng quan">
        <Mark />
        <span>AOC</span>
      </a>
      <Nav route={route} />
      <Search />
      {window.AOC?.demo && <div className="me" title="Tên, tài khoản, email và địa chỉ đều là giả">Dữ liệu minh họa</div>}
      <ToolsButton route={route} />
      <Profile />
    </header>
  )
}
