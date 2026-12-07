import { useState } from 'react'
import { HISTORY_ANNOTATION, historyFor } from '../data.js'
import { TENANT } from '../tenant.js'
import { useApp, runningEventFor, eventsFor } from '../store.jsx'
import { BOT_STATUS, assistantName, byName, cx, eventTarget, eventTime, formatGib, staffSub, staffTitle, usedGib } from '../lib.js'
import { Button, Card, CardHeader, EmptyNote, Icon, IconButton, InlineError, MemoryMeter, Meter, Mono, RESULT_ICON, Skeleton } from '../components/ui.jsx'
import { RESULT } from '../lib.js'
import { LEGACY_FILTER } from './Agents.jsx'

const dash = <><span aria-hidden="true">—</span><span className="sr-only">Chưa có số liệu</span></>

/* ---------- Hàng chỉ số: thanh dạng viên + số lớn ---------- */

/** Thanh tỷ lệ: số liệu nằm ngoài thanh (dễ đọc ở mọi độ dài), thanh đậm trên rãnh nhạt cùng sắc. */
function PillBar({ label, value, total, onClick, loading, unknown }) {
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <button type="button" onClick={onClick} className="group grid min-w-0 gap-2.5 text-left">
      <span className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className="min-w-0 truncate text-muted group-hover:text-ink">{label}</span>
        {!loading && !unknown && <span className="font-medium tabular-nums">{value}/{total}<span className="ml-1.5 font-normal text-muted">{pct}%</span></span>}
      </span>
      {loading ? <Skeleton className="h-2.5 w-full !rounded-full" />
        : unknown ? <span className="text-[14px] text-muted">{dash} chưa có số liệu</span>
          : <Meter value={pct} size={10} label={`${label}: ${value}/${total}`} />}
    </button>
  )
}

function BigNumber({ value, label, icon, tone, detail, onClick, loading }) {
  return (
    <button type="button" onClick={onClick} className="group min-w-0 text-left">
      {loading ? <Skeleton className="mb-2 h-12 w-14" /> : (
        <span className={cx('block text-[36px] sm:text-[44px] leading-none font-normal tracking-[-0.03em] tabular-nums', value !== '—' && tone)}>{value === '—' ? dash : value}</span>
      )}
      <span className="mt-2 flex items-center gap-1.5 text-[14px] text-ink group-hover:underline underline-offset-4"><Icon name={icon} className="size-4 text-muted" />{label}</span>
      <span className="block text-[14px] text-muted">{detail}</span>
    </button>
  )
}

function MetricsRow() {
  const { counts, sources, events, bots, changeTab, loading } = useApp()
  const metricsOk = sources.metrics === 'ok', memoryOk = sources.memory === 'ok', logOk = sources.log === 'ok'
  const inactiveRunning = bots.filter(b => b.status === 'inactive' && runningEventFor(events, b.key)).length
  const success = events.filter(e => e.status === 'success').length
  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
        <PillBar label="Đang hoạt động" value={counts.active} total={counts.total} loading={loading} unknown={!metricsOk} onClick={() => changeTab('agents', { status: 'active' })} />
        <PillBar label="Bộ nhớ đo được" value={counts.measured} total={counts.total} loading={loading} unknown={!memoryOk} onClick={() => changeTab('agents', { sort: 'usage' })} />
        <PillBar label="Thao tác thành công" value={success} total={events.length} loading={loading} unknown={!logOk} onClick={() => changeTab('activity', { status: 'success' })} />
      </div>
      <div className="grid grid-cols-3 gap-6 lg:gap-10">
        <BigNumber loading={loading} value={metricsOk ? counts.inactive : '—'} tone={counts.inactive ? 'text-neg' : ''} icon="alert" label="Không hoạt động"
          detail={!metricsOk ? 'Chưa có số liệu' : inactiveRunning ? `${inactiveRunning} đang có thao tác` : 'Không có thao tác chạy'} onClick={() => changeTab('agents', { status: 'inactive' })} />
        <BigNumber loading={loading} value={memoryOk ? counts.high : '—'} tone={counts.high ? 'text-warn' : ''} icon="memory" label="Bộ nhớ từ 80%"
          detail={memoryOk ? `trên ${counts.measured} đo được` : 'Chưa lấy được'} onClick={() => changeTab('agents', { status: 'high' })} />
        <BigNumber loading={loading} value={logOk ? events.length : '—'} icon="clock" label="Thao tác 24 giờ"
          detail={logOk ? `${counts.failed} lỗi · ${counts.pending} đang chạy` : 'Chưa tải được'} onClick={() => changeTab('activity')} />
      </div>
    </div>
  )
}

