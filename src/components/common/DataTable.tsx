import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../ui/table';

import { TableSkeleton } from './LoadingSkeleton';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';

export interface Column<T> {
  key: string;
  title?: string;
  header?: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string;
  className?: string;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string | number;
  loading?: boolean;
  error?: { title?: string; message?: string } | null;
  onRetry?: () => void;
  showSearchHeader?: boolean;
  searchPlaceholder?: string;
  searchFields?: (keyof T)[];
  initialPageSize?: number;
  pageSizeOptions?: number[];
  actions?: (item: T) => React.ReactNode;
  actionsHeaderTitle?: string;
  emptyText?: string;
  emptySubtext?: string;
  emptyAction?: React.ReactNode;
  emptyMessage?: string;
  /** Sayfa, sıralama ve toplam kayıt sayısı API tarafından yönetildiğinde kullanılır. */
  serverSide?: {
    totalCount: number;
    currentPage: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    sortColumn?: string | null;
    sortDirection?: 'asc' | 'desc';
    onSortChange?: (column: string | null, direction: 'asc' | 'desc') => void;
  };
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  keyExtractor,
  loading = false,
  error = null,
  onRetry,
  showSearchHeader = false,
  searchPlaceholder,
  searchFields,
  initialPageSize = 10,
  pageSizeOptions = [5, 10, 20, 50],
  actions,
  actionsHeaderTitle,
  emptyText,
  emptySubtext,
  emptyAction,
  emptyMessage,
  serverSide,
}: DataTableProps<T>) {
  const { l } = useLocalization();
  const resolvedSearchPlaceholder = searchPlaceholder || l('Search', 'Ara...');
  const resolvedActionsHeaderTitle = actionsHeaderTitle || l('Actions', 'İşlemler');

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // ── 0. Safe Data Normalization ──────────────────────────────────────────
  const normalizedData = useMemo<T[]>(() => {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object' && Array.isArray((data as any).items)) {
      return (data as any).items;
    }
    return [];
  }, [data]);

  // ── 1. Search Filtering ───────────────────────────────────────────────────
  const filteredData = useMemo(() => {
    if (serverSide) return normalizedData;
    if (!searchQuery.trim()) return normalizedData;

    const query = searchQuery.toLowerCase().trim();
    return normalizedData.filter((item) => {
      if (searchFields && searchFields.length > 0) {
        return searchFields.some((field) => {
          const val = item[field];
          return val !== null && val !== undefined && String(val).toLowerCase().includes(query);
        });
      }
      return Object.values(item).some(
        (val) => val !== null && val !== undefined && String(val).toLowerCase().includes(query)
      );
    });
  }, [normalizedData, searchQuery, searchFields, serverSide]);

  // ── 2. Sorting ────────────────────────────────────────────────────────────
  const sortedData = useMemo(() => {
    if (serverSide) return filteredData;
    if (!Array.isArray(filteredData)) return [];
    if (!sortColumn) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aVal = a[sortColumn];
      const bVal = b[sortColumn];

      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      let comp = 0;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        comp = aVal - bVal;
      } else {
        comp = String(aVal).localeCompare(String(bVal));
      }

      return sortDirection === 'asc' ? comp : -comp;
    });
  }, [filteredData, sortColumn, sortDirection, serverSide]);

  // ── 3. Pagination ─────────────────────────────────────────────────────────
  const effectivePageSize = serverSide?.pageSize ?? pageSize;
  const totalItems = serverSide?.totalCount ?? sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safeCurrentPage = Math.min(serverSide?.currentPage ?? currentPage, totalPages);

  const paginatedData = useMemo(() => {
    if (serverSide) return sortedData;
    const start = (safeCurrentPage - 1) * effectivePageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, safeCurrentPage, pageSize, effectivePageSize, serverSide]);

  const handleSort = (key: string, sortable?: boolean) => {
    if (!sortable) return;
    if (serverSide?.onSortChange) {
      const activeColumn = serverSide.sortColumn;
      const activeDirection = serverSide.sortDirection ?? 'asc';
      if (activeColumn !== key) return serverSide.onSortChange(key, 'asc');
      if (activeDirection === 'asc') return serverSide.onSortChange(key, 'desc');
      return serverSide.onSortChange(null, 'asc');
    }
    if (sortColumn === key) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortColumn(null);
        setSortDirection('asc');
      }
    } else {
      setSortColumn(key);
      setSortDirection('asc');
    }
  };

  const activeSortColumn = serverSide?.sortColumn ?? sortColumn;
  const activeSortDirection = serverSide?.sortDirection ?? sortDirection;
  const startRecordIndex = totalItems === 0 ? 0 : (safeCurrentPage - 1) * effectivePageSize + 1;
  const endRecordIndex = Math.min(safeCurrentPage * effectivePageSize, totalItems);

  return (
    <div className="space-y-4">
      {/* Optional Standalone Search & Filter Bar */}
      {showSearchHeader && (
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="relative flex-1 min-w-[220px] max-w-[400px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <Input
              type="text"
              placeholder={resolvedSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10 pr-9"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                type="button"
                aria-label={l('ClearSearch', 'Aramayı temizle')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table Area */}
      {loading ? (
        <TableSkeleton rows={pageSize > 5 ? 5 : pageSize} columns={columns.length + (actions ? 1 : 0)} />
      ) : error ? (
        <ErrorState title={error.title} message={error.message} onRetry={onRetry} />
      ) : normalizedData.length === 0 ? (
        <EmptyState
          title={emptyText || emptyMessage || l('NoDataFound', 'Henüz Kayıt Eklenmedi', 'Shared')}
          description={emptySubtext || l('NoDataDescription', 'Sistemde henüz kayıtlı veri bulunmuyor.', 'Shared')}
          action={emptyAction}
        />
      ) : filteredData.length === 0 ? (
        <EmptyState
          icon={Search}
          title={l('NoSearchResultsFound', 'Arama Sonucu Bulunamadı')}
          description={l(
            'NoSearchResultsDescription',
            '"{0}" aramasıyla eşleşen herhangi bir kayıt bulunamadı.',
            undefined,
            [searchQuery],
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchQuery('')}
              className="text-xs font-semibold cursor-pointer"
            >
              {l('ClearSearch', 'Aramayı Temizle')}
            </Button>
          }
        />
      ) : (
        <div className="w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
          <Table className="min-w-[650px]">
            <TableHeader>
              <TableRow>
                {columns.map((col) => {
                  const isSorted = activeSortColumn === col.key;
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left';
                  const justifyClass =
                    col.align === 'right'
                      ? 'justify-end'
                      : col.align === 'center'
                        ? 'justify-center'
                        : 'justify-start';

                  return (
                    <TableHead
                      key={col.key}
                      style={{ width: col.width }}
                      aria-sort={
                        col.sortable && isSorted
                          ? activeSortDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : col.sortable
                            ? 'none'
                            : undefined
                      }
                      className={`${alignClass} ${col.className || ''}`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          className={`flex w-full items-center gap-1.5 transition-colors hover:text-slate-900 ${justifyClass}`}
                          onClick={() => handleSort(col.key, true)}
                        >
                          <span>{col.title || col.header}</span>
                          <span className={isSorted ? 'opacity-100' : 'opacity-40'}>
                            {isSorted ? (
                              activeSortDirection === 'asc' ? (
                                <ArrowUp className="size-3.5 text-emerald-600" />
                              ) : (
                                <ArrowDown className="size-3.5 text-emerald-600" />
                              )
                            ) : (
                              <ArrowUpDown className="size-3.5 text-slate-400" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <div className={`flex items-center gap-1.5 ${justifyClass}`}>
                          <span>{col.title || col.header}</span>
                        </div>
                      )}
                    </TableHead>
                  );
                })}
                {actions && <TableHead className="text-right">{resolvedActionsHeaderTitle}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((item) => (
                <TableRow key={keyExtractor(item)}>
                  {columns.map((col) => {
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';

                    return (
                      <TableCell key={col.key} className={alignClass}>
                        {col.render ? col.render(item) : item[col.key]}
                      </TableCell>
                    );
                  })}
                  {actions && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {actions(item)}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination & Records Info Footer (Altta yer alan bilgi ve sayfalama) */}
      {!loading && !error && totalItems > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
          {/* Records Count Indicator & Page Size Selector */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs sm:text-sm text-slate-500 font-medium">
              <span>
                {l('ShowingResults', '{0}-{1} / toplam {2} kayıt', undefined, [startRecordIndex, endRecordIndex, totalItems])}
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium pl-2 border-l border-slate-200">
              <span>{l('RowsPerPage', 'Sayfa başına')}</span>
              <select
                value={effectivePageSize}
                onChange={(e) => {
                  const nextPageSize = Number(e.target.value);
                  if (serverSide) serverSide.onPageSizeChange(nextPageSize);
                  else {
                    setPageSize(nextPageSize);
                    setCurrentPage(1);
                  }
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <span>{l('Records', 'kayıt')}</span>
            </div>
          </div>

          {/* Pagination Navigation Buttons */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                disabled={safeCurrentPage === 1}
                onClick={() => serverSide ? serverSide.onPageChange(1) : setCurrentPage(1)}
                title={l('FirstPage', 'İlk Sayfa')}
                aria-label={l('FirstPage', 'İlk Sayfa')}
                className="h-8 w-8"
              >
                <ChevronsLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={safeCurrentPage === 1}
                onClick={() => serverSide ? serverSide.onPageChange(Math.max(1, safeCurrentPage - 1)) : setCurrentPage((p) => Math.max(1, p - 1))}
                title={l('PreviousPage', 'Önceki Sayfa')}
                aria-label={l('PreviousPage', 'Önceki Sayfa')}
                className="h-8 w-8"
              >
                <ChevronLeft className="size-4" />
              </Button>

              <span aria-live="polite" className="px-3 text-xs font-semibold text-slate-700">
                {safeCurrentPage} / {totalPages}
              </span>

              <Button
                variant="outline"
                size="icon"
                disabled={safeCurrentPage === totalPages}
                onClick={() => serverSide ? serverSide.onPageChange(Math.min(totalPages, safeCurrentPage + 1)) : setCurrentPage((p) => Math.min(totalPages, p + 1))}
                title={l('NextPage', 'Sonraki Sayfa')}
                aria-label={l('NextPage', 'Sonraki Sayfa')}
                className="h-8 w-8"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={safeCurrentPage === totalPages}
                onClick={() => serverSide ? serverSide.onPageChange(totalPages) : setCurrentPage(totalPages)}
                title={l('LastPage', 'Son Sayfa')}
                aria-label={l('LastPage', 'Son Sayfa')}
                className="h-8 w-8"
              >
                <ChevronsRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DataTable;
