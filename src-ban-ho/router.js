import { useEffect, useMemo, useState } from 'react'

/* Trạng thái màn nằm trên URL (#/route/id?query), như bản HTML: chia sẻ link và nút Back vẫn đúng. */
export function parse(hash = location.hash) {
  const h = hash.slice(1) || '/overview'
  const [path, qs] = h.split('?')
  const parts = path.split('/').filter(Boolean)
  return { route: parts[0] || 'overview', id: parts[1] ? decodeURIComponent(parts.slice(1).join('/')) : null, q: new URLSearchParams(qs || '') }
}

/* Điểm dừng cho menu: nhớ query cuối của từng trang cấp một (không id) trong phiên,
   để rời tab rồi quay lại bằng menu vẫn giữ bộ lọc, lựa chọn đang ghim (?ids=), phiên bản đích.
   Link từ nơi khác có tham số riêng vẫn dùng đúng tham số của nó. */
const lastQuery = new Map()
export const rememberQuery = (route, q) => lastQuery.set(route, q.toString())
export const navLink = route => { const s = lastQuery.get(route); return `#/${route}${s ? '?' + s : ''}` }

/* Vị trí cuộn của trang cấp một, chỉ khôi phục khi quay về bằng backTo (nút quay lại danh sách ở màn chi tiết):
   người vận hành về đúng chỗ đang duyệt trong danh sách. Menu và link thường vẫn mở ở đầu trang. */
const lastScroll = new Map()
let restoreNext = null
export const saveScroll = (route, y) => lastScroll.set(route, y)
export const backTo = route => { restoreNext = route; location.hash = navLink(route) }
export const takeRestore = route => { const y = restoreNext === route ? (toList ? 'list' : lastScroll.get(route) || 0) : 0; restoreNext = null; toList = false; return y }
/** Về đầu bảng danh sách (không phải đầu trang: phía trên còn các thẻ số liệu), giữ bộ lọc nhưng bỏ số trang.
    Dùng sau khi thêm vào Upgrade: người vừa thêm được ghim lên dòng đầu trang 1 nên thấy ngay. */
let toList = false
export const listTop = route => {
  const q = new URLSearchParams(lastQuery.get(route) || ''); q.delete('page'); const s = q.toString()
  restoreNext = route; toList = true; location.hash = `#/${route}${s ? '?' + s : ''}`
}

export function link(route, id, params) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params || {})) if (v !== '' && v != null) q.set(k, v)
  const s = q.toString()
  return `#/${route}${id ? '/' + encodeURIComponent(id) : ''}${s ? '?' + s : ''}`
}

const EVENT = 'aoc:route'

/** Đổi một tham số trên URL mà không thêm mục lịch sử (bộ lọc, trang); đổi bộ lọc thì về trang 1, drop: tham số xoá kèm. */
export function setParam(k, v, drop = []) {
  const r = parse()
  if (v === '' || v == null || v === false) r.q.delete(k); else r.q.set(k, v)
  drop.forEach(x => r.q.delete(x)) // ô phụ thuộc (Tenant → Agent → Phiên bản) về trống khi ô trên đổi
  if (k !== 'page') r.q.delete('page')
  const s = r.q.toString()
  history.replaceState(null, '', `#/${r.route}${r.id ? '/' + encodeURIComponent(r.id) : ''}${s ? '?' + s : ''}`)
  dispatchEvent(new Event(EVENT))
}

/** Link giữ bộ lọc hiện tại, đổi một vài tham số. */
export function withParams(extra, base = parse()) {
  const q = Object.fromEntries(base.q)
  delete q.page
  return link(base.route, base.id, { ...q, ...extra })
}

export function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    addEventListener('hashchange', sync)
    addEventListener(EVENT, sync)
    return () => { removeEventListener('hashchange', sync); removeEventListener(EVENT, sync) }
  }, [])
  return useMemo(() => parse(hash), [hash])
}

export const aLink = a => link('assistant', a.id)
export const unitLink = u => link('assistants', null, { unit: u })
/** Màn chưa chuyển sang React mở ở bản HTML gốc, cùng route và tham số. */
export const htmlLink = (hash = location.hash) => `../ban-ho/index.html${hash || '#/overview'}`
