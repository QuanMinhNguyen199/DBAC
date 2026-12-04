import { useApp, runningEventFor } from '../store.jsx'
import { BOT_STATUS, MEMORY_LEVELS, assistantName, byName, cx, formatGib, includesText, memoryLevelOf, usedGib } from '../lib.js'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { BotStatus, Button, Card, EmptyNote, Icon, IconButton, InlineError, MemoryLevel, MemoryMeter, Mono, SearchInput, Segments, Select } from '../components/ui.jsx'

const PAGE_SIZE = 25
const STATUS_ORDER = { inactive: 0, unknown: 1, active: 2, off: 3 }
export const SORTS = {
  attention: { label: 'Cần xử lý trước', fn: (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || byName(a, b) },
  name: { label: 'Tên A–Z', fn: byName },
  usage: { label: 'Bộ nhớ dùng nhiều trước', fn: (a, b) => (b.memory ?? -1) - (a.memory ?? -1) || byName(a, b) },
}

/* ---------- Phần dùng chung (cũng dùng ở danh sách Trợ lý T01) ---------- */

export function useFilteredBots() {
  const { bots, q, agent, version } = useApp()
  return bots.filter(b => includesText(`${b.name} ${assistantName(b)} ${b.account}`, q) && (!agent || b.agent === agent) && (!version || b.version === version))
}

/** Thanh công cụ: tìm trong bảng, lọc Agent, sắp xếp; children là hành động thêm. */
export function ListToolbar({ sortOptions, defaultSort, children }) {
  const { bots, q, agent, sort, setFilter } = useApp()
  const agents = [...new Set(bots.map(b => b.agent))]
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput label="Lọc danh sách theo tên hoặc tài khoản" placeholder="Tên hoặc tài khoản" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-64" />
      <Select label="Agent" value={agent} onChange={e => setFilter('agent', e.target.value)} className="flex-1 sm:flex-none">
        <option value="">Mọi Agent</option>
        {agents.map(a => <option key={a} value={a}>{a}</option>)}
      </Select>
      <Select label="Sắp xếp" value={sort || defaultSort} onChange={e => setFilter('sort', e.target.value)} className="flex-1 sm:flex-none">
        {sortOptions.map(k => <option key={k} value={k}>{SORTS[k].label}</option>)}
      </Select>
      {children}
    </div>
  )
}

