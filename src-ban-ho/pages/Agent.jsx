import { useReducer } from 'react'
import { Button, SegmentedControl, Switch, Table, TextInput, Textarea } from '@mantine/core'
import { AGENTS, D, DAY, RUNS, byName, inWindow, rank, unitLabel } from '../model.js'
import { link } from '../router.js'
import { BackLink, BigNum, Cmp, Head, Hbars, Insight, Kpi2, Note, Segbar, StatusTag, Tile, Tiles, Who, WkDots, rowClick, useApp } from '../ui.jsx'
import { aLink } from '../router.js'
import { AgentsNote } from './Agents.jsx'

const agentById = new Map(AGENTS.map(g => [g.id, g]))

/* ---------- MCP của Agent: một bản nháp khối mcp.servers cho mỗi Agent ----------
   Bật/tắt, cấu hình từng MCP và JSON cùng sửa bản nháp này nên luôn khớp nhau.
   Lưu = PUT /agents/{id} (openclaw.json), GitLab build image mới, trợ lý nhận khi Upgrade. */
const CAT = D.mcp_catalog || []
const catById = new Map(CAT.map(m => [m.id, m]))
// biến ${...} container có sẵn, theo agent_validator.py ALLOWED_ENV
const ENV_OK = new Set(['LITELLM_BASE_URL', 'LITELLM_API_KEY', 'MATRIX_HOMESERVER', 'MATRIX_BOT_ID', 'MATRIX_USER_ID', 'MATRIX_DEVICE_NAME', 'MATRIX_BOT_TOKEN',
  'PLANE_API_KEY', 'PLANE_WORKSPACE_SLUG', 'HANOIWORK_SYSOPENAPI_KEY', 'HANOIWORK_USER_ID', 'CALENDAR_AUTH_TOKEN', 'CBT_API_KEY', 'STAFF_ID'])
const pretty = o => JSON.stringify(o, null, 2)
const drafts = new Map()
const draft = id => {
  if (!drafts.has(id)) drafts.set(id, { base: '{}', text: '{}', open: new Set(), err: {}, ext: null })
  return drafts.get(id)
}
function parseObj(text) {
  try {
    const o = JSON.parse(text)
    return o && typeof o === 'object' && !Array.isArray(o) ? { ok: true, o } : { ok: false, err: 'Gốc phải là object { }.' }
  } catch (e) { return { ok: false, err: e.message } }
}
function checkServers(text) {
  const p = parseObj(text)
  if (!p.ok) return { ok: false, errs: [`JSON lỗi: ${p.err}`], warns: [] }
  const errs = [], warns = []
  for (const [k, v] of Object.entries(p.o)) if (!v || typeof v !== 'object' || Array.isArray(v)) errs.push(`${k}: phải là object.`)
  const bad = [...new Set([...text.matchAll(/\$\{([A-Z0-9_]+)\}/g)].map(m => m[1]).filter(x => !ENV_OK.has(x)))]
  if (bad.length) errs.push(`Biến không có trong container: ${bad.join(', ')}.`)
  if (/LANGFUSE_/.test(text)) errs.push('Không được chứa LANGFUSE_.')
  if (/aocagent/i.test(text)) errs.push('Không được chứa aocagent.')
  for (const [k, v] of Object.entries(p.o)) for (const [h, val] of Object.entries((v && v.headers) || {}))
    if (/key|token|authorization|secret/i.test(h) && typeof val === 'string' && !val.includes('${')) warns.push(`${k}: ${h} có vẻ là khoá thật. Dùng \${TÊN_BIẾN}, khoá thật không được vào Git.`)
  return { ok: !errs.length, o: p.o, errs, warns }
}

