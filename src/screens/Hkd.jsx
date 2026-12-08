import { useState } from 'react'
import { useApp } from '../store.jsx'
import { HKD_PODS } from '../fixtures.js'
import { SrTitle } from '../components/Shell.jsx'
import { DataTable, IdentityCell, MobileRow, usePaging } from '../components/DataTable.jsx'
import { Button, Card, Icon, KeyValues, Meter, Mono, Segments, StatusText } from '../components/ui.jsx'

/* ======================================================================
 * H01. HKD: một pod nhiều chỗ, mỗi hộ có profile riêng; Upgrade theo pod (AGENT phần 12).
 * Chỗ đang dùng ≠ hộ online. Sức chứa lấy từ cấu hình thực, không viết cứng 8.
 * ====================================================================== */

export default function Hkd() {
  const { mode, setFilter, slots, can, upgradePod, account, openPanel, events } = useApp()
  const view = mode || 'pods'
  const paging = usePaging('hkd-slots')
  const [confirm, setConfirm] = useState(null)
  const pods = HKD_PODS.map(p => ({ ...p, used: slots.filter(s => s.pod === p.name).length, online: slots.filter(s => s.pod === p.name && s.online).length }))
  const podRunning = name => events.find(e => e.status === 'pending' && e.target === `Pod ${name}`)
  return (
    <>
      <SrTitle title="HKD" />
      <Segments label="Chế độ xem" value={view} onChange={v => setFilter('mode', v)} options={[{ value: 'pods', label: 'Pod' }, { value: 'slots', label: 'Sổ chỗ' }]} />
      {view === 'pods' ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {pods.map(p => {
            const running = podRunning(p.name)
            return (
              <Card key={p.name} clickable className="grid gap-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h2 className="m-0 text-[18px] font-medium"><Mono className="text-[16px]">{p.name}</Mono></h2><p className="m-0 text-[14px] text-muted"><Mono>{p.agent}</Mono> · {p.version} · đo lúc {p.at}</p></div>
                  {running ? <StatusText tone="run" icon="clock">Đang Upgrade</StatusText> : <StatusText icon={p.online ? 'users' : undefined}>{p.online} hộ online</StatusText>}
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-[14px]"><span>Chỗ đang dùng</span><span className="tabular-nums">{p.used}/{p.capacity} · còn trống {p.capacity - p.used}</span></div>
                  <Meter value={(p.used / p.capacity) * 100} size={10} label={`Chỗ đang dùng ${p.used}/${p.capacity}`} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="card-link" onClick={() => setFilter('mode', 'slots')}><Icon name="grid" />Xem sổ chỗ</Button>
                  {can.act && !running && <Button size="sm" variant="dark" onClick={() => setConfirm(p.name)}><Icon name="upgrade" />Upgrade pod</Button>}
                </div>
                {confirm === p.name && (
                  <div className="motion-pop grid gap-2 rounded-inner border border-warn-line bg-warn-bg p-4 text-warn" role="alertdialog" aria-label={`Xác nhận Upgrade ${p.name}`}>
                    <p className="m-0 font-medium">Upgrade pod {p.name}?</p>
                    <p className="m-0 text-[14px]">{p.used} hộ dùng pod này có thể bị gián đoạn, trong đó <strong className="font-medium">{p.online} hộ đang online</strong>.</p>
                    <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => { upgradePod(p, account); setConfirm(null) }}>Upgrade {p.name}</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Hủy</Button></div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="p-2">
          <DataTable label="Sổ chỗ HKD" rows={slots} rowKey={s => s.key} {...paging} unit="hộ"
            columns={[
              { key: 'who', header: 'Hộ', className: 'min-w-[200px] max-w-0 w-[34%]', cell: s => <IdentityCell title={s.name} sub={`Mã ${s.id}`} onOpen={() => openPanel('household', s.key)} /> },
              { key: 'pod', header: 'Pod · chỗ', cell: s => <span><Mono>{s.pod}</Mono> · {s.slot}</span> },
              { key: 'login', header: 'Đăng nhập gần nhất', cell: s => s.lastLogin },
              { key: 'online', header: 'Online', cell: s => s.online ? <StatusText icon="users">Đang online</StatusText> : <span className="text-muted">Không</span> },
              { key: 'open', header: <span className="sr-only">Mở</span>, num: true, cell: () => <Icon name="chevron" className="ml-auto text-muted" /> },
            ]}
            mobile={s => <MobileRow onOpen={() => openPanel('household', s.key)} title={s.name} aside={s.online ? <StatusText icon="users">Online</StatusText> : null} meta={`${s.pod} · chỗ ${s.slot} · ${s.lastLogin}`} />}
          />
        </Card>
      )}
    </>
  )
}

/** Nội dung panel một hộ: xem chi tiết đã che; gỡ hộ tách xa hành động xem, có xác nhận. */
export function HouseholdDetail({ id, Section, Head }) {
  const { slots, can, removeHousehold, account, closePanel } = useApp()
  const [confirm, setConfirm] = useState(false)
  const s = slots.find(x => x.key === id)
  if (!s) return <Head title="Không tìm thấy hộ" sub="Hộ có thể vừa được gỡ khỏi pod." />
  return (
    <>
      <Head eyebrow="Hộ kinh doanh" title={s.name} sub={`Mã ${s.id} · định danh đã che`} />
      <Section title="Chỗ">
        <KeyValues rows={[['Pod', <Mono>{s.pod}</Mono>], ['Chỗ', s.slot], ['Đăng nhập gần nhất', s.lastLogin], ['Online', s.online ? 'Đang online' : 'Không']]} />
      </Section>
      {can.admin && (
        <Section title="Gỡ hộ khỏi pod">
          {confirm ? (
            <div className="grid gap-2 rounded-inner border border-neg-line bg-neg-bg p-4 text-neg" role="alertdialog" aria-label="Xác nhận gỡ hộ">
              <p className="m-0 font-medium">Gỡ {s.name} khỏi {s.pod}, chỗ {s.slot}?</p>
              <p className="m-0 text-[14px]">Gỡ hộ có thể xóa dữ liệu của hộ và không khôi phục được.</p>
              <div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => { removeHousehold(s.key, account); closePanel() }}>Gỡ hộ</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Hủy</Button></div>
            </div>
          ) : <Button size="sm" variant="danger" onClick={() => setConfirm(true)}><Icon name="trash" />Gỡ hộ</Button>}
        </Section>
      )}
    </>
  )
}
