import { useState } from 'react'
import { useApp } from '../store.jsx'
import { assistantName, includesText, staffSub, staffTitle } from '../lib.js'
import { SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow, usePaging } from '../components/DataTable.jsx'
import { Button, Card, EmptyNote, Icon, Mono, SearchInput, Segments, StatusText } from '../components/ui.jsx'
import { UnitCell } from './Agents.jsx'
import { PermissionNote } from './AgentWs.jsx'

/* ======================================================================
 * Kết nối Plane cho trợ lý: hai bước tách nhau.
 * Sync Plane Key: lấy key về, ghi vào cấu hình hệ thống, không khởi động lại trợ lý nào.
 * Áp dụng Plane: khởi động lại các trợ lý được chọn để nạp MCP Plane.
 * ====================================================================== */

export const PLANE_STATE = {
  nokey: ['warn', 'alert', 'Chưa lấy key'],
  synced: ['run', 'clock', 'Có key, chưa áp dụng'],
  applied: ['quiet', 'check', 'Đã có MCP Plane'],
}
function PlaneState({ value }) {
  const [tone, icon, label] = PLANE_STATE[value]
  return <StatusText tone={tone} icon={icon}>{label}</StatusText>
}

/** Một bước của quy trình, kèm đúng nút thao tác của bước đó. */
function StepCard({ n, title, text, hint, action }) {
  return (
    <Card as="li" className="flex flex-col gap-3 p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full border border-accent text-[14px] font-medium text-accent tabular-nums">{n}</span>
        <div className="min-w-0">
          <h2 className="m-0 text-[16px] font-medium"><span className="sr-only">Bước {n}: </span>{title}</h2>
          <p className="m-0 mt-1 text-[14px] text-muted">{text}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3 pl-10">{action}{hint && <span className="text-[13px] text-muted">{hint}</span>}</div>
    </Card>
  )
}

