import { Button, Checkbox, Table, Transition } from '@mantine/core'
import { D, DAY, NOW, byId, ddmm, dmhm, dur, norm, ts } from '../model.js'
import { link } from '../router.js'
import { BigNum, Empty, FilterChips, Head, Insight, SearchField, Segbar, Tag, Tile, Tiles, Who, rowToggle, useApp, useSelection } from '../ui.jsx'

const PL = { not_synced: ['none', 'Chưa lấy key'], synced: ['warn', 'Có key, chưa vào trợ lý'], applied: ['ok', 'Đã gắn Plane'] }
const ago = t => `${dur(NOW - ts(t))} trước`

export default function Plane({ q }) {
  const { act } = useApp()
  const { set: sel, toggle, clear } = useSelection('plane')
  const f = q.get('f') || '', text = norm(q.get('q') || '')
  const rows = D.plane.filter(p => (!f || p.state === f) && (!text || norm(p.display_name).includes(text) || norm(p.staff_id).includes(text)))
  const c = s => D.plane.filter(p => p.state === s).length
  const lastSync = D.plane.map(x => ts(x.synced_at)).filter(Boolean).sort((x, y) => y - x)[0]
  const allRows = rows.length > 0 && rows.every(p => sel.has(p.staff_id)), someRows = rows.some(p => sel.has(p.staff_id))

  return (
    <>
      <Head title="Plane" />
      <Tiles>
        <Tile title="Kết nối Plane" cls="s6">
          <BigNum n={c('applied')} of={D.plane.length} note="đã gắn" />
          <Segbar total={D.plane.length} parts={[['Đã gắn Plane', c('applied'), 'ok', link('plane', null, { f: 'applied' })], ['Có key, chưa vào trợ lý', c('synced'), 'warn', link('plane', null, { f: 'synced' })], ['Chưa lấy key', c('not_synced'), 'none', link('plane', null, { f: 'not_synced' })]]} />
        </Tile>
        <Tile title="Lấy key gần nhất">
          <BigNum n={lastSync ? ddmm(lastSync) : '—'} note={lastSync ? ago(lastSync) : ''} />
          <p className="tsub">{D.plane.filter(x => x.synced_at && NOW - ts(x.synced_at) < 30 * DAY).length} trợ lý lấy key trong 30 ngày</p>
        </Tile>
        <Insight items={[
          c('synced') && { big: String(c('synced')), title: 'trợ lý có key nhưng chưa vào trợ lý', sub: 'Áp dụng thì trợ lý khởi động lại để nạp Plane', cta: ['Xem', link('plane', null, { f: 'synced' })] },
          c('not_synced') && { big: String(c('not_synced')), title: 'trợ lý chưa lấy key Plane', sub: 'Chọn rồi bấm Lấy key, trợ lý không khởi động lại', cta: ['Xem', link('plane', null, { f: 'not_synced' })] },
        ]} />
      </Tiles>
      <section className="card">
        <div className="tools">
          <FilterChips param="f" value={f} items={[['', 'Tất cả'], ['not_synced', 'Chưa lấy key', 'none'], ['synced', 'Có key, chưa vào trợ lý', 'warn'], ['applied', 'Đã gắn Plane', 'ok']]} />
          <div className="filters"><SearchField param="q" label="Họ tên hoặc tài khoản" /></div>
        </div>
        {rows.length ? (
          <Table.ScrollContainer minWidth={1000} type="native" className="stackwrap">
            <Table className="t fx fx-plane stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
              <Table.Thead role="rowgroup">
                <Table.Tr role="row">
                  {/* màn hẹp: chỉ ô "chọn cả" ở lại, kèm chữ để biết nó chọn gì */}
                  <Table.Th w={52} role="columnheader" className="c-pickall"><Checkbox id="plane-all" aria-label="Chọn cả danh sách đang lọc" checked={allRows} indeterminate={!allRows && someRows} onChange={e => toggle(rows.map(p => p.staff_id), e.currentTarget.checked)} /><label htmlFor="plane-all" className="pickall-l" aria-hidden="true">Chọn cả danh sách</label></Table.Th>
                  <Table.Th role="columnheader">Trợ lý</Table.Th><Table.Th role="columnheader">Trạng thái Plane</Table.Th><Table.Th role="columnheader">Email Plane</Table.Th><Table.Th role="columnheader">Workspace</Table.Th><Table.Th role="columnheader">Lấy key lúc</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody role="rowgroup">
                {rows.map(p => {
                  const a = byId.get(p.staff_id), on = sel.has(p.staff_id)
                  const [k, l] = PL[p.state] || ['none', p.state]
                  return (
                    <Table.Tr key={p.staff_id} role="row" className={`rowpick${on ? ' sel' : ''}`} onClick={rowToggle(() => toggle([p.staff_id]))}>
                      <Table.Td role="cell" className="c-pick"><Checkbox aria-label={`Chọn ${p.display_name}`} checked={on} onChange={e => toggle([p.staff_id], e.currentTarget.checked)} /></Table.Td>
                      <Table.Td role="cell" className="c-who">{a ? <Who a={a} plain /> : p.display_name}</Table.Td>
                      <Table.Td role="cell" className="c-st"><Tag kind={k}>{l}</Tag></Table.Td>
                      <Table.Td role="cell" className="muted" data-label="Email Plane">{p.plane_email || '—'}</Table.Td>
                      <Table.Td role="cell" className="muted" data-label="Workspace">{p.workspace_slug || '—'}</Table.Td>
                      <Table.Td role="cell" className="muted" data-label="Lấy key lúc">{p.synced_at ? dmhm(p.synced_at) : '—'}</Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ) : <Empty>Không có trợ lý nào khớp bộ lọc. <a href="#/plane">Bỏ lọc</a></Empty>}
      </section>

      {/* Thao tác với trợ lý đã chọn: thanh dưới, luôn thấy khi cuộn bảng */}
      <div className="selbar-zone">
        <Transition mounted={sel.size > 0} transition="slide-up" duration={200} timingFunction="cubic-bezier(.22, 1, .36, 1)">
          {styles => (
            <div className="selbar" role="region" aria-label="Thao tác với trợ lý đã chọn" style={styles}>
              <span>{sel.size} trợ lý đã chọn</span>
              <Button size="xs" variant="onnavy" title="Không khởi động lại trợ lý" onClick={() => act('POST /plane/sync → aoc.SyncPlaneKeysWorkflow')}>Lấy key</Button>
              <Button size="xs" variant="ghost-danger" title="Trợ lý khởi động lại để nạp Plane" onClick={() => act('POST /plane/onboard → aoc.OnboardPlaneWorkflow')}>Áp dụng</Button>
              <Button size="xs" variant="ghost-navy" onClick={clear}>Bỏ chọn</Button>
            </div>
          )}
        </Transition>
      </div>
    </>
  )
}
