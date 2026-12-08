import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useApp, agentOf, botsUsing, latestReady, readyVersions, versionIn } from '../store.jsx'
import { BASE_LATEST, MCP_CATALOG, MODELS, PERSONA_FILES, STAFF_PLACEHOLDERS, mcpInfo, placeholderIssues } from '../fixtures.js'
import { cx, includesText, assistantName, staffSub, staffTitle } from '../lib.js'
import { Loader } from '@mantine/core'
import { PageTitle, SrTitle } from '../components/Shell.jsx'
import { TENANT, tenantProfile } from '../tenant.js'
import { DataTable, IdentityCell, MobileRow, usePaging } from '../components/DataTable.jsx'
import { BotStatus, Breadcrumb, BuildState, Button, Card, CardHeader, CopyButton, DemoBox, EmptyNote, Field, Icon, IconButton, InlineError, KeyValues, MemoryMeter, Meter, Mono, SearchInput, Segments, Select, Tabs, TextArea, TextInput, Toggle } from '../components/ui.jsx'

/* ======================================================================
 * A01–A05: Agent là cấu hình dùng chung, được build thành phiên bản bất biến.
 * Build xong chưa áp lên trợ lý; Upgrade là bước riêng (T03).
 * ====================================================================== */

const inFlight = v => ['mr', 'queued', 'running', 'built'].includes(v.state)
const versionLabel = v => v.name ?? `commit ${v.commit}`

function SourceNotice() {
  const { sources, retrySource } = useApp()
  return (
    <>
      {sources.git !== 'ok' && <InlineError title="Chưa tải được nhánh Agent từ Git" detail="Thông tin cấu hình và Agent chưa build có thể chưa đầy đủ. Không coi đây là “không có Agent”." onRetry={retrySource} />}
      {sources.harbor !== 'ok' && <InlineError title="Chưa tải được phiên bản từ Harbor" detail="Danh sách phiên bản và nút Upgrade tạm khóa; các thông tin khác vẫn xem được." onRetry={retrySource} />}
    </>
  )
}

/* ---------- A01. Danh sách Agent ---------- */

export function AgentList() {
  const { agents, bots, can, changeTab, q, status, setFilter, sources, loading } = useApp()
  const paging = usePaging('agents')
  const harborOk = sources.harbor === 'ok'
  const rows = agents.filter(a => includesText(`${a.name} ${a.code}`, q)).filter(a => {
    const used = botsUsing(bots, a.code).length
    return !status || (status === 'used' && used) || (status === 'unused' && !used) || (status === 'failed' && a.versions[0]?.state === 'failed') || (status === 'noversion' && !readyVersions(a).length)
  })
  const breakdown = a => {
    const used = botsUsing(bots, a.code)
    if (!used.length) return 'Chưa có trợ lý dùng'
    const versions = new Set(used.map(b => b.version))
    // Chỉ một phiên bản thì số tổng đã đủ; tách theo phiên bản khi trợ lý đang chạy nhiều phiên bản khác nhau.
    if (versions.size < 2) return null
    return [...new Set(used.map(b => b.version))].map(v => `${v}: ${used.filter(b => b.version === v).length}`).join(' · ')
  }
  return (
    <>
      <SrTitle title="Agent" />
      <SourceNotice />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Tìm Agent theo tên hoặc mã" placeholder="Tên hoặc mã Agent" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-72" />
        {can.admin && <Button variant="dark" className="order-first ml-auto sm:order-last" onClick={() => changeTab('agent', { id: 'new' })}><Icon name="plus" />Tạo Agent</Button>}
        <div className="min-w-0 max-w-full">
          <Segments label="Lọc Agent" value={status} onChange={v => setFilter('status', v)}
            options={[{ value: '', label: 'Tất cả' }, { value: 'used', label: 'Có trợ lý dùng' }, { value: 'noversion', label: 'Chưa có phiên bản' }, { value: 'failed', label: 'Build gần nhất lỗi' }]} />
        </div>
      </div>
      <Card className="p-2">
        <DataTable label="Danh sách Agent" loading={loading} rows={rows} rowKey={a => a.code} {...paging} unit="Agent"
          empty={<EmptyNote>Không có Agent phù hợp. Thử đổi từ khóa hoặc bỏ bộ lọc.</EmptyNote>}
          columns={[
            { key: 'name', header: 'Agent', className: 'w-[28%] min-w-[200px] max-w-0', cell: a => <IdentityCell title={a.name} sub={a.code} onOpen={() => changeTab('agent', { id: a.code })} /> },
            { key: 'latest', header: 'Phiên bản mới nhất', cell: a => !harborOk ? <span className="text-muted">—</span> : latestReady(a) ? <span><span className="font-medium">{latestReady(a).name}</span><span className="block text-[14px] text-muted">{latestReady(a).at}</span></span> : <span className="text-muted">Chưa có phiên bản</span> },
            { key: 'used', header: 'Trợ lý sử dụng', cell: a => (
              <button type="button" onClick={() => changeTab('assistants', { agent: a.code })} className="text-left hover:underline underline-offset-4">
                <span className="font-medium tabular-nums">{botsUsing(bots, a.code).length}</span>
                {breakdown(a) && <span className="block text-[14px] text-muted">{breakdown(a)}</span>}
              </button>
            ) },
            { key: 'build', header: 'Build gần nhất', cell: a => a.versions[0] ? <span className="flex flex-col"><BuildState state={a.versions[0].state} />{a.versions[0] !== latestReady(a) && <span className="text-[14px] text-muted">{versionLabel(a.versions[0])} · {a.versions[0].at}</span>}</span> : <span className="text-muted">Chưa build</span> },
            { key: 'updated', header: 'Cập nhật', className: 'whitespace-nowrap', cell: a => <span className="text-muted">{a.updatedAt}</span> },
            { key: 'act', header: <span className="sr-only">Thao tác</span>, num: true, cell: a => (
              <IconButton size="sm" icon="chevron" label={`Xem ${a.name}`} onClick={() => changeTab('agent', { id: a.code })} />
            ) },
          ]}
          mobile={a => <MobileRow onOpen={() => changeTab('agent', { id: a.code })} title={a.name} aside={a.versions[0] ? <BuildState state={a.versions[0].state} /> : null}
            meta={`${a.code} · ${latestReady(a)?.name ?? 'chưa có phiên bản'} · ${botsUsing(bots, a.code).length} trợ lý`} />}
        />
      </Card>
    </>
  )
}

