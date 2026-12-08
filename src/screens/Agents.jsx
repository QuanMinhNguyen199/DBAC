import { Tooltip } from '@mantine/core'
import { useApp, runningEventFor } from '../store.jsx'
import { TENANT } from '../tenant.js'
import { BOT_STATUS, assistantName, byName, includesText } from '../lib.js'
import { BotStatus, Button, Card, CardHeader, CopyButton, EmptyNote, Icon, IconButton, InlineError, Mono, SearchInput, Select } from '../components/ui.jsx'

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

/* ---------- Phần dùng chung của danh sách Trợ lý (T01) ---------- */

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
      <SearchInput label="Lọc danh sách theo họ tên, mã cán bộ hoặc tài khoản" placeholder="Họ tên hoặc mã cán bộ" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-72" />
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

export function SourceErrors({ memoryOnly }) {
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

/* ---------- Ô dùng trong danh sách Trợ lý ---------- */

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

/** Agent chạy trong namespace nhưng không gắn trợ lý nào trong DB AOC. Báo DevOps chỉ chuẩn bị nội dung để sao chép. */
export function OrphanAgents() {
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
