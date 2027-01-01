import type { TablePaginationBar } from '@memohai/ui'
import type { ComponentProps } from 'react'
import { getMessages, useMessages } from '@/infra/i18n'
import { NativePanel, settings } from '@/shared/settings/native-panel'

export function BillingAccessDenied({ back, pageKey }: { back: () => void; pageKey: string }) {
  const m = useMessages()
  return (
    <NativePanel
      name="billing/denied"
      pageTarget={pageKey}
      onBack={back}
      groups={[settings.group(undefined, settings.info(m.errors_http_forbidden()))]}
    />
  )
}

export function nativePagination(props: ComponentProps<typeof TablePaginationBar>) {
  const m = getMessages()
  const { disabled, pageSize, pageSizeOptions, onPageSizeChange } = props
  const cursor = props.mode === 'cursor'
  const hasPrevious = cursor ? props.hasPrevious : props.page > 1
  const hasNext = cursor ? props.hasNext : props.page * props.pageSize < props.total
  const description = cursor
    ? props.summary && m.billing_pagination_cursorSummary({ count: String(props.summary) })
    : props.total > 0 && m.billing_paginationSummary({
        start: String((props.page - 1) * props.pageSize + 1),
        end: String(Math.min(props.page * props.pageSize, props.total)),
        total: String(props.total),
      })
  return settings.group(typeof description === 'string' ? description : undefined,
    pageSizeOptions && onPageSizeChange && settings.choice('size', m.billing_pagination_rowsPerPageLabel(),
      String(pageSize), pageSizeOptions.map(size => ({
        value: String(size), label: m.billing_pagination_perPageOption({ size: String(size) }),
      })), size => onPageSizeChange(Number(size)), { disabled }),
    settings.action('previous', m.billing_pagination_prevPage(),
      cursor ? props.onPrevious : () => props.onPageChange(props.page - 1), { disabled: disabled || !hasPrevious }),
    settings.action('next', m.billing_pagination_nextPage(),
      cursor ? props.onNext : () => props.onPageChange(props.page + 1), { disabled: disabled || !hasNext }))
}
