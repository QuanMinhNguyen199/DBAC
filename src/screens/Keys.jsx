import { useApp } from '../store.jsx'
import { keyStatus, mcpInfo } from '../fixtures.js'
import { includesText, assistantName } from '../lib.js'
import { SrTitle } from '../components/Shell.jsx'
import { MobileRow } from '../components/DataTable.jsx'
import { Button, Card, Icon, InlineError, Mono, SearchInput, Segments, Select } from '../components/ui.jsx'
import { KEY_LOOK, KeyState, requiredEnv } from './AssistantWs.jsx'

/* ======================================================================
 * K01. Khóa riêng — chỉ xem (quyết định 02/12/2026): có / thiếu / không áp dụng / không kiểm được.
 * Không giá trị, không băm, không nút hiện khóa. Danh mục khóa lấy từ MCP catalog.
 * ====================================================================== */

export default function Keys() {
  const { agents, bots, q, agent, status, setFilter, changeTab, can, sources, retrySource } = useApp()
  const keys = [...new Set(agents.flatMap(a => a.versions.flatMap(v => v.mcp.flatMap(id => mcpInfo(id)?.env ?? []))))]
  const rows = bots.filter(b => includesText(`${assistantName(b)} ${b.account}`, q) && (!agent || b.agent === agent))
    .map(b => { const env = requiredEnv(agents, b); return { bot: b, cells: Object.fromEntries(keys.map(k => [k, keyStatus(b, k, env)])) } })
    .filter(r => !status || Object.values(r.cells).includes(status))
  const exportCsv = () => {
    const head = ['tai_khoan', 'tro_ly', 'agent', 'phien_ban', ...keys]
    const body = rows.map(r => [r.bot.account, assistantName(r.bot), r.bot.agent, r.bot.version, ...keys.map(k => KEY_LOOK[r.cells[k]][2])])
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
        <SearchInput label="Tìm cán bộ" placeholder="Tên trợ lý hoặc tài khoản" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-64" />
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
            <thead><tr><th scope="col">Cán bộ</th>{keys.map(k => <th key={k} scope="col"><Mono className="text-[13px]">{k}</Mono></th>)}</tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.bot.key}>
                  <th scope="row" className="!text-left !font-normal !normal-case">
                    <button type="button" onClick={() => changeTab('assistant', { id: r.bot.key, sub: 'keys' })} className="card-link text-left">
                      <span className="block font-mono text-[14px] font-medium text-ink">{assistantName(r.bot)}</span><span className="block text-[14px] text-muted">{r.bot.agent} · {r.bot.version}</span>
                    </button>
                  </th>
                  {keys.map(k => <td key={k}><KeyState value={sources.mcp !== 'ok' ? 'unknown' : r.cells[k]} /></td>)}
                  <td className="dt-mobile">
                    <MobileRow onOpen={() => changeTab('assistant', { id: r.bot.key, sub: 'keys' })} title={assistantName(r.bot)}
                      aside={Object.values(r.cells).includes('missing') ? <KeyState value="missing" /> : Object.values(r.cells).includes('unknown') ? <KeyState value="unknown" /> : <KeyState value="have" />}
                      meta={`${Object.values(r.cells).filter(v => v === 'have').length} có · ${Object.values(r.cells).filter(v => v === 'missing').length} thiếu · ${r.bot.agent}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="m-0 px-6 py-6 text-[15px] text-muted">Không có cán bộ phù hợp bộ lọc.</p>}
        </div>
      </Card>
    </>
  )
}
