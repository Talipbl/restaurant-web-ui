import React, { useState } from 'react';
import { X, Banknote, CreditCard, Receipt, CheckCircle2, Printer, Percent } from 'lucide-react';
import { PaymentType } from '../../api/services';
import { useLocalization, usePermission } from '../../context/AbpContext';

interface QuickPaymentModalProps {
  isOpen: boolean;
  orderName: string;
  totalAmount: number;
  onClose: () => void;
  onConfirmPayment: (paymentType: PaymentType, discountRate: number, shouldPrint: boolean) => void;
}

export const QuickPaymentModal: React.FC<QuickPaymentModalProps> = ({
  isOpen,
  orderName,
  totalAmount,
  onClose,
  onConfirmPayment,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canApplyDiscount = isGranted('Order.Orders.ApplyDiscount');
  const [selectedPaymentType, setSelectedPaymentType] = useState<PaymentType>(PaymentType.Cash);
  const [discountRate, setDiscountRate] = useState<number>(0);
  const [shouldPrint, setShouldPrint] = useState<boolean>(true);
  const [givenCash, setGivenCash] = useState<string>('');

  if (!isOpen) return null;

  const isZeroAmount = totalAmount <= 0;
  const discountedTotal = Math.max(0, totalAmount * (1 - discountRate / 100));
  const givenCashNum = parseFloat(givenCash) || 0;
  const changeAmount = givenCashNum > discountedTotal ? givenCashNum - discountedTotal : 0;

  const handleQuickCash = (amount: number) => {
    setGivenCash(amount.toString());
  };

  const handleConfirm = () => {
    onConfirmPayment(selectedPaymentType, isZeroAmount || !canApplyDiscount ? 0 : discountRate, shouldPrint);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1100 }}>
      <div className="modal-content" style={{ maxWidth: '580px', borderRadius: '24px' }}>
        <div className="modal-header" style={{ padding: '1.25rem 1.5rem', background: '#F8FAFC' }}>
          <div>
            <span className="badge badge-primary" style={{ marginBottom: '0.4rem' }}>
              {orderName}
            </span>
            <h3 className="modal-title" style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0F172A' }}>
              {isZeroAmount ? l('CloseZeroAmountOrder', 'Siparişi Kapat') : l('Checkout', 'Hızlı Ödeme ve Tahsilat')}
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            style={{ borderRadius: '50%' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
          {/* Tutar Kartı */}
          <div
            style={{
              background: isZeroAmount ? 'linear-gradient(135deg, #065F46 0%, #047857 100%)' : 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
              color: '#FFFFFF',
              borderRadius: '16px',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.15)'
            }}
          >
            <div>
              <span style={{ fontSize: '0.85rem', color: isZeroAmount ? '#A7F3D0' : '#94A3B8', fontWeight: 600 }}>{l('TotalPayable', 'Ödenecek Toplam Tutar')}</span>
              <div style={{ fontSize: '2.2rem', fontWeight: 900, color: isZeroAmount ? '#6EE7B7' : '#38BDF8', letterSpacing: '-0.02em' }}>
                ₺{discountedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </div>
              {discountRate > 0 && !isZeroAmount && (
                <span style={{ fontSize: '0.8rem', color: '#10B981' }}>
                  (%{discountRate} {l('DiscountApplied', 'İndirim Uygulandı')})
                </span>
              )}
            </div>

            {!isZeroAmount && (
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>{l('Subtotal', 'Ham Tutar')}</span>
                <div style={{ fontSize: '1rem', color: '#CBD5E1', textDecoration: discountRate > 0 ? 'line-through' : 'none' }}>
                  ₺{totalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}
          </div>

          {/* SİPARİŞTE ÖDENECEK TUTAR YOKSA: Ödeme işlemleri görünmeden doğrudan bilgilendirme */}
          {isZeroAmount ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 1rem', background: '#ECFDF5', borderRadius: '16px', border: '1px solid #A7F3D0' }}>
              <CheckCircle2 size={42} color="#10B981" style={{ margin: '0 auto 0.75rem auto' }} />
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#065F46', margin: '0 0 0.35rem 0' }}>
                {l('ZeroAmountPayableTitle', 'Ödenecek Tutar Bulunmuyor (₺0.00)')}
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#047857', margin: 0, lineHeight: 1.5 }}>
                {l('ZeroAmountPayableDesc', 'Bu siparişteki ürünlerin tamamı zayi, ikram veya 0 TL tutarındadır. Ödeme adımları olmadan siparişi kapatabilirsiniz.')}
              </p>
            </div>
          ) : (
            <>
              {/* Ödeme Türü Seçimi */}
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.6rem', color: '#334155' }}>
                  {l('PaymentMethod', 'Ödeme Yöntemi')}
                </label>
                <div className="payment-type-grid" style={{ gap: '0.6rem' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentType(PaymentType.Cash)}
                    style={{
                      padding: '0.85rem 0.5rem',
                      borderRadius: '14px',
                      border: selectedPaymentType === PaymentType.Cash ? '2px solid #0284C7' : '1px solid #CBD5E1',
                      background: selectedPaymentType === PaymentType.Cash ? '#E0F2FE' : '#FFFFFF',
                      color: selectedPaymentType === PaymentType.Cash ? '#0369A1' : '#334155',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Banknote size={24} color={selectedPaymentType === PaymentType.Cash ? '#0284C7' : '#64748B'} />
                    <span>{l('Cash', 'Nakit')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPaymentType(PaymentType.CreditCard)}
                    style={{
                      padding: '0.85rem 0.5rem',
                      borderRadius: '14px',
                      border: selectedPaymentType === PaymentType.CreditCard ? '2px solid #0284C7' : '1px solid #CBD5E1',
                      background: selectedPaymentType === PaymentType.CreditCard ? '#E0F2FE' : '#FFFFFF',
                      color: selectedPaymentType === PaymentType.CreditCard ? '#0369A1' : '#334155',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <CreditCard size={24} color={selectedPaymentType === PaymentType.CreditCard ? '#0284C7' : '#64748B'} />
                    <span>{l('CreditCard', 'Kredi Kartı')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPaymentType(PaymentType.MealCard)}
                    style={{
                      padding: '0.85rem 0.5rem',
                      borderRadius: '14px',
                      border: selectedPaymentType === PaymentType.MealCard ? '2px solid #0284C7' : '1px solid #CBD5E1',
                      background: selectedPaymentType === PaymentType.MealCard ? '#E0F2FE' : '#FFFFFF',
                      color: selectedPaymentType === PaymentType.MealCard ? '#0369A1' : '#334155',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Receipt size={24} color={selectedPaymentType === PaymentType.MealCard ? '#0284C7' : '#64748B'} />
                    <span>{l('MealCard', 'Yemek Kartı')}</span>
                  </button>
                </div>
              </div>

              {/* Nakit Verilen & Para Üstü (Nakit Seçiliyse) */}
              {selectedPaymentType === PaymentType.Cash && (
                <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>{l('PaidAmount', 'Nakit Verilen Tutar')}</span>
                    {changeAmount > 0 && (
                      <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#10B981' }}>
                        {l('Change', 'Para Üstü')}: ₺{changeAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <input
                      type="number"
                      className="form-control"
                      placeholder={l('GivenCashPlaceholder', 'Verilen nakit tutarını girin...')}
                      value={givenCash}
                      onChange={e => setGivenCash(e.target.value)}
                      style={{ height: '48px', fontSize: '1.1rem', fontWeight: 700 }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {[50, 100, 200, 500].map(val => (
                      <button
                        key={val}
                        type="button"
                        className="btn btn-outline"
                        onClick={() => handleQuickCash(val)}
                        style={{ flex: 1, padding: '0.4rem 0.5rem', fontSize: '0.8rem', fontWeight: 700 }}
                      >
                        ₺{val}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setGivenCash(discountedTotal.toString())}
                      style={{ flex: 1.2, padding: '0.4rem 0.5rem', fontSize: '0.8rem', fontWeight: 700, color: '#0284C7' }}
                    >
                      {l('ExactAmount', 'Tam Tutar')}
                    </button>
                  </div>
                </div>
              )}

              {/* Hızlı İndirim Seçenekleri */}
              {canApplyDiscount && <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.4rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Percent size={16} color="#0284C7" />
                  <span>{l('ApplyDiscount', 'Hızlı İndirim Uygula')}</span>
                </label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {[0, 5, 10, 15, 20].map(rate => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setDiscountRate(rate)}
                      style={{
                        flex: 1,
                        padding: '0.45rem',
                        borderRadius: '10px',
                        border: discountRate === rate ? '2px solid #0284C7' : '1px solid #CBD5E1',
                        background: discountRate === rate ? '#E0F2FE' : '#FFFFFF',
                        color: discountRate === rate ? '#0369A1' : '#475569',
                        fontWeight: discountRate === rate ? 800 : 600,
                        fontSize: '0.8rem',
                        cursor: 'pointer'
                      }}
                    >
                      {rate === 0 ? l('NoDiscount', 'İndirimsiz') : `%${rate}`}
                    </button>
                  ))}
                </div>
              </div>}
            </>
          )}

          {/* Fiş Yazdır Onayı */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', userSelect: 'none' }}>
            <input
              type="checkbox"
              checked={shouldPrint}
              onChange={e => setShouldPrint(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#0284C7' }}
            />
            <Printer size={18} color="#64748B" />
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
              {l('AutoPrintReceipt', 'İşlem sonrası bilgi fişini otomatik olarak yazdır')}
            </span>
          </label>
        </div>

        <div className="modal-footer" style={{ padding: '1rem 1.5rem', background: '#F8FAFC' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: '0.75rem 1.25rem' }}
          >
            {l('Cancel', 'Vazgeç')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirm}
            style={{
              padding: '0.85rem 1.75rem',
              fontSize: '0.95rem',
              fontWeight: 800,
              background: isZeroAmount ? '#059669' : '#0284C7',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <CheckCircle2 size={20} />
            <span>{isZeroAmount ? l('CloseOrderZeroAmount', 'Siparişi Kapat (₺0.00)') : l('CompletePayment', 'Ödemeyi Tamamla ve Kapat')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuickPaymentModal;
