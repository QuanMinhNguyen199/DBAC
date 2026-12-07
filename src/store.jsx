import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { TENANT } from './tenant.js'
import { SNAPSHOT_AT, baseBots, initialEvents, offBot } from './data.js'
import { AGENTS, BATCH_E7, HKD_SLOTS, hashOf, initialMemory } from './fixtures.js'
import { ROLES, isRunning, assistantName, accountSlug } from './lib.js'

/* ---------- Trạng thái mẫu (chế độ demo) ---------- */

export const SCENARIOS = {
  normal: 'Bình thường',
  mixed: 'Có trợ lý đã tắt',
  metrics: 'Prometheus lỗi',
  memory: 'Thiếu số liệu bộ nhớ',
  log: 'Nhật ký lỗi',
  sources: 'Harbor/Git/MCP lỗi',
  empty: 'Chưa có trợ lý',
  loading: 'Tải lần đầu',
}


function buildDataset(scenario, fleet) {
  const sources = { metrics: 'ok', memory: 'ok', log: 'ok', harbor: 'ok', git: 'ok', mcp: 'ok' }
  let bots = fleet
  if (scenario === 'empty') bots = []
  if (scenario === 'mixed') bots = [...fleet.map(b => b.name === 'Vũ Thị Nga' ? { ...b, status: 'unknown', memory: null } : b), offBot]
  if (scenario === 'metrics') {
    // DB còn danh sách và trạng thái đã tắt; trạng thái đo và bộ nhớ không xác định.
    sources.metrics = 'error'; sources.memory = 'error'
    bots = bots.map(b => ({ ...b, status: b.status === 'off' ? 'off' : 'unknown', memory: null }))
  }
  if (scenario === 'memory') { sources.memory = 'error'; bots = bots.map(b => ({ ...b, memory: null })) }
  if (scenario === 'log') sources.log = 'error'
  if (scenario === 'sources') { sources.harbor = 'error'; sources.git = 'error'; sources.mcp = 'error' }
  return { bots, sources, loading: scenario === 'loading' }
}

/* ---------- Route: #/<route>/<id>/<sub>?bộ lọc&panel=loại:id ---------- */

export const MONITOR_ROUTES = ['overview', 'agents', 'memory', 'activity']
export const ROUTES = [...MONITOR_ROUTES, 'agent', 'assistants', 'assistant', 'onboard', 'upgrade', 'playground', 'mcp', 'keys', 'hkd', 'design-system']
const FILTER_KEYS = ['q', 'status', 'agent', 'version', 'action', 'time', 'sort', 'page', 'mode']
const EMPTY_FILTERS = Object.fromEntries(FILTER_KEYS.map(k => [k, '']))

function parseHash(hash) {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [route, id = '', sub = ''] = path.split('/').map(decodeURIComponent)
  const params = new URLSearchParams(query)
  const view = { tab: ROUTES.includes(route) ? route : 'overview', id, sub, ...EMPTY_FILTERS }
  for (const k of FILTER_KEYS) view[k] = params.get(k) ?? ''
  const panel = params.get('panel')
  const [type, pid] = panel ? panel.split(':') : []
  return { view, panel: type && pid ? { type, id: pid } : null }
}

function toHash(view, panel) {
  const params = new URLSearchParams()
  for (const k of FILTER_KEYS) if (view[k]) params.set(k, view[k])
  if (panel) params.set('panel', `${panel.type}:${panel.id}`)
  const path = [view.tab, view.id, view.sub].filter(Boolean).map(encodeURIComponent).join('/')
  const query = params.toString()
  return `#/${path}${query ? `?${query}` : ''}`
}

/* ---------- Store ---------- */

export const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)
const clone = v => JSON.parse(JSON.stringify(v))

