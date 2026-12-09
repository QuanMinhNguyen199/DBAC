import { Button, PasswordInput, TextInput } from '@mantine/core'
import { A } from '../model.js'
import { link } from '../router.js'
import { BigNum, Card, Head, Insight, Segbar, Tile, Tiles, useApp } from '../ui.jsx'

/* Tạo tài khoản chat bằng tay: chỉ dùng khi Onboard lại vẫn lỗi. */
export default function Matrix() {
  const { act } = useApp()
  const okAt = i => A.filter(a => a.chain[i].s === 'ok').length, badAt = i => A.filter(a => a.chain[i].s === 'bad').length
  const kt = (i, k) => <Segbar total={A.length} parts={[['Xong', okAt(i), 'ok', link('assistants')], ['Lỗi', badAt(i), 'bad', link('assistants', null, { k })], ['Chưa rõ', A.length - okAt(i) - badAt(i), 'none', link('assistants', null, { k })]]} />
  return (
    <>
      <Head title="Tài khoản chat" />
      <Tiles>
        <Tile title="Tài khoản chat" cls="s4" go={['Xem', link('assistants', null, { k: 'account' })]}>
          <BigNum n={okAt(0)} of={A.length} note="đã có" />{kt(0, 'account')}
        </Tile>
        <Tile title="Bot" cls="s4" go={['Xem', link('assistants', null, { k: 'bot' })]}>
          <BigNum n={okAt(1)} of={A.length} note="đã có" />{kt(1, 'bot')}
        </Tile>
        <Insight cls="s4" items={[
          badAt(0) && { big: String(badAt(0)), title: 'trợ lý lỗi khâu Tài khoản chat', sub: 'Thử Onboard lại trước, chỉ tạo bằng tay khi Onboard vẫn lỗi', cta: ['Xem', link('assistants', null, { k: 'account' })] },
          badAt(1) && { big: String(badAt(1)), title: 'trợ lý lỗi khâu Bot', sub: 'Thử Onboard lại trước', cta: ['Xem', link('assistants', null, { k: 'bot' })] },
        ]} />
      </Tiles>
      <Card title="Tạo tài khoản">
        <form className="form" onSubmit={e => { e.preventDefault(); act('POST /provision/matrix-users') }}>
          <TextInput label="Tài khoản quản trị Synapse" defaultValue="admin" autoComplete="off" />
          <PasswordInput label="Mật khẩu quản trị" autoComplete="off" />
          <TextInput label="Tài khoản cán bộ" placeholder="ví dụ anhlq" autoComplete="off" />
          <PasswordInput label="Mật khẩu cán bộ" autoComplete="new-password" />
          <div className="full"><Button type="submit">Tạo tài khoản cán bộ và bot</Button></div>
        </form>
      </Card>
    </>
  )
}
