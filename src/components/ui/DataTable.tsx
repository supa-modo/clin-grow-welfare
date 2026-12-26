import { useEffect, useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  FiFileText,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
} from "react-icons/fi";
import { HiArrowsUpDown } from "react-icons/hi2";
import MultiFilterDropdown, {
  type MultiFilterSection,
  type MultiFilterValue,
} from "./MultiFilterDropdown";
import { SearchBar } from "./SearchBar";
import Checkbox from "./Checkbox";
export type Column<T> = {
  id?: string;
  key?: string;
  header: string;
  accessor?: keyof T | string;
  render?: (row: T, index: number) => ReactNode;
  cell?: (row: T, index: number) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
  sortable?: boolean;
  sortType?: "string" | "number" | "date";
  sortValue?: (row: T) => unknown;
  /** Shown in the totals row at the foot of the table. */
  total?: ReactNode;
};

type DataTableProps<T> = {
  columns?: Column<T>[];
  rows?: T[];
  totalItems?: number;
  startIndex?: number;
  endIndex?: number;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  pageSize?: number;
  pageSizeOptions?: number[];
  /** For server pagination, update the page size and reset the page to 1 together. */
  onPageSizeChange?: (pageSize: number) => void;
  isAllSelected?: boolean;
  onToggleAll?: (checked: boolean) => void;
  isRowSelected?: (row: T) => boolean;
  onToggleRow?: (rowId: string, checked: boolean, row?: T) => void;
  isRowSelectable?: (row: T) => boolean;
  getRowKey?: (row: T) => string;
  getRowId?: (row: T) => string;
  getRowClassName?: (row: T) => string;
  selectedRowId?: string | null;
  onRowClick?: (row: T) => void;
  actions?: (row: T) => ReactNode;
  actionsLabel?: string;
  bulkActions?: ReactNode;
  selectedCount?: number;
  tableLoading?: boolean;
  /** Number of skeleton rows shown while `tableLoading` is true (default 5). */
  loadingSkeletonRows?: number;
  hasSearched?: boolean;
  showCheckboxes?: boolean;
  showAutoNumber?: boolean;
  search?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  filter?: boolean;
  filterValue?: MultiFilterValue;
  onFilterChange?: (next: MultiFilterValue) => void;
  filterSections?: MultiFilterSection[];
  filterButtonLabel?: string;
  filterTitle?: string;
  minHeightClassName?: string;
  containerClassName?: string;
  tableContainerClassName?: string;
  fillContainer?: boolean;
  /** When false, every row is shown and the page controls are hidden. Server pagination via `onPageChange` is unchanged. */
  clientPagination?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  /** Optional toolbar actions (buttons, links, etc.) shown beside search/filter. */
  actionsButtons?: ReactNode;
  /** Label for the first column of the totals row. */
  totalLabel?: string;
};

export type DataTableToolbarProps = Pick<
  DataTableProps<unknown>,
  | "bulkActions"
  | "selectedCount"
  | "search"
  | "searchValue"
  | "onSearchChange"
  | "searchPlaceholder"
  | "searchAriaLabel"
  | "filter"
  | "filterValue"
  | "onFilterChange"
  | "filterSections"
  | "filterButtonLabel"
  | "filterTitle"
  | "actionsButtons"
> & {
  showBulkActions?: boolean;
  className?: string;
};

function readAccessor<T>(row: T, accessor?: keyof T | string) {
  if (!accessor) return undefined;
  return (row as Record<string, unknown>)[String(accessor)];
}

function renderValue(value: unknown): ReactNode {
  if (value === null || value === undefined) return null;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  return String(value);
}

function resolveColumnId<T>(column: Column<T>, index: number) {
  return (
    column.id ??
    column.key ??
    (typeof column.accessor === "string" ? column.accessor : undefined) ??
    `${column.header}-${index}`
  );
}

function isActionColumn<T>(column: Column<T>, lastColumn: boolean) {
  return (
    lastColumn &&
    (!column.header.trim() ||
      [column.id, column.key, column.header].some(
        (value) => value && /^(actions?|options)$/i.test(value.trim()),
      ))
  );
}

