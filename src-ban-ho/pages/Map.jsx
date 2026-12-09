import { Fragment } from 'react'
import { BigNum, Head, Insight, Sec, Tile, Tiles } from '../ui.jsx'

/* Bản đồ chức năng: màn nào gọi API nào, chạy workflow nào. */
const MAP = [
  ['overview', 'Tổng quan', 'Ai chat được, ai cần xử lý', [['GET', '/openclaw/runtime'], ['GET', '/openclaw/staff'], ['GET', '/ops/events/runs'], ['SSE', '/ops/events/stream (5 khâu khi onboard)']], ['aoc.OpenClawOpsWorkflow (nút Repair)']],
  ['assistants', 'Trợ lý', 'Danh sách để xem; chọn nhiều để Upgrade', [['GET', '/openclaw/runtime'], ['GET', '/openclaw/staff']], []],
  ['assistant', 'Trợ lý, chi tiết', 'Chỉ Repair, Upgrade, Reset; không sửa cấu hình riêng', [['GET', '/openclaw/runtime'], ['GET', '/ops/events/runs?staff_id='], ['GET', '/plane/status'], ['GET', '/secret-keys'], ['POST', '/openclaw/ops (1 trợ lý mỗi lần)']], ['aoc.OpenClawOpsWorkflow (repair, reset)']],
  ['activity', 'Hoạt động', 'Ai làm gì, lúc nào, kết quả cuối', [['GET', '/ops/events/runs']], ['Mọi workflow ghi aoc.ops_event']],
  ['agents', 'Agent', 'Nơi duy nhất sửa persona, MCP, cấu hình (theo image)', [['GET', '/agents'], ['POST', '/agents'], ['PUT', '/agents/{id}'], ['GET', '/agents/{id}/build'], ['POST', '/agents/{id}/upgrade-base'], ['GET', '/agents/mcp-catalog'], ['GET', '/llm/models']], ['Build qua GitLab CI, image lên Harbor']],
  ['upgrade', 'Upgrade', 'Đổi phiên bản cho nhiều trợ lý, 5 trợ lý cùng lúc', [['GET', '/openclaw/agents'], ['GET', '/openclaw/images'], ['POST', '/openclaw/upgrade (max_concurrency=5)']], ['aoc.UpgradeOpenClawFleet (semaphore 5 chỗ)']],
  ['onboard', 'Thêm trợ lý', 'Tạo 5 khâu cho cán bộ', [['POST', '/ad-onboard/upload'], ['GET', '/ad-onboard/{batch}'], ['POST', '/onboard'], ['GET', '/org-units']], ['aoc.ADOnboardBatchWorkflow', 'aoc.ADOnboardWorkflow', 'aoc.OnboardWorkflow']],
  ['mcp', 'MCP', 'Công cụ trợ lý gọi tới có chạy không', [['GET', '/mcp/health']], ['aoc.McpHealthProbeWorkflow (định kỳ)']],
  ['keys', 'Khoá riêng', 'Cán bộ nào có khoá nào', [['GET', '/secret-keys']], []],
  ['plane', 'Plane', 'Lấy key và gắn Plane', [['GET', '/plane/status'], ['POST', '/plane/sync'], ['POST', '/plane/onboard']], ['aoc.SyncPlaneKeysWorkflow', 'aoc.OnboardPlaneWorkflow']],
  ['matrix', 'Tài khoản chat', 'Tạo tài khoản chat bằng tay', [['POST', '/provision/matrix-users']], []],
]
const MAP_OUT = [
  ['Hộ kinh doanh (mini app iHanoi)', [['POST', '/hkd/login'], ['POST', '/hkd/remind'], ['POST', '/hkd/internalRemind'], ['POST', '/hkd/internalSigning'], ['GET', '/hkd/authz']], ['aoc.HKDLoginWorkflow', 'aoc.HKDRemindWorkflow', 'aoc.HKDSweepIdleWorkflow', 'aoc.HKDInternalRemindWorkflow', 'aoc.HKDInternalSigningWorkflow', 'aoc.HKDObligationRemindWorkflow', 'aoc.HKDStatusGreetingWorkflow', 'aoc.HKDTxoFirstRefreshWorkflow', 'aoc.HKDOpenAppWorkflow', 'aoc.HKDRemoveEvictedWorkflow']],
  ['Danh sách được dùng bot', [['GET', '/agent/gating'], ['GET', '/agent/bots/{id}/gating'], ['PUT', '/agent/bots/{id}/gating'], ['POST', '/agent/gating/import']], ['aoc.ImportBotGatingWorkflow']],
  ['Phiên chat', [['POST', '/matrix/sessions']], ['aoc.CreateSessionWorkflow']],
]
const DESIGNER_ONLY = ['Playground: thử phiên bản trên sandbox', 'Hộ kinh doanh: pod, sổ chỗ, Upgrade pod', 'MCP: gọi mẫu, phạm vi theo phiên bản', 'Hoạt động: cột Người làm, Mô tả', 'Đăng nhập chọn tenant, chuông thông báo']