export function AppProvider({ children }) {
  const initial = useMemo(() => parseHash(location.hash), [])
  const [view, setView] = useState(initial.view)
  const [drawer, setDrawer] = useState(initial.panel ? [initial.panel] : null) // ngăn xếp nội dung trong panel
  const [scenario, setScenarioState] = useState('normal')
  const [role, setRole] = useState('admin')
  // Giao diện: 'light' | 'dark' | 'system'. Lưu trong trình duyệt; index.html đọc lại trước khi vẽ.
  const [theme, setThemeState] = useState(() => { try { return localStorage.getItem('aoc-theme') || 'light' } catch { return 'light' } })
  const setTheme = next => {
    setThemeState(next)
    try { localStorage.setItem('aoc-theme', next) } catch { /* trình duyệt chặn: chỉ đổi trong phiên */ }
  }
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme }
    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  // Một bảng màu cobalt tươi sáng (07/12/2026): dọn lựa chọn bảng màu cũ còn lưu trong trình duyệt.
  useEffect(() => { try { localStorage.removeItem('aoc-palette') } catch { /* trình duyệt chặn: bỏ qua */ } }, [])

  const [fleet, setFleet] = useState(baseBots)
  const [agents, setAgents] = useState(() => clone(AGENTS))
  const [events, setEvents] = useState(initialEvents)
  const [batches, setBatches] = useState({ e7: BATCH_E7 })
  const [sandboxes, setSandboxes] = useState({
    'tro-ly-van-ban-cong-viec': { status: 'ready', running: 'v7', target: null },
    'tro-ly-tax-a360': { status: 'off', running: 'v12', target: null },
    'tro-ly-hkd-luat': { status: 'off', running: 'v3', target: null },
  })
  const [chats, setChats] = useState({})
  const [memory, setMemory] = useState({}) // khởi tạo lười theo trợ lý
  const memoryRef = useRef(memory)
  memoryRef.current = memory
  const [slots, setSlots] = useState(HKD_SLOTS)
  const [selection, setSelection] = useState([]) // tập trợ lý chọn để Upgrade (T01 → T03), không đưa lên URL
  const [activitySeen, setActivitySeen] = useState(initialEvents.length)
  const [message, setMessage] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const historyMode = useRef('replace') // 'push' cho đổi trang và mở panel, còn lại thay thế mục hiện tại
  const panelPushed = useRef(false)
  const clock = useRef(46) // phút của thao tác mô phỏng tiếp theo, bắt đầu 09:46
  const seq = useRef(0)
  const messageTimer = useRef()
  const leaveGuard = useRef(null) // editor có thay đổi chưa lưu: hỏi trước khi rời trang
  const eventCount = useRef(events.length)
  eventCount.current = events.length

  const { bots, sources, loading } = useMemo(() => buildDataset(scenario, fleet), [scenario, fleet])

  /* URL ← state */
  useEffect(() => {
    const hash = toHash(view, drawer?.[drawer.length - 1])
    if (hash === location.hash) return
    history[historyMode.current === 'push' ? 'pushState' : 'replaceState'](null, '', hash)
    historyMode.current = 'replace'
  }, [view, drawer])

  /* state ← URL (Back/Forward, sửa URL tay) */
  useEffect(() => {
    const onPop = () => {
      const { view: next, panel } = parseHash(location.hash)
      setView(next)
      setDrawer(current => {
        if (!panel) { panelPushed.current = false; return null }
        const top = current?.[current.length - 1]
        return top && top.type === panel.type && top.id === panel.id ? current : [panel]
      })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const announce = useCallback(text => {
    setMessage(text)
    clearTimeout(messageTimer.current)
    messageTimer.current = setTimeout(() => setMessage(''), 5000)
  }, [])

  const nextTime = () => `09:${String(clock.current++).padStart(2, '0')}`
  const newId = prefix => `${prefix}${Date.now().toString(36)}${seq.current++}`
  const addEvent = event => setEvents(list => [{ day: 'today', time: nextTime(), simulated: true, bots: [], ...event }, ...list])

  const actions = useMemo(() => ({
    announce,
    setRole,
    setLeaveGuard: fn => { leaveGuard.current = fn },
    setScenario: s => { setScenarioState(s); setView(v => ({ ...v, page: '' })) },

    /** Đổi trang: thêm mục lịch sử. extra có thể gồm id, sub và bộ lọc. */
    changeTab: (tab, extra = {}) => {
      if (leaveGuard.current && !leaveGuard.current()) return
      historyMode.current = 'push'
      setView({ tab, id: '', sub: '', ...EMPTY_FILTERS, ...extra })
    },
    setFilter: (key, value) => setView(v => ({ ...v, [key]: value, page: key === 'page' ? value : '' })),
    setSub: sub => { historyMode.current = 'push'; setView(v => ({ ...v, sub, ...EMPTY_FILTERS })) },
    clearFilters: () => setView(v => ({ ...v, q: '', status: '', agent: '', action: '', time: '', page: '' })),

    /* Panel: mở mới thì thêm mục lịch sử để nút Back đóng được; điều hướng bên trong chỉ thay thế. */
    openPanel: (type, id) => {
      setDrawer(current => {
        if (current) return [...current, { type, id }]
        historyMode.current = 'push'
        panelPushed.current = true
        return [{ type, id }]
      })
    },
    /** Đi từ panel sang một trang: đóng panel và thay mục lịch sử của panel bằng trang mới. */
    goFromPanel: (tab, extra = {}) => {
      panelPushed.current = false
      historyMode.current = 'replace'
      setDrawer(null)
      setView({ tab, id: '', sub: '', ...EMPTY_FILTERS, ...extra })
    },
    panelBack: () => setDrawer(current => current && current.length > 1 ? current.slice(0, -1) : current),
    closePanel: () => {
      if (panelPushed.current) { panelPushed.current = false; history.back() } else setDrawer(null)
    },

    /* ---------- Giám sát ---------- */
    requestRepair: (bot, actor) => {
      const id = newId('e')
      addEvent({ id, action: 'Repair', target: assistantName(bot), actor, status: 'pending', detail: 'Đã nhận yêu cầu, đang khôi phục trợ lý', bots: [bot.key] })
      setDrawer(current => [...(current ?? []).filter(e => e.type !== 'confirm'), { type: 'event', id }])
      announce(`Đã nhận yêu cầu Repair cho ${assistantName(bot)}. Thao tác mô phỏng, không tác động hệ thống thật.`)
    },
    rerunEvent: (event, actor) => {
      const id = newId('e')
      setEvents(list => [
        { ...event, id, time: nextTime(), day: 'today', actor, status: 'pending', detail: 'Đang chạy lại toàn bộ thao tác', retryOf: event.id, retriedBy: undefined, error: undefined, endedAt: undefined, step: event.step === undefined ? undefined : 0, simulated: true },
        ...list.map(e => e.id === event.id ? { ...e, retriedBy: id } : e),
      ])
      setDrawer(current => [...(current ?? []), { type: 'event', id }])
      announce(`Đã nhận yêu cầu chạy lại ${event.action} cho ${event.target}. Lần lỗi trước vẫn được giữ trong nhật ký.`)
    },
    showNewEvents: () => setActivitySeen(eventCount.current),
    retrySource: () => setScenarioState('normal'),
    refresh: () => {
      setRefreshing(true)
      setTimeout(() => {
        setRefreshing(false)
        setScenarioState(s => s === 'loading' ? 'normal' : s)
        announce(`Đã làm mới. Dữ liệu mẫu vẫn là snapshot lúc ${SNAPSHOT_AT}.`)
      }, 700)
    },

    /* ---------- Agent: tạo, lưu và build (A02, A04, A05) ---------- */
    createAgent: ({ code, name, desc, source }, actor) => {
      setAgents(list => {
        const from = source && list.find(a => a.code === source)
        const branch = from ? clone(from.branch) : { persona: { 'AGENTS.md': '# Quy tắc làm việc\n', 'IDENTITY.md': '# Danh tính\n', 'SOUL.md': '# Tính cách\n', 'USER.md': '# Người dùng\n' }, model: { primary: 'gpt-4.1-mini', fallback: '' }, mcp: [], extra: {}, skills: [{ name: 'tim-kiem-van-ban', source: 'base' }] }
        branch.commit = hashOf(code + Date.now()).slice(0, 8)
        return [...list, { code, name, desc, updatedAt: `04/12 ${nextTime()}`, base: from?.base ?? 'openclaw-base:2.4', branch, versions: [], createdBy: actor, clonedFrom: from ? `${from.code} @ ${from.branch.commit}` : null }]
      })
      announce(`Đã tạo Agent ${name} (thư mục agents/${code}/ trên nhánh ${TENANT.agentBranch}). Chưa có phiên bản nào được build.`)
    },
    saveAndBuild: (code, branch, actor) => {
      const commit = hashOf(JSON.stringify(branch) + Date.now()).slice(0, 8)
      setAgents(list => list.map(a => a.code !== code ? a : {
        ...a, updatedAt: `04/12 ${nextTime()}`,
        branch: { ...clone(branch), commit },
        versions: [{ name: null, commit, mr: `!${100 + (seq.current += 1)}`, at: `04/12 ${nextTime()}`, by: actor, state: 'mr', base: a.base, mcp: [...branch.mcp], model: branch.model.primary }, ...a.versions],
      }))
      announce(`Đã tạo merge request vào nhánh ${TENANT.agentBranch}. Build chạy sau khi MR được merge; chưa áp lên trợ lý.`)
      return commit
    },
    /** Demo: chuyển pipeline sang bước tiếp theo theo phản hồi giả lập; tên phiên bản do “server” cấp khi có image. */
    advanceBuild: (code, commit, fail = false) => {
      setAgents(list => list.map(a => {
        if (a.code !== code) return a
        const named = a.versions.filter(v => v.name).map(v => Number(v.name.slice(1)))
        return {
          ...a, versions: a.versions.map(v => {
            if (v.commit !== commit) return v
            if (fail) return { ...v, state: 'failed', error: v.state === 'mr' ? `Merge request ${v.mr} bị đóng, không merge (mô phỏng).` : 'Pipeline lỗi ở bước kiểm tra cấu hình (mô phỏng).' }
            const next = { mr: 'queued', queued: 'running', running: 'built', built: 'ready' }[v.state] ?? v.state
            return next === 'ready' ? { ...v, state: 'ready', name: `v${Math.max(0, ...named) + 1}`, image: `harbor.geo/aoc/${code}:v${Math.max(0, ...named) + 1}`, digest: 'sha256:…mô phỏng' } : { ...v, state: next }
          }),
        }
      }))
    },
    updateBase: (code, actor) => {
      setAgents(list => list.map(a => a.code === code ? { ...a, base: 'openclaw-base:2.4' } : a))
      const agent = agents.find(a => a.code === code)
      if (agent) actions.saveAndBuild(code, agent.branch, actor)
    },

    /* ---------- Trợ lý: Onboard (T02), Upgrade theo lô (T03) ---------- */
    onboard: ({ person, agent, version }, actor) => {
      const id = newId('e'), key = newId('n')
      addEvent({ id, action: 'Onboard', target: assistantName(person), actor, status: 'pending', detail: `Đang khởi tạo trợ lý ${agent} ${version}`, step: 0, bots: [], onboard: { key, person, agent, version } })
      announce(`Đã nhận yêu cầu Onboard trợ lý ${assistantName(person)} cho tài khoản ${person.account}. Gửi thành công chỉ có nghĩa yêu cầu đã được nhận.`)
      return id
    },
    /** Demo: Onboard hoàn tất → thêm trợ lý ở trạng thái “Chưa có số liệu” cho tới lần đo kế tiếp. */
    completeOnboard: eventId => {
      setEvents(list => list.map(e => {
        if (e.id !== eventId || !e.onboard) return e
        const { key, person, agent, version } = e.onboard
        setFleet(f => [...f, { key, name: person.name, account: person.account, memory: null, status: 'unknown', capacityGib: 5, agent, version, initials: person.name.split(' ').slice(-2).map(w => w[0]).join(''), measuredAt: '—' }])
        return { ...e, status: 'success', step: undefined, endedAt: nextTime(), detail: 'Thao tác đã hoàn tất. Đang chờ số liệu đo mới của trợ lý.', bots: [key] }
      }))
    },
    upgradeBatch: ({ target, keys }, actor) => {
      const id = newId('e')
      setBatches(b => ({ ...b, [id]: { target, items: keys.map(bot => ({ bot, status: 'pending' })) } }))
      addEvent({ id, action: 'Upgrade', target: `${keys.length} trợ lý → ${target.agent} ${target.version}`, actor, status: 'pending', detail: `Đang chạy 0/${keys.length}`, bots: keys })
      announce(`Đã nhận yêu cầu Upgrade cho ${keys.length} trợ lý.`)
      return id
    },
    /** Demo: trả kết quả lô; nếu có từ hai trợ lý trở lên, trợ lý cuối lỗi để minh họa lô thành công một phần. */
    resolveBatch: eventId => {
      setBatches(b => {
        const batch = b[eventId]
        if (!batch) return b
        const items = batch.items.map((it, i) => ({ ...it, status: batch.items.length > 1 && i === batch.items.length - 1 ? 'failed' : 'success', error: batch.items.length > 1 && i === batch.items.length - 1 ? 'Chưa đạt Ready sau 10 phút (mô phỏng)' : undefined }))
        const ok = items.filter(i => i.status === 'success')
        setFleet(f => f.map(bot => ok.some(i => i.bot === bot.key) ? { ...bot, agent: batch.target.agent, version: batch.target.version } : bot))
        setEvents(list => list.map(e => e.id === eventId ? { ...e, status: ok.length === items.length ? 'success' : 'failed', endedAt: nextTime(), detail: ok.length === items.length ? `Đã hoàn tất cho ${items.length}/${items.length} trợ lý` : `Đã hoàn tất cho ${ok.length}/${items.length} trợ lý; ${items.length - ok.length} trợ lý gặp lỗi` } : e))
        return { ...b, [eventId]: { ...batch, items } }
      })
    },

    /* ---------- Playground (P01) ---------- */
    switchSandbox: (code, version) => setSandboxes(s => ({ ...s, [code]: { ...(s[code] ?? { running: null }), status: 'starting', target: version } })),
    /** Demo: workflow sandbox hoàn tất. */
    sandboxReady: code => setSandboxes(s => ({ ...s, [code]: { status: 'ready', running: s[code].target ?? s[code].running, target: null } })),
    stopSandbox: code => setSandboxes(s => ({ ...s, [code]: { ...s[code], status: 'off' } })),
    sendChat: (code, text) => {
      const reply = /lịch|họp/i.test(text)
        ? { role: 'bot', text: 'Tôi đã tra lịch tuần này: có 2 cuộc họp vào thứ Ba và thứ Năm. (Phản hồi minh họa)', tools: [['calendar.list_events', 'read']] }
        : { role: 'bot', text: 'Theo văn bản tra cứu được, thủ tục này cần tờ trình và bản sao quyết định. (Phản hồi minh họa)', tools: [['vbpl.search', 'read']] }
      setChats(c => ({ ...c, [code]: [...(c[code] ?? []), { role: 'user', text }, reply] }))
    },
    resetChat: code => { setChats(c => ({ ...c, [code]: [] })); announce('Đã xóa hội thoại sandbox của Agent này (mô phỏng).') },

    /* ---------- Trí nhớ (R01): hash chống ghi đè, bản lưu để khôi phục ---------- */
    ensureMemory: bot => setMemory(m => m[bot.key] ? m : { ...m, [bot.key]: initialMemory(bot) }),
    /** edits: { path: { content, baseHash } } → trả kết quả từng file; xung đột không ghi đè. */
    saveMemory: (botKey, edits) => {
      // Tính kết quả từ bản hiện tại (ref) để trả về đồng bộ; updater của setState chạy trễ nên không dùng được.
      const result = { saved: [], conflicts: [] }
      const files = { ...memoryRef.current[botKey] }
      for (const [path, { content, baseHash }] of Object.entries(edits)) {
        const server = files[path]
        if (server && server.hash !== baseHash) { result.conflicts.push(path); continue }
        files[path] = { ...server, content, hash: hashOf(content), at: `04/12 ${nextTime()}`, size: content.length, snapshots: [...(server?.snapshots ?? []), ...(server ? [{ at: server.at, content: server.content }] : [])] }
        result.saved.push(path)
      }
      memoryRef.current = { ...memoryRef.current, [botKey]: files }
      setMemory(memoryRef.current)
      return result
    },
    deleteMemoryFile: (botKey, path) => setMemory(m => {
      const files = { ...m[botKey] }
      const f = files[path]
      files[path] = { ...f, deleted: true, snapshots: [...(f.snapshots ?? []), { at: f.at, content: f.content }] }
      return { ...m, [botKey]: files }
    }),
    restoreMemory: (botKey, path, snapshot) => setMemory(m => {
      const files = { ...m[botKey] }
      const f = files[path]
      files[path] = { ...f, deleted: false, content: snapshot.content, hash: hashOf(snapshot.content), at: `04/12 ${nextTime()}`, snapshots: [...(f.snapshots ?? []), ...(f.deleted ? [] : [{ at: f.at, content: f.content }])] }
      return { ...m, [botKey]: files }
    }),
    /** Demo: bot vừa ghi file này → hash trên server đổi, lần lưu sau sẽ gặp 409. */
    simulateBotWrite: (botKey, path) => setMemory(m => {
      const f = m[botKey][path]
      const content = `${f.content}- (bot ghi lúc ${nextTime()}) Cán bộ hỏi thêm về hạn nộp báo cáo quý.\n`
      return { ...m, [botKey]: { ...m[botKey], [path]: { ...f, content, hash: hashOf(content), at: '04/12 vừa xong' } } }
    }),

    /* ---------- HKD (H01) ---------- */
    upgradePod: (pod, actor) => {
      addEvent({ id: newId('e'), action: 'Upgrade', target: `Pod ${pod.name}`, actor, status: 'pending', detail: `Đang Upgrade pod; ${pod.online} hộ đang online có thể bị gián đoạn` })
      announce(`Đã nhận yêu cầu Upgrade pod ${pod.name}.`)
    },
    removeHousehold: (slotKey, actor) => {
      const slot = slots.find(s => s.key === slotKey)
      setSlots(list => list.filter(s => s.key !== slotKey))
      addEvent({ id: newId('e'), action: 'Gỡ hộ', target: `${slot?.name} · ${slot?.pod}`, actor, status: 'pending', detail: 'Đã nhận yêu cầu gỡ hộ (mô phỏng)' })
      announce('Đã nhận yêu cầu gỡ hộ. Thao tác mô phỏng, không tác động hệ thống thật.')
    },
  }), [announce, agents, slots]) // eslint-disable-line react-hooks/exhaustive-deps

  // Khi đang đọc tab Hoạt động, thao tác mới không tự chèn vào danh sách (đặc tả D04).
  useEffect(() => { if (view.tab !== 'activity') setActivitySeen(events.length) }, [events.length, view.tab])

  const counts = useMemo(() => {
    const by = s => bots.filter(b => b.status === s).length
    const measured = bots.filter(b => b.memory !== null)
    return {
      total: bots.length, active: by('active'), inactive: by('inactive'), off: by('off'), unknown: by('unknown'),
      measured: measured.length, high: measured.filter(b => b.memory >= 80).length,
      failed: events.filter(e => e.status === 'failed').length, pending: events.filter(isRunning).length,
    }
  }, [bots, events])

  // Quyền theo §11: Agent/build chỉ admin; Onboard/Upgrade cho ops (prototype cho admin cùng quyền vận hành);
  // các quyền “chờ chốt” được giả định cho ops/admin và ghi rõ trong UI.
  const can = { act: role !== 'viewer', admin: role === 'admin', exportKeys: role === 'admin' }
  const value = {
    view, ...view, drawer, scenario, role, theme, setTheme, account: ROLES[role].account, can,
    bots, fleet, sources, loading, events, counts, activitySeen, message, refreshing,
    agents, batches, sandboxes, chats, memory, slots, selection, setSelection,
    snapshot: SNAPSHOT_AT,
    ...actions,
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

/* ---------- Bộ chọn dùng chung ---------- */

/** Thao tác đang chạy gần nhất của một trợ lý (để chặn bấm lặp và dẫn tới tiến trình). */
export const runningEventFor = (events, botKey) => events.find(e => isRunning(e) && e.bots.includes(botKey))
export const eventsFor = (events, botKey) => events.filter(e => e.bots.includes(botKey))
export const agentOf = (agents, code) => agents.find(a => a.code === code)
export const versionIn = (agent, name) => agent?.versions.find(v => v.name === name)
export const readyVersions = agent => (agent?.versions ?? []).filter(v => v.state === 'ready' && v.name)
export const latestReady = agent => readyVersions(agent)[0]
/** Trợ lý cán bộ dùng một Agent (và phiên bản). Sandbox và HKD pod không cộng vào đây. */
export const botsUsing = (bots, code, version) => bots.filter(b => b.agent === code && (!version || b.version === version))
