import { useEffect, useRef } from 'react'
import { Drawer } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { ONBOARD_STEPS } from '../data.js'
import { useApp, runningEventFor, eventsFor } from '../store.jsx'
import { BOT_STATUS, MEMORY_LEVELS, ROLES, STAFF_STATUS, accountSlug, cx, podName, eventTime, formatGib, memoryLevelOf, usedGib, assistantName } from '../lib.js'
import { eventNote } from '../screens/Activity.jsx'
import { DemoControls, systemComponents } from './Shell.jsx'
import { McpDetail } from '../screens/Mcp.jsx'
import { TENANT, tenantProfile } from '../tenant.js'
import { HouseholdDetail } from '../screens/Hkd.jsx'
import { BASE_LATEST } from '../fixtures.js'
import { BotStatus, Button, CopyButton, DemoBox, Icon, IconButton, MemoryLevel, MemoryMeter, Mono, ResultStatus, Segments, StatusText } from './ui.jsx'

/* ---------- Khung nội dung ---------- */

function Section({ title, children }) {
  return (
    <section className="border-t border-rule px-5 py-4 md:px-6">
      <h3 className="m-0 mb-2 text-[14px] font-normal text-muted">{title}</h3>
      {children}
    </section>
  )
}

function Head({ eyebrow, title, sub, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [title])
  return (
    <div className="px-5 pt-5 pr-16 pb-4 md:px-6 md:pt-6 md:pr-16">
      {eyebrow && <p className="m-0 text-[14px] text-muted">{eyebrow}</p>}
      <h2 id="panel-title" ref={ref} tabIndex={-1} data-autofocus className="m-0 text-[28px] leading-9 font-normal tracking-[-0.02em] outline-none">{title}</h2>
      {sub && <p className="m-0 mt-0.5 text-[14px] text-muted">{sub}</p>}
      {children}
    </div>
  )
}

const Note = ({ children }) => <p className="m-0 text-[14px] text-muted">{children}</p>
const ViewOnly = () => <Note>Tài khoản của bạn chỉ có quyền xem. Cần vai trò Vận hành để Repair, Reset hoặc chạy lại; liên hệ quản trị viên AOC của đơn vị.</Note>

/** Hồ sơ cán bộ (DB AOC): tách khỏi trạng thái Agent. Pod dùng chung (HKD) không có hồ sơ cán bộ. */
export function StaffRows({ staff }) {
  if (!staff) return <Note>Trợ lý dùng chung, không gắn hồ sơ cán bộ.</Note>
  return (
    <dl className="m-0 grid grid-cols-[132px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[15px]">
      <dt className="text-muted">Họ tên</dt><dd className="m-0">{staff.fullName}</dd>
      <dt className="text-muted">Mã cán bộ</dt><dd className="m-0"><Mono>{staff.staffId}</Mono></dd>
      <dt className="text-muted">Đơn vị</dt><dd className="m-0">{staff.unit}</dd>
      <dt className="text-muted">Phòng ban</dt><dd className="m-0">{staff.dept}</dd>
      <dt className="text-muted">Vai trò</dt><dd className="m-0">{staff.role} · {staff.title}</dd>
      <dt className="text-muted">Trạng thái cán bộ</dt><dd className="m-0">{staff.status === 'active' ? STAFF_STATUS.active : <StatusText tone="warn" icon="alert">{STAFF_STATUS[staff.status]}</StatusText>}</dd>
      <dt className="text-muted">Ngày Onboard</dt><dd className="m-0 tabular-nums">{staff.onboardedAt ? <>{staff.onboardedAt} <span className="text-muted">· {staff.onboardedDays} ngày trước</span></> : '—'}</dd>
    </dl>
  )
}

/** Agent · phiên bản trong panel; trợ lý chạy image cũ ghi “Bản cũ” kèm tag image. */
function AgentLine({ bot, onOpen }) {
  if (bot.legacy) return <p className="m-0 text-[15px]">Bản cũ, chưa đóng gói theo Agent · <Mono className="text-[14px] text-muted">{bot.legacy.tag}</Mono></p>
  return <button type="button" onClick={onOpen} className="m-0 text-left text-[15px] hover:underline underline-offset-4"><Mono className="text-[14px]">{bot.agent}</Mono> · <Mono className="text-[14px] text-muted">{bot.version}</Mono></button>
}

function Technical({ rows }) {
  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n')
  return (
    <details className="group border-t border-rule px-5 py-4 md:px-6">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-medium">
        <Icon name="chevron" className="size-4 transition-transform duration-150 group-open:rotate-90" />Thông tin kỹ thuật
      </summary>
      <div className="mt-3 flex items-start gap-3">
        <dl className="m-0 grid min-w-0 flex-1 grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[14px]">
          {rows.flatMap(([k, v]) => [<dt key={`${k}t`} className="text-muted">{k}</dt>, <dd key={`${k}d`} className="m-0 min-w-0"><Mono>{v}</Mono></dd>])}
        </dl>
        <CopyButton text={text} label="Sao chép thông tin kỹ thuật" />
      </div>
    </details>
  )
}