/** Đích chính của thẻ: vùng bấm phủ cả thẻ (Card clickable). */
const ArrowLink = ({ label, onClick }) => <IconButton icon="arrow" label={label} onClick={onClick} cardLink />

/* ---------- Thẻ cột theo giờ: số trợ lý hoạt động, thanh bo tròn ---------- */

/** Giá trị theo từng giờ từ đường bậc thang: lấy điểm đo gần nhất trước mốc giờ đó. */
function hourlyBars(history24h) {
  const at = minute => [...history24h].reverse().find(p => p.minute <= minute)?.value
  const hours = Array.from({ length: 24 }, (_, i) => ({ minute: 18 + i * 60, label: `${String((10 + i) % 24).padStart(2, '0')}:00` }))
  const bars = hours.map(h => ({ ...h, value: at(h.minute) }))
  const now = history24h[history24h.length - 1]
  return [...bars, { minute: now.minute, label: now.label, value: now.value, now: true }]
}

function HourlyCard() {
  const { sources, snapshot, retrySource, loading, changeTab, counts, bots } = useApp()
  const bars = hourlyBars(historyFor(bots))
  // Trục đứng theo tổng trợ lý của phạm vi đang xem, chia 3 khoảng số nguyên.
  const step = Math.max(1, Math.ceil(counts.total / 3))
  const top = step * 3
  const showMark = bots.some(b => HISTORY_ANNOTATION.bots.includes(b.key))
  const lowest = bars.reduce((m, b) => b.value < m.value ? b : m)
  // Số không đổi suốt 24 giờ thì không có điểm “thấp nhất” để đánh dấu.
  const min = bars.some(b => b.value !== bars[0].value) ? lowest : null
  const now = bars[bars.length - 1]
  const markIndex = showMark ? bars.findIndex(b => b.minute >= HISTORY_ANNOTATION.minute) : -1
  const summary = `Hiện ${now.value} trợ lý lúc ${now.label}; ${min ? `thấp nhất ${min.value} lúc ${min.label}` : `giữ ${now.value} suốt 24 giờ`}.${showMark ? ` Có ${HISTORY_ANNOTATION.name} lúc ${HISTORY_ANNOTATION.time}; trùng thời điểm chưa đủ để kết luận nguyên nhân.` : ''}`
  return (
    <Card aria-labelledby="hourly-title" clickable className="area-hourly flex flex-col">
      <CardHeader id="hourly-title" title="Số trợ lý hoạt động, 24 giờ">
        <ArrowLink label="Mở danh sách trợ lý" onClick={() => changeTab('agents')} />
      </CardHeader>
      {loading ? <div className="flex-1 px-6 pb-6"><Skeleton className="h-[200px] w-full rounded-inner" /></div>
        : sources.metrics !== 'ok' ? (
          <InlineError className="mx-6 mb-6" title="Chưa lấy được lịch sử từ Prometheus" detail={`Không vẽ cột cho khoảng thiếu số liệu. Lần đo thành công gần nhất lúc ${snapshot}.`} onRetry={retrySource} />
        ) : (
          <div className="flex flex-1 flex-col px-6 pb-5">
            <div className="flex items-baseline gap-3">
              <span className="text-[40px] leading-none font-normal tracking-[-0.02em] tabular-nums">{now.value}<span className="text-[20px] text-muted">/{counts.total}</span></span>
              <span className="text-[14px] text-muted">trợ lý đang hoạt động lúc {now.label}</span>
            </div>
            <div role="img" aria-label={summary} className="relative mt-5 grid min-h-[180px] flex-1 grid-cols-[28px_minmax(0,1fr)] gap-2">
              <div aria-hidden="true" className="flex flex-col justify-between pb-6 text-right text-[12px] text-muted tabular-nums">{[3, 2, 1, 0].map(k => <span key={k}>{k * step}</span>)}</div>
              <div aria-hidden="true" className="relative flex items-stretch gap-[3px]">
                {bars.map((b, i) => (
                  <div key={b.minute} className="relative flex min-w-0 flex-1 flex-col items-center">
                    {i === markIndex && <span className="absolute -top-6 right-0 z-10 rounded-control bg-surface px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-ink shadow-[inset_0_0_0_1px_var(--color-line)]">{HISTORY_ANNOTATION.name} · {HISTORY_ANNOTATION.time}</span>}
                    <div className="relative w-full flex-1">
                      <span className="absolute inset-x-0 bottom-0 mx-auto h-full w-px border-l border-dashed border-control/60" />
                      <span className={cx('absolute inset-x-0 bottom-0 mx-auto w-[min(6px,70%)] rounded-full', b.now ? 'bg-action' : b === min ? 'bg-warn' : 'bg-meter/50')} style={{ height: `${(b.value / top) * 100}%` }} />
                      {b.now && <span className="absolute inset-x-0 -mt-7 mx-auto w-max rounded-control bg-action px-2 text-[12px] font-medium text-on-action tabular-nums" style={{ bottom: `calc(${(b.value / top) * 100}% + 6px)` }}>{b.value}</span>}
                      {b === min && <span className="absolute inset-x-0 mx-auto w-max text-[12px] font-medium text-warn tabular-nums" style={{ bottom: `calc(${(b.value / top) * 100}% + 4px)` }}>{b.value}</span>}
                    </div>
                    <span className="mt-2 h-4 text-[11px] whitespace-nowrap text-muted">{b.now ? 'Nay' : i % 6 === 0 ? b.label : ''}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Chú giải: mỗi màu cột nghĩa là gì; mốc thao tác chỉ ghi trùng thời điểm, không kết luận nguyên nhân. */}
            <ul className="m-0 mt-3 flex list-none flex-wrap items-center gap-x-5 gap-y-1 p-0 text-[13px] text-muted">
              <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-1.5 rounded-full bg-meter/50" />Số trợ lý hoạt động mỗi giờ</li>
              {min && <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-1.5 rounded-full bg-warn" />Thấp nhất: {min.value} lúc {min.label}</li>}
              <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-1.5 rounded-full bg-action" />Hiện tại</li>
              {showMark && <li>Nhãn trên cột: thao tác diễn ra lúc đó</li>}
            </ul>
          </div>
        )}
    </Card>
  )
}

/* ---------- Cần xử lý: bề mặt sáng, màu trạng thái theo từng vấn đề ---------- */

function inactiveContext(bot, events) {
  const running = runningEventFor(events, bot.key)
  if (running) return `${running.action} đang chạy từ ${eventTime(running)}`
  const failed = eventsFor(events, bot.key).find(e => e.status === 'failed')
  return failed ? `${failed.action} lúc ${eventTime(failed)} bị lỗi` : 'Chưa có thao tác xử lý'
}

/** Một dòng việc: bấm cả dòng để mở trợ lý; nút hành động bên phải vẫn bấm riêng. */
function TodoRow({ bot, icon, detail, action }) {
  const { openPanel } = useApp()
  return (
    <li className="row-click -mx-2 flex items-center gap-3 rounded-inner px-2 py-2.5">
      <span aria-hidden="true" className={cx('grid size-10 flex-none place-items-center rounded-full', icon === 'alert' ? 'bg-neg-bg text-neg' : 'bg-warn-bg text-warn')}><Icon name={icon} /></span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => openPanel('bot', bot.key)} className="card-link block max-w-full truncate text-left text-[15px] font-medium" title={`${staffTitle(bot)} · ${assistantName(bot)}`}>{staffTitle(bot)}</button>
        <p className="m-0 truncate text-[14px] text-muted">{staffSub(bot)} · {detail}</p>
      </div>
      {action}
    </li>
  )
}

function TodoGroup({ title, count, more, children, empty }) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-[14px] font-normal text-muted">{title}</h3>
        {count > 0 && more}
      </div>
      {count ? <ul className="m-0 list-none p-0">{children}</ul> : <p className="m-0 py-3 text-[14px] text-muted">{empty}</p>}
    </div>
  )
}

