import { Fragment, type ComponentProps, type ReactNode } from "react"
import { uiText } from "@/config/uiText"
import { PaginationControls } from "./PaginationControls"
import { LoadingState } from "./LoadingState"
import { EmptyState } from "./EmptyState"
import { MobileEntityCard, type MobileEntityConfig } from "./MobileEntityCard"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

type DataTableColumn<Row> = {
  id: string
  header: ReactNode
  cell: (row: Row) => ReactNode
  className?: string
  headerClassName?: string
}

type DataTableGroup = {
  key: string
  label: ReactNode
}

export function DataTableShell<Row>({
  rows,
  columns,
  getRowKey,
  emptyState,
  onRowClick,
  caption = uiText.common.table.caption,
  entityRows = true,
  renderRowActions,
  pagination,
  loading = false,
  mobile,
  groupBy,
}: {
  rows: Row[]
  columns: DataTableColumn<Row>[]
  getRowKey: (row: Row) => string
  emptyState?: ReactNode
  onRowClick?: (row: Row) => void
  caption?: string
  entityRows?: boolean
  renderRowActions?: (row: Row) => ReactNode
  pagination?: ComponentProps<typeof PaginationControls>
  loading?: boolean
  mobile?: MobileEntityConfig<Row>
  groupBy?: (row: Row) => DataTableGroup
}) {
  const tableColumns = renderRowActions
    ? [
        ...columns.filter((column) => column.id !== "actions"),
        {
          id: "actions",
          header: uiText.common.filters.actions,
          cell: renderRowActions,
          className: "w-24",
        },
      ]
    : columns
  if (loading) return <LoadingState />

  const groups = groupBy
    ? rows.reduce<Array<DataTableGroup & { rows: Row[] }>>((acc, row) => {
        const group = groupBy(row)
        const last = acc[acc.length - 1]
        if (last && last.key === group.key) last.rows.push(row)
        else acc.push({ key: group.key, label: group.label, rows: [row] })
        return acc
      }, [])
    : null

  const renderRow = (row: Row) => (
    <TableRow
      key={getRowKey(row)}
      className={[
        "border-[var(--app-divider)] hover:bg-[var(--app-background)]/55",
        entityRows ? "h-[var(--app-table-row-height)]" : "h-12",
        onRowClick ? "cursor-pointer" : "",
      ].join(" ")}
      onClick={() => onRowClick?.(row)}
      tabIndex={onRowClick ? 0 : undefined}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          onRowClick &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault()
          onRowClick(row)
        }
      }}
    >
      {tableColumns.map((column) => (
        <TableCell
          key={column.id}
          className={[
            "px-[var(--app-table-cell-padding)] py-3 text-sm text-[var(--app-heading)]",
            entityRows ? "leading-5 whitespace-nowrap" : "",
            column.className ?? "",
          ].join(" ")}
        >
          {column.cell(row)}
        </TableCell>
      ))}
    </TableRow>
  )

  const renderMobileCard = (row: Row) => (
    <MobileEntityCard
      key={getRowKey(row)}
      row={row}
      config={mobile as MobileEntityConfig<Row>}
      onClick={onRowClick ? () => onRowClick(row) : undefined}
      actions={renderRowActions?.(row) ?? tableColumns.find((column) => column.id === "actions")?.cell(row)}
    />
  )

  return (
    <div className="grid min-w-0 gap-3">
      <div className={mobile ? "hidden min-w-0 overflow-hidden rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)] shadow-[var(--app-shadow-card)] md:block" : "min-w-0 overflow-hidden rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)] shadow-[var(--app-shadow-card)]"}>
        {!rows.length ? (
          (emptyState ?? (
            <EmptyState
              title={uiText.common.table.noResults}
              description={uiText.common.table.noResultsDescription}
            />
          ))
        ) : (
          <Table className="min-w-max">
            <caption className="sr-only">{caption}</caption>
            <TableHeader className="bg-[var(--app-background)]/70">
              <TableRow className="hover:bg-transparent">
                {tableColumns.map((column) => (
                  <TableHead
                    key={column.id}
                    scope="col"
                    className={[
                      "h-[var(--app-table-header-height)] px-[var(--app-table-cell-padding)] text-xs font-bold text-[var(--app-primary-alt)]",
                      column.headerClassName ?? "",
                    ].join(" ")}
                  >
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>

            <TableBody>
              {groups
                ? groups.map((group) => (
                    <Fragment key={group.key}>
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={tableColumns.length}
                          className="bg-[var(--app-background)]/70 px-[var(--app-table-cell-padding)] py-2"
                        >
                          <GroupLabel label={group.label} />
                        </TableCell>
                      </TableRow>
                      {group.rows.map(renderRow)}
                    </Fragment>
                  ))
                : rows.map(renderRow)}
            </TableBody>
          </Table>
        )}
      </div>
      {mobile ? (
        <div className="grid min-w-0 gap-3 md:hidden">
          {!rows.length ? (emptyState ?? <EmptyState title={uiText.common.table.noResults} description={uiText.common.table.noResultsDescription} />) : groups ? groups.map((group) => (
            <Fragment key={group.key}>
              <GroupLabel label={group.label} className="pt-1" />
              {group.rows.map(renderMobileCard)}
            </Fragment>
          )) : rows.map(renderMobileCard)}
        </div>
      ) : null}
      {pagination ? <PaginationControls {...pagination} /> : null}
    </div>
  )
}

function GroupLabel({ label, className }: { label: ReactNode; className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className ?? ""}`}>
      <span className="shrink-0 text-xs font-bold text-[var(--app-heading)]">
        {label}
      </span>
      <span className="h-px min-w-0 flex-1 bg-[var(--app-divider)]" />
    </div>
  )
}

export type { DataTableColumn, MobileEntityConfig }
