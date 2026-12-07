import { useEffect, useMemo, useState } from 'react'
import { useApp, agentOf, eventsFor, latestReady, readyVersions, runningEventFor, versionIn } from '../store.jsx'
import { MEMORY_LIMIT, STAFF_DIRECTORY, keyStatus, mcpInfo } from '../fixtures.js'
import { UNITS } from '../data.js'
import { BOT_STATUS, SALUTATIONS, STAFF_ROLES, agentText, accountSlug, cx, podName, eventTime, formatGib, includesText, usedGib, assistantName, staffSub, staffTitle } from '../lib.js'
import { Checkbox, FileInput, PasswordInput } from '@mantine/core'
import { PageTitle, SrTitle } from '../components/Shell.jsx'
import { TENANTS, TENANT_IDS, accountSuffix, agentServes, tenantProfile } from '../tenant.js'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { BotStatus, Breadcrumb, Button, Card, CardHeader, CopyButton, DemoBox, EmptyNote, Field, Icon, IconButton, InlineError, KeyValues, MemoryLevel, MemoryMeter, Mono, RESULT_ICON, ResultStatus, SearchInput, Segments, Select, StatusText, Tabs, TextArea, TextInput } from '../components/ui.jsx'
import { AgentVersion, ChipRow, ListToolbar, NoBots, NoMatch, SORTS, StatusCell, UnitCell, useFilteredBots } from './Agents.jsx'
import { StaffRows } from '../components/Panel.jsx'
import { PermissionNote } from './AgentWs.jsx'

/* ---------- Khóa cần có theo đúng phiên bản đang chạy (K01 dùng chung) ---------- */

export function requiredEnv(agents, bot) {
  const v = versionIn(agentOf(agents, bot.agent), bot.version)
  return [...new Set((v?.mcp ?? []).flatMap(id => mcpInfo(id)?.env ?? []))]
}
export const KEY_LOOK = {
  have: ['quiet', 'check', 'Có'],
  missing: ['neg', 'alert', 'Thiếu'],
  na: ['quiet', null, 'Không áp dụng'],
  unknown: ['warn', 'help', 'Không kiểm được'],
}
export function KeyState({ value }) {
  const [tone, icon, label] = KEY_LOOK[value]
  return <StatusText tone={tone} icon={icon}>{label}</StatusText>
}

/* ======================================================================
 * T01. Danh sách trợ lý: quản lý vòng đời; chọn nhiều để Upgrade.
 * ====================================================================== */

