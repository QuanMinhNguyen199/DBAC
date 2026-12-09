import { useRef, useState } from 'react'
import { useApp, agentOf, readyVersions, runningEventFor, versionIn } from '../store.jsx'
import { mcpInfo } from '../fixtures.js'
import { agentText, cx, eventTime, flashAttention, includesText, assistantName, scrollIntoViewAsync, staffSub, staffTitle } from '../lib.js'
import { LEGACY_FILTER, UnitCell } from './Agents.jsx'
import { Checkbox } from '@mantine/core'
import { PageTitle, SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow, usePageSize, usePaging } from '../components/DataTable.jsx'
import { BotStatus, Button, Card, CardHeader, Chip, DemoBox, EmptyNote, Field, Icon, IconButton, InlineError, KeyValues, Mono, ResultStatus, SearchInput, Select, StatusText, TextInput } from '../components/ui.jsx'
import { PermissionNote } from './AgentWs.jsx'
import { TENANTS, TENANT_IDS, agentServes } from '../tenant.js'

/* ======================================================================
 * T03. Cấu hình & Upgrade: chọn phiên bản đích → chọn trợ lý → xem lại → theo dõi lô.
 * API chỉ nhận image hợp lệ; không canary, không rollback tự động (AGENT phần 2).
 * ====================================================================== */

/** Số trợ lý Upgrade cùng lúc tối đa (quyết định người dùng 08/12/2026). */
const MAX_THREADS = 5

const Step = ({ n, title, children, meta, headingRef, className }) => (
  <Card className={cx('grid scroll-mt-6 gap-4 p-6', className)}>
    <div><h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="m-0 text-[18px] font-medium outline-none">{n}. {title}</h2>{meta && <p className="m-0 text-[14px] text-muted">{meta}</p>}</div>
    {children}
  </Card>
)

