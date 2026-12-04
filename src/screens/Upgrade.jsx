import { useRef, useState } from 'react'
import { useApp, agentOf, readyVersions, runningEventFor, versionIn } from '../store.jsx'
import { mcpInfo } from '../fixtures.js'
import { cx, eventTime, includesText, assistantName } from '../lib.js'
import { Checkbox } from '@mantine/core'
import { PageTitle, SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { BotStatus, Button, Card, CardHeader, Chip, DemoBox, EmptyNote, Icon, IconButton, InlineError, KeyValues, Mono, ResultStatus, SearchInput, Select, StatusText } from '../components/ui.jsx'
import { PermissionNote } from './AgentWs.jsx'

/* ======================================================================
 * T03. Cấu hình & Upgrade: chọn phiên bản đích → chọn trợ lý → xem lại → theo dõi lô.
 * API chỉ nhận image hợp lệ; không canary, không rollback tự động (AGENT phần 2).
 * ====================================================================== */

const Step = ({ n, title, children, meta, headingRef }) => (
  <Card className="grid scroll-mt-6 gap-4 p-6">
    <div><h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="m-0 text-[18px] font-medium outline-none">{n}. {title}</h2>{meta && <p className="m-0 text-[14px] text-muted">{meta}</p>}</div>
    {children}
  </Card>
)

export default function Upgrade() {
  const { can, agents, bots, events, batches, selection, setSelection, agent: agentParam, version: versionParam, setFilter, upgradeBatch, account, sources, mode, changeTab } = useApp()
  const [q, setQ] = useState('')
  const [fromAgent, setFromAgent] = useState('')
  const [fromVersion, setFromVersion] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const targetRef = useRef(null)
  const reviewRef = useRef(null)
  // Đưa người dùng tới bước cần làm tiếp: chưa có đích thì bước 1, có rồi thì bước 3 (xác nhận và Upgrade).
  const goTo = ref => { ref.current?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); ref.current?.focus({ preventScroll: true }) }
  const target = { agent: agentParam, version: versionParam }
  const targetAgent = agentOf(agents, target.agent)
  const targetVersion = versionIn(targetAgent, target.version)
  const harborOk = sources.harbor === 'ok'

  if (!can.act) return <PermissionNote title="Cấu hình & Upgrade" text="Upgrade dành cho vai trò vận hành (AGENT phần 2)." />
  if (mode) return <BatchView id={mode} />

  const rows = bots.filter(b => includesText(`${assistantName(b)} ${b.account}`, q) && (!fromAgent || b.agent === fromAgent) && (!fromVersion || b.version === fromVersion) && (!onlySelected || selection.includes(b.key)))
  const outside = selection.filter(k => !rows.some(b => b.key === k)).length
  const selectedBots = bots.filter(b => selection.includes(b.key))
  const classify = b => {
    const running = runningEventFor(events, b.key)
    if (running) return ['excluded', `Đang có ${running.action} từ ${eventTime(running)}`]
    if (b.status === 'off') return ['excluded', 'Trợ lý đã tắt']
    if (b.agent === target.agent && b.version === target.version) return ['same', 'Đã ở phiên bản đích']
    return b.agent !== target.agent ? ['agent', 'Đổi Agent'] : ['version', 'Chỉ đổi phiên bản']
  }
  const groups = selectedBots.reduce((acc, b) => { const [k] = classify(b); (acc[k] ??= []).push(b); return acc }, {})
  const valid = [...(groups.agent ?? []), ...(groups.version ?? [])]
  const olderTarget = targetVersion && selectedBots.some(b => b.agent === target.agent && Number(b.version.slice(1)) > Number(target.version.slice(1)))
  const recent = events.filter(e => batches[e.id])

  return (
    <>
      <SrTitle title="Cấu hình & Upgrade" />
      {recent.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-muted">Lô gần đây</span>
          {recent.map(e => <Button key={e.id} size="sm" onClick={() => setFilter('mode', e.id)} className="gap-3">{eventTime(e)} · {batches[e.id].items.length} trợ lý<ResultStatus status={e.status} /></Button>)}
        </div>
      )}
      <Step n={1} title="Chọn phiên bản đích" headingRef={targetRef}>
        {!harborOk && <InlineError title="Không tải được phiên bản từ Harbor" detail="Chưa chọn được đích. Lựa chọn trợ lý vẫn được giữ." />}
        <div className="flex flex-wrap gap-2">
          <Select label="Agent đích" value={target.agent} onChange={e => { const a = agentOf(agents, e.target.value); setFilter('agent', e.target.value); setFilter('version', readyVersions(a)[0]?.name ?? '') }}>
            <option value="">Chọn Agent</option>
            {agents.map(a => <option key={a.code} value={a.code} disabled={!readyVersions(a).length}>{a.name}{!readyVersions(a).length ? ' (chưa có phiên bản)' : ''}</option>)}
          </Select>
          {targetAgent && (
            <Select label="Phiên bản đích" value={target.version} onChange={e => setFilter('version', e.target.value)} disabled={!harborOk}>
              {readyVersions(targetAgent).map(v => <option key={v.name} value={v.name}>{v.name} · build {v.at}</option>)}
            </Select>
          )}
        </div>
        {targetVersion && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-inner bg-ground/60 px-4 py-3">
            <span className="text-[15px]"><Mono>{target.agent}</Mono> {target.version} · build {targetVersion.at} · model {targetVersion.model} · MCP {targetVersion.mcp.map(id => mcpInfo(id)?.name ?? id).join(', ')}</span>
            <IconButton size="sm" icon="arrow" label="Xem cấu hình phiên bản đích" onClick={() => changeTab('agent', { id: target.agent, version: target.version })} />
          </div>
        )}
      </Step>

      <Step n={2} title="Chọn trợ lý">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput label="Tìm trợ lý để chọn" placeholder="Tên trợ lý hoặc tài khoản" value={q} onChange={e => setQ(e.target.value)} className="w-full sm:w-64" />
          <Select label="Agent hiện tại" value={fromAgent} onChange={e => { setFromAgent(e.target.value); setFromVersion('') }}>
            <option value="">Mọi Agent hiện tại</option>
            {[...new Set(bots.map(b => b.agent))].map(a => <option key={a} value={a}>{a}</option>)}
          </Select>
          {fromAgent && <Select label="Phiên bản hiện tại" value={fromVersion} onChange={e => setFromVersion(e.target.value)}><option value="">Mọi phiên bản</option>{[...new Set(bots.filter(b => b.agent === fromAgent).map(b => b.version))].map(v => <option key={v} value={v}>{v}</option>)}</Select>}
          <Chip selected={onlySelected} onClick={() => setOnlySelected(o => !o)}>Chỉ xem đã chọn</Chip>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[15px]" aria-live="polite">
          <strong className="font-medium tabular-nums">{selection.length}</strong> trợ lý đã chọn{outside > 0 && <span className="text-muted">· {outside} ngoài bộ lọc hiện tại</span>}
          <span className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setSelection(s => [...new Set([...s, ...rows.slice(0, 25).map(b => b.key)])])}>Chọn trang này</Button>
            <Button size="sm" disabled title="API chưa xác nhận chọn toàn bộ theo bộ lọc">Chọn tất cả {rows.length} kết quả</Button>
            {selection.length > 0 && <Button size="sm" variant="ghost" onClick={() => setSelection([])}>Bỏ chọn</Button>}
          </span>
        </div>
        <div className="rounded-inner border border-line p-1">
          <DataTable label="Trợ lý có thể Upgrade" rows={rows} rowKey={b => b.key} page={1} pageSize={25} onPage={() => {}} unit="trợ lý"
            empty={<EmptyNote>Không có trợ lý phù hợp bộ lọc.</EmptyNote>}
            select={{ header: <span className="sr-only">Chọn</span>, label: b => `Chọn ${assistantName(b)}`, isSelected: b => selection.includes(b.key), toggle: (b, on) => setSelection(s => on ? [...new Set([...s, b.key])] : s.filter(k => k !== b.key)) }}
            columns={[
              { key: 'who', header: 'Trợ lý', className: 'max-w-0 w-[34%]', cell: b => <IdentityCell mono title={assistantName(b)} sub={b.account} pressed={selection.includes(b.key)} label={`${selection.includes(b.key) ? 'Bỏ chọn' : 'Chọn'} ${assistantName(b)}`}
                onOpen={() => setSelection(s => s.includes(b.key) ? s.filter(k => k !== b.key) : [...s, b.key])} /> },
              { key: 'cur', header: 'Hiện tại', cell: b => <span><Mono>{b.agent}</Mono> · {b.version}</span> },
              { key: 'st', header: 'Trạng thái', cell: b => <BotStatus status={b.status} /> },
              { key: 'note', header: 'Ghi chú', cell: b => target.version ? <span className="text-[14px] text-muted">{classify(b)[1]}</span> : null },
            ]}
            mobile={b => (
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                <Checkbox aria-label={`Chọn ${assistantName(b)}`} checked={selection.includes(b.key)} onChange={e => { const on = e.currentTarget.checked; setSelection(s => on ? [...new Set([...s, b.key])] : s.filter(k => k !== b.key)) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[14px] font-semibold">{assistantName(b)}</span>
                  <span className="block truncate text-[14px] text-muted">{b.agent} · {b.version}{target.version ? ` · ${classify(b)[1]}` : ''}</span>
                </span>
              </label>
            )}
          />
        </div>
      </Step>

      <Step n={3} title="Xem lại và Upgrade" headingRef={reviewRef}>
        {!targetVersion || !selection.length ? <p className="m-0 text-[15px] text-muted">{!targetVersion ? 'Chọn phiên bản đích.' : 'Chọn ít nhất một trợ lý.'}</p> : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              {[['agent', 'Đổi Agent'], ['version', 'Chỉ đổi phiên bản'], ['same', 'Đã ở đích (bỏ qua)'], ['excluded', 'Bị loại']].map(([k, label]) => (
                <div key={k} className="rounded-inner bg-ground/60 px-4 py-3"><span className="block text-[28px] leading-tight tabular-nums">{groups[k]?.length ?? 0}</span><span className="text-[14px] text-muted">{label}</span></div>
              ))}
            </div>
            {[...new Set(valid.map(b => `${b.agent} ${b.version}`))].map(from => (
              <p key={from} className="m-0 text-[15px]"><Mono>{from}</Mono> → <Mono>{target.agent} {target.version}</Mono>: {valid.filter(b => `${b.agent} ${b.version}` === from).length} trợ lý</p>
            ))}
            {(groups.excluded ?? []).length > 0 && <ul className="m-0 grid gap-1 pl-5 text-[14px] text-muted">{groups.excluded.map(b => <li key={b.key}>{assistantName(b)}: {classify(b)[1]}</li>)}</ul>}
            <ul className="m-0 grid gap-1 pl-5 text-[15px]">
              <li>Mỗi trợ lý được khởi tạo lại với image đích; cán bộ có thể bị gián đoạn trong lúc chuyển.</li>
              {olderTarget && <li>Quay về phiên bản cũ là một lần Upgrade, không phải rollback tự động. Image legacy có thể không khôi phục <Mono>openclaw.json</Mono>.</li>}
              <li>Backend kiểm lại quyền, phiên bản và tranh chấp khi gửi; tập cuối có thể khác nếu có thay đổi.</li>
            </ul>
            <Checkbox checked={confirmed} onChange={e => setConfirmed(e.currentTarget.checked)} label={`Tôi đã xem tập ${valid.length} trợ lý sẽ Upgrade`} classNames={{ label: 'text-[15px]' }} />
            <Button variant="primary" className="justify-self-start" disabled={!valid.length || !confirmed || !harborOk}
              onClick={() => { const id = upgradeBatch({ target, keys: valid.map(b => b.key) }, account); setSelection([]); setConfirmed(false); setFilter('mode', id) }}>
              <Icon name="upgrade" />Upgrade {valid.length} trợ lý
            </Button>
          </>
        )}
      </Step>

      {selection.length > 0 && (
        <div role="region" aria-label="Trợ lý đã chọn để Upgrade" className="motion-enter sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-panel border border-line bg-surface px-5 py-3 shadow-[0_16px_40px_-16px_rgb(6_13_32/0.35)]">
          <span className="min-w-0 flex-1 text-[15px]">
            <strong className="font-medium tabular-nums">{selection.length}</strong> trợ lý đã chọn
            {targetVersion ? <> → <Mono>{target.agent}</Mono> {target.version}</> : <span className="text-muted"> · chưa chọn phiên bản đích</span>}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setSelection([])}>Bỏ chọn</Button>
          {targetVersion
            ? <Button size="sm" variant="primary" onClick={() => goTo(reviewRef)}><Icon name="upgrade" />Xem lại và Upgrade</Button>
            : <Button size="sm" variant="dark" onClick={() => goTo(targetRef)}>Chọn phiên bản đích</Button>}
        </div>
      )}
    </>
  )
}