/* ---------- A02. Tạo và nhân bản Agent ---------- */

const CODE_RE = /^[a-z][a-z0-9-]{2,39}$/

export function AgentCreate() {
  const { agents, can, createAgent, changeTab, account, agent: sourceParam } = useApp()
  const [mode, setMode] = useState(sourceParam ? 'clone' : 'blank')
  const [source, setSource] = useState(sourceParam || agents[0]?.code)
  const [form, setForm] = useState({ code: '', name: '', desc: '' })
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const firstError = useRef(null)
  const src = agentOf(agents, source)

  const validate = () => {
    const e = {}
    if (!form.code) e.code = 'Nhập mã Agent.'
    else if (!CODE_RE.test(form.code)) e.code = 'Mã gồm chữ thường không dấu, số và gạch nối; 3–40 ký tự, bắt đầu bằng chữ.'
    else if (agents.some(a => a.code === form.code)) e.code = 'Mã này đã có Agent dùng (kiểm phía server, mô phỏng).'
    if (!form.name.trim()) e.name = 'Nhập tên hiển thị.'
    if (form.desc.length > 200) e.desc = 'Mô tả tối đa 200 ký tự.'
    return e
  }
  const submit = ev => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) { requestAnimationFrame(() => firstError.current?.querySelector('[aria-invalid="true"]')?.focus()); return }
    setSubmitted(true)
    createAgent({ ...form, source: mode === 'clone' ? source : null }, account)
    changeTab('agent', { id: form.code, sub: 'edit' })
  }
  const bind = key => ({ id: `f-${key}`, value: form[key], 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `f-${key}-error` : `f-${key}-hint`, onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })

  if (!can.admin) return <PermissionNote title="Tạo Agent" text="Chỉ quản trị viên được tạo, nhân bản, sửa và build Agent. Liên hệ quản trị viên AOC của đơn vị nếu cần thay đổi." />
  return (
    <>
      <PageTitle title="Tạo Agent" back={{ label: 'Về danh sách Agent', onClick: () => changeTab('agent') }} />
      <form onSubmit={submit} noValidate ref={firstError} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <Card className="grid gap-5 p-6">
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="mb-2 text-[14px] font-medium">Nguồn</legend>
            <div className="flex flex-wrap gap-2">
              <Segments label="Cách tạo" value={mode} onChange={setMode} options={[{ value: 'blank', label: 'Tạo trống' }, { value: 'clone', label: 'Nhân bản Agent' }]} />
            </div>
            {mode === 'clone' && (
              <div className="mt-2 grid gap-1.5">
                <Select label="Agent nguồn" value={source} onChange={e => setSource(e.target.value)} className="w-full">
                  {agents.map(a => <option key={a.code} value={a.code}>{a.name} ({a.code})</option>)}
                </Select>
                <p className="m-0 text-[14px] text-muted">Từ nhánh hiện tại @ <Mono>{src?.branch.commit}</Mono></p>
              </div>
            )}
          </fieldset>
          <Field label="Mã Agent" id="f-code" hint={`Thư mục agents/${form.code || '…'}/ trên nhánh ${TENANT.agentBranch} (kho ${TENANT.agentRepo}), image harbor.geo/aoc/${form.code || '…'}`} error={errors.code}>
            <TextInput {...bind('code')} placeholder="vd. tro-ly-tiep-dan" autoComplete="off" spellCheck={false} className="font-mono" />
          </Field>
          <Field label="Tên hiển thị" id="f-name" hint="Đổi tên sau này không đổi mã." error={errors.name}>
            <TextInput {...bind('name')} placeholder="vd. Trợ lý tiếp dân" />
          </Field>
          <Field label="Mô tả" id="f-desc" hint={`${form.desc.length}/200 · Nêu đối tượng và mục đích.`} error={errors.desc}>
            <TextArea {...bind('desc')} rows={3} className="font-sans" />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={submitted}>Tạo Agent</Button>
            <Button variant="ghost" onClick={() => changeTab('agent')}>Hủy</Button>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="m-0 mb-3 text-[18px] font-medium">{mode === 'clone' ? 'Nội dung kế thừa' : 'Bắt đầu từ trống'}</h2>
          {mode === 'clone' && src ? (
            <KeyValues labelWidth="96px" rows={[
              ['Persona', `${PERSONA_FILES.length} file`],
              ['MCP', src.branch.mcp.map(id => mcpInfo(id)?.name ?? id).join(', ') || 'Không có'],
              ['Model', `${src.branch.model.primary}${src.branch.model.fallback ? ` · dự phòng ${src.branch.model.fallback}` : ''}`],
              ['Skills', src.branch.skills.map(s => s.name).join(', ')],
              ['Base image', src.base],
            ]} />
          ) : <p className="m-0 text-[15px] text-muted">Persona 4 file trống, chưa bật MCP, model mặc định, skill chung từ base.</p>}
        </Card>
      </form>
    </>
  )
}

export function PermissionNote({ title, text }) {
  return (
    <>
      <PageTitle title={title} />
      <Card className="flex items-start gap-3 p-6"><Icon name="info" className="mt-0.5 size-5 text-muted" /><p className="m-0 text-[15px]">Tài khoản của bạn chưa có quyền này. {text}</p></Card>
    </>
  )
}

/* ---------- A03 + A05. Chi tiết Agent, phiên bản, build ---------- */