export default function Upgrade() {
  const { can, agents, bots: allBots, events, batches, selection, setSelection, agent: agentParam, version: versionParam, setFilter, upgradeBatch, account, sources, mode, changeTab, scoped, tenant: myTenant } = useApp()
  // Phiên bản đích theo tenant: tài khoản tenant chỉ thấy Agent của mình; tài khoản tổng chọn tenant trước rồi mới chọn Agent.
  const [pickTenant, setPickTenant] = useState('')
  const upTenant = scoped ? myTenant : (pickTenant || agentOf(agents, agentParam)?.tenant || '')
  const tenantAgents = upTenant ? agents.filter(a => agentServes(a, upTenant)) : []
  const bots = upTenant ? allBots.filter(b => b.tenant === upTenant) : allBots
  const [threads, setThreads] = useState(String(MAX_THREADS))
  const threadsError = !/^\d+$/.test(threads) || Number(threads) < 1 ? 'Nhập một số nguyên từ 1 trở lên.' : Number(threads) > MAX_THREADS ? `Tối đa ${MAX_THREADS} luồng.` : null
  const [q, setQ] = useState('')
  const [fromAgent, setFromAgent] = useState('')
  const [fromVersion, setFromVersion] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const [page, setPage] = useState(1)
  const sizing = usePageSize('upgrade-pick')
  const [confirmed, setConfirmed] = useState(false)
  const targetRef = useRef(null)
  const reviewRef = useRef(null)
  const pickRef = useRef(null)   // ô chọn Agent/phiên bản đích (bước 1)
  const actRef = useRef(null)    // ô xác nhận + nút Upgrade (bước 3)
  const scrollId = useRef(0)
  // Đưa người dùng tới đúng chỗ thao tác tiếp: chưa có đích thì ô chọn Agent, có rồi thì ô xác nhận/nút Upgrade.
  // Cuộn xong mới sáng viền và chuyển focus (preventScroll để không cuộn lần hai).
  const goTo = async (box, fallback) => {
    const el = box.current ?? fallback.current
    if (!el) return
    const id = ++scrollId.current
    await scrollIntoViewAsync(el, { behavior: 'smooth', block: 'center' })
    if (id !== scrollId.current) return
    const control = box.current?.querySelector('input:not([type=hidden]):not(:disabled), button:not(:disabled)')
    ;(control ?? fallback.current)?.focus({ preventScroll: true })
    if (box.current) flashAttention(box.current)
  }
  const target = { agent: agentParam, version: versionParam }
  const targetAgent = agentOf(agents, target.agent)
  const targetVersion = versionIn(targetAgent, target.version)
  const harborOk = sources.harbor === 'ok'

  if (!can.act) return <PermissionNote title="Cấu hình & Upgrade" text="Upgrade cần vai trò Vận hành. Liên hệ quản trị viên AOC của đơn vị để được cấp quyền." />
  if (mode) return <BatchView id={mode} />

  const rows = bots.filter(b => includesText(`${staffTitle(b)} ${staffSub(b)} ${assistantName(b)} ${b.account}`, q) && (!fromAgent || (fromAgent === LEGACY_FILTER ? !!b.legacy : b.agent === fromAgent)) && (!fromVersion || b.version === fromVersion) && (!onlySelected || selection.includes(b.key)))
  const outside = selection.filter(k => !rows.some(b => b.key === k)).length
  // Bộ lọc đổi thì trang hiện tại có thể vượt số trang: kẹp lại thay vì hiện trang rỗng.
  const pageCount = Math.max(1, Math.ceil(rows.length / sizing.pageSize)), curPage = Math.min(page, pageCount)
  const pageRows = rows.slice((curPage - 1) * sizing.pageSize, curPage * sizing.pageSize)
  const selectedBots = allBots.filter(b => selection.includes(b.key))
  const classify = b => {
    const running = runningEventFor(events, b.key)
    if (running) return ['excluded', `Đang có ${running.action} từ ${eventTime(running)}`]
    if (b.status === 'off') return ['excluded', 'Trợ lý đã tắt']
    if (upTenant && b.tenant !== upTenant) return ['excluded', 'Khác tenant của phiên bản đích']
    if (b.agent === target.agent && b.version === target.version) return ['same', 'Đã ở phiên bản đích']
    if (b.legacy) return ['agent', 'Từ bản cũ sang Agent']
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="grid min-w-0 gap-6">
      <Step n={1} title="Chọn phiên bản đích" headingRef={targetRef}>
        {!harborOk && <InlineError title="Không tải được phiên bản từ Harbor" detail="Chưa chọn được đích. Lựa chọn trợ lý vẫn được giữ." />}
        <div ref={pickRef} className="attn flex max-w-full flex-wrap gap-2 justify-self-start rounded-control">
          {!scoped && (
            <Select label="Tenant" value={upTenant} onChange={e => {
              const t = e.target.value
              setPickTenant(t); setFilter('agent', ''); setFilter('version', ''); setFromAgent(''); setFromVersion('')
              setSelection(sel => sel.filter(k => allBots.find(b => b.key === k)?.tenant === t))
            }}>
              <option value="">Chọn tenant</option>
              {TENANT_IDS.map(id => <option key={id} value={id}>{TENANTS[id].name}</option>)}
            </Select>
          )}
          {upTenant ? (
            <Select label="Agent đích" value={target.agent} onChange={e => { const a = agentOf(agents, e.target.value); setFilter('agent', e.target.value); setFilter('version', readyVersions(a)[0]?.name ?? '') }}>
              <option value="">Chọn Agent</option>
              {tenantAgents.map(a => <option key={a.code} value={a.code} disabled={!readyVersions(a).length}>{a.name}{!readyVersions(a).length ? ' (chưa có phiên bản)' : ''}</option>)}
            </Select>
          ) : null}
          {targetAgent && (
            <Select label="Phiên bản đích" value={target.version} onChange={e => setFilter('version', e.target.value)} disabled={!harborOk}>
              {readyVersions(targetAgent).map(v => <option key={v.name} value={v.name}>{v.name} · build {v.at}</option>)}
            </Select>
          )}
        </div>
        {targetVersion && (
          <div className="row-click flex flex-wrap items-center justify-between gap-3 rounded-inner bg-ground/60 px-4 py-3">
            <span className="text-[15px]"><Mono>{target.agent}</Mono> {target.version} · build {targetVersion.at} · model {targetVersion.model} · MCP {targetVersion.mcp.map(id => mcpInfo(id)?.name ?? id).join(', ')}</span>
            <IconButton size="sm" icon="arrow" label="Xem cấu hình phiên bản đích" cardLink onClick={() => changeTab('agent', { id: target.agent, version: target.version })} />
          </div>
        )}
      </Step>

      <Step n={2} title="Chọn trợ lý">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput label="Tìm trợ lý để chọn" placeholder="Họ tên hoặc mã cán bộ" value={q} onChange={e => { setQ(e.target.value); setPage(1) }} className="w-full sm:w-64" />
          <Select label="Agent hiện tại" value={fromAgent} onChange={e => { setFromAgent(e.target.value); setFromVersion('') }}>
            <option value="">Mọi Agent hiện tại</option>
            {[...new Set(bots.map(b => b.agent).filter(Boolean))].map(a => <option key={a} value={a}>{a}</option>)}
            {bots.some(b => b.legacy) && <option value={LEGACY_FILTER}>Bản cũ, chưa đóng gói theo Agent</option>}
          </Select>
          {fromAgent && fromAgent !== LEGACY_FILTER && <Select label="Phiên bản hiện tại" value={fromVersion} onChange={e => setFromVersion(e.target.value)}><option value="">Mọi phiên bản</option>{[...new Set(bots.filter(b => b.agent === fromAgent).map(b => b.version))].map(v => <option key={v} value={v}>{v}</option>)}</Select>}
          <Chip selected={onlySelected} onClick={() => setOnlySelected(o => !o)}>Chỉ xem đã chọn</Chip>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[15px]" aria-live="polite">
          <strong className="font-medium tabular-nums">{selection.length}</strong> trợ lý đã chọn{outside > 0 && <span className="text-muted">· {outside} ngoài bộ lọc hiện tại</span>}
          <span className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setSelection(s => [...new Set([...s, ...pageRows.map(b => b.key)])])}>Chọn trang này</Button>
            {selection.length > 0 && <Button size="sm" variant="ghost" onClick={() => setSelection([])}>Bỏ chọn</Button>}
          </span>
        </div>
        <div className="rounded-inner border border-line p-1">
          <DataTable label="Trợ lý có thể Upgrade" rows={rows} rowKey={b => b.key} page={curPage} {...sizing} onPage={setPage} unit="trợ lý"
            empty={<EmptyNote>Không có trợ lý phù hợp bộ lọc.</EmptyNote>}
            select={{ header: <span className="sr-only">Chọn</span>, label: b => `Chọn ${staffTitle(b)}`, isSelected: b => selection.includes(b.key), toggle: (b, on) => setSelection(s => on ? [...new Set([...s, b.key])] : s.filter(k => k !== b.key)) }}
            columns={[
              { key: 'who', header: 'Cán bộ · mã cán bộ', className: 'min-w-[200px] max-w-0 w-[22%]', cell: b => <IdentityCell title={staffTitle(b)} sub={staffSub(b)} pressed={selection.includes(b.key)} label={`${selection.includes(b.key) ? 'Bỏ chọn' : 'Chọn'} ${staffTitle(b)}`}
                onOpen={() => setSelection(s => s.includes(b.key) ? s.filter(k => k !== b.key) : [...s, b.key])} /> },
              { key: 'cur', header: 'Hiện tại', className: 'min-w-[220px]', cell: b => b.legacy ? <span className="grid"><span className="text-muted">Bản cũ</span><Mono className="text-[13px] whitespace-nowrap text-muted">{b.legacy.tag}</Mono></span> : <span className="grid"><Mono className="whitespace-nowrap">{b.agent}</Mono><span className="text-[14px] text-muted">{b.version}</span></span> },
              { key: 'unit', header: 'Đơn vị · phòng ban', className: 'max-w-[200px]', cell: b => <UnitCell bot={b} /> },
              { key: 'st', header: 'Trạng thái', cell: b => <BotStatus status={b.status} /> },
              { key: 'note', header: 'Ghi chú', className: 'whitespace-nowrap', cell: b => target.version ? <span className="text-[14px] text-muted">{classify(b)[1]}</span> : null },
            ]}
            mobile={b => (
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                <Checkbox aria-label={`Chọn ${staffTitle(b)}`} checked={selection.includes(b.key)} onChange={e => { const on = e.currentTarget.checked; setSelection(s => on ? [...new Set([...s, b.key])] : s.filter(k => k !== b.key)) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{staffTitle(b)}</span>
                  <span className="block truncate text-[14px] text-muted">{agentText(b)}{target.version ? ` · ${classify(b)[1]}` : ''}</span>
                </span>
              </label>
            )}
          />
        </div>
      </Step>
      {selection.length > 0 && (
        <div role="region" aria-label="Trợ lý đã chọn để Upgrade" className="motion-enter sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-panel border border-line bg-surface px-5 py-3 shadow-[0_16px_40px_-16px_rgb(6_13_32/0.35)]">
          <span className="min-w-0 grow basis-[12rem] text-[15px]">
            <strong className="font-medium tabular-nums">{selection.length}</strong> trợ lý đã chọn
            {targetVersion ? <> → <Mono>{target.agent}</Mono> {target.version}</> : <span className="text-muted"> · chưa chọn phiên bản đích</span>}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setSelection([])}>Bỏ chọn</Button>
          {targetVersion
            ? <Button size="sm" variant="primary" onClick={() => goTo(actRef, reviewRef)}><Icon name="upgrade" />Xem lại và Upgrade</Button>
            : <Button size="sm" variant="dark" onClick={() => goTo(pickRef, targetRef)}>Chọn phiên bản đích</Button>}
        </div>
      )}
      </div>

      <Step n={3} title="Xem lại và Upgrade" headingRef={reviewRef} className="xl:sticky xl:top-6 xl:max-h-[calc(100dvh-48px)] xl:overflow-y-auto xl:overscroll-contain">
        {!targetVersion || !selection.length ? <p className="m-0 text-[15px] text-muted">{!targetVersion ? 'Chọn phiên bản đích.' : 'Chọn ít nhất một trợ lý.'}</p> : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
              {[['agent', 'Đổi Agent'], ['version', 'Chỉ đổi phiên bản'], ['same', 'Đã ở đích (bỏ qua)'], ['excluded', 'Bị loại']].map(([k, label]) => (
                <div key={k} className="rounded-inner bg-ground/60 px-4 py-3"><span className="block text-[28px] leading-tight tabular-nums">{groups[k]?.length ?? 0}</span><span className="block text-[14px] text-muted [text-wrap:balance]">{label}</span></div>
              ))}
            </div>
            {[...new Set(valid.map(agentText))].map(from => (
              <p key={from} className="m-0 text-[15px]"><Mono>{from}</Mono> → <Mono>{target.agent} {target.version}</Mono>: {valid.filter(b => agentText(b) === from).length} trợ lý</p>
            ))}
            {(groups.excluded ?? []).length > 0 && <ul className="m-0 grid gap-1 pl-5 text-[14px] text-muted">{groups.excluded.map(b => <li key={b.key}>{staffTitle(b)}: {classify(b)[1]}</li>)}</ul>}
            <ul className="m-0 grid gap-1 pl-5 text-[15px]">
              <li>Mỗi trợ lý được khởi tạo lại với image đích; cán bộ có thể bị gián đoạn trong lúc chuyển.</li>
              {olderTarget && <li>Quay về phiên bản cũ là một lần Upgrade, không phải rollback tự động. Image legacy có thể không khôi phục <Mono>openclaw.json</Mono>.</li>}
              <li>Backend kiểm lại quyền, phiên bản và tranh chấp khi gửi; tập cuối có thể khác nếu có thay đổi.</li>
            </ul>
            <Field label="Số luồng đồng thời" id="up-threads" className="w-56" error={threadsError}>
              <TextInput id="up-threads" inputMode="numeric" autoComplete="off" value={threads} onChange={e => setThreads(e.currentTarget.value.trim())}
                aria-invalid={!!threadsError || undefined} aria-describedby={threadsError ? 'up-threads-error' : undefined} />
            </Field>
            <div ref={actRef} className="attn grid justify-items-start gap-4 rounded-inner">
            <Checkbox checked={confirmed} onChange={e => setConfirmed(e.currentTarget.checked)} label={`Tôi đã xem tập ${valid.length} trợ lý sẽ Upgrade`} classNames={{ label: 'text-[15px]' }} />
            <Button variant="primary" disabled={!valid.length || !confirmed || !harborOk || !!threadsError}
              onClick={() => { const id = upgradeBatch({ target, keys: valid.map(b => b.key), threads: Number(threads) }, account); setSelection([]); setConfirmed(false); setFilter('mode', id) }}>
              <Icon name="upgrade" />Upgrade {valid.length} trợ lý
            </Button>
            </div>
          </>
        )}
      </Step>
      </div>

    </>
  )
}

