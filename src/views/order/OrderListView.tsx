import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Receipt,
  Search,
  RefreshCw,
  Plus,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  ArrowRight,
  Filter,
  Grid,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import {
  orderService,
  OrderStatus,
  ServiceType,
  type OrderDto,
  getOrderPaidAmount,
  getOrderRemainingAmount,
} from '../../api/services';

export const OrderListView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected, currentOu } = useRestaurant();
  const navigate = useNavigate();

  // Data States
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [serviceTypeFilter, setServiceTypeFilter] = useState<ServiceType | 'ALL'>('ALL');

  // Fetch Orders
  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await orderService.getList({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        serviceType: serviceTypeFilter === 'ALL' ? undefined : serviceTypeFilter,
        maxResultCount: 200,
        sorting: 'creationTime desc',
      });
      if (res && Array.isArray(res.items)) {
        setOrders(res.items);
      } else {
        setOrders([]);
      }
    } catch {
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, serviceTypeFilter]);

  useEffect(() => {
    if (isBranchSelected) {
      fetchOrders();
    }
  }, [isBranchSelected, fetchOrders]);

  // Client-side search filtering
  const filteredOrders = useMemo(() => {
    if (!searchTerm.trim()) return orders;
    const term = searchTerm.toLowerCase();

    return orders.filter((ord) => {
      const matchNumber = ord.orderNumber?.toLowerCase().includes(term);
      const matchTable = (ord.tableNumber || ord.tableId || '').toLowerCase().includes(term);
      return matchNumber || matchTable;
    });
  }, [orders, searchTerm]);

  // Operational Metrics
  const metrics = useMemo(() => {
    const totalCount = orders.length;
    const openCount = orders.filter((o) => o.status === OrderStatus.Open).length;
    const closedCount = orders.filter((o) => o.status === OrderStatus.Closed).length;
    const cancelledCount = orders.filter((o) => o.status === OrderStatus.Cancelled).length;

    const totalRevenue = orders.reduce((sum, o) => sum + getOrderPaidAmount(o), 0);
    const uncollectedBalance = orders
      .filter((o) => o.status === OrderStatus.Open)
      .reduce((sum, o) => sum + getOrderRemainingAmount(o), 0);

    return {
      totalCount,
      openCount,
      closedCount,
      cancelledCount,
      totalRevenue,
      uncollectedBalance,
    };
  }, [orders]);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.Open:
        return {
          label: l('OrderStatusOpen', 'Açık'),
          bgColor: '#ecfdf5',
          color: '#047857',
          borderColor: '#a7f3d0',
          icon: Clock,
        };
      case OrderStatus.Closed:
        return {
          label: l('OrderStatusClosed', 'Kapalı'),
          bgColor: '#f1f5f9',
          color: '#475569',
          borderColor: '#cbd5e1',
          icon: CheckCircle2,
        };
      case OrderStatus.Cancelled:
        return {
          label: l('OrderStatusCancelled', 'İptal Edildi'),
          bgColor: '#fee2e2',
          color: '#991b1b',
          borderColor: '#fca5a5',
          icon: XCircle,
        };
      default:
        return {
          label: 'Bilinmiyor',
          bgColor: '#f1f5f9',
          color: '#475569',
          borderColor: '#cbd5e1',
          icon: Clock,
        };
    }
  };

  const getServiceTypeBadge = (type: ServiceType, tableNumber?: string) => {
    switch (type) {
      case ServiceType.Table:
        return {
          label: tableNumber ? `Salon (Masa ${tableNumber})` : 'DiningRoom',
          bgColor: '#f0f9ff',
          color: '#0369a1',
          borderColor: '#bae6fd',
          icon: UtensilsCrossed,
        };
      case ServiceType.Takeout:
        return {
          label: l('Takeout', 'Gel-Al'),
          bgColor: '#f5f3ff',
          color: '#6d28d9',
          borderColor: '#ddd6fe',
          icon: ShoppingBag,
        };
      case ServiceType.Delivery:
        return {
          label: l('Delivery', 'Paket'),
          bgColor: '#fff7ed',
          color: '#c2410c',
          borderColor: '#fed7aa',
          icon: Bike,
        };
      default:
        return {
          label: 'DiningRoom',
          bgColor: '#f0f9ff',
          color: '#0369a1',
          borderColor: '#bae6fd',
          icon: UtensilsCrossed,
        };
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('OrdersList', 'Siparişler & Geçmiş')} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 'calc(100vh - 90px)' }}>
      {/* ══════════════════════════════════════════════════════
          1. BAŞLIK VE HIZLI AKSİYONLAR
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem 1.5rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#059669',
            }}
          >
            <Receipt size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
              {l('OrdersList', 'Siparişler & Geçmiş')}
            </h1>
            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
              {currentOu?.displayName || l('Branch', 'Şube')} • {l('AllOrdersManagement', 'Tüm servis türleri ve sipariş durumları')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchOrders}
            disabled={isLoading}
            title={l('Refresh', 'Yenile')}
            style={{ minHeight: '38px', padding: '0 0.75rem' }}
          >
            <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate({ to: '/tables' })}
            style={{ minHeight: '38px', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Grid size={15} />
            <span>{l('Tables', 'Masa Düzeni')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate({ to: '/pos' })}
            style={{
              minHeight: '38px',
              padding: '0 1rem',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#059669',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(5, 150, 105, 0.25)',
            }}
          >
            <Plus size={16} />
            <span>{l('NewOrder', 'Yeni Sipariş (POS)')}</span>
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          2. METRİK VE ÖZET KARTLARI
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Toplam Sipariş */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            {l('TotalOrdersCount', 'Toplam Sipariş')}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginTop: '0.35rem' }}>
            {metrics.totalCount}
          </div>
        </div>

        {/* Açık Siparişler */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1.5px solid #a7f3d0',
            padding: '1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#047857', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#059669' }} />
            {l('OpenOrdersCount', 'Açık Siparişler')}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#047857', marginTop: '0.35rem' }}>
            {metrics.openCount}
          </div>
        </div>

        {/* Tamamlanan Siparişler */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            {l('ClosedOrdersCount', 'Tamamlanan Siparişler')}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#334155', marginTop: '0.35rem' }}>
            {metrics.closedCount}
          </div>
        </div>

        {/* Toplam Tahsil Edilen Ciro */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            {l('TotalRevenue', 'Tahsil Edilen Ciro')}
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginTop: '0.35rem' }}>
            {metrics.totalRevenue.toFixed(2)} ₺
          </div>
        </div>

        {/* Kalan Tahsilat / Açık Bakiye */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            border: metrics.uncollectedBalance > 0 ? '1.5px solid #fed7aa' : '1px solid #e2e8f0',
            padding: '1rem 1.25rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: metrics.uncollectedBalance > 0 ? '#c2410c' : '#64748b', textTransform: 'uppercase' }}>
            {l('UncollectedBalance', 'Kalan Tahsilat')}
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: metrics.uncollectedBalance > 0 ? '#ea580c' : '#64748b', marginTop: '0.35rem' }}>
            {metrics.uncollectedBalance.toFixed(2)} ₺
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          3. FİLTRE VE ARAMA ÇUBUĞU
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1rem 1.25rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
        }}
      >
        {/* Sol: Arama Girişi */}
        <div style={{ position: 'relative', minWidth: '280px', flex: '1 1 300px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
            }}
          />
          <input
            type="text"
            className="form-input"
            placeholder={l('OrderNumberSearch', 'Sipariş no veya masa ile ara...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              minHeight: '40px',
              paddingLeft: '36px',
              width: '100%',
              borderRadius: '10px',
              fontSize: '0.85rem',
            }}
          />
        </div>

        {/* Sağ: Durum ve Servis Türü Filtreleri */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          {/* Durum Sekmeleri */}
          <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px', gap: '0.25rem' }}>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: statusFilter === 'ALL' ? '#ffffff' : 'transparent',
                color: statusFilter === 'ALL' ? '#0f172a' : '#64748b',
                fontWeight: statusFilter === 'ALL' ? 700 : 500,
                fontSize: '0.8rem',
                cursor: 'pointer',
                boxShadow: statusFilter === 'ALL' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {l('All', 'Tümü')}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(OrderStatus.Open)}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: statusFilter === OrderStatus.Open ? '#ffffff' : 'transparent',
                color: statusFilter === OrderStatus.Open ? '#047857' : '#64748b',
                fontWeight: statusFilter === OrderStatus.Open ? 700 : 500,
                fontSize: '0.8rem',
                cursor: 'pointer',
                boxShadow: statusFilter === OrderStatus.Open ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {l('OrderStatusOpen', 'Açık')}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(OrderStatus.Closed)}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: statusFilter === OrderStatus.Closed ? '#ffffff' : 'transparent',
                color: statusFilter === OrderStatus.Closed ? '#0f172a' : '#64748b',
                fontWeight: statusFilter === OrderStatus.Closed ? 700 : 500,
                fontSize: '0.8rem',
                cursor: 'pointer',
                boxShadow: statusFilter === OrderStatus.Closed ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {l('OrderStatusClosed', 'Kapalı')}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(OrderStatus.Cancelled)}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: statusFilter === OrderStatus.Cancelled ? '#ffffff' : 'transparent',
                color: statusFilter === OrderStatus.Cancelled ? '#991b1b' : '#64748b',
                fontWeight: statusFilter === OrderStatus.Cancelled ? 700 : 500,
                fontSize: '0.8rem',
                cursor: 'pointer',
                boxShadow: statusFilter === OrderStatus.Cancelled ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {l('OrderStatusCancelled', 'İptal')}
            </button>
          </div>

          {/* Servis Türü Seçici */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Filter size={15} color="#64748b" />
            <select
              className="form-input"
              value={serviceTypeFilter}
              onChange={(e) => {
                const val = e.target.value;
                setServiceTypeFilter(val === 'ALL' ? 'ALL' : (Number(val) as ServiceType));
              }}
              style={{ minHeight: '38px', borderRadius: '10px', fontSize: '0.8rem', paddingRight: '1.5rem' }}
            >
              <option value="ALL">{l('AllServiceTypes', 'Tüm Servis Türleri')}</option>
              <option value={ServiceType.Table}>{l('DiningRoom', 'DiningRoom')}</option>
              <option value={ServiceType.Takeout}>{l('Takeout', 'Gel-Al')}</option>
              <option value={ServiceType.Delivery}>{l('Delivery', 'Paket')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          4. SİPARİŞ TABLOSU VE LİSTESİ
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        {filteredOrders.length === 0 ? (
          <div style={{ padding: '3rem 1rem' }}>
            <EmptyState
              title={l('NoOrdersFound', 'Sipariş Bulunamadı')}
              description={l('NoOrdersFoundDesc', 'Seçili filtrelere uygun herhangi bir sipariş kaydı bulunmuyor.')}
              icon={Receipt}
              action={
                <button type="button" className="btn btn-primary" onClick={() => navigate({ to: '/pos' })}>
                  {l('CreateOrder', 'Yeni Sipariş Aç')}
                </button>
              }
            />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontWeight: 700 }}>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('OrderNumber', 'Sipariş No')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('ServiceType', 'Servis / Masa')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('Status', 'Durum')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('ItemsCount', 'Kalemler')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('TotalAmount', 'Toplam Tutar')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('RemainingBalance', 'Kalan Bakiye')}</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>{l('CreatedAt', 'Tarih / Saat')}</th>
                  <th style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>{l('Actions', 'İşlemler')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((ord) => {
                  const statusBadge = getStatusBadge(ord.status);
                  const serviceBadge = getServiceTypeBadge(ord.serviceType, ord.tableNumber || ord.tableId);
                  const StatusIcon = statusBadge.icon;
                  const ServiceIcon = serviceBadge.icon;
                  const paid = getOrderPaidAmount(ord);
                  const remaining = getOrderRemainingAmount(ord);
                  const linesCount = (ord.lines || []).length;

                  return (
                    <tr
                      key={ord.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        transition: 'background-color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Sipariş No */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <span style={{ fontWeight: 800, color: '#0f172a' }}>{ord.orderNumber}</span>
                      </td>

                      {/* Servis Türü & Masa */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            backgroundColor: serviceBadge.bgColor,
                            color: serviceBadge.color,
                            border: `1px solid ${serviceBadge.borderColor}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                          }}
                        >
                          <ServiceIcon size={13} />
                          <span>{serviceBadge.label}</span>
                        </span>
                      </td>

                      {/* Durum Rozeti */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            backgroundColor: statusBadge.bgColor,
                            color: statusBadge.color,
                            border: `1px solid ${statusBadge.borderColor}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                          }}
                        >
                          <StatusIcon size={13} />
                          <span>{statusBadge.label}</span>
                        </span>
                      </td>

                      {/* Kalemler */}
                      <td style={{ padding: '0.85rem 1.25rem', color: '#64748b' }}>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{linesCount}</span> {l('Items', 'kalem')}
                      </td>

                      {/* Toplam Tutar */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{ord.totalAmount.toFixed(2)} ₺</div>
                        {paid > 0 && (
                          <div style={{ fontSize: '0.7rem', color: '#059669' }}>
                            {l('Paid', 'Ödenen')}: {paid.toFixed(2)} ₺
                          </div>
                        )}
                      </td>

                      {/* Kalan Bakiye */}
                      <td style={{ padding: '0.85rem 1.25rem' }}>
                        <span
                          style={{
                            fontWeight: 800,
                            color: remaining > 0 ? '#ea580c' : '#059669',
                          }}
                        >
                          {remaining.toFixed(2)} ₺
                        </span>
                      </td>

                      {/* Tarih / Saat */}
                      <td style={{ padding: '0.85rem 1.25rem', color: '#64748b', fontSize: '0.8rem' }}>
                        <div>{new Date(ord.creationTime).toLocaleDateString('tr-TR')}</div>
                        <div style={{ fontSize: '0.7rem' }}>{new Date(ord.creationTime).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>

                      {/* İşlemler */}
                      <td style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          {ord.status === OrderStatus.Open && (
                            <button
                              type="button"
                              onClick={() => navigate({ to: '/pos', search: { orderId: ord.id } as any })}
                              title={l('ContinueInPos', "POS'ta Aç")}
                              data-testid={`continue-pos-${ord.id}`}
                              style={{
                                padding: '0.35rem 0.65rem',
                                borderRadius: '6px',
                                border: '1px solid #a7f3d0',
                                backgroundColor: '#ecfdf5',
                                color: '#047857',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                cursor: 'pointer',
                              }}
                            >
                              <span>{l('ContinueInPos', "POS'ta Aç")}</span>
                              <ArrowRight size={13} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => navigate({ to: `/orders/${ord.id}` as any })}
                            title={l('ViewDetail', 'Detay')}
                            data-testid={`view-detail-${ord.id}`}
                            style={{
                              padding: '0.35rem 0.65rem',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: '#ffffff',
                              color: '#0f172a',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              cursor: 'pointer',
                            }}
                          >
                            <Eye size={13} />
                            <span>{l('ViewDetail', 'Detay')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderListView;
