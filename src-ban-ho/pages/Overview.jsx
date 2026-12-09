import { Button, SegmentedControl } from '@mantine/core'
import { A, DAY, NOW, RUNS, UNIT, WHY, actionLabel, ddmm, legacyCount, rateItem, ts, unitLabel } from '../model.js'
import { aLink, link } from '../router.js'
import { AsOf, Cmp, DayBars, GoIcon, Head, Insight, Tile } from '../ui.jsx'

export const legacyItem = () => {
  const n = legacyCount()
  return n ? { big: String(n), title: 'trợ lý đang chạy bản cũ, chưa theo Agent nào', sub: 'Sửa persona, MCP ở Agent không tới được các trợ lý này cho tới khi Upgrade', cta: ['Upgrade', link('upgrade', null, { agent: 'none' })] } : null
}

/** Trợ lý có Agent tắt mà đang chạy bản cũ: Upgrade sang Agent là việc nên làm trước. */
const legacyOffItem = () => {
  const offAll = A.filter(a => a.st === 'inactive'), offLeg = offAll.filter(a => !a.agent_id)
  if (!offLeg.length) return null
  const onAg = A.filter(a => a.agent_id), onLeg = A.filter(a => !a.agent_id && !a.noAgent), act1 = l => l.filter(a => a.st === 'active').length
  return { big: `${offLeg.length}/${offAll.length}`, title: 'trợ lý có Agent không hoạt động đang chạy bản cũ',
    sub: `Theo Agent: ${act1(onAg)}/${onAg.length} hoạt động, bản cũ: ${act1(onLeg)}/${onLeg.length}`,
    cta: [`Upgrade ${offLeg.length} trợ lý`, link('upgrade', null, { ids: offLeg.map(a => a.id).join(',') })] }
}

const Chev = () => <svg className="chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** Chưa chat được: chia theo thao tác vận hành gần nhất của từng trợ lý, mỗi nhóm có việc nên làm. */
function WhyCard() {
  const total = A.length, off = A.filter(a => !a.chatOk)
  if (!off.length) return <Tile cls="b-why" title="Chưa chat được"><div className="empty">Mọi trợ lý đều chat được.</div></Tile>
  const groups = Object.keys(WHY).map(k => [k, off.filter(a => a.why === k)]).filter(([, l]) => l.length).sort((x, y) => y[1].length - x[1].length)
  const ids = l => l.map(a => a.id).join(',')
  return (
    <Tile cls="b-why" title="Chưa chat được" aside={<GoIcon href={link('assistants')} label="Xem danh sách trợ lý" />}>
      <div className="bigrow"><b className="big bad">{off.length}<small>/{total}</small></b><span className="badge bad">{Math.round((off.length / total) * 100)}%</span></div>
      <div className="segbar">{groups.map(([k, l]) => <i key={k} className={WHY[k][1]} style={{ width: `${(l.length / off.length) * 100}%` }} title={`${WHY[k][0]}: ${l.length}`} />)}</div>
      <ul className="whyl">
        {groups.map(([k, l]) => {
          const acts = new Set(l.map(a => a.lastOps?.action).filter(Boolean)), one = acts.size === 1 ? actionLabel([...acts][0]) : ''
          const label = k === 'failed' && one ? `${one} lỗi, Agent vẫn tắt` : k === 'fixed' && one ? `Đã ${one}, Agent vẫn tắt` : WHY[k][0]
          const allLeg = l.every(a => !a.agent_id)
          const at = l.map(a => a.lastOps && ts(a.lastOps.started_at)).filter(Boolean).sort((x, y) => y - x)[0]
          const go = k === 'failed' && one === 'Upgrade' ? ['Upgrade lại', link('upgrade', null, { ids: ids(l) })]
            : k === 'fixed' && allLeg ? ['Upgrade sang Agent', link('upgrade', null, { ids: ids(l) })]
            : k === 'create' ? ['Xem', link('assistants', null, { st: 'onboard' })]
            : k === 'none' ? ['Onboard', '#/onboard']
            : l.length === 1 ? ['Mở trợ lý', aLink(l[0])] : ['Xem', link('assistants', null, { st: 'inactive' })]
          const units = [...new Set(l.map(a => unitLabel(a.unit)))].join(', ')
          const sub = `${units}${at ? `, gần nhất ${ddmm(at)}` : ''}${allLeg && k !== 'none' && k !== 'create' ? ', bản cũ' : ''}`
          return (
            <li key={k}>
              <details>
                <summary>
                  <span className={`sw2 ${WHY[k][1]}`} aria-hidden="true" />
                  <span className="wl"><b>{label}</b><span>{sub}</span></span>
                  <b className="wn">{l.length}</b>
                  <Button component="a" href={go[1]} size="xs" variant="default">{go[0]}</Button>
                  <Chev />
                </summary>
                {/* một cán bộ có thể có nhiều trợ lý (han, hkd, a4...): ghi kèm đơn vị và mã để không đọc nhầm là trùng */}
                <ul className="whol">
                  {l.map(a => (
                    <li key={a.id}><a href={aLink(a)}>
                      <b>{a.display_name}</b><span>{unitLabel(a.unit)}</span><span className="wid">{a.id}</span>
                      <span className="wa">{a.lastOps ? `${actionLabel(a.lastOps.action)} ${ddmm(a.lastOps.started_at)}${a.lastOps.result === 'failed' ? ', lỗi' : ''}` : ''}</span>
                    </a></li>
                  ))}
                </ul>
              </details>
            </li>
          )
        })}
      </ul>
    </Tile>
  )
}

