import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  LayoutGrid,
  List,
  Plus,
  Edit,
  Trash2,
  Search,
  UtensilsCrossed,
  Receipt,
  Clock,
  Store,
  Info,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  ShoppingBag,
  Layers
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import Drawer from '../../components/common/Drawer';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import {
  tableService,
  orderService,
  OrderStatus,
  ServiceType,
  SalesChannel,
  type TableDto,
  type OrderDto,
} from '../../api/services';

type TableFilterTab = 'all' | 'empty' | 'occupied';
type ViewMode = 'grid' | 'list';

export const TableManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { isBranchSelected, currentOu } = useRestaurant();
  const navigate = useNavigate();

  // State
  const [tables, setTables] = useState<TableDto[]>([]);
  const [openOrders, setOpenOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TableFilterTab>('all');
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Drawer / Form State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableDto | null>(null);
  const [tableNumberInput, setTableNumberInput] = useState('');
  const [zoneInput, setZoneInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete Confirm State
  const [deleteConfirmTable, setDeleteConfirmTable] = useState<TableDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Action Loading State (e.g. creating quick DineIn order)
  const [actionTableId, setActionTableId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Fetch Tables & Live Open Orders
  const fetchData = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const isOccupiedParam =
        activeTab === 'occupied' ? true : activeTab === 'empty' ? false : undefined;

      const [tablesRes, ordersRes] = await Promise.all([
        tableService.getList({
          filter: searchQuery.trim() || undefined,
          isOccupied: isOccupiedParam,
        }).catch(() => []),
        orderService.getList({ status: OrderStatus.Open }).catch(() => ({ items: [], totalCount: 0 })),
      ]);

      const fetchedTables = Array.isArray(tablesRes) ? tablesRes : [];
      const fetchedOrders = (ordersRes && Array.isArray(ordersRes.items)) ? ordersRes.items : [];

      setOpenOrders(fetchedOrders);

      // Merge open order info into tables if matching by tableId
      const enrichedTables = fetchedTables.map((tbl) => {
        const matchingOrder = fetchedOrders.find((o) => o.tableId === tbl.id);
        return {
          ...tbl,
          isOccupied: Boolean(tbl.isOccupied || matchingOrder),
          activeOrderId: matchingOrder?.id || tbl.activeOrderId,
          activeOrderTotalAmount: typeof matchingOrder?.totalAmount === 'number'
            ? matchingOrder.totalAmount
            : tbl.activeOrderTotalAmount,
        };
      });

      setTables(enrichedTables);
    } catch (err: any) {
      console.warn('Masalar yüklenirken hata oluştu:', err);
      setTables([]);
    } finally {
      setLoading(false);
    }
  }, [isBranchSelected, activeTab, searchQuery]);

  useEffect(() => {
    if (isBranchSelected) {
      fetchData();
    }
  }, [fetchData, isBranchSelected]);

  // Temporary notification toast timer
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Quick stats computed from current tables
  const totalCount = tables.length;
  const occupiedCount = tables.filter((t) => t.isOccupied).length;
  const emptyCount = totalCount - occupiedCount;

  // Distinct zones extracted from current branch tables
  const distinctZones = useMemo(() => {
    const set = new Set<string>();
    tables.forEach((t) => {
      if (t.zone && t.zone.trim()) {
        set.add(t.zone.trim());
      }
    });
    return Array.from(set).sort();
  }, [tables]);

  // Filtered tables for client display
  const displayedTables = useMemo(() => {
    return tables.filter((t) => {
      const matchTab =
        activeTab === 'all'
          ? true
          : activeTab === 'occupied'
            ? t.isOccupied
            : !t.isOccupied;

      const matchZone =
        selectedZoneFilter === 'all'
          ? true
          : selectedZoneFilter === 'unassigned'
            ? !t.zone
            : t.zone === selectedZoneFilter;

      const numStr = (t.number || t.tableNumber || '').toLowerCase();
      const zoneStr = (t.zone || '').toLowerCase();
      const q = searchQuery.trim().toLowerCase();
      const matchSearch = !q || numStr.includes(q) || zoneStr.includes(q);

      return matchTab && matchZone && matchSearch;
    });
  }, [tables, activeTab, selectedZoneFilter, searchQuery]);

  // Drawer Actions
  const handleOpenAddDrawer = () => {
    setEditingTable(null);
    setTableNumberInput(`Masa ${tables.length + 1}`);
    setZoneInput('');
    setFormError(null);
    setIsDrawerOpen(true);
  };

  const handleOpenEditDrawer = (table: TableDto) => {
    setEditingTable(table);
    setTableNumberInput(table.number || table.tableNumber || '');
    setZoneInput(table.zone || '');
    setFormError(null);
    setIsDrawerOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNumber = tableNumberInput.trim();
    const cleanZone = zoneInput.trim() || undefined;
    if (!cleanNumber) {
      setFormError(l('TableNumberRequired', 'Lütfen masa numarasını girin.'));
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editingTable) {
        await tableService.update(editingTable.id, { number: cleanNumber, zone: cleanZone });
        setNotification({
          type: 'success',
          message: l('TableUpdatedSuccess', 'Masa başarıyla güncellendi.'),
        });
      } else {
        await tableService.create({ number: cleanNumber, zone: cleanZone });
        setNotification({
          type: 'success',
          message: l('TableCreatedSuccess', 'Masa başarıyla eklendi.'),
        });
      }
      setIsDrawerOpen(false);
      await fetchData();
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        l('OperationFailed', 'İşlem başarısız oldu.');
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Action
  const handleDeleteClick = (table: TableDto) => {
    if (table.isOccupied) {
      setNotification({
        type: 'error',
        message: l('TablesActiveOrdersOccupie', 'Dolu olan veya açık adisyonu bulunan masalar silinemez.'),
      });
      return;
    }
    setDeleteConfirmTable(table);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmTable) return;
    setIsDeleting(true);
    try {
      await tableService.delete(deleteConfirmTable.id);
      setNotification({
        type: 'success',
        message: l('TableDeletedSuccess', 'Masa başarıyla silindi.'),
      });
      setDeleteConfirmTable(null);
      await fetchData();
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        l('DeleteFailed', 'Masa silinemedi.');
      setNotification({ type: 'error', message: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  // Card Action: Tap to Open / Resume Order
  const handleTableCardAction = async (table: TableDto) => {
    setActionTableId(table.id);
    try {
      if (table.isOccupied) {
        // Continue existing order
        const matchingOrder = openOrders.find((o) => o.tableId === table.id);
        const orderId = matchingOrder?.id || table.activeOrderId;
        if (orderId) {
          navigate({ to: '/pos', search: { orderId, tableId: table.id } as any });
        } else {
          navigate({ to: '/pos', search: { tableId: table.id } as any });
        }
      } else {
        // Open new DineIn order for empty table
        const createdOrder = await orderService.create({
          serviceType: ServiceType.Table,
          tableId: table.id,
          salesChannel: SalesChannel.InStore,
        });
        navigate({ to: '/pos', search: { orderId: createdOrder.id, tableId: table.id } as any });
      }
    } catch (err: any) {
      console.warn('POS sipariş geçiş hatası:', err);
      // Fallback navigation with tableId
      navigate({ to: '/pos', search: { tableId: table.id } as any });
    } finally {
      setActionTableId(null);
    }
  };

  // DataTable columns for Management List View
  const listColumns: Column<TableDto>[] = [
    {
      key: 'number',
      title: l('TableNumber', 'Masa No / Adı'),
      sortable: true,
      render: (t) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '0.9rem',
              backgroundColor: t.isOccupied ? '#fef3c7' : '#d1fae5',
              color: t.isOccupied ? '#b45309' : '#047857',
              border: `1px solid ${t.isOccupied ? '#fde68a' : '#a7f3d0'}`,
            }}
          >
            {t.number || t.tableNumber || '?'}
          </div>
          <div>
            <div style={{ fontWeight: 600, color: '#1e293b' }}>
              {t.number || t.tableNumber}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
              ID: {t.id.slice(0, 8)}...
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'zone',
      title: l('TableZone', 'Bölge / Alan'),
      sortable: true,
      render: (t) =>
        t.zone ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.25rem 0.6rem',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 600,
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: '1px solid #e2e8f0',
            }}
          >
            <Layers size={12} style={{ color: '#64748b' }} />
            {t.zone}
          </span>
        ) : (
          <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
            {l('UnassignedZone', 'Genel / Atanmamış')}
          </span>
        ),
    },
    {
      key: 'isOccupied',
      title: l('Status', 'Durum'),
      sortable: true,
      render: (t) =>
        t.isOccupied ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.3rem 0.65rem',
              borderRadius: '9999px',
              fontSize: '0.75rem',
              fontWeight: 600,
              backgroundColor: '#fef2f2',
              color: '#b91c1c',
              border: '1px solid #fecaca',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#ef4444',
                display: 'inline-block',
              }}
            />
            {l('OccupiedTable', 'Dolu')}
          </span>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.3rem 0.65rem',
              borderRadius: '9999px',
              fontSize: '0.75rem',
              fontWeight: 600,
              backgroundColor: '#ecfdf5',
              color: '#047857',
              border: '1px solid #a7f3d0',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#10b981',
                display: 'inline-block',
              }}
            />
            {l('EmptyTable', 'Boş')}
          </span>
        ),
    },
    {
      key: 'activeOrderTotalAmount',
      title: l('ActiveOrderBadge', 'Açık Sipariş / Tutar'),
      render: (t) => {
        if (!t.isOccupied) return <span style={{ color: '#94a3b8' }}>-</span>;
        const matchingOrder = openOrders.find((o) => o.tableId === t.id);
        const amount = typeof t.activeOrderTotalAmount === 'number'
          ? t.activeOrderTotalAmount
          : matchingOrder?.totalAmount;
        return (
          <div>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>
              {typeof amount === 'number' ? `${amount.toFixed(2)} ₺` : l('Open', 'Açık')}
            </span>
            {matchingOrder?.orderNumber && (
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {matchingOrder.orderNumber}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'creationTime',
      title: l('CreationDate', 'Kayıt Tarihi'),
      sortable: true,
      render: (t) => (
        <span style={{ fontSize: '0.825rem', color: '#64748b' }}>
          {t.creationTime ? new Date(t.creationTime).toLocaleDateString('tr-TR') : '-'}
        </span>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('Tables', 'Masa Düzeni & Salon')} />;
  }

  return (
    <div className="operational-page-container">
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            backgroundColor: notification.type === 'success' ? '#065f46' : '#991b1b',
            color: '#ffffff',
            fontSize: '0.875rem',
            fontWeight: 500,
            animation: 'fadeIn 0.2s ease-out',
          }}
        >
          {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: '#ecfdf5',
                border: '1px solid #a7f3d0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#059669',
              }}
            >
              <UtensilsCrossed size={22} />
            </div>
            <div>
              <h1
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                }}
              >
                <span>{l('Tables', 'Masa Düzeni & Salon')}</span>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '6px',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Store size={12} />
                  {currentOu?.displayName || l('Branch', 'Aktif Şube')}
                </span>
              </h1>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#64748b' }}>
                {l('BranchTablesSubtitle', 'Şube masaları, anlık doluluk durumu ve hızlı POS sipariş geçişi')}
              </p>
            </div>
          </div>
        </div>

        {/* Top Header Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchData}
            title={l('Refresh', 'Yenile')}
            style={{ minHeight: '44px', padding: '0 0.85rem' }}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>

          {isGranted('Order.Tables.Create') && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenAddDrawer}
              style={{
                minHeight: '44px',
                padding: '0 1.25rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Plus size={18} />
              <span>{l('AddTable', 'Masa Ekle')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Scope / API Notice Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.75rem 1rem',
          borderRadius: '10px',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          marginBottom: '1.25rem',
          fontSize: '0.825rem',
          color: '#475569',
        }}
      >
        <Info size={18} style={{ color: '#0284c7', flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <strong style={{ color: '#0f172a' }}>{l('FloorPlanNotice', 'Operasyonel Grid Modu')}: </strong>
          {l(
            'FloorPlanNoticeDesc',
            'Bu ekran aktif şube bağlamındaki masaların operasyonel durumunu listeler. Sürükle-bırak salon yerleşim planı mevcut API sözleşmesi kapsamı dışındadır.'
          )}
        </div>
      </div>

      {/* Filter Bar & Controls */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          padding: '1rem',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          marginBottom: '1.25rem',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
        }}
      >
        {/* Filter Pills (All / Empty / Occupied) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            style={{
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '8px',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: activeTab === 'all' ? '1px solid #0f172a' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'all' ? '#0f172a' : '#ffffff',
              color: activeTab === 'all' ? '#ffffff' : '#475569',
              transition: 'all 0.15s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <span>{l('AllTables', 'Tümü')}</span>
            <span
              style={{
                fontSize: '0.75rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: activeTab === 'all' ? 'rgba(255, 255, 255, 0.2)' : '#f1f5f9',
                color: activeTab === 'all' ? '#ffffff' : '#64748b',
              }}
            >
              {totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('empty')}
            style={{
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '8px',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: activeTab === 'empty' ? '1px solid #059669' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'empty' ? '#ecfdf5' : '#ffffff',
              color: activeTab === 'empty' ? '#047857' : '#475569',
              transition: 'all 0.15s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#10b981',
                display: 'inline-block',
              }}
            />
            <span>{l('EmptyTables', 'Boş Masalar')}</span>
            <span
              style={{
                fontSize: '0.75rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: activeTab === 'empty' ? '#d1fae5' : '#f1f5f9',
                color: activeTab === 'empty' ? '#047857' : '#64748b',
              }}
            >
              {emptyCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('occupied')}
            style={{
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '8px',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: activeTab === 'occupied' ? '1px solid #dc2626' : '1px solid #e2e8f0',
              backgroundColor: activeTab === 'occupied' ? '#fef2f2' : '#ffffff',
              color: activeTab === 'occupied' ? '#b91c1c' : '#475569',
              transition: 'all 0.15s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#ef4444',
                display: 'inline-block',
              }}
            />
            <span>{l('OccupiedTables', 'Dolu Masalar')}</span>
            <span
              style={{
                fontSize: '0.75rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                backgroundColor: activeTab === 'occupied' ? '#fecaca' : '#f1f5f9',
                color: activeTab === 'occupied' ? '#b91c1c' : '#64748b',
              }}
            >
              {occupiedCount}
            </span>
          </button>

          {/* Zone Filter (when zones exist) */}
          {distinctZones.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginLeft: '0.25rem' }}>
              <select
                className="form-input"
                aria-label={l('FilterByZone', 'Bölgeye Göre Filtrele')}
                value={selectedZoneFilter}
                onChange={(e) => setSelectedZoneFilter(e.target.value)}
                style={{
                  minHeight: '44px',
                  padding: '0 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: selectedZoneFilter !== 'all' ? '#0369a1' : '#475569',
                  borderColor: selectedZoneFilter !== 'all' ? '#0284c7' : '#e2e8f0',
                  backgroundColor: selectedZoneFilter !== 'all' ? '#f0f9ff' : '#ffffff',
                  cursor: 'pointer',
                }}
              >
                <option value="all">{l('AllZones', 'Tüm Bölgeler')}</option>
                {distinctZones.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
                <option value="unassigned">{l('UnassignedZone', 'Atanmamış')}</option>
              </select>
            </div>
          )}
        </div>

        {/* Search & View Mode Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 300px', justifyContent: 'flex-end' }}>
          <div style={{ position: 'relative', flex: '1', maxWidth: '320px' }}>
            <Search
              size={18}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              className="form-input"
              placeholder={l('Search', 'Masa no ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                minHeight: '44px',
                paddingLeft: '38px',
                borderRadius: '8px',
                fontSize: '0.875rem',
                width: '100%',
              }}
            />
          </div>

          {/* View Mode Toggle Button Group */}
          <div
            style={{
              display: 'flex',
              backgroundColor: '#f1f5f9',
              borderRadius: '8px',
              padding: '3px',
              border: '1px solid #e2e8f0',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={l('TableViewGrid', 'Operasyonel Grid')}
              style={{
                minHeight: '38px',
                minWidth: '38px',
                padding: '0 0.65rem',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'grid' ? '#ffffff' : 'transparent',
                color: viewMode === 'grid' ? '#0f172a' : '#64748b',
                boxShadow: viewMode === 'grid' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              <LayoutGrid size={16} />
              <span className="hidden sm:inline">{l('TableViewGrid', 'Grid')}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('list')}
              title={l('TableViewList', 'Yönetim Listesi')}
              style={{
                minHeight: '38px',
                minWidth: '38px',
                padding: '0 0.65rem',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'list' ? '#ffffff' : 'transparent',
                color: viewMode === 'list' ? '#0f172a' : '#64748b',
                boxShadow: viewMode === 'list' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              <List size={16} />
              <span className="hidden sm:inline">{l('TableViewList', 'Liste')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Grid vs List */}
      {viewMode === 'grid' ? (
        <div>
          {loading && tables.length === 0 ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '4rem 1rem',
                color: '#64748b',
                gap: '0.75rem',
              }}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  border: '3px solid #e2e8f0',
                  borderTopColor: '#059669',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
              <span>{l('Loading', 'Masalar yükleniyor...')}</span>
            </div>
          ) : displayedTables.length === 0 ? (
            <div
              style={{
                padding: '4rem 2rem',
                textAlign: 'center',
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1',
              }}
            >
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem auto',
                  color: '#94a3b8',
                }}
              >
                <UtensilsCrossed size={26} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>
                {searchQuery
                  ? l('NoDataFound', 'Aradığınız kriterde masa bulunamadı.')
                  : l('NoTablesInBranch', 'Bu şubede henüz masa tanımlanmamış.')}
              </h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', maxWidth: '400px', margin: '0 auto 1.5rem auto' }}>
                {searchQuery
                  ? l('NoDataDescription', 'Filtreleri sıfırlayarak veya arama terimini değiştirerek tekrar deneyebilirsiniz.')
                  : l('CreateFirstTablePrompt', 'Yeni masa ekleyerek restoran salonunuzun sipariş yönetimini başlatabilirsiniz.')}
              </p>
              {isGranted('Order.Tables.Create') && !searchQuery && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenAddDrawer}
                  style={{ minHeight: '44px', padding: '0 1.5rem' }}
                >
                  <Plus size={18} />
                  <span>{l('AddTable', 'İlk Masayı Ekle')}</span>
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {displayedTables.map((table) => {
                const isOccupied = table.isOccupied;
                const matchingOrder = openOrders.find((o) => o.tableId === table.id);
                const orderAmount = typeof table.activeOrderTotalAmount === 'number'
                  ? table.activeOrderTotalAmount
                  : matchingOrder?.totalAmount;
                const orderNumber = matchingOrder?.orderNumber;
                const isCurrentAction = actionTableId === table.id;

                return (
                  <div
                    key={table.id}
                    className="table-operational-card"
                    style={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      backgroundColor: '#ffffff',
                      borderRadius: '16px',
                      border: isOccupied ? '1.5px solid #fca5a5' : '1.5px solid #a7f3d0',
                      boxShadow: isOccupied
                        ? '0 4px 12px -2px rgba(239, 68, 68, 0.08), 0 2px 6px -2px rgba(239, 68, 68, 0.04)'
                        : '0 4px 12px -2px rgba(16, 185, 129, 0.08), 0 2px 6px -2px rgba(16, 185, 129, 0.04)',
                      padding: '1.25rem',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Card Top: Number & Quick Edit/Delete */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        marginBottom: '1rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.05rem',
                            fontWeight: 800,
                            backgroundColor: isOccupied ? '#fee2e2' : '#d1fae5',
                            color: isOccupied ? '#b91c1c' : '#047857',
                            border: isOccupied ? '1px solid #fca5a5' : '1px solid #6ee7b7',
                          }}
                        >
                          {table.number || table.tableNumber || '?'}
                        </div>
                        <div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                            {table.number || table.tableNumber}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                color: isOccupied ? '#dc2626' : '#059669',
                              }}
                            >
                              <span
                                style={{
                                  width: '7px',
                                  height: '7px',
                                  borderRadius: '50%',
                                  backgroundColor: isOccupied ? '#ef4444' : '#10b981',
                                }}
                              />
                              {isOccupied ? l('OccupiedTable', 'Dolu') : l('EmptyTable', 'Boş')}
                            </span>
                            {table.zone && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '6px',
                                  backgroundColor: '#f1f5f9',
                                  color: '#475569',
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                <Layers size={11} style={{ color: '#64748b' }} />
                                {table.zone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Management Edit / Delete Icons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        {isGranted('Order.Tables.Update') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditDrawer(table);
                            }}
                            className="btn btn-secondary btn-icon"
                            style={{ width: '34px', height: '34px', padding: 0, borderRadius: '8px' }}
                            title={l('Edit', 'Düzenle')}
                          >
                            <Edit size={14} color="#64748b" />
                          </button>
                        )}

                        {isGranted('Order.Tables.Delete') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClick(table);
                            }}
                            className="btn btn-danger btn-icon"
                            style={{ width: '34px', height: '34px', padding: 0, borderRadius: '8px' }}
                            title={l('Delete', 'Sil')}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Card Body: Active Order Info (if occupied) or Ready state (if empty) */}
                    <div
                      style={{
                        flex: 1,
                        padding: '0.85rem',
                        borderRadius: '10px',
                        backgroundColor: isOccupied ? '#fff1f2' : '#f0fdf4',
                        border: isOccupied ? '1px solid #ffe4e6' : '1px solid #dcfce7',
                        marginBottom: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      {isOccupied ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9f1239' }}>
                              {l('ActiveOrderBadge', 'Açık Sipariş')}:
                            </span>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#881337' }}>
                              {orderNumber || l('ActiveOrders', 'Açık')}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.75rem', color: '#9f1239' }}>
                              {l('Total', 'Toplam Tutar')}:
                            </span>
                            <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#be123c' }}>
                              {typeof orderAmount === 'number' ? `${orderAmount.toFixed(2)} ₺` : '-'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            color: '#15803d',
                            fontSize: '0.85rem',
                            fontWeight: 500,
                          }}
                        >
                          <CheckCircle2 size={16} />
                          <span>{l('ReadyForGuest', 'Yeni sipariş almaya hazır')}</span>
                        </div>
                      )}
                    </div>

                    {/* Single-Tap Action Button (min 44px touch target) */}
                    <button
                      type="button"
                      disabled={isCurrentAction}
                      onClick={() => handleTableCardAction(table)}
                      style={{
                        minHeight: '46px',
                        width: '100%',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        border: 'none',
                        backgroundColor: isOccupied ? '#dc2626' : '#059669',
                        color: '#ffffff',
                        boxShadow: isOccupied
                          ? '0 2px 8px rgba(220, 38, 38, 0.25)'
                          : '0 2px 8px rgba(5, 150, 105, 0.25)',
                      }}
                    >
                      {isCurrentAction ? (
                        <span>{l('Loading', 'Geçiş Yapılıyor...')}</span>
                      ) : isOccupied ? (
                        <>
                          <ShoppingBag size={18} />
                          <span>{l('ContinueOrderAction', 'Siparişi Sürdür')}</span>
                          <ArrowRight size={16} />
                        </>
                      ) : (
                        <>
                          <Plus size={18} />
                          <span>{l('OpenOrderAction', 'Sipariş Aç')}</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Management List View (DataTable) */
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <DataTable
            data={displayedTables}
            columns={listColumns}
            keyExtractor={(t) => t.id}
            loading={loading}
            searchPlaceholder={l('Search', 'Masa no ara...')}
            actions={(t) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => handleTableCardAction(t)}
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: '34px', fontSize: '0.775rem', fontWeight: 600 }}
                >
                  {t.isOccupied ? l('ContinueOrderAction', 'Siparişi Sürdür') : l('OpenOrderAction', 'Sipariş Aç')}
                </button>

                {isGranted('Order.Tables.Update') && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon btn-sm"
                    onClick={() => handleOpenEditDrawer(t)}
                    title={l('Edit', 'Düzenle')}
                  >
                    <Edit size={14} />
                  </button>
                )}

                {isGranted('Order.Tables.Delete') && (
                  <button
                    type="button"
                    className="btn btn-danger btn-icon btn-sm"
                    onClick={() => handleDeleteClick(t)}
                    title={l('Delete', 'Sil')}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
          />
        </div>
      )}

      {/* Right Drawer: Create / Edit Table (ONLY Table Number field as per backend TableDto) */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={editingTable ? l('EditTable', 'Masa Düzenle') : l('AddTable', 'Yeni Masa Ekle')}
        subtitle={
          currentOu?.displayName
            ? `${currentOu.displayName} ${l('Branch', 'Şubesi')}`
            : l('ActiveBranch', 'Aktif Şube')
        }
        icon={UtensilsCrossed}
        footer={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsDrawerOpen(false)}
              disabled={submitting}
              style={{ minHeight: '44px', minWidth: '100px' }}
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleFormSubmit}
              disabled={submitting}
              style={{ minHeight: '44px', minWidth: '120px' }}
            >
              {submitting ? l('Loading', 'Kaydediliyor...') : l('Save', 'Kaydet')}
            </button>
          </div>
        }
      >
        <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {formError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.85rem',
                borderRadius: '8px',
                backgroundColor: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                fontSize: '0.85rem',
              }}
            >
              <AlertCircle size={18} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600, color: '#1e293b', marginBottom: '0.4rem' }}>
              {l('TableNumber', 'Masa Numarası / Adı')} <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={tableNumberInput}
              onChange={(e) => {
                setTableNumberInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder={l('TableNumberPlaceholder', 'Örn: Masa 1, T-04, Bahçe 2')}
              autoFocus
              required
              style={{ minHeight: '46px', fontSize: '1rem', borderRadius: '10px' }}
            />
            <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
              {l(
                'TableNumberHelp',
                'Şube içindeki masayı benzersiz şekilde tanımlayan numara veya adlandırma.'
              )}
            </p>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600, color: '#1e293b', marginBottom: '0.4rem' }}>
              {l('TableZone', 'Bölge / Salon Alanı (Zone)')}{' '}
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>
                ({l('Optional', 'Opsiyonel')})
              </span>
            </label>
            <input
              type="text"
              className="form-input"
              value={zoneInput}
              onChange={(e) => {
                setZoneInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder={l('TableZonePlaceholder', 'Örn: Teras, Bahçe, Salon, VIP')}
              maxLength={100}
              style={{ minHeight: '46px', fontSize: '0.95rem', borderRadius: '10px' }}
            />
            {distinctZones.length > 0 && (
              <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{l('QuickSuggestions', 'Mevcut Bölgeler')}:</span>
                {distinctZones.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneInput(z)}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: zoneInput === z ? '#e0f2fe' : '#f8fafc',
                      color: zoneInput === z ? '#0369a1' : '#475569',
                      fontWeight: zoneInput === z ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {z}
                  </button>
                ))}
              </div>
            )}
            <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
              {l(
                'TableZoneHelp',
                'Masanın bulunduğu salon alanını (Teras, VIP, Bahçe vb.) belirtir. Doluluk ve devir hızı raporlarında gruplama için kullanılır.'
              )}
            </p>
          </div>
        </form>
      </Drawer>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmTable)}
        onClose={() => setDeleteConfirmTable(null)}
        onConfirm={handleConfirmDelete}
        title={l('ConfirmDeleteTitle', 'Masa Silme Onayı')}
        message={
          <div>
            <p style={{ margin: '0 0 0.5rem 0' }}>
              <strong>{deleteConfirmTable?.number || deleteConfirmTable?.tableNumber}</strong>{' '}
              {l('TableDeleteConfirm', 'masasını silmek istediğinize emin misiniz?')}
            </p>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
              {l('DeleteWarningUndone', 'Bu işlem geri alınamaz.')}
            </p>
          </div>
        }
        confirmText={l('Delete', 'Evet, Sil')}
        cancelText={l('Cancel', 'Vazgeç')}
        variant="danger"
        loading={isDeleting}
      />
    </div>
  );
};

export default TableManagementView;
