import { useEffect, useRef } from 'react'
import { Button, Checkbox, Select, Table } from '@mantine/core'
import { AGENTS, D, LEGACY, MAX_CONC, UNIT_ORDER, agentOptions, byId, byName, filterAssistants, mask, unitLabel, unitOptions } from '../model.js'
import { setParam } from '../router.js'
import { AgentCell, Empty, FilterSelect, Head, Note, SearchField, StatusTag, StepNo, Who, rowToggle, useApp, useSelection } from '../ui.jsx'

// seeded: chuỗi ?ids= đã xử lý (các trợ lý đang ghim, mới nhất trước). lastTarget: phiên bản đích lần trước.
let seeded = ''
let lastTarget = ''
const TARGET_KEYS = ['tt', 'ta', 'to']

export default function Upgrade({ q }) {
  const { act } = useApp()
  const { set: sel, toggle: toggleSel, clear: clearSel } = useSelection('upgrade')
  const seed = q.get('ids') || ''
  // Mở từ chi tiết trợ lý (?ids=X): cộng dồn chứ không thay lựa chọn. X được chọn thêm và xếp lên đầu chồng ghim,
  // các trợ lý ghim trước đó (còn được chọn) đứng sau; phiên bản đích đã chọn lần trước được giữ lại.
  useEffect(() => {
    if (!seed || seed === seeded) return
    const add = seed.split(',').filter(x => byId.has(x))
    const prev = seeded ? seeded.split(',').filter(x => sel.has(x)) : []
    const stack = [...new Set([...add, ...prev])].join(',')
    toggleSel(add, true)
    seeded = stack
    if (lastTarget && !TARGET_KEYS.some(k => q.get(k))) new URLSearchParams(lastTarget).forEach((v, k) => setParam(k, v))
    if (stack !== seed) setParam('ids', stack)
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  // nhớ phiên bản đích khi màn ổn định (không ghi lúc vừa mở từ link, vì link chưa mang tham số đích)
  if (!seed || seed === seeded) lastTarget = TARGET_KEYS.filter(k => q.get(k)).map(k => `${k}=${encodeURIComponent(q.get(k))}`).join('&')

  // Trợ lý mang sang từ link đứng đầu bảng (thứ tự chồng ghim), kể cả khi đổi tab rồi quay lại. Chỉ khi bỏ chọn
  // trợ lý đó (ô chọn, nút × hoặc Bỏ chọn) nó mới về chỗ cũ: gỡ khỏi ?ids=, cập nhật seeded cùng lúc để không gieo lại.
  // Chọn thêm trợ lý khác trong bảng không làm dòng nào nhảy chỗ.
  const pinList = seed ? seed.split(',').filter(x => seed !== seeded || sel.has(x)) : []
  const pinned = new Set(pinList)
  const pinRank = id => (pinned.has(id) ? pinList.indexOf(id) : Infinity)
  const unpin = ids => {
    const rest = [...pinned].filter(x => !ids.includes(x))
    if (rest.length !== pinned.size) { seeded = rest.join(','); setParam('ids', seeded) }
  }
  const toggle = (ids, on) => {
    const off = ids.filter(id => !(on ?? !sel.has(id)))
    toggleSel(ids, on)
    if (off.length) unpin(off)
  }
  const clear = () => { clearSel(); unpin([...pinned]) }
  const cand = filterAssistants(q).filter(a => !a.noAgent).sort((x, y) => ((pinRank(x.id) - pinRank(y.id)) || 0) || byName(x, y))
  const chosen = [...sel].map(x => byId.get(x)).filter(Boolean)
  let target = q.get('to') || ''
  const targets = []
  for (const g of AGENTS) for (const v of g.versions.keys()) targets.push([`${g.id}|${v}`, g.name, v, [...g.units].map(unitLabel).join(', ')])
  const legacyT = LEGACY.filter(g => g.img).map(g => [`img|${g.img}`, 'Bản cũ', mask(g.img), ''])
  // chọn đích theo Tenant → Agent → Phiên bản; mở từ link có sẵn ?to= thì suy ngược ra Tenant, Agent
  const agentById = new Map(AGENTS.map(g => [g.id, g]))
  const toAgent = target.startsWith('img|') ? 'legacy' : target.split('|')[0]
  const ta = q.get('ta') || toAgent || ''
  const tt = q.get('tt') || (agentById.get(ta) ? [...agentById.get(ta).units][0] : ta === 'legacy' ? (LEGACY.find(g => g.img === target.slice(4))?.list[0]?.unit || '') : '')
  const legT = LEGACY.filter(g => g.img && (!tt || g.list.some(a => a.unit === tt)))
  const tenants = UNIT_ORDER.filter(u => AGENTS.some(g => g.units.has(u)) || LEGACY.some(g => g.img && g.list.some(a => a.unit === u)))
  const agOpts = tt ? [...AGENTS.filter(g => g.units.has(tt)).map(g => ({ value: g.id, label: g.name })), ...(legT.length ? [{ value: 'legacy', label: 'Bản cũ (chưa theo Agent)' }] : [])] : []
  const verOpts = agentById.get(ta) ? [...agentById.get(ta).versions.keys()].map(v => ({ value: `${ta}|${v}`, label: v }))
    : ta === 'legacy' ? legT.map(g => ({ value: `img|${g.img}`, label: mask(g.img) })) : []
  if (!target && verOpts.length === 1) target = verOpts[0].value // chỉ một phiên bản thì chọn sẵn
  const tgt = [...targets, ...legacyT].find(t => t[0] === target)
  const fromCount = new Map()
  chosen.forEach(a => { const k = a.agent_id ? `${a.agent_name || a.agent_id} ${a.agent_version || ''}` : 'Bản cũ'; fromCount.set(k, (fromCount.get(k) || 0) + 1) })
  const units = new Set(chosen.map(a => a.unit))
  const only = q.get('only') === '1'
  const shown = only ? cand.filter(a => sel.has(a.id)) : cand
  const allShown = shown.length > 0 && shown.every(a => sel.has(a.id))
  const ready = sel.size && tgt
  const run = chosen.slice(0, MAX_CONC), wait = chosen.slice(MAX_CONC)
  const hint = !tgt && !sel.size ? 'Chọn phiên bản đích và trợ lý' : !tgt ? 'Chọn phiên bản đích ở bước 1' : 'Chọn trợ lý ở bước 2'
  const go = () => act(`POST /openclaw/upgrade (max_concurrency=${MAX_CONC}): ${sel.size} trợ lý sang ${tgt ? tgt[1] + ' ' + tgt[2] : '?'}`)
  // mobile: cuộn tới bước 3 (trừ thanh trên) và đưa focus vào tiêu đề để trình đọc màn hình đọc tiếp từ đó
  const review = useRef(null)
  const toReview = () => {
    const el = review.current, bar = document.querySelector('.top')
    if (!el) return
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (bar?.offsetHeight || 0) - 12)
    el.focus({ preventScroll: true })
  }
  const pick = a => (
    <li key={a.id}>
      <button type="button" onClick={() => toggle([a.id], false)} title={`Bỏ chọn ${a.display_name}`} aria-label={`Bỏ chọn ${a.display_name}, ${a.id}`}>
        <span className="two"><b>{a.display_name}</b><span>{a.id}</span></span><span className="x" aria-hidden="true" />
      </button>
    </li>
  )

  return (
    <>
      <Head title="Upgrade" navTitle />
      <div className="upgrid">
        <div className="stack">
          <section className="card step">
            <div className="ch"><h2><StepNo n={1} />Chọn phiên bản đích</h2></div>
            <div className="cb">
              {D.errors.openclaw_agents && <Note>Chưa kết nối được Harbor. Chỉ hiện phiên bản đang có trợ lý chạy.</Note>}
              <div className="cascade">
                <Select label="Tenant" placeholder="Chọn tenant" data={tenants.map(u => ({ value: u, label: unitLabel(u) }))} value={tt || null}
                  onChange={v => setParam('tt', v || '', ['ta', 'to'])} />
                <Select label="Agent" placeholder={tt ? 'Chọn Agent' : 'Chọn tenant trước'} data={agOpts} value={ta || null} disabled={!tt}
                  onChange={v => setParam('ta', v || '', ['to'])} />
                <Select label="Phiên bản" placeholder={ta ? 'Chọn phiên bản' : 'Chọn Agent trước'} data={verOpts} value={target || null} disabled={!ta}
                  onChange={v => setParam('to', v || '')} />
              </div>
            </div>
          </section>

          <section className="card step">
            <div className="ch"><h2><StepNo n={2} />Chọn trợ lý</h2>
              {/* nút luôn có chỗ, chỉ mờ khi chưa chọn: bảng bên dưới không bị đẩy khi chọn/bỏ chọn */}
              <span className="chr"><span className="small muted" aria-live="polite">{sel.size} đã chọn</span>
                <Button size="xs" variant="default" disabled={allShown || !shown.length} onClick={() => toggle(shown.map(a => a.id), true)}
                  title="Chọn mọi trợ lý đang hiện theo bộ lọc">Chọn tất cả</Button>
                <Button size="xs" variant="default" disabled={!sel.size} onClick={clear}>Bỏ chọn</Button></span></div>
            <div className="filters" style={{ padding: '4px 20px 12px' }}>
              <SearchField param="q" label="Họ tên hoặc tài khoản" />
              <FilterSelect param="agent" value={q.get('agent') || ''} options={agentOptions()} label="Agent hiện tại" w={240} />
              <FilterSelect param="unit" value={q.get('unit') || ''} options={unitOptions()} label="Đơn vị" w={160} />
              <Checkbox className="fchk" label="Chỉ xem đã chọn" checked={only} onChange={e => setParam('only', e.currentTarget.checked ? '1' : '')} />
            </div>
            {shown.length ? (
              <Table.ScrollContainer minWidth={760} type="native" className="stackwrap">
                <Table className="t fx fx-up stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
                  <Table.Thead role="rowgroup">
                    <Table.Tr role="row">
                      <Table.Th w={52} role="columnheader"><span className="sr">Chọn</span></Table.Th>
                      <Table.Th role="columnheader">Trợ lý</Table.Th><Table.Th role="columnheader">Đang chạy</Table.Th><Table.Th role="columnheader">Đơn vị</Table.Th><Table.Th role="columnheader">Trạng thái</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody role="rowgroup">
                    {shown.map(a => {
                      const on = sel.has(a.id)
                      return (
                        <Table.Tr key={a.id} role="row" className={`rowpick${on ? ' sel' : ''}`} onClick={rowToggle(() => toggle([a.id]))}>
                          <Table.Td role="cell" className="c-pick"><Checkbox aria-label={`Chọn ${a.display_name}`} checked={on} onChange={e => toggle([a.id], e.currentTarget.checked)} /></Table.Td>
                          <Table.Td role="cell" className="c-who"><Who a={a} plain /></Table.Td>
                          <Table.Td role="cell" data-label="Đang chạy"><AgentCell a={a} plain /></Table.Td>
                          <Table.Td role="cell" className="muted" data-label="Đơn vị">{unitLabel(a.unit)}</Table.Td>
                          <Table.Td role="cell" className="c-st"><StatusTag a={a} withSince={false} /></Table.Td>
                        </Table.Tr>
                      )
                    })}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            ) : <Empty>{only ? 'Chưa chọn trợ lý nào' : 'Không có trợ lý nào khớp bộ lọc'}</Empty>}
          </section>
        </div>

        <aside className="card step upside">
          <div className="ch"><h2 ref={review} tabIndex={-1}><StepNo n={3} />Xem lại và Upgrade</h2></div>
          <div className="cb">
            <dl className="kv">
              <dt>Sang</dt><dd>{tgt ? <b>{tgt[1]} <span>{tgt[2]}</span></b> : <span className="faint">Chưa chọn</span>}</dd>
              <dt>Đang chạy</dt><dd>{!fromCount.size ? '—' : fromCount.size === 1 ? [...fromCount.keys()][0]
                : <span title={[...fromCount].map(([k, n]) => `${k}: ${n}`).join(', ')}>{fromCount.size} phiên bản khác nhau</span>}</dd>
              <dt>Chạy ngay</dt><dd>{sel.size ? `${run.length} trợ lý` : '—'}</dd>
              <dt>Chờ</dt><dd>{wait.length ? `${wait.length} trợ lý` : 'Không'}</dd>
            </dl>
            {run.length ? <><p className="plabel">Chạy ngay, tối đa {MAX_CONC}</p><ul className="picks">{run.map(pick)}</ul></>
              : <p className="faint small" style={{ margin: '12px 0 0' }}>Bấm vào trợ lý ở bước 2 để chọn</p>}
            {wait.length > 0 && <><p className="plabel">Chờ: xong trợ lý nào thì trợ lý kế tiếp chạy</p><ul className="picks wait">{wait.map(pick)}</ul></>}
            {units.size > 1 && <div style={{ marginTop: 12 }}><Note>Đang chọn trợ lý của nhiều đơn vị.</Note></div>}
          </div>
          <div className="upgo">
            <Button fullWidth disabled={!ready} onClick={go}>Upgrade {sel.size} trợ lý</Button>
            {!ready && <p className="faint small">{hint}</p>}
          </div>
        </aside>
      </div>

      {/* Mobile: bước 3 nằm cuối trang, sau danh sách dài. Thanh dính đáy giữ tóm tắt và nút Upgrade trong tầm tay;
          "Xem lại" cuộn tới bước 3 để xem danh sách chạy ngay/chờ. Desktop ẩn vì cột bước 3 đã dính bên phải. */}
      <aside className="upbar-wrap" aria-label="Upgrade">
        <div className="uptray upbar">
          <p className="ub-sum">{ready ? <><b>{sel.size} trợ lý</b> sang <b>{tgt[1]} {tgt[2]}</b>{wait.length ? <span className="ut-more">, {wait.length} chờ</span> : null}</> : <span className="ut-more">{hint}</span>}</p>
          <div className="ut-acts">
            <Button variant="ghost-navy" size="sm" onClick={toReview}>Xem lại</Button>
            <Button variant="onnavy" size="sm" disabled={!ready} onClick={go}>Upgrade {sel.size} trợ lý</Button>
          </div>
        </div>
      </aside>
    </>
  )
}
