import { Button, Table } from '@mantine/core'
import { REASON, SORTS, STEPS, ST_FILTER, byName, filterAssistants, pct, rank, agentOptions, unitOptions, unitLabel } from '../model.js'
import { aLink, withParams } from '../router.js'
import {
  AgentCell, AsOf, BigNum, Empty, FilterChips, FilterSelect, Head, Insight, MemCell, Mini, Pager, SearchField, Segbar, SortTh, StatusTag, Tile, Tiles, Who, rowClick, useSelection,
} from '../ui.jsx'
import { legacyItem } from './Overview.jsx'


const SIZE = 20

export default function Assistants({ q }) {
  const { set: upSel } = useSelection('upgrade')
  const st = ST_FILTER[q.get('st')] ? q.get('st') : 'all'
  const base = filterAssistants(q)
  const list = base.filter(ST_FILTER[st][1]).sort((x, y) => rank(x) - rank(y) || byName(x, y))
  const sortQ = SORTS[(q.get('sort') || '').replace('-', '')] ? q.get('sort') : ''
  if (sortQ) {
    const [get, first] = SORTS[sortQ.replace('-', '')], dir = (sortQ[0] === '-' ? -1 : 1) * first
    list.sort((x, y) => { const vx = get(x), vy = get(y); return vx == null || vy == null ? (vx == null) - (vy == null) : (vx - vy) * dir })
  }
  // trợ lý đang chờ Upgrade lên đầu danh sách (mới thêm đứng trước, cùng thứ tự với thanh dưới), chỉ trong phạm vi bộ lọc hiện tại;
  // phần còn lại giữ thứ tự sắp xếp đang chọn. Bỏ khỏi danh sách chờ thì trở về chỗ cũ.
  const queue = [...upSel].reverse()
  const qRank = id => { const i = queue.indexOf(id); return i < 0 ? Infinity : i }
  if (queue.length) list.sort((x, y) => (qRank(x.id) - qRank(y.id)) || 0)
  const pages = Math.max(1, Math.ceil(list.length / SIZE))
  const page = Math.min(Math.max(1, +q.get('page') || 1), pages)
  const rows = list.slice((page - 1) * SIZE, page * SIZE)
  const show = ['all', 'chat', 'inactive', 'onboard', 'none', 'other', 'mem'].filter(k => k === 'all' || k === 'mem' || k === st || base.some(ST_FILTER[k][1]))

  // thẻ tóm tắt theo bộ lọc đơn vị, Agent, tìm kiếm đang chọn
  const cnt = r => base.filter(a => a.reason === r).length
  const stHref = k => withParams({ st: k })
  const mems = base.filter(a => a.st !== 'none' && a.memory.used_pct != null).map(a => a.memory.used_pct)
  const bins = [0, 20, 40, 60, 80].map(lo => mems.filter(v => v >= lo && (lo === 80 || v < lo + 20)).length), bmx = Math.max(1, ...bins)
  const step = STEPS.find(([k]) => k === q.get('k'))

  return (
    <>
      <Head title="Trợ lý" navTitle acts={<><AsOf /><Button component="a" href="#/onboard" variant="onnavy">Thêm trợ lý</Button></>} />
      <Tiles>
        <Tile title="Trạng thái" cls="s6">
          <BigNum n={cnt('chat')} of={base.length} note="chat được" />
          <Segbar total={base.length} parts={[['Chat được', cnt('chat'), 'ok', stHref('chat')], [REASON.inactive, cnt('inactive'), 'bad', stHref('inactive')],
            [REASON.onboard, cnt('onboard'), 'bad2', stHref('onboard')], [REASON.none, cnt('none'), 'none', stHref('none')], [REASON.other, cnt('other'), 'start', stHref('other')]]} />
        </Tile>
        <Tile title="Bộ nhớ dài hạn" go={['Từ 80%', stHref('mem')]}>
          <BigNum n={mems.length ? pct(Math.max(...mems)) : '—'} note="cao nhất" />
          <div className="hist">
            {bins.map((n, i) => <span key={i} className={i === 4 && n ? 'warn' : ''} title={`${i * 20}–${i * 20 + 20}%: ${n} trợ lý`}><i style={{ height: `${(n / bmx) * 100}%` }} /><small>{i * 20}%</small></span>)}
          </div>
        </Tile>
        <Insight items={[
          cnt('inactive') && { big: String(cnt('inactive')), title: 'trợ lý có Agent không hoạt động', sub: 'Mở từng trợ lý rồi bấm Repair', cta: ['Xem', stHref('inactive')] },
          cnt('onboard') && { big: String(cnt('onboard')), title: 'trợ lý lỗi khi tạo tài khoản chat, bot, phòng chat hoặc key LLM', sub: 'Onboard lại cán bộ để tạo lại khâu lỗi', cta: ['Xem', stHref('onboard')] },
          legacyItem()]} />
      </Tiles>

      <section className="card">
        <div className="tools">
          {step && <a className="kchip" href={withParams({ k: '' })} title="Bỏ lọc khâu">Dừng ở {step[1]}<span className="x" aria-hidden="true" /></a>}
          <FilterChips param="st" value={st} items={show.map(k => [k, ST_FILTER[k][0], ST_FILTER[k][2]])} />
          <div className="filters">
            <SearchField param="q" label="Họ tên hoặc tài khoản" />
            <FilterSelect param="unit" value={q.get('unit') || ''} options={unitOptions()} label="Đơn vị" w={160} />
            <FilterSelect param="agent" value={q.get('agent') || ''} options={agentOptions()} label="Agent" w={320} />
          </div>
        </div>
        {list.length ? (
          <>
            {/* Màn hẹp (<= 40em): mỗi dòng thành một khối, tên + tài khoản + trạng thái lên đầu, cột còn lại có nhãn bên dưới.
                Role khai rõ để trình đọc màn hình vẫn thấy bảng khi CSS đổi display. */}
            <Table.ScrollContainer minWidth={1080} type="native" className="stackwrap">
              <Table className="t stack fixcols" role="table" highlightOnHover verticalSpacing={0} horizontalSpacing={0}>
                <Table.Thead role="rowgroup">
                  <Table.Tr role="row">
                    <Table.Th role="columnheader">Trợ lý</Table.Th><Table.Th role="columnheader">Đơn vị, phòng ban</Table.Th>
                    <SortTh cur={sortQ} k="st" label="Trạng thái" hint="Gần nhất trước, bấm lần nữa để đảo" />
                    <Table.Th role="columnheader" title="5 khâu: tài khoản chat, bot, phòng chat, key LLM, Agent">Sẵn sàng chat</Table.Th>
                    <SortTh cur={sortQ} k="mem" label="Bộ nhớ dài hạn" hint="Cao nhất trước, bấm lần nữa để đảo" />
                    <Table.Th role="columnheader">Agent</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody role="rowgroup">
                  {rows.map(a => (
                    <Table.Tr key={a.id} role="row" className={upSel.has(a.id) ? 'rowlink sel' : 'rowlink'} onClick={rowClick(aLink(a))}>
                      <Table.Td role="cell" className="c-who"><Who a={a} />{upSel.has(a.id) && <span className="sr">, đang chờ Upgrade</span>}</Table.Td>
                      {/* tên phòng ban hiện đủ (xuống dòng), không cắt "…": đọc được bằng bàn phím, cảm ứng, không cần hover */}
                      <Table.Td role="cell" data-label="Đơn vị"><span className="two"><b>{unitLabel(a.unit)}</b><span className="dept">{a.dept || '—'}</span></span></Table.Td>
                      <Table.Td role="cell" className="c-st"><StatusTag a={a} /></Table.Td>
                      <Table.Td role="cell" data-label="Sẵn sàng chat"><Mini a={a} /></Table.Td>
                      <Table.Td role="cell" data-label="Bộ nhớ dài hạn"><MemCell a={a} /></Table.Td>
                      <Table.Td role="cell" data-label="Agent"><AgentCell a={a} /></Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            <Pager total={list.length} page={page} size={SIZE} />
          </>
        ) : <Empty>Không có trợ lý nào khớp bộ lọc. <a href="#/assistants">Bỏ lọc</a></Empty>}
      </section>

    </>
  )
}
