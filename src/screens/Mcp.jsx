import { useApp, agentOf, botsUsing } from '../store.jsx'
import { MCP_CATALOG, MCP_COMPARE_AT, MCP_EVENTS, MCP_HEALTH } from '../fixtures.js'
import { SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow, usePaging } from '../components/DataTable.jsx'
import { Button, Card, CardHeader, Icon, InlineError, McpCheck, Mono, Segments, StatusText } from '../components/ui.jsx'

/* ======================================================================
 * M01. MCP: chỉ xem. Probe 5 phút; tools/list và tools/call mẫu chỉ đọc (AGENT phần 9).
 * Phạm vi ảnh hưởng tính theo cấu hình đúng phiên bản đang chạy, không theo nhánh mới nhất.
 * ====================================================================== */

/** Kết nối tới MCP server: tách khỏi kết quả liệt kê/gọi mẫu. */
export function McpConn({ health }) {
  if (health.down) return <StatusText tone="neg" icon="alert">Không kết nối</StatusText>
  if (!health.checkedAt) return <StatusText tone="quiet" icon="help">Chưa kiểm</StatusText>
  return <StatusText tone="quiet" icon="check">Kết nối được</StatusText>
}
const latencyText = ms => ms === null || ms === undefined ? '—' : ms >= 1000 ? `${(ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} s` : `${ms} ms`
const EVENT_LOOK = { callError: ['warn', 'alert', 'Gọi tool lỗi'], down: ['neg', 'alert', 'Mất kết nối'], newTool: ['warn', 'info', 'Có tool mới'], recovered: ['quiet', 'check', 'Đã hồi phục'] }

/** Agent/version đang được trợ lý chạy mà phiên bản đó tham chiếu MCP này. */
export function mcpImpact(agents, bots, id) {
  const pairs = []
  for (const a of agents) for (const v of a.versions) {
    if (!v.name || !v.mcp.includes(id)) continue
    const users = botsUsing(bots, a.code, v.name)
    if (users.length) pairs.push({ agent: a, version: v.name, bots: users })
  }
  return pairs
}

