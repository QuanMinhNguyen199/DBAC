// Sinh dữ liệu minh họa cho bản dev trên GitHub Pages từ public/ban-ho/data.js (ngoài git).
// Giữ nguyên cấu trúc, số liệu, trạng thái và cơ cấu đơn vị; thay tên người, tài khoản, mã số thuế,
// email, URL nội bộ và địa chỉ registry bằng giá trị giả. Ghi ra public/demo/data.js (đưa lên git được).
// Chạy: node scripts/make-demo-data.mjs  (sau đó tự kiểm tra file trước khi commit)
import fs from 'node:fs'
import vm from 'node:vm'

const SRC = 'public/ban-ho/data.js', OUT = 'public/demo/data.js'
const ctx = { window: {} }
vm.runInNewContext(fs.readFileSync(SRC, 'utf8'), ctx)
const A = JSON.parse(JSON.stringify(ctx.window.AOC))

// số giả ổn định theo chuỗi gốc (cùng đầu vào → cùng kết quả mỗi lần chạy)
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Phan', 'Trịnh']
const DEM = ['Văn', 'Thị', 'Minh', 'Thu', 'Quốc', 'Hải', 'Thanh', 'Ngọc', 'Đức', 'Anh', 'Bảo', 'Gia', 'Khánh', 'Mai']
const TEN = ['An', 'Bình', 'Châu', 'Dương', 'Giang', 'Hà', 'Hạnh', 'Hiếu', 'Khoa', 'Lâm', 'Linh', 'Long', 'Nam', 'Nhung', 'Phong', 'Phương', 'Quân', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Trung', 'Tú', 'Vy', 'Yến']
const ascii = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

const isPerson = (id, name) => name && !/^Trợ lý|Thử/.test(name) && !/test|robot/.test(id)

// 1. tên thật → tên giả (một người nhiều tài khoản vẫn là một tên)
const nameMap = new Map(), usedNames = new Set()
const people = []
const seen = (id, name) => { if (id && isPerson(id, name)) people.push([id, name]) }
A.assistants.forEach(a => seen(a.staff_id, a.display_name))
A.runs.forEach(r => seen(r.staff_id, r.display_name))
A.plane.forEach(p => seen(p.staff_id, p.display_name))
for (const [, name] of people) {
  if (nameMap.has(name)) continue
  let h = hash(name), fake
  do { fake = `${HO[h % HO.length]} ${DEM[(h >>> 8) % DEM.length]} ${TEN[(h >>> 16) % TEN.length]}`; h = hash(fake + h) } while (usedNames.has(fake))
  usedNames.add(fake); nameMap.set(name, fake)
}

// 2. tài khoản thật → tài khoản giả, giữ hậu tố đơn vị (.hkd, .han…) và dạng masothue_<số>
const idMap = new Map(), usedIds = new Set()
for (const [id, name] of people) {
  if (idMap.has(id)) continue
  let fake
  const tax = id.match(/^masothue_(\d+)$/)
  if (tax) {
    let h = hash(id)
    do { fake = 'masothue_' + String(h).padStart(10, '0').slice(0, 10) + String(h % 97).padStart(2, '0'); h = hash(fake) } while (usedIds.has(fake))
  } else {
    const [, suffix] = id.split('.')
    const parts = ascii(nameMap.get(name)).split(' ')
    const base = parts.slice(0, -1).map(p => p[0]).join('') + parts.at(-1)
    fake = base + (suffix ? '.' + suffix : ''); let n = 2
    while (usedIds.has(fake)) fake = base + n++ + (suffix ? '.' + suffix : '')
  }
  usedIds.add(fake); idMap.set(id, fake)
}
// tài khoản thử nghiệm: id và tên có thể chứa tên người làm thử, đổi hết sang dạng chung
let nTest = 0
const testName = new Map()
for (const a of A.assistants) {
  if (idMap.has(a.staff_id)) continue
  const suffix = a.staff_id.split('.')[1]
  nTest++
  idMap.set(a.staff_id, `thunghiem${nTest}${suffix ? '.' + suffix : ''}`)
  if (a.display_name && !nameMap.has(a.display_name)) testName.set(a.display_name, `Trợ lý thử nghiệm ${nTest}`)
}
for (const [n, f] of testName) nameMap.set(n, f)

// 3. thay trên mọi chuỗi: tài khoản (dạng a.b và a-b trong workflow_id), tên, email, URL nội bộ, registry
const pairs = []
for (const [id, f] of idMap) { pairs.push([id, f]); if (id.includes('.')) pairs.push([id.replace('.', '-'), f.replace('.', '-')]) }
for (const [n, f] of nameMap) pairs.push([n, f])
pairs.sort((a, b) => b[0].length - a[0].length)
// phần trước dấu chấm của tài khoản cũng xuất hiện riêng trong workflow_id (vd upgrade-<a>-<b>-9.6-…): thay theo ranh giới từ
const esc = s => s.replace(/[.*+?^${}()|[]\]/g, '\pairs.sort((a, b) => b[0].length - a[0].length)')
const locals = [...idMap].map(([id, f]) => [id.split('.')[0], f.split('.')[0]]).filter(([a]) => a.length >= 4 && !/^masothue_/.test(a))
const localRe = locals.map(([a, b]) => [new RegExp(`(^|[-_/:])${esc(a)}(?=$|[-_.])`, 'g'), b])
const emailMap = new Map(), urlMap = new Map()
const scrub = s => {
  for (const [a, b] of pairs) if (s.includes(a)) s = s.split(a).join(b)
  for (const [re, b] of localRe) s = s.replace(re, (_, p) => p + b)
  s = s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, m => { if (!emailMap.has(m)) emailMap.set(m, `nguoidung${emailMap.size + 1}@demo.invalid`); return emailMap.get(m) })
  s = s.replace(/https?:\/\/[^\s"'\\]+/g, m => { if (!urlMap.has(m)) urlMap.set(m, `http://mcp-${urlMap.size + 1}.demo.invalid/mcp`); return urlMap.get(m) })
  s = s.replace(/harbor\.[\w.-]+\/[\w-]+\//g, 'registry.demo.invalid/aoc/')
  return s
}
const walk = v => Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : typeof v === 'string' ? scrub(v) : v
const out = walk(A)
out.demo = true

// 4. tự kiểm: không còn tên, tài khoản, mã số thuế hay host nội bộ nào của bản gốc
const text = JSON.stringify(out)
const strings = v => Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : typeof v === 'string' ? [v] : []
const leaks = [...nameMap.keys(), ...idMap.keys(), ...[...idMap.keys()].flatMap(id => id.match(/\d{9,}/g) || []), 'svc.cluster.local', 'harbor.', 'geo.local'].filter(x => text.includes(x))
  .concat(localRe.filter(([re]) => strings(out).some(s => { re.lastIndex = 0; return re.test(s) })).map(([re]) => re.source))
if (leaks.length) { console.error('Còn sót dữ liệu gốc, không ghi file:', leaks.length, 'mục'); if (process.env.DEBUG) for (const l of leaks) { const i = text.indexOf(l); console.error(' ', l, '|', text.slice(text.indexOf(l), text.indexOf(l)+30).replace(/[^ -~]/g, '?'), '|', text.slice(Math.max(0, i - 60), i).replace(/[^ -~]/g, '?'), '<HERE>') }; process.exit(1) }

fs.mkdirSync('public/demo', { recursive: true })
fs.writeFileSync(OUT, `// Dữ liệu minh họa, sinh bằng scripts/make-demo-data.mjs: tên, tài khoản, email, URL đều là giả.\nwindow.AOC = ${text};\n`)
console.log(`Đã ghi ${OUT}: ${nameMap.size} tên, ${idMap.size} tài khoản, ${emailMap.size} email, ${urlMap.size} URL đã thay`)
