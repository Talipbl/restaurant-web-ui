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
  Loader2,
  PackageX,
  X,
} from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface Column<T> {
  key: string;
  title: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string | number;
  loading?: boolean;
  searchPlaceholder?: string;
  searchFields?: (keyof T)[];
  initialPageSize?: number;
  pageSizeOptions?: number[];
  actions?: (item: T) => React.ReactNode;
  actionsHeaderTitle?: string;
  emptyText?: string;
  emptySubtext?: string;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  keyExtractor,
  loading = false,
  searchPlaceholder = 'Ara...',
  searchFields,
  initialPageSize = 10,
  pageSizeOptions = [5, 10, 20, 50],
  actions,
  actionsHeaderTitle = 'İşlemler',
  emptyText,
  emptySubtext,
}: DataTableProps<T>) {
  const { l } = useLocalization();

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
    if (!searchQuery.trim()) return normalizedData;

    const query = searchQuery.toLowerCase().trim();
    return normalizedData.filter((item) => {
      if (searchFields && searchFields.length > 0) {
        return searchFields.some((field) => {
          const val = item[field];
          return val !== null && val !== undefined && String(val).toLowerCase().includes(query);
        });
      }
      // Fallback: search all primitive properties
      return Object.values(item).some(
        (val) => val !== null && val !== undefined && String(val).toLowerCase().includes(query)
      );
    });
  }, [normalizedData, searchQuery, searchFields]);

  // ── 2. Sorting ────────────────────────────────────────────────────────────
  const sortedData = useMemo(() => {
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
  }, [filteredData, sortColumn, sortDirection]);

  // ── 3. Pagination ─────────────────────────────────────────────────────────
  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, safeCurrentPage, pageSize]);

  const handleSort = (key: string, sortable?: boolean) => {
    if (!sortable) return;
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

  const startRecordIndex = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endRecordIndex = Math.min(safeCurrentPage * pageSize, totalItems);

  return (
    <div>
      {/* Search & Filter Bar */}
      <div className="action-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '220px', maxWidth: '400px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
          <input
            type="text"
            className="form-input"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: '100%', paddingLeft: '2.5rem', paddingRight: searchQuery ? '2.5rem' : '0.85rem' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'hsl(240 5% 45%)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Records Count Indicator */}
        <div style={{ fontSize: '0.85rem', color: 'hsl(240 5% 45%)' }}>
          {totalItems > 0 ? (
            <span>
              Toplam <strong>{totalItems}</strong> kayıttan <strong>{startRecordIndex}-{endRecordIndex}</strong> arası gösteriliyor
            </span>
          ) : (
            <span>Kayıt bulunamadı</span>
          )}
        </div>
      </div>

      {/* Table Area */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'hsl(240 5% 45%)', background: 'hsl(240 5% 98%)', borderRadius: '12px' }}>
          <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
          <div>Veriler yükleniyor...</div>
        </div>
      ) : paginatedData.length === 0 ? (
        <div className="card empty-state">
          <PackageX size={48} className="empty-state-icon" />
          <h3>{emptyText || l('NoDataFound', 'Kayıt Bulunamadı', 'Shared')}</h3>
          <p>{emptySubtext || l('NoDataDescription', 'Arama kriterlerinize uygun sonuç bulunamadı.', 'Shared')}</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => {
                  const isSorted = sortColumn === col.key;
                  return (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key, col.sortable)}
                      style={{
                        cursor: col.sortable ? 'pointer' : 'default',
                        textAlign: col.align || 'left',
                        width: col.width,
                        userSelect: 'none',
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span>{col.title}</span>
                        {col.sortable && (
                          <span style={{ opacity: isSorted ? 1 : 0.4 }}>
                            {isSorted ? (
                              sortDirection === 'asc' ? <ArrowUp size={14} color="#10b981" /> : <ArrowDown size={14} color="#10b981" />
                            ) : (
                              <ArrowUpDown size={14} />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
                {actions && <th style={{ textAlign: 'right' }}>{actionsHeaderTitle}</th>}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((item) => (
                <tr key={keyExtractor(item)}>
                  {columns.map((col) => (
                    <td key={col.key} style={{ textAlign: col.align || 'left' }}>
                      {col.render ? col.render(item) : item[col.key]}
                    </td>
                  ))}
                  {actions && (
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        {actions(item)}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '1.25rem',
            paddingTop: '1rem',
            borderTop: '1px solid #e2e8f0',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          {/* Page Size Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
            <span>Sayfa başına</span>
            <select
              className="form-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              style={{ width: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <span>kayıt</span>
          </div>

          {/* Navigation Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              className="btn btn-secondary btn-icon"
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage(1)}
              title="İlk Sayfa"
              style={{ width: '34px', height: '34px' }}
            >
              <ChevronsLeft size={16} />
            </button>
            <button
              className="btn btn-secondary btn-icon"
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              title="Önceki Sayfa"
              style={{ width: '34px', height: '34px' }}
            >
              <ChevronLeft size={16} />
            </button>

            <span style={{ padding: '0 0.5rem', fontSize: '0.875rem', fontWeight: 600 }}>
              {safeCurrentPage} / {totalPages}
            </span>

            <button
              className="btn btn-secondary btn-icon"
              disabled={safeCurrentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              title="Sonraki Sayfa"
              style={{ width: '34px', height: '34px' }}
            >
              <ChevronRight size={16} />
            </button>
            <button
              className="btn btn-secondary btn-icon"
              disabled={safeCurrentPage === totalPages}
              onClick={() => setCurrentPage(totalPages)}
              title="Son Sayfa"
              style={{ width: '34px', height: '34px' }}
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
