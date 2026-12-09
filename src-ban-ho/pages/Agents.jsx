import { Button, Table } from '@mantine/core'
import { A, AGENTS, D, LEGACY, legacyCount, mask, unitLabel } from '../model.js'
import { link } from '../router.js'
import { BigNum, Head, Hbars, Insight, Note, Segbar, Tile, Tiles, rowClick } from '../ui.jsx'
import { legacyItem } from './Overview.jsx'

export const AgentsNote = () => D.errors.agents ? <Note>Chưa kết nối được GitLab, Harbor. Danh sách lấy từ trợ lý đang chạy.</Note> : null

export default function Agents() {
  const legN = legacyCount(), noneN = A.filter(a => a.noAgent).length, onAgent = A.length - legN - noneN
  const multi = AGENTS.filter(g => g.versions.size > 1)
  return (
    <>
      <Head title="Agent" navTitle acts={<Button variant="onnavy" disabled title="Cần đọc được GitLab">Tạo Agent</Button>} />
      <Tiles>
        <Tile title="Trợ lý theo Agent" cls="s6">
          <Hbars rows={[...AGENTS.slice(0, 5).map(g => [g.name, g.list.length, link('agent', g.id)]), ['Bản cũ', legN, link('assistants', null, { agent: 'none' }), 'muted']]} />
        </Tile>
        <Tile title="Theo Agent hay bản cũ" go={['Xem', link('assistants')]}>
          <BigNum n={onAgent} of={A.length} note="theo Agent" />
          <Segbar total={A.length} parts={[['Theo Agent', onAgent, 'blue', link('assistants')], ['Bản cũ', legN, 'none', link('assistants', null, { agent: 'none' })], ['Chưa có Agent', noneN, 'start', link('assistants', null, { st: 'none' })]]} />
        </Tile>
        <Insight items={[...multi.map(g => ({
          big: String(g.versions.size), title: `phiên bản ${g.name} đang chạy cùng lúc`,
          sub: [...g.versions].map(([v, n]) => `${v}: ${n} trợ lý`).join(', '), cta: ['Upgrade cho đồng bộ', link('upgrade', null, { agent: g.id })],
        })), legacyItem()]} />
      </Tiles>
      <section className="card">
        <AgentsNote />
        <Table.ScrollContainer minWidth={640} type="native">
          <Table className="t" verticalSpacing={0} horizontalSpacing={0}>
            <Table.Thead><Table.Tr><Table.Th>Agent</Table.Th><Table.Th>Phiên bản đang chạy</Table.Th><Table.Th>Đơn vị</Table.Th><Table.Th className="num">Trợ lý</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {AGENTS.map(g => (
                <Table.Tr key={g.id} className="rowlink" onClick={rowClick(link('agent', g.id))}>
                  <Table.Td><a className="who" href={link('agent', g.id)}><b>{g.name}</b>{g.name !== g.id && <span>{g.id}</span>}</a></Table.Td>
                  <Table.Td>{[...g.versions].map(([v]) => <span key={v} className="nowrap" style={{ display: 'block' }}><span>{v}</span></span>)}</Table.Td>
                  <Table.Td className="muted">{[...g.units].map(unitLabel).join(', ')}</Table.Td>
                  <Table.Td className="num"><a href={link('assistants', null, { agent: g.id })}>{g.list.length}</a></Table.Td>
                </Table.Tr>
              ))}
              {LEGACY.map(g => {
                const [img, ver] = mask(g.img || 'Không rõ').split(':'), to = link('assistants', null, { agent: 'img:' + (g.img || '') })
                return (
                  <Table.Tr key={g.img || 'none'} className="rowlink" onClick={rowClick(to)}>
                    <Table.Td className="muted">{img}</Table.Td><Table.Td className="muted">{ver || ''}</Table.Td><Table.Td className="muted">Bản cũ</Table.Td>
                    <Table.Td className="num"><a href={to}>{g.list.length}</a></Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </section>
    </>
  )
}
