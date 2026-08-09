import React, { useState, useEffect } from 'react';
import { ChefHat, Clock, CheckCircle2, AlertCircle, Utensils, RefreshCw, Send } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useLocalization } from '../../context/AbpContext';
import orderService, { OrderLineStatus, type OrderDto, type OrderLineDto } from '../../api/services/orderService';

export const KitchenDisplayView: React.FC = () => {
  const { l } = useLocalization();
  const { orders, ordersLoading, fetchOrders } = useRestaurant();
  const [filter, setFilter] = useState<'all' | 'fired' | 'ready'>('fired');
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => {
      fetchOrders();
    }, 10000); // 10 saniyede bir mutfak ekranını otomatik tazele
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Sadece mutfağı ilgilendiren (InKitchen = 2 veya Ready = 3) açık siparişleri ve satırları filtrele
  const kitchenOrders = orders.filter((o) => {
    if (o.status !== 1) return false; // Sadece açık siparişler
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
      {/* Header Bar */}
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

        {/* Filter & Refresh Controls */}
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

      {/* Main Grid View */}
      {kitchenOrders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#18181b', borderRadius: '16px', border: '1px solid #27272a' }}>
          <CheckCircle2 size={48} color="#10b981" style={{ marginBottom: '1rem', opacity: 0.8 }} />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#f4f4f5' }}>
            {l('NoKitchenOrders', 'Mutfakta bekleyen sipariş bulunmuyor', 'Order')}
          </h3>
          <p style={{ color: '#71717a', fontSize: '0.9rem' }}>
            {l('KitchenClearMessage', 'Tüm siparişler hazırlandı ve masalara teslim edildi.', 'Order')}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {kitchenOrders.map((order) => {
            const ageMinutes = getTicketAgeInMinutes(order.creationTime);
            const isLate = ageMinutes >= 20;
            const isWarning = ageMinutes >= 10 && ageMinutes < 20;

            const firedLineIds = (order.lines || [])
              .filter((l) => l.status === OrderLineStatus.InKitchen || (l.status as any) === 2)
              .map((l) => l.id);

            const readyLineIds = (order.lines || [])
              .filter((l) => l.status === OrderLineStatus.Ready || (l.status as any) === 3)
              .map((l) => l.id);

            const displayLines = (order.lines || []).filter((l) => {
              if (filter === 'fired') return l.status === OrderLineStatus.InKitchen || (l.status as any) === 2;
              if (filter === 'ready') return l.status === OrderLineStatus.Ready || (l.status as any) === 3;
              return (
                l.status === OrderLineStatus.InKitchen ||
                (l.status as any) === 2 ||
                l.status === OrderLineStatus.Ready ||
                (l.status as any) === 3
              );
            });

            return (
              <div
                key={order.id}
                style={{
                  background: '#18181b',
                  border: `1.5px solid ${isLate ? '#ef4444' : isWarning ? '#f59e0b' : '#27272a'}`,
                  borderRadius: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              >
                {/* Order Header */}
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    background: isLate ? 'rgba(239, 68, 68, 0.15)' : isWarning ? 'rgba(245, 158, 11, 0.15)' : '#27272a',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Utensils size={18} color="#10b981" />
                      <span>{order.tableNumber ? `Masa ${order.tableNumber}` : 'Paket Servis'}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>#{order.orderNumber}</div>
                  </div>

                  {/* Timer Badge */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '20px',
                      background: isLate ? '#ef4444' : isWarning ? '#f59e0b' : 'rgba(16, 185, 129, 0.2)',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    <Clock size={14} />
                    <span>{ageMinutes} dk</span>
                  </div>
                </div>

                {/* Line Items List */}
                <div style={{ padding: '1rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {displayLines.map((line) => {
                    const isLineFired = line.status === OrderLineStatus.InKitchen || (line.status as any) === 2;
                    const isLineReady = line.status === OrderLineStatus.Ready || (line.status as any) === 3;

                    return (
                      <div
                        key={line.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.6rem 0.75rem',
                          background: isLineReady ? 'rgba(16, 185, 129, 0.08)' : '#27272a',
                          border: `1px solid ${isLineReady ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255,255,255,0.05)'}`,
                          borderRadius: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span
                            style={{
                              background: '#10b981',
                              color: '#ffffff',
                              fontWeight: 800,
                              fontSize: '0.85rem',
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {line.quantity}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: '0.9rem', color: isLineReady ? '#34d399' : '#f4f4f5' }}>
                            {line.productName || `Ürün #${line.productId}`}
                          </span>
                        </div>

                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            background: isLineFired ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                            color: isLineFired ? '#f59e0b' : '#10b981',
                          }}
                        >
                          {isLineFired ? '🔥 Bekliyor' : '✅ Hazır'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Footer Action Buttons */}
                <div style={{ padding: '0.75rem 1rem', background: '#27272a', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: '0.5rem' }}>
                  {firedLineIds.length > 0 && (
                    <button
                      onClick={() => handleMarkReady(order.id, firedLineIds)}
                      disabled={processingId === `${order.id}-ready`}
                      style={{
                        flex: 1,
                        padding: '0.6rem',
                        border: 'none',
                        borderRadius: '8px',
                        background: '#10b981',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span>{l('MarkAllReady', 'Tümünü Hazırla', 'Order')}</span>
                    </button>
                  )}

                  {readyLineIds.length > 0 && (
                    <button
                      onClick={() => handleMarkDelivered(order.id, readyLineIds)}
                      disabled={processingId === `${order.id}-delivered`}
                      style={{
                        flex: 1,
                        padding: '0.6rem',
                        border: 'none',
                        borderRadius: '8px',
                        background: '#3b82f6',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <Send size={16} />
                      <span>{l('MarkDelivered', 'Masaya Gönder', 'Order')}</span>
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