/** Hàng bộ lọc trạng thái + số dòng đang hiện. children là một <Segments>. */
export function ChipRow({ shown, total, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 max-w-full">{children}</div>
      <p className="m-0 text-[14px] text-muted tabular-nums" aria-live="polite">{shown}/{total} trợ lý</p>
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


/** Agent · phiên bản: liên kết về đúng chi tiết phiên bản (§4 điều hướng theo ngữ cảnh). */
export function AgentVersion({ bot }) {
  const { changeTab } = useApp()
  return (
    <button type="button" onClick={() => changeTab('agent', { id: bot.agent, version: bot.version })} className="block text-left leading-5 hover:underline underline-offset-4">
      <Mono>{bot.agent}</Mono><br /><Mono className="text-muted">{bot.version}</Mono>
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

export function AgentsScreen() {
  const { bots, status, sort, page, setFilter, openPanel, loading } = useApp()
  const base = useFilteredBots()
  const rows = base.filter(b => !status || b.status === status).sort(SORTS[sort || 'attention'].fn)
  return (
    <>
      <ChipRow shown={rows.length} total={bots.length}>
        <Segments label="Lọc theo trạng thái" value={status} onChange={v => setFilter('status', v)}
          options={[{ value: '', label: 'Tất cả' }, ...['inactive', 'active', 'off', 'unknown'].map(s => ({ value: s, label: BOT_STATUS[s] }))]} />
      </ChipRow>
      <SourceErrors />
      <Card className="p-2">
        <DataTable
          label="Danh sách trạng thái Agent" loading={loading} rows={rows} rowKey={b => b.key}
          page={Number(page) || 1} pageSize={PAGE_SIZE} onPage={n => setFilter('page', String(n))} unit="trợ lý"
          empty={bots.length ? <NoMatch /> : <NoBots />}
          columns={[
            { key: 'who', header: 'Trợ lý · tài khoản', className: 'w-[32%] max-w-0', cell: b => <IdentityCell mono title={assistantName(b)} sub={b.account} onOpen={() => openPanel('bot', b.key)} /> },
            { key: 'status', header: 'Trạng thái', cell: b => (
              <span className="flex flex-col items-start gap-0.5">
                <BotStatus status={b.status} />
                {b.status === 'off' && <span className="text-[14px] text-muted">Theo DB</span>}
              </span>
            ) },
            { key: 'memory', header: 'Bộ nhớ dài hạn', num: true, cell: b => <MemoryMeter memory={b.memory} /> },
            { key: 'agent', header: 'Agent · phiên bản', cell: b => <AgentVersion bot={b} /> },
            { key: 'action', header: <span className="sr-only">Việc cần làm</span>, num: true, cell: b => <NeededAction bot={b} /> },
          ]}
          mobile={b => (
            <MobileRow onOpen={() => openPanel('bot', b.key)} title={assistantName(b)} aside={<BotStatus status={b.status} />}
              meta={`${b.account} · ${b.memory === null ? 'Bộ nhớ —' : `Bộ nhớ ${b.memory}%`} · ${b.agent} ${b.version}`} />
          )}
        />
      </Card>
    </>
  )
}

/* ---------- Tab Bộ nhớ dài hạn (D03) ---------- */

const LEVEL_CHIPS = ['critical', 'band', 'normal', 'unknown']

export function MemoryScreen() {
  const { bots, status, sort, page, setFilter, openPanel, loading } = useApp()
  const base = useFilteredBots()
  const level = MEMORY_LEVELS[status]
  const rows = base.filter(b => !level || level.test(b.memory)).sort(SORTS[sort || 'usage'].fn)
  const usage = b => b.memory === null ? '—' : `${formatGib(usedGib(b))} / ${formatGib(b.capacityGib)} GiB`
  return (
    <>
      <ChipRow shown={rows.length} total={bots.length}>
        <Segments label="Lọc theo mức sử dụng" value={status} onChange={v => setFilter('status', v)}
          options={[{ value: '', label: 'Tất cả' }, ...(status === 'high' ? [{ value: 'high', label: MEMORY_LEVELS.high.label }] : []), ...LEVEL_CHIPS.map(k => ({ value: k, label: MEMORY_LEVELS[k].label }))]} />
      </ChipRow>
      <SourceErrors memoryOnly />
      <Card className="p-2">
        <DataTable
          label="Danh sách bộ nhớ dài hạn" loading={loading} rows={rows} rowKey={b => b.key}
          page={Number(page) || 1} pageSize={PAGE_SIZE} onPage={n => setFilter('page', String(n))} unit="trợ lý"
          empty={bots.length ? <NoMatch /> : <NoBots />}
          columns={[
            { key: 'who', header: 'Trợ lý', className: 'w-[30%] max-w-0', cell: b => <IdentityCell mono title={assistantName(b)} sub={b.status === 'off' ? `${b.account} · Đã tắt` : b.account} onOpen={() => openPanel('bot', b.key)} /> },
            { key: 'used', header: 'Đã dùng / Tổng', num: true, cell: b => <span className={cx('whitespace-nowrap', b.memory === null && 'text-muted')}>{usage(b)}</span> },
            { key: 'ratio', header: 'Tỷ lệ', num: true, cell: b => <MemoryMeter memory={b.memory} /> },
            { key: 'level', header: 'Mức sử dụng', cell: b => <MemoryLevel memory={b.memory} /> },
            { key: 'agent', header: 'Agent · phiên bản', cell: b => <AgentVersion bot={b} /> },
          ]}
          mobile={b => (
            <MobileRow onOpen={() => openPanel('bot', b.key)} title={assistantName(b)}
              aside={memoryLevelOf(b.memory) === 'normal' ? <span className="text-[14px] tabular-nums">{b.memory}%</span> : <MemoryLevel memory={b.memory} />}
              meta={`${usage(b)}${b.memory !== null ? ` · ${b.memory}%` : ''} · ${b.agent}`} />
          )}
        />
      </Card>
    </>
  )
}
