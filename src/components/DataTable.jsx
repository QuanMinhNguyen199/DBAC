import { Checkbox, Pagination, Table } from '@mantine/core'
import { cx } from '../lib.js'
import { Icon, Skeleton } from './ui.jsx'

/**
 * Bảng dữ liệu.
 * columns: [{ key, header, num?, className?, cell(row) }]
 * mobile(row): nội dung một ô hai tầng thay cả dòng khi vùng chứa hẹp hơn 640px (xem `.dt` trong index.css).
 * pageSize: bỏ trống để không phân trang (bảng tóm tắt).
 */
export function DataTable({ label, columns, rows, rowKey, rowClass, mobile, loading, empty, page = 1, pageSize, onPage, unit, select }) {
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1
  const current = Math.min(Math.max(1, page), pages)
  const visible = pageSize ? rows.slice((current - 1) * pageSize, current * pageSize) : rows
  return (
    <>
      <div className="dt-wrap" role="region" aria-label={label} tabIndex={0} aria-busy={loading || undefined}>
        <Table className="dt" withRowBorders={false} verticalSpacing={0} horizontalSpacing={0}>
          <Table.Thead>
            <Table.Tr>{select && <th scope="col" className="w-12">{select.header}</th>}{columns.map(c => <th key={c.key} scope="col" className={cx(c.num && 'num', c.className)}>{c.header}</th>)}</Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading
              ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>{columns.map(c => <td key={c.key} className={cx(c.num && 'num')}><Skeleton className={cx('h-4', c.num ? 'ml-auto w-14' : 'w-28')} /></td>)}
                  <td className="dt-mobile"><div className="px-4 py-3"><Skeleton className="mb-2 h-4 w-40" /><Skeleton className="h-3.5 w-56" /></div></td></tr>
              ))
              : visible.map(row => (
                <tr key={rowKey(row)} className={rowClass?.(row) || undefined}>
                  {select && <td className="w-12"><Checkbox aria-label={select.label(row)} checked={select.isSelected(row)} disabled={select.disabled?.(row)} onChange={e => select.toggle(row, e.currentTarget.checked)} /></td>}
                  {columns.map(c => <td key={c.key} className={cx(c.num && 'num', c.className)}>{c.cell(row)}</td>)}
                  {mobile && <td className="dt-mobile">{mobile(row)}</td>}
                </tr>
              ))}
          </Table.Tbody>
        </Table>
        {!loading && !rows.length && empty}
      </div>
      {pageSize && !loading && rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-4 py-3 text-[14px] text-muted md:px-5">
          <span className="tabular-nums">{(current - 1) * pageSize + 1}–{Math.min(current * pageSize, rows.length)} / {rows.length} {unit}</span>
          {pages > 1 && (
            <nav aria-label="Phân trang"><Pagination total={pages} value={current} onChange={onPage} size="md" radius="xl" color="var(--color-accent)" gap={4}
              getControlProps={c => ({ 'aria-label': c === 'previous' ? 'Trang trước' : c === 'next' ? 'Trang sau' : undefined })}
              getItemProps={n => ({ 'aria-label': `Trang ${n}`, 'aria-current': n === current ? 'page' : undefined })}
              previousIcon={() => <Icon name="back" />} nextIcon={() => <Icon name="chevron" />} classNames={{ control: 'tabular-nums' }} /></nav>
          )}
        </div>
      )}
    </>
  )
}

/** Ô định danh hai dòng: tên và tài khoản. Có onOpen thì là đích chính của dòng: bấm cả dòng để mở. */
export function IdentityCell({ title, sub, onOpen, mono, pressed, label }) {
  const Tag = onOpen ? 'button' : 'span'
  return (
    <Tag {...(onOpen && { type: 'button', onClick: onOpen, 'aria-pressed': pressed, 'aria-label': label })} className={cx('group block max-w-full text-left', onOpen && 'card-link')}>
      <span className={cx('block truncate font-semibold text-ink', mono ? 'font-mono text-[14px]' : 'text-[15px]')} title={mono ? title : undefined}>{title}</span>
      {sub && <span className="block truncate text-[14px] text-muted">{sub}</span>}
    </Tag>
  )
}

/** Dòng hai tầng cho mobile: dòng 1 tên + trạng thái, dòng 2 thông tin phụ. Cả dòng là một nút mở chi tiết. */
/** selected (tùy chọn): dòng chọn được — hiện ô đánh dấu và aria-pressed thay cho mũi tên mở. */
export function MobileRow({ title, aside, meta, onOpen, selected }) {
  const selectable = selected !== undefined
  return (
    <button type="button" onClick={onOpen} aria-pressed={selectable ? selected : undefined} className={`flex w-full items-center gap-3 px-4 py-3 text-left active:bg-hover${selected ? ' bg-active' : ''}`}>
      {selectable && <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded border ${selected ? 'border-accent bg-accent text-on-accent' : 'border-control'}`}>{selected && <Icon name="check" className="size-3.5" />}</span>}
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 flex-col items-start gap-1">
          <span className="max-w-full truncate text-[15px] font-semibold">{title}</span>
          {aside && <span className="mobile-row-status min-w-0 max-w-full">{aside}</span>}
        </span>
        <span className="mt-0.5 block text-[14px] text-muted">{meta}</span>
      </span>
      {!selectable && <Icon name="chevron" className="size-4 text-muted" />}
    </button>
  )
}