export function AssistantList() {
  const { bots, staffNoAgent, status, sort, page, unit, setFilter, changeTab, loading, can, agents, agent, version, selection, setSelection, scoped } = useApp()
  // Bảng gồm cả cán bộ chưa có Agent (doc/07-12): tab Đơn vị đếm cả các dòng này.
  const everyRow = [...bots, ...staffNoAgent]
  const filtered = useFilteredBots(everyRow)
  // Thử nghiệm thuộc tài khoản tổng, không có tab riêng: các dòng này chỉ hiện ở “Tất cả”.
  const unitIds = TENANT_IDS.filter(t => TENANTS[t].ownLogin !== false && everyRow.some(b => b.tenant === t))
  const tabId = unitIds.find(t => TENANTS[t].name === unit) ?? 'all'
  const rows = filtered.filter(b => !status || b.status === status).sort(SORTS[sort || 'attention'].fn)
  const pageRows = rows.slice(((Number(page) || 1) - 1) * 25, (Number(page) || 1) * 25).filter(b => b.status !== 'noagent')
  const outside = selection.filter(k => !rows.some(b => b.key === k)).length
  const allOnPage = pageRows.length > 0 && pageRows.every(b => selection.includes(b.key))
  const toggle = (key, on) => setSelection(sel => on ? [...new Set([...sel, key])] : sel.filter(k => k !== key))
  const open = b => b.status === 'noagent' ? undefined : () => changeTab('assistant', { id: b.key })
  const statuses = ['inactive', 'active', 'starting', 'unknown', 'off', 'noagent'].filter(s => s === 'inactive' || s === 'active' || everyRow.some(b => b.status === s))
  const countIn = t => everyRow.filter(b => t === 'all' || b.tenant === t).length

  const table = (
    <Card className="p-2">
      <DataTable label="Danh sách trợ lý" loading={loading} rows={rows} rowKey={b => b.key}
        page={Number(page) || 1} pageSize={25} onPage={n => setFilter('page', String(n))} unit="trợ lý"
        empty={everyRow.length ? <NoMatch /> : <NoBots />}
        select={can.act && {
          header: <Checkbox aria-label="Chọn mọi trợ lý trên trang này" checked={allOnPage} onChange={e => { const on = e.currentTarget.checked; setSelection(sel => on ? [...new Set([...sel, ...pageRows.map(b => b.key)])] : sel.filter(k => !pageRows.some(b => b.key === k))) }} />,
          label: b => b.status === 'noagent' ? `${staffTitle(b)} chưa có Agent, không chọn được` : `Chọn ${staffTitle(b)}`,
          isSelected: b => selection.includes(b.key), toggle: (b, on) => toggle(b.key, on), disabled: b => b.status === 'noagent',
        }}
        columns={[
          { key: 'who', header: 'Trợ lý', className: 'w-[22%] max-w-0', cell: b => <IdentityCell title={staffTitle(b)} sub={staffSub(b)} onOpen={open(b)} /> },
          { key: 'unit', header: 'Đơn vị', className: 'whitespace-nowrap', cell: b => b.staff?.unit ?? <span className="text-muted">—</span> },
          { key: 'dept', header: 'Phòng ban', className: 'min-w-[180px] max-w-[260px]', cell: b => <span className="block text-[14px] leading-5 [overflow-wrap:anywhere]">{b.staff?.dept ?? '—'}</span> },
          { key: 'status', header: 'Trạng thái', className: 'min-w-[170px]', cell: b => <StatusCell bot={b} /> },
          { key: 'agent', header: 'Agent', className: 'min-w-[200px]', cell: b => <AgentVersion bot={b} /> },
          { key: 'open', header: <span className="sr-only">Mở</span>, num: true, cell: b => b.status === 'noagent' ? (can.act ? <Button size="sm" onClick={() => changeTab('onboard')}><Icon name="plus" />Onboard</Button> : null) : <Icon name="chevron" className="ml-auto text-muted" /> },
        ]}
        mobile={b => <MobileRow onOpen={open(b) ?? (() => can.act && changeTab('onboard'))} title={staffTitle(b)} aside={<StatusCell bot={b} plain />} meta={`${staffSub(b)} · ${b.staff?.unit ?? '—'} · ${agentText(b)}`} />}
      />
    </Card>
  )

  return (
    <>
      <SrTitle title="Trợ lý" />
      <ListToolbar sortOptions={['attention', 'name', 'usage']} defaultSort="attention" hideUnit>
        {agent && (
          <Select label="Phiên bản" value={version} onChange={e => setFilter('version', e.target.value)}>
            <option value="">Mọi phiên bản</option>
            {readyVersions(agentOf(agents, agent)).map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
          </Select>
        )}
        {can.act && <Button variant="dark" className="order-first ml-auto lg:order-last" onClick={() => changeTab('onboard')}><Icon name="plus" />Thêm trợ lý</Button>}
      </ListToolbar>
      {can.act && selection.length > 0 && (
        <div role="region" aria-label="Trợ lý đã chọn" className="motion-pop sticky top-3 z-10 flex flex-wrap items-center gap-3 rounded-panel border border-line bg-active px-5 py-3 text-ink">
          <span className="text-[15px]"><strong className="font-medium tabular-nums">{selection.length}</strong> trợ lý đã chọn{outside > 0 && <span className="text-muted"> · {outside} nằm ngoài bộ lọc hiện tại</span>}</span>
          <span className="ml-auto flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelection([])}>Bỏ chọn</Button>
            <Button size="sm" variant="primary" onClick={() => changeTab('upgrade', { agent })}><Icon name="upgrade" />Upgrade {selection.length} trợ lý</Button>
          </span>
        </div>
      )}
      {scoped || unitIds.length < 2 ? (
        <>
          <ChipRow shown={rows.length} total={everyRow.length}>
            <Segments label="Lọc theo trạng thái" value={status} onChange={v => setFilter('status', v)} options={[{ value: '', label: 'Tất cả' }, ...statuses.map(s => ({ value: s, label: BOT_STATUS[s] }))]} />
          </ChipRow>
          {table}
        </>
      ) : (
        <Tabs label="Đơn vị" value={tabId} onChange={t => setFilter('unit', t === 'all' ? '' : TENANTS[t].name)} panelClassName="flex flex-col gap-4"
          tabs={[{ id: 'all', label: 'Tất cả' }, ...unitIds.map(t => ({ id: t, label: TENANTS[t].name }))]}>
          <ChipRow shown={rows.length} total={countIn(tabId)}>
            <Segments label="Lọc theo trạng thái" value={status} onChange={v => setFilter('status', v)} options={[{ value: '', label: 'Tất cả' }, ...statuses.map(s => ({ value: s, label: BOT_STATUS[s] }))]} />
          </ChipRow>
          {table}
        </Tabs>
      )}
    </>
  )
}

/* ======================================================================
 * T01 chi tiết: Tổng quan · Trí nhớ (R01) · Khóa riêng · Hoạt động
 * ====================================================================== */

export function AssistantDetail() {
  const { bots, fleet, id, sub, setSub, changeTab, can, events, openPanel, setSelection } = useApp()
  const bot = bots.find(b => b.key === id) ?? fleet.find(b => b.key === id)
  if (!bot) return <Card><EmptyNote action={<Button onClick={() => changeTab('assistants')}>Về danh sách Trợ lý</Button>}>Không tìm thấy trợ lý này trong dữ liệu hiện tại.</EmptyNote></Card>
  const tab = sub || 'overview'
  const running = runningEventFor(events, bot.key)
  return (
    <>
      <PageTitle title={assistantName(bot)} code={bot.account} back={{ label: 'Về danh sách trợ lý', onClick: () => changeTab('assistants') }}
        meta={<><BotStatus status={bot.status} /><span aria-hidden="true">·</span><span>{bot.legacy ? `Bản cũ ${bot.legacy.tag}` : <>Agent <Mono>{bot.agent}</Mono> · {bot.version}</>}</span>{bot.staff && <><span aria-hidden="true">·</span><span>{bot.staff.fullName} · {bot.staff.unit}</span></>}</>}>
        {running && <Button onClick={() => openPanel('event', running.id)}><Icon name="clock" />Xem {running.action} đang chạy</Button>}
        {!running && can.act && bot.status === 'inactive' && <Button variant="primary" onClick={() => openPanel('confirm', bot.key)}><Icon name="wrench" />Repair</Button>}
        {!running && can.act && bot.status !== 'off' && <Button variant="danger" onClick={() => openPanel('reset', bot.key)}><Icon name="reset" />Reset</Button>}
        {can.act && <Button variant="dark" disabled={!!running} onClick={() => { setSelection([bot.key]); changeTab('upgrade', { agent: bot.agent ?? '' }) }}><Icon name="upgrade" />Upgrade</Button>}
      </PageTitle>
      <Tabs label="Phần của trợ lý" value={tab} onChange={setSub} tabs={[
        { id: 'overview', label: 'Tổng quan' },
        { id: 'memory', label: 'Trí nhớ' },
        { id: 'keys', label: 'Khóa riêng' },
        { id: 'activity', label: 'Hoạt động' },
      ]}>
        {tab === 'overview' && <AssistantOverview bot={bot} />}
        {tab === 'memory' && <MemoryWorkspace bot={bot} />}
        {tab === 'keys' && <BotKeys bot={bot} />}
        {tab === 'activity' && <BotActivity bot={bot} />}
      </Tabs>
    </>
  )
}

function AssistantOverview({ bot }) {
  const { agents, changeTab, sources, snapshot } = useApp()
  const slug = accountSlug(bot)
  const v = versionIn(agentOf(agents, bot.agent), bot.version)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
      <div className="grid gap-6">
      <Card>
        <CardHeader title="Trạng thái và bộ nhớ" />
        <div className="px-6 pb-6">
          <KeyValues rows={[
            ['Trạng thái', <span className="flex flex-col"><BotStatus status={bot.status} /><span className="text-[14px] text-muted">{bot.status === 'unknown' ? (sources.metrics !== 'ok' ? `Lần đo thành công gần nhất ${snapshot}` : 'Chưa có số liệu; không coi là ngừng hoạt động') : `Đo lúc ${bot.measuredAt}`}</span></span>],
            ['Bộ nhớ dài hạn', bot.memory === null ? <span className="text-muted">Chưa lấy được dung lượng</span> : <span className="flex flex-col gap-1"><span className="tabular-nums">{formatGib(usedGib(bot))} / {formatGib(bot.capacityGib)} GiB · <MemoryLevel memory={bot.memory} /></span><MemoryMeter memory={bot.memory} wide /></span>],
            ['Nội dung trí nhớ', <button type="button" className="text-left underline underline-offset-4" onClick={() => changeTab('assistant', { id: bot.key, sub: 'memory' })}>Mở tab Trí nhớ</button>],
          ]} />
        </div>
      </Card>
      <Card>
        <CardHeader title="Agent và phiên bản" />
        <div className="px-6 pb-6">
          {bot.legacy ? <KeyValues rows={[['Agent', <span className="text-muted">Bản cũ, chưa đóng gói theo Agent</span>], ['Image', <Mono>{bot.legacy.image}</Mono>], ['Gợi ý', 'Upgrade sang một Agent để quản lý persona, MCP và phiên bản.']]} /> : <KeyValues rows={[
            ['Agent', <button type="button" className="text-left underline underline-offset-4" onClick={() => changeTab('agent', { id: bot.agent, version: bot.version })}><Mono>{bot.agent}</Mono></button>],
            ['Phiên bản', <span>{bot.version}{v && <span className="text-[14px] text-muted"> · build {v.at}</span>}</span>],
            ['Model', v?.model ?? '—'],
            ['MCP', v ? v.mcp.map(id => mcpInfo(id)?.name ?? id).join(', ') : '—'],
          ]} />}
        </div>
      </Card>
      </div>
      <Card>
        <CardHeader title="Cán bộ" />
        <div className="px-6 pb-6"><StaffRows staff={bot.staff} /></div>
      </Card>
      <Card className="lg:col-span-2">
        <details className="motion-details group px-6 py-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-medium"><Icon name="chevron" className="size-4 transition-transform duration-150 group-open:rotate-90" />Thông tin kỹ thuật</summary>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <KeyValues labelWidth="72px" rows={[['Namespace', <Mono>{tenantProfile(bot.tenant).namespace}</Mono>], ['Pod', <Mono>{podName(bot)}</Mono>], ['PVC', <Mono>data-openclaw-agent-{slug}-0</Mono>], ['Image', <Mono>{bot.legacy?.image ?? v?.image ?? '—'}</Mono>]]} />
            <CopyButton label="Sao chép thông tin kỹ thuật" text={`Namespace: ${tenantProfile(bot.tenant).namespace}\nPod: ${podName(bot)}\nPVC: data-openclaw-agent-${slug}-0\nImage: ${bot.legacy?.image ?? v?.image ?? '—'}`} />
          </div>
        </details>
      </Card>
    </div>
  )
}

