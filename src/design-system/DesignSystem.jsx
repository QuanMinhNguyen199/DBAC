import { useEffect, useId, useState } from 'react'
import { Checkbox } from '@mantine/core'
import { LogoWord } from '../components/Logo.jsx'
import { DataTable } from '../components/DataTable.jsx'
import { BotStatus, Button, Card, CopyButton, EmptyNote, Field, Icon, IconButton, InlineError, MemoryMeter, Mono, ResultStatus, Segments, Select, Skeleton, Tabs, TextInput, Toggle } from '../components/ui.jsx'
import logoUrl from '../../brand/aoc-logo.svg?url'
import markUrl from '../../brand/aoc-mark.svg?url'

const SECTIONS = [
  { id: 'brand', label: 'Màu & thương hiệu' },
  { id: 'foundations', label: 'Typography & kích thước' },
  { id: 'components', label: 'Component' },
  { id: 'states', label: 'Trạng thái' },
]
const COLOR_GROUPS = [
  ['Bề mặt & nội dung', [['ground', 'Nền trang'], ['surface', 'Bề mặt'], ['ink', 'Chữ chính'], ['muted', 'Chữ phụ'], ['line', 'Viền phân vùng'], ['rule', 'Đường kẻ phụ'], ['control', 'Viền control']]],
  ['Hành động & lựa chọn', [['action', 'Hành động chính'], ['action-hover', 'Hover hành động'], ['on-action', 'Chữ trên nút'], ['focus', 'Focus bàn phím'], ['hover', 'Hover trung tính'], ['active', 'Đang chọn'], ['active-hover', 'Đang chọn + hover'], ['meter', 'Thanh đo & biểu đồ'], ['brand-word', 'Chữ AOC']]],
  ['Trạng thái', [['pos', 'Thành công'], ['pos-bg', 'Nền thành công'], ['neg', 'Lỗi'], ['neg-bg', 'Nền lỗi'], ['warn', 'Cảnh báo'], ['warn-bg', 'Nền cảnh báo'], ['run', 'Đang chạy'], ['idle', 'Đã tắt / chưa đo']]],
]
const METRICS = ['--radius-panel', '--radius-inner', '--radius-control', '--dur-fast', '--dur-base', '--dur-enter', '--dur-slide', '--dur-slow', '--ease-out', '--font-sans']

// Read the rendered CSS, including the current theme; no duplicated palette values.
function useTokens() {
  const [tokens, setTokens] = useState({})
  useEffect(() => {
    const read = () => {
      const css = getComputedStyle(document.documentElement)
      const names = [...COLOR_GROUPS.flatMap(([, colors]) => colors.map(([key]) => `--color-${key}`)), ...METRICS]
      setTokens(Object.fromEntries(names.map(name => [name, css.getPropertyValue(name).trim()])))
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] })
    return () => observer.disconnect()
  }, [])
  return tokens
}

function contrast(a, b) {
  const luminance = value => {
    if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value || '')) return null
    const hex = value.length === 4 ? value.slice(1).split('').map(v => v + v).join('') : value.slice(1)
    const channels = hex.match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    return channels.reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  }
  const x = luminance(a), y = luminance(b)
  return x === null || y === null ? '—' : `${((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2)}:1`
}

function Section({ title, description, children }) {
  return <section className="grid min-w-0 gap-4">
    <div><h2 className="m-0 text-[20px] font-medium">{title}</h2>{description && <p className="mt-1 mb-0 text-[14px] text-muted">{description}</p>}</div>
    {children}
  </section>
}