function EventList({ list }) {
  const { openPanel } = useApp()
  if (!list.length) return <Note>Chưa có thao tác nào trong 24 giờ qua.</Note>
  return (
    <ul className="-mx-2 m-0 list-none p-0">
      {list.map(e => (
        <li key={e.id}>
          <button type="button" onClick={() => openPanel('event', e.id)} className="flex min-h-12 w-full items-center gap-3 rounded-inner px-2 py-1.5 text-left hover:bg-hover">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">{e.action}</span>
              <span className="block truncate text-[14px] text-muted">{eventTime(e)} · {e.actor}</span>
            </span>
            <ResultStatus status={e.status} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/* ---------- D05: chi tiết trợ lý ---------- */

function BotView({ id }) {
  const { bots, fleet, events, can, openPanel, sources, snapshot, goFromPanel, setSelection } = useApp()
  const bot = bots.find(b => b.key === id) ?? fleet.find(b => b.key === id)
  const upgradable = bots.some(b => b.key === id)
  if (!bot) return <Head title="Không tìm thấy trợ lý" sub="Trợ lý này không có trong dữ liệu hiện tại." />
  const running = runningEventFor(events, bot.key)
  const slug = accountSlug(bot)
  const level = memoryLevelOf(bot.memory)

  return (
    <>
      <Head eyebrow="Trợ lý" title={assistantName(bot)} sub={bot.account}>
        <Button size="sm" className="mt-3" onClick={() => goFromPanel('assistant', { id: bot.key })}>Mở trang chi tiết<Icon name="arrow" /></Button>
      </Head>
      <Section title="Trạng thái">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BotStatus status={bot.status} />
          <span className="text-[14px] text-muted">
            {bot.status === 'unknown' ? (sources.metrics !== 'ok' ? `Chưa lấy được số liệu. Lần đo thành công gần nhất lúc ${snapshot}.` : 'Prometheus không trả đủ dữ liệu để kết luận.')
              : bot.status === 'off' ? `DB xác nhận đã tắt lúc ${bot.measuredAt}` : bot.downSince ? `Ngừng từ ${bot.downSince}, ${bot.downFor} · đo lúc ${bot.measuredAt}` : `Đo lúc ${bot.measuredAt}`}
          </span>
        </div>
        {bot.status === 'unknown' && <p className="m-0 mt-2 text-[14px]">Chưa có số liệu không có nghĩa là trợ lý đã ngừng hoạt động.</p>}
      </Section>

      {bot.status !== 'off' && (
        <Section title={bot.status === 'inactive' ? 'Việc cần làm' : 'Thao tác'}>
          {running ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-inner bg-run-bg px-4 py-3 text-run">
              <span className="text-[15px]">Đang có thao tác {running.action} từ {eventTime(running)}</span>
              <Button size="sm" onClick={() => openPanel('event', running.id)}>Xem tiến trình</Button>
            </div>
          ) : can.act ? (
            <div className="flex flex-wrap gap-2">
              {bot.status === 'inactive' && <Button variant="primary" onClick={() => openPanel('confirm', bot.key)}><Icon name="wrench" />Repair</Button>}
              {/* Upgrade dùng luồng chung: chọn sẵn trợ lý này, chọn phiên bản đích và xác nhận ở màn Upgrade. */}
              {upgradable && <Button onClick={() => { setSelection([bot.key]); goFromPanel('upgrade') }}><Icon name="upgrade" />Upgrade…</Button>}
              {/* Reset là thao tác ít dùng: nút thường, màu cảnh báo chỉ ở bước xác nhận. */}
              <Button onClick={() => openPanel('reset', bot.key)}><Icon name="reset" />Reset…</Button>
            </div>
          ) : <ViewOnly />}
        </Section>
      )}

      <Section title="Cán bộ"><StaffRows staff={bot.staff} /></Section>

      <Section title="Agent và phiên bản">
        <AgentLine bot={bot} onOpen={() => goFromPanel('agent', { id: bot.agent, version: bot.version })} />
      </Section>

      <Section title="Bộ nhớ dài hạn">
        {bot.memory === null ? <Note>Chưa lấy được dung lượng bộ nhớ.</Note> : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[15px] tabular-nums"><span className="font-medium">{formatGib(usedGib(bot))}</span> / {formatGib(bot.capacityGib)} GiB</span>
              {level !== 'normal' ? <MemoryLevel memory={bot.memory} /> : <span className="text-[14px] text-muted">{MEMORY_LEVELS.normal.label}</span>}
            </div>
            <div className="mt-2"><MemoryMeter memory={bot.memory} wide /></div>
          </>
        )}
      </Section>

      <Section title="Thao tác gần đây"><EventList list={eventsFor(events, bot.key)} /></Section>

      <Technical rows={[['Tenant', tenantProfile(bot.tenant).name], ['Namespace', tenantProfile(bot.tenant).namespace], ['Pod', podName(bot)], ['PVC', `data-openclaw-agent-${slug}-0`], ['Image', bot.legacy ? bot.legacy.image : `openclaw:${bot.version}`], ['Nguồn', 'Tên kỹ thuật mô phỏng']]} />
    </>
  )
}

/* ---------- Xác nhận Repair: đúng trợ lý, phạm vi, cảnh báo gián đoạn, không đổi phiên bản ---------- */

function ConfirmRepair({ id }) {
  const { bots, events, can, role, requestRepair, panelBack, closePanel, drawer, openPanel } = useApp()
  const bot = bots.find(b => b.key === id)
  if (!bot) return <Head title="Không tìm thấy trợ lý" />
  const running = runningEventFor(events, bot.key)
  const cancel = (drawer?.length ?? 0) > 1 ? panelBack : closePanel
  return (
    <>
      <Head eyebrow="Xác nhận thao tác" title={`Repair trợ lý ${assistantName(bot)}?`} />
      <Section title="Phạm vi">
        <dl className="m-0 grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Trợ lý</dt><dd className="m-0">{assistantName(bot)} ({bot.account})</dd>
          <dt className="text-muted">Agent</dt><dd className="m-0">{bot.legacy ? 'Bản cũ' : <Mono className="text-[14px]">{bot.agent}</Mono>}</dd>
          <dt className="text-muted">Phiên bản</dt><dd className="m-0"><Mono className="text-[14px]">{bot.legacy ? bot.legacy.tag : bot.version}</Mono> · giữ nguyên</dd>
        </dl>
      </Section>
      <Section title="Lưu ý">
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px]">
          <li>Repair khởi tạo lại trợ lý này. Trợ lý có thể tạm ngừng trả lời trong lúc khôi phục.</li>
          <li>Không chọn phiên bản mới và không ảnh hưởng trợ lý khác.</li>
        </ul>
      </Section>
      <div className="flex flex-wrap gap-2 border-t border-rule px-5 py-4 md:px-6">
        {!can.act ? <ViewOnly />
          : running ? (
            <>
              <p className="m-0 w-full text-[15px]">Đang có thao tác {running.action} từ {eventTime(running)}. Chờ thao tác này kết thúc trước khi gửi yêu cầu mới.</p>
              <Button onClick={() => openPanel('event', running.id)}>Xem tiến trình</Button>
            </>
          ) : <Button variant="primary" onClick={() => requestRepair(bot, ROLES[role].account)}>Gửi yêu cầu Repair</Button>}
        <Button variant="ghost" onClick={cancel}>Hủy</Button>
      </div>
    </>
  )
}

/* ---------- Xác nhận Reset: xóa Agent và tạo lại, giữ bộ nhớ dài hạn ---------- */

function ConfirmReset({ id }) {
  const { bots, events, can, role, requestReset, panelBack, closePanel, drawer, openPanel } = useApp()
  const bot = bots.find(b => b.key === id)
  if (!bot) return <Head title="Không tìm thấy trợ lý" />
  const running = runningEventFor(events, bot.key)
  const cancel = (drawer?.length ?? 0) > 1 ? panelBack : closePanel
  return (
    <>
      <Head eyebrow="Xác nhận thao tác" title={`Reset trợ lý ${assistantName(bot)}?`} />
      <Section title="Phạm vi">
        <dl className="m-0 grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Trợ lý</dt><dd className="m-0">{assistantName(bot)} ({bot.account})</dd>
          {bot.staff && <><dt className="text-muted">Cán bộ</dt><dd className="m-0">{bot.staff.fullName} · {bot.staff.staffId}</dd></>}
          <dt className="text-muted">Phiên bản</dt><dd className="m-0"><Mono className="text-[14px]">{bot.legacy ? bot.legacy.tag : `${bot.agent} ${bot.version}`}</Mono> · giữ nguyên</dd>
        </dl>
      </Section>
      <Section title="Lưu ý">
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px]">
          <li>Agent của trợ lý được xóa và tạo lại. Trợ lý tạm gián đoạn trong lúc khởi động lại.</li>
          <li><strong className="font-medium">Bộ nhớ dài hạn vẫn giữ nguyên.</strong> Phiên làm việc đang mở của cán bộ sẽ bị ngắt.</li>
          <li>Không đổi phiên bản và không ảnh hưởng trợ lý khác.</li>
        </ul>
      </Section>
      <div className="flex flex-wrap gap-2 border-t border-rule px-5 py-4 md:px-6">
        {!can.act ? <ViewOnly />
          : running ? (
            <>
              <p className="m-0 w-full text-[15px]">Đang có thao tác {running.action} từ {eventTime(running)}. Chờ thao tác này kết thúc trước khi gửi yêu cầu mới.</p>
              <Button onClick={() => openPanel('event', running.id)}>Xem tiến trình</Button>
            </>
          ) : <Button variant="danger" onClick={() => requestReset(bot, ROLES[role].account)}>Xác nhận Reset</Button>}
        <Button variant="ghost" onClick={cancel}>Hủy</Button>
      </div>
    </>
  )
}

/* ---------- Xác nhận Repair nhiều trợ lý (từ thanh chọn ở Trợ lý): liệt kê đúng tập sẽ gửi và tập bị loại ---------- */

function ConfirmRepairMany({ id }) {
  const { bots, events, can, role, repairMany, setSelection, closePanel } = useApp()
  const picked = id.split(',').map(k => bots.find(b => b.key === k)).filter(Boolean)
  const reasonOf = b => { const r = runningEventFor(events, b.key); return r ? `Đang có ${r.action} từ ${eventTime(r)}` : b.status === 'off' ? 'Trợ lý đã tắt' : null }
  const ok = picked.filter(b => !reasonOf(b)), skipped = picked.filter(b => reasonOf(b))
  return (
    <>
      <Head eyebrow="Xác nhận thao tác" title={`Repair ${ok.length} trợ lý?`} />
      <Section title={`Sẽ gửi yêu cầu cho ${ok.length} trợ lý`}>
        {ok.length ? (
          <ul className="m-0 grid max-h-[40dvh] list-none gap-1 overflow-y-auto p-0 text-[15px]">
            {ok.map(b => <li key={b.key} className="flex flex-wrap justify-between gap-x-3"><span>{b.staff?.fullName ?? assistantName(b)}</span><Mono className="text-[13px] text-muted">{b.legacy ? b.legacy.tag : `${b.agent} ${b.version}`}</Mono></li>)}
          </ul>
        ) : <Note>Không còn trợ lý nào gửi được.</Note>}
      </Section>
      {skipped.length > 0 && (
        <Section title={`Không gửi ${skipped.length} trợ lý`}>
          <ul className="m-0 grid list-none gap-1 p-0 text-[14px] text-muted">{skipped.map(b => <li key={b.key}>{b.staff?.fullName ?? assistantName(b)}: {reasonOf(b)}</li>)}</ul>
        </Section>
      )}
      <Section title="Lưu ý">
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px]">
          <li>Mỗi trợ lý được khởi tạo lại và có thể tạm ngừng trả lời trong lúc khôi phục.</li>
          <li>Giữ nguyên Agent và phiên bản hiện tại của từng trợ lý. Mỗi trợ lý là một thao tác riêng trong Hoạt động.</li>
        </ul>
      </Section>
      <div className="flex flex-wrap gap-2 border-t border-rule px-5 py-4 md:px-6">
        {!can.act ? <ViewOnly /> : <Button variant="primary" disabled={!ok.length} onClick={() => { repairMany(ok, ROLES[role].account); setSelection([]); closePanel() }}>Gửi yêu cầu Repair {ok.length} trợ lý</Button>}
        <Button variant="ghost" onClick={closePanel}>Hủy</Button>
      </div>
    </>
  )
}