function InactiveAction({ bot }) {
  const { events, can, openPanel } = useApp()
  const running = runningEventFor(events, bot.key)
  if (running) return <IconButton size="sm" icon="clock" label={`Xem tiến trình ${running.action} của ${assistantName(bot)}`} onClick={() => openPanel('event', running.id)} />
  if (can.act) return <IconButton size="sm" tone="action" icon="wrench" label={`Repair ${assistantName(bot)}`} onClick={() => openPanel('confirm', bot.key)} />
  return <Icon name="chevron" className="size-4 text-muted" />
}

function NeedsAttention() {
  const { bots, events, sources, snapshot, changeTab, openPanel, retrySource, loading } = useApp()
  const inactive = bots.filter(b => b.status === 'inactive')
    .sort((a, b) => Number(!!runningEventFor(events, a.key)) - Number(!!runningEventFor(events, b.key)) || byName(a, b))
  const nearFull = bots.filter(b => b.memory !== null && b.memory >= 80).sort((a, b) => b.memory - a.memory)
  const metricsOk = sources.metrics === 'ok', memoryOk = sources.memory === 'ok'
  const issues = (metricsOk ? inactive.length : 0) + (memoryOk ? nearFull.length : 0)

  return (
    <Card aria-labelledby="todo-title" className="flex flex-col p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 id="todo-title" className="m-0 text-[19px] leading-7 font-normal">Cần xử lý</h2>
        <span className="text-[40px] leading-none font-normal tabular-nums">{loading || !metricsOk ? dash : issues}<span className="sr-only"> vấn đề</span></span>
      </div>
      {loading ? <div className="mt-6 space-y-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10 w-full rounded-inner" />)}</div>
        : !metricsOk ? (
          <InlineError className="mt-5" title="Chưa xác định được trợ lý cần xử lý" detail={`Thiếu số liệu trạng thái từ Prometheus. Lần đo thành công gần nhất lúc ${snapshot}.`} onRetry={retrySource} />
        ) : (
          <>
            <TodoGroup title="Không hoạt động" count={inactive.length} empty="Không có trợ lý nào không hoạt động."
              more={<IconButton size="sm" tone="ghost" icon="arrow" label={`Xem tất cả ${inactive.length} trợ lý không hoạt động`} onClick={() => changeTab('agents', { status: 'inactive' })} />}>
              {inactive.slice(0, 3).map(b => <TodoRow key={b.key} bot={b} icon="alert" detail={inactiveContext(b, events)} action={<InactiveAction bot={b} />} />)}
            </TodoGroup>
            {!memoryOk ? <InlineError className="mt-4" title="Chưa lấy được dung lượng bộ nhớ" onRetry={retrySource} /> : (
              <TodoGroup title="Bộ nhớ từ 80%" count={nearFull.length} empty="Không có trợ lý nào dùng từ 80% bộ nhớ."
                more={<IconButton size="sm" tone="ghost" icon="arrow" label={`Xem tất cả ${nearFull.length} trợ lý dùng từ 80% bộ nhớ`} onClick={() => changeTab('agents', { status: 'high' })} />}>
                {nearFull.slice(0, 3).map(b => (
                  <TodoRow key={b.key} bot={b} icon="memory" detail={`${formatGib(usedGib(b))}/${formatGib(b.capacityGib)} GiB · ${b.memory}%`}
                    action={<Icon name="chevron" className="size-4 text-muted" />} />
                ))}
              </TodoGroup>
            )}
          </>
        )}
    </Card>
  )
}