function Brand({ tokens }) {
  const pairs = [['Chữ chính / bề mặt', 'ink', 'surface'], ['Chữ phụ / bề mặt', 'muted', 'surface'], ['Chữ nút / hành động', 'on-action', 'action'], ['Chữ nút / hover', 'on-action', 'action-hover'], ['Chữ chọn / nền chọn', 'action', 'active']]
  return <>
    <Section title="Thương hiệu AOC" description="Phiên bản xanh sáng. Giữ hình dáng và phần hồng tím của biểu tượng; gradient chỉ dùng trong logo.">
      <Card className="flex flex-wrap items-center justify-between gap-6 p-6">
        <div role="img" aria-label="Logo AOC" className="flex items-center gap-4"><img src={markUrl} alt="" className="h-20 w-24" /><LogoWord className="h-9 w-32" /></div>
        <div className="grid gap-2"><p className="m-0 text-[14px] text-muted">Tài sản SVG dùng trong ứng dụng</p><div className="flex flex-wrap gap-3">
          <a href={logoUrl} download="aoc-logo.svg" className="inline-flex min-h-10 items-center gap-2 rounded-control border border-control px-4 text-[14px] hover:bg-hover"><Icon name="download" />Tải logo</a>
          <a href={markUrl} download="aoc-mark.svg" className="inline-flex min-h-10 items-center gap-2 rounded-control border border-control px-4 text-[14px] hover:bg-hover"><Icon name="download" />Tải biểu tượng</a>
        </div></div>
      </Card>
    </Section>
    <Section title="Màu theo vai trò" description="Giá trị đọc trực tiếp từ CSS của giao diện đang chọn. Bấm biểu tượng sao chép để lấy khai báo token.">
      {COLOR_GROUPS.map(([title, colors]) => <Card key={title} className="p-4 md:p-6">
        <h3 className="mt-0 mb-4 text-[16px] font-medium">{title}</h3>
        <dl className="m-0 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {colors.map(([key, label]) => <div key={key} className="flex min-w-0 items-center gap-3 border-t border-rule py-3">
            <span aria-hidden="true" className="size-10 shrink-0 rounded-inner border border-control" style={{ background: `var(--color-${key})` }} />
            <div className="min-w-0 flex-1"><dt className="text-[14px]">{label}</dt><dd className="m-0 text-[14px] text-muted"><code className="break-all text-[12px]">--color-{key}</code><span className="block">{tokens[`--color-${key}`]?.toUpperCase() || '—'}</span></dd></div>
            <CopyButton text={`--color-${key}: ${tokens[`--color-${key}`] || ''};`} label={`Sao chép màu ${label}`} tone="ghost" />
          </div>)}
        </dl>
      </Card>)}
    </Section>
    <Section title="Tương phản chữ" description="Tính theo cặp màu phẳng sRGB của theme hiện tại. Mức tối thiểu cho chữ thông thường: 4,5:1; không thay thế kiểm tra accessibility toàn ứng dụng.">
      <Card className="p-4 md:p-6"><dl className="m-0 grid gap-x-10 sm:grid-cols-2">{pairs.map(([label, a, b]) => <div key={label} className="flex justify-between gap-3 border-b border-rule py-3"><dt className="text-[14px]">{label}</dt><dd className="m-0 font-medium tabular-nums">{contrast(tokens[`--color-${a}`], tokens[`--color-${b}`])}</dd></div>)}</dl></Card>
    </Section>
  </>
}

function Foundations({ tokens }) {
  const type = [[40, 400, 'Tiêu đề trang'], [44, 400, '26/30'], [18, 500, 'Tiêu đề thẻ'], [15, 400, 'Nội dung: Quản lý trợ lý và phiên bản'], [14, 400, 'Thông tin phụ: Chưa có số liệu bộ nhớ']]
  return <>
    <Section title="Typography" description="Lexend Variable cho nội dung tiếng Việt. Monospace dành cho mã, phiên bản và đường dẫn.">
      <Card className="p-4 md:p-6"><p className="mt-0 break-words text-[14px] text-muted">{tokens['--font-sans']}</p>
        {type.map(([size, weight, text]) => <div key={text} className="grid gap-2 border-t border-rule py-5 md:grid-cols-[150px_minmax(0,1fr)] md:items-center"><span className="text-[14px] text-muted">{size}px · {weight}</span><p className="m-0 break-words" style={{ fontSize: size, fontWeight: weight, lineHeight: 1.6 }}>{text}</p></div>)}
        <div className="grid gap-2 border-t border-rule py-5 md:grid-cols-[150px_minmax(0,1fr)]"><span className="text-[14px] text-muted">Mã / phiên bản</span><Mono>openclaw-ndlong-ai · v12</Mono></div>
      </Card>
    </Section>
    <div className="grid gap-8 md:grid-cols-2">
      <Section title="Bo góc" description="Token dùng chung cho bề mặt và control."><Card className="grid gap-5 p-6">{[['panel', 'Thẻ & panel'], ['inner', 'Vùng bên trong'], ['control', 'Nút & control']].map(([key, label]) => <div key={key} className="flex items-center gap-4"><span aria-hidden="true" className="h-14 w-20 shrink-0 bg-active" style={{ borderRadius: `var(--radius-${key})` }} /><div><p className="m-0 text-[14px]">{label} · {tokens[`--radius-${key}`]}</p><code className="text-[12px] text-muted">--radius-{key}</code></div></div>)}</Card></Section>
      <Section title="Khoảng cách" description="Các mức khoảng cách dùng cho mẫu bố cục; không phải token CSS riêng."><Card className="grid gap-3 p-6">{[4, 8, 12, 16, 24, 32, 48].map(size => <div key={size} className="flex items-center gap-4"><span className="w-12 text-[14px] tabular-nums text-muted">{size}px</span><span aria-hidden="true" className="h-3 rounded bg-accent" style={{ width: size }} /></div>)}</Card></Section>
    </div>
    <Section title="Chuyển động" description="Phản hồi ngắn, không bounce và không chặn thao tác. Giá trị lấy từ token hiện tại."><Card className="p-4 md:p-6"><dl className="m-0 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{METRICS.filter(key => key.startsWith('--dur-') || key === '--ease-out').map(key => <div key={key}><dt><code className="text-[13px] text-muted">{key}</code></dt><dd className="m-0 break-words text-[15px]">{tokens[key] || '—'}</dd></div>)}</dl></Card></Section>
  </>
}