/* ---------- Bước 4: theo dõi lô (mở lại được từ Hoạt động khi có batch ID) ---------- */

function BatchView({ id }) {
  const { batches, events, bots, fleet, setFilter, resolveBatch, openPanel, changeTab, setSelection } = useApp()
  const paging = usePaging('upgrade-batch')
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
      {n('failed') > 0 && event.status !== 'pending' && (
        <div className="flex flex-wrap items-center gap-3 rounded-panel border border-neg-line bg-surface px-5 py-3">
          <p className="m-0 min-w-0 flex-1 text-[15px]">{n('failed')} trợ lý lỗi vẫn chạy phiên bản cũ. Upgrade lại chỉ chọn các trợ lý này, qua bước xem lại; trợ lý đã xong không bị chạy lại.</p>
          <Button size="sm" variant="primary" onClick={() => { setSelection(batch.items.filter(i => i.status === 'failed').map(i => i.bot)); changeTab('upgrade', batch.target) }}>
            <Icon name="upgrade" />Upgrade lại {n('failed')} trợ lý lỗi
          </Button>
        </div>
      )}
      <Card className="p-2">
        <DataTable label="Kết quả từng trợ lý" rows={batch.items} rowKey={i => i.bot} {...paging} unit="trợ lý"
          columns={[
            { key: 'who', header: 'Cán bộ · mã cán bộ', cell: i => { const b = botOf(i.bot); return <IdentityCell title={b ? staffTitle(b) : i.bot} sub={b ? staffSub(b) : undefined} onOpen={b ? () => openPanel('bot', b.key) : undefined} /> } },
            { key: 'res', header: 'Kết quả', cell: i => <ResultStatus status={i.status} /> },
            { key: 'err', header: 'Lỗi', cell: i => i.error ? <span className="text-[14px] text-neg">{i.error}</span> : <span className="text-muted">—</span> },
          ]}
          mobile={i => <MobileRow title={botOf(i.bot) ? staffTitle(botOf(i.bot)) : i.bot} aside={<ResultStatus status={i.status} />} meta={i.error ?? ''} onOpen={() => changeTab('assistant', { id: i.bot })} />}
        />
      </Card>
      {event.status === 'pending' && <DemoBox><Button size="sm" onClick={() => resolveBatch(id)}>Trả kết quả lô</Button></DemoBox>}
    </>
  )
}
