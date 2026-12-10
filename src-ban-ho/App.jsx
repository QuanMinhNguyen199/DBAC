import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { parse, rememberQuery, saveScroll, takeRestore, useRoute } from './router.js'
import { Login, Topbar, TabBar } from './Shell.jsx'
import { AppState, UpTray, useApp } from './ui.jsx'
import Overview from './pages/Overview.jsx'
import Assistants from './pages/Assistants.jsx'
import Assistant from './pages/Assistant.jsx'
import Activity from './pages/Activity.jsx'
import Agents from './pages/Agents.jsx'
import Agent from './pages/Agent.jsx'
import Upgrade from './pages/Upgrade.jsx'
import Onboard from './pages/Onboard.jsx'
import Mcp from './pages/Mcp.jsx'
import Keys from './pages/Keys.jsx'
import Plane from './pages/Plane.jsx'
import Matrix from './pages/Matrix.jsx'
import MapPage from './pages/Map.jsx'

/** Chưa đăng nhập thì chỉ hiện màn đăng nhập; URL giữ nguyên nên đăng nhập xong mở đúng màn đang định vào. */
/* tiêu đề tab đặt bên trong Gate: đang ở màn đăng nhập thì Login giữ tiêu đề "Đăng nhập" */
function Title({ title }) {
  useEffect(() => { document.title = `${title}: AOC` }, [title])
  return null
}

function Gate({ children }) {
  const { signedIn } = useApp()
  return signedIn ? children : <Login />
}

const PAGES = {
  overview: [Overview, 'Tổng quan'], assistants: [Assistants, 'Trợ lý'], assistant: [Assistant, 'Trợ lý'], activity: [Activity, 'Hoạt động'],
  agents: [Agents, 'Agent'], agent: [Agent, 'Agent'], upgrade: [Upgrade, 'Upgrade'], onboard: [Onboard, 'Thêm trợ lý'],
  mcp: [Mcp, 'MCP'], keys: [Keys, 'Khoá riêng'], plane: [Plane, 'Plane'], matrix: [Matrix, 'Tài khoản chat'], map: [MapPage, 'Bản đồ chức năng'],
}

export default function App() {
  const now = useRoute()
  // Thanh trên theo URL ngay; nội dung trang vẽ lại ở mức ưu tiên thấp (useDeferredValue) nên
  // gạch chân, chỉ báo bộ lọc và hiệu ứng không bị khựng khi trang mới đang dựng.
  const r = useDeferredValue(now)
  // route lạ thì về Tổng quan, như bản HTML
  const route = PAGES[r.route] ? r.route : 'overview'
  const navRoute = PAGES[now.route] ? now.route : 'overview'
  const [Page, title] = PAGES[route]
  const key = `${route}/${r.id || ''}`
  const last = useRef(key)
  // cuộn lên đầu trước khi trình duyệt vẽ màn mới, tránh một khung hình màn mới ở vị trí cuộn cũ
  useLayoutEffect(() => {
    if (last.current === key) return
    last.current = key
    const y = r.id ? 0 : takeRestore(route)
    if (y !== 'list') { window.scrollTo(0, y); return }
    // đầu bảng danh sách nằm ngay dưới thanh menu dính trên cùng
    const card = document.querySelector('main .t')?.closest('.card'), bar = document.querySelector('.top')
    window.scrollTo(0, card ? card.getBoundingClientRect().top + window.scrollY - (bar?.offsetHeight || 0) - 12 : 0)
  }, [key])
  // ghi vị trí cuộn của trang cấp một; bỏ qua sự kiện cuộn khi URL đã sang màn khác (trình duyệt kẹp cuộn lúc đổi trang)
  useEffect(() => {
    if (r.id) return
    const f = () => { const p = parse(); if (p.route === route && !p.id) saveScroll(route, window.scrollY) }
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [key])
  // ghi điểm dừng theo URL thật (now), kể cả đổi bộ lọc tại chỗ bằng setParam
  useEffect(() => { if (!now.id && PAGES[now.route]) rememberQuery(now.route, now.q) }, [now])
  // lượt render ưu tiên cao (URL vừa đổi) chỉ cập nhật thanh trên, không vẽ lại trang cũ
  const page = useMemo(() => (
    /* đổi màn: nội dung hiện lên ngắn (fade + nâng 4px), giống bản chính */
    <div key={key} className="page-enter"><Page id={r.id} q={r.q} /></div>
  ), [key, Page, r])
  return (
    <AppState>
      <Gate>
      <Title title={title} />
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Bỏ qua thanh trên</a>
      <Topbar route={navRoute} />
      <main id="main" tabIndex={-1}>
        {page}
      </main>
      {(navRoute === 'assistants' || navRoute === 'assistant') && <UpTray />}
      <TabBar route={navRoute} />
      </Gate>
    </AppState>
  )
}