const Api = ({ l }) => <ul>{l.map(([m, p]) => <li key={m + p}><span className="m">{m}</span><span className="mono">{p.split(' ')[0]}</span>{p.includes(' ') && ` ${p.slice(p.indexOf(' ') + 1)}`}</li>)}</ul>
const Wf = ({ l }) => (l.length ? <ul>{l.map(w => <li key={w}>{w.startsWith('aoc.') ? <><span className="mono">{w.split(' ')[0]}</span>{w.includes(' ') && ` ${w.slice(w.indexOf(' ') + 1)}`}</> : w}</li>)}</ul> : <span className="faint small">Không chạy workflow</span>)

export default function MapPage() {
  const apis = new Set([...MAP.map(x => x[3]), ...MAP_OUT.map(x => x[1])].flatMap(l => l.map(([m, p]) => m + p.split(' ')[0])))
  const wfs = new Set([...MAP.flatMap(x => x[4]), ...MAP_OUT.flatMap(x => x[2])].filter(w => w.startsWith('aoc.')).map(w => w.split(' ')[0]))
  return (
    <>
      <Head title="Bản đồ chức năng" />
      <Tiles>
        <Tile title="Màn hình"><BigNum n={MAP.length} note="màn" /></Tile>
        <Tile title="API"><BigNum n={apis.size} note="đường dẫn" /></Tile>
        <Tile title="Workflow"><BigNum n={wfs.size} note="workflow" /></Tile>
        <Insight items={[{ big: String(DESIGNER_ONLY.length), title: 'tính năng đã có trên giao diện nhưng chưa có API', sub: DESIGNER_ONLY.slice(0, 2).join('; '), cta: null }]} />
      </Tiles>
      <section className="card">
        <div className="sec flush">
          <div className="cb">
            <div className="map">
              <div className="hd">Màn hình</div><div className="hd">API (aoc_api)</div><div className="hd">Workflow (aoc_workflow)</div>
              {MAP.map(([r, t, d, a, w]) => (
                <Fragment key={r}>
                  <div className="scr"><a href={`#/${r === 'assistant' ? 'assistants' : r}`}>{t}</a><span>{d}</span></div>
                  <div><Api l={a} /></div><div><Wf l={w} /></div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
        <div className="sec flush">
          <div className="ch"><h2>Ngoài màn quản trị</h2><span className="small muted">API có, không có màn trong AOC UI</span></div>
          <div className="cb">
            <div className="map">
              {MAP_OUT.map(([t, a, w]) => (
                <Fragment key={t}><div className="scr"><b>{t}</b></div><div><Api l={a} /></div><div><Wf l={w} /></div></Fragment>
              ))}
            </div>
          </div>
        </div>
        <Sec title="Có trên giao diện, chưa có API">
          <ul style={{ margin: 0, paddingLeft: 18 }}>{DESIGNER_ONLY.map(x => <li key={x}>{x}</li>)}</ul>
          <p className="small muted" style={{ margin: '10px 0 0' }}>Đây là yêu cầu mới, cần API trước khi vẽ</p>
        </Sec>
      </section>
    </>
  )
}