export default function Mcp() {
  const { agents, bots, status, setFilter, openPanel, sources, retrySource } = useApp()
  const paging = usePaging('mcp')
  const rows = MCP_CATALOG.map(m => ({ ...m, health: MCP_HEALTH[m.id], impact: mcpImpact(agents, bots, m.id) }))
  const isError = r => r.health.list === 'error' || r.health.call === 'error'
  const filtered = rows.filter(r => !status || (status === 'error' && isError(r)) || (status === 'unchecked' && r.health.call === 'unchecked') || (status === 'changed' && (r.health.added.length || r.health.removed.length)))
  return (
    <>
      <SrTitle title="MCP" />
      {sources.mcp !== 'ok' && <InlineError title="Chưa lấy được kết quả probe MCP" detail="Không kết luận MCP khỏe hay lỗi. Danh mục vẫn hiển thị." onRetry={retrySource} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segments label="Lọc MCP" value={status} onChange={v => setFilter('status', v)}
        options={[{ value: '', label: 'Tất cả' }, { value: 'error', label: 'Có lỗi' }, { value: 'unchecked', label: 'Chưa kiểm gọi mẫu' }, { value: 'changed', label: 'Tool thay đổi' }]} />
        <span className="text-[14px] text-muted">Chỉ xem · kiểm mỗi 5 phút</span>
      </div>
      <Card className="p-2">
        <DataTable label="Danh sách MCP" rows={filtered} rowKey={r => r.id} {...paging} unit="MCP"
          columns={[
            { key: 'name', header: 'MCP', className: 'w-[24%] min-w-[200px] max-w-0', cell: r => <IdentityCell title={r.name} sub={r.desc} onOpen={() => openPanel('mcp', r.id)} /> },
            { key: 'conn', header: 'Kết nối', cell: r => sources.mcp !== 'ok' ? <span className="text-muted">—</span> : <McpConn health={r.health} /> },
            { key: 'lat', header: 'Độ trễ', num: true, cell: r => <span className={r.health.latency >= 1000 ? 'font-medium text-warn tabular-nums whitespace-nowrap' : 'tabular-nums whitespace-nowrap'}>{sources.mcp !== 'ok' ? '—' : latencyText(r.health.latency)}</span> },
            { key: 'list', header: 'Liệt kê tool', cell: r => sources.mcp !== 'ok' ? <span className="text-muted">—</span> : <McpCheck kind="list" value={r.health.list} /> },
            { key: 'call', header: 'Gọi mẫu', cell: r => sources.mcp !== 'ok' ? <span className="text-muted">—</span> : <McpCheck kind="call" value={r.health.call} /> },
            { key: 'at', header: 'Kiểm lúc', cell: r => <span className="text-muted">{r.health.checkedAt ?? '—'}</span> },
            { key: 'diff', header: 'Tool thay đổi', cell: r => r.health.added.length || r.health.removed.length ? <span className="tabular-nums">+{r.health.added.length} / −{r.health.removed.length}</span> : <span className="text-muted">Không</span> },
            { key: 'impact', header: 'Đang được dùng', num: true, cell: r => <span className="tabular-nums">{r.impact.length} phiên bản · {r.impact.reduce((s, p) => s + p.bots.length, 0)} trợ lý</span> },
            { key: 'open', header: <span className="sr-only">Chi tiết</span>, num: true, cell: () => <Icon name="chevron" className="ml-auto text-muted" /> },
          ]}
          mobile={r => <MobileRow onOpen={() => openPanel('mcp', r.id)} title={r.name} aside={r.health.down ? <McpConn health={r.health} /> : <McpCheck kind="call" value={r.health.call} />} meta={`${r.impact.reduce((s, p) => s + p.bots.length, 0)} trợ lý · kiểm ${r.health.checkedAt ?? '—'}`} />}
        />
      </Card>
      <Card aria-labelledby="mcp-events-title">
        <CardHeader id="mcp-events-title" title="Sự kiện gần đây" />
        <ul className="m-0 list-none px-6 pb-4">
          {MCP_EVENTS.map((ev, i) => {
            const m = MCP_CATALOG.find(x => x.id === ev.mcp)
            const [tone, icon, label] = EVENT_LOOK[ev.kind]
            return (
              <li key={i} className="row-click -mx-3 rounded-inner px-3 grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 gap-y-0.5 border-t border-rule py-3 sm:grid-cols-[120px_160px_150px_minmax(0,1fr)] sm:items-center">
                <span className="text-[14px] text-muted tabular-nums">{ev.at}</span>
                <button type="button" onClick={() => openPanel('mcp', ev.mcp)} className="card-link text-left font-medium">{m?.name ?? ev.mcp}</button>
                <span className="col-start-2 sm:col-start-auto"><StatusText tone={tone} icon={icon}>{label}</StatusText></span>
                <span className="col-start-2 text-[14px] sm:col-start-auto">{ev.text}{ev.tools && <span className="ml-1 text-muted">· chưa rõ có ghi/xóa dữ liệu</span>}</span>
              </li>
            )
          })}
        </ul>
      </Card>
    </>
  )
}

/** Nội dung panel chi tiết MCP: Kiểm tra → Tools → Phạm vi ảnh hưởng. */
export function McpDetail({ id, Section, Head }) {
  const { agents, bots, goFromPanel, sources } = useApp()
  const m = MCP_CATALOG.find(x => x.id === id)
  const h = MCP_HEALTH[id]
  if (!m) return <Head title="Không tìm thấy MCP" />
  const impact = mcpImpact(agents, bots, id)
  const KIND = { read: 'Chỉ đọc', write: 'Ghi/xóa dữ liệu', unknown: 'Chưa rõ loại' }
  return (
    <>
      <Head eyebrow="MCP" title={m.name} sub={m.desc} />
      <Section title="Kiểm tra">
        {sources.mcp !== 'ok' ? <p className="m-0 text-[15px] text-muted">Chưa lấy được kết quả probe.</p> : (
          <div className="grid gap-2">
            <div className="flex flex-wrap justify-between gap-2"><span>Kết nối · độ trễ {latencyText(h.latency)}</span><McpConn health={h} /></div>
            {h.errorStreak > 1 && <p className="m-0 text-[14px] text-warn">Lỗi {h.errorStreak} lần liên tiếp.</p>}
            <div className="flex flex-wrap justify-between gap-2"><span>tools/list</span><McpCheck kind="list" value={h.list} /></div>
            {h.listError && <p className="m-0 text-[14px] text-neg">{h.listError}</p>}
            <div className="flex flex-wrap justify-between gap-2"><span>tools/call mẫu (chỉ đọc)</span><McpCheck kind="call" value={h.call} /></div>
            {h.callError && <p className="m-0 text-[14px] text-neg">{h.callError}</p>}
            <p className="m-0 text-[14px] text-muted">Lần kiểm {h.checkedAt ?? '—'}</p>
          </div>
        )}
      </Section>
      <Section title={`Tools · so với ${MCP_COMPARE_AT}`}>
        {!h.tools.length ? <p className="m-0 text-[15px] text-muted">Chưa có dữ liệu tool.</p> : (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {h.tools.map(([t, k]) => <li key={t} className="flex flex-wrap justify-between gap-2"><Mono>{t}</Mono><span className="text-[14px] text-muted">{h.added.includes(t) && <strong className="mr-2 font-medium text-ink">Mới</strong>}{KIND[k]}</span></li>)}
            {h.removed.map(t => <li key={t} className="flex flex-wrap justify-between gap-2 text-muted"><Mono className="line-through">{t}</Mono><span className="text-[14px]">Đã mất</span></li>)}
          </ul>
        )}
      </Section>
      <Section title="Phạm vi ảnh hưởng">
        {!impact.length ? <p className="m-0 text-[15px] text-muted">Không phiên bản đang chạy nào dùng MCP này.</p> : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {impact.slice(0, 4).map(p => (
              <li key={`${p.agent.code}${p.version}`} className="row-click flex flex-wrap items-center justify-between gap-2 rounded-inner border border-line px-3 py-2">
                <span><Mono>{p.agent.code}</Mono> · {p.version}</span>
                <Button size="sm" className="card-link" onClick={() => goFromPanel('assistants', { agent: p.agent.code, version: p.version })}>{p.bots.length} trợ lý<Icon name="arrow" /></Button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
