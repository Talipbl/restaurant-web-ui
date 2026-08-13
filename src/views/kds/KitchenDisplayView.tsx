import React, { useState, useEffect } from 'react';
import { ChefHat, Clock, CheckCircle2, RefreshCw, Send } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { orderService, OrderLineStatus, OrderStatus, type OrderDto } from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';

export const KitchenDisplayView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected } = useRestaurant();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'fired' | 'ready'>('fired');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchOrders = async () => {
    if (!isBranchSelected) return;
    try {
      const res = await orderService.getList({ status: OrderStatus.Open, maxResultCount: 200 });
      setOrders(res.items || []);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchOrders();
      const interval = setInterval(() => {
        fetchOrders();
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [isBranchSelected]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Mutfak Ekranı (KDS)" />;
  }

  const kitchenOrders = orders.filter((o) => {
    if (o.status !== OrderStatus.Open) return false;
    const hasKitchenLines = (o.lines || []).some((line) => {
      if (filter === 'fired') return line.status === OrderLineStatus.InKitchen || (line.status as any) === 2;
      if (filter === 'ready') return line.status === OrderLineStatus.Ready || (line.status as any) === 3;
      return (
        line.status === OrderLineStatus.InKitchen ||
        (line.status as any) === 2 ||
        line.status === OrderLineStatus.Ready ||
        (line.status as any) === 3
      );
    });
    return hasKitchenLines;
  });

  const handleMarkReady = async (orderId: string, lineIds: number[]) => {
    setProcessingId(`${orderId}-ready`);
    try {
      await orderService.markLinesReady(orderId, { lineIds });
      await fetchOrders();
    } catch (err) {
      console.error('Hazır işareti hatası:', err);
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkDelivered = async (orderId: string, lineIds: number[]) => {
    setProcessingId(`${orderId}-delivered`);
    try {
      await orderService.markLinesDelivered(orderId, { lineIds });
      await fetchOrders();
    } catch (err) {
      console.error('Teslim işareti hatası:', err);
    } finally {
      setProcessingId(null);
    }
  };

  const getTicketAgeInMinutes = (creationTime: string): number => {
    const created = new Date(creationTime).getTime();
    const now = new Date().getTime();
    return Math.floor((now - created) / 60000);
  };

  return (
    <div style={{ padding: '1.5rem', minHeight: '100vh', background: 'hsl(240 10% 3.9%)', color: '#f4f4f5' }}>
      <div className="kds-toolbar" style={{ marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ padding: '0.6rem', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
            <ChefHat size={28} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#ffffff' }}>
              {l('KitchenDisplaySystem', 'Mutfak Şefi Ekranı (KDS)', 'Order')}
            </h1>
            <p style={{ fontSize: '0.85rem', color: '#a1a1aa', margin: 0 }}>
              {l('KdsDescription', 'Mutfağa gönderilen siparişleri canlı izleyin ve durumlarını güncelleyin.', 'Order')}
            </p>
          </div>
        </div>

        <div className="kds-filter-actions">
          <div className="kds-filter-tabs" style={{ display: 'flex', background: '#27272a', borderRadius: '8px', padding: '3px' }}>
            <button
              onClick={() => setFilter('fired')}
              style={{
                padding: '0.4rem 0.85rem',
                border: 'none',
                borderRadius: '6px',
                background: filter === 'fired' ? '#10b981' : 'transparent',
                color: filter === 'fired' ? '#ffffff' : '#a1a1aa',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🔥 {l('FiredOrders', 'Hazırlanacak (Bekleyen)', 'Order')}
            </button>
            <button
              onClick={() => setFilter('ready')}
              style={{
                padding: '0.4rem 0.85rem',
                border: 'none',
                borderRadius: '6px',
                background: filter === 'ready' ? '#10b981' : 'transparent',
                color: filter === 'ready' ? '#ffffff' : '#a1a1aa',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ✅ {l('ReadyOrders', 'Hazır Olanlar', 'Order')}
            </button>
            <button
              onClick={() => setFilter('all')}
              style={{
                padding: '0.4rem 0.85rem',
                border: 'none',
                borderRadius: '6px',
                background: filter === 'all' ? '#10b981' : 'transparent',
                color: filter === 'all' ? '#ffffff' : '#a1a1aa',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {l('AllOrders', 'Tümü', 'Order')}
            </button>
          </div>

          <button
            onClick={() => fetchOrders()}
            disabled={ordersLoading}
            className="btn btn-outline"
            style={{
              borderRadius: '8px',
              borderColor: '#3f3f46',
              color: '#a1a1aa',
              padding: '0.4rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <RefreshCw size={16} className={ordersLoading ? 'animate-spin' : ''} />
            <span>{l('Refresh', 'Yenile', 'Shared')}</span>
          </button>
        </div>
      </div>

      {ordersLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#a1a1aa' }}>
          {l('LoadingOrders', 'Mutfak siparişleri yükleniyor...', 'Order')}
        </div>
      ) : kitchenOrders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', background: '#18181b', borderRadius: '16px', border: '1px solid #27272a' }}>
          <ChefHat size={48} style={{ color: '#3f3f46', marginBottom: '1rem' }} />
          <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#ffffff', margin: '0 0 0.5rem 0' }}>
            {l('NoFiredOrdersTitle', 'Bekleyen Mutfak Siparişi Yok', 'Order')}
          </h3>
          <p style={{ color: '#71717a', fontSize: '0.9rem', margin: 0 }}>
            {l('NoFiredOrdersSub', 'Şu anda mutfakta hazırlanmayı bekleyen yeni bir sipariş bulunmuyor.', 'Order')}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {kitchenOrders.map((order) => {
            const ageMins = getTicketAgeInMinutes(order.creationTime);
            const isLate = ageMins > 15;

            const firedLines = (order.lines || []).filter(
              (l) => l.status === OrderLineStatus.InKitchen || (l.status as any) === 2
            );
            const readyLines = (order.lines || []).filter(
              (l) => l.status === OrderLineStatus.Ready || (l.status as any) === 3
            );

            return (
              <div
                key={order.id}
                style={{
                  background: '#18181b',
                  border: isLate ? '2px solid #ef4444' : '1px solid #27272a',
                  borderRadius: '14px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #27272a', paddingBottom: '0.85rem' }}>
                  <div>
                    <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>
                      #{order.orderNumber}
                    </span>
                    <div style={{ fontSize: '0.85rem', color: '#10b981', fontWeight: 600, marginTop: '2px' }}>
                      {(order as any).tableName ? `Masa: ${(order as any).tableName}` : 'Paket / Hızlı Satış'}
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.3rem 0.6rem',
                      borderRadius: '8px',
                      background: isLate ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                      color: isLate ? '#fca5a5' : '#a1a1aa',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    <Clock size={14} />
                    <span>{ageMins} dk</span>
                  </div>
                </div>

                {/* Fired Lines (Bekleyenler) */}
                {firedLines.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                      🔥 Hazırlanıyor ({firedLines.length})
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {firedLines.map((line) => (
                        <li key={line.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#27272a', padding: '0.5rem 0.75rem', borderRadius: '8px' }}>
                          <span style={{ fontWeight: 600, color: '#ffffff', fontSize: '0.9rem' }}>
                            {line.quantity}x {line.productName}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => handleMarkReady(order.id, firedLines.map((l) => l.id))}
                      disabled={processingId === `${order.id}-ready`}
                      style={{
                        width: '100%',
                        marginTop: '0.65rem',
                        padding: '0.5rem',
                        borderRadius: '8px',
                        background: '#10b981',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        fontSize: '0.85rem',
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span>Tümünü Hazır İşaretle</span>
                    </button>
                  </div>
                )}

                {/* Ready Lines (Hazır Olanlar) */}
                {readyLines.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                      ✅ Servise Hazır ({readyLines.length})
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {readyLines.map((line) => (
                        <li key={line.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#064e3b', padding: '0.5rem 0.75rem', borderRadius: '8px' }}>
                          <span style={{ fontWeight: 600, color: '#a7f3d0', fontSize: '0.9rem' }}>
                            {line.quantity}x {line.productName}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => handleMarkDelivered(order.id, readyLines.map((l) => l.id))}
                      disabled={processingId === `${order.id}-delivered`}
                      style={{
                        width: '100%',
                        marginTop: '0.65rem',
                        padding: '0.5rem',
                        borderRadius: '8px',
                        background: '#0284c7',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        fontSize: '0.85rem',
                      }}
                    >
                      <Send size={16} />
                      <span>Teslim Edildi Olarak Kapat</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default KitchenDisplayView;
