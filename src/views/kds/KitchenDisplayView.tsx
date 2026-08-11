import React, { useState, useEffect } from 'react';
import { ChefHat, Clock, CheckCircle2, RefreshCw, Send } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { orderService, OrderLineStatus, OrderStatus, type OrderDto } from '../../api/services';

export const KitchenDisplayView: React.FC = () => {
  const { l } = useLocalization();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'fired' | 'ready'>('fired');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchOrders = async () => {
    try {
      // KDS yalnızca açık siparişleri gösterir; kapanmış/iptal edilmiş siparişleri her
      // 10 saniyede yeniden taşımamak için filtre sunucuya da uygulanır.
      const res = await orderService.getList({ status: OrderStatus.Open, maxResultCount: 200 });
      setOrders(res.items || []);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => {
      fetchOrders();
    }, 10000); // 10 saniyede bir mutfak ekranını otomatik tazele
    return () => clearInterval(interval);
  }, []);

  const kitchenOrders = orders.filter((o) => {
    if (o.status !== 1) return false;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', background: '#27272a', borderRadius: '8px', padding: '3px' }}>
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
              ✅ {l('ReadyOrders', 'Hazır (Garsonu Bekliyor)', 'Order')}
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
              {l('AllActive', 'Tümü', 'Order')}
            </button>
          </div>

          <button
            onClick={() => fetchOrders()}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
            disabled={ordersLoading}
          >
            <RefreshCw size={16} className={ordersLoading ? 'spin' : ''} />
            <span>{l('Refresh', 'Yenile', 'Shared')}</span>
          </button>
        </div>
      </div>

      {kitchenOrders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#18181b', borderRadius: '16px', border: '1px solid #27272a' }}>
          <CheckCircle2 size={48} color="#10b981" style={{ marginBottom: '1rem', opacity: 0.8 }} />
          <h3 style={{ fontSize: '1.25rem', margin: '0 0 0.5rem', color: '#ffffff' }}>
            {l('NoKitchenOrders', 'Hazırlanacak Bekleyen Sipariş Yok', 'Order')}
          </h3>
          <p style={{ fontSize: '0.9rem', color: '#a1a1aa', margin: 0 }}>
            Mutfağa yeni sipariş iletildiğinde otomatik olarak burada görünecektir.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {kitchenOrders.map((order) => {
            const ageInMins = getTicketAgeInMinutes(order.creationTime);
            const isUrgent = ageInMins >= 15;

            const relevantLines = (order.lines || []).filter((line) => {
              if (filter === 'fired') return line.status === OrderLineStatus.InKitchen || (line.status as any) === 2;
              if (filter === 'ready') return line.status === OrderLineStatus.Ready || (line.status as any) === 3;
              return (
                line.status === OrderLineStatus.InKitchen ||
                (line.status as any) === 2 ||
                line.status === OrderLineStatus.Ready ||
                (line.status as any) === 3
              );
            });

            const inKitchenLineIds = relevantLines
              .filter((l) => l.status === OrderLineStatus.InKitchen || (l.status as any) === 2)
              .map((l) => l.id);

            const readyLineIds = relevantLines
              .filter((l) => l.status === OrderLineStatus.Ready || (l.status as any) === 3)
              .map((l) => l.id);

            return (
              <div
                key={order.id}
                style={{
                  background: '#18181b',
                  border: isUrgent ? '2px solid #ef4444' : '1px solid #27272a',
                  borderRadius: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  overflow: 'hidden',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
                }}
              >
                <div style={{ padding: '1rem', background: isUrgent ? 'rgba(239, 68, 68, 0.15)' : '#27272a', borderBottom: '1px solid #3f3f46', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#ffffff' }}>
                      {order.tableNumber ? `${l('Table', 'Masa', 'Order')} ${order.tableNumber}` : order.orderNumber}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>
                      Sipariş No: #{order.orderNumber}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: '#18181b', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem', color: isUrgent ? '#ef4444' : '#10b981', fontWeight: 700 }}>
                    <Clock size={14} />
                    <span>{ageInMins} dk</span>
                  </div>
                </div>

                <div style={{ padding: '1rem', flex: 1 }}>
                  {relevantLines.map((line) => {
                    const isLineReady = line.status === OrderLineStatus.Ready || (line.status as any) === 3;
                    return (
                      <div
                        key={line.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.6rem 0',
                          borderBottom: '1px dashed #27272a',
                          color: isLineReady ? '#a1a1aa' : '#ffffff',
                          textDecoration: isLineReady ? 'line-through' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ background: '#10b981', color: '#000000', fontWeight: 800, fontSize: '0.85rem', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {line.quantity}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                            {line.productName || `Ürün #${line.productId}`}
                          </span>
                        </div>

                        {isLineReady ? (
                          <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>Hazır</span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>Pişiyor</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div style={{ padding: '0.85rem 1rem', background: '#18181b', borderTop: '1px solid #27272a', display: 'flex', gap: '0.5rem' }}>
                  {inKitchenLineIds.length > 0 && (
                    <button
                      onClick={() => handleMarkReady(order.id, inKitchenLineIds)}
                      className="btn btn-primary"
                      disabled={processingId === `${order.id}-ready`}
                      style={{ flex: 1, padding: '0.6rem', fontSize: '0.85rem', justifyContent: 'center' }}
                    >
                      <CheckCircle2 size={16} />
                      <span>Tümünü Hazır Yap</span>
                    </button>
                  )}

                  {readyLineIds.length > 0 && inKitchenLineIds.length === 0 && (
                    <button
                      onClick={() => handleMarkDelivered(order.id, readyLineIds)}
                      className="btn btn-secondary"
                      disabled={processingId === `${order.id}-delivered`}
                      style={{ flex: 1, padding: '0.6rem', fontSize: '0.85rem', justifyContent: 'center', color: '#10b981', borderColor: '#10b981' }}
                    >
                      <Send size={16} />
                      <span>Teslim Edildi</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default KitchenDisplayView;