export default function Overview({ q }) {
  const P = q.get('p') === '7' ? 7 : 30, win = P * DAY, rng = P === 7 ? '7d' : '30d'
  const cur = RUNS.filter(x => NOW - ts(x.started_at) < win)
  const prev = RUNS.filter(x => { const d = NOW - ts(x.started_at); return d >= win && d < 2 * win })
  const failed = l => l.filter(x => x.result === 'failed')
  const total = A.length, okN = A.filter(a => a.chatOk).length
  const pc = n => Math.round((n / total) * 100)
  const units = Object.keys(UNIT).map(u => { const l = A.filter(a => a.unit === u); return [u, l.filter(a => a.chatOk).length, l.length] }).filter(x => x[2]).sort((x, y) => y[2] - x[2])
  const fc = failed(cur).length, fp = failed(prev).length
  const label = `${P} ngày trước`

  return (
    <>
      <Head title="Tổng quan" navTitle acts={<>
        <AsOf />
        <SegmentedControl className="seg-dark" size="xs" radius="md" value={String(P)} aria-label="Khoảng thời gian"
          data={[{ value: '7', label: '7 ngày' }, { value: '30', label: '30 ngày' }]}
          onChange={v => { location.hash = v === '7' ? link('overview', null, { p: '7' }) : link('overview') }} />
      </>} />
      <div className="bento">
        <WhyCard />
        <Tile cls="b-chat" title="Chat được" go={['Xem', link('assistants', null, { st: 'chat' })]}>
          <div className="bigrow"><b className="big">{okN}<small>/{total}</small></b><span className="badge">{pc(okN)}%</span></div>
          <ul className="ubars">
            {units.map(([u, o, t]) => (
              <li key={u}><a href={link('assistants', null, { unit: u })}><span>{UNIT[u]}</span><b>{o}/{t}</b><span className="ubar"><i style={{ width: `${(o / t) * 100}%` }} /></span></a></li>
            ))}
          </ul>
        </Tile>
        <Tile cls="b-days" title="Thao tác mỗi ngày" go={['Hoạt động', link('activity', null, { range: rng })]}>
          {/* Tổng của chính biểu đồ bên dưới: đặt ở đầu thẻ thay cho hai thẻ riêng lặp lại cùng dữ liệu */}
          <dl className="dstats">
            <div><dt>Thao tác</dt><dd><b className="big">{cur.length}</b><Cmp n={cur.length} m={prev.length} label={label} /></dd></div>
            <div><dt><a href={link('activity', null, { result: 'failed', range: rng })}>Thất bại</a></dt>
              <dd><b className={`big${fc ? ' bad' : ''}`}>{fc}</b><Cmp n={fc} m={fp} lowerBetter label={label} /></dd></div>
          </dl>
          <DayBars key={P} list={RUNS} P={P} />
        </Tile>
        <Insight key={P} cls="" items={[legacyOffItem(), rateItem(cur, prev, label, link('activity', null, { result: 'failed', range: rng })), legacyItem()]} />
      </div>
    </>
  )
}
