import { Button, Table } from '@mantine/core'
import { A, D, byName, norm, unitLabel } from '../model.js'
import { aLink, link } from '../router.js'
import { BigNum, Empty, FilterChips, Head, Hbars, Insight, Pager, SearchField, Segbar, Tag, Tile, Tiles, Who, rowClick, useApp } from '../ui.jsx'

const cell = v => (v === true ? <Tag kind="ok">Đã có</Tag> : v === false ? <Tag kind="warn">Chưa có</Tag> : <Tag kind="none">Không rõ</Tag>)

/* Khoá riêng: chỉ xem có hay không, không nhập, sửa hoặc lộ giá trị. */
const SIZE = 20

export default function Keys({ q }) {
  const { act } = useApp()
  const defs = D.key_defs
  const text = norm(q.get('q') || ''), f = q.get('f') || ''
  const all = A.filter(a => a.keys)
  const missing = a => defs.some(k => a.keys[k.key] === false), unknown = a => defs.some(k => a.keys[k.key] == null)
  const list = all.filter(a => (!text || norm(a.display_name).includes(text) || norm(a.id).includes(text)) && (!f || (f === 'missing' ? missing(a) : unknown(a)))).sort(byName)
  const pages = Math.max(1, Math.ceil(list.length / SIZE))
  const page = Math.min(Math.max(1, +q.get('page') || 1), pages)
  const nMiss = all.filter(missing).length, nUnk = all.filter(unknown).length, nFull = all.filter(a => !missing(a) && !unknown(a)).length

  return (
    <>
      <Head title="Khoá riêng" acts={<Button variant="ghost-navy" onClick={() => act('Xuất CSV từ GET /secret-keys')}>Xuất CSV</Button>} />
      <Tiles>
        <Tile title="Đủ khoá">
          <BigNum n={nFull} of={all.length} note="cán bộ" />
          <Segbar total={all.length} parts={[['Đủ', nFull, 'ok', link('keys')], ['Thiếu khoá', nMiss, 'warn', link('keys', null, { f: 'missing' })], ['Không kiểm được', nUnk, 'none', link('keys', null, { f: 'unknown' })]]} />
        </Tile>
        <Tile title="Thiếu theo khoá" cls="s6">
          <Hbars rows={defs.map(k => [k.label, all.filter(a => a.keys[k.key] === false).length, link('keys', null, { f: 'missing' }), 'warn'])} />
        </Tile>
        <Insight items={[
          D.k8s && !D.k8s.available && { big: String(nUnk), title: 'cán bộ chưa kiểm được khoá', sub: 'AOC đang chạy ngoài hệ thống thật nên chưa đọc được khoá', cta: null },
          nMiss && { big: String(nMiss), title: 'cán bộ thiếu khoá', sub: 'Trợ lý của họ không gọi được MCP cần khoá đó', cta: ['Xem', link('keys', null, { f: 'missing' })] },
        ]} />
      </Tiles>
      <section className="card">
        <div className="tools">
          <FilterChips param="f" value={f} items={[['', 'Tất cả'], ['missing', 'Thiếu khoá', 'warn'], ['unknown', 'Không kiểm được', 'none']]} />
          <div className="filters"><SearchField param="q" label="Họ tên hoặc tài khoản" /></div>
        </div>
        {list.length ? (
          <>
            <Table.ScrollContainer minWidth={300 + defs.length * 140} type="native" className="stackwrap">
              <Table className="t fx fx-keys stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
                <Table.Thead role="rowgroup">
                  <Table.Tr role="row"><Table.Th role="columnheader">Cán bộ</Table.Th><Table.Th role="columnheader">Đơn vị</Table.Th>
                    {defs.map(k => <Table.Th key={k.key} role="columnheader" title={`MCP ${k.mcp_name}. ${k.scope === 'system' ? 'Dùng chung toàn hệ thống' : 'Theo từng cán bộ'}`}>{k.label}</Table.Th>)}</Table.Tr>
                </Table.Thead>
                <Table.Tbody role="rowgroup">
                  {list.slice((page - 1) * SIZE, page * SIZE).map(a => (
                    <Table.Tr key={a.id} role="row" className="rowlink" onClick={rowClick(aLink(a))}>
                      <Table.Td role="cell" className="c-who"><Who a={a} /></Table.Td><Table.Td role="cell" className="muted" data-label="Đơn vị">{unitLabel(a.unit)}</Table.Td>
                      {defs.map(k => <Table.Td key={k.key} role="cell" data-label={k.label}>{cell(a.keys[k.key])}</Table.Td>)}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            <Pager total={list.length} page={page} size={SIZE} />
          </>
        ) : <Empty>Không có cán bộ nào khớp bộ lọc. <a href="#/keys">Bỏ lọc</a></Empty>}
      </section>
    </>
  )
}