export function AgentDetail() {
  const { agents, bots, id, sub, setSub, changeTab, can, version, setFilter, sources, openPanel } = useApp()
  const agent = agentOf(agents, id)
  if (!agent) return <EmptyAgent />
  const ready = readyVersions(agent)
  const viewing = versionIn(agent, version) ?? latestReady(agent) ?? agent.versions[0]
  const harborOk = sources.harbor === 'ok'
  const tab = sub || 'overview'
  const canDeploy = harborOk && viewing?.state === 'ready'
  return (
    <>
      <PageTitle title={agent.name} code={agent.code} back={{ label: 'Về danh sách Agent', onClick: () => changeTab('agent') }}>
        {can.admin && <Button onClick={() => changeTab('agent', { id: agent.code, sub: 'edit' })}><Icon name="edit" />Sửa Agent</Button>}
        <Button disabled={!canDeploy} onClick={() => changeTab('playground', { agent: agent.code, version: viewing.name })}><Icon name="chat" />Thử phiên bản</Button>
        <Button variant="dark" disabled={!canDeploy} onClick={() => changeTab('upgrade', { agent: agent.code, version: viewing.name })}><Icon name="upgrade" />Upgrade</Button>
      </PageTitle>
      {!canDeploy && <p className="m-0 -mt-3 text-[14px] text-muted">{!harborOk ? 'Chưa tải được Harbor.' : !ready.length ? 'Cần build trước khi thử hoặc Upgrade.' : `${versionLabel(viewing)} chưa có image.`}</p>}
      <SourceNotice />
      {agent.base !== BASE_LATEST && (
        <Card className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <p className="m-0 min-w-0 text-[15px]"><Icon name="info" className="mr-2 inline size-5 align-[-4px] text-muted" />Có base image mới <Mono>{BASE_LATEST}</Mono> (đang dùng <Mono>{agent.base}</Mono>)</p>
          {can.admin && <Button size="sm" onClick={() => openPanel('base', agent.code)}>Cập nhật base image &amp; build…</Button>}
        </Card>
      )}
      <Tabs label="Phần của Agent" value={tab} onChange={setSub}
        aside={agent.versions.some(v => v.name) && (
          <Segments label="Chọn phiên bản" value={viewing?.name ?? ''} onChange={v => setFilter('version', v)}
            options={agent.versions.filter(v => v.name).map(v => ({ value: v.name, label: v.name }))} />
        )} tabs={[
        { id: 'overview', label: 'Tổng quan & phiên bản' },
        { id: 'config', label: 'Cấu hình' },
        { id: 'builds', label: 'Build & lịch sử', icon: agent.versions.some(inFlight) ? 'clock' : undefined },
        { id: 'assistants', label: 'Trợ lý sử dụng' },
      ]}>
        {tab === 'overview' && <AgentOverview agent={agent} viewing={viewing} />}
        {tab === 'config' && <AgentConfig agent={agent} />}
        {tab === 'builds' && <AgentBuilds agent={agent} />}
        {tab === 'assistants' && <AgentAssistants agent={agent} />}
      </Tabs>
    </>
  )
}

function EmptyAgent() {
  const { changeTab } = useApp()
  return <Card><EmptyNote action={<Button onClick={() => changeTab('agent')}>Về danh sách Agent</Button>}>Không tìm thấy Agent này trong dữ liệu hiện tại.</EmptyNote></Card>
}

