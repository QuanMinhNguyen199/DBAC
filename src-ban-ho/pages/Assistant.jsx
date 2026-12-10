import { Button, Table } from '@mantine/core'
import { DAY, NOW, RUNS, actionLabel, byId, dmhm, dur, inWindow, mask, pct, size, ts, unitLabel } from '../model.js'
import { link, listTop, unitLink } from '../router.js'
import { BackLink, BigNum, Chain, GoIcon, Cmp, DayBars, Empty, Head, Insight, Kpi2, Pager, ResultTag, Tag, Tile, Tiles, useApp, useSelection } from '../ui.jsx'

const PL = { not_synced: ['none', 'Chưa lấy key'], synced: ['warn', 'Có key, chưa vào trợ lý'], applied: ['ok', 'Đã gắn Plane'] }
const ST_WORD = { active: ['okc', 'Hoạt động'], inactive: ['bad', 'Không hoạt động'], none: ['', 'Chưa có'], starting: ['', 'Đang khởi động'], unknown: ['', 'Chưa rõ'] }

export default function Assistant({ id, q }) {
  const { act } = useApp()
  const { set: upSel, toggle: toggleQ } = useSelection('upgrade')
  const a = byId.get(id)
  if (!a) return <Head title="Không thấy trợ lý" sub={<>Không có tài khoản <b>{id}</b> trong danh sách.</>} acts={<Button component="a" href="#/assistants" variant="default">Về danh sách Trợ lý</Button>} />

  const b = a.broken
  const hint = a.chatOk ? '' : b.k === 'agent'
    ? (a.st === 'none' ? 'Chưa có Agent: Onboard để tạo' : a.st === 'inactive' ? 'Agent không hoạt động: bấm Repair' : 'Chờ Agent khởi động xong')
    : b.s === 'bad' ? `Lỗi khâu ${b.label}: Onboard lại cán bộ này` : `Chưa có dữ liệu khâu ${b.label}`
  const mine = RUNS.filter(r => r.staff_id === a.id)
  const last = (a.runs || [])[0] || mine[0]
  const all = q.get('all') === '1', hp = +q.get('page') || 1
  const shown = all ? mine.slice((hp - 1) * 20, hp * 20) : mine.slice(0, 6)
  const m30 = inWindow(mine, 0, 30 * DAY), p30 = inWindow(mine, 30 * DAY, 60 * DAY)
  const [stCls, stText] = ST_WORD[a.st]
  const m = a.memory
  const repair = `POST /openclaw/ops: repair ${a.id}`
  const nextItem = !a.chatOk
    ? { big: `Dừng ở ${b.label}`, title: hint, sub: b.error ? String(b.error).slice(0, 140) : '',
        ...(b.k === 'agent' && a.st === 'inactive' ? { act: ['Repair', repair] } : b.k === 'agent' && a.st === 'starting' ? {} : { cta: ['Onboard lại', '#/onboard'] }) }
    : !a.agent_id ? { big: 'Bản cũ', title: 'Đang chạy bản cũ, chưa theo Agent nào', sub: 'Upgrade để nhận persona, MCP sửa ở Agent', cta: ['Upgrade', link('upgrade', null, { ids: a.id })] }
    : { big: 'Chat được', title: '5 khâu đều xong', sub: last ? `Gần nhất: ${actionLabel(last.action)}, ${dmhm(last.started_at)}` : '' }

  const queued = upSel.has(a.id)
  const acts = a.noAgent ? <Button component="a" href="#/onboard" variant="onnavy">Onboard</Button> : (
    <>
      <Button variant="onnavy" title="Dựng lại Agent với phiên bản đang chạy" onClick={() => act(repair)}>Repair</Button>
      {/* thêm vào danh sách chờ (thanh dưới đáy) để chọn tiếp trợ lý khác rồi mới sang Upgrade; độ rộng cố định để các nút không xê dịch khi đổi chữ */}
      <Button variant="ghost-navy" className="upq" aria-pressed={queued} onClick={() => { if (queued) toggleQ([a.id], false); else { toggleQ([a.id], true); listTop('assistants') } }}
        title={queued ? 'Đang trong danh sách chờ Upgrade, bấm để bỏ ra' : 'Thêm vào danh sách chờ Upgrade rồi quay lại danh sách Trợ lý'}>
        {queued ? 'Bỏ khỏi Upgrade' : 'Thêm vào Upgrade'}</Button>
      <Button variant="ghost-danger" title="Agent được xoá và tạo lại, trợ lý tạm gián đoạn. Bộ nhớ dài hạn vẫn giữ nguyên." onClick={() => act(`POST /openclaw/ops: reset_openclaw ${a.id}`)}>Reset</Button>
    </>
  )

  return (
    <>
      <Head title={a.display_name} sub={<><span>{a.id}</span>, <a href={unitLink(a.unit)}>{unitLabel(a.unit)}</a></>} acts={acts}
        back={<BackLink route="assistants">Danh sách trợ lý</BackLink>} />
      <Tiles>
        <Tile title="Agent" go={a.agent_id ? ['Xem Agent', link('agent', a.agent_id)] : null}>
          <div className="bigrow"><b className={`big txt ${stCls}`}>{stText}</b></div>
          <p className="tsub">
            {a.since ? (a.st === 'active' ? `Chạy được ${dur(NOW - ts(a.since))}` : `Ngừng từ ${dmhm(a.since)}`) : a.st === 'inactive' ? 'Tắt hơn 7 ngày, bot không trả lời' : ''}
            {a.agent_id ? <><br />{a.agent_name || a.agent_id} <span>{a.agent_version || ''}</span></> : a.noAgent ? null : <><br />Bản cũ</>}
          </p>
        </Tile>
        <Tile title="Bộ nhớ dài hạn">
          <BigNum n={a.st === 'none' || m.used_pct == null ? '—' : pct(m.used_pct)} cls={a.memLvl || ''} />
          {m.used_pct != null && a.st !== 'none' && <>
            <span className={`bar big2 ${a.memLvl || ''}`}><i style={{ width: `${Math.min(100, m.used_pct)}%` }} /></span>
            <p className="tsub">{m.used_bytes != null ? `${size(m.used_bytes)} trên ${size(m.capacity_bytes)}` : ''}</p>
          </>}
        </Tile>
        <Tile title="Thao tác 30 ngày" go={['Xem', link('activity', null, { q: a.id, range: '30d' })]}>
          <Kpi2 big={<b className="big">{m30.length}</b>} cmp={<Cmp n={m30.length} m={p30.length} label="30 ngày trước" />} viz={<DayBars list={m30} P={30} small />} />
        </Tile>
        <Insight key={a.id} items={[nextItem, a.memLvl && { big: pct(m.used_pct), title: 'bộ nhớ dài hạn đã dùng', sub: 'Từ 80% cần dọn bớt hoặc tăng dung lượng' }]} />
      </Tiles>

      <section className="card">
        <div className="sec">
          <div className="ch"><h2>Sẵn sàng chat</h2>{/* Nhận định đã nói "Chat được" khi trợ lý có Agent và đủ 5 khâu, nên không nhắc lại ở đây */}{!(a.chatOk && a.agent_id) && <span className={`verdict ${a.chatOk ? 'ok' : 'bad'}`}>{a.chatOk ? 'Chat được' : 'Chưa chat được'}</span>}</div>
          <div className="cb">
            <Chain a={a} />
            <dl className="facts">
              <div><dt>Agent</dt><dd>{a.noAgent ? '—' : a.agent_id
                ? <><a href={link('agent', a.agent_id)} title="Persona, MCP sửa ở Agent, không sửa riêng từng trợ lý">{a.agent_name || a.agent_id}</a> <span className="faint">{a.agent_version || ''}</span></>
                : <><a href={link('upgrade', null, { ids: a.id })} title={mask(a.img || '')}>Bản cũ</a> <span className="faint">{a.img ? mask(a.img).split(':')[1] || '' : ''}</span></>}</dd></div>
              <div><dt>Phòng ban</dt><dd><span title={a.department || ''}>{a.dept || '—'}</span></dd></div>
              <div><dt>Plane</dt><dd>{a.plane ? <a href={link('plane', null, { q: a.id })}><Tag kind={(PL[a.plane.state] || ['none'])[0]}>{(PL[a.plane.state] || [null, a.plane.state])[1]}</Tag></a> : '—'}</dd></div>
            </dl>
          </div>
        </div>
        <div className="sec flush" id="lichsu">
          <div className="ch">
            <h2>{all ? 'Tất cả thao tác' : 'Thao tác gần đây'}</h2>
            {mine.length > 6 && (all ? <GoIcon href={link('assistant', a.id)} label="Thu gọn" kind="less" /> : <GoIcon href={link('assistant', a.id, { all: 1 })} label="Xem tất cả thao tác" kind="more" />)}
          </div>
          {mine.length ? (
            <>
              <Table.ScrollContainer minWidth={320} type="native" className="stackwrap">
                <Table className="t log3 stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
                  <Table.Tbody role="rowgroup">
                    {shown.map((r, i) => (
                      <Table.Tr key={`${r.started_at}-${i}`} role="row">
                        <Table.Td role="cell" className="nowrap muted" data-label="Lúc">{dmhm(r.started_at)}</Table.Td>
                        <Table.Td role="cell" className="c-who"><b className="w5">{actionLabel(r.action)}</b></Table.Td>
                        <Table.Td role="cell" className="c-st"><ResultTag r={r.result} /></Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              {all && <Pager total={mine.length} page={hp} size={20} />}
            </>
          ) : <Empty>Chưa có thao tác nào</Empty>}
        </div>
      </section>
    </>
  )
}