/* ---------- Thao tác gần đây ---------- */


function RecentEvents() {
  const { events, bots, sources, changeTab, openPanel, retrySource, loading } = useApp()
  return (
    <Card aria-labelledby="recent-title" clickable className="area-recent flex flex-col">
      <CardHeader id="recent-title" title="Thao tác gần đây">
        <ArrowLink label="Mở nhật ký thao tác" onClick={() => changeTab('activity')} />
      </CardHeader>
      {loading ? <div className="space-y-3 px-6 pb-6">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10 w-full rounded-inner" />)}</div>
        : sources.log !== 'ok' ? <InlineError className="mx-6 mb-6" title="Chưa tải được nhật ký thao tác" onRetry={retrySource} />
          : !events.length ? <EmptyNote>Chưa có thao tác trong 24 giờ qua.</EmptyNote> : (
            <ul className="m-0 list-none px-3 pb-3">
              {events.slice(0, 5).map(e => (
                <li key={e.id}>
                  <button type="button" onClick={() => openPanel('event', e.id)} className="flex w-full items-center gap-3 rounded-inner px-3 py-2.5 text-left transition-colors duration-150 hover:bg-hover">
                    <span className={cx('grid size-10 flex-none place-items-center rounded-full', e.status === 'failed' ? 'bg-neg-bg text-neg' : e.status === 'pending' ? 'bg-run-bg text-run' : 'bg-hover text-muted')} title={RESULT[e.status]}>
                      <Icon name={RESULT_ICON[e.status]} /><span className="sr-only">{RESULT[e.status]}: </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]"><span className="font-medium">{e.action}</span> · {eventTarget(e, bots)}</span>
                      <span className="block text-[14px] text-muted">{eventTime(e)} · {e.actor}</span>
                    </span>
                    <Icon name="chevron" className="size-4 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          )}
    </Card>
  )
}

/* ---------- Phân bố theo Agent: danh sách mở/đóng, một mục mở tại một thời điểm ---------- */

function Distribution({ tilesOpen, onToggleTiles }) {
  const { bots, sources, changeTab } = useApp()
  const metricsOk = sources.metrics === 'ok', memoryOk = sources.memory === 'ok'
  // Trợ lý chạy image cũ (chưa đóng gói theo Agent) gom thành một nhóm “Bản cũ” ở cuối.
  const groups = [...[...new Set(bots.map(b => b.agent).filter(Boolean))].sort(), ...(bots.some(b => b.legacy) ? [null] : [])].map(agent => {
    const list = bots.filter(b => b.agent === agent)
    const by = s => list.filter(b => b.status === s).length
    return { agent, total: list.length, active: by('active'), inactive: by('inactive'), off: by('off'), unknown: by('unknown'), high: list.filter(b => b.memory >= 80).length }
  })
  return (
    <Card aria-labelledby="dist-title" className="area-dist flex flex-col">
      <CardHeader id="dist-title" title="Theo Agent" />
      <div className="flex-1 px-6">
        {groups.map((g, i) => (
          <details key={g.agent ?? 'legacy'} name="agent-dist" open={i === 0} className="motion-details group border-b border-rule last:border-0">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2">
              {g.agent ? <Mono className="text-[14px]">{g.agent}</Mono> : <span className="text-[14px] text-muted">Bản cũ, chưa đóng gói theo Agent</span>}
              <Icon name="chevron" className="size-4 text-muted transition-transform duration-150 group-open:rotate-90" />
            </summary>
            <dl className="m-0 grid grid-cols-[1fr_auto] gap-y-1 pb-3 text-[14px]">
              <dt className="text-muted">Tổng</dt><dd className="m-0 text-right tabular-nums">{g.total}</dd>
              <dt className="text-muted">Hoạt động</dt><dd className="m-0 text-right tabular-nums">{metricsOk ? g.active : dash}</dd>
              <dt className="text-muted">Không hoạt động</dt><dd className={cx('m-0 text-right tabular-nums', metricsOk && g.inactive && 'font-medium text-neg')}>{metricsOk ? g.inactive : dash}</dd>
              {g.off > 0 && <><dt className="text-muted">Đã tắt</dt><dd className="m-0 text-right tabular-nums">{g.off}</dd></>}
              {metricsOk && g.unknown > 0 && <><dt className="text-muted">Chưa có số liệu</dt><dd className="m-0 text-right tabular-nums">{g.unknown}</dd></>}
              <dt className="text-muted">Bộ nhớ từ 80%</dt><dd className="m-0 text-right tabular-nums">{memoryOk ? g.high : dash}</dd>
            </dl>
            <div className="mb-3 flex gap-2">
              <Button size="sm" onClick={() => changeTab('agents', { agent: g.agent ?? LEGACY_FILTER })}><Icon name="users" />Trợ lý</Button>
              {g.agent ? <Button size="sm" onClick={() => changeTab('agent', { id: g.agent })}><Icon name="layers" />Agent</Button>
                : <Button size="sm" onClick={() => changeTab('upgrade')}><Icon name="upgrade" />Upgrade sang Agent</Button>}
            </div>
          </details>
        ))}
      </div>
      <div className="flex items-center justify-end gap-3 px-6 pt-2 pb-5">
        <Button size="sm" aria-expanded={tilesOpen} aria-controls="tile-map" onClick={onToggleTiles}>{tilesOpen ? 'Ẩn dạng ô' : 'Xem dạng ô'}</Button>
      </div>
    </Card>
  )
}

/* ---------- Theo đơn vị: hoạt động / tổng của từng đơn vị, số không hoạt động ---------- */

function UnitBreakdown() {
  const { bots, sources, changeTab, loading } = useApp()
  const metricsOk = sources.metrics === 'ok'
  const units = [...new Set(bots.map(b => b.staff?.unit ?? 'Dùng chung (không gắn cán bộ)'))].map(unit => {
    const list = bots.filter(b => (b.staff?.unit ?? 'Dùng chung (không gắn cán bộ)') === unit)
    return { unit, shared: !list[0].staff, total: list.length, active: list.filter(b => b.status === 'active').length, inactive: list.filter(b => b.status === 'inactive').length }
  }).sort((a, b) => b.inactive - a.inactive || a.unit.localeCompare(b.unit, 'vi'))
  if (loading || !units.length) return null
  return (
    <Card aria-labelledby="unit-title" className="p-6">
      <h2 id="unit-title" className="m-0 text-[19px] leading-7 font-normal">Theo đơn vị</h2>
      <ul className="m-0 mt-3 list-none p-0">
        {units.map(u => (
          <li key={u.unit}>
            <button type="button" onClick={() => changeTab('agents', u.shared ? {} : { unit: u.unit })}
              className="-mx-2 grid w-[calc(100%+16px)] gap-1 rounded-inner px-2 py-2 text-left transition-colors duration-150 hover:bg-hover">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[15px] font-medium">{u.unit}</span>
                <span className="flex-none text-[14px] tabular-nums">{metricsOk ? `${u.active}/${u.total}` : `—/${u.total}`}</span>
              </span>
              {metricsOk ? <Meter value={u.total ? (u.active / u.total) * 100 : 0} tone={u.inactive ? 'warn' : 'accent'} size={6} label={`${u.unit}: ${u.active}/${u.total} hoạt động`} /> : <span className="text-muted">{dash}</span>}
              {metricsOk && u.inactive > 0 && <span className="text-[13px] font-medium text-neg">{u.inactive} không hoạt động</span>}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function TileMap() {
  const { bots, openPanel } = useApp()
  const tone = { inactive: 'border-neg-line bg-neg-bg', unknown: 'border-line bg-ground', off: 'border-line bg-ground' }
  return (
    <Card id="tile-map" aria-labelledby="tiles-title">
      <CardHeader id="tiles-title" title="Bản đồ trợ lý" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2 px-6 pb-6">
        {[...bots].sort(byName).map(b => (
          <button key={b.key} type="button" onClick={() => openPanel('bot', b.key)}
            className={cx('min-w-0 rounded-inner border p-3 text-left transition-colors duration-150 hover:border-control', tone[b.status] || (b.memory >= 80 ? 'border-warn-line bg-warn-bg' : 'border-line bg-surface'))}>
            <span className="block truncate text-[14px] font-medium" title={assistantName(b)}>{staffTitle(b)}</span>
            <span className="mt-0.5 block text-[14px] text-muted">{BOT_STATUS[b.status]}</span>
            <span className="mt-2 block"><MemoryMeter memory={b.memory} wide /></span>
          </button>
        ))}
      </div>
    </Card>
  )
}

/* ---------- Màn Tổng quan ---------- */

export default function Overview() {
  const { counts, loading, can, changeTab } = useApp()
  const [tilesOpen, setTilesOpen] = useState(false)
  const header = null
  if (!loading && !counts.total) {
    return (
      <>
        {header}
        <Card>
          <CardHeader title="Chưa có trợ lý" />
          <EmptyNote action={can.act && <Button variant="dark" onClick={() => changeTab('onboard')}><Icon name="plus" />Thêm trợ lý</Button>}>
            {can.act ? `Tenant ${TENANT.id} chưa có trợ lý nào. Các chỉ số sẽ xuất hiện sau khi thêm trợ lý đầu tiên.` : `Tenant ${TENANT.id} chưa có trợ lý nào. Liên hệ người vận hành để thêm trợ lý.`}
          </EmptyNote>
        </Card>
        <RecentEvents />
      </>
    )
  }
  return (
    <>
      {header}
      <MetricsRow />
      <div className="bento">
        <HourlyCard />
        <div className="area-todo flex min-w-0 flex-col gap-4 self-start">
          <NeedsAttention />
          <UnitBreakdown />
        </div>
        <Distribution tilesOpen={tilesOpen} onToggleTiles={() => setTilesOpen(o => !o)} />
        <RecentEvents />
      </div>
      {tilesOpen && <TileMap />}
    </>
  )
}