function AgentOverview({ agent, viewing }) {
  const { bots, can, changeTab, sources } = useApp()
  const used = botsUsing(bots, agent.code)
  const named = agent.versions.filter(v => v.name)
  const max = Math.max(1, ...named.map(v => botsUsing(bots, agent.code, v.name).length))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader title={viewing ? `Phiên bản ${versionLabel(viewing)}` : 'Chưa có phiên bản'} />
        <div className="px-6 pb-6">
          {!viewing ? (
            <p className="m-0 text-[15px] text-muted">Agent cần được build trước khi Onboard hay Upgrade. {can.admin ? 'Mở Sửa Agent rồi tạo merge request.' : 'Liên hệ quản trị viên để build.'}</p>
          ) : (
            <KeyValues rows={[
              agent.desc && ['Mô tả Agent', agent.desc],
              ['Trạng thái', <BuildState state={viewing.state} />],
              ['Build lúc', `${viewing.at} · ${viewing.by ?? '—'}`],
              ['Commit', <Mono>{viewing.commit}</Mono>],
              ['Base image', <Mono>{viewing.base}</Mono>],
              ['Image', sources.harbor !== 'ok' ? <span className="text-muted">Chưa tải được Harbor</span> : viewing.image ? <span className="flex flex-col"><Mono>{viewing.image}</Mono><Mono className="text-muted">{viewing.digest}</Mono></span> : <span className="text-muted">Chưa có image</span>],
              ['Model', viewing.model],
              ['MCP', viewing.mcp.map(id => mcpInfo(id)?.name ?? id).join(', ') || '—'],
              viewing.error && ['Lỗi build', <span className="text-neg">{viewing.error}</span>],
            ]} />
          )}
        </div>
      </Card>
      <Card>
        <CardHeader title="Trợ lý theo phiên bản" />
        <div className="grid gap-3 px-6 pb-6">
          {!named.length && <p className="m-0 text-[15px] text-muted">Chưa có phiên bản nên chưa có trợ lý dùng.</p>}
          {named.map(v => {
            const n = botsUsing(bots, agent.code, v.name).length
            return (
              <button key={v.name} type="button" onClick={() => changeTab('assistants', { agent: agent.code, version: v.name })} className="group -mx-2 grid grid-cols-[56px_minmax(0,1fr)_40px] items-center gap-3 rounded-inner px-2 py-1.5 text-left transition-colors duration-150 hover:bg-hover">
                <span className="font-medium">{v.name}</span>
                <Meter value={(n / max) * 100} size={10} label={`${v.name}: ${n} trợ lý`} />
                <span className="text-right tabular-nums">{n}</span>
              </button>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

function AgentConfig({ agent }) {
  const { can, changeTab } = useApp()
  const [file, setFile] = useState(PERSONA_FILES[0])
  const b = agent.branch
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader title="Persona">
          {can.admin && <Button size="sm" onClick={() => changeTab('agent', { id: agent.code, sub: 'edit' })}><Icon name="edit" />Sửa</Button>}
        </CardHeader>
        <div className="px-6 pb-6">
          <Segments label="Chọn file persona" className="mb-3" value={file} onChange={setFile} options={PERSONA_FILES.map(f => ({ value: f, label: f }))} />
          <pre className="m-0 max-h-72 overflow-auto rounded-inner bg-ground/60 p-4 font-mono text-[14px] leading-6 whitespace-pre-wrap">{b.persona[file]}</pre>
        </div>
      </Card>
      <Card>
        <CardHeader title="MCP, model và skills" />
        <div className="px-6 pb-6">
          <KeyValues labelWidth="96px" rows={[
            ['Model', `${b.model.primary}${b.model.fallback ? ` · dự phòng ${b.model.fallback}` : ''}`],
            ['MCP', <span className="flex flex-col gap-1">{b.mcp.map(id => <span key={id}>{mcpInfo(id)?.name ?? id}{mcpInfo(id)?.custom && <span className="text-[14px] text-muted"> · tùy chỉnh</span>}</span>)}</span>],
            ['Skills', <span className="flex flex-col gap-1">{b.skills.map(s => <span key={s.name}><Mono>{s.name}</Mono> <span className="text-[14px] text-muted">{s.source === 'base' ? 'chung từ base' : 'riêng Agent'}</span></span>)}</span>],
            ['Base image', <Mono>{agent.base}</Mono>],
          ]} />
        </div>
      </Card>
    </div>
  )
}

function AgentBuilds({ agent }) {
  const { bots, advanceBuild, changeTab, sources } = useApp()
  const paging = usePaging('agent-builds')
  const running = agent.versions.filter(inFlight)
  return (
    <>
      {running.map(v => (
        <Card key={v.commit} className="grid gap-3 p-6" role="status" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-[18px] font-medium">Merge request {v.mr} · commit <Mono className="text-[16px]">{v.commit}</Mono></h2>
              <p className="m-0 text-[14px] text-muted">Vào nhánh <Mono>{tenantProfile(agent.tenant).agentBranch}</Mono> · gửi lúc {v.at} bởi {v.by}</p>
            </div>
            <BuildState state={v.state} />
          </div>
          <ol className="m-0 flex flex-wrap gap-2 p-0">
            {['mr', 'queued', 'running', 'built', 'ready'].map((s, i, all) => {
              const done = all.indexOf(v.state) > i
              return <li key={s} className={cx('flex items-center gap-1.5 rounded-control px-3 py-1 text-[14px]', v.state === s ? 'bg-active text-accent' : done ? 'bg-hover text-ink' : 'text-muted')}>{done && <Icon name="check" />}{['MR chờ duyệt', 'Đã merge, chờ build', 'Đang build', 'Chờ image', 'Sẵn sàng'][i]}</li>
            })}
          </ol>
          <DemoBox>
            <Button size="sm" onClick={() => advanceBuild(agent.code, v.commit)}>{v.state === 'mr' ? 'Duyệt và merge MR' : 'Bước pipeline tiếp theo'}</Button>
            <Button size="sm" variant="danger" onClick={() => advanceBuild(agent.code, v.commit, true)}>{v.state === 'mr' ? 'Đóng MR' : 'Build lỗi'}</Button>
          </DemoBox>
        </Card>
      ))}
      <Card className="p-2">
        <DataTable label="Lịch sử phiên bản" rows={agent.versions} rowKey={v => v.commit} {...paging} unit="phiên bản" rowClass={v => v.fresh && 'motion-new'}
          empty={<EmptyNote>Chưa có lần build nào.</EmptyNote>}
          columns={[
            { key: 'v', header: 'Phiên bản', cell: v => v.name ? <button type="button" onClick={() => changeTab('agent', { id: agent.code, version: v.name })} className="card-link text-left font-medium">{versionLabel(v)}</button> : <span className="font-medium">{versionLabel(v)}</span> },
            { key: 'commit', header: 'Commit', cell: v => <Mono>{v.commit}</Mono> },
            { key: 'at', header: 'Thời gian', className: 'whitespace-nowrap', cell: v => <span>{v.at}<span className="block text-[14px] text-muted">{v.by ?? '—'}</span></span> },
            { key: 'state', header: 'Build', cell: v => <span className="flex flex-col"><BuildState state={sources.git !== 'ok' && inFlight(v) ? 'unknown' : v.state} />{v.error && <span className="max-w-[280px] text-[14px] text-neg">{v.error}</span>}</span> },
            { key: 'used', header: 'Trợ lý dùng', num: true, cell: v => v.name ? botsUsing(bots, agent.code, v.name).length : '—' },
            { key: 'act', header: <span className="sr-only">Thao tác</span>, num: true, cell: v => v.state === 'ready' && v.name && (
              <span className="inline-flex gap-1">
                <IconButton size="sm" tone="ghost" icon="chat" label={`Thử ${v.name} trên sandbox`} onClick={() => changeTab('playground', { agent: agent.code, version: v.name })} />
                <IconButton size="sm" icon="upgrade" label={`Upgrade lên ${v.name}`} onClick={() => changeTab('upgrade', { agent: agent.code, version: v.name })} />
              </span>
            ) },
          ]}
          mobile={v => <MobileRow title={versionLabel(v)} aside={<BuildState state={v.state} />} meta={`${v.commit} · ${v.at}${v.name ? ` · ${botsUsing(bots, agent.code, v.name).length} trợ lý` : ''}`} onOpen={v.name ? () => changeTab('agent', { id: agent.code, version: v.name }) : undefined} />}
        />
      </Card>
    </>
  )
}

function AgentAssistants({ agent }) {
  const { bots, changeTab, openPanel } = useApp()
  const [ver, setVer] = useState('')
  const paging = usePaging('agent-assistants')
  const rows = botsUsing(bots, agent.code, ver)
  return (
    <Card className="p-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
        <Select label="Lọc theo phiên bản" value={ver} onChange={e => setVer(e.target.value)}>
          <option value="">Mọi phiên bản</option>
          {readyVersions(agent).map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
        </Select>
        <Button size="sm" onClick={() => changeTab('assistants', { agent: agent.code, version: ver })}>Mở trong Danh sách trợ lý<Icon name="arrow" /></Button>
      </div>
      <DataTable label="Trợ lý sử dụng Agent" rows={rows} rowKey={b => b.key} {...paging} unit="trợ lý"
        empty={<EmptyNote>Chưa có trợ lý dùng {ver ? `phiên bản ${ver}` : 'Agent này'}. Đây là trạng thái bình thường của bản vừa build.</EmptyNote>}
        columns={[
          { key: 'who', header: 'Cán bộ · mã cán bộ', cell: b => <IdentityCell title={staffTitle(b)} sub={staffSub(b)} onOpen={() => openPanel('bot', b.key)} /> },
          { key: 'v', header: 'Phiên bản', cell: b => <span className="font-medium">{b.version}</span> },
          { key: 's', header: 'Trạng thái', cell: b => <BotStatus status={b.status} /> },
          { key: 'm', header: 'Bộ nhớ', num: true, cell: b => <MemoryMeter memory={b.memory} /> },
        ]}
        mobile={b => <MobileRow onOpen={() => openPanel('bot', b.key)} title={staffTitle(b)} aside={<BotStatus status={b.status} />} meta={`${staffSub(b)} · ${b.version}`} />}
      />
    </Card>
  )
}

/* ---------- A04. Trình sửa Agent ---------- */

/** openclaw.json là cùng một dữ liệu với form: form đổi → JSON đổi; JSON hợp lệ đổi → form đổi. */
const toJson = d => JSON.stringify({ model: { primary: d.model.primary, fallbacks: d.model.fallback ? [d.model.fallback] : [] }, mcp: { servers: Object.fromEntries(d.mcp.map(id => [id, { enabled: true }])) }, ...d.extra }, null, 2)
function fromJson(text, draft) {
  const obj = JSON.parse(text)
  const { model, mcp, ...extra } = obj
  return { ...draft, model: { primary: model?.primary ?? '', fallback: model?.fallbacks?.[0] ?? '' }, mcp: Object.keys(mcp?.servers ?? {}).filter(k => mcp.servers[k]?.enabled !== false), extra }
}
function jsonError(text) {
  try { JSON.parse(text); return null } catch (e) {
    const m = /position (\d+)/.exec(e.message)
    if (!m) return e.message
    const pos = Number(m[1]), before = text.slice(0, pos)
    return `Dòng ${before.split('\n').length}, cột ${pos - before.lastIndexOf('\n')}: ${e.message.replace(/ in JSON at position \d+.*$/, '')}`
  }
}
const SKILL_LIMIT = 256 * 1024

/** Khác biệt theo dòng: đủ đọc được thay đổi, không cần thư viện diff. */
/**
 * Diff theo dòng bằng dãy con chung dài nhất (LCS), như git: giữ thứ tự, có số dòng cũ/mới.
 * Đoạn không đổi dài hơn 2×CONTEXT dòng được gộp thành một dòng “… n dòng không đổi”.
 */
const CONTEXT = 2
function lineDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n'), n = A.length, m = B.length
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const ops = []
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { ops.push({ t: ' ', l: A[i], a: i + 1, b: j + 1 }); i++; j++ }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { ops.push({ t: '+', l: B[j], b: j + 1 }); j++ }
    else { ops.push({ t: '-', l: A[i], a: i + 1 }); i++ }
  }
  // Gộp đoạn không đổi ở xa chỗ sửa.
  const near = ops.map((_, k) => ops.slice(Math.max(0, k - CONTEXT), k + CONTEXT + 1).some(o => o.t !== ' '))
  const out = []
  for (let k = 0; k < ops.length; k++) {
    if (near[k]) { out.push(ops[k]); continue }
    let e = k
    while (e < ops.length && !near[e]) e++
    out.push({ t: '…', count: e - k })
    k = e - 1
  }
  return { rows: out, added: ops.filter(o => o.t === '+').length, removed: ops.filter(o => o.t === '-').length }
}

/** Khối diff của một file: số dòng cũ | số dòng mới | dấu | nội dung. */
function DiffView({ before, after }) {
  const { rows } = lineDiff(before, after)
  return (
    <div className="max-h-80 overflow-auto font-mono text-[13px] leading-6" role="table" aria-label="Khác biệt theo dòng">
      {rows.map((r, k) => r.t === '…' ? (
        <div key={k} role="row" className="bg-hover px-3 text-[12.5px] text-muted"><span role="cell">… {r.count} dòng không đổi</span></div>
      ) : (
        <div key={k} role="row" className={cx('grid grid-cols-[3rem_3rem_1.25rem_minmax(0,1fr)]', r.t === '+' && 'bg-pos-bg text-pos', r.t === '-' && 'bg-neg-bg text-neg')}>
          <span role="cell" className="pr-2 text-right text-muted tabular-nums select-none">{r.a ?? ''}</span>
          <span role="cell" className="pr-2 text-right text-muted tabular-nums select-none">{r.b ?? ''}</span>
          <span role="cell" aria-hidden="true" className="select-none">{r.t === ' ' ? '' : r.t}</span>
          <span role="cell" className="pr-3 break-all whitespace-pre-wrap"><span className="sr-only">{r.t === '+' ? 'Thêm: ' : r.t === '-' ? 'Bỏ: ' : ''}</span>{r.l || ' '}</span>
        </div>
      ))}
    </div>
  )
}

export function AgentEditor() {
  const { agents, id, can, changeTab, saveAndBuild, account, setLeaveGuard } = useApp()
  const agent = agentOf(agents, id)
  const base = useMemo(() => agent && { ...structuredClone(agent.branch), skills: agent.branch.skills.map(s => ({ ...s, content: s.content ?? `# ${s.name}\n\nMô tả kỹ năng.\n` })) }, [agent?.branch.commit]) // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState(base)
  const [section, setSection] = useState('persona')
  const [file, setFile] = useState(PERSONA_FILES[0])
  const [preview, setPreview] = useState(false)
  const [jsonText, setJsonText] = useState(() => base && toJson(base))
  const [issues, setIssues] = useState(null)
  const [review, setReview] = useState(false)
  const [conflict, setConflict] = useState(false) // demo: nhánh đổi từ phiên khác
  const [conflictShown, setConflictShown] = useState(false)
  const [sending, setSending] = useState(false)
  const [checking, setChecking] = useState(false)
  const headingRef = useRef(null)
  // Nội dung đổi thì kết quả kiểm tra cũ không còn đúng: nút quay về “Kiểm tra”.
  useEffect(() => { setIssues(null) }, [draft])
  const jsonErr = jsonError(jsonText ?? '{}')

  const changes = useMemo(() => !draft ? [] : [
    ...PERSONA_FILES.filter(f => draft.persona[f] !== base.persona[f]).map(f => ({ file: f, before: base.persona[f], after: draft.persona[f] })),
    ...(toJson(draft) !== toJson(base) ? [{ file: 'openclaw.json', before: toJson(base), after: toJson(draft) }] : []),
    ...draft.skills.filter(s => s.source === 'agent' && s.content !== base.skills.find(x => x.name === s.name)?.content).map(s => ({ file: `skills/${s.name}/SKILL.md`, before: base.skills.find(x => x.name === s.name)?.content ?? '', after: s.content })),
    ...base.skills.filter(s => s.source === 'agent' && !draft.skills.some(x => x.name === s.name)).map(s => ({ file: `skills/${s.name}/SKILL.md`, before: s.content, after: '', removed: true })),
  ], [draft, base])
  const dirty = changes.length > 0

  useEffect(() => {
    setLeaveGuard(dirty ? () => window.confirm('Bạn có thay đổi chưa lưu trong editor. Bỏ thay đổi và rời trang?') : null)
    const onUnload = e => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', onUnload)
    return () => { setLeaveGuard(null); window.removeEventListener('beforeunload', onUnload) }
  }, [dirty, setLeaveGuard])

  if (!agent) return <EmptyAgent />
  if (!can.admin) return <PermissionNote title={`Sửa ${agent.name}`} text="Chỉ quản trị viên được sửa và build Agent. Liên hệ quản trị viên AOC của đơn vị nếu cần thay đổi." />

  const update = fn => { const next = fn(structuredClone(draft)); setDraft(next); setJsonText(toJson(next)) }
  const onJson = text => { setJsonText(text); if (!jsonError(text)) setDraft(fromJson(text, draft)) }
  const check = () => {
    const list = []
    if (jsonErr) list.push({ section: 'json', file: 'openclaw.json', text: jsonErr })
    PERSONA_FILES.forEach(f => {
      if (!draft.persona[f].trim()) list.push({ section: 'persona', file: f, text: 'File trống.' })
      placeholderIssues(draft.persona[f]).forEach(text => list.push({ section: 'persona', file: f, text }))
    })
    draft.skills.filter(s => s.source === 'agent').forEach(s => {
      if (!/^[a-z0-9-]+$/.test(s.name)) list.push({ section: 'skills', file: s.name || '(chưa đặt tên)', text: 'Tên skill chỉ gồm chữ thường, số, gạch nối.' })
      if (!/^# /m.test(s.content)) list.push({ section: 'skills', file: s.name, text: 'Thiếu tiêu đề cấp 1 (# …).' })
      if (new Blob([s.content]).size > SKILL_LIMIT) list.push({ section: 'skills', file: s.name, text: 'Vượt 256 KB.' })
    })
    if (!draft.model.primary) list.push({ section: 'mcp', file: 'openclaw.json', text: 'Chưa chọn model chính.' })
    setIssues(list)
    if (list.length) setSection(list[0].section)
    return list
  }
  // Kiểm tra có trạng thái ngắn “đang kiểm tra” trong nút; kết quả cũng hiện trong nút.
  const runCheck = () => { setChecking(true); setTimeout(() => { check(); setChecking(false) }, 450) }
  const openReview = () => { if (!check().length) { setReview(true); requestAnimationFrame(() => headingRef.current?.focus()) } }
  const send = () => {
    if (conflict) { setConflictShown(true); setReview(false); return }
    setSending(true)
    saveAndBuild(agent.code, draft, account)
    setLeaveGuard(null)
    changeTab('agent', { id: agent.code, sub: 'builds' })
  }
  const discard = () => { setDraft(base); setJsonText(toJson(base)); setIssues(null); setConflictShown(false); setConflict(false) }

  const SECTIONS = [['persona', 'Persona', 'file'], ['mcp', 'MCP & model', 'plug'], ['json', 'openclaw.json', 'settings'], ['skills', 'Skills', 'layers'], ['changes', 'Thay đổi', 'git']]
  return (
    <>
      <PageTitle title={`Sửa ${agent.name}`} back={{ label: `Về ${agent.name}`, onClick: () => changeTab('agent', { id: agent.code }) }} meta={<>
        <span>Nhánh <Mono>{tenantProfile(agent.tenant).agentBranch}</Mono> @ <Mono>{base.commit}</Mono></span><span aria-hidden="true">·</span>
        <span className={cx(dirty && 'font-medium text-ink')}>{dirty ? `${changes.length} thay đổi chưa lưu` : 'Chưa có thay đổi'}</span>
      </>}>
        <CheckButton checking={checking} issues={issues} onClick={runCheck} />
        <Button onClick={() => setSection('changes')} disabled={!dirty}><Icon name="git" />Xem thay đổi</Button>
        <Button variant="primary" onClick={openReview} disabled={!dirty || sending}><Icon name="git" />Tạo merge request</Button>
      </PageTitle>

      {conflictShown && (
        <Card className="grid gap-3 border-warn-line bg-warn-bg p-5 text-warn" role="alert">
          <p className="m-0 flex items-center gap-2 font-medium"><Icon name="alert" className="size-5" />Agent đã được cập nhật từ phiên khác. Xem khác biệt trước khi lưu.</p>
          <p className="m-0 text-[14px]">Nhánh đã có commit mới sau @ {base.commit}. Thay đổi của bạn vẫn được giữ ở đây; không tự ghi đè.</p>
          <div className="flex flex-wrap gap-2">
            <CopyAll changes={changes} />
            <Button size="sm" onClick={discard}>Tải bản mới và bỏ thay đổi</Button>
          </div>
        </Card>
      )}
      {issues?.length > 0 && (
        <Card className="grid gap-2 border-neg-line p-5"><ul className="m-0 grid gap-1 pl-5 text-[14px]">{issues.map((i, k) => <li key={k}><button type="button" className="text-left underline underline-offset-4" onClick={() => setSection(i.section)}>{i.file}</button>: {i.text}</li>)}</ul></Card>
      )}

      {review && (
        <Card className="grid gap-4 p-6">
          <h2 ref={headingRef} tabIndex={-1} className="m-0 text-[18px] font-medium outline-none">Tóm tắt merge request</h2>
          <ul className="m-0 grid gap-1 pl-5 text-[15px]">{changes.map(c => <li key={c.file}><Mono>{c.file}</Mono>{c.removed && ' (xóa)'}</li>)}</ul>
          <p className="m-0 text-[15px]">MCP: {draft.mcp.map(m => mcpInfo(m)?.name ?? m).join(', ') || 'không bật'} · Model: {draft.model.primary}{draft.model.fallback && ` / ${draft.model.fallback}`}</p>
          <p className="m-0 text-[15px]">Gom tất cả thành <strong className="font-medium">một merge request</strong> vào nhánh <Mono>{tenantProfile(agent.tenant).agentBranch}</Mono>. Build chạy sau khi MR được merge. <strong className="font-medium">Chưa áp lên trợ lý</strong>: Upgrade là bước riêng.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={send} disabled={sending}>{sending ? 'Đang gửi…' : 'Gửi merge request'}</Button>
            <Button variant="ghost" onClick={() => setReview(false)}>Quay lại sửa</Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Phần cấu hình" className="tabs-scroll flex gap-1 lg:sticky lg:top-6 lg:flex-col">
          {SECTIONS.map(([sid, label, icon]) => {
            const n = sid === 'changes' ? changes.length : (issues ?? []).filter(i => i.section === sid).length
            return (
              <button key={sid} type="button" aria-current={section === sid ? 'true' : undefined} onClick={() => setSection(sid)}
                className={cx('press flex h-11 flex-none items-center gap-2.5 rounded-control px-4 text-left text-[15px]', section === sid ? 'bg-active text-accent' : 'bg-surface/70 hover:bg-surface')}>
                <Icon name={icon} />{label}
                {n > 0 && (sid === 'changes'
                  ? <span aria-label="có thay đổi" className="ml-auto size-2 rounded-full bg-action" />
                  : <span className="ml-auto text-neg"><Icon name="alert" /><span className="sr-only">có lỗi</span></span>)}
              </button>
            )
          })}
        </nav>
        <Card className="min-h-[420px] p-6">
          {section === 'persona' && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Segments label="File persona" className="flex-1" value={file} onChange={setFile}
                  options={PERSONA_FILES.map(f => ({ value: f, label: <span className="flex items-center gap-1.5">{f}{draft.persona[f] !== base.persona[f] && <span aria-label="đã đổi" className="size-1.5 rounded-full bg-action" />}{placeholderIssues(draft.persona[f]).length > 0 && <span className="text-neg"><Icon name="alert" className="size-3.5" /><span className="sr-only">có lỗi biến</span></span>}</span> }))} />
                <Toggle checked={preview} onChange={setPreview} label="Xem trước" showLabel />
              </div>
              <details className="group rounded-inner border border-line bg-ground/40 px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-medium"><Icon name="chevron" className="size-4 transition-transform duration-150 group-open:rotate-90" />Biến giữ chỗ hợp lệ</summary>
                <p className="m-0 mt-2 text-[14px] text-muted">Tự điền thông tin cán bộ khi khởi động trợ lý. Không dùng cú pháp Go template <Mono>{'{{ … }}'}</Mono>.</p>
                <ul className="m-0 mt-2 grid list-none gap-1 p-0 sm:grid-cols-2">
                  {Object.entries(STAFF_PLACEHOLDERS).map(([token, [label]]) => (
                    <li key={token} className="flex items-center justify-between gap-2 text-[14px]"><Mono>{token}</Mono><span className="text-muted">{label}</span></li>
                  ))}
                </ul>
              </details>
              {placeholderIssues(draft.persona[file]).map(t => <p key={t} className="m-0 flex items-center gap-1.5 text-[14px] text-neg" role="status"><Icon name="alert" />{t}</p>)}
              {preview ? (
                <div className="grid gap-2">
                  <p className="m-0 text-[14px] text-muted">Xem trước với cán bộ mẫu.</p>
                  <MarkdownPreview text={Object.entries(STAFF_PLACEHOLDERS).reduce((t, [token, [, sample]]) => t.replaceAll(token, sample), draft.persona[file])} />
                </div>
              ) : (
                <TextArea aria-label={`Nội dung ${file}`} rows={14} value={draft.persona[file]} onChange={e => update(d => { d.persona[file] = e.target.value; return d })} />
              )}
            </div>
          )}
          {section === 'mcp' && (
            <div className="grid gap-6">
              {jsonErr && <InlineError title="openclaw.json đang lỗi cú pháp" detail="Form tạm khóa để không ghi đè nội dung bạn đang sửa. Sửa JSON trước." />}
              <fieldset disabled={!!jsonErr} className="m-0 grid gap-3 border-0 p-0">
                <legend className="mb-1 text-[16px] font-medium">MCP từ catalog</legend>
                {MCP_CATALOG.map(m => (
                  <div key={m.id} className="flex items-center justify-between gap-4 rounded-inner border border-line px-4 py-3">
                    <div className="min-w-0">
                      <p className="m-0 font-medium">{m.name}</p>
                      <p className="m-0 text-[14px] text-muted">{m.desc}{m.env.length > 0 && <> · cần khóa <Mono>{m.env.join(', ')}</Mono></>}</p>
                    </div>
                    <Toggle label={`Bật ${m.name}`} checked={draft.mcp.includes(m.id)} onChange={on => update(d => { d.mcp = on ? [...d.mcp, m.id] : d.mcp.filter(x => x !== m.id); return d })} />
                  </div>
                ))}
                {draft.mcp.filter(id => !MCP_CATALOG.some(m => m.id === id)).map(id => (
                  <div key={id} className="flex items-center justify-between gap-4 rounded-inner border border-dashed border-control px-4 py-3">
                    <div><p className="m-0 font-medium">{id}</p><p className="m-0 text-[14px] text-muted">MCP tùy chỉnh · sửa trong openclaw.json</p></div>
                    <span className="text-[14px] text-muted">Đang bật</span>
                  </div>
                ))}
              </fieldset>
              <fieldset disabled={!!jsonErr} className="m-0 grid gap-3 border-0 p-0 sm:grid-cols-2">
                <legend className="mb-1 text-[16px] font-medium">Model</legend>
                <ModelField label="Model chính" value={draft.model.primary} onChange={v => update(d => { d.model.primary = v; return d })} />
                <ModelField label="Model dự phòng" value={draft.model.fallback} allowEmpty onChange={v => update(d => { d.model.fallback = v; return d })} />
              </fieldset>
            </div>
          )}
          {section === 'json' && (
            <div className="grid gap-3">
              <TextArea aria-label="Nội dung openclaw.json" aria-invalid={!!jsonErr} rows={18} value={jsonText} onChange={e => onJson(e.target.value)} spellCheck={false} />
              {jsonErr ? <p className="m-0 flex items-center gap-1.5 text-[14px] text-neg" role="status"><Icon name="alert" />{jsonErr}</p> : <p className="m-0 text-[14px] text-muted" role="status">JSON hợp lệ.</p>}
            </div>
          )}
          {section === 'skills' && <SkillsEditor draft={draft} update={update} />}
          {section === 'changes' && (
            <div className="grid gap-4">
              {!changes.length && <p className="m-0 text-[15px] text-muted">Chưa có thay đổi nào.</p>}
              {changes.map(c => (
                <section key={c.file} className="overflow-hidden rounded-inner border border-line">
                  <h3 className="m-0 flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2 text-[15px] font-medium">
                    <span><Mono>{c.file}</Mono>{c.removed && <span className="text-[14px] text-muted"> · xóa</span>}</span>
                    {(() => { const d = lineDiff(c.before, c.after); return <span className="font-mono text-[13px] font-normal tabular-nums"><span className="text-pos">+{d.added}</span> <span className="text-neg">−{d.removed}</span></span> })()}
                  </h3>
                  <DiffView before={c.before} after={c.after} />
                </section>
              ))}
              {dirty && <Button variant="ghost" className="justify-self-start" onClick={discard}><Icon name="restore" />Bỏ mọi thay đổi</Button>}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}

/** Nút Kiểm tra: trạng thái nằm trong nút (đang kiểm tra / không có lỗi / n lỗi), có thông báo cho trình đọc màn hình. */
function CheckButton({ checking, issues, onClick }) {
  const ok = issues && !issues.length, bad = issues?.length > 0
  return (
    <>
      <Button onClick={onClick} disabled={checking} aria-label={checking ? 'Đang kiểm tra' : bad ? `Kiểm tra lại, có ${issues.length} lỗi` : ok ? 'Kiểm tra lại, không có lỗi' : 'Kiểm tra'}
        className={cx('transition-colors', ok && '!border-pos/40 !text-pos', bad && '!border-neg-line !text-neg')}>
        {checking ? <><Loader size={14} color="currentColor" />Đang kiểm tra</>
          : bad ? <><Icon name="alert" />{issues.length} lỗi</>
            : ok ? <><Icon name="check" />Không có lỗi</>
              : <><Icon name="check" />Kiểm tra</>}
      </Button>
      <span role="status" className="sr-only">{checking ? 'Đang kiểm tra' : bad ? `Kiểm tra thấy ${issues.length} lỗi` : ok ? 'Kiểm tra không thấy lỗi' : ''}</span>
    </>
  )
}

function CopyAll({ changes }) {
  return <CopyButton text={changes.map(c => `--- ${c.file}\n${c.after}`).join('\n\n')} label="Sao chép phần đang sửa" />
}

function ModelField({ label, value, onChange, allowEmpty }) {
  const id = useId()
  const custom = value && !MODELS.includes(value)
  return (
    <Field label={label} id={id} error={undefined}>
      <TextInput id={id} list={`${id}-list`} value={value} onChange={e => onChange(e.target.value)} placeholder={allowEmpty ? 'Không dùng' : ''} />
      <datalist id={`${id}-list`}>{MODELS.map(m => <option key={m} value={m} />)}</datalist>
      {custom && <p className="m-0 flex items-center gap-1.5 text-[14px] text-warn"><Icon name="alert" />Model ngoài danh sách của môi trường. Vẫn cho lưu; backend sẽ kiểm.</p>}
    </Field>
  )
}

function SkillsEditor({ draft, update }) {
  const [open, setOpen] = useState(draft.skills.find(s => s.source === 'agent')?.name ?? null)
  const baseNames = draft.skills.filter(s => s.source === 'base').map(s => s.name)
  return (
    <div className="grid gap-4">
      <p className="m-0 text-[14px] text-muted">Tối đa 256 KB mỗi skill. Skill chung từ base image chỉ đọc.</p>
      {draft.skills.map((s, i) => (
        <section key={i} className="rounded-inner border border-line">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
            <p className="m-0"><Mono>{s.name || '(chưa đặt tên)'}</Mono> <span className="text-[14px] text-muted">{s.source === 'base' ? 'chung từ base · chỉ đọc' : 'riêng Agent'}</span>
              {s.source === 'agent' && baseNames.includes(s.name) && <span className="text-[14px] text-warn"> · thay skill chung cùng tên</span>}</p>
            {s.source === 'agent' && (
              <span className="inline-flex gap-1">
                <IconButton size="sm" tone="ghost" icon="edit" label={`Sửa skill ${s.name}`} onClick={() => setOpen(open === i ? null : i)} />
                <IconButton size="sm" tone="ghost" icon="trash" label={`Xóa skill ${s.name}`} onClick={() => update(d => { d.skills.splice(i, 1); return d })} />
              </span>
            )}
          </div>
          {s.source === 'agent' && open === i && (
            <div className="grid gap-2 border-t border-rule p-4">
              <TextInput aria-label="Tên skill" value={s.name} onChange={e => update(d => { d.skills[i].name = e.target.value; return d })} className="font-mono" />
              <TextArea aria-label={`Nội dung skill ${s.name}`} rows={8} value={s.content} onChange={e => update(d => { d.skills[i].content = e.target.value; return d })} />
              <p className="m-0 text-[14px] text-muted tabular-nums">{(new Blob([s.content]).size / 1024).toFixed(1)} / 256 KB</p>
            </div>
          )}
        </section>
      ))}
      <Button className="justify-self-start" onClick={() => { update(d => { d.skills.push({ name: 'skill-moi', source: 'agent', content: '# Skill mới\n\nMô tả kỹ năng.\n' }); return d }); setOpen(draft.skills.length) }}><Icon name="plus" />Thêm skill riêng</Button>
    </div>
  )
}

/** Xem trước Markdown tối giản: tiêu đề, danh sách, đoạn. Chỉ để đọc thử persona; không render HTML từ nội dung. */
function MarkdownPreview({ text }) {
  return (
    <div className="rounded-inner border border-line p-5 text-[15px] leading-7">
      {text.split('\n').map((l, i) => l.startsWith('# ') ? <h3 key={i} className="m-0 mb-2 text-[18px] font-medium">{l.slice(2)}</h3>
        : l.startsWith('- ') ? <p key={i} className="m-0 pl-4 before:mr-2 before:content-['•']">{l.slice(2)}</p>
          : l.trim() ? <p key={i} className="m-0">{l}</p> : <div key={i} className="h-2" />)}
    </div>
  )
}
