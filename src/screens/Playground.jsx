import { useEffect, useRef, useState } from 'react'
import { useApp, agentOf, readyVersions } from '../store.jsx'
import { cx } from '../lib.js'
import { SrTitle } from '../components/Shell.jsx'
import { Button, Card, DemoBox, EmptyNote, Icon, Mono, Select, StatusText } from '../components/ui.jsx'

/* ======================================================================
 * P01. Playground: thử phiên bản đã build trên sandbox sbx-<mã-agent>.
 * Sandbox gọi MCP thật, tự tắt sau 30 phút không có tin nhắn, giữ PVC (AGENT phần 7).
 * Sandbox không cộng vào số trợ lý cán bộ.
 * ====================================================================== */

const SANDBOX = { off: ['quiet', 'power', 'Đang tắt'], starting: ['run', 'clock', 'Đang khởi động'], ready: ['quiet', 'check', 'Sẵn sàng'] }
const TOOL_KIND = { read: 'chỉ đọc', write: 'ghi/xóa dữ liệu', unknown: 'chưa rõ loại' }

export default function Playground() {
  const { agents, agent: agentParam, version: versionParam, setFilter, sandboxes, chats, switchSandbox, sandboxReady, stopSandbox, sendChat, resetChat, can, changeTab } = useApp()
  const usable = agents.filter(a => readyVersions(a).length)
  const code = agentParam || usable[0]?.code || ''
  const agent = agentOf(agents, code)
  const versions = readyVersions(agent)
  const chosen = versionParam || versions[0]?.name
  const box = sandboxes[code] ?? { status: 'off', running: null }
  const live = box.status === 'ready' && box.running === chosen
  const [text, setText] = useState('')
  const [confirmSwitch, setConfirmSwitch] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const log = chats[code] ?? []
  const endRef = useRef(null)
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [log.length])

  const send = e => { e.preventDefault(); if (!text.trim() || !live) return; sendChat(code, text.trim()); setText('') }
  const [stTone, stIcon, stLabel] = SANDBOX[box.status]

  return (
    <>
      <SrTitle title="Playground" />
      <Card className="grid grid-cols-[minmax(0,1fr)] gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Select label="Agent" value={code} onChange={e => { setFilter('agent', e.target.value); setFilter('version', '') }}>
            {agents.map(a => <option key={a.code} value={a.code}>{a.name}{!readyVersions(a).length ? ' (chưa có bản build)' : ''}</option>)}
          </Select>
          {versions.length > 0 && <Select label="Phiên bản chọn để thử" value={chosen} onChange={e => setFilter('version', e.target.value)}>{versions.map(v => <option key={v.name} value={v.name}>Phiên bản chọn: {v.name}</option>)}</Select>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] lg:justify-end" role="status" aria-live="polite">
          <span>Sandbox <Mono>sbx-{code}</Mono></span>
          <span>đang chạy: <strong className="font-medium">{box.status === 'starting' ? `→ ${box.target}` : box.running ?? '—'}</strong></span>
          <StatusText tone={stTone} icon={stIcon}>{stLabel}</StatusText>
          {live && <Button variant="dark" onClick={() => changeTab('upgrade', { agent: code, version: chosen })}><Icon name="upgrade" />Sang Upgrade với {chosen}</Button>}
        </div>
      </Card>

      {!versions.length ? (
        <Card><EmptyNote action={can.admin && <Button onClick={() => changeTab('agent', { id: code, sub: 'edit' })}>Sửa và build Agent</Button>}>Agent này chưa có bản build thành công nên chưa mở được chat. {can.admin ? '' : 'Liên hệ quản trị viên để build.'}</EmptyNote></Card>
      ) : (
        <>
          {!live && (
            <Card className="grid gap-3 p-5">
              <p className="m-0 text-[15px]">{box.status === 'starting' ? `Sandbox đang chuyển sang ${box.target}. Chờ workflow hoàn tất trước lượt chat mới.` : box.status === 'off' ? `Sandbox đang tắt. Khởi động với ${chosen} để thử.` : `Sandbox đang chạy ${box.running}, khác phiên bản chọn ${chosen}.`}</p>
              {box.status !== 'starting' && can.act && (confirmSwitch ? (
                <div className="grid gap-2 rounded-inner border border-line p-4">
                  <p className="m-0 font-medium">{box.status === 'off' ? 'Khởi động' : 'Chuyển'} sandbox sbx-{code} sang {chosen}?</p>
                  <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => { switchSandbox(code, chosen); setConfirmSwitch(false) }}>Xác nhận</Button><Button size="sm" variant="ghost" onClick={() => setConfirmSwitch(false)}>Hủy</Button></div>
                </div>
              ) : <Button className="justify-self-start" onClick={() => setConfirmSwitch(true)}><Icon name="play" />{box.status === 'off' ? `Khởi động với ${chosen}` : `Chuyển sandbox sang ${chosen}`}</Button>)}
              {box.status === 'starting' && <DemoBox><Button size="sm" onClick={() => sandboxReady(code)}>Workflow sandbox hoàn tất</Button></DemoBox>}
            </Card>
          )}
          <Card className="grid">
            {live && <p className="m-0 flex items-center gap-2 rounded-t-panel bg-warn-bg px-6 py-3 text-[14px] font-medium text-warn" role="note"><Icon name="alert" />Sandbox gọi MCP thật; thao tác có thể thay đổi dữ liệu.</p>}
            <ol aria-label="Hội thoại sandbox" aria-live="polite" className="m-0 grid max-h-[460px] min-h-[260px] list-none content-start gap-3 overflow-auto p-6">
              {!log.length && <li className="text-[15px] text-muted">{live ? 'Gõ câu hỏi để thử phiên bản này. Phản hồi trong prototype là minh họa.' : 'Chat mở khi sandbox sẵn sàng với phiên bản chọn.'}</li>}
              {log.map((m, i) => (
                <li key={i} className={cx('motion-toast max-w-[80%] rounded-[18px] px-4 py-2.5 text-[15px]', m.role === 'user' ? 'theme-dark justify-self-end bg-ground text-ink' : 'justify-self-start bg-hover')}>
                  <span className="sr-only">{m.role === 'user' ? 'Bạn: ' : 'Trợ lý: '}</span>{m.text}
                  {m.tools && <span className="mt-1 block text-[14px] text-muted">Tool đã gọi: {m.tools.map(([t, k]) => `${t} (${TOOL_KIND[k]})`).join(', ')}</span>}
                </li>
              ))}
              <li ref={endRef} aria-hidden="true" />
            </ol>
            <form onSubmit={send} className="flex gap-2 border-t border-rule p-4">
              <label htmlFor="pg-input" className="sr-only">Câu hỏi thử</label>
              <input id="pg-input" value={text} onChange={e => setText(e.target.value)} disabled={!live || !can.act} placeholder={!can.act ? 'Quyền chat sandbox chờ chốt; vai trò hiện tại chỉ xem' : live ? 'Hỏi thử, vd. “Lịch họp tuần này”' : 'Chờ sandbox sẵn sàng'}
                className="h-11 min-w-0 flex-1 rounded-control border border-line bg-surface px-4 text-[15px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-hover" />
              <Button type="submit" variant="primary" disabled={!live || !text.trim() || !can.act}>Gửi</Button>
            </form>
          </Card>
          <div className="flex flex-wrap items-center gap-2">
            {can.act && log.length > 0 && (confirmReset ? (
              <div className="grid gap-2 rounded-inner border border-neg-line bg-neg-bg p-4 text-neg">
                <p className="m-0 font-medium">Xóa hội thoại sandbox sbx-{code}?</p>
                <p className="m-0 text-[14px]">Chỉ xóa chat thử của sandbox, không chạm trợ lý cán bộ.</p>
                <div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => { resetChat(code); setConfirmReset(false) }}>Xóa hội thoại</Button><Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>Hủy</Button></div>
              </div>
            ) : <Button size="sm" onClick={() => setConfirmReset(true)}><Icon name="trash" />Xóa hội thoại sandbox</Button>)}
            {box.status === 'ready' && can.act && <Button size="sm" variant="ghost" onClick={() => stopSandbox(code)}><Icon name="stop" />Tắt sandbox</Button>}
            <span className="text-[14px] text-muted">Tự tắt sau 30 phút không có tin nhắn</span>
          </div>
        </>
      )}
    </>
  )
}
