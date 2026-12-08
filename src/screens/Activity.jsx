import { useState } from 'react'
import { Checkbox } from '@mantine/core'
import { useApp } from '../store.jsx'
import { RESULT, cx, eventTarget, eventTime, includesText, staffSub, staffTitle } from '../lib.js'
import { DataTable, IdentityCell, MobileRow, usePageSize } from '../components/DataTable.jsx'
import { Button, Card, EmptyNote, Icon, InlineError, ResultStatus, SearchInput, Select } from '../components/ui.jsx'


/** Mô tả ngắn kèm liên kết giữa lần lỗi và lần chạy lại (đặc tả F3). */
export function eventNote(e, events) {
  if (e.retryOf) {
    const prev = events.find(x => x.id === e.retryOf)
    return `Chạy lại của lần ${prev ? eventTime(prev) : 'trước'} · ${e.detail}`
  }
  if (e.retriedBy) return `${e.detail} · Đã chạy lại`
  return e.detail
}

function Filters() {
  const { events, q, action, status, time, hide, setFilter } = useApp()
  const [open, setOpen] = useState(false)
  const active = [action, status, time].filter(Boolean).length
  const selects = (
    <>
      <Select label="Loại thao tác" value={action} onChange={e => setFilter('action', e.target.value)}>
        <option value="">Mọi thao tác</option>
        {[...new Set(events.map(e => e.action))].map(a => <option key={a} value={a}>{a}</option>)}
      </Select>
      <Select label="Kết quả" value={status} onChange={e => setFilter('status', e.target.value)}>
        <option value="">Mọi kết quả</option>
        {Object.entries(RESULT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
      <Select label="Thời gian" value={time} onChange={e => setFilter('time', e.target.value)}>
        <option value="">24 giờ qua</option>
        <option value="today">Ngày 07/12</option>
      </Select>
    </>
  )
  // Tìm kiếm và bộ lọc; trên mobile gom vào nút Bộ lọc có đếm số điều kiện.
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput label="Tìm thao tác" placeholder="Cán bộ, trợ lý hoặc người làm" value={q} onChange={e => setFilter('q', e.target.value)} className="w-full sm:w-80" />
      <div className="hidden flex-wrap gap-2 md:flex">{selects}</div>
      <Checkbox label="Ẩn Nhắc hộ KD" checked={hide === 'kd'} onChange={e => setFilter('hide', e.currentTarget.checked ? 'kd' : '')} classNames={{ label: 'text-[15px]' }} />
      <Button className="md:hidden" aria-expanded={open} aria-controls="activity-filters" onClick={() => setOpen(o => !o)}>
        <Icon name="settings" />Bộ lọc{active > 0 && <span aria-label="đang lọc" className="size-2 rounded-full bg-action" />}
      </Button>
      <div id="activity-filters" className={cx('motion-pop grid w-full grid-cols-1 gap-2 sm:grid-cols-3 md:hidden', !open && 'hidden')}>{selects}</div>
    </div>
  )
}

export default function ActivityScreen() {
  const [newIds, setNewIds] = useState([])
  const { events, bots, activitySeen, showNewEvents, q, action, status, time, hide, page, setFilter, clearFilters, openPanel, loading, sources, retrySource } = useApp()
  const unitOf = e => { const units = [...new Set(e.bots.map(k => bots.find(b => b.key === k)?.staff?.unit).filter(Boolean))]; return units.length === 1 ? units[0] : units.length > 1 ? `${units.length} đơn vị` : null }
  // Thao tác trên đúng một trợ lý có cán bộ: hiện thêm mã cán bộ dưới họ tên.
  const soleStaffBot = e => { const b = e.bots?.length === 1 ? bots.find(x => x.key === e.bots[0]) : null; return b?.staff ? b : null }
  const unseen = Math.max(0, events.length - activitySeen)
  const shown = events.slice(unseen)
  const rows = shown.filter(e => includesText(`${e.target} ${eventTarget(e, bots)} ${soleStaffBot(e)?.staff.staffId ?? ''} ${e.actor} ${e.action}`, q)
    && (!action || e.action === action) && (!status || e.status === status) && (time !== 'today' || e.day === 'today') && (hide !== 'kd' || e.action !== 'Nhắc hộ KD'))
  const logOk = sources.log === 'ok'
  const sizing = usePageSize('activity')

  return (
    <>
      <Filters />
      {unseen > 0 && <Button size="sm" variant="dark" className="self-start" onClick={() => { setNewIds(events.slice(0, unseen).map(e => e.id)); showNewEvents() }}>Có {unseen} thao tác mới</Button>}
      {!logOk ? (
        <InlineError title="Chưa tải được nhật ký thao tác" detail="Trạng thái và bộ nhớ trợ lý ở các trang khác vẫn dùng được." onRetry={retrySource} />
      ) : (
        <Card className="p-2">
          <DataTable
            label="Nhật ký thao tác"
            loading={loading}
            rows={rows}
            rowKey={e => e.id}
            rowClass={e => newIds.includes(e.id) && 'motion-new'}
            page={Number(page) || 1}
            {...sizing}
            onPage={n => setFilter('page', String(n))}
            unit="thao tác"
            empty={events.length
              ? <EmptyNote action={<Button size="sm" onClick={clearFilters}>Bỏ bộ lọc</Button>}>Không có thao tác phù hợp. Thử đổi từ khóa, bộ lọc hoặc khoảng thời gian.</EmptyNote>
              : <EmptyNote>Chưa có thao tác trong 24 giờ qua.</EmptyNote>}
            columns={[
              { key: 'time', header: 'Bắt đầu', className: 'whitespace-nowrap tabular-nums', cell: e => eventTime(e) },
              { key: 'action', header: 'Thao tác', cell: e => <IdentityCell title={e.action} onOpen={() => openPanel('event', e.id)} /> },
              { key: 'target', header: 'Cán bộ / phạm vi', className: 'max-w-[220px]', cell: e => { const b = soleStaffBot(e); return b ? <span className="block leading-5"><span className="block">{staffTitle(b)}</span><span className="block text-[14px] text-muted">{staffSub(b)}</span></span> : eventTarget(e, bots) } },
              { key: 'unit', header: 'Đơn vị', className: 'whitespace-nowrap', cell: e => unitOf(e) ?? <span className="text-muted">—</span> },
              { key: 'actor', header: 'Người làm', cell: e => <span className="text-muted">{e.actor}</span> },
              { key: 'result', header: 'Kết quả', cell: e => <span className="flex flex-col items-start gap-0.5"><ResultStatus status={e.status} />{e.kind === 'system' && <span className="text-[13px] text-muted">Sự kiện hệ thống</span>}</span> },
              { key: 'note', header: 'Mô tả', className: 'min-w-[220px] text-[14px] text-muted', cell: e => eventNote(e, events) },
            ]}
            mobile={e => (
              <MobileRow onOpen={() => openPanel('event', e.id)} title={`${e.action} · ${eventTarget(e, bots)}`} aside={<ResultStatus status={e.status} />}
                meta={`${eventTime(e)} · ${e.actor} · ${eventNote(e, events)}`} />
            )}
          />
        </Card>
      )}
    </>
  )
}