/* ---------- Xác nhận chạy lại một thao tác lỗi ---------- */

function ConfirmRerun({ id }) {
  const { events, bots, can, role, rerunEvent, panelBack, closePanel, drawer } = useApp()
  const e = events.find(x => x.id === id)
  if (!e) return <Head title="Không tìm thấy thao tác" />
  const related = e.bots.map(k => bots.find(b => b.key === k)).filter(Boolean)
  const cancel = (drawer?.length ?? 0) > 1 ? panelBack : closePanel
  return (
    <>
      <Head eyebrow="Xác nhận thao tác" title={`Chạy lại ${e.action}?`} />
      <Section title="Phạm vi">
        <dl className="m-0 grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Thao tác</dt><dd className="m-0">{e.action} · {e.target}</dd>
          <dt className="text-muted">Lần lỗi</dt><dd className="m-0 tabular-nums">{eventTime(e)}{e.error ? ` · ${e.error}` : ''}</dd>
          {related.length > 0 && <><dt className="text-muted">Trợ lý</dt><dd className="m-0">{related.length === 1 ? (related[0].staff?.fullName ?? assistantName(related[0])) : `${related.length} trợ lý`}</dd></>}
        </dl>
      </Section>
      <Section title="Lưu ý">
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px]">
          <li>Chạy lại toàn bộ thao tác từ bước đầu, không tiếp tục từ bước lỗi.</li>
          {related.length > 0 && <li>Trợ lý liên quan có thể tạm gián đoạn trong lúc chạy.</li>}
          <li>Lần lỗi này vẫn giữ trong nhật ký và được nối với lần chạy lại.</li>
        </ul>
      </Section>
      <div className="flex flex-wrap gap-2 border-t border-rule px-5 py-4 md:px-6">
        {!can.act ? <ViewOnly /> : <Button variant="primary" onClick={() => rerunEvent(e, ROLES[role].account)}>Chạy lại {e.action}</Button>}
        <Button variant="ghost" onClick={cancel}>Hủy</Button>
      </div>
    </>
  )
}

