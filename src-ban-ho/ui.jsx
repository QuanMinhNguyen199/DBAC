import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from 'react'
import { Button, Pagination, Popover, SegmentedControl, Select, TextInput, UnstyledButton } from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import {
  NOW, RESULT, STEP_DESC, actionLabel, byId, dayCounts, dd, ddmm, dmhm, dur, full, mask, pct, signed, size, ts, weekdayCounts,
} from './model.js'
import { aLink, backTo, link, navLink, setParam, useRoute, withParams } from './router.js'

/* ---------- trạng thái dùng chung: toast, trợ lý đã chọn ---------- */
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

/* Phiên đăng nhập mô phỏng (SSO Keycloak ở bản thật). Dùng chung khoá sessionStorage với bản chính,
   nên đổi bản bằng nút đổi bản không phải đăng nhập lại; F5 vẫn giữ phiên, đóng tab thì hết. */
const SIGNED_KEY = 'aoc-signed-in'
const readSigned = () => { try { return sessionStorage.getItem(SIGNED_KEY) === '1' } catch { return false } }

export function AppState({ children }) {
  const [signedIn, setSigned] = useState(readSigned)
  const [signedOut, setSignedOut] = useState(false) // vừa bấm Đăng xuất: màn đăng nhập báo lại cho rõ
  const signIn = useCallback(() => {
    try { sessionStorage.setItem(SIGNED_KEY, '1') } catch { /* chặn lưu: chỉ giữ trong lần mở này */ }
    setSignedOut(false); setSigned(true)
  }, [])
  // tập đã chọn theo từng màn (Upgrade, Plane): giữ khi đổi bộ lọc hoặc rời màn rồi quay lại
  const [sels, setSels] = useState({})
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const say = useCallback(body => {
    setToast({ body, leaving: false, key: Date.now() })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(t => t && { ...t, leaving: true }), 3500)
  }, [])
  /** Bản thiết kế không gọi API ghi: nút thao tác chỉ báo API mà bản thật sẽ gọi. */
  const act = useCallback(api => say(<>Bản thiết kế, chưa gọi API.<br />Bản thật sẽ chạy: <code>{api}</code></>), [say])
  const setSel = useCallback((name, fn) => setSels(all => ({ ...all, [name]: fn(new Set(all[name] || [])) })), [])
  // đăng xuất: bỏ phiên và các lựa chọn đang dở (máy dùng chung), giữ cài đặt cá nhân
  const signOut = useCallback(() => {
    try { sessionStorage.removeItem(SIGNED_KEY) } catch { /* bỏ qua */ }
    setSels({}); setToast(null); setSignedOut(true); setSigned(false)
  }, [])
  return (
    <Ctx.Provider value={{ sels, setSel, say, act, signedIn, signedOut, signIn, signOut }}>
      {children}
      <div className="toast-zone" role="status" aria-live="polite">
        {toast && (
          <div key={toast.key} className={`toast ${toast.leaving ? 'motion-toast-out' : 'motion-toast'}`}
            onAnimationEnd={() => toast.leaving && setToast(null)}>{toast.body}</div>
        )}
      </div>
    </Ctx.Provider>
  )
}

const EMPTY = new Set()
/** Tập đã chọn của một màn: [set, bật/tắt nhiều id, thay cả tập, bỏ chọn hết]. */
export function useSelection(name) {
  const { sels, setSel } = useApp()
  const set = sels[name] || EMPTY
  return {
    set,
    toggle: (ids, on) => setSel(name, n => { ids.forEach(id => ((on ?? !n.has(id)) ? n.add(id) : n.delete(id))); return n }),
    replace: ids => setSel(name, () => new Set(ids)),
    clear: () => setSel(name, () => new Set()),
  }
}

/* ---------- danh sách chờ Upgrade ---------- */
/** Thanh dính đáy ở tab Trợ lý: chứa các trợ lý đã thêm từ màn chi tiết để không phải sang Upgrade sau mỗi người.
    Dùng chung tập chọn 'upgrade' với màn Upgrade, nên chọn/bỏ ở đâu cũng khớp. Mới thêm đứng trước. */
