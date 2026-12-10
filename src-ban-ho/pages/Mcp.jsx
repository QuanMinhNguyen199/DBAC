import { Fragment } from 'react'
import { Table } from '@mantine/core'
import { D, NOW, dmhm, dur, full, ts } from '../model.js'
import { link, setParam } from '../router.js'
import { BigNum, Head, Hbars, Insight, Note, Segbar, Tag, Tile, Tiles } from '../ui.jsx'

const MCP_ST = { ok: ['ok', 'Hoạt động'], degraded: ['warn', 'Gọi lỗi'], down: ['bad', 'Không kết nối'], unknown: ['none', 'Chưa kiểm'] }
const ago = t => (NOW - ts(t) < 6e4 ? 'vừa xong' : `${dur(NOW - ts(t))} trước`)
function mcpEvent(e) {
  const d = e.detail || {}
  if (e.kind === 'down' || e.kind === 'degraded') return [e.kind === 'down' ? 'bad' : 'warn', e.kind === 'down' ? 'Mất kết nối' : 'Gọi tool lỗi', [d.error, d.failures ? `${d.failures} lần liên tiếp` : ''].filter(Boolean).join('. ')]
  if (e.kind === 'recovered') return ['ok', 'Đã hồi phục', d.was === 'down' ? 'Trước đó: không kết nối' : d.was === 'degraded' ? 'Trước đó: gọi lỗi' : '']
  if (e.kind === 'tool_added') return [d.risky ? 'bad' : 'warn', 'Có tool mới', d.risky ? 'Có tool mới có thể ghi hoặc xoá' : `Thêm ${(d.tools || []).length} tool`]
  if (e.kind === 'tool_removed') return ['warn', 'Tool biến mất', `Mất ${(d.tools || []).length} tool`]
  return ['none', e.kind, '']
}
const latency = ms => (ms == null ? '—' : ms < 1000 ? `${ms} ms` : `${String((ms / 1000).toFixed(1)).replace('.', ',')} s`)

