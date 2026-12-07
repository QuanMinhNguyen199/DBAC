import { useState } from 'react'
import { PasswordInput } from '@mantine/core'
import { useApp } from '../store.jsx'
import { TENANT } from '../tenant.js'
import { PageTitle } from '../components/Shell.jsx'
import { Button, Card, Field, Icon, TextInput } from '../components/ui.jsx'
import { PermissionNote } from './AgentWs.jsx'

/* ======================================================================
 * Khởi tạo tài khoản Matrix (Synapse) cho cán bộ và trợ lý.
 * Không có trên menu; mở từ Cài đặt → Công cụ quản trị. Không điền sẵn mật khẩu.
 * ====================================================================== */

const GROUPS = [
  ['admin', 'Quản trị Synapse', 'Dùng một lần để xác thực yêu cầu, không lưu lại.', ['adminUser', 'adminPass']],
  ['staff', 'Tài khoản cán bộ', 'Tài khoản cán bộ dùng để đăng nhập; trợ lý được tạo kèm.', ['staffUser', 'staffPass']],
]
const FIELDS = [
  ['adminUser', 'Tài khoản quản trị Synapse', 'text', 'username'],
  ['adminPass', 'Mật khẩu quản trị Synapse', 'password', 'current-password'],
  ['staffUser', 'Tên đăng nhập cán bộ', 'text', 'off'],
  ['staffPass', 'Mật khẩu cán bộ', 'password', 'new-password'],
]

export default function Provision() {
  const { can, changeTab, announce } = useApp()
  const [form, setForm] = useState({ adminUser: '', adminPass: '', staffUser: '', staffPass: '' })
  const [touched, setTouched] = useState({})
  const [done, setDone] = useState(null)
  if (!can.admin) return <PermissionNote title="Khởi tạo tài khoản Matrix" text="Chỉ quản trị viên được tạo tài khoản Synapse." />

  const errors = Object.fromEntries(FIELDS.map(([k, label]) => [k, !form[k].trim() ? `Nhập ${label.toLowerCase()}.` : k === 'staffUser' && !/^[a-z0-9._-]+$/.test(form.staffUser) ? 'Chỉ chữ thường không dấu, số, dấu chấm, gạch nối.' : null]))
  const submit = e => {
    e.preventDefault()
    setTouched(Object.fromEntries(FIELDS.map(([k]) => [k, true])))
    if (Object.values(errors).some(Boolean)) return
    setDone(form.staffUser)
    setForm(f => ({ ...f, adminPass: '', staffPass: '' }))
    announce(`Đã nhận yêu cầu tạo tài khoản cho ${form.staffUser} và trợ lý (mô phỏng).`)
  }

  return (
    <>
      <PageTitle title="Khởi tạo tài khoản Matrix" back={{ label: 'Về Tổng quan', onClick: () => changeTab('overview') }}
        meta={<span>Tạo hoặc cập nhật tài khoản Synapse cho cán bộ và trợ lý · tenant <span className="font-mono">{TENANT.id}</span></span>} />
      <Card as="form" onSubmit={submit} noValidate className="grid max-w-[960px] gap-6 p-6">
        <div className="grid gap-6 md:grid-cols-2">
          {GROUPS.map(([g, legend, note, keys]) => (
            <fieldset key={g} className="m-0 grid min-w-0 content-start gap-4 border-0 p-0">
              <legend className="mb-4 p-0">
                <span className="block text-[17px] font-medium">{legend}</span>
                <span className="block text-[14px] text-muted">{note}</span>
              </legend>
              {FIELDS.filter(([k]) => keys.includes(k)).map(([k, label, type, auto]) => {
                const err = touched[k] ? errors[k] : null
                const props = { id: `pv-${k}`, value: form[k], autoComplete: auto, required: true, 'aria-invalid': !!err || undefined, 'aria-describedby': err ? `pv-${k}-error` : undefined,
                  onChange: e => setForm(f => ({ ...f, [k]: e.currentTarget.value })), onBlur: () => setTouched(t => ({ ...t, [k]: true })) }
                return (
                  <Field key={k} label={label} id={`pv-${k}`} error={err}>
                    {type === 'password' ? <PasswordInput {...props} error={!!err || undefined} visibilityToggleButtonProps={{ 'aria-label': 'Hiện hoặc ẩn mật khẩu' }} /> : <TextInput {...props} spellCheck={false} />}
                  </Field>
                )
              })}
            </fieldset>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-5">
          <Button type="submit" variant="primary"><Icon name="users" />Tạo tài khoản cán bộ và trợ lý</Button>
          {done ? <p role="status" className="m-0 flex items-center gap-2 text-[15px]"><Icon name="check" />Đã nhận yêu cầu cho <span className="font-mono">{done}</span>. Mật khẩu đã xóa khỏi form. Thao tác mô phỏng, không gọi Synapse.</p>
            : <p className="m-0 text-[14px] text-muted">Thao tác mô phỏng, không gọi Synapse.</p>}
        </div>
      </Card>
    </>
  )
}