function McpPanel({ g, view }) {
  const { act, say } = useApp()
  const [, rerender] = useReducer(x => x + 1, 0)
  const st = draft(g.id)
  const c = checkServers(st.text), sv = c.o || {}
  const apply = fn => { const p = parseObj(st.text); if (!p.ok) return; fn(p.o); st.text = pretty(p.o); rerender() }
  const keys = Object.fromEntries(CAT.map(m => [m.id, (D.key_defs || []).filter(k => k.mcp_id === m.id).map(k => k.label)]))
  const dirty = st.text.trim() !== st.base.trim()
  const ext = Object.keys(sv).filter(k => !catById.has(k))

  const row = (mid, name, meta, on, val) => {
    const open = st.open.has(mid)
    return (
      <li key={mid}>
        <Switch checked={on} disabled={!c.o} color="green" aria-label={`Bật ${name}`}
          onChange={e => { const v = e.currentTarget.checked; apply(o => { if (v) o[mid] = JSON.parse(JSON.stringify(catById.get(mid)?.config || {})); else delete o[mid] }) }} />
        <span className="two"><b>{name}</b><span>{meta}</span></span>
        <Button size="xs" variant="default" aria-expanded={open}
          onClick={() => { open ? st.open.delete(mid) : st.open.add(mid); delete st.err[mid]; rerender() }}>{open ? 'Đóng' : 'Cấu hình'}</Button>
        {open && (
          <div className="cfg">
            {/* sửa xong rời ô thì mới áp vào bản nháp, JSON lỗi thì giữ nguyên bản nháp và báo */}
            <Textarea key={pretty(val)} classNames={{ input: 'code' }} defaultValue={pretty(val)} rows={Math.min(14, pretty(val).split('\n').length + 1)}
              spellCheck={false} readOnly={!on} aria-label={`Cấu hình ${mid}`}
              onBlur={e => {
                const v = parseObj(e.currentTarget.value)
                if (!v.ok) { st.err[mid] = `JSON lỗi: ${v.err}`; rerender(); return }
                delete st.err[mid]; apply(o => { o[mid] = v.o })
              }} />
            {st.err[mid] ? <p className="small bad">{st.err[mid]}</p> : on ? null : <p className="small muted">Bật để dùng và sửa cấu hình này</p>}
          </div>
        )}
      </li>
    )
  }

  const addExt = () => {
    const x = st.ext, cur = parseObj(st.text), v = parseObj(x.text), name = x.id.trim()
    x.err = !/^[a-z0-9][a-z0-9_-]*$/.test(name) ? 'Tên chỉ gồm chữ thường, số, gạch ngang, gạch dưới.' : cur.ok && cur.o[name] ? `Đã có MCP ${name}.` : !v.ok ? `JSON lỗi: ${v.err}` : ''
    if (x.err) { rerender(); return }
    st.ext = null; apply(o => { o[name] = v.o })
  }

  const form = !c.o ? <div className="cb"><p className="bad">JSON đang lỗi, sửa ở chế độ JSON trước.</p></div> : (
    <>
      <ul className="mcpl">{CAT.map(m => row(m.id, m.name, [m.id, keys[m.id].length ? `cần ${keys[m.id].join(', ')}` : ''].filter(Boolean).join(', '), !!sv[m.id], sv[m.id] || m.config))}</ul>
      <div className="qgroup">
        <h3>MCP ngoài danh mục</h3>
        {!st.ext && <Button size="xs" variant="default" onClick={() => { st.ext = { id: '', text: pretty({ url: '', transport: 'streamable-http', connectionTimeoutMs: 10000 }), err: '' }; rerender() }}>Thêm MCP ngoài</Button>}
      </div>
      {st.ext && (
        <div className="cfg extform">
          <TextInput data-autofocus placeholder="Tên MCP, ví dụ: calendar" aria-label="Tên MCP" defaultValue={st.ext.id} spellCheck={false} w={320} maw="100%"
            onChange={e => { st.ext.id = e.currentTarget.value }} autoFocus />
          <Textarea classNames={{ input: 'code' }} rows={7} spellCheck={false} aria-label="Cấu hình MCP ngoài" defaultValue={st.ext.text}
            onChange={e => { st.ext.text = e.currentTarget.value }} />
          {st.ext.err && <p className="small bad">{st.ext.err}</p>}
          <div className="row"><Button size="xs" onClick={addExt}>Thêm</Button><Button size="xs" variant="default" onClick={() => { st.ext = null; rerender() }}>Huỷ</Button></div>
        </div>
      )}
      {ext.length ? <ul className="mcpl">{ext.map(k => row(k, k, 'ngoài danh mục, tắt là xoá khỏi JSON', true, sv[k]))}</ul> : st.ext ? null : <p className="small muted pad">Chưa có</p>}
    </>
  )

  const json = (
    <div className="cb">
      <div className="jsonbar">
        <span className="small muted">Khối <b>mcp.servers</b> trong openclaw.json</span>
        <span className="row">
          <Button size="xs" variant="default" disabled={!c.o} onClick={() => apply(() => {})}>Định dạng</Button>
          <Button size="xs" variant="default" onClick={() => { navigator.clipboard?.writeText(st.text); say('Đã sao chép khối mcp.servers.') }}>Sao chép</Button>
        </span>
      </div>
      <Textarea classNames={{ input: 'code big' }} spellCheck={false} aria-label="JSON mcp.servers" value={st.text} onChange={e => { st.text = e.currentTarget.value; rerender() }} />
      <ul className="checks">
        {c.ok && <li className="ok">JSON đúng, {Object.keys(c.o).length} MCP.</li>}
        {c.errs.map(x => <li key={x} className="bad">{x}</li>)}
        {c.warns.map(x => <li key={x} className="warn">{x}</li>)}
      </ul>
    </div>
  )

  return (
    <>
      {view === 'json' ? json : <div className="formwrap">{form}</div>}
      <div className="mcpfoot">
        <span className={`small ${dirty ? '' : 'muted'}`}>{dirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}</span>
        <Button size="xs" variant="default" disabled={!dirty} onClick={() => { st.text = st.base; st.err = {}; rerender() }}>Hoàn tác</Button>
        <Button disabled={!(dirty && c.ok)} onClick={() => act(`PUT /agents/${g.id}: ghi mcp.servers vào openclaw.json, build image mới. Trợ lý nhận khi Upgrade.`)}>Lưu và build</Button>
      </div>
    </>
  )
}