function compareValues(
  left: unknown,
  right: unknown,
  sortType: "string" | "number" | "date",
) {
  const leftMissing = left === null || left === undefined || left === "";
  const rightMissing = right === null || right === undefined || right === "";
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;

  if (sortType === "number") {
    const leftNumber = Number(left);
    const rightNumber = Number(right);
    if (!Number.isFinite(leftNumber) && !Number.isFinite(rightNumber)) return 0;
    if (!Number.isFinite(leftNumber)) return 1;
    if (!Number.isFinite(rightNumber)) return -1;
    return leftNumber - rightNumber;
  }

  if (sortType === "date") {
    const leftTime = new Date(String(left)).getTime();
    const rightTime = new Date(String(right)).getTime();
    if (Number.isNaN(leftTime) && Number.isNaN(rightTime)) return 0;
    if (Number.isNaN(leftTime)) return 1;
    if (Number.isNaN(rightTime)) return -1;
    return leftTime - rightTime;
  }

  return String(left).localeCompare(String(right), "en-KE", {
    sensitivity: "base",
  });
}

export function DataTableToolbar({
  bulkActions,
  selectedCount,
  showBulkActions = true,
  search,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Start typing to search . . .",
  searchAriaLabel = "Search list",
  filter,
  filterValue,
  onFilterChange,
  filterSections = [],
  filterButtonLabel = "Filter",
  filterTitle = "Select Filters",
  className,
  actionsButtons,
}: DataTableToolbarProps) {
  const hasBulkActions =
    showBulkActions && Boolean(bulkActions || selectedCount);
  const showSearch = Boolean(search && onSearchChange);
  const showFilter = Boolean(
    filter && filterValue && onFilterChange && filterSections.length,
  );
  const showActionsButtons = actionsButtons != null && actionsButtons !== false;
  if (!hasBulkActions && !showSearch && !showFilter && !showActionsButtons)
    return null;

  return (
    <div className={clsx("border-b border-slate-200 px-3 py-2.5", className)}>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {hasBulkActions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-slate-600">
              {selectedCount ?? 0} selected
            </p>
            {bulkActions ? (
              <div className="flex flex-wrap gap-2">{bulkActions}</div>
            ) : null}
          </div>
        ) : null}

        {showSearch || showFilter || showActionsButtons ? (
          <div
            className={clsx(
              "flex w-full flex-col gap-2 md:flex-row md:items-center",
              hasBulkActions ? " md:justify-end" : "md:justify-start",
            )}
          >
            {showSearch ? (
              <SearchBar
                value={searchValue}
                onChange={onSearchChange!}
                placeholder={searchPlaceholder}
                aria-label={searchAriaLabel}
                wrapperClassName={clsx("w-full max-w-none", "md:max-w-md")}
              />
            ) : null}
            {showFilter ? (
              <MultiFilterDropdown
                value={filterValue!}
                onChange={onFilterChange!}
                sections={filterSections}
                buttonLabel={filterButtonLabel}
                title={filterTitle}
                className="shrink-0"
              />
            ) : null}
            {showActionsButtons ? (
              <div className="flex shrink-0 flex-wrap gap-2 md:ml-auto">
                {actionsButtons}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function DataTable<T>({
  columns = [],
  rows = [],
  totalItems,
  startIndex = 1,
  endIndex,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  pageSize,
  pageSizeOptions = [10, 20, 25, 50, 100, 200],
  onPageSizeChange,
  isAllSelected = false,
  onToggleAll,
  isRowSelected,
  onToggleRow,
  isRowSelectable = () => true,
  getRowKey,
  getRowId,
  getRowClassName,
  selectedRowId,
  onRowClick,
  actions,
  actionsLabel = "Actions",
  bulkActions,
  selectedCount,
  tableLoading = false,
  loadingSkeletonRows = 5,
  hasSearched = false,
  showCheckboxes,
  showAutoNumber = false,
  search,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  actionsButtons,
  filter,
  filterValue,
  onFilterChange,
  filterSections,
  filterButtonLabel,
  filterTitle,
  minHeightClassName = "min-h-0",
  containerClassName,
  tableContainerClassName,
  fillContainer = false,
  clientPagination = true,
  emptyTitle,
  emptyMessage,
  totalLabel = "Total",
}: DataTableProps<T>) {
  const [sortColumnId, setSortColumnId] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc" | null>(
    null,
  );

  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(50);
  const serverPagination = Boolean(onPageChange);
  const paginateLocally = clientPagination && !serverPagination;
  const effectivePageSize = pageSize ?? localPageSize;
  const effectiveTotalPages = serverPagination
    ? Math.max(1, totalPages)
    : paginateLocally
      ? Math.max(1, Math.ceil(rows.length / effectivePageSize))
      : 1;
  const effectivePage = serverPagination
    ? currentPage
    : paginateLocally
      ? Math.min(localPage, effectiveTotalPages)
      : 1;
  const changePage = (next: number) => {
    const bounded = Math.min(effectiveTotalPages, Math.max(1, next));
    if (serverPagination) onPageChange?.(bounded);
    else setLocalPage(bounded);
  };
  useEffect(() => {
    setLocalPage(1);
  }, [searchValue, filterValue, rows.length]);
  const effectiveStartIndex = serverPagination
    ? startIndex
    : rows.length
      ? paginateLocally
        ? (effectivePage - 1) * effectivePageSize + 1
        : 1
      : 0;
  const options = [...new Set([...pageSizeOptions, effectivePageSize])].sort(
    (a, b) => a - b,
  );

  const resolvedShowCheckboxes =
    showCheckboxes ?? Boolean(onToggleRow || onToggleAll);
  const resolvedTotalItems = totalItems ?? rows.length;
  const resolvedEndIndex = serverPagination
    ? (endIndex ?? (rows.length ? startIndex + rows.length - 1 : 0))
    : paginateLocally
      ? Math.min(effectivePage * effectivePageSize, rows.length)
      : rows.length;
  const colSpan =
    columns.length +
    (resolvedShowCheckboxes ? 1 : 0) +
    (showAutoNumber ? 1 : 0) +
    (actions ? 1 : 0);
  const showTotals =
    !tableLoading &&
    rows.length > 0 &&
    columns.some((column) => column.total !== undefined);

  const resolveRowId = (row: T) => {
    if (getRowId) return getRowId(row);
    if (getRowKey) return getRowKey(row);
    const id = (row as Record<string, unknown>).id;
    return typeof id === "string" || typeof id === "number"
      ? String(id)
      : JSON.stringify(row);
  };

  const sortedRows = useMemo(() => {
    if (!sortColumnId || !sortDirection) return rows;
    const sortColumn = columns.find(
      (column, index) => resolveColumnId(column, index) === sortColumnId,
    );
    if (!sortColumn) return rows;

    const sortType = sortColumn.sortType ?? "string";
    const multiplier = sortDirection === "asc" ? 1 : -1;
    return [...rows].sort((leftRow, rightRow) => {
      const left = sortColumn.sortValue
        ? sortColumn.sortValue(leftRow)
        : readAccessor(leftRow, sortColumn.accessor);
      const right = sortColumn.sortValue
        ? sortColumn.sortValue(rightRow)
        : readAccessor(rightRow, sortColumn.accessor);
      return compareValues(left, right, sortType) * multiplier;
    });
  }, [columns, rows, sortColumnId, sortDirection]);

  function toggleSort(columnId: string) {
    if (sortColumnId !== columnId) {
      setSortColumnId(columnId);
      setSortDirection("asc");
      return;
    }
    if (sortDirection === "asc") {
      setSortDirection("desc");
      return;
    }
    setSortColumnId(null);
    setSortDirection(null);
  }

  const visibleRows = paginateLocally
    ? sortedRows.slice(
        (effectivePage - 1) * effectivePageSize,
        effectivePage * effectivePageSize,
      )
    : sortedRows;
  const paginationButtonClassName =
    "inline-flex h-8 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-secondary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent";
  const commitPageInput = (input: HTMLInputElement) => {
    const next = Number(input.value);
    if (Number.isInteger(next) && next >= 1) changePage(next);
    input.value = String(
      Number.isInteger(next) && next >= 1
        ? Math.min(next, effectiveTotalPages)
        : effectivePage,
    );
  };

  return (
    <div
      className={clsx(
        "overflow-hidden rounded-2xl  border border-slate-200 bg-white",
        fillContainer && "flex h-full min-h-0 flex-col",
        containerClassName,
      )}
    >
      <DataTableToolbar
        bulkActions={bulkActions}
        selectedCount={selectedCount}
        showBulkActions={resolvedShowCheckboxes}
        search={search}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        searchPlaceholder={searchPlaceholder}
        searchAriaLabel={searchAriaLabel}
        filter={filter}
        filterValue={filterValue}
        onFilterChange={onFilterChange}
        filterSections={filterSections}
        filterButtonLabel={filterButtonLabel}
        filterTitle={filterTitle}
        actionsButtons={actionsButtons}
      />

      <div
        className={clsx(
          "overflow-x-auto p-0 scrollbar-thin",
          fillContainer && "min-h-0 flex-1 overflow-y-auto",
          minHeightClassName,
          tableContainerClassName,
        )}
      >
        <table className="w-full min-w-full border-collapse text-left text-[0.875rem] text-slate-700">
          <thead className="sticky top-0 z-[1] border-b border-slate-200 bg-slate-50 text-left text-[0.75rem] font-bold uppercase tracking-wide text-slate-600">
            <tr>
              {resolvedShowCheckboxes ? (
                <th
                  scope="col"
                  className="hidden w-10 px-3 py-2.5 text-left sm:table-cell"
                >
                  <Checkbox
                    checked={isAllSelected}
                    onChange={(checked) => onToggleAll?.(checked)}
                    size="sm"
                  />
                </th>
              ) : null}

              {showAutoNumber ? (
                <th
                  scope="col"
                  className={clsx(
                    "w-10 px-3 py-2.5 text-left",
                    !resolvedShowCheckboxes ? "rounded-tl-xl" : "",
                  )}
                >
                  <div className="flex items-center">#</div>
                </th>
              ) : null}

              {columns.map((column, index) => {
                const columnId = resolveColumnId(column, index);
                const isSorted =
                  sortColumnId === columnId && sortDirection !== null;
                const ariaSort = isSorted
                  ? sortDirection === "asc"
                    ? "ascending"
                    : "descending"
                  : "none";

                return (
                  <th
                    key={columnId}
                    scope="col"
                    aria-sort={column.sortable ? ariaSort : undefined}
                    className={clsx(
                      "px-3 py-2.5 text-left",
                      isActionColumn(
                        column,
                        index === columns.length - 1 && !actions,
                      ) &&
                        "sticky right-0 z-[2] whitespace-nowrap border-l border-slate-200 bg-slate-50",
                      column.headerClassName,
                    )}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(columnId)}
                        className="inline-flex items-center gap-1.5 text-left transition hover:text-secondary-700"
                      >
                        <span>{column.header}</span>
                        <HiArrowsUpDown
                          className={clsx(
                            "h-4 w-4",
                            isSorted && "text-primary-700",
                            isSorted && sortDirection === "asc" && "rotate-180",
                          )}
                        />
                      </button>
                    ) : (
                      <span className="block">
                        {column.header ||
                          (isActionColumn(
                            column,
                            index === columns.length - 1 && !actions,
                          )
                            ? "Actions"
                            : "")}
                      </span>
                    )}
                  </th>
                );
              })}

              {actions ? (
                <th
                  scope="col"
                  className="sticky right-0 z-[2] w-12 whitespace-nowrap border-l border-slate-200 bg-slate-50 px-3 py-2.5 text-right"
                >
                  {actionsLabel}
                </th>
              ) : null}
            </tr>
          </thead>

          <tbody>
            {tableLoading ? (
              Array.from({ length: Math.max(1, loadingSkeletonRows) }).map(
                (_, rowIndex) => (
                  <tr key={`skeleton-${rowIndex}`} className="animate-pulse">
                    {resolvedShowCheckboxes ? (
                      <td className="hidden px-3 py-4 sm:table-cell">
                        <div className="h-4 w-4 rounded bg-slate-200" />
                      </td>
                    ) : null}
                    {showAutoNumber ? (
                      <td className="px-3 py-4">
                        <div className="h-4 w-4 rounded bg-slate-200" />
                      </td>
                    ) : null}

                    {columns.map((column, columnIndex) => (
                      <td
                        key={`${resolveColumnId(column, columnIndex)}-skeleton-${rowIndex}`}
                        className={clsx(
                          "px-3 py-4",
                          column.cellClassName,
                          isActionColumn(
                            column,
                            columnIndex === columns.length - 1 && !actions,
                          ) && "sticky right-0 bg-white",
                        )}
                      >
                        <div className="h-4 rounded bg-slate-200" />
                      </td>
                    ))}
                    {actions ? (
                      <td className="sticky right-0 bg-white px-3 py-4">
                        <div className="ml-auto h-4 w-14 rounded bg-slate-200" />
                      </td>
                    ) : null}
                  </tr>
                ),
              )
            ) : sortedRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-3 py-12 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
                      <FiFileText className="h-6 w-6" aria-hidden />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-700">
                        {emptyTitle ??
                          (hasSearched
                            ? "No results found"
                            : "No records found in this view")}
                      </h3>
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {emptyMessage ??
                          (hasSearched
                            ? "Try adjusting your search terms or filter criteria."
                            : "Adjust your filters or refresh the page to see more records.")}
                      </p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              visibleRows.map((row, visibleIndex) => {
                const rowIndex = serverPagination
                  ? visibleIndex
                  : (effectivePage - 1) * effectivePageSize + visibleIndex;
                const rowId = resolveRowId(row);
                const selected =
                  isRowSelected?.(row) ??
                  (selectedRowId != null && selectedRowId === rowId);
                const selectable = isRowSelectable(row);

                return (
                  <tr
                    key={`row-${rowId}`}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={
                      onRowClick
                        ? (event) => {
                            if (
                              !(event.target as HTMLElement).closest(
                                'button, a, input, select, textarea, [role="button"]',
                              )
                            )
                              onRowClick(row);
                          }
                        : undefined
                    }
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (
                              event.target === event.currentTarget &&
                              (event.key === "Enter" || event.key === " ")
                            ) {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    className={clsx(
                      "group border-b border-slate-100 outline-none transition-colors last:border-b-0 hover:bg-[#EFF6FF] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
                      selected && "bg-blue-100 hover:bg-blue-100",
                      onRowClick && "cursor-pointer",
                      getRowClassName?.(row),
                    )}
                  >
                    {resolvedShowCheckboxes ? (
                      <td
                        className="hidden px-3 py-2 sm:table-cell"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Checkbox
                          checked={selected}
                          disabled={!selectable}
                          onChange={(checked) =>
                            onToggleRow?.(rowId, checked, row)
                          }
                          size="sm"
                        />
                      </td>
                    ) : null}

                    {showAutoNumber ? (
                      <td className="px-3 py-2 text-xs font-medium tabular-nums text-slate-500">
                        {effectiveStartIndex > 0
                          ? effectiveStartIndex + visibleIndex
                          : visibleIndex + 1}
                        .
                      </td>
                    ) : null}

                    {columns.map((column, columnIndex) => {
                      const columnId = resolveColumnId(column, columnIndex);
                      return (
                        <td
                          key={`cell-${columnId}-${rowId}`}
                          className={clsx(
                            "px-3 py-2 text-left align-middle",
                            isActionColumn(
                              column,
                              columnIndex === columns.length - 1 && !actions,
                            ) &&
                              "sticky right-0 whitespace-nowrap border-l border-slate-100 group-hover:bg-[#EFF6FF]",
                            isActionColumn(
                              column,
                              columnIndex === columns.length - 1 && !actions,
                            ) &&
                              (selected
                                ? "bg-blue-100 group-hover:bg-blue-100"
                                : "bg-white"),
                            column.cellClassName,
                          )}
                        >
                          {column.cell
                            ? column.cell(row, rowIndex)
                            : column.render
                              ? column.render(row, rowIndex)
                              : renderValue(readAccessor(row, column.accessor))}
                        </td>
                      );
                    })}

                    {actions ? (
                      <td
                        className={clsx(
                          "sticky right-0 whitespace-nowrap border-l border-slate-100 px-3 py-2 text-right text-slate-700 group-hover:bg-[#EFF6FF]",
                          selected
                            ? "bg-blue-100 group-hover:bg-blue-100"
                            : "bg-white",
                        )}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {actions(row)}
                      </td>
                    ) : null}
                  </tr>
                );
              })
            )}
          </tbody>
          {showTotals ? (
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                {resolvedShowCheckboxes ? (
                  <td className="hidden px-3 py-3 sm:table-cell" />
                ) : null}
                {showAutoNumber ? <td className="px-3 py-3" /> : null}
                {columns.map((column, index) => (
                  <td
                    key={`total-${resolveColumnId(column, index)}`}
                    className={clsx(
                      "whitespace-nowrap px-3 py-3",
                      column.cellClassName,
                    )}
                  >
                    {index === 0 ? totalLabel : column.total}
                  </td>
                ))}
                {actions ? <td className="px-3 py-3" /> : null}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-200 px-3 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-6">
        <span
          className="text-[0.8125rem] font-semibold tracking-tight text-gray-500 lg:text-[0.875rem]"
          role="status"
        >
          {resolvedTotalItems > 0
            ? `Showing ${effectiveStartIndex} to ${resolvedEndIndex} of ${resolvedTotalItems}`
            : "Showing 0 to 0 of 0"}
        </span>
        {serverPagination || paginateLocally ? (
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-[0.75rem] font-normal text-gray-600 lg:text-[0.875rem]">
            <label className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-[0.75rem] font-semibold lg:text-[0.875rem]">
                Rows per page
              </span>
              <span className="relative">
                <select
                  aria-label="Rows per page"
                  value={effectivePageSize}
                  disabled={
                    tableLoading || (serverPagination && !onPageSizeChange)
                  }
                  onChange={(event) => {
                    const size = Number(event.target.value);
                    if (onPageSizeChange) {
                      onPageSizeChange(size);
                      if (!serverPagination) setLocalPage(1);
                    } else {
                      setLocalPageSize(size);
                      changePage(1);
                    }
                  }}
                  className="h-6 min-w-[4.5rem] appearance-none rounded-lg border border-slate-300 bg-white pl-2.5 pr-8 text-[0.75rem] font-semibold outline-none transition focus:border-primary-600 disabled:opacity-50 lg:text-[0.875rem]"
                >
                  {options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <FiChevronDown
                  aria-hidden
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                />
              </span>
            </label>
            <nav
              aria-label="Table pagination"
              className="flex items-center gap-1 border-l border-slate-200 pl-4"
            >
              <button
                type="button"
                aria-label="First page"
                title="First page"
                onClick={() => changePage(1)}
                disabled={
                  tableLoading || effectivePage <= 1 || !resolvedTotalItems
                }
                className={paginationButtonClassName}
              >
                <FiChevronsLeft aria-hidden className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Previous page"
                title="Previous page"
                onClick={() => changePage(effectivePage - 1)}
                disabled={
                  tableLoading || effectivePage <= 1 || !resolvedTotalItems
                }
                className={paginationButtonClassName}
              >
                <FiChevronLeft aria-hidden className="h-4 w-4" />
              </button>
              <input
                key={effectivePage}
                type="text"
                inputMode="numeric"
                aria-label="Page number"
                defaultValue={effectivePage}
                disabled={
                  tableLoading ||
                  effectiveTotalPages <= 1 ||
                  !resolvedTotalItems
                }
                onBlur={(event) => commitPageInput(event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") {
                    event.currentTarget.value = String(effectivePage);
                    event.currentTarget.blur();
                  }
                }}
                className="mx-1 h-6 w-12 rounded-lg border border-slate-300 bg-white px-2 text-center text-[0.75rem] font-semibold tabular-nums outline-none transition focus:border-primary-600 disabled:opacity-100 lg:text-[0.875rem]"
              />
              <span className="mr-1 whitespace-nowrap font-semibold tabular-nums">
                of {effectiveTotalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                title="Next page"
                onClick={() => changePage(effectivePage + 1)}
                disabled={
                  tableLoading ||
                  effectivePage >= effectiveTotalPages ||
                  !resolvedTotalItems
                }
                className={paginationButtonClassName}
              >
                <FiChevronRight aria-hidden className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Last page"
                title="Last page"
                onClick={() => changePage(effectiveTotalPages)}
                disabled={
                  tableLoading ||
                  effectivePage >= effectiveTotalPages ||
                  !resolvedTotalItems
                }
                className={paginationButtonClassName}
              >
                <FiChevronsRight aria-hidden className="h-4 w-4" />
              </button>
            </nav>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default DataTable;