export function UpTray() {
  const { set, toggle, clear } = useSelection('upgrade')
  const [open, setOpen] = useState(false)
  const btn = useRef(null), ul = useRef(null)
  const list = [...set].reverse().map(id => byId.get(id)).filter(Boolean)
  useEffect(() => { if (!list.length) setOpen(false) }, [list.length])
  if (!list.length) return null
  // bỏ một người: nút vừa bấm biến mất, nên chuyển focus sang nút bỏ của dòng kế tiếp (hết thì về nút tóm tắt)
  const drop = i => {
    toggle([list[i].id], false)
    requestAnimationFrame(() => { const b = ul.current?.querySelectorAll('button'); const t = b?.[Math.min(i, b.length - 1)]; (t || btn.current)?.focus() })
  }
  // tóm tắt một dòng, người vừa thêm đứng đầu; danh sách đủ (và nút bỏ từng người) nằm trong hộp mở lên trên
  const names = list.slice(0, 2).map(a => a.display_name).join(', ')
  const more = list.length - 2
  return (
    <aside className="uptray-wrap" aria-label="Danh sách chờ Upgrade">
      <div className="uptray">
        <span className="ut-label" id="ut-label">Chờ Upgrade</span>
        <Popover opened={open} onChange={setOpen} position="top-start" offset={12} width={360} radius="lg" shadow="lg" trapFocus
          onClose={() => btn.current?.focus()}>
          <Popover.Target>
            <UnstyledButton ref={btn} className="ut-sum" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(o => !o)}
              aria-label={`Xem danh sách chờ Upgrade: ${names}${more > 0 ? ` và ${more} trợ lý khác` : ''}`}>
              <span className="ut-names">{names}</span>
              {more > 0 && <span className="ut-more">và {more} trợ lý khác</span>}
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={open ? 'M4.5 6.5 8 10l3.5-3.5' : 'M4.5 9.5 8 6l3.5 3.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </UnstyledButton>
          </Popover.Target>
          <Popover.Dropdown className="ut-pop" role="dialog" aria-labelledby="ut-label">
            <ul className="ut-list" ref={ul}>
              {list.map((a, i) => (
                <li key={a.id}>
                  <a href={aLink(a)} onClick={() => setOpen(false)}><b>{a.display_name}</b><span>{a.id}</span></a>
                  <button type="button" onClick={() => drop(i)} aria-label={`Bỏ ${a.display_name}, ${a.id} khỏi danh sách Upgrade`} title="Bỏ khỏi danh sách"><span className="x" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          </Popover.Dropdown>
        </Popover>
        <div className="ut-acts">
          <Button variant="ghost-navy" size="sm" onClick={clear}>Bỏ hết</Button>
          <Button variant="onnavy" size="sm" component="a" href={link('upgrade', null, { ids: list.map(a => a.id).join(',') })}>Sang Upgrade</Button>
        </div>
        <span className="sr" aria-live="polite">{list.length} trợ lý chờ Upgrade</span>
      </div>
    </aside>
  )
}

/* ---------- khung trang ---------- */
export const AsOf = () => <span className="asof">Số liệu lúc {full(NOW)}</span>

/** Nút quay về danh sách ở màn chi tiết: về đúng bộ lọc, trang và vị trí cuộn lúc rời danh sách.
    Vẫn là link (href) nên mở tab mới hay Ctrl+click vẫn được. */
export function BackLink({ route, children }) {
  return (
    <a className="back" href={navLink(route)}
      onClick={e => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); backTo(route) }}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {children}
    </a>
  )
}

/** navTitle: tiêu đề trùng tên tab đang sáng trên menu, nên chỉ giữ h1 cho trình đọc màn hình, không hiện lại lần nữa. */
export function Head({ title, sub, acts, crumb, back, navTitle }) {
  return (
    <div className={`head${navTitle ? ' notitle' : ''}`}>
      <div>
        {back && <div className="crumb">{back}</div>}
        {crumb && <div className="crumb">{crumb}</div>}
        <h1 className={navTitle ? 'sr' : undefined}>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {acts && <div className="acts">{acts}</div>}
    </div>
  )
}

export const Tiles = ({ children }) => <div className="bento tiles">{children}</div>

/* Link đầu thẻ chỉ là icon; chữ nằm ở aria-label và title (rê chuột là thấy). */
const GO_PATH = { go: 'M5.5 10.5 10.5 5.5M6.5 5.5h4v4', more: 'M4.5 6.5 8 10l3.5-3.5', less: 'M4.5 9.5 8 6l3.5 3.5' }
export const GoGlyph = ({ kind = 'go' }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={GO_PATH[kind]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
/** Link dạng icon tròn đứng riêng (đầu mục, không nằm trong thẻ bấm được). */
export const GoIcon = ({ href, label, kind = 'go' }) => <a className="go ic" href={href} aria-label={label} title={label}><GoGlyph kind={kind} /></a>
const goLabel = (go, title) => (go[0] === 'Xem' && typeof title === 'string' ? `Xem ${title.toLowerCase()}` : go[0])

/** Thẻ số liệu. Có đích đến (go) thì cả thẻ bấm được: link nằm ở tiêu đề, vùng bấm phủ cả thẻ;
    link và nút khác trong thẻ (chú giải, thanh) vẫn bấm riêng được. Góc phải là icon mũi tên thay cho chữ. */
export function Tile({ title, go, aside, children, cls = 's3' }) {
  const label = go && goLabel(go, title)
  return (
    <section className={`bx ${cls}${go ? ' linked' : ''}`}>
      <div className="bh">
        <h2>{go ? <a className="card-link" href={go[1]} aria-label={label} title={label}>{title}</a> : title}</h2>
        {go ? <span className="go ic" aria-hidden="true"><GoGlyph /></span> : aside}
      </div>
      {children}
    </section>
  )
}

/** Tờ giấy trắng: tiêu đề (ch) và thân (cb). */
export function Card({ title, aside, children, cls = '' }) {
  return (
    <section className={`card ${cls}`}>
      {title && <div className="ch"><h2>{title}</h2>{aside}</div>}
      <div className="cb">{children}</div>
    </section>
  )
}

export function Sec({ title, aside, children, cls = '' }) {
  return (
    <div className={`sec ${cls}`}>
      <div className="ch"><h2>{title}</h2>{aside}</div>
      <div className="cb">{children}</div>
    </div>
  )
}

export const StepNo = ({ n }) => <span className="no">{n}</span>
export const Note = ({ kind = '', children }) => <div className={`note ${kind}`} role="note"><div>{children}</div></div>

export const BigNum = ({ n, of, note, cls = '' }) => (
  <div className="bigrow">
    <b className={`big ${cls}`}>{n}{of != null && <small>/{of}</small>}</b>
    {note && <span className="small muted">{note}</span>}
  </div>
)

export const Kpi2 = ({ big, cmp, viz }) => <div className="k2"><div className="k2top">{big}{cmp}</div>{viz}</div>

export function Cmp({ n, m, lowerBetter, label }) {
  const d = n - m, good = lowerBetter ? d < 0 : d > 0
  return <span className="cmp"><span>so với {label}</span><b className={d === 0 ? '' : good ? 'up' : 'down'}>{signed(d)}</b></span>
}

/* ---------- nhãn và ô dữ liệu ---------- */
export const Tag = ({ kind, children }) => <span className={`tag ${kind}`}>{children}</span>

export function StatusTag({ a, withSince = true }) {
  if (a.st === 'none') return <Tag kind="none">Chưa có Agent</Tag>
  if (a.st === 'unknown') return <Tag kind="none">Chưa có số liệu</Tag>
  if (a.st === 'starting') return <Tag kind="start">Đang khởi động</Tag>
  const since = a.since ? dur(NOW - ts(a.since)) : a.st === 'inactive' ? 'hơn 7 ngày' : ''
  const tip = a.st === 'active' ? (a.since ? `Chạy được ${since}` : '') : (a.since ? `Ngừng từ ${dmhm(a.since)}` : 'Không thấy Agent chạy trong 7 ngày')
  return (
    <span className="nowrap" title={tip}>
      {a.st === 'active' ? <Tag kind="ok">Hoạt động</Tag> : <Tag kind="bad">Không hoạt động</Tag>}
      {withSince && since && <span className="since">{since}</span>}
    </span>
  )
}

export function MemCell({ a }) {
  if (a.st === 'none' || a.memory.used_pct == null) return <span className="faint">—</span>
  const m = a.memory
  return (
    <span className="mem" title={m.used_bytes != null ? `Đã dùng ${size(m.used_bytes)} / ${size(m.capacity_bytes)}` : undefined}>
      <span className={`bar ${a.memLvl || ''}`}><i style={{ width: `${Math.min(100, m.used_pct)}%` }} /></span>
      <b className={a.memLvl ? `tag ${a.memLvl}` : undefined}>{pct(m.used_pct)}</b>
    </span>
  )
}

export function AgentCell({ a, plain }) {
  if (a.noAgent) return <span className="faint">—</span>
  if (!a.agent_id) return <span className="muted" title={a.img ? mask(a.img) : 'Bản trước khi đóng gói theo Agent'}>Bản cũ</span>
  const body = <><b>{a.agent_name || a.agent_id}</b><span>{a.agent_version || ''}</span></>
  return plain ? <span className="two">{body}</span> : <a href={link('agent', a.agent_id)} className="two">{body}</a>
}

export const Who = ({ a, cls = '', plain }) => plain
  ? <span className={`who ${cls}`}><b>{a.display_name}</b><span>{a.id}</span></span>
  : <a className={`who ${cls}`} href={aLink(a)}><b>{a.display_name}</b><span>{a.id}</span></a>

export function WhoRun({ r }) {
  if (!r.staff_id) return <span className="faint">Không rõ trợ lý</span>
  const a = byId.get(r.staff_id)
  return a ? <Who a={a} /> : <span className="who"><b>{r.display_name || r.staff_id}</b><span>{r.staff_id}</span></span>
}

export const ResultTag = ({ r }) => { const [k, l] = RESULT[r] || ['none', r]; return <Tag kind={k}>{l}</Tag> }

export function Mini({ a }) {
  const tip = a.chain.map(c => `${c.label} (${STEP_DESC[c.k].toLowerCase()}): ${c.s === 'ok' ? 'xong' : c.s === 'bad' ? 'lỗi' : 'chưa rõ'}`).join('\n')
  return (
    <span className="mini-wrap" title={tip}>
      <span className="mini" aria-hidden="true">{a.chain.map(c => <i key={c.k} className={c.s === 'ok' ? 'ok' : c.s === 'bad' ? 'bad' : ''} />)}</span>
      <span className={`small nowrap ${a.chatOk ? '' : 'muted'}`}>{a.chatOk ? 'Chat được' : `Dừng ở ${a.broken.label}`}</span>
    </span>
  )
}

const ICON = {
  ok: <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  bad: <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 3 8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  unk: <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="1.6" fill="currentColor" /></svg>,
}
export function Chain({ a }) {
  const sub = c => {
    if (c.k === 'agent') {
      if (a.st === 'active') return a.since ? `hoạt động ${dur(NOW - ts(a.since))}` : 'hoạt động'
      if (a.st === 'inactive') return a.since ? `tắt từ ${dmhm(a.since)}, bot không trả lời` : 'tắt hơn 7 ngày, bot không trả lời'
      if (a.st === 'none') return 'chưa có Agent'
      if (a.st === 'starting') return 'đang khởi động'
      return 'chưa có số liệu'
    }
    if (c.fixed) return `lỗi ${ddmm(c.at)}, chạy lại được ${ddmm(c.fixed)}`
    if (c.s === 'ok') return `xong ${ddmm(c.at)}`
    if (c.s === 'bad') return `lỗi ${ddmm(c.at)}`
    return 'chưa có dữ liệu'
  }
  return (
    <div className="chain" role="list">
      {a.chain.map(c => (
        <div key={c.k} className={`k ${c.s}`} role="listitem" title={c.error || undefined}>
          <span className="dot">{ICON[c.s]}</span><span className="lbl">{c.label}</span>
          <span className="desc">{STEP_DESC[c.k]}</span><span className="sub">{sub(c)}</span>
        </div>
      ))}
    </div>
  )
}

/* ---------- biểu đồ nhỏ ---------- */
export function Segbar({ parts, total }) {
  const t = total || parts.reduce((x, p) => x + p[1], 0) || 1, shown = parts.filter(p => p[1])
  return (
    <>
      <div className="segbar">{shown.map(([l, n, k]) => <i key={l} className={k} style={{ width: `${(n / t) * 100}%` }} title={`${l}: ${n}`} />)}</div>
      <ul className="legend">{shown.map(([l, n, k, h]) => <li key={l}><a href={h}><span className={`sw2 ${k}`} /><span>{l}</span><b>{n}</b></a></li>)}</ul>
    </>
  )
}

export function Hbars({ rows, unit = '' }) {
  const mx = Math.max(1, ...rows.map(r => r[1]))
  return (
    <ul className="hbars">
      {rows.map(([l, n, h, k]) => <li key={l}><a href={h}><span className="hl">{l}</span><b>{n}{unit}</b><span className={`hb ${k || ''}`}><i style={{ width: `${(n / mx) * 100}%` }} /></span></a></li>)}
    </ul>
  )
}

/** Chấm theo thứ trong tuần: mỗi chấm một nhóm thao tác, ngày cao nhất tô đậm. */
/** Số lượng theo thứ trong tuần: mỗi thứ một cột có số đếm, thứ cao nhất tô đậm.
    Thứ tự DOM là tên thứ rồi số (trình đọc màn hình đọc "T2, 7"), CSS đưa số lên trên thanh. */
export function WkDots({ list, red }) {
  const { c, top, pk, order } = weekdayCounts(list)
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
  return (
    <figure className={`wk${red ? ' red' : ''}`}>
      <figcaption>Theo thứ trong tuần{top > 0 ? `, nhiều nhất ${WD[pk]}` : ''}</figcaption>
      <ol>
        {order.map(i => (
          <li key={i} className={i === pk && top ? 'pk' : ''}>
            <small>{WD[i]}</small><b>{c[i]}</b><i style={{ height: top ? `${(c[i] / top) * 100}%` : 0 }} />
          </li>
        ))}
      </ol>
    </figure>
  )
}

/** Cột theo ngày: xám là thành công, phần đỏ là thất bại, ngày cao nhất tô đậm. */
export function DayBars({ list, P, small }) {
  const { days, per, mx, peak } = dayCounts(list, P)
  return (
    <>
      <div className={`dchart ${small ? 'sm' : ''}`} style={{ '--n': P }}>
        {per.map(([d0, n, f]) => {
          const pk = n && d0 === peak[0]
          return (
            <span key={d0} className={`dcol${pk ? ' pk' : ''}`} title={`${dd(d0)}: ${n} thao tác${f ? `, ${f} thất bại` : ''}`}>
              {pk ? <span className="pill">{n}</span> : null}
              <i style={{ height: `${(n / mx) * 100}%` }}><s style={{ height: `${n ? (f / n) * 100 : 0}%` }} /></i>
            </span>
          )
        })}
      </div>
      <div className="dx"><span>{dd(days[0])}</span><span>{dd(days[Math.floor(P / 2)])}</span><span>{dd(days[P - 1])}</span></div>
    </>
  )
}

/* ---------- thẻ Nhận định: tính từ dữ liệu của màn, bấm vạch để đổi ---------- */
export function Insight({ items, cls = 's3' }) {
  const list = items.filter(Boolean)
  const [i, setI] = useState(0)
  const { act } = useApp()
  if (!list.length) return null
  const n = list.length, cur = Math.min(i, n - 1), it = list[cur]
  const go = d => setI((cur + d + n) % n)
  return (
    <section className={`bx b-ins ${cls}${it.cta ? ' linked' : ''}`}>
      {/* đầu thẻ: nhãn bên trái, nút trước/sau và vị trí "1/2" bên phải (thay các vạch mảnh khó thấy, khó bấm) */}
      <div className="ihead">
        <span className="ilabel">Nhận định</span>
        {n > 1 && (
          <div className="inav">
            <button type="button" aria-label="Nhận định trước" onClick={() => go(-1)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 4 6 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            <span className="ipos" aria-live="polite"><span className="sr">Nhận định </span>{cur + 1}/{n}</span>
            <button type="button" aria-label="Nhận định sau" onClick={() => go(1)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
          </div>
        )}
      </div>
      <div key={cur} className="ins-body motion-enter">
        <b className={`ibig${String(it.big).length > 5 ? ' txt' : ''}`}>{it.big}</b>
        <p className="ititle">{String(it.title).replace(/\.$/, '')}</p>
        {it.sub && <p className="isub">{it.sub}</p>}
        {it.cta ? <Button component="a" href={it.cta[1]} size="xs" variant="onnavy" className="ilink card-link">{it.cta[0]}</Button>
          : it.act ? <Button size="xs" variant="onnavy" className="ilink" onClick={() => act(it.act[1])}>{it.act[0]}</Button> : null}
      </div>
    </section>
  )
}

/* ---------- bộ lọc ---------- */
const ALL = '__all'
/** Nhóm lọc chọn một (Mantine SegmentedControl): nền navy trượt sang lựa chọn mới, chỉ chữ, không chấm màu, không số đếm.
    Chỉ báo đổi ngay; danh sách bên dưới vẽ lại trong transition nên không chặn khung hình.
    Mobile (<= 40em) thay bằng ô chọn thả xuống cùng giá trị, để không phải kéo ngang; CSS ẩn một trong hai nên desktop không đổi. */
export function FilterChips({ param, items, label = 'Lọc' }) {
  // đọc URL hiện tại (không qua giá trị trì hoãn của trang) để chỉ báo không nhảy ngược một nhịp
  const { q } = useRoute()
  const first = items[0][0] || ALL
  const [pending, start] = useTransition()
  const [optimistic, setOptimistic] = useState(null)
  const shown = pending && optimistic ? optimistic : (q.get(param) || first)
  const pick = v => { setOptimistic(v); start(() => setParam(param, v === first ? '' : v)) }
  return (
    <>
    <div className="seg-scroll">
      <SegmentedControl className="seg-filter" radius="xl" aria-label={label} value={shown} withItemsBorders={false}
        transitionDuration={220} transitionTimingFunction="cubic-bezier(.22, 1, .36, 1)"
        data={items.map(([v, l]) => ({ value: v || ALL, label: l }))}
        onChange={pick} />
    </div>
    <Select className="seg-select" aria-label={label} value={shown} allowDeselect={false} checkIconPosition="right"
      comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 150 } }}
      data={items.map(([v, l]) => ({ value: v || ALL, label: l }))} onChange={v => v && pick(v)} />
    </>
  )
}

export function SearchField({ param, label }) {
  const { q } = useRoute()
  const [v, setV] = useState(q.get(param) || '')
  useEffect(() => { setV(q.get(param) || '') }, [q, param])
  const push = useDebouncedCallback(x => setParam(param, x.trim()), 220)
  return (
    <TextInput className="f-search" type="search" placeholder={label} aria-label={label} value={v}
      onChange={e => { setV(e.currentTarget.value); push(e.currentTarget.value) }} />
  )
}

/** Ô lọc thả xuống. Desktop rộng theo w; mobile (<= 40em) rộng hết khung, đặt qua biến CSS để media query ghi đè được. */
export function FilterSelect({ param, value, options, label, w = 180 }) {
  return (
    <Select className="f-sel" style={{ "--fw": `${w}px` }} aria-label={label} value={value} data={options.map(([v, l]) => ({ value: v, label: l }))}
      onChange={v => setParam(param, v)} />
  )
}

/** Sắp xếp theo cột: bấm lần đầu theo chiều mặc định, lần sau đảo. */
export function SortTh({ cur, k, label, hint }) {
  const on = cur.replace('-', '') === k, desc = on && cur[0] !== '-'
  return (
    <th role="columnheader" aria-sort={on ? (desc ? 'descending' : 'ascending') : 'none'}>
      <UnstyledButton className={`sorth${on ? ' on' : ''}`} title={hint} onClick={() => setParam('sort', on && !cur.startsWith('-') ? '-' + k : k)}>
        {label}<span className={`sar${on && !desc ? ' up' : ''}`} aria-hidden="true" />
      </UnstyledButton>
    </th>
  )
}

export function Pager({ total, page, size, unit = '' }) {
  const pages = Math.ceil(total / size)
  if (pages <= 1) return null
  return (
    <div className="pager">
      <span>{(page - 1) * size + 1}–{Math.min(page * size, total)} trên {total}{unit && ` ${unit}`}</span>
      <Pagination total={pages} value={page} onChange={p => setParam('page', p === 1 ? '' : String(p))} siblings={1} />
    </div>
  )
}

export const Empty = ({ children }) => <div className="empty">{children}</div>

/** Dòng bảng bấm để chọn (Upgrade, Plane): bấm ở đâu trên dòng cũng bật/tắt; ô chọn vẫn dùng được bằng bàn phím. */
export const rowToggle = fn => e => {
  if (e.target.closest('a,button,input,label,[role="checkbox"]')) return
  if (String(getSelection?.() || '').trim()) return // đang bôi đen chữ thì không đổi lựa chọn
  fn()
}

/** Dòng bảng bấm được cả dòng: bỏ qua khi bấm vào link, nút, ô chọn bên trong. */
export const rowClick = href => e => {
  if (e.target.closest('a,button,input,label,[role="checkbox"]')) return
  location.hash = href
}

export { actionLabel, withParams }