export default function Mcp({ q }) {
  const open = q.get('open') || ''
  const items = D.mcp.items, ev = D.mcp.events || []
  const okM = items.filter(i => i.status === 'ok').length
  const tools = items.reduce((x, i) => x + i.tools_count, 0), writes = items.reduce((x, i) => x + i.tools.filter(t => !t.read_only).length, 0)
  const short = i => i.name.split(' — ')[0]
  const toggle = id => setParam('open', open === id ? '' : id)

  return (
    <>
      <Head title="MCP" acts={<span className="asof">Kiểm lúc {full(D.mcp.checked_at)}</span>} />
      <Tiles>
        <Tile title="Trạng thái">
          <BigNum n={okM} of={items.length} note="hoạt động" />
          <Segbar total={items.length} parts={Object.entries(MCP_ST).map(([k, [kind, l]]) => [l, items.filter(i => (i.status || 'unknown') === k).length, kind, link('mcp', null, { open: (items.find(i => (i.status || 'unknown') === k) || {}).id })])} />
        </Tile>
        <Tile title="Độ trễ">
          <Hbars unit=" ms" rows={items.filter(i => i.latency_ms != null).sort((x, y) => y.latency_ms - x.latency_ms).map(i => [short(i), i.latency_ms, link('mcp', null, { open: i.id })])} />
        </Tile>
        <Tile title="Tool">
          <BigNum n={tools} note="tool" />
          <p className="tsub">{writes ? `${writes} tool có thể ghi hoặc xoá dữ liệu` : 'Tất cả chỉ đọc'}</p>
        </Tile>
        <Insight items={[
          ...items.filter(i => i.status !== 'ok').map(i => ({ big: short(i), title: (MCP_ST[i.status] || MCP_ST.unknown)[1], sub: 'Trợ lý dùng MCP này có thể mất tool dù Agent vẫn hoạt động', cta: ['Xem', link('mcp', null, { open: i.id })] })),
          okM === items.length && { big: `${okM}/${items.length}`, title: 'MCP đều hoạt động', sub: '' },
        ]} />
      </Tiles>
      <section className="card">
        <Table.ScrollContainer minWidth={820} type="native" className="stackwrap">
          <Table className="t fx fx-mcp stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
            <Table.Thead role="rowgroup">
              <Table.Tr role="row"><Table.Th role="columnheader">MCP</Table.Th><Table.Th role="columnheader">Trạng thái</Table.Th><Table.Th role="columnheader" className="num">Độ trễ</Table.Th><Table.Th role="columnheader">Lần kiểm gần nhất</Table.Th><Table.Th role="columnheader" className="num">Tool</Table.Th><Table.Th role="columnheader">Đang được dùng</Table.Th></Table.Tr>
            </Table.Thead>
            <Table.Tbody role="rowgroup">
              {items.map(i => {
                const [k, l] = MCP_ST[i.status] || MCP_ST.unknown
                const mine = ev.filter(e => e.mcp_id === i.id)
                const w = i.tools.filter(t => !t.read_only).length
                const isOpen = open === i.id
                return (
                  <Fragment key={i.id}>
                    <Table.Tr role="row" className={`rowlink${isOpen ? ' sel' : ''}`} onClick={e => { if (!e.target.closest('a,button')) toggle(i.id) }}>
                      <Table.Td role="cell" className="c-who">
                        {/* nút mở rộng là control bàn phím của cả dòng */}
                        <button type="button" className="rowbtn two" aria-expanded={isOpen} aria-controls={`mcp-${i.id}`} onClick={() => toggle(i.id)}>
                          <b>{i.name}</b><span>{i.id}</span>
                        </button>
                      </Table.Td>
                      <Table.Td role="cell" className="c-st"><Tag kind={k}>{l}</Tag></Table.Td>
                      <Table.Td role="cell" className="num" data-label="Độ trễ">{latency(i.latency_ms)}</Table.Td>
                      <Table.Td role="cell" data-label="Lần kiểm">{i.last_checked_at ? <span>{dmhm(i.last_checked_at)} <span className="faint">{ago(i.last_checked_at)}</span></span> : <span className="faint">Chưa kiểm</span>}</Table.Td>
                      <Table.Td role="cell" className="num" data-label="Tool">{i.tools_count}</Table.Td>
                      <Table.Td role="cell" data-label="Đang dùng">{i.agents_error ? <span className="tag warn" title={i.agents_error}>Chưa biết</span> : `${i.agents.length} Agent, ${i.bots_total} trợ lý`}</Table.Td>
                    </Table.Tr>
                    {isOpen && (
                      <Table.Tr role="row" className="detail" id={`mcp-${i.id}`}>
                        <Table.Td role="cell" colSpan={6}>
                          <div className="grid g-2 motion-enter" style={{ padding: '6px 0' }}>
                            <div>
                              <p style={{ margin: '0 0 10px' }}>{i.description}</p>
                              <p className="small muted" style={{ margin: '0 0 8px' }}>{i.tools_count} tool{w ? `, trong đó ${w} tool có thể ghi hoặc xoá dữ liệu` : ''}</p>
                              <div className="toolset">{i.tools.length ? i.tools.map(t => <span key={t.name} className={t.read_only ? '' : 'w'} title={t.read_only ? 'Chỉ đọc' : 'Có thể ghi hoặc xoá'}>{t.name}</span>) : <span className="faint">Chưa liệt kê được tool</span>}</div>
                            </div>
                            <div>
                              {i.agents_error && <Note>Chưa biết Agent nào dùng MCP này.</Note>}
                              <p className="small muted" style={{ margin: '0 0 6px' }}>Sự kiện của MCP này</p>
                              {mine.length ? mine.map((e, n) => {
                                const [kk, ll, ss] = mcpEvent(e)
                                return <div key={n} style={{ padding: '4px 0' }}><Tag kind={kk}>{ll}</Tag> <span className="faint small">{dmhm(e.created_at)}</span><div className="small muted">{ss}</div></div>
                              }) : <span className="faint small">Chưa có sự kiện.</span>}
                            </div>
                          </div>
                        </Table.Td>
                      </Table.Tr>
                    )}
                  </Fragment>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </section>
    </>
  )
}