function Components() {
  const uid = useId()
  const [name, setName] = useState(''), [error, setError] = useState(''), [result, setResult] = useState('')
  const [agent, setAgent] = useState('van-ban'), [checked, setChecked] = useState(false), [enabled, setEnabled] = useState(true), [filter, setFilter] = useState('all')
  const check = value => !value.trim() ? 'Nhập tên trợ lý để tiếp tục.' : ''
  const submit = e => {
    e.preventDefault()
    const message = check(name); setError(message)
    if (message) { setResult(''); e.currentTarget.elements.namedItem('assistantName')?.focus(); return }
    setResult(`Mẫu hợp lệ: ${name.trim()}. Chưa tạo trợ lý hoặc gửi dữ liệu.`)
  }
  return <>
    <Section title="Nút & hành động" description="Rê chuột hoặc dùng Tab để xem hover và focus. Các nút trong trang chỉ tương tác với mẫu."><Card className="grid gap-5 p-6">
      <div className="flex flex-wrap gap-3"><Button variant="primary" onClick={() => setResult('Đã bấm nút chính trong mẫu.')}><Icon name="plus" />Hành động chính</Button><Button onClick={() => setResult('Đã bấm nút phụ trong mẫu.')}>Nút phụ</Button><Button variant="ghost" onClick={() => setResult('Đã bấm nút ghost trong mẫu.')}>Ghost</Button><Button variant="danger" onClick={() => setResult('Mẫu hành động nguy hiểm; không có dữ liệu bị xóa.')}>Nguy hiểm</Button></div>
      <div className="flex flex-wrap items-center gap-3"><Button variant="primary" loading>Đang xử lý</Button><Button disabled>Không khả dụng</Button><IconButton icon="wrench" label="Repair mẫu" tone="action" onClick={() => setResult('Đã bấm Repair mẫu.')} /><CopyButton text="var(--color-action)" label="Sao chép token hành động" /><span className="text-[14px] text-muted">Nút icon luôn có tên truy cập và tooltip.</span></div>
    </Card></Section>
    <Section title="Form tương tác" description="Thử gửi khi chưa nhập tên để xem lỗi. Mẫu chạy tại chỗ, không gọi API.">
      <Card className="p-4 md:p-6"><form aria-label="Form mẫu trợ lý" onSubmit={submit} noValidate className="grid max-w-xl gap-5">
        <Field id={`${uid}-name`} label="Tên trợ lý (bắt buộc)" hint="Dùng tên dễ nhận biết; hỗ trợ tiếng Việt." error={error}>
          <TextInput id={`${uid}-name`} name="assistantName" required value={name} autoComplete="off" aria-invalid={!!error} aria-describedby={`${uid}-name-${error ? 'error' : 'hint'}`}
            onChange={e => { setName(e.target.value); setResult(''); if (error && !check(e.target.value)) setError('') }} onBlur={() => { if (name) setError(check(name)) }} />
        </Field>
        <Select label="Agent mẫu" visibleLabel name="agent" className="w-full" value={agent} onChange={e => setAgent(e.target.value)} data={[{ value: 'van-ban', label: 'Trợ lý văn bản công việc' }, { value: 'tax', label: 'Trợ lý thuế A360' }]} />
        <Checkbox label="Nhận thông báo khi hoàn tất" checked={checked} onChange={e => setChecked(e.currentTarget.checked)} />
        <Toggle label="Cho phép thử trên sandbox" showLabel checked={enabled} onChange={setEnabled} />
        <div className="flex flex-wrap gap-3"><Button type="submit" variant="primary">Kiểm tra mẫu</Button><Button type="button" onClick={() => { setName(''); setError(''); setResult(''); setAgent('van-ban'); setChecked(false); setEnabled(true) }}>Đặt lại</Button></div>
      </form></Card>
    </Section>
    <Section title="Bộ lọc" description="Chọn một giá trị; lựa chọn có phản hồi ngoài màu."><Card className="grid gap-4 p-6"><Segments label="Bộ lọc mẫu" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Tất cả' }, { value: 'active', label: 'Hoạt động' }, { value: 'inactive', label: 'Không hoạt động' }]} /><p className="m-0 text-[14px] text-muted">Đang chọn: {{ all: 'Tất cả', active: 'Hoạt động', inactive: 'Không hoạt động' }[filter]}</p></Card></Section>
    <p role="status" className="m-0 min-h-6 text-[14px] text-muted">{result}</p>
  </>
}

