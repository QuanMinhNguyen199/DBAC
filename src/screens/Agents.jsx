import { Tooltip } from '@mantine/core'
import { useApp, runningEventFor } from '../store.jsx'
import { TENANT } from '../tenant.js'
import { BOT_STATUS, MEMORY_LEVELS, agentText, assistantName, byName, cx, formatGib, includesText, memoryLevelOf, staffSub, staffTitle, usedGib } from '../lib.js'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { BotStatus, Button, Card, CardHeader, CopyButton, EmptyNote, Icon, IconButton, InlineError, MemoryLevel, MemoryMeter, Mono, SearchInput, Segments, Select, StatusText } from '../components/ui.jsx'

const PAGE_SIZE = 25
/**
 * Thứ tự “Cần xử lý trước”: không hoạt động (biết lúc ngừng) → đang khởi động → chưa có số liệu → hoạt động → đã tắt.
 * Theo doc/07-12 mục 6: dòng “hơn 7 ngày” và “Chưa có Agent” luôn nằm cuối.
 */
const STATUS_ORDER = { inactive: 0, starting: 1, unknown: 2, active: 3, off: 4, stale: 5, noagent: 6 }
/** Tooltip hiện khi rê chuột và khi focus bằng bàn phím. */
const TIP_EVENTS = { hover: true, focus: true, touch: false }
const statusRank = b => STATUS_ORDER[b.stale ? 'stale' : b.status]
/** Giá trị bộ lọc Agent cho trợ lý chạy image cũ (chưa đóng gói theo Agent). */
export const LEGACY_FILTER = '__legacy'
const staffText = b => `${assistantName(b)} ${b.account} ${b.staff?.staffId ?? ''} ${b.staff?.fullName ?? ''}`
export const SORTS = {
  attention: { label: 'Cần xử lý trước', fn: (a, b) => statusRank(a) - statusRank(b) || byName(a, b) },
  name: { label: 'Tên A–Z', fn: byName },
  usage: { label: 'Bộ nhớ dùng nhiều trước', fn: (a, b) => (b.memory ?? -1) - (a.memory ?? -1) || byName(a, b) },
}

/* ---------- Phần dùng chung (cũng dùng ở danh sách Trợ lý T01) ---------- */

export function useFilteredBots(list) {
  const { bots, q, agent, version, unit } = useApp()
  return (list ?? bots).filter(b => includesText(staffText(b), q) && (!unit || b.staff?.unit === unit)
    && (!agent || (agent === LEGACY_FILTER ? !!b.legacy : b.agent === agent)) && (!version || b.version === version))
}

/** Đơn vị và phòng ban của cán bộ, hai dòng. Trợ lý dùng chung không có đơn vị. */
export function UnitCell({ bot }) {
  if (!bot.staff) return <span className="text-[14px] text-muted">Dùng chung</span>
  return <span className="block leading-5"><span className="block truncate">{bot.staff.unit}</span><span className="block truncate text-[14px] text-muted">{bot.staff.dept}</span></span>
}

/** Thanh công cụ: tìm trong bảng, lọc Agent, sắp xếp; children là hành động thêm. */
export function ListToolbar({ sortOptions, defaultSort, children, hideUnit }) {
  const { bots, q, agent, unit, sort, setFilter } = useApp()
  const agents = [...new Set(bots.map(b => b.agent).filter(Boolean))]
  const units = [...new Set(bots.map(b => b.staff?.unit).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput label="Lọc danh sách theo họ tên hoặc tài khoản" placeholder="Họ tên hoặc tài khoản" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-72" />
      {!hideUnit && units.length > 1 && (
        <Select label="Đơn vị" value={unit} onChange={e => setFilter('unit', e.target.value)} className="min-w-[10rem] flex-1 sm:flex-none">
          <option value="">Mọi đơn vị</option>
          {units.map(u => <option key={u} value={u}>{u}</option>)}
        </Select>
      )}
      <Select label="Agent" value={agent} onChange={e => setFilter('agent', e.target.value)} className="min-w-[10rem] flex-1 sm:flex-none">
        <option value="">Mọi Agent</option>
        {agents.map(a => <option key={a} value={a}>{a}</option>)}
        {bots.some(b => b.legacy) && <option value={LEGACY_FILTER}>Bản cũ, chưa đóng gói theo Agent</option>}
      </Select>
      <Select label="Sắp xếp" value={sort || defaultSort} onChange={e => setFilter('sort', e.target.value)} className="min-w-[10rem] flex-1 sm:flex-none">
        {sortOptions.map(k => <option key={k} value={k}>{SORTS[k].label}</option>)}
      </Select>
      {children}
    </div>
  )
}

/** Hàng bộ lọc trạng thái + số dòng đang hiện. children là một <Segments>. */
export function ChipRow({ shown, total, children, unit = 'trợ lý' }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 max-w-full">{children}</div>
      <p className="m-0 text-[14px] text-muted tabular-nums" aria-live="polite">{shown}/{total} {unit}</p>
    </div>
  )
}