/* ---------- Xác nhận cập nhật base image: lưu nhánh với base mới rồi build một phiên bản ---------- */

function ConfirmBase({ id }) {
  const { agents, bots, can, account, updateBase, goFromPanel, closePanel } = useApp()
  const agent = agents.find(a => a.code === id)
  if (!agent) return <Head title="Không tìm thấy Agent" />
  const using = bots.filter(b => b.agent === agent.code).length
  return (
    <>
      <Head eyebrow="Xác nhận thao tác" title={`Cập nhật base image cho ${agent.name}?`} />
      <Section title="Thay đổi">
        <dl className="m-0 grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Agent</dt><dd className="m-0"><Mono className="text-[14px]">{agent.code}</Mono></dd>
          <dt className="text-muted">Base image</dt><dd className="m-0"><Mono className="text-[14px]">{agent.base}</Mono> → <Mono className="text-[14px]">{BASE_LATEST}</Mono></dd>
        </dl>
      </Section>
      <Section title="Lưu ý">
        <ul className="m-0 list-disc space-y-1 pl-5 text-[15px]">
          <li>Lưu nhánh Agent với base image mới và bắt đầu build một phiên bản mới.</li>
          <li>{using ? `${using} trợ lý đang dùng Agent này vẫn chạy phiên bản cũ.` : 'Chưa có trợ lý nào dùng Agent này.'} Build xong không tự Upgrade; Upgrade làm riêng ở Cấu hình &amp; Upgrade.</li>
        </ul>
      </Section>
      <div className="flex flex-wrap gap-2 border-t border-rule px-5 py-4 md:px-6">
        {!can.admin ? <Note>Chỉ quản trị viên được build Agent.</Note>
          : <Button variant="primary" onClick={() => { updateBase(agent.code, account); goFromPanel('agent', { id: agent.code, sub: 'builds' }) }}>Cập nhật và build</Button>}
        <Button variant="ghost" onClick={closePanel}>Hủy</Button>
      </div>
    </>
  )
}