export default function Agent({ id, q }) {
  const g = agentById.get(id)
  if (!g) return <Head title="Không thấy Agent" sub={<>Không có trợ lý nào đang chạy Agent <b>{id}</b>.</>} acts={<Button component="a" href="#/agents" variant="onnavy">Về danh sách Agent</Button>} />
  const tab = q.get('tab') === 'mcp' ? 'mcp' : 'users'
  const view = q.get('v') === 'json' ? 'json' : 'form'
  const list = [...g.list].sort((x, y) => rank(x) - rank(y) || byName(x, y))
  const on = g.list.filter(a => a.st === 'active').length, off = g.list.filter(a => a.st === 'inactive').length
  const aq = st => link('assistants', null, { agent: g.id, st })
  const gr = RUNS.filter(r => g.list.some(a => a.id === r.staff_id)), g30 = inWindow(gr, 0, 30 * DAY), gp = inWindow(gr, 30 * DAY, 60 * DAY)
  const go = (t, v) => { location.hash = link('agent', g.id, t === 'mcp' ? { tab: 'mcp', v: v === 'json' ? 'json' : '' } : {}) }

  return (
    <>
      <Head title={g.name} sub={`${g.list.length} trợ lý đang chạy`}
        back={<BackLink route="agents">Danh sách Agent</BackLink>}
        acts={<>
          <Button variant="ghost-navy" disabled title="Cần đọc được GitLab">Sửa persona</Button>
          <Button component="a" variant="onnavy" href={link('upgrade', null, { agent: g.id })}>Upgrade</Button>
        </>} />
      <Tiles>
        <Tile title="Trạng thái" go={['Xem', link('assistants', null, { agent: g.id })]}>
          <BigNum n={on} of={g.list.length} note="hoạt động" />
          <Segbar total={g.list.length} parts={[['Hoạt động', on, 'ok', aq('')], ['Không hoạt động', off, 'bad', aq('inactive')], ['Khác', g.list.length - on - off, 'none', aq('')]]} />
        </Tile>
        <Tile title="Phiên bản" go={['Upgrade', link('upgrade', null, { agent: g.id })]}>
          <Hbars rows={[...g.versions].map(([v, n]) => [v, n, link('assistants', null, { agent: g.id })])} />
        </Tile>
        <Tile title="Thao tác 30 ngày" go={['Xem', link('activity', null, { range: '30d' })]}>
          <Kpi2 big={<b className="big">{g30.length}</b>} cmp={<Cmp n={g30.length} m={gp.length} label="30 ngày trước" />} viz={<WkDots list={g30} />} />
        </Tile>
        <Insight key={g.id} items={[
          off && { big: String(off), title: 'trợ lý của Agent này không hoạt động', sub: 'Mở từng trợ lý rồi bấm Repair', cta: ['Xem', aq('inactive')] },
          g.versions.size > 1 && { big: String(g.versions.size), title: 'phiên bản đang chạy cùng lúc', sub: [...g.versions].map(([v, n]) => `${v}: ${n}`).join(', '), cta: ['Upgrade cho đồng bộ', link('upgrade', null, { agent: g.id })] },
          { big: String(g.list.length), title: 'trợ lý nhận thay đổi persona, MCP sửa ở đây khi Upgrade', sub: '', cta: ['Sửa MCP', link('agent', g.id, { tab: 'mcp' })] },
        ]} />
      </Tiles>

      <section className="card">
        {tab === 'mcp'
          ? (D.errors.agents ? <Note>Chưa kết nối được GitLab nên chưa đọc được openclaw.json của Agent. Bản thiết kế bắt đầu từ khối trống.</Note> : null)
          : <AgentsNote />}
        <div className="tools tabs">
          <SegmentedControl className="seg-light" radius="md" value={tab} aria-label="Nội dung Agent" onChange={t => go(t)}
            data={[{ value: 'users', label: 'Trợ lý' }, { value: 'mcp', label: 'MCP' }]} />
          {tab === 'mcp' && (
            <SegmentedControl className="seg-light" size="xs" radius="md" value={view} aria-label="Cách sửa MCP" onChange={v => go('mcp', v)}
              data={[{ value: 'form', label: 'Bật/tắt' }, { value: 'json', label: 'JSON' }]} />
          )}
        </div>
        {tab === 'mcp' ? <McpPanel g={g} view={view} /> : (
          <Table.ScrollContainer minWidth={820} type="native" className="stackwrap">
            <Table className="t fx fx-ag stack" role="table" verticalSpacing={0} horizontalSpacing={0}>
              <Table.Thead role="rowgroup"><Table.Tr role="row"><Table.Th role="columnheader">Trợ lý</Table.Th><Table.Th role="columnheader">Đơn vị</Table.Th><Table.Th role="columnheader">Trạng thái</Table.Th><Table.Th role="columnheader">Phiên bản</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody role="rowgroup">
                {list.map(a => (
                  <Table.Tr key={a.id} role="row" className="rowlink" onClick={rowClick(aLink(a))}>
                    <Table.Td role="cell" className="c-who"><Who a={a} /></Table.Td><Table.Td role="cell" className="muted" data-label="Đơn vị">{unitLabel(a.unit)}</Table.Td>
                    <Table.Td role="cell" className="c-st"><StatusTag a={a} /></Table.Td><Table.Td role="cell" className="muted" data-label="Phiên bản">{a.agent_version || ''}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </section>
    </>
  )
}