export function NoMatch() {
  const { clearFilters } = useApp()
  return <EmptyNote action={<Button size="sm" onClick={clearFilters}>Bỏ bộ lọc</Button>}>Không có trợ lý phù hợp. Thử đổi từ khóa hoặc bỏ bộ lọc.</EmptyNote>
}

export function NoBots() {
  const { can, changeTab } = useApp()
  return (
    <EmptyNote action={can.act && <Button variant="dark" onClick={() => changeTab('onboard')}><Icon name="plus" />Thêm trợ lý</Button>}>
      {can.act ? 'Chưa có trợ lý nào trong cụm này.' : 'Chưa có trợ lý nào. Liên hệ người vận hành để thêm trợ lý.'}
    </EmptyNote>
  )
}

function SourceErrors({ memoryOnly }) {
  const { sources, snapshot, retrySource } = useApp()
  if (sources.metrics !== 'ok' && !memoryOnly) {
    return <InlineError title="Chưa cập nhật được trạng thái và bộ nhớ. Danh sách trợ lý vẫn hiển thị." detail={`Lần đo thành công gần nhất lúc ${snapshot}. Các ô chưa xác định hiển thị “—”.`} onRetry={retrySource} />
  }
  if (sources.memory !== 'ok') {
    return <InlineError title="Chưa lấy được dung lượng bộ nhớ" detail={memoryOnly ? `Lần đo thành công gần nhất lúc ${snapshot}.` : 'Trạng thái Agent vẫn được cập nhật bình thường.'} onRetry={retrySource} />
  }
  return null
}


/**
 * Cột Agent (doc/07-12 mục 3): tên Agent, dưới là phiên bản; Bản cũ chỉ ghi chữ xám, tooltip là tên image;
 * chưa có Agent ghi “—”. Tên Agent dài được xuống dòng, không cắt.
 */
export function AgentVersion({ bot }) {
  const { changeTab, allAgents } = useApp()
  if (bot.legacy) return (
    <Tooltip label={bot.legacy.image} events={TIP_EVENTS}>
      <span tabIndex={0} className="cursor-help text-muted">Bản cũ</span>
    </Tooltip>
  )
  if (!bot.agent) return <span className="text-muted">—</span>
  const name = allAgents.find(a => a.code === bot.agent)?.name ?? bot.agent
  return (
    <button type="button" onClick={() => changeTab('agent', { id: bot.agent, version: bot.version })} className="block max-w-[260px] text-left leading-5 hover:underline underline-offset-4">
      <span className="block">{name}</span><Mono className="text-muted">{bot.version}</Mono>
    </button>
  )
}

/* ---------- Tab Agent của Giám sát (D02) ---------- */

export function NeededAction({ bot }) {
  const { events, can, openPanel } = useApp()
  if (bot.status !== 'inactive') return null
  const running = runningEventFor(events, bot.key)
  if (running) return <IconButton size="sm" icon="clock" label={`Xem ${running.action} đang chạy cho ${assistantName(bot)}`} onClick={() => openPanel('event', running.id)} />
  if (!can.act) return null
  return <IconButton size="sm" tone="action" icon="wrench" label={`Repair ${assistantName(bot)}`} onClick={() => openPanel('confirm', bot.key)} />
}