/* ---------- D06: chi tiết thao tác ---------- */

function Steps({ event }) {
  const failed = event.status === 'failed', running = event.status === 'pending'
  return (
    <ol className="m-0 list-none p-0">
      {ONBOARD_STEPS.map(([title, code], i) => {
        const state = i < event.step || (!failed && !running) ? 'done' : i === event.step ? (failed ? 'failed' : 'current') : 'wait'
        return (
          <li key={code} className="flex gap-3 py-2">
            <span aria-hidden="true" className={cx('mt-0.5 grid size-5 flex-none place-items-center rounded-full text-[12px] font-bold',
              state === 'done' && 'bg-pos text-on-accent', state === 'failed' && 'bg-neg text-on-accent', state === 'current' && 'border-2 border-run', state === 'wait' && 'border border-control')}>
              {state === 'done' ? <Icon name="check" className="size-3.5" /> : state === 'failed' ? '!' : ''}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cx('m-0 text-[15px]', state === 'wait' && 'text-muted', state !== 'wait' && 'font-medium')}>
                {title}<span className="sr-only"> · {{ done: 'xong', failed: 'lỗi', current: 'đang chạy', wait: 'chưa chạy' }[state]}</span>
              </p>
              <Mono className="text-muted">{code}</Mono>
              {state === 'failed' && event.error && <p className="m-0 mt-1 text-[14px] text-neg">{event.error}</p>}
            </div>
            <span className="text-[14px] text-muted">{{ done: 'Xong', failed: 'Dừng ở đây', current: 'Đang chạy', wait: '' }[state]}</span>
          </li>
        )
      })}
    </ol>
  )
}

