// Bubble chuyển giữa hai bản Dashboard: bản chính (gốc repo) và bản "bìa hồ sơ" (ban-ho-react/, React + Mantine).
// Bản HTML gốc của họ (public/ban-ho/) vẫn tính là "Bản của họ" để đối chiếu.
// Dùng chung cho cả hai bản, vẽ trong shadow DOM để CSS hai bên không ảnh hưởng nhau.
(() => {
  const script = document.currentScript
  const root = new URL('./', script ? script.src : location.href)
  const onTheirs = /\/ban-ho(-react)?\//.test(location.pathname)

  // Route có ở cả hai bản thì giữ; route chỉ một bên có thì về Tổng quan. Không mang id/bộ lọc vì dữ liệu hai bản khác nhau.
  const MINE = ['overview', 'assistants', 'activity', 'agent', 'onboard', 'upgrade', 'mcp', 'keys', 'plane']
  const THEIRS = ['overview', 'assistants', 'activity', 'agents', 'onboard', 'upgrade', 'mcp', 'keys', 'plane']
  const ALIAS = { assistant: 'assistants', agent: 'agents', agents: 'agent' }

  const routeNow = () => location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'overview'
  const target = toTheirs => {
    let r = routeNow()
    const list = toTheirs ? THEIRS : MINE
    if (!list.includes(r)) r = list.includes(ALIAS[r]) ? ALIAS[r] : 'overview'
    return new URL((toTheirs ? 'ban-ho-react/index.html' : '') + '#/' + r, root).href
  }

  const host = document.createElement('div')
  host.id = 'aoc-version-switch'
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `
    <style>
      :host { all: initial; position: fixed; left: 12px; bottom: 12px; z-index: 2147483000; font: 500 13px/1 'Be Vietnam Pro', system-ui, sans-serif; }
      button { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 1px solid #D5DEEA; border-radius: 999px;
               background: #FFFFFF; color: #1D4ED8; box-shadow: 0 6px 20px rgba(18, 38, 74, .16); cursor: pointer; transition: background-color 150ms ease; }
      button:hover, button[aria-expanded="true"] { background: #EDF3FC; }
      nav { position: absolute; left: 0; bottom: 48px; display: flex; gap: 2px; padding: 3px; border: 1px solid #D5DEEA; border-radius: 999px;
            background: #FFFFFF; box-shadow: 0 6px 20px rgba(18, 38, 74, .16); transform-origin: left bottom; animation: in 160ms ease-out; }
      nav[hidden] { display: none; }
      @keyframes in { from { opacity: 0; transform: translateY(4px); } }
      a { display: block; padding: 8px 14px; border-radius: 999px; color: #1F2937; text-decoration: none; white-space: nowrap;
          transition: background-color 150ms ease, color 150ms ease; }
      a:hover { background: #EDF3FC; }
      a[aria-current] { background: #1D4ED8; color: #FFFFFF; }
      a[aria-current]:hover { background: #1E40AF; }
      a:focus-visible, button:focus-visible { outline: 2px solid #1D4ED8; outline-offset: 2px; }
      @media (forced-colors: active) { a[aria-current] { border: 1px solid CanvasText; } }
      @media print { :host { display: none; } }
    </style>
    <button type="button" aria-expanded="false" aria-controls="versions" aria-label="Chuyển bản Dashboard" title="Chuyển bản Dashboard">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 7h12m0 0-3-3m3 3-3 3M16 13H4m0 0 3-3m-3 3 3 3"/>
      </svg>
    </button>
    <nav id="versions" aria-label="Chuyển bản Dashboard" hidden>
      <a data-side="mine">Bản prototype</a>
      <a data-side="theirs">Bản dev</a>
    </nav>`

  const toggle = shadow.querySelector('button')
  const nav = shadow.querySelector('nav')
  const setOpen = open => { nav.hidden = !open; toggle.setAttribute('aria-expanded', String(open)) }
  toggle.addEventListener('click', () => {
    const open = nav.hidden
    setOpen(open)
    if (open) shadow.querySelector('a:not([aria-current])').focus()
  })
  // Đóng khi bấm ra ngoài hoặc nhấn Escape (trả focus về nút).
  addEventListener('pointerdown', e => { if (!e.composedPath().includes(host)) setOpen(false) })
  host.addEventListener('keydown', e => { if (e.key === 'Escape' && !nav.hidden) { setOpen(false); toggle.focus() } })

  const links = shadow.querySelectorAll('a')
  const sync = () => links.forEach(a => {
    const theirs = a.dataset.side === 'theirs'
    a.href = target(theirs)
    if (theirs === onTheirs) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  sync()
  addEventListener('hashchange', sync)
  document.body.append(host)
})()