/** Ngày Onboard của cán bộ và số ngày đã qua; trợ lý dùng chung không có hồ sơ cán bộ. */
export function OnboardCell({ bot }) {
  if (!bot.staff?.onboardedAt) return <span className="text-muted">—</span>
  return <span className="block leading-5 tabular-nums">{bot.staff.onboardedAt}<span className="block text-[14px] text-muted">{bot.staff.onboardedDays} ngày trước</span></span>
}

/** Khoảng thời gian cạnh trạng thái và tooltip của nó (doc/07-12 mục 2). */
export function statusTime(bot) {
  if (bot.status === 'active' && bot.upFor) return [bot.upFor, `Chạy được ${bot.upFor}`]
  if (bot.status === 'inactive' && bot.stale) return [bot.downFor, 'Không thấy Agent chạy trong 7 ngày']
  if (bot.status === 'inactive' && bot.downSince) return [bot.downFor, `Ngừng từ ${bot.downSince}`]
  if (bot.status === 'off') return ['Theo DB', 'Đã tắt theo cơ sở dữ liệu AOC']
  return null
}

/** Trạng thái kèm khoảng thời gian chữ xám; rê chuột hoặc focus vào khoảng thời gian để xem mốc cụ thể. */
export function StatusCell({ bot, plain }) {
  const time = statusTime(bot)
  // plain: dùng trong dòng mobile (cả dòng là một nút), không đặt phần tử focus được bên trong.
  if (plain) return <span className="flex flex-wrap items-baseline gap-x-2"><BotStatus status={bot.status} />{time && <span className="text-[14px] text-muted">{time[0]}</span>}</span>
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <BotStatus status={bot.status} />
      {time && (
        <Tooltip label={time[1]} events={TIP_EVENTS}>
          <span tabIndex={0} className="cursor-help text-[14px] whitespace-nowrap text-muted">{time[0]}</span>
        </Tooltip>
      )}
    </span>
  )
}

export function AgentsScreen() {
  const { bots, status, sort, page, setFilter, openPanel, loading, staffNoAgent } = useApp()
  const base = useFilteredBots()
  const noAgentRows = useFilteredBots(staffNoAgent)
  const rows = base.filter(b => !status || (status === 'high' ? b.memory >= 80 : b.status === status)).sort(SORTS[sort || 'attention'].fn)
  return (
    <>
      <ChipRow shown={status === 'noagent' ? noAgentRows.length : rows.length} total={status === 'noagent' ? staffNoAgent.length : bots.length} unit={status === 'noagent' ? 'cán bộ' : 'trợ lý'}>
        <Segments label="Lọc theo trạng thái" value={status} onChange={v => setFilter('status', v)}
          options={[{ value: '', label: 'Tất cả' }, ...['inactive', 'active', 'starting', 'off', 'unknown'].filter(s => s === 'inactive' || s === 'active' || bots.some(b => b.status === s)).map(s => ({ value: s, label: BOT_STATUS[s] })), { value: 'high', label: 'Bộ nhớ từ 80%' }, ...(staffNoAgent.length ? [{ value: 'noagent', label: BOT_STATUS.noagent }] : [])]} />
      </ChipRow>
      {status === 'noagent' ? <NoAgentTable rows={noAgentRows} /> : <>
      <SourceErrors />
      <Card className="p-2">
        <DataTable
          label="Danh sách trạng thái Agent" loading={loading} rows={rows} rowKey={b => b.key}
          page={Number(page) || 1} pageSize={PAGE_SIZE} onPage={n => setFilter('page', String(n))} unit="trợ lý"
          empty={bots.length ? <NoMatch /> : <NoBots />}
          columns={[
            { key: 'who', header: 'Trợ lý', className: 'w-[22%] max-w-0', cell: b => <IdentityCell title={staffTitle(b)} sub={staffSub(b)} onOpen={() => openPanel('bot', b.key)} /> },
            { key: 'unit', header: 'Đơn vị · phòng ban', className: 'max-w-[220px]', cell: b => <UnitCell bot={b} /> },
            { key: 'status', header: 'Trạng thái', cell: b => <StatusCell bot={b} /> },
            { key: 'memory', header: 'Bộ nhớ dài hạn', num: true, cell: b => <MemoryMeter memory={b.memory} /> },
            { key: 'agent', header: 'Agent', cell: b => <AgentVersion bot={b} /> },
            { key: 'onboard', header: 'Ngày Onboard', className: 'whitespace-nowrap', cell: b => <OnboardCell bot={b} /> },
            { key: 'action', header: <span className="sr-only">Việc cần làm</span>, num: true, cell: b => <NeededAction bot={b} /> },
          ]}
          mobile={b => (
            <MobileRow onOpen={() => openPanel('bot', b.key)} title={staffTitle(b)} aside={<BotStatus status={b.status} />}
              meta={`${staffSub(b)} · ${b.staff?.unit ?? 'Dùng chung'} · ${b.memory === null ? 'Bộ nhớ —' : `Bộ nhớ ${b.memory}%`} · ${agentText(b)}${b.staff?.onboardedAt ? ` · Onboard ${b.staff.onboardedAt}` : ''}`} />
          )}
        />
      </Card>
      </>}
      <OrphanAgents />
    </>
  )
}

