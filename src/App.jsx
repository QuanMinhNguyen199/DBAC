import { useEffect, useRef } from 'react'
import { AppProvider, MONITOR_ROUTES, useApp } from './store.jsx'
import { Login, MonitorLayout, Notifications, Toast, Topbar } from './components/Shell.jsx'
import Panel from './components/Panel.jsx'
import Overview from './screens/Overview.jsx'
import ActivityScreen from './screens/Activity.jsx'
import { AgentsScreen, MemoryScreen } from './screens/Agents.jsx'
import { AgentCreate, AgentDetail, AgentEditor, AgentList } from './screens/AgentWs.jsx'
import { AssistantDetail, AssistantList, Onboard } from './screens/AssistantWs.jsx'
import Upgrade from './screens/Upgrade.jsx'
import Playground from './screens/Playground.jsx'
import Mcp from './screens/Mcp.jsx'
import Keys from './screens/Keys.jsx'
import Hkd from './screens/Hkd.jsx'
<<<<<<< HEAD
import Plane from './screens/Plane.jsx'
import Provision from './screens/Provision.jsx'
=======
>>>>>>> 3060a22097979cd30fbdb7279e18e4fd3afbe603

const MONITOR = { overview: Overview, agents: AgentsScreen, memory: MemoryScreen, activity: ActivityScreen }

function routeScreen(tab, id, sub) {
  if (tab === 'agent') return id === 'new' ? AgentCreate : !id ? AgentList : sub === 'edit' ? AgentEditor : AgentDetail
<<<<<<< HEAD
  return { assistants: AssistantList, assistant: AssistantDetail, onboard: Onboard, upgrade: Upgrade, playground: Playground, mcp: Mcp, keys: Keys, plane: Plane, provision: Provision, hkd: Hkd }[tab]
=======
  return { assistants: AssistantList, assistant: AssistantDetail, onboard: Onboard, upgrade: Upgrade, playground: Playground, mcp: Mcp, keys: Keys, hkd: Hkd }[tab]
>>>>>>> 3060a22097979cd30fbdb7279e18e4fd3afbe603
}

function Layout() {
  const { tab, id, sub, signedIn } = useApp()
  const searchRef = useRef(null)

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (!signedIn) return <><Login /><Toast /></>
  const isMonitor = MONITOR_ROUTES.includes(tab)
  const Screen = isMonitor ? MONITOR[tab] : routeScreen(tab, id, sub)
  return (
    <>
      <a href="#main" className="theme-dark fixed -top-20 left-4 z-[100] rounded-control bg-ground px-4 py-2 text-ink focus:top-3">Đến nội dung chính</a>
      <div className="mx-auto min-h-dvh max-w-[1520px]">
        <Topbar searchRef={searchRef} />
        <main id="main" tabIndex={-1} className="flex flex-col gap-6 px-4 pt-6 pb-12 outline-none md:px-6 lg:px-8">
          {isMonitor ? <MonitorLayout><Screen /></MonitorLayout> : (
            <div key={`${tab}:${id}:${tab === 'agent' && sub === 'edit' ? 'edit' : ''}`} className="motion-enter flex flex-col gap-6"><Screen /></div>
          )}
        </main>
      </div>
      <Panel />
      <Notifications />
      <Toast />
    </>
  )
}

export default function App() {
  return <AppProvider><Layout /></AppProvider>
}
