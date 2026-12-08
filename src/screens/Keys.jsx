import { useApp } from '../store.jsx'
import { keyStatus, mcpInfo } from '../fixtures.js'
import { agentText, includesText, assistantName, staffSub, staffTitle } from '../lib.js'
import { UnitCell } from './Agents.jsx'
import { SrTitle } from '../components/Shell.jsx'
import { MobileRow, TablePager, usePaging } from '../components/DataTable.jsx'
import { Button, Card, Icon, InlineError, Mono, SearchInput, Segments, Select } from '../components/ui.jsx'
import { KEY_LOOK, KeyState, requiredEnv } from './AssistantWs.jsx'

/* ======================================================================
 * K01. Khóa riêng — chỉ xem (quyết định 02/12/2026): có / thiếu / không áp dụng / không kiểm được.
 * Không giá trị, không băm, không nút hiện khóa. Danh mục khóa lấy từ MCP catalog.
 * ====================================================================== */

export default function Keys() {
  const { agents, bots, q, agent, status, setFilter, changeTab, can, sources, retrySource } = useApp()
  const paging = usePaging('keys')
  const keys = [...new Set(agents.flatMap(a => a.versions.flatMap(v => v.mcp.flatMap(id => mcpInfo(id)?.env ?? []))))]
  const rows = bots.filter(b => includesText(`${assistantName(b)} ${b.account} ${b.staff?.staffId ?? ''} ${b.staff?.fullName ?? ''}`, q) && (!agent || b.agent === agent))
    .map(b => { const env = requiredEnv(agents, b); return { bot: b, cells: Object.fromEntries(keys.map(k => [k, keyStatus(b, k, env)])) } })
    .filter(r => !status || Object.values(r.cells).includes(status))
  const curPage = Math.min(paging.page, Math.max(1, Math.ceil(rows.length / paging.pageSize)))
  const pageRows = rows.slice((curPage - 1) * paging.pageSize, curPage * paging.pageSize)
  const exportCsv = () => {
    const head = ['tai_khoan', 'tro_ly', 'ma_can_bo', 'don_vi', 'agent_phien_ban', ...keys]
    const body = rows.map(r => [r.bot.account, assistantName(r.bot), r.bot.staff?.staffId ?? '', r.bot.staff?.unit ?? '', agentText(r.bot), ...keys.map(k => KEY_LOOK[r.cells[k]][2])])
    const csv = [head, ...body].map(line => line.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'tinh-trang-khoa.csv' })
    a.click(); URL.revokeObjectURL(url)
  }
  return (
    <>
      <SrTitle title="Khóa riêng" />
      {sources.mcp !== 'ok' && <InlineError title="Chưa đọc được tình trạng khóa" detail="Các ô hiện “Không kiểm được” khác với “Thiếu”." onRetry={retrySource} />}
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Tìm cán bộ" placeholder="Trợ lý, họ tên hoặc mã cán bộ" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-64" />
        <Select label="Agent" value={agent} onChange={e => setFilter('agent', e.target.value)}>
          <option value="">Mọi Agent</option>
          {agents.map(a => <option key={a.code} value={a.code}>{a.code}</option>)}
        </Select>
        <Segments label="Lọc theo tình trạng khóa" value={status} onChange={v => setFilter('status', v)}
          options={[{ value: '', label: 'Tất cả' }, { value: 'missing', label: 'Có khóa thiếu' }, { value: 'unknown', label: 'Không kiểm được' }]} />
        {can.exportKeys && <Button className="ml-auto" onClick={exportCsv} disabled={!rows.length}><Icon name="download" />Xuất CSV</Button>}
      </div>
      <Card className="p-2">
        <div className="dt-wrap" role="region" aria-label="Ma trận khóa theo cán bộ, cuộn ngang" tabIndex={0}>
          <table className="dt">
            <thead><tr><th scope="col">Cán bộ · mã cán bộ</th><th scope="col">Đơn vị</th>{keys.map(k => <th key={k} scope="col"><Mono className="text-[13px]">{k}</Mono></th>)}</tr></thead>
            <tbody>
              {pageRows.map(r => (
                <tr key={r.bot.key}>
                  <th scope="row" className="!text-left !font-normal !normal-case">
                    <button type="button" onClick={() => changeTab('assistant', { id: r.bot.key, sub: 'keys' })} className="card-link text-left">
                      <span className="block text-[15px] font-medium text-ink">{staffTitle(r.bot)}</span><span className="block text-[14px] text-muted">{staffSub(r.bot)}</span>
                    </button>
                  </th>
                  <td className="max-w-[200px]"><UnitCell bot={r.bot} /></td>
                  {keys.map(k => <td key={k}><KeyState value={sources.mcp !== 'ok' ? 'unknown' : r.cells[k]} /></td>)}
                  <td className="dt-mobile">
                    <MobileRow onOpen={() => changeTab('assistant', { id: r.bot.key, sub: 'keys' })} title={staffTitle(r.bot)}
                      aside={Object.values(r.cells).includes('missing') ? <KeyState value="missing" /> : Object.values(r.cells).includes('unknown') ? <KeyState value="unknown" /> : <KeyState value="have" />}
                      meta={`${Object.values(r.cells).filter(v => v === 'have').length} có · ${Object.values(r.cells).filter(v => v === 'missing').length} thiếu · ${agentText(r.bot)}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="m-0 px-6 py-6 text-[15px] text-muted">Không có cán bộ phù hợp bộ lọc.</p>}
        </div>
        {rows.length > 0 && <TablePager total={rows.length} {...paging} page={curPage} unit="cán bộ" />}
      </Card>
    </>
  )
}