function EventView({ id, entry }) {
  const { events, bots, can, openPanel, batches, adBatches, goFromPanel, resolveEvent, completeOnboard, setSelection } = useApp()
  const e = events.find(x => x.id === id)
  if (!e) return <Head title="Không tìm thấy thao tác" />
  const related = e.bots.map(k => bots.find(b => b.key === k)).filter(Boolean)
  const prev = e.retryOf && events.find(x => x.id === e.retryOf)
  const next = e.retriedBy && events.find(x => x.id === e.retriedBy)
  const hasSteps = e.step !== undefined

  return (
    <>
      <Head eyebrow={`Thao tác · ${eventTime(e)}`} title={`${e.action} · ${e.target}`}>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <ResultStatus status={e.status} />
          {hasSteps && e.status !== 'success' && <span className="text-[14px] text-muted">Bước {e.step + 1}/{ONBOARD_STEPS.length}</span>}
        </div>
      </Head>
      {entry?.sent && e.status === 'pending' && (
        /* Vừa gửi từ bước xác nhận: báo ngay trong panel, người dùng không phải đóng panel để biết yêu cầu đã đi. */
        <div className="motion-pop mx-5 mb-4 flex items-start gap-2.5 rounded-inner bg-pos-bg px-4 py-3 text-pos md:mx-6">
          <Icon name="check" className="mt-0.5 size-5 flex-none" />
          <p className="m-0 text-[15px] leading-6"><span className="font-medium">Đã gửi yêu cầu {e.action}.</span> Hệ thống đang xử lý; kết quả cập nhật ngay tại đây.</p>
        </div>
      )}
      <Section title="Thông tin">
        <dl className="m-0 grid grid-cols-[112px_1fr] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Người làm</dt><dd className="m-0">{e.actor}</dd>
          <dt className="text-muted">Bắt đầu</dt><dd className="m-0 tabular-nums">{eventTime(e)}</dd>
          <dt className="text-muted">Kết thúc</dt><dd className="m-0 tabular-nums">{e.endedAt ? eventTime({ ...e, time: e.endedAt }) : 'Chưa kết thúc'}</dd>
          <dt className="text-muted">Mô tả</dt><dd className="m-0">{eventNote(e, events)}</dd>
        </dl>
        {(related.length > 0 || prev || next || batches[e.id]) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {related.map(b => <Button key={b.key} size="sm" onClick={() => openPanel('bot', b.key)}>Mở trợ lý {assistantName(b)}</Button>)}
            {prev && <Button size="sm" onClick={() => openPanel('event', prev.id)}>Xem lần lỗi {eventTime(prev)}</Button>}
            {next && <Button size="sm" onClick={() => openPanel('event', next.id)}>Xem lần chạy lại {eventTime(next)}</Button>}
            {batches[e.id] && <Button size="sm" variant="dark" onClick={() => goFromPanel('upgrade', { mode: e.id })}>Kết quả từng trợ lý<Icon name="arrow" /></Button>}
            {adBatches[e.id] && <Button size="sm" variant="dark" onClick={() => goFromPanel('onboard', { mode: e.id })}>Kết quả từng cán bộ<Icon name="arrow" /></Button>}
          </div>
        )}
      </Section>

      <Section title="Tiến trình">
        {hasSteps ? <Steps event={e} /> : (
<p className="m-0 text-[15px]">{e.detail}</p>
        )}
        {e.status === 'stopped' && <p className="m-0 mt-2 text-[14px] text-warn">Quy trình dừng giữa chừng, không ghi kết quả cuối. Kiểm tra trạng thái trợ lý trước khi chạy lại.</p>}
        {e.status === 'pending' && e.simulated && !batches[e.id] && !adBatches[e.id] && (
          <DemoBox className="mt-3">
            {e.onboard ? <Button size="sm" onClick={() => completeOnboard(e.id)}>Onboard hoàn tất</Button> : <>
              <Button size="sm" onClick={() => resolveEvent(e.id, true)}>Trả kết quả thành công</Button>
              <Button size="sm" onClick={() => resolveEvent(e.id, false)}>Trả kết quả lỗi</Button>
            </>}
          </DemoBox>
        )}
      </Section>

      {(e.status === 'failed' || e.status === 'stopped') && !next && e.kind !== 'system' && (
        <Section title="Xử lý">
          {!can.act ? <ViewOnly /> : batches[e.id] ? (() => {
            // Lô Upgrade: chỉ làm lại các trợ lý lỗi, qua bước xem lại; không chạy lại cả lô (trợ lý đã xong sẽ bị khởi tạo lại vô ích).
            const failed = batches[e.id].items.filter(i => i.status === 'failed').map(i => i.bot)
            return failed.length ? (
              <>
                <p className="m-0 mb-3 text-[15px]">{failed.length} trợ lý lỗi trong lô này. Chọn lại đúng các trợ lý đó và xem lại trước khi gửi; trợ lý đã Upgrade xong không bị chạy lại.</p>
                <Button variant="primary" onClick={() => { setSelection(failed); goFromPanel('upgrade', batches[e.id].target) }}><Icon name="upgrade" />Upgrade lại {failed.length} trợ lý lỗi</Button>
              </>
            ) : <Note>Không có trợ lý lỗi trong lô này. Xem kết quả từng trợ lý để biết lý do dừng.</Note>
          })() : (
            <>
              <p className="m-0 mb-3 text-[15px]">Chạy lại toàn bộ {e.action}. Lần lỗi này vẫn giữ trong nhật ký.</p>
              <Button variant="primary" onClick={() => openPanel('rerun', e.id)}>Chạy lại {e.action}…</Button>
            </>
          )}
        </Section>
      )}

      <Technical rows={[['Mã thao tác', e.id], ['Workflow', `${e.action.toLowerCase().replace(/\s+/g, '-')}-${e.id}`], ['Trạng thái gốc', e.status]]} />
    </>
  )
}