function States() {
  const [mode, setMode] = useState('data')
  const rows = [{ id: 'sample-01', name: 'Trợ lý mẫu 01', status: 'active', memory: 35 }, { id: 'sample-02', name: 'Trợ lý mẫu 02', status: 'inactive', memory: 92 }, { id: 'sample-03', name: 'Trợ lý mẫu 03', status: 'unknown', memory: null }]
  return <>
    <Section title="Trạng thái nghiệp vụ" description="Kết hợp chữ và icon. Thiếu số liệu hiển thị “—”; lỗi nguồn không đồng nghĩa trợ lý đã dừng."><Card className="grid gap-6 p-6 sm:grid-cols-2"><div className="grid gap-4"><h3 className="m-0 text-[16px] font-medium">Trợ lý</h3>{['active', 'inactive', 'off', 'unknown'].map(status => <BotStatus key={status} status={status} />)}</div><div className="grid gap-4"><h3 className="m-0 text-[16px] font-medium">Thao tác</h3>{['pending', 'success', 'failed'].map(status => <ResultStatus key={status} status={status} />)}<Skeleton className="h-4 w-32" /></div></Card></Section>
    <Section title="Bảng & trạng thái dữ liệu" description="Dữ liệu minh họa riêng cho trang Design System. Đổi trạng thái để xem cách component xử lý.">
      <Segments label="Trạng thái dữ liệu mẫu" value={mode} onChange={setMode} options={[{ value: 'data', label: 'Có dữ liệu' }, { value: 'loading', label: 'Đang tải' }, { value: 'empty', label: 'Trống' }, { value: 'error', label: 'Lỗi nguồn' }]} />
      {mode === 'error' ? <InlineError title="Chưa lấy được số liệu mẫu" detail="Lỗi nguồn chỉ ảnh hưởng vùng dữ liệu này. Thử lại để quay về dữ liệu minh họa." onRetry={() => setMode('data')} /> : <Card className="p-2">
        {mode === 'empty' ? <EmptyNote action={<Button onClick={() => setMode('data')}>Hiện dữ liệu mẫu</Button>}>Chưa có trợ lý trong mẫu.</EmptyNote> : <DataTable label="Bảng trợ lý mẫu" rows={rows} rowKey={row => row.id} loading={mode === 'loading'} columns={[{ key: 'name', header: 'Trợ lý', cell: row => row.name }, { key: 'status', header: 'Trạng thái', cell: row => <BotStatus status={row.status} /> }, { key: 'memory', header: 'Bộ nhớ', num: true, cell: row => <MemoryMeter memory={row.memory} /> }]} mobile={row => <div className="grid gap-3 p-4"><span className="font-medium">{row.name}</span><BotStatus status={row.status} /><MemoryMeter memory={row.memory} /></div>} />}
      </Card>}
    </Section>
  </>
}

export default function DesignSystem({ theme, setTheme }) {
  const [section, setSection] = useState('brand')
  const tokens = useTokens()
  return <>
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="max-w-2xl"><h1 className="m-0 text-[32px] font-normal md:text-[40px]">Design System</h1><p className="mt-2 mb-0 text-[15px] text-muted">Ngôn ngữ giao diện AOC: token đang dùng, tài sản thương hiệu và component tương tác trên Mantine.</p></div>
      <Select label="Giao diện xem mẫu" visibleLabel value={theme} onChange={e => setTheme(e.target.value)} data={[{ value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }, { value: 'system', label: 'Theo hệ thống' }]} />
    </header>
    <Tabs label="Nội dung Design System" tabs={SECTIONS} value={section} onChange={setSection} panelClassName="grid min-w-0 gap-8">
      {section === 'brand' && <Brand tokens={tokens} />}
      {section === 'foundations' && <Foundations tokens={tokens} />}
      {section === 'components' && <Components />}
      {section === 'states' && <States />}
    </Tabs>
  </>
}