function BotActivity({ bot }) {
  const { events, openPanel, changeTab } = useApp()
  const list = eventsFor(events, bot.key)
  return (
    <Card clickable>
      <CardHeader title="Thao tác trên trợ lý này"><IconButton icon="arrow" label="Mở nhật ký Hoạt động" cardLink onClick={() => changeTab('activity', { q: assistantName(bot) })} /></CardHeader>
      {!list.length ? <EmptyNote>Chưa có thao tác trong 24 giờ qua.</EmptyNote> : (
        <ul className="m-0 list-none px-3 pb-3">
          {list.map(e => (
            <li key={e.id}>
              <button type="button" onClick={() => openPanel('event', e.id)} className="flex w-full items-center gap-3 rounded-inner px-3 py-2.5 text-left transition-colors duration-150 hover:bg-hover">
                <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full bg-hover text-muted"><Icon name={RESULT_ICON[e.status]} /></span>
                <span className="min-w-0 flex-1"><span className="block font-medium">{e.action}</span><span className="block text-[14px] text-muted">{eventTime(e)} · {e.actor} · {e.detail}</span></span>
                <ResultStatus status={e.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function BotKeys({ bot }) {
  const { agents, sources } = useApp()
  const env = requiredEnv(agents, bot)
  const allEnv = [...new Set(agents.flatMap(a => a.versions.flatMap(v => v.mcp.flatMap(id => mcpInfo(id)?.env ?? []))))]
  return (
    <Card>
      <CardHeader title="Khóa riêng" />
      {sources.mcp !== 'ok' ? <InlineError className="mx-6 mb-6" title="Chưa đọc được tình trạng khóa" detail="Khác với “Thiếu”: hệ thống chưa kiểm được." /> : (
        <ul className="m-0 list-none px-6 pb-5">
          {allEnv.map(k => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2 border-b border-rule py-3 last:border-0">
              <Mono>{k}</Mono>
              <KeyState value={keyStatus(bot, k, env)} />
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 px-6 pb-6 text-[14px] text-muted">Chỉ xem có/không, theo MCP của {bot.version}. “Có” chưa xác minh xác thực được.</p>
    </Card>
  )
}

/* ---------- R01. Trí nhớ: chỉ MEMORY.md và memory/**; hash chống ghi đè; bản lưu để khôi phục ---------- */

function MemoryWorkspace({ bot }) {
  const { memory, ensureMemory, saveMemory, deleteMemoryFile, restoreMemory, simulateBotWrite, can, announce, changeTab } = useApp()
  useEffect(() => { ensureMemory(bot) }, [bot.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const files = memory[bot.key]
  const [selected, setSelected] = useState('MEMORY.md')
  const [mode, setMode] = useState('view')
  const [edits, setEdits] = useState({}) // path → { content, baseHash }
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const podDown = bot.status === 'inactive' || bot.status === 'off'

  if (podDown) return (
    <Card className="flex items-start gap-3 p-6">
      <Icon name="info" className="mt-0.5 size-5 text-muted" />
      <div className="text-[15px]">
        <p className="m-0 font-medium">Chưa đọc được trí nhớ vì pod của trợ lý đang dừng</p>
        <p className="m-0 text-muted">Đây không phải trí nhớ rỗng. Xem trạng thái trợ lý hoặc Repair trước.</p>
        <Button size="sm" className="mt-3" onClick={() => changeTab('assistant', { id: bot.key })}>Xem trạng thái</Button>
      </div>
    </Card>
  )
  if (!files) return <Card className="p-6"><p className="m-0 text-muted" aria-busy="true">Đang đọc danh sách file…</p></Card>

  const paths = Object.keys(files).filter(p => !query || p.includes(query) || files[p].content.toLowerCase().includes(query.toLowerCase()))
  const file = files[selected]
  const dirtyPaths = Object.keys(edits).filter(p => edits[p].content !== files[p]?.content)
  const save = () => {
    const payload = Object.fromEntries(dirtyPaths.map(p => [p, edits[p]]))
    const r = saveMemory(bot.key, payload)
    setResult({ saved: r.saved, conflicts: r.conflicts })
    setEdits(e => Object.fromEntries(Object.entries(e).filter(([p]) => r.conflicts.includes(p))))
    if (!r.conflicts.length) { setMode('view'); announce(`Đã lưu ${r.saved.length} file trí nhớ (mô phỏng).`) }
  }

  return (
    <>
      {can.act && dirtyPaths.length > 0 && <Button variant="primary" className="self-end" onClick={save}>Lưu {dirtyPaths.length} file</Button>}
      {result && (result.conflicts.length ? (
        <Card className="grid gap-2 border-warn-line bg-warn-bg p-5 text-warn" role="alert">
          <p className="m-0 font-medium">{result.saved.length ? `Đã lưu ${result.saved.length} file; ` : ''}{result.conflicts.length} file gặp xung đột (409)</p>
          <p className="m-0 text-[14px]">Bot vừa ghi vào: {result.conflicts.join(', ')}. Nội dung bạn đang sửa vẫn được giữ; so với bản mới trên server rồi hợp nhất.</p>
        </Card>
      ) : <p role="status" className="m-0 flex items-center gap-2 text-[14px] text-muted"><Icon name="check" />Đã lưu {result.saved.join(', ')}. Hash mới đã lấy từ server.</p>)}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <Card className="p-3">
          <SearchInput label="Tìm trong trí nhớ" placeholder="Tìm tên file hoặc nội dung" value={query} onChange={e => setQuery(e.target.value)} />
          <ul className="m-0 mt-2 list-none p-0">
            {paths.map(p => (
              <li key={p}>
                <button type="button" aria-current={selected === p ? 'true' : undefined} onClick={() => { setSelected(p); setMode('view'); setConfirmDelete(false) }}
                  className={cx('flex w-full items-center gap-2 rounded-inner px-3 py-2 text-left transition-colors duration-150', selected === p ? 'bg-active text-accent' : 'hover:bg-hover', files[p].deleted && 'text-muted line-through')}>
                  <Icon name="file" className="text-muted" /><span className="min-w-0 flex-1 truncate font-mono text-[14px]">{p}</span>
                  {dirtyPaths.includes(p) && <span aria-label="có thay đổi chưa lưu" className="size-2 rounded-full bg-action" />}
                </button>
              </li>
            ))}
            {!paths.length && <li className="px-3 py-2 text-[14px] text-muted">Không có file phù hợp</li>}
          </ul>
        </Card>
        {file && (
          <Card className="grid gap-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="m-0 font-mono text-[16px] font-medium">{selected}</h2>
                <p className="m-0 text-[14px] text-muted">Cập nhật {file.at} · hash <Mono>{file.hash}</Mono> · {(file.size / 1024).toFixed(1)} KB{file.deleted && ' · đã xóa'}</p>
              </div>
              {!file.deleted && !file.tooLarge && can.act && (
                <span className="flex gap-1">
                  <IconButton size="sm" tone="ghost" icon="trash" label={`Xóa ${selected}`} onClick={() => setConfirmDelete(true)} />
                </span>
              )}
            </div>
            {file.tooLarge ? (
              <InlineError title={`File ${(file.size / 1048576).toFixed(1)} MB vượt giới hạn ${MEMORY_LIMIT / 1048576} MB`} detail="Không mở trong editor để tránh cắt cụt rồi lưu đè. Xử lý theo quy trình ngoài AOC." />
            ) : (
              <>
                {confirmDelete && (
                  <div className="grid gap-2 rounded-inner border border-neg-line bg-neg-bg p-4 text-neg" role="alertdialog" aria-label="Xác nhận xóa file">
                    <p className="m-0 font-medium">Xóa {selected} khỏi trí nhớ của {assistantName(bot)}?</p>
                    <p className="m-0 text-[14px]">Bản trước khi xóa được giữ để khôi phục.</p>
                    <div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => { deleteMemoryFile(bot.key, selected); setConfirmDelete(false); announce(`Đã xóa ${selected} (mô phỏng).`) }}>Xóa file</Button><Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Hủy</Button></div>
                  </div>
                )}
                <Tabs label="Chế độ xem file" value={mode} onChange={setMode} panelClassName="grid gap-4" tabs={[{ id: 'view', label: 'Xem' }, ...(can.act && !file.deleted ? [{ id: 'edit', label: 'Sửa' }] : []), { id: 'history', label: 'Lịch sử' }]}>
                {mode === 'view' && (file.deleted ? <p className="m-0 text-muted">File đã xóa. Mở tab Lịch sử để khôi phục.</p> : <pre className="m-0 max-h-[420px] overflow-auto rounded-inner bg-ground/60 p-4 font-mono text-[14px] leading-6 whitespace-pre-wrap">{file.content}</pre>)}
                {mode === 'edit' && (
                  <MemoryEditor file={file} path={selected} edit={edits[selected]} conflict={result?.conflicts.includes(selected)}
                    onChange={content => setEdits(e => ({ ...e, [selected]: { content, baseHash: e[selected]?.baseHash ?? file.hash } }))}
                    onRebase={() => { setEdits(e => ({ ...e, [selected]: { ...e[selected], baseHash: file.hash } })); setResult(r => r && { ...r, conflicts: r.conflicts.filter(p => p !== selected) }) }}
                    onReload={() => { setEdits(e => { const n = { ...e }; delete n[selected]; return n }); setResult(null) }} />
                )}
                {mode === 'history' && (
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {!(file.snapshots ?? []).length && <li className="text-muted">Chưa có bản lưu.</li>}
                    {[...(file.snapshots ?? [])].reverse().map((s, i) => (
                      <li key={i} className="rounded-inner border border-line p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[14px]">Bản lúc {s.at}</span>
                          {can.act && <Button size="sm" onClick={() => { restoreMemory(bot.key, selected, s); announce(`Đã khôi phục ${selected} về bản lúc ${s.at} (mô phỏng).`) }}><Icon name="restore" />Khôi phục bản này</Button>}
                        </div>
                        <pre className="m-0 mt-2 max-h-40 overflow-auto font-mono text-[13.5px] leading-6 whitespace-pre-wrap text-muted">{s.content}</pre>
                      </li>
                    ))}
                  </ul>
                )}
                </Tabs>
              </>
            )}
            {!file.tooLarge && !file.deleted && <DemoBox><Button size="sm" onClick={() => simulateBotWrite(bot.key, selected)}>Bot vừa ghi vào file này</Button></DemoBox>}
          </Card>
        )}
      </div>
    </>
  )
}

function MemoryEditor({ file, path, edit, conflict, onChange, onRebase, onReload }) {
  const value = edit?.content ?? file.content
  const tooBig = new Blob([value]).size > MEMORY_LIMIT
  return (
    <div className="grid gap-3">
      {conflict && (
        <div className="grid gap-2 rounded-inner border border-warn-line bg-warn-bg p-4 text-warn" role="alert">
          <p className="m-0 font-medium">Bot đã ghi {path} sau khi bạn mở. Bản server mới:</p>
          <pre className="m-0 max-h-40 overflow-auto font-mono text-[13.5px] leading-6 whitespace-pre-wrap">{file.content}</pre>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onRebase}>Giữ nội dung của tôi trên nền bản mới</Button>
            <Button size="sm" variant="ghost" onClick={onReload}>Bỏ thay đổi, dùng bản server</Button>
          </div>
        </div>
      )}
      <TextArea aria-label={`Sửa ${path}`} aria-invalid={tooBig} rows={14} value={value} onChange={e => onChange(e.target.value)} />
      <p className={cx('m-0 text-[14px] tabular-nums', tooBig ? 'text-neg' : 'text-muted')}>{(new Blob([value]).size / 1024).toFixed(1)} KB / 1024 KB</p>
    </div>
  )
}

/* ======================================================================
 * T02. Thêm trợ lý / Onboard: Cán bộ (có sẵn · mới · hàng loạt từ Excel) → Agent/phiên bản → Xem lại & tạo
 * ====================================================================== */

const EMPTY_STAFF = { salutation: '', username: '', staffId: '', fullName: '', email: '', phone: '', dept: '', role: '', title: '', password: '' }
const DEPT_OPTIONS = Object.entries(UNITS).flatMap(([unit, depts]) => depts.map(d => ({ value: `${unit}|${d}`, label: `${d} · ${unit}` })))

/** Lỗi từng trường của form cán bộ mới. Chỉ hiện sau khi người dùng rời trường hoặc bấm gửi. */
function staffErrors(f, fleet, tenantId) {
  const phone = f.phone.replace(/\s+/g, '')
  const account = f.username.includes('.') ? f.username : `${f.username}.${accountSuffix(tenantId)}`
  return {
    salutation: !f.salutation && 'Chọn danh xưng.',
    username: !f.username.trim() ? 'Nhập tên người dùng.' : !/^[a-z0-9._-]+$/.test(f.username) ? 'Chỉ chữ thường không dấu, số, dấu chấm, gạch nối.' : fleet.some(b => b.account === account) && 'Tài khoản này đã có trợ lý.',
    staffId: !f.staffId.trim() ? 'Nhập mã cán bộ.' : !/^[A-Z0-9]{12}$/.test(f.staffId) ? 'Mã cán bộ gồm đúng 12 ký tự chữ in hoa hoặc số.' : fleet.some(b => b.staff?.staffId === f.staffId) && 'Mã cán bộ đã gắn với một trợ lý khác.',
    fullName: !f.fullName.trim() && 'Nhập họ và tên.',
    email: f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) && 'Email chưa đúng định dạng.',
    phone: f.phone && !/^0\d{9,10}$/.test(phone) && 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.',
    dept: !f.dept && 'Chọn phòng ban.',
    role: !f.role && 'Chọn vai trò.',
    title: !f.title.trim() && 'Nhập chức danh.',
    password: !f.password ? 'Nhập mật khẩu tạm thời.' : f.password.length < 8 && 'Mật khẩu tạm thời có ít nhất 8 ký tự.',
  }
}
function personFrom(f, tenantId) {
  const [unit, dept] = f.dept.split('|')
  return {
    name: f.fullName.trim(), tenant: tenantId, account: f.username.includes('.') ? f.username : `${f.username}.${accountSuffix(tenantId)}`,
    staff: { fullName: f.fullName.trim(), staffId: f.staffId, unit, dept, role: f.role, title: f.title.trim(), status: 'active', onboardedAt: '07/12', onboardedDays: 0, salutation: f.salutation },
  }
}

function NewStaffForm({ form, setForm, errors, touched, setTouched, tenantId }) {
  const field = (k, label, input, { optional, hint } = {}) => {
    const err = touched[k] ? errors[k] : null
    return (
      <Field label={<>{label}{optional ? <span className="font-normal text-muted"> (không bắt buộc)</span> : ''}</>} id={`ns-${k}`} hint={hint} error={err || null}>
        {input({ id: `ns-${k}`, 'aria-invalid': !!err || undefined, 'aria-describedby': err ? `ns-${k}-error` : hint ? `ns-${k}-hint` : undefined, onBlur: () => setTouched(t => ({ ...t, [k]: true })) })}
      </Field>
    )
  }
  const text = (k, extra = {}) => p => <TextInput {...p} {...extra} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.currentTarget.value }))} />
  const select = (k, data, placeholder) => p => (
    <Select {...p} className="w-full" data={[{ value: '', label: placeholder }, ...data]} value={form[k]}
      onChange={e => { setForm(f => ({ ...f, [k]: e.target.value })); setTouched(t => ({ ...t, [k]: true })) }} />
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field('salutation', 'Danh xưng', select('salutation', SALUTATIONS.map(v => ({ value: v, label: v })), 'Chọn danh xưng'))}
      {field('fullName', 'Họ và tên', text('fullName', { autoComplete: 'off' }))}
      {field('username', 'Tên người dùng', text('username', { placeholder: 'vd. nva', autoComplete: 'off', spellCheck: false }), { hint: tenantId ? `Tài khoản sẽ là <tên>.${accountSuffix(tenantId)} nếu không ghi đuôi.` : undefined })}
      {field('staffId', 'Mã cán bộ', text('staffId', { placeholder: 'vd. ABCD1234EF56', maxLength: 12, autoComplete: 'off', spellCheck: false, className: 'font-mono' }), { hint: '12 ký tự chữ in hoa hoặc số.' })}
      {field('email', 'Email công vụ', text('email', { type: 'email', placeholder: 'ten@hanoi.gov.vn', autoComplete: 'off' }), { optional: true })}
      {field('phone', 'Số điện thoại', text('phone', { type: 'tel', placeholder: '09xx xxx xxx', autoComplete: 'off' }), { optional: true })}
      {field('dept', 'Phòng ban', select('dept', DEPT_OPTIONS, 'Chọn phòng ban'))}
      {field('role', 'Vai trò', select('role', STAFF_ROLES.map(v => ({ value: v, label: v })), 'Chọn vai trò'))}
      {field('title', 'Chức danh', text('title', { placeholder: 'vd. Chuyên viên Vận hành', autoComplete: 'off' }))}
      {field('password', 'Mật khẩu tạm thời', p => (
        <PasswordInput {...p} value={form.password} autoComplete="new-password" error={(touched.password && !!errors.password) || undefined}
          visibilityToggleButtonProps={{ 'aria-label': 'Hiện hoặc ẩn mật khẩu' }} onChange={e => setForm(f => ({ ...f, password: e.currentTarget.value }))} />
      ), { hint: 'Cán bộ phải đổi ở lần đăng nhập đầu. Gửi mật khẩu qua kênh an toàn, không qua chat.' })}
    </div>
  )
}

export function Onboard() {
  const { can, agents, fleet, events, changeTab, onboard, completeOnboard, account, sources, mode, setFilter, startAdBatch, scoped, tenant: myTenant } = useApp()
  const [source, setSource] = useState('existing')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState(null)
  const [form, setForm] = useState(EMPTY_STAFF)
  const [touched, setTouched] = useState({})
  const [file, setFile] = useState(null)
  const [threads, setThreads] = useState('3')
  const [agentCode, setAgentCode] = useState('')
  const [version, setVersion] = useState('')
  const [sentId, setSentId] = useState(null)
  const matches = useMemo(() => STAFF_DIRECTORY.filter(p => (!scoped || p.tenant === myTenant) && includesText(`${p.name} ${p.account}`, query)), [query, scoped, myTenant])
  // Tenant của lần Onboard: tài khoản tenant dùng tenant của mình; tài khoản tổng theo cán bộ có sẵn hoặc theo Agent đã chọn.
  const pickedAgent = agentOf(agents, agentCode)
  const obTenant = scoped ? myTenant : source === 'existing' && picked ? picked.tenant : pickedAgent?.tenant ?? ''
  const agentChoices = obTenant ? agents.filter(a => agentServes(a, obTenant)) : agents
  const errors = staffErrors(form, fleet, obTenant || 'tenant')
  const formValid = !Object.values(errors).some(Boolean)
  const person = source === 'existing' ? picked : source === 'new' && formValid && obTenant ? personFrom(form, obTenant) : null
  const existing = source === 'existing' && person && fleet.find(b => b.account === person.account)
  const pendingFor = person && events.find(e => e.onboard?.person.account === person.account && e.status === 'pending')
  const agent = agentOf(agents, agentCode)
  const sent = sentId && events.find(e => e.id === sentId)
  const harborOk = sources.harbor === 'ok'

  if (!can.act) return <PermissionNote title="Thêm trợ lý" text="Onboard dành cho vai trò vận hành (AGENT phần 2)." />
  if (mode) return <AdBatchView id={mode} />
  const pickAgent = code => { setAgentCode(code); setVersion(latestReady(agentOf(agents, code))?.name ?? '') } // điền sẵn bản mới nhất một lần
  const agentReady = agent && version && harborOk
  const ready = source === 'excel' ? file && agentReady : person && !existing && !pendingFor && agentReady
  const send = () => {
    if (source === 'new' && !formValid) { setTouched(Object.fromEntries(Object.keys(EMPTY_STAFF).map(k => [k, true]))); return }
    if (!ready) return
    if (source === 'excel') { const id = startAdBatch({ fileName: file.name, threads: Number(threads), agent: agentCode, version }, account); setFilter('mode', id); return }
    setSentId(onboard({ person, agent: agentCode, version }, account))
    setForm(f => ({ ...f, password: '' })) // không giữ mật khẩu tạm thời sau khi gửi
  }
  const hint = source === 'excel' ? (!file ? 'Chọn file Excel.' : !agent ? 'Chọn Agent.' : !harborOk ? 'Chờ Harbor.' : 'Chọn phiên bản.')
    : source === 'new' && !formValid ? 'Điền đủ thông tin cán bộ.' : !person ? 'Chọn cán bộ.' : existing ? 'Cán bộ đã có trợ lý.' : pendingFor ? 'Đang có Onboard cho cán bộ này.' : !agent ? 'Chọn Agent.' : !harborOk ? 'Chờ Harbor.' : 'Chọn phiên bản.'

  return (
    <>
      <PageTitle title="Thêm trợ lý" back={{ label: 'Về danh sách trợ lý', onClick: () => changeTab('assistants') }} />
      {sent ? (
        <Card className="grid gap-4 p-6" role="status" aria-live="polite">
          <h2 className="m-0 text-[18px] font-medium">Onboard {sent.target}</h2>
          <KeyValues rows={[['Kết quả', <ResultStatus status={sent.status} />], ['Agent', <span><Mono>{sent.onboard.agent}</Mono> · {sent.onboard.version}</span>], ['Mô tả', sent.detail], ['Mã quy trình', <span className="flex items-center gap-2"><Mono>onboard-{sent.id}</Mono><CopyButton text={`onboard-${sent.id}`} label="Sao chép mã quy trình" /></span>]]} />
          <div className="flex flex-wrap gap-2">
            {sent.status === 'success' && <Button variant="dark" onClick={() => changeTab('assistant', { id: sent.onboard.key })}>Mở trợ lý</Button>}
            <Button onClick={() => changeTab('activity')}>Xem trong Hoạt động</Button>
            <Button variant="ghost" onClick={() => { setSentId(null); setPicked(null); setForm(EMPTY_STAFF); setTouched({}) }}>Thêm trợ lý khác</Button>
          </div>
          {sent.status === 'pending' && <DemoBox><Button size="sm" onClick={() => completeOnboard(sent.id)}>Onboard hoàn tất</Button></DemoBox>}
        </Card>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="grid gap-6">
            <Card className="grid gap-4 p-6">
              <h2 className="m-0 text-[18px] font-medium">1. Cán bộ</h2>
              <Segments label="Nguồn cán bộ" value={source} onChange={v => setSource(v || 'existing')} options={[
                { value: 'existing', label: 'Có sẵn' }, { value: 'new', label: 'Thêm mới' }, { value: 'excel', label: 'Từ Excel' },
              ]} />
              {source === 'existing' && <>
                <SearchInput label="Tìm cán bộ" placeholder="Họ tên hoặc tài khoản" value={query} onChange={e => setQuery(e.target.value)} />
                <ul className="m-0 grid list-none gap-1 p-0" aria-label="Kết quả tìm cán bộ">
                  {matches.map(p => (
                    <li key={p.account}>
                      <button type="button" aria-pressed={picked?.account === p.account} onClick={() => setPicked(p)}
                        className={cx('press flex w-full items-center justify-between gap-3 rounded-inner border px-4 py-2.5 text-left', picked?.account === p.account ? 'border-accent bg-hover' : 'border-line hover:bg-hover')}>
                        <span><span className="block font-medium">{p.name}</span><span className="block text-[14px] text-muted">{p.account}</span></span>
                        {fleet.some(b => b.account === p.account) && <span className="text-[14px] text-muted">Đã có trợ lý</span>}
                      </button>
                    </li>
                  ))}
                  {!matches.length && <li className="px-1 text-[14px] text-muted">Không thấy cán bộ. Chọn “Cán bộ mới” để nhập thông tin.</li>}
                </ul>
                {existing && <InlineError title={`${picked.name} đã có trợ lý`} detail="Không tạo bản thứ hai. Mở trợ lý hiện có nếu cần Upgrade hoặc Repair." />}
                {existing && <Button className="justify-self-start" onClick={() => changeTab('assistant', { id: existing.key })}>Mở trợ lý hiện có</Button>}
              </>}
              {source === 'new' && <NewStaffForm form={form} setForm={setForm} errors={errors} touched={touched} setTouched={setTouched} tenantId={obTenant} />}
              {source === 'excel' && <ExcelPicker file={file} setFile={setFile} threads={threads} setThreads={setThreads} />}
              {pendingFor && <InlineError title="Đang có thao tác Onboard cho cán bộ này" detail={`Bắt đầu lúc ${eventTime(pendingFor)}. Chờ kết quả trước khi gửi lại.`} />}
            </Card>
            <Card className="grid gap-3 p-6">
              <h2 className="m-0 text-[18px] font-medium">2. Agent và phiên bản</h2>
              {!harborOk && <InlineError title="Không tải được phiên bản từ Harbor" detail="Thông tin cán bộ vẫn được giữ. Thử lại sau; không tự chọn image theo hậu tố tài khoản." />}
              <Field label="Agent" id="ob-agent" hint={source === 'excel' ? 'Áp dụng cho mọi cán bộ trong file. Không suy ra Agent từ hậu tố tài khoản.' : 'Bắt buộc. Không suy ra Agent từ hậu tố tài khoản.'}>
                <Select label="Agent" id="ob-agent" value={agentCode} onChange={e => pickAgent(e.target.value)} className="w-full">
                  <option value="">Chọn Agent</option>
                  {agentChoices.map(a => <option key={a.code} value={a.code} disabled={!readyVersions(a).length}>{a.name}{!scoped && !obTenant ? ` · ${TENANTS[a.tenant]?.short ?? ''}` : ''}{!readyVersions(a).length ? ' (chưa có phiên bản)' : ''}</option>)}
                </Select>
              </Field>
              {agent && (
                <Field label="Phiên bản" id="ob-version" hint="Mặc định bản mới nhất hợp lệ, điền một lần; có build mới trong lúc điền form cũng không tự đổi.">
                  <Select label="Phiên bản" id="ob-version" value={version} onChange={e => setVersion(e.target.value)} className="w-full" disabled={!harborOk}>
                    {readyVersions(agent).map(v => <option key={v.name} value={v.name}>{v.name} · build {v.at}</option>)}
                  </Select>
                </Field>
              )}
            </Card>
          </div>
          <Card className="grid gap-4 p-6 lg:sticky lg:top-6">
            <h2 className="m-0 text-[18px] font-medium">3. Xem lại và tạo</h2>
            <KeyValues labelWidth="96px" rows={[
              source === 'excel'
                ? ['File', file ? <span className="[overflow-wrap:anywhere]">{file.name} · {threads} luồng</span> : <span className="text-muted">Chưa chọn</span>]
                : ['Cán bộ', person ? `${person.name} (${person.account})` : <span className="text-muted">{source === 'new' ? 'Chưa điền đủ' : 'Chưa chọn'}</span>],
              source === 'new' && person && ['Đơn vị', `${person.staff.dept} · ${person.staff.unit}`],
              ['Agent', agent ? agent.name : <span className="text-muted">Chưa chọn</span>],
              ['Phiên bản', version || <span className="text-muted">—</span>],
              ['Tenant', obTenant ? <span>{TENANTS[obTenant].name} · namespace <Mono>{TENANTS[obTenant].namespace}</Mono></span> : <span className="text-muted">Theo Agent đã chọn</span>],
            ]} />
            <Button variant="primary" disabled={!ready && source !== 'new'} onClick={send}>{source === 'excel' ? <><Icon name="upload" />Tải lên và bắt đầu Onboard</> : 'Gửi Onboard'}</Button>
            {!ready && <p className="m-0 text-[14px] text-muted">{hint}</p>}
          </Card>
        </div>
      )}
    </>
  )
}

/** Chọn file Excel LDAP/AD và số luồng. Prototype không đọc nội dung file. */
function ExcelPicker({ file, setFile, threads, setThreads }) {
  return (
    <div className="grid gap-4">
      <Field label="File Excel danh sách cán bộ" id="ad-file" hint="Dùng file mẫu LDAP/AD. Hệ thống đọc các cột: AD Account, Họ và tên, Chức vụ, Đơn vị công tác.">
        <FileInput id="ad-file" value={file} onChange={setFile} accept=".xlsx,.xls,.csv" placeholder="Chọn file .xlsx" clearable
          leftSection={<Icon name="upload" />} aria-describedby="ad-file-hint" />
      </Field>
      <Field label="Số luồng đồng thời" id="ad-threads" hint="Số cán bộ được tạo trợ lý cùng lúc. Nhiều luồng hơn thì nhanh hơn nhưng tải hệ thống chat cao hơn.">
        <Select label="Số luồng đồng thời" id="ad-threads" value={threads} onChange={e => setThreads(e.target.value)} className="w-full" data={['1', '2', '3', '4', '5'].map(v => ({ value: v, label: `${v} luồng` }))} />
      </Field>
      <p className="m-0 flex items-start gap-1.5 text-[14px] text-muted"><Icon name="info" className="mt-0.5" />Prototype không đọc nội dung file; danh sách trong lô là dữ liệu mẫu.</p>
    </div>
  )
}

const AD_LOOK = {
  waiting: ['quiet', 'clock', 'Chờ xử lý'], running: ['run', 'clock', 'Đang chạy'], success: ['quiet', 'check', 'Thành công'],
  failed: ['neg', 'alert', 'Lỗi'], invalid: ['warn', 'alert', 'Không hợp lệ'],
}
function AdState({ item }) {
  const [tone, icon, label] = AD_LOOK[item.status]
  return <span className="flex flex-col items-start gap-0.5"><StatusText tone={tone} icon={icon}>{label}</StatusText>{item.error && <span className="text-[14px] text-muted">{item.error}</span>}</span>
}

/** Kết quả một lô Onboard từ Excel: đếm theo trạng thái, bảng từng cán bộ (8 dòng/trang). */
function AdBatchView({ id }) {
  const { adBatches, events, setFilter, advanceAdBatch } = useApp()
  const [page, setPage] = useState(1)
  const batch = adBatches[id]
  const event = events.find(e => e.id === id)
  if (!batch || !event) return <Card><EmptyNote action={<Button onClick={() => setFilter('mode', '')}>Về Thêm trợ lý</Button>}>Không tìm thấy lô này. Lô Onboard từ Excel chỉ giữ trong phiên làm việc của prototype.</EmptyNote></Card>
  const n = s => batch.items.filter(i => i.status === s).length
  return (
    <>
      <PageTitle title={`Lô ${batch.code}`} meta={<><span>{batch.fileName}</span><span aria-hidden="true">·</span><span>{batch.threads} luồng</span><span aria-hidden="true">·</span><span><Mono>{batch.agent}</Mono> {batch.version}</span><span aria-hidden="true">·</span><ResultStatus status={event.status} /></>}>
        <Button onClick={() => setFilter('mode', '')}><Icon name="back" />Về Thêm trợ lý</Button>
      </PageTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" role="status" aria-live="polite">
        {[['all', 'Tổng', batch.items.length], ['waiting', 'Chờ xử lý'], ['running', 'Đang chạy'], ['success', 'Thành công'], ['failed', 'Lỗi'], ['invalid', 'Không hợp lệ']].map(([k, label, v]) => (
          <Card key={k} className="px-5 py-4"><span className={cx('block text-[32px] leading-tight tabular-nums', k === 'failed' && n(k) && 'text-neg', k === 'invalid' && n(k) && 'text-warn')}>{v ?? n(k)}</span><span className="text-[14px] text-muted">{label}</span></Card>
        ))}
      </div>
      <Card className="p-2">
        <DataTable label="Kết quả từng cán bộ" rows={batch.items} rowKey={i => i.key} page={page} pageSize={8} onPage={setPage} unit="cán bộ"
          columns={[
            { key: 'ad', header: 'AD Account', cell: i => i.ad ? <Mono>{i.ad}</Mono> : <span className="text-muted">—</span> },
            { key: 'name', header: 'Họ và tên', cell: i => <span className="block leading-5"><span className="block font-medium">{i.name}</span><span className="block text-[14px] text-muted">{i.title}</span></span> },
            { key: 'unit', header: 'Đơn vị', cell: i => i.unit },
            { key: 'st', header: 'Trạng thái', cell: i => <AdState item={i} /> },
          ]}
          mobile={i => <MobileRow title={i.name} aside={<AdState item={i} />} meta={`${i.ad || 'Thiếu AD Account'} · ${i.unit}`} />}
        />
      </Card>
      {event.status === 'pending' && <DemoBox><Button size="sm" onClick={() => advanceAdBatch(id)}>Chạy một lượt</Button></DemoBox>}
    </>
  )
}