/** Cán bộ có hồ sơ nhưng chưa có Agent: không phải trợ lý, nên tách bảng riêng và có lối Onboard. */
function NoAgentTable({ rows }) {
  const { can, changeTab } = useApp()
  return (
    <Card className="p-2">
      <DataTable label="Cán bộ chưa có Agent" rows={rows} rowKey={r => r.key} unit="cán bộ"
        empty={<NoMatch />}
        columns={[
          { key: 'who', header: 'Cán bộ', className: 'w-[30%] max-w-0', cell: r => <IdentityCell title={r.staff.fullName} sub={`${r.staff.staffId} · ${r.account}`} /> },
          { key: 'unit', header: 'Đơn vị · phòng ban', cell: r => <UnitCell bot={r} /> },
          { key: 'note', header: 'Ghi chú', cell: r => <span className="text-[14px] text-muted">{r.note}</span> },
          { key: 'act', header: <span className="sr-only">Thao tác</span>, num: true, cell: () => can.act ? <Button size="sm" onClick={() => changeTab('onboard')}><Icon name="plus" />Onboard</Button> : null },
        ]}
        mobile={r => <MobileRow title={r.staff.fullName} aside={<BotStatus status="noagent" />} meta={`${r.staff.staffId} · ${r.staff.unit} · ${r.note}`} onOpen={() => can.act && changeTab('onboard')} />}
      />
    </Card>
  )
}

