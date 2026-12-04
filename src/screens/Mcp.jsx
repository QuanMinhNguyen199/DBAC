import { useApp, agentOf, botsUsing } from '../store.jsx'
import { MCP_CATALOG, MCP_COMPARE_AT, MCP_HEALTH } from '../fixtures.js'
import { SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { Button, Card, Icon, InlineError, McpCheck, Mono, Segments } from '../components/ui.jsx'

/* ======================================================================
 * M01. MCP: chỉ xem. Probe 5 phút; tools/list và tools/call mẫu chỉ đọc (AGENT phần 9).
 * Phạm vi ảnh hưởng tính theo cấu hình đúng phiên bản đang chạy, không theo nhánh mới nhất.
 * ====================================================================== */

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
        <DataTable label="Danh sách MCP" rows={filtered} rowKey={r => r.id}
          columns={[
            { key: 'name', header: 'MCP', className: 'w-[24%] max-w-0', cell: r => <IdentityCell title={r.name} sub={r.desc} onOpen={() => openPanel('mcp', r.id)} /> },
            { key: 'list', header: 'Liệt kê tool', cell: r => sources.mcp !== 'ok' ? <span className="text-muted">—</span> : <McpCheck kind="list" value={r.health.list} /> },
            { key: 'call', header: 'Gọi mẫu', cell: r => sources.mcp !== 'ok' ? <span className="text-muted">—</span> : <McpCheck kind="call" value={r.health.call} /> },
            { key: 'at', header: 'Kiểm lúc', cell: r => <span className="text-muted">{r.health.checkedAt ?? '—'}</span> },
            { key: 'diff', header: 'Tool thay đổi', cell: r => r.health.added.length || r.health.removed.length ? <span className="tabular-nums">+{r.health.added.length} / −{r.health.removed.length}</span> : <span className="text-muted">Không</span> },
            { key: 'impact', header: 'Đang được dùng', num: true, cell: r => <span className="tabular-nums">{r.impact.length} phiên bản · {r.impact.reduce((s, p) => s + p.bots.length, 0)} trợ lý</span> },
            { key: 'open', header: <span className="sr-only">Chi tiết</span>, num: true, cell: () => <Icon name="chevron" className="ml-auto text-muted" /> },
          ]}
          mobile={r => <MobileRow onOpen={() => openPanel('mcp', r.id)} title={r.name} aside={<McpCheck kind="call" value={r.health.call} />} meta={`${r.impact.reduce((s, p) => s + p.bots.length, 0)} trợ lý · kiểm ${r.health.checkedAt ?? '—'}`} />}
        />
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
              <li key={`${p.agent.code}${p.version}`} className="flex flex-wrap items-center justify-between gap-2 rounded-inner border border-line px-3 py-2">
                <span><Mono>{p.agent.code}</Mono> · {p.version}</span>
                <Button size="sm" onClick={() => goFromPanel('assistants', { agent: p.agent.code, version: p.version })}>{p.bots.length} trợ lý<Icon name="arrow" /></Button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
