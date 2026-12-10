import { Checkbox, Table } from '@mantine/core'
import { RANGES, RUNS, actionLabel, byId, dmhm, inWindow, norm, rateItem, ts, unitLabel, NOW } from '../model.js'
import { link, setParam } from '../router.js'
import {
  AsOf, Cmp, Empty, FilterChips, FilterSelect, Head, Hbars, Insight, Kpi2, Pager, ResultTag, SearchField, Tile, Tiles, WhoRun, WkDots, rowClick,
} from '../ui.jsx'


const SIZE = 20

export default function Activity({ q }) {
  const range = q.get('range') || '30d'
  const rg = RANGES.find(r => r[0] === range) || RANGES[2], win = rg[2]
  const text = norm(q.get('q') || ''), action = q.get('action') || '', result = q.get('result') || '', hide = q.get('hide') === '1'
  const inWin = RUNS.filter(r => NOW - ts(r.started_at) <= win)
  const list = inWin.filter(r => (!text || norm(r.display_name).includes(text) || norm(r.staff_id).includes(text))
    && (!action || r.action === action) && (!result || r.result === result) && (!hide || r.action !== 'hkd_remind'))
  const pages = Math.max(1, Math.ceil(list.length / SIZE))
  const page = Math.min(Math.max(1, +q.get('page') || 1), pages)
  const actions = [...new Set(RUNS.map(r => r.action))].sort((x, y) => actionLabel(x).localeCompare(actionLabel(y), 'vi'))
  const failL = inWin.filter(r => r.result === 'failed')
  const P = { '24h': 1, '7d': 7, '30d': 30 }[range] || 0, plabel = P === 1 ? '24 giờ trước' : `${P} ngày trước`
  const prevW = P ? inWindow(RUNS, win, 2 * win) : null
  // link từ thẻ số liệu mở đúng tập mà thẻ đếm: chỉ giữ khoảng thời gian, bỏ bộ lọc đang có (nếu giữ, bấm thẻ này sau thẻ kia sẽ ra cùng một bộ lọc)
  const view = extra => link('activity', null, { range: q.get('range') || '', ...extra })
  const byA = {}; inWin.forEach(r => (byA[r.action] = (byA[r.action] || 0) + 1))
  // Ô Thất bại đã có tổng số và link lọc thất bại: nhận định chỉ ra thao tác thất bại nhiều nhất, so trên số lần chạy của chính thao tác đó
  const failBy = {}; failL.forEach(r => (failBy[r.action] = (failBy[r.action] || 0) + 1))
  const worst = Object.entries(failBy).sort((x, y) => y[1] - x[1] || y[1] / byA[y[0]] - x[1] / byA[x[0]])[0]
  const insight = rateItem(inWin, prevW, plabel, null)
  if (insight && worst) {
    const [k, n] = worst, name = actionLabel(k)
    const only = Object.keys(failBy).length === 1
    insight.sub = only ? `Chỉ ${name} có thất bại: ${n} trong ${byA[k]} lần chạy.` : `Thất bại nhiều nhất ở ${name}: ${n} trong ${byA[k]} lần chạy.`
    insight.cta = [`Xem ${name} thất bại`, view({ result: 'failed', action: k })]
  }

  return (
    <>
      <Head title="Hoạt động" navTitle acts={<AsOf />} />
      <Tiles>
        <Tile title="Thao tác">
          <Kpi2 big={<b className="big">{inWin.length}</b>} cmp={P ? <Cmp n={inWin.length} m={prevW.length} label={plabel} /> : null} viz={<WkDots list={inWin} />} />
        </Tile>
        <Tile title="Thất bại" go={['Xem', view({ result: 'failed' })]}>
          <Kpi2 big={<b className={`big${failL.length ? ' bad' : ''}`}>{failL.length}</b>}
            cmp={P ? <Cmp n={failL.length} m={prevW.filter(r => r.result === 'failed').length} lowerBetter label={plabel} /> : null} viz={<WkDots list={failL} red />} />
        </Tile>
        <Tile title="Theo loại thao tác">
          <Hbars rows={Object.entries(byA).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, n]) => [actionLabel(k), n, view({ action: k })])} />
        </Tile>
        <Insight key={range} items={[insight]} />
      </Tiles>

      <section className="card">
        <div className="tools">
          <FilterChips param="result" value={result} items={[['', 'Mọi kết quả'], ['failed', 'Thất bại', 'bad'], ['success', 'Thành công', 'ok']]} />
          <div className="filters">
            <SearchField param="q" label="Họ tên hoặc tài khoản" />
            <FilterSelect param="action" value={action} options={[['', 'Mọi thao tác'], ...actions.map(x => [x, actionLabel(x)])]} label="Thao tác" w={220} />
            <FilterSelect param="range" value={range} options={RANGES.map(r => [r[0], r[1]])} label="Khoảng thời gian" w={150} />
            <Checkbox className="fchk" label="Ẩn Nhắc hộ KD" checked={hide} onChange={e => setParam('hide', e.currentTarget.checked ? '1' : '')} />
          </div>
        </div>
        {list.length ? (
          <>
            <Table.ScrollContainer minWidth={820} type="native" className="stackwrap">
              <Table className="t fixact stack" role="table" highlightOnHover verticalSpacing={0} horizontalSpacing={0}>
                <Table.Thead role="rowgroup">
                  <Table.Tr role="row"><Table.Th role="columnheader">Lúc</Table.Th><Table.Th role="columnheader">Thao tác</Table.Th><Table.Th role="columnheader">Trợ lý</Table.Th><Table.Th role="columnheader">Đơn vị</Table.Th><Table.Th role="columnheader">Kết quả</Table.Th></Table.Tr>
                </Table.Thead>
                <Table.Tbody role="rowgroup">
                  {list.slice((page - 1) * SIZE, page * SIZE).map((r, i) => {
                    const href = r.staff_id && byId.has(r.staff_id) ? link('assistant', r.staff_id) : null
                    return (
                      <Table.Tr key={`${r.started_at}-${r.staff_id}-${i}`} role="row" className={href ? 'rowlink' : undefined} onClick={href ? rowClick(href) : undefined}>
                        <Table.Td role="cell" className="nowrap muted" data-label="Lúc">{dmhm(r.started_at)}</Table.Td>
                        <Table.Td role="cell" className="c-who"><b className="w5">{actionLabel(r.action)}</b></Table.Td>
                        <Table.Td role="cell" data-label="Trợ lý"><WhoRun r={r} /></Table.Td>
                        <Table.Td role="cell" className="muted" data-label="Đơn vị">{r.tenant ? unitLabel(r.tenant) : ''}</Table.Td>
                        <Table.Td role="cell" className="c-st"><ResultTag r={r.result} /></Table.Td>
                      </Table.Tr>
                    )
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            <Pager total={list.length} page={page} size={SIZE} />
          </>
        ) : <Empty>Không có lần chạy nào trong {rg[1].toLowerCase()}. <a href={link('activity', null, { range: 'all' })}>Xem toàn bộ</a></Empty>}
      </section>
    </>
  )
}
