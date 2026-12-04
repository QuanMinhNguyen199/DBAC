import { useState } from 'react'
import { useApp } from '../store.jsx'
import { RESULT, cx, eventTime, includesText } from '../lib.js'
import { DataTable, IdentityCell, MobileRow } from '../components/DataTable.jsx'
import { Button, Card, EmptyNote, Icon, InlineError, ResultStatus, SearchInput, Select } from '../components/ui.jsx'

const PAGE_SIZE = 25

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
  const { events, q, action, status, time, setFilter } = useApp()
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
        <option value="today">Hôm nay</option>
      </Select>
    </>
  )
  // Tìm kiếm và bộ lọc; trên mobile gom vào nút Bộ lọc có đếm số điều kiện.
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput label="Tìm thao tác" placeholder="Trợ lý hoặc người làm" value={q} onChange={e => setFilter('q', e.target.value)} className="min-w-0 flex-1 sm:w-64 sm:flex-none" />
      <div className="hidden flex-wrap gap-2 md:flex">{selects}</div>
      <Button className="md:hidden" aria-expanded={open} aria-controls="activity-filters" onClick={() => setOpen(o => !o)}>
        <Icon name="settings" />Bộ lọc{active > 0 && <span aria-label="đang lọc" className="size-2 rounded-full bg-action" />}
      </Button>
      <div id="activity-filters" className={cx('motion-pop grid w-full grid-cols-1 gap-2 sm:grid-cols-3 md:hidden', !open && 'hidden')}>{selects}</div>
    </div>
  )
}

export default function ActivityScreen() {
  const [newIds, setNewIds] = useState([])
  const { events, activitySeen, showNewEvents, q, action, status, time, page, setFilter, clearFilters, openPanel, loading, sources, retrySource } = useApp()
  const unseen = Math.max(0, events.length - activitySeen)
  const shown = events.slice(unseen)
  const rows = shown.filter(e => includesText(`${e.target} ${e.actor} ${e.action}`, q)
    && (!action || e.action === action) && (!status || e.status === status) && (time !== 'today' || e.day === 'today'))
  const logOk = sources.log === 'ok'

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
            pageSize={PAGE_SIZE}
            onPage={n => setFilter('page', String(n))}
            unit="thao tác"
            empty={events.length
              ? <EmptyNote action={<Button size="sm" onClick={clearFilters}>Bỏ bộ lọc</Button>}>Không có thao tác phù hợp. Thử đổi từ khóa, bộ lọc hoặc khoảng thời gian.</EmptyNote>
              : <EmptyNote>Chưa có thao tác trong 24 giờ qua.</EmptyNote>}
            columns={[
              { key: 'time', header: 'Bắt đầu', className: 'whitespace-nowrap tabular-nums', cell: e => eventTime(e) },
              { key: 'action', header: 'Thao tác', cell: e => <IdentityCell title={e.action} onOpen={() => openPanel('event', e.id)} /> },
              { key: 'target', header: 'Trợ lý / phạm vi', className: 'max-w-[220px]', cell: e => e.target },
              { key: 'actor', header: 'Người làm', cell: e => <span className="text-muted">{e.actor}</span> },
              { key: 'result', header: 'Kết quả', cell: e => <ResultStatus status={e.status} /> },
              { key: 'note', header: 'Mô tả', className: 'min-w-[220px] text-[14px] text-muted', cell: e => eventNote(e, events) },
            ]}
            mobile={e => (
              <MobileRow onOpen={() => openPanel('event', e.id)} title={`${e.action} · ${e.target}`} aside={<ResultStatus status={e.status} />}
                meta={`${eventTime(e)} · ${e.actor} · ${eventNote(e, events)}`} />
            )}
          />
        </Card>
      )}
    </>
  )
}