/* ---------- Bước 4: theo dõi lô (mở lại được từ Hoạt động khi có batch ID) ---------- */

function BatchView({ id }) {
  const { batches, events, bots, fleet, setFilter, resolveBatch, openPanel, changeTab } = useApp()
  const batch = batches[id]
  const event = events.find(e => e.id === id)
  if (!batch || !event) return <Card><EmptyNote action={<Button onClick={() => setFilter('mode', '')}>Về Cấu hình & Upgrade</Button>}>Không tìm thấy lô này.</EmptyNote></Card>
  const n = s => batch.items.filter(i => i.status === s).length
  const botOf = key => bots.find(b => b.key === key) ?? fleet.find(b => b.key === key)
  return (
    <>
      <PageTitle title={`Lô Upgrade ${eventTime(event)}`} meta={<><span><Mono>{batch.target.agent}</Mono> {batch.target.version}</span><span aria-hidden="true">·</span><span>{event.actor}</span><span aria-hidden="true">·</span><ResultStatus status={event.status} /></>}>
        <Button onClick={() => setFilter('mode', '')}><Icon name="back" />Về Cấu hình & Upgrade</Button>
      </PageTitle>
      <div className="grid gap-3 sm:grid-cols-3" role="status" aria-live="polite">
        {[['success', 'Hoàn tất'], ['pending', 'Đang chạy'], ['failed', 'Lỗi']].map(([k, label]) => (
          <Card key={k} className="px-6 py-4"><span className={cx('block text-[36px] leading-tight tabular-nums', k === 'failed' && n(k) && 'text-neg')}>{n(k)}</span><span className="text-[14px] text-muted">{label} / {batch.items.length}</span></Card>
        ))}
      </div>
      <Card className="p-2">
        <DataTable label="Kết quả từng trợ lý" rows={batch.items} rowKey={i => i.bot}
          columns={[
            { key: 'who', header: 'Trợ lý', cell: i => { const b = botOf(i.bot); return <IdentityCell mono title={b ? assistantName(b) : i.bot} sub={b?.account} onOpen={b ? () => openPanel('bot', b.key) : undefined} /> } },
            { key: 'res', header: 'Kết quả', cell: i => <ResultStatus status={i.status} /> },
            { key: 'err', header: 'Lỗi', cell: i => i.error ? <span className="text-[14px] text-neg">{i.error}</span> : <span className="text-muted">—</span> },
          ]}
          mobile={i => <MobileRow title={botOf(i.bot) ? assistantName(botOf(i.bot)) : i.bot} aside={<ResultStatus status={i.status} />} meta={i.error ?? ''} onOpen={() => changeTab('assistant', { id: i.bot })} />}
        />
      </Card>
      {event.status === 'pending' && <DemoBox><Button size="sm" onClick={() => resolveBatch(id)}>Trả kết quả lô</Button></DemoBox>}
    </>
  )
}
