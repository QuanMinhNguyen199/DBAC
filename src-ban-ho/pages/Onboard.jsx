import { Button, SegmentedControl, Select, TextInput } from '@mantine/core'
import { A, AGENTS, D, DAY, REASON, RUNS, STEPS, inWindow, rateItem } from '../model.js'
import { link } from '../router.js'
import { BackLink, BigNum, Cmp, Head, Hbars, Insight, Kpi2, Sec, StepNo, Tile, Tiles, Who, WkDots, useApp } from '../ui.jsx'

const LINKS = STEPS.slice(0, 4)
const ROLES = ['Cấp Chuyên viên', 'Cấp Quản lý', 'Cấp Lãnh đạo']

export default function Onboard({ q }) {
  const { act } = useApp()
  const mode = q.get('mode') === 'one' ? 'one' : 'excel'
  const depts = D.org_units.filter(u => u.level >= 1).slice(0, 200).map(u => u.name.replace(/\s+/g, ' '))
  const versions = [...new Set(AGENTS.flatMap(g => [...g.versions.keys()]))]
  const obL = RUNS.filter(r => r.action === 'onboard' || r.action === 'ad_onboard'), ob30 = inWindow(obL, 0, 30 * DAY), obP = inWindow(obL, 30 * DAY, 60 * DAY)
  const bad = A.filter(a => a.reason === 'onboard')
  const api = mode === 'excel' ? 'POST /ad-onboard/upload → aoc.ADOnboardBatchWorkflow' : 'POST /onboard → aoc.OnboardWorkflow'

  return (
    <>
      <Head title="Thêm trợ lý" back={<BackLink route="assistants">Danh sách trợ lý</BackLink>} />
      <Tiles>
        <Tile title="Onboard 30 ngày" go={['Xem', link('activity', null, { action: 'onboard', range: '30d' })]}>
          <Kpi2 big={<b className="big">{ob30.length}</b>} cmp={<Cmp n={ob30.length} m={obP.length} label="30 ngày trước" />} viz={<WkDots list={ob30} />} />
        </Tile>
        <Tile title={REASON.onboard} go={['Xem', link('assistants', null, { st: 'onboard' })]}>
          <BigNum n={bad.length} note="trợ lý" cls={bad.length ? 'bad' : ''} />
          <ul className="mini-list">{bad.slice(0, 3).map(a => <li key={a.id}><Who a={a} /></li>)}</ul>
        </Tile>
        <Tile title="Khâu hay lỗi">
          <Hbars rows={LINKS.map(([k, l], i) => [l, A.filter(a => a.chain[i].s === 'bad').length, link('assistants', null, { k }), 'bad'])} />
        </Tile>
        <Insight items={[rateItem(ob30, obP, '30 ngày trước', link('activity', null, { action: 'onboard', result: 'failed', range: '30d' }), 'Onboard')]} />
      </Tiles>

      <section className="card split2">
        <div className="col">
          <Sec cls="step" title={<><StepNo n={1} />Cán bộ</>}>
            <SegmentedControl className="seg-light" radius="md" mb="md" value={mode} aria-label="Cách thêm cán bộ"
              data={[{ value: 'excel', label: 'Từ Excel AD' }, { value: 'one', label: 'Từng người' }]}
              onChange={v => { location.hash = link('onboard', null, { mode: v }) }} />
            {mode === 'excel' ? (
              <div key="excel" className="motion-enter">
                <div className="drop">
                  <b>Kéo file Excel danh sách AD vào đây</b><br />
                  <span className="small">hoặc <Button variant="subtle" size="compact-sm" px={2} onClick={() => act('POST /ad-onboard/upload')}>chọn file</Button>. Đọc các cột AD Account, Họ và tên, Chức vụ, Đơn vị công tác.</span>
                </div>
                <div className="form" style={{ marginTop: 16 }}>
                  <Select label="Số người chạy cùng lúc" data={['3', '5', '10']} defaultValue="3" />
                </div>
              </div>
            ) : (
              <div key="one" className="form motion-enter">
                <Select label="Danh xưng" data={['anh/chị', 'anh', 'chị']} defaultValue="anh/chị" />
                <TextInput label="Tài khoản AD" placeholder="ví dụ nva.han" />
                <TextInput className="full" label="Họ và tên" />
                <Select className="full" label="Phòng ban" placeholder="Chọn phòng ban" data={[...new Set(depts)]} searchable nothingFoundMessage="Không có phòng ban nào khớp" />
                <Select label="Vai trò" data={ROLES} defaultValue={ROLES[0]} />
                <TextInput label="Chức danh" />
              </div>
            )}
          </Sec>
          <Sec cls="step" title={<><StepNo n={2} />Agent và phiên bản</>}>
            <div className="form">
              <Select label="Agent" placeholder="Chọn Agent" data={AGENTS.map(g => ({ value: g.id, label: g.name }))} />
              <Select label="Phiên bản" placeholder="Chọn phiên bản" data={versions} />
            </div>
            {D.errors.openclaw_agents && <p className="small muted" style={{ margin: '10px 0 0' }}>Danh sách Agent đang suy ra từ trợ lý đang chạy vì chưa đọc được Harbor</p>}
          </Sec>
        </div>
        <div className="col side">
          <Sec cls="step" title={<><StepNo n={3} />Xem lại và Onboard</>}>
            <dl className="kv"><dt>Cán bộ</dt><dd className="faint">{mode === 'excel' ? 'Chưa có file' : 'Chưa nhập'}</dd><dt>Agent</dt><dd className="faint">Chưa chọn</dd></dl>
            <Button mt="md" disabled title={api}>Bắt đầu Onboard</Button>
          </Sec>
        </div>
      </section>
    </>
  )
}