function SystemView() {
  const { sources, snapshot } = useApp()
  return (
    <>
      <Head title="Trạng thái hệ thống" sub={`Theo lần kiểm tra lúc ${snapshot}`} />
      <Section title="Thành phần">
        <ul className="m-0 list-none p-0">
          {systemComponents(sources).map(c => (
            <li key={c.name} className="flex min-h-11 items-center justify-between gap-3 border-b border-rule last:border-0">
              <span className="text-[15px]">{c.name}</span>
              <StatusText tone={c.ok ? 'quiet' : 'warn'} icon={c.ok ? 'check' : 'alert'}>{c.ok ? 'Đang phản hồi' : 'Chưa phản hồi'}</StatusText>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}

/** Thuật ngữ cho người vận hành mới, theo đặc tả §2 và nội dung các bước xác nhận. */
const GLOSSARY = [
  ['Agent', 'Gói cấu hình dùng chung: persona, model, MCP và skill. Build Agent tạo ra phiên bản.'],
  ['Phiên bản', 'Image cố định của một Agent tại một lần build, ví dụ dev-v4. Build xong không tự áp dụng cho trợ lý nào.'],
  ['Trợ lý', 'Một bản chạy gắn với một cán bộ, dùng một Agent và một phiên bản.'],
  ['Bản cũ', 'Trợ lý chạy image chưa đóng gói theo Agent. Upgrade để chuyển sang Agent.'],
  ['Repair', 'Khởi tạo lại một trợ lý, giữ nguyên phiên bản. Dùng khi trợ lý không hoạt động.'],
  ['Reset', 'Xóa Agent của trợ lý rồi tạo lại. Bộ nhớ dài hạn giữ nguyên; phiên làm việc đang mở bị ngắt.'],
  ['Upgrade', 'Chuyển trợ lý sang phiên bản hoặc Agent khác. Không có rollback tự động; quay về bản cũ là một lần Upgrade nữa.'],
  ['Hoạt động (trạng thái)', 'Hạ tầng báo trợ lý sẵn sàng. Không chứng minh MCP, model hay nghiệp vụ chạy đúng.'],
  ['Hoạt động (nhật ký)', 'Nhật ký thao tác quản lý: Onboard, Upgrade, Repair, Reset. Không phải hội thoại.'],
  ['Bộ nhớ dài hạn', 'Dung lượng lưu trữ trợ lý đã dùng. Không phải RAM và không phản ánh chất lượng trí nhớ.'],
  ['MCP', 'Dịch vụ công cụ mà trợ lý gọi tới. Một MCP lỗi có thể ảnh hưởng nhiều trợ lý.'],
  ['Tenant', 'Đơn vị dùng AOC, mỗi tenant có namespace và nhánh Agent riêng.'],
]

/** Cài đặt: chế độ demo (trạng thái mẫu, bảng màu, vai trò) và trạng thái hệ thống, thay khối demo ở sidebar cũ. */
function SettingsView() {
  const { sources, snapshot, theme, setTheme, can, goFromPanel } = useApp()
  return (
    <>
      <Head title="Cài đặt" sub={`Dữ liệu minh họa · kiểm tra lúc ${snapshot}`} />
      <Section title="Giao diện">
        <Segments label="Chế độ màu" value={theme} onChange={v => setTheme(v || 'light')}
          options={[{ value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }, { value: 'system', label: 'Theo hệ thống' }]} />
        <p className="m-0 mt-2 text-[14px] text-muted">Lưu trên trình duyệt này.</p>
      </Section>
      <Section title="Tenant">
        <dl className="m-0 grid grid-cols-[132px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[15px]">
          <dt className="text-muted">Tenant</dt><dd className="m-0"><Mono>{TENANT.id}</Mono></dd>
          <dt className="text-muted">Namespace</dt><dd className="m-0"><Mono>{TENANT.namespace}</Mono></dd>
          <dt className="text-muted">Nhánh Agent</dt><dd className="m-0"><Mono>{TENANT.agentBranch}</Mono> · kho {TENANT.agentRepo}</dd>
          <dt className="text-muted">Temporal</dt><dd className="m-0">namespace <Mono>{TENANT.temporalNamespace}</Mono> <span className="text-muted">(đề xuất)</span></dd>
          <dt className="text-muted">Matrix</dt><dd className="m-0">{TENANT.matrixServerName ? <Mono>{TENANT.matrixServerName}</Mono> : <span className="text-muted">server_name chưa chốt</span>}</dd>
          <dt className="text-muted">Domain</dt><dd className="m-0">{TENANT.domain ?? <span className="text-muted">chưa chốt</span>}</dd>
        </dl>
      </Section>
      <Section title="Thuật ngữ">
        <dl className="m-0 grid gap-2.5 text-[15px]">
          {GLOSSARY.map(([term, meaning]) => (
            <div key={term}><dt className="font-medium">{term}</dt><dd className="m-0 text-[14px] text-muted">{meaning}</dd></div>
          ))}
        </dl>
      </Section>
      {can.admin && (
        <Section title="Công cụ quản trị">
          <Button size="sm" onClick={() => goFromPanel('provision')}><Icon name="users" />Khởi tạo tài khoản Matrix</Button>
          <p className="m-0 mt-2 text-[14px] text-muted">Dùng khi cần tạo lại tài khoản chat cho cán bộ và trợ lý. Chỉ quản trị viên thấy công cụ này.</p>
        </Section>
      )}
      <Section title="Chế độ demo"><DemoControls /></Section>
      <Section title="Trạng thái hệ thống">
        <ul className="m-0 list-none p-0">
          {systemComponents(sources).map(c => (
            <li key={c.name} className="flex min-h-11 items-center justify-between gap-3 border-b border-rule last:border-0">
              <span className="text-[15px]">{c.name}</span>
              <StatusText tone={c.ok ? 'quiet' : 'warn'} icon={c.ok ? 'check' : 'alert'}>{c.ok ? 'Đang phản hồi' : 'Chưa phản hồi'}</StatusText>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}

const McpView = ({ id }) => <McpDetail id={id} Section={Section} Head={Head} />
const HouseholdView = ({ id }) => <HouseholdDetail id={id} Section={Section} Head={Head} />
const VIEWS = { bot: BotView, confirm: ConfirmRepair, reset: ConfirmReset, repairMany: ConfirmRepairMany, rerun: ConfirmRerun, base: ConfirmBase, event: EventView, system: SystemView, settings: SettingsView, mcp: McpView, household: HouseholdView }
const BACK_LABEL = { bot: 'Quay lại trợ lý', event: 'Quay lại thao tác', confirm: 'Quay lại', reset: 'Quay lại', repairMany: 'Quay lại', rerun: 'Quay lại', base: 'Quay lại', system: 'Quay lại', settings: 'Quay lại', mcp: 'Quay lại MCP', household: 'Quay lại hộ' }

/* ---------- Panel (Mantine Drawer): trượt từ phải, một lớp duy nhất, Esc/bấm ngoài để đóng, trả focus về chỗ mở ---------- */

export default function Panel() {
  const { drawer, closePanel, panelBack } = useApp()
  const wide = useMediaQuery('(min-width: 48em)', true)
  const lastStack = useRef(drawer)
  if (drawer) lastStack.current = drawer
  const stack = drawer ?? lastStack.current

  const top = stack?.[stack.length - 1]
  const View = top && VIEWS[top.type]
  const canGoBack = stack && stack.length > 1
  return (
    <Drawer.Root opened={!!drawer} onClose={closePanel} lockScroll={false} position="right" size={wide ? 520 : '100%'} offset={wide ? 12 : 0} radius={wide ? 'lg' : 0}
      transitionProps={{ transition: 'slide-left', duration: 260, timingFunction: 'cubic-bezier(.22,1,.36,1)' }}>
      <Drawer.Overlay backgroundOpacity={0.28} color="#060d20" />
      <Drawer.Content aria-labelledby="panel-title" className="text-ink">
        {/* Nút đóng nổi ở góc, không chiếm hàng riêng; luôn hiện khi cuộn (lớp sticky cao 0). */}
        <div className="sticky top-0 z-20 h-0">
          <IconButton icon="close" label="Đóng chi tiết" onClick={closePanel} className="absolute top-2 right-3 md:right-4" />
        </div>
        {/* Hàng “Quay lại” chỉ có khi panel đang ở lớp thứ hai trở đi. */}
        {canGoBack && (
          <div className="sticky top-0 z-10 flex h-14 items-center bg-surface pr-16 pl-3 md:pl-4">
            <Button variant="ghost" onClick={panelBack}><Icon name="back" />{BACK_LABEL[stack[stack.length - 2].type]}</Button>
          </div>
        )}
        <Drawer.Body p={0} className="pb-6">
          {View && <div key={`${top.type}:${top.id}`} className="motion-enter"><View id={top.id} entry={top} /></div>}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