export default function Plane() {
  const { bots, plane, can, account, syncPlane, applyPlane, planeDryRun } = useApp()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState([])
  const [confirmApply, setConfirmApply] = useState(false)
  const paging = usePaging('plane')
  if (!can.act) return <PermissionNote title="Kết nối Plane" text="Lấy key và áp dụng Plane dành cho vai trò vận hành." />

  const all = bots.filter(b => b.staff && plane[b.key] && b.status !== 'off')
  const rows = all.filter(b => (!filter || plane[b.key].state === filter) && includesText(`${assistantName(b)} ${b.account} ${b.staff.staffId} ${b.staff.fullName}`, q))
  const picked = all.filter(b => selected.includes(b.key))
  const canSync = picked.filter(b => plane[b.key].state !== 'applied')
  const canApply = picked.filter(b => plane[b.key].state === 'synced')
  const toggle = (key, on) => { setSelected(s => on ? [...new Set([...s, key])] : s.filter(k => k !== key)); setConfirmApply(false) }

  return (
    <>
      <SrTitle title="Kết nối Plane" />
      <ol aria-label="Hai bước kết nối Plane" className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        <StepCard n={1} title="Sync Plane Key" text="Lấy key về và ghi vào cấu hình hệ thống. Không trợ lý nào bị khởi động lại."
          action={<Button size="sm" variant="primary" disabled={!canSync.length} onClick={() => { syncPlane(canSync.map(b => b.key), account); setSelected([]) }}>Sync Plane Key ({canSync.length})</Button>} />
        <StepCard n={2} title="Áp dụng Plane" text="Khởi động lại những trợ lý đã có key để nạp MCP Plane. Bộ nhớ dài hạn giữ nguyên."
          action={<Button size="sm" variant="danger" disabled={!canApply.length} onClick={() => setConfirmApply(true)}>Áp dụng Plane ({canApply.length})</Button>} />
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Tìm trợ lý" placeholder="Họ tên, mã cán bộ hoặc trợ lý" value={q} onChange={e => setQ(e.target.value)} className="w-full sm:w-72" />
        <Segments label="Lọc theo trạng thái Plane" value={filter} onChange={setFilter} options={[
          { value: '', label: 'Tất cả' },
          { value: 'nokey', label: 'Chưa lấy key' },
          { value: 'synced', label: 'Có key, chưa áp dụng' },
          { value: 'applied', label: 'Đã có MCP Plane' },
        ]} />
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <span className="text-[15px]"><strong className="font-medium tabular-nums">{selected.length}</strong> trợ lý đã chọn</span>
        <span className="ml-auto flex flex-wrap gap-2">
          {selected.length > 0 && <Button size="sm" variant="ghost" onClick={() => { setSelected([]); setConfirmApply(false) }}>Bỏ chọn</Button>}
          <Button size="sm" disabled={!picked.length} onClick={() => planeDryRun(picked[0].key)}>Chạy thử 1 trợ lý (không ghi dữ liệu)</Button>
        </span>
      </div>
      {confirmApply && canApply.length > 0 && (
        <div role="alertdialog" aria-label="Xác nhận áp dụng Plane" className="motion-pop grid gap-2 rounded-inner border border-neg-line bg-neg-bg p-4 text-neg">
          <p className="m-0 font-medium">Áp dụng Plane cho {canApply.length} trợ lý?</p>
          <p className="m-0 text-[14px]">Các trợ lý này sẽ khởi động lại để nạp MCP Plane; cán bộ có thể bị gián đoạn vài phút. Bộ nhớ dài hạn giữ nguyên.
            {picked.length > canApply.length && ` ${picked.length - canApply.length} trợ lý đã chọn chưa có key hoặc đã áp dụng, sẽ bỏ qua.`}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="danger" onClick={() => { applyPlane(canApply.map(b => b.key), account); setSelected([]); setConfirmApply(false) }}>Áp dụng và khởi động lại</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmApply(false)}>Hủy</Button>
          </div>
        </div>
      )}

      <Card className="p-2">
        <DataTable label="Trạng thái Plane theo trợ lý" rows={rows} rowKey={b => b.key} {...paging} unit="trợ lý"
          empty={<EmptyNote>Không có trợ lý phù hợp.</EmptyNote>}
          select={{ header: <span className="sr-only">Chọn</span>, label: b => `Chọn ${staffTitle(b)}`, isSelected: b => selected.includes(b.key), toggle: (b, on) => toggle(b.key, on) }}
          columns={[
            { key: 'who', header: 'Cán bộ · mã cán bộ', className: 'w-[22%] min-w-[200px] max-w-0', cell: b => <IdentityCell title={staffTitle(b)} sub={staffSub(b)} pressed={selected.includes(b.key)} label={`${selected.includes(b.key) ? 'Bỏ chọn' : 'Chọn'} ${staffTitle(b)}`} onOpen={() => toggle(b.key, !selected.includes(b.key))} /> },
            { key: 'unit', header: 'Đơn vị', cell: b => <UnitCell bot={b} /> },
            { key: 'state', header: 'Trạng thái Plane', cell: b => <PlaneState value={plane[b.key].state} /> },
            { key: 'email', header: 'Email Plane', cell: b => plane[b.key].email ? <Mono>{plane[b.key].email}</Mono> : <span className="text-muted">—</span> },
            { key: 'ws', header: 'Workspace', cell: b => { const w = plane[b.key].workspace; return !w ? <span className="text-muted">—</span> : w === 'default' ? <StatusText tone="warn" icon="alert">default (cần đặt lại)</StatusText> : <Mono>{w}</Mono> } },
            { key: 'at', header: 'Lấy key lúc', className: 'tabular-nums whitespace-nowrap', cell: b => plane[b.key].syncedAt ?? <span className="text-muted">—</span> },
          ]}
          mobile={b => <MobileRow title={staffTitle(b)} aside={<PlaneState value={plane[b.key].state} />} meta={`${staffSub(b)} · ${plane[b.key].workspace ?? 'chưa có workspace'}`} selected={selected.includes(b.key)} onOpen={() => toggle(b.key, !selected.includes(b.key))} />}
        />
      </Card>
      <p className="m-0 flex items-center gap-1.5 text-[14px] text-muted"><Icon name="info" />Dữ liệu mô phỏng. Key Plane không bao giờ hiển thị; chỉ ghi trạng thái có/không.</p>
    </>
  )
}