/** Agent chạy trong namespace nhưng không gắn trợ lý nào trong DB AOC. Báo DevOps chỉ chuẩn bị nội dung để sao chép. */
function OrphanAgents() {
  const { orphanAgents } = useApp()
  if (!orphanAgents.length) return null
  const text = `Agent không gắn trợ lý nào trong AOC (namespace ${TENANT.namespace}):\n${orphanAgents.map(a => `- ${a.name}: ${BOT_STATUS[a.status]} ${a.since}`).join('\n')}\nNhờ DevOps kiểm tra và gỡ nếu không còn dùng.`
  return (
    <Card aria-labelledby="orphan-title">
      <CardHeader id="orphan-title" title="Agent không rõ chủ" meta="Đang chạy nhưng không gắn trợ lý nào trong AOC. Báo DevOps kiểm tra.">
        <CopyButton text={text} label="Sao chép nội dung báo DevOps" />
      </CardHeader>
      <ul className="m-0 list-none px-6 pb-5">
        {orphanAgents.map(a => (
          <li key={a.name} className="flex flex-wrap items-center justify-between gap-2 border-t border-rule py-3">
            <Mono>{a.name}</Mono>
            <span className="text-[14px] text-muted">{BOT_STATUS[a.status]} · {a.since}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ---------- Tab Bộ nhớ dài hạn (D03) ---------- */

const LEVEL_CHIPS = ['critical', 'band', 'normal', 'unknown']

/**
 * Cán bộ có dùng được bộ nhớ dài hạn không: tách khỏi mức dung lượng.
 * Agent ngừng thì cán bộ chưa dùng được dù bộ nhớ vẫn còn trên đĩa.
 */
export function usability(b) {
  if (b.status === 'inactive') return ['neg', 'alert', 'Cán bộ chưa dùng được', b.downSince ? `Agent ngừng từ ${b.downSince}, bộ nhớ vẫn còn` : 'Agent ngừng, bộ nhớ vẫn còn']
  if (b.status === 'off') return ['quiet', 'power', 'Đã tắt', 'Bộ nhớ giữ theo quy định lưu trữ']
  if (b.status === 'unknown') return ['quiet', 'help', 'Chưa rõ', 'Chưa có số liệu trạng thái Agent']
  if (b.memory !== null && b.memory >= 90) return ['warn', 'alert', 'Sắp đầy', 'Báo DevOps tăng dung lượng']
  return ['quiet', 'check', 'Dùng được', null]
}
function Usability({ bot }) {
  const [tone, icon, label, note] = usability(bot)
  return <span className="flex flex-col items-start gap-0.5"><StatusText tone={tone} icon={icon}>{label}</StatusText>{note && <span className="text-[14px] text-muted">{note}</span>}</span>
}

export function MemoryScreen() {
  const { bots, status, sort, page, setFilter, openPanel, loading } = useApp()
  const base = useFilteredBots()
  const level = MEMORY_LEVELS[status]
  const rows = base.filter(b => status === 'unusable' ? b.status === 'inactive' : !level || level.test(b.memory)).sort(SORTS[sort || 'usage'].fn)
  const usage = b => b.memory === null ? '—' : `${formatGib(usedGib(b))} / ${formatGib(b.capacityGib)} GiB`
  return (
    <>
      <ChipRow shown={rows.length} total={bots.length}>
        <Segments label="Lọc theo mức sử dụng" value={status} onChange={v => setFilter('status', v)}
          options={[{ value: '', label: 'Tất cả' }, ...(status === 'high' ? [{ value: 'high', label: MEMORY_LEVELS.high.label }] : []), ...LEVEL_CHIPS.map(k => ({ value: k, label: MEMORY_LEVELS[k].label })), { value: 'unusable', label: 'Cán bộ chưa dùng được' }]} />
      </ChipRow>
      <SourceErrors memoryOnly />
      <Card className="p-2">
        <DataTable
          label="Danh sách bộ nhớ dài hạn" loading={loading} rows={rows} rowKey={b => b.key}
          page={Number(page) || 1} pageSize={PAGE_SIZE} onPage={n => setFilter('page', String(n))} unit="trợ lý"
          empty={bots.length ? <NoMatch /> : <NoBots />}
          columns={[
            { key: 'who', header: 'Trợ lý', className: 'w-[26%] max-w-0', cell: b => <IdentityCell mono title={assistantName(b)} sub={b.staff ? `${b.account} · ${b.staff.unit}` : b.account} onOpen={() => openPanel('bot', b.key)} /> },
            { key: 'used', header: 'Đã dùng / Tổng', num: true, cell: b => <span className={cx('whitespace-nowrap', b.memory === null && 'text-muted')}>{usage(b)}</span> },
            { key: 'ratio', header: 'Tỷ lệ', num: true, cell: b => <MemoryMeter memory={b.memory} /> },
            { key: 'level', header: 'Mức sử dụng', cell: b => <MemoryLevel memory={b.memory} /> },
            { key: 'use', header: 'Với cán bộ', className: 'min-w-[200px]', cell: b => <Usability bot={b} /> },
            { key: 'since', header: 'Ngày Onboard', cell: b => b.staff?.onboardedAt ? <span className="block leading-5 tabular-nums"><span className="block">{b.staff.onboardedAt}</span><span className="block text-[14px] text-muted">{b.staff.onboardedDays} ngày trước</span></span> : <span className="text-muted">—</span> },
          ]}
          mobile={b => (
            <MobileRow onOpen={() => openPanel('bot', b.key)} title={assistantName(b)}
              aside={b.status === 'inactive' ? <Usability bot={b} /> : memoryLevelOf(b.memory) === 'normal' ? <span className="text-[14px] tabular-nums">{b.memory}%</span> : <MemoryLevel memory={b.memory} />}
              meta={`${usage(b)}${b.memory !== null ? ` · ${b.memory}%` : ''} · ${b.staff?.unit ?? 'Dùng chung'}`} />
          )}
        />
      </Card>
    </>
  )
}
